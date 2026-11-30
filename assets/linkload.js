/* linkload.js — 다음에 열 자료를 미리 받아 둔다 (2026-11-30, 대기열 1-③)
 *
 * 왜
 *   상담하다 보면 지면과 지면을 오간다 — 실업급여를 계산하고 나면 대개 이직확인서·국민취업지원제도로 간다.
 *   그런데 화면을 누를 때마다 문서를 처음부터 받아 오느라 한 박자 멈춘다. 그래서 지금 보는 섹터에서
 *   «다음에 열 확률이 높은» 1~3곳의 지면을, 브라우저가 쉬는 시간에 조용히 받아 둔다. 누르면 바로 열린다.
 *
 * 무엇으로 다음 자리를 고르나 (지어낸 값 0)
 *   ① 내용 상관관계 — data/sector-affinity.json (build_sector_affinity.py가 JC_LINKS·플로우 시너지·
 *      제도 지식 그래프·섹터 검색어로 구워 둔 정적 연관도 0~1000)
 *   ② 이 기기 안의 이동 기록 — 어느 섹터에서 어느 섹터로 넘어갔는지 «섹터 id만» 센다(localStorage).
 *      서버로 보내지 않고, 내 기록 관리(assets/records.js)에서 지울 수 있다.
 *   ③ 질문 맥락 — 주소에 실린 ?q=(대문·비서 검색이 넘긴 낱말)가 후보 섹터의 검색어와 겹치면 조금 올린다.
 *
 * 지키는 선 (여기서 한 줄이라도 어기면 데이터를 태운다)
 *   · 데이터 절약 모드(Save-Data) · 2g/slow-2g · 초저속 회선에서는 아예 하지 않는다.
 *   · 3g에서는 한 곳·작은 지면만, 4g에서도 지면 하나가 상한(320KB)을 넘으면 그 섹터는 쉰다.
 *   · 이미 받은 주소(마우스가 스친 미리 받기·이전 방문)는 다시 부르지 않고, 한 번에 하나씩만 받는다.
 *   · 화면이 보이지 않거나(hidden) 세션 상한(4g 6곳·3g 3곳)에 닿으면 멈춘다.
 *   · 지면이 다 그려지고 손이 놀 때(requestIdleCallback) 시작한다 — 첫 화면을 늦추지 않는다.
 *   · 실패는 조용히 넘긴다. 미리 받기는 «있으면 좋은» 일이지 화면이 기대는 일이 아니다.
 *
 * 부르는 곳 — assets/core.js가 대문이 아닌 지면에서 tools.js·next.js와 함께 불러온다(한 줄).
 * 시험 — node ops/tests/linkload_cases.cjs (점수 계산·전이 가중치·가드레일). 아래 API로 내보낸다.
 */
(function () {
  'use strict';
  var VERSION = '1.0.0';
  var KEY = 'jc:path:v1';            // 이 기기 안의 섹터 이동 기록
  var SKEY = 'jc:prefetch:v1';       // 이번 브라우저 세션에 미리 받은 주소
  var DATA = 'data/sector-affinity.json';
  var HALF = 14 * 86400000;          // 이동 기록 반감기 14일 — 오래된 습관보다 요즘 동선을 본다
  var LIMITS = {
    fast: { sectors: 2, entry: 320 * 1024, total: 480 * 1024, session: 6 },
    mid: { sectors: 1, entry: 120 * 1024, total: 160 * 1024, session: 3 }
  };
  var WEIGHT = { stat: 0.62, use: 0.30, ctx: 0.08 };   // 세 근거의 비중(있는 것만 나눠 쓴다)

  function noop() {}
  function clip01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function key(x) { return String(x == null ? '' : x).toLowerCase().replace(/\s+/g, ''); }

  /* ---------- ① 이동 기록(순수 함수 — 시험한다) ---------- */
  function blank() { return { v: 1, vis: {}, tr: {}, last: { id: '', t: 0 } }; }

  function prune(s) {
    var vis = Object.keys(s.vis), tr = Object.keys(s.tr);
    if (vis.length > 60) {
      vis.sort(function (a, b) { return (s.vis[a].t || 0) - (s.vis[b].t || 0); });
      vis.slice(0, vis.length - 60).forEach(function (k) { delete s.vis[k]; });
    }
    if (tr.length > 90) {
      tr.sort(function (a, b) { return (s.tr[a][1] || 0) - (s.tr[b][1] || 0); });
      tr.slice(0, tr.length - 90).forEach(function (k) { delete s.tr[k]; });
    }
    return s;
  }

  /* 섹터를 열 때마다 한 줄 남긴다 — 섹터 id와 시각뿐이다(주소·검색어·질문은 남기지 않는다). */
  function recordVisit(store, id, now, title) {
    var s = store && store.vis && store.tr ? store : blank();
    if (!id) return s;
    var old = s.vis[id] || { n: 0, t: 0 };
    s.vis[id] = { n: (old.n || 0) + 1, t: now, title: old.title || title || '' };
    if (s.last && s.last.id && s.last.id !== id) {
      var k = s.last.id + '>' + id, p = s.tr[k] || [0, 0];
      s.tr[k] = [p[0] + 1, now];
    }
    s.last = { id: id, t: now };
    return prune(s);
  }

  function decay(ts, now) {
    var age = Math.max(0, (now || 0) - (ts || 0));
    return Math.pow(2, -age / HALF);
  }

  /* 「지금 섹터 → 후보」 이동 무게 — 많이·최근에 넘어간 곳일수록 크다. */
  function usageWeights(store, from, now) {
    var out = {}, tr = (store && store.tr) || {};
    if (!from) return out;
    Object.keys(tr).forEach(function (k) {
      var i = k.indexOf('>');
      if (i < 0 || k.slice(0, i) !== from) return;
      var to = k.slice(i + 1), p = tr[k] || [0, 0];
      var w = (p[0] || 0) * decay(p[1], now);
      if (to && to !== from && w > 0) out[to] = (out[to] || 0) + w;
    });
    return out;
  }

  /* ---------- ② 후보 고르기(순수 함수 — 시험한다) ---------- */
  function qTokens(search) {
    var q = '';
    try { q = new URLSearchParams(String(search || '')).get('q') || ''; } catch (e) { q = ''; }
    return q.split(/[\s,+/]+/).map(key).filter(function (w) { return w.length >= 2; });
  }

  function rank(D, cur, o) {
    o = o || {};
    var now = o.now || 0, S = (D && D.sectors) || {}, me = S[cur], cand = {}, k;
    if (!me) return [];
    (me.n || []).forEach(function (p) {
      if (!p || !S[p.to] || p.to === cur) return;
      cand[p.to] = { stat: clip01((p.s || 0) / 1000), why: String(p.why || '').split('+').filter(Boolean) };
    });
    var uw = usageWeights(o.store, cur, now);
    for (k in uw) {
      if (!S[k] || k === cur) continue;
      if (!cand[k]) cand[k] = { stat: 0, why: [] };
      /* 최근에 네 번 가까이 오가면 만점 — «한 번 오간 것»과 «습관이 된 것»을 가른다.
         가장 센 후보로 나누어 재면 한 번의 이동도 만점이 되어, 오래된 기록 하나가 순서를 뒤집는다. */
      cand[k].use = Math.min(1, uw[k] / 4);
      if (cand[k].why.indexOf('use') < 0) cand[k].why.push('use');
    }
    var q = (o.q || []).length ? o.q : qTokens(o.search);
    if (q.length) {
      for (k in cand) {
        var g = (S[k].g || []), hit = false;
        for (var i = 0; i < g.length && !hit; i++) {
          var a = key(g[i]);
          if (a.length < 2) continue;
          for (var j = 0; j < q.length; j++) {
            var b = q[j];
            if (b.length >= 2 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)) { hit = true; break; }
          }
        }
        if (hit) { cand[k].ctx = 1; if (cand[k].why.indexOf('q') < 0) cand[k].why.push('q'); }
      }
    }
    var out = [];
    for (k in cand) {
      var c = cand[k], sum = 0, wsum = 0;
      if (c.stat) { sum += WEIGHT.stat * c.stat; wsum += WEIGHT.stat; }
      if (c.use != null) { sum += WEIGHT.use * c.use; wsum += WEIGHT.use; }
      if (c.ctx) { sum += WEIGHT.ctx * c.ctx; wsum += WEIGHT.ctx; }
      out.push({ id: k, s: Math.round(1000 * (wsum ? sum / wsum : 0)), st: c.stat || 0, why: c.why });
    }
    out.sort(function (x, y) { return y.s - x.s || y.st - x.st || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0); });
    return out;
  }

  /* ---------- ③ 가드레일(순수 함수 — 시험한다) ---------- */
  function limits(conn) {
    var t = (conn && conn.effectiveType) || '';
    return t === '3g' ? LIMITS.mid : LIMITS.fast;
  }

  /* 받아도 되는 상태인가 — 안 되면 이유를 돌려준다(화면에 쓰지 않고, 시험·기록에만 쓴다). */
  function guard(st, lim) {
    lim = lim || LIMITS.fast;
    st = st || {};
    if (st.online === false) return 'offline';
    if (st.saveData) return 'save-data';
    if (st.reducedData) return 'reduced-data';
    if (st.effectiveType === '2g' || st.effectiveType === 'slow-2g') return 'slow-network';
    if (st.downlink != null && st.downlink > 0 && st.downlink < 0.4) return 'slow-network';
    if (st.visibility && st.visibility !== 'visible') return 'hidden';
    if ((st.session || 0) >= lim.session) return 'session-cap';
    if ((st.bytes || 0) >= lim.total) return 'byte-cap';
    return null;
  }

  /* 고른 후보 가운데 «상한 안에서» 실제로 받을 것만 — 지면 + (있으면) 작은 자료 하나. */
  function plan(list, D, st, lim) {
    lim = lim || LIMITS.fast;
    st = st || {};
    var S = (D && D.sectors) || {}, seen = st.seen || {}, out = [], bytes = st.bytes || 0;
    for (var i = 0; i < (list || []).length && out.length < lim.sectors; i++) {
      var id = list[i] && list[i].id, s = S[id];
      if (!s || !s.p) continue;
      var page = s.p + '/', pb = s.b || 0;
      if (seen[page] || !pb) continue;                    // 이미 받았거나 크기를 모르면 건너뛴다
      if (pb > lim.entry || bytes + pb > lim.total) continue;
      var urls = [{ u: page, b: pb }], used = pb;
      (s.e || []).forEach(function (e) {
        if (!e || !e[0] || seen[e[0]] || !e[1]) return;
        if (e[1] > lim.entry || bytes + used + e[1] > lim.total) return;
        urls.push({ u: e[0], b: e[1] }); used += e[1];
      });
      bytes += used;
      out.push({ id: id, urls: urls, s: list[i].s });
    }
    return out;
  }

  var API = {
    version: VERSION, KEY: KEY, SKEY: SKEY, LIMITS: LIMITS, WEIGHT: WEIGHT,
    blank: blank, recordVisit: recordVisit, decay: decay, usageWeights: usageWeights,
    qTokens: qTokens, rank: rank, guard: guard, plan: plan, limits: limits
  };

  /* ---------- ④ 브라우저에서 실제로 하는 일 ---------- */
  var d = typeof document !== 'undefined' ? document : null;
  if (d && !window.__jcLinkLoad) {
    window.__jcLinkLoad = true;
    var LS = function () { try { return window.localStorage; } catch (e) { return null; } };
    var SS = function () { try { return window.sessionStorage; } catch (e) { return null; } };
    var cs = d.currentScript, CBASE = cs && cs.src ? cs.src.replace(/assets\/linkload\.js(\?.*)?$/, '')
      : ((window.JCCore && window.JCCore.base) || '');
    var state = { picked: [], skipped: [], reason: '', bytes: 0, at: 0 };

    function read(keyName, def) {
      try { var s = LS(); var v = s && s.getItem(keyName); return v ? JSON.parse(v) : def; } catch (e) { return def; }
    }
    function write(keyName, obj) { try { var s = LS(); if (s) s.setItem(keyName, JSON.stringify(obj)); } catch (e) {} }
    function seenSet() {
      try { var s = SS(), v = s && s.getItem(SKEY); return v ? JSON.parse(v) : {}; } catch (e) { return {}; }
    }
    function markSeen(u) {
      try { var s = SS(); if (!s) return; var m = seenSet(); m[u] = 1; s.setItem(SKEY, JSON.stringify(m)); } catch (e) {}
    }
    function sessionCount() { return +(read(SKEY + ':n', 0) || 0); }
    function bumpSession() { write(SKEY + ':n', sessionCount() + 1); }
    function conn() { return navigator.connection || navigator.mozConnection || navigator.webkitConnection || null; }
    function reduced() {
      try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-data: reduce)').matches); } catch (e) { return false; }
    }
    function nowState() {
      var c = conn();
      return {
        online: navigator.onLine !== false,
        saveData: !!(c && c.saveData),
        effectiveType: (c && c.effectiveType) || '',
        downlink: c && typeof c.downlink === 'number' ? c.downlink : null,
        reducedData: reduced(),
        visibility: d.visibilityState,
        session: sessionCount(),
        bytes: state.bytes,
        seen: seenSet()
      };
    }
    function idle(fn) {
      if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(fn, { timeout: 2500 });
      else setTimeout(fn, 900);
    }

    /* 지금 지면이 섹터인가 — 섹터 장부(tools.js)의 경로와 견준다. 대문·계정·관리 화면은 해당 없음. */
    function currentSector() {
      if (!CBASE) return null;
      var here = location.href.split(/[?#]/)[0];
      if (here.indexOf(CBASE) !== 0) return null;
      var folder = here.slice(CBASE.length).split('/')[0];
      if (!folder) return null;
      var T = window.JC_TOOLS || [];
      for (var i = 0; i < T.length; i++) {
        if (String(T[i].path || '').replace(/^\.\//, '').replace(/\/$/, '') === folder) return T[i];
      }
      return null;
    }

    /* 한 주소를 낮은 우선순위로 받아 둔다. 상한을 넘는 응답은 본문을 읽지 않고 버린다. */
    var inflight = [];
    function grab(u, cap, ms) {
      return new Promise(function (resolve) {
        var done = false, ctl = typeof AbortController === 'function' ? new AbortController() : null, t;
        function end(v) { if (done) return; done = true; clearTimeout(t); resolve(v); }
        t = setTimeout(function () { if (ctl) { try { ctl.abort(); } catch (e) {} } end({ ok: false, why: 'timeout' }); }, ms);
        var opt = { credentials: 'same-origin', cache: 'default' };
        if (ctl) opt.signal = ctl.signal;
        try { opt.priority = 'low'; } catch (e) {}
        var p;
        try { p = fetch(CBASE + u, opt); } catch (e) { return end({ ok: false, why: 'error' }); }
        inflight.push(ctl);
        p.then(function (r) {
          if (!r || !r.ok) return end({ ok: false, why: 'status' });
          var len = +(r.headers.get('content-length') || 0);
          if (len && len > cap) { try { r.body && r.body.cancel && r.body.cancel(); } catch (e) {} return end({ ok: false, why: 'too-big' }); }
          var ct = r.headers.get('content-type') || '';
          if (ct && !/text\/html|application\/json/i.test(ct)) return end({ ok: false, why: 'type' });
          if (!r.body) return end({ ok: true, bytes: len });
          return r.text().then(function (txt) { end({ ok: true, bytes: txt ? txt.length : len }); }, function () { end({ ok: false, why: 'body' }); });
        }, function (e) { end({ ok: false, why: (e && e.name === 'AbortError') ? 'aborted' : 'error' }); });
      });
    }

    function run() {
      var me = currentSector();
      if (!me) return;   // 섬터 지면이 아니거나(대문·계정·관리) 장부가 아직 안 왔다 — 아래에서 한 번 더 본다
      state.at = Date.now();
      try {
        var store = read(KEY, blank());
        write(KEY, recordVisit(store, me.id, state.at, me.title));
      } catch (e) {}
      var lim = limits(conn());
      var early = guard(nowState(), lim);
      if (early) { state.reason = early; return; }
      idle(function () {
        var again = guard(nowState(), lim);
        if (again) { state.reason = again; return; }
        fetch(CBASE + DATA, { credentials: 'same-origin' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (D) {
            if (!D || !D.sectors || !D.sectors[me.id]) { state.reason = 'no-data'; return; }
            var st = nowState();
            var list = plan(rank(D, me.id, { now: Date.now(), store: read(KEY, blank()), search: location.search }), D, st, lim);
            if (!list.length) { state.reason = 'nothing-fits'; return; }
            var i = 0;
            (function next() {
              if (i >= list.length) { state.reason = state.reason || 'done'; return; }
              var job = list[i++], j = 0;
              (function step() {
                var now = guard(nowState(), lim);
                if (now) { state.reason = now; return; }
                if (j >= job.urls.length) return next();
                var item = job.urls[j++];
                grab(item.u, lim.entry, 8000).then(function (res) {
                  markSeen(item.u);
                  if (res.ok) {
                    state.bytes += res.bytes || item.b || 0;
                    bumpSession();
                    state.picked.push(item.u);
                  } else {
                    state.skipped.push(item.u + ':' + res.why);
                  }
                  if (res.ok) setTimeout(step, 350); else step();
                });
              })();
            })();
          }, function () { state.reason = 'no-data'; });
      });
    }

    /* 섬터 장부(tools.js)가 아직 안 붙였으면 잡시 뒤 다시 본다 — 미리 받기는 늦어도 되고, 놓치면 안 된다. */
    function start(n) {
      if (window.JC_TOOLS && window.JC_TOOLS.length) return run();
      if ((n || 0) >= 4) return;
      setTimeout(function () { start((n || 0) + 1); }, 400);
    }

    window.addEventListener('pagehide', function () {
      inflight.forEach(function (c) { try { c && c.abort(); } catch (e) {} });
    });
    if (d.readyState === 'complete') setTimeout(start, 600);
    else window.addEventListener('load', function () { setTimeout(start, 600); }, { once: true });

    API.state = function () { return { picked: state.picked.slice(), skipped: state.skipped.slice(), reason: state.reason, bytes: state.bytes }; };
    API.run = run;
  }

  if (typeof window !== 'undefined') window.JCLinkLoad = API;
  if (typeof module === 'object' && module && module.exports) module.exports = API;
})(typeof globalThis !== 'undefined' ? globalThis : this);
