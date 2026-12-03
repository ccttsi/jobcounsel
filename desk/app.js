/* desk/app.js — 업무 데스크 화면.
 *
 * 하는 일
 *  1) 파트판: 메인에 사업·내담자 유형(=파트)을 먼저 띄우고, 파트를 누르면 그 일의 핵심 도구만 모아 보인다.
 *     desk/data/board.json(파트·도구 순서·«이럴 때» 한 줄) + assets/tools.js(JC_TOOLS: 도구 이름·주소).
 *     한 도구가 여러 파트에 들어간다. 연 파트는 주소(#p=…)에 남아 뒤로가기·공유 주소로 돌아온다.
 *  2) 비서: 질문 → 자료실 검색 엔진(assistant/search.js)·근거 조각(assistant/chunks.js)으로 근거를 고르고
 *     → /api/desk-ask(키 없는 서버 대화)에 보낸다 → 답·근거·«이어서 쓸 도구» 단추를 그린다.
 *     서버가 답을 못 쓰면(한도·시간 초과) 찾은 자료만으로 같은 모양의 카드를 그린다(빈 화면 0).
 *  3) 대화는 이 탭(sessionStorage)에만 둔다 — 도구를 열었다 돌아와도 이어지고, 탭을 닫으면 사라진다.
 *     질문의 이름·연락처는 보내기 전에 assets/pii-mask.js로 가린다(서버가 한 번 더 가린다).
 * 화면을 밖으로 내보내는 기능은 없다(헌법 제3조).
 */
(function () {
  'use strict';
  var d = document;
  var $ = function (id) { return d.getElementById(id); };
  var KEY = 'desk-thread-v1';
  var MAX_TURNS = 20;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var st = { board: null, part: null, thread: [], busy: false };

  /* ── 공통 ─────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* 자료실 안 주소만 받는다 — './pay-calc/?q=…' → '/pay-calc/?q=…'. 밖으로 나가는 주소는 버린다. */
  function local(u) {
    u = String(u || '');
    if (/^\.\//.test(u)) return '/' + u.slice(2);
    if (/^\/(?!\/)/.test(u)) return u;
    return '';
  }
  function sectorOf(u) {
    var m = /^\/([a-z0-9-]+)\//.exec(local(u));
    return m ? m[1] : '';
  }
  function tools() { return window.JC_TOOLS || []; }
  function toolById(id) {
    var list = tools();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }
  function toolRef(x) { return typeof x === 'string' ? { id: x } : (x || {}); }
  function partById(id) {
    var ps = st.board ? st.board.parts : [];
    for (var i = 0; i < ps.length; i++) if (ps[i].id === id) return ps[i];
    return null;
  }
  /* 데스크에 올린 도구 전부 — 지금 연 파트의 도구가 앞에 선다(이어서 쓸 도구 고르기). */
  function boardIds() {
    var out = {}, order = [];
    var ps = st.board ? st.board.parts.slice() : [];
    if (st.part) ps.unshift(st.part);
    ps.forEach(function (p) {
      p.tools.forEach(function (x) { var id = toolRef(x).id; if (!out[id]) { out[id] = order.length + 1; order.push(id); } });
    });
    return out;
  }
  function enter(el, cls) {
    if (reduce || !el) return;
    el.classList.add(cls || 'enter');
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.remove(cls || 'enter'); }); });
  }
  function save() {
    try { sessionStorage.setItem(KEY, JSON.stringify(st.thread.slice(-MAX_TURNS))); } catch (e) {}
  }
  function load() {
    try {
      var j = JSON.parse(sessionStorage.getItem(KEY) || '[]');
      if (Array.isArray(j)) st.thread = j.filter(function (t) { return t && t.q && !t.wait; });
    } catch (e) {}
  }

  /* ── 테마(밝게 → 어둡게 → 자동) ─────────────────────── */
  var THEMES = ['light', 'dark', 'auto'];
  var THEME_TXT = { light: '밝게', dark: '어둡게', auto: '자동' };
  function applyTheme(t) {
    var dark = t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    d.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    d.documentElement.setAttribute('data-theme-pref', t);
    $('themeBtn').setAttribute('aria-label', '화면 밝기: ' + THEME_TXT[t]);
  }
  function initTheme() {
    var t = d.documentElement.getAttribute('data-theme-pref') || 'auto';
    applyTheme(t);
    $('themeBtn').addEventListener('click', function () {
      var cur = d.documentElement.getAttribute('data-theme-pref') || 'auto';
      var next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
      try { localStorage.setItem('desk-theme', next); } catch (e) {}
      applyTheme(next);
    });
    if (window.matchMedia) {
      var mq = matchMedia('(prefers-color-scheme: dark)');
      var on = function () { if ((d.documentElement.getAttribute('data-theme-pref') || 'auto') === 'auto') applyTheme('auto'); };
      if (mq.addEventListener) mq.addEventListener('change', on);
    }
  }

  /* ── 휴대폰 보기 바꾸기(비서 | 업무 도구) ───────────── */
  function showTab(which) {
    var ask = which === 'ask';
    $('tabAsk').setAttribute('aria-selected', ask ? 'true' : 'false');
    $('tabBoard').setAttribute('aria-selected', ask ? 'false' : 'true');
    $('ask').hidden = !ask;
    $('board').hidden = ask;
    $('composer').hidden = !ask && window.innerWidth < 900;
  }
  function initTabs() {
    $('tabAsk').addEventListener('click', function () { showTab('ask'); });
    $('tabBoard').addEventListener('click', function () { if (window.innerWidth < 900) window.scrollTo(0, 0); });
    $('tabBoard').addEventListener('click', function () { showTab('board'); });
    showTab('board');
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 900) $('composer').hidden = false;
      else $('composer').hidden = $('tabBoard').getAttribute('aria-selected') === 'true';
    });
  }

  /* ── 파트판 ─────────────────────────────────────── */
  function toolCount(p) {
    var n = 0;
    p.tools.forEach(function (x) { if (toolById(toolRef(x).id)) n++; });
    return n;
  }
  function renderHome() {
    var b = st.board;
    $('groups').innerHTML = b.groups.map(function (g) {
      var parts = b.parts.filter(function (p) { return p.group === g.id; });
      if (!parts.length) return '';
      return '<section class="grp" data-g="' + esc(g.id) + '"><div class="grp-h"><h2>' + esc(g.label) + '</h2><p>' + esc(g.lead) + '</p></div>' +
        '<ul class="parts">' + parts.map(function (p) {
          return '<li><button type="button" class="pcard press" data-p="' + esc(p.id) + '"><b>' + esc(p.label) + '</b>' +
            '<span>' + esc(p.lead) + '</span><small>도구 ' + toolCount(p) + '</small></button></li>';
        }).join('') + '</ul></section>';
    }).join('');
  }
  function renderPart(p) {
    var g = null;
    st.board.groups.forEach(function (x) { if (x.id === p.group) g = x; });
    $('partG').textContent = g ? g.label : '';
    $('partT').textContent = p.label;
    $('partS').textContent = p.lead;
    var html = '';
    p.tools.forEach(function (x) {
      var r = toolRef(x), tool = toolById(r.id);
      if (!tool) return;                         // 장부에 없는 도구는 그리지 않는다(빈 칸 0)
      var when = r.when || st.board.tools[r.id] || '';
      html += '<a class="tool press" href="' + esc(local(tool.path)) + '">' +
        '<b>' + esc(tool.title) + '</b>' + (when ? '<span>' + esc(when) + '</span>' : '') + '<i aria-hidden="true">→</i></a>';
    });
    $('tools').innerHTML = html;
    $('partAsks').innerHTML = (p.asks || []).map(function (q) {
      return '<li><button type="button" class="press">' + esc(q) + '</button></li>';
    }).join('');
    $('partAsks').parentNode.hidden = !(p.asks && p.asks.length);
    enter($('tools'));
  }
  /* 파트 열기·닫기 — 주소의 #p= 와 함께 움직인다. */
  function openPart(id, push) {
    var p = id ? partById(id) : null;
    st.part = p;
    $('home').hidden = !!p;
    $('part').hidden = !p;
    $('askT').textContent = p ? '비서 · ' + p.short : '비서';
    if (p) renderPart(p);
    else enter($('groups'));
    if (push) {
      var url = location.pathname + location.search + (p ? '#p=' + p.id : '');
      try { history[p ? 'pushState' : 'replaceState']({ p: p ? p.id : '' }, '', url); } catch (e) {}
    }
    var board = $('board');
    if (board.scrollTop) board.scrollTop = 0;
    if (window.innerWidth < 900) window.scrollTo(0, 0);
    if (p && push) { var bk = $('back'); if (bk) bk.focus({ preventScroll: true }); }
  }
  function partFromHash() {
    var m = /[#&]p=([a-z0-9-]+)/.exec(location.hash || '');
    return m ? m[1] : '';
  }
  function initBoard() {
    $('groups').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-p]');
      if (btn) openPart(btn.getAttribute('data-p'), true);
    });
    $('back').addEventListener('click', function () {
      if (history.state && history.state.p) history.back();
      else openPart('', true);
    });
    window.addEventListener('popstate', function () { openPart(partFromHash(), false); });
    $('partAsks').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      if (window.innerWidth < 900) showTab('ask');
      ask(b.textContent);
    });
    return fetch('/desk/data/board.json', { cache: 'default' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        st.board = j;
        renderHome();
        $('asks').innerHTML = (j.asks || []).map(function (q) {
          return '<li><button type="button" class="press">' + esc(q) + '</button></li>';
        }).join('');
        openPart(partFromHash(), false);
      });
  }

  /* ── 검색·근거(브라우저 안 — 네트워크는 정적 색인 파일뿐) ── */
  var loaded = {};
  function script(src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise(function (ok) {
      var s = d.createElement('script');
      s.src = src; s.onload = ok; s.onerror = ok;
      d.head.appendChild(s);
    });
    return loaded[src];
  }
  var engine = null;
  function warm() {
    if (engine) return engine;
    engine = Promise.all([
      script('/assistant/search.js').then(function () {
        return window.JCAssistSearch ? window.JCAssistSearch.load() : null;
      }),
      script('/assistant/chunks.js').then(function () {
        if (!window.JCAssistChunks) return null;
        return fetch('/assistant/data/chunks.json', { cache: 'default' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) { if (j) window.JCAssistChunks.use(j); })
          .catch(function () {});
      }),
    ]).catch(function () {});
    return engine;
  }
  function evidence(q, prev) {
    var hits = [];
    var S = window.JCAssistSearch;
    if (S && S.ready()) {
      var opt = { limit: 6 };
      if (prev && prev.length) opt.ctx = prev;
      try {
        hits = S.search(q, opt).map(function (x) {
          return { title: x.title, sector: x.sectorTitle || x.sector, sid: x.sector, url: x.url, snippet: x.snippet || '' };
        });
      } catch (e) { hits = []; }
    }
    var list = hits;
    var C = window.JCAssistChunks;
    if (C && C.ready && C.ready()) {
      try { list = C.evidence(q, hits); } catch (e) { list = hits; }
    }
    return list.slice(0, 6).map(function (e) {
      return { title: e.title, sector: e.sector, url: e.url, snippet: e.snippet, sid: e.sid || sectorOf(e.url) };
    });
  }

  /* ── 이어서 쓸 도구 — 근거가 가리킨 도구 중 업무판에 있는 것 최대 3 ── */
  function nextTools(refs, ev, tool) {
    var on = boardIds(), out = [], seen = {};
    function add(id, url) {
      if (!id || seen[id] || !on[id] || out.length >= 3) return;
      var t = toolById(id);
      if (!t) return;
      seen[id] = 1;
      out.push({ id: id, title: t.title, url: local(url) || local(t.path) });
    }
    if (tool) add(tool, '');
    /* 지금 연 파트의 도구가 근거에 있으면 먼저 — 그다음 근거 순서대로. */
    if (st.part) {
      var inPart = {};
      st.part.tools.forEach(function (x) { inPart[toolRef(x).id] = 1; });
      (refs || []).concat(ev || []).forEach(function (r) {
        var id = r.sid || sectorOf(r.url);
        if (inPart[id]) add(id, r.url);
      });
    }
    (refs || []).forEach(function (r) { add(sectorOf(r.url), r.url); });
    (ev || []).forEach(function (e) { add(e.sid || sectorOf(e.url), e.url); });
    return out;
  }

  /* ── 답 글 — 평문 + 짧은 목록 + **굵게** 만 받는다(HTML은 모두 글자로) ── */
  function rich(text) {
    var lines = esc(text).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').split(/\n/);
    var html = '', list = null;
    function close() { if (list) { html += '</' + list + '>'; list = null; } }
    lines.forEach(function (ln) {
      var t = ln.trim();
      var ul = /^([-·•*])\s+(.+)$/.exec(t), ol = /^(\d+)[.)]\s+(.+)$/.exec(t);
      if (ul || ol) {
        var kind = ul ? 'ul' : 'ol';
        if (list !== kind) { close(); html += '<' + kind + '>'; list = kind; }
        html += '<li>' + (ul ? ul[2] : ol[2]) + '</li>';
      } else if (!t) {
        close();
      } else {
        close();
        html += '<p>' + t.replace(/^#{1,4}\s*/, '') + '</p>';
      }
    });
    close();
    return html;
  }

  /* ── 대화 그리기 ───────────────────────────────────── */
  var PROVIDER = { calc: '법정 산식 계산', groq: '자료실 근거 답', 'workers-ai': '자료실 근거 답', scope: '범위 밖', guard: '안내', router: '안내' };
  function turnHtml(t) {
    var h = '<div class="qb">' + esc(t.q) + '</div>';
    if (t.mask) h += '<div class="mask-tag">' + esc(t.mask) + '</div>';
    if (t.wait) {
      return h + '<div class="ab wait" role="status"><span>' + esc(t.stage || '자료 찾는 중') + '</span><div class="bar' + (t.go ? ' go' : '') + '"><i></i></div></div>';
    }
    h += '<div class="ab">';
    if (t.fallback) {
      h += '<div class="ab-h"><span class="badge warn">찾은 자료</span></div>' +
        '<div class="ab-body"><p>지금은 답을 쓰지 못했어요. 아래 자료에서 바로 확인할 수 있어요.</p></div>';
    } else {
      h += '<div class="ab-h"><span class="badge">' + esc(PROVIDER[t.provider] || '답') + '</span></div>' +
        '<div class="ab-body">' + rich(t.a) + '</div>';
    }
    var refs = t.refs || [];
    if (refs.length) {
      h += '<div class="sub"><p class="sub-t">' + (t.fallback ? '찾은 자료' : '확인한 근거') + '</p><ol class="refs">' +
        refs.map(function (r, i) {
          return '<li><a class="press" href="' + esc(local(r.url)) + '"><span class="n">' + (i + 1) + '</span><span>' + esc(r.title) +
            '</span><span class="s">' + esc(r.sector || '') + '</span></a></li>';
        }).join('') + '</ol></div>';
    }
    if (t.tools && t.tools.length) {
      h += '<div class="sub"><p class="sub-t">이어서 쓸 도구</p><div class="go-tools">' +
        t.tools.map(function (x) { return '<a class="press" href="' + esc(x.url) + '">' + esc(x.title) + '</a>'; }).join('') +
        '</div></div>';
    }
    return h + '</div>';
  }
  function render(newTurn) {
    var th = $('thread');
    var hello = $('hello');
    hello.hidden = st.thread.length > 0;
    $('newChat').hidden = st.thread.length === 0;
    Array.prototype.slice.call(th.querySelectorAll('.turn')).forEach(function (n) { n.remove(); });
    st.thread.forEach(function (t) {
      var el = d.createElement('div');
      el.className = 'turn';
      el.innerHTML = turnHtml(t);
      th.appendChild(el);
      if (t === newTurn) enter(el);
      if (t.wait && !t.go) {
        t.go = true;
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          var bar = el.querySelector('.bar'); if (bar) bar.classList.add('go');
        }); });
      }
    });
  }
  function scrollEnd() {
    var th = $('thread');
    if (window.innerWidth >= 900) th.scrollTop = th.scrollHeight;
    else window.scrollTo(0, d.documentElement.scrollHeight);
  }

  /* ── 묻기 ─────────────────────────────────────────── */
  function maskInfo(q) {
    var M = window.JCPiiMask;
    if (!M) return { q: q, note: '' };
    try {
      var m = M.mask(q);
      return { q: m.text, note: m.total ? (m.labels.join('·') + ' ' + m.total + '곳 가려서 보냄') : '' };
    } catch (e) { return { q: q, note: '' }; }
  }
  function prevQs(turn) {
    var out = [];
    for (var i = st.thread.indexOf(turn) - 1; i >= 0 && out.length < 2; i--) {
      var t = st.thread[i];
      if (t && t.q && !t.fallback && t.provider !== 'scope' && t.provider !== 'guard') out.unshift(t.q);
    }
    return out;
  }
  function ask(raw) {
    raw = String(raw || '').trim();
    if (raw.length < 2 || st.busy) return;
    var m = maskInfo(raw);
    var turn = { q: m.q, mask: m.note, wait: true, stage: '자료 찾는 중' };
    st.thread.push(turn);
    st.busy = true;
    $('send').disabled = true;
    $('q').value = '';
    sizeInput(); noteInput();
    render(turn); scrollEnd();

    var prev = prevQs(turn);
    warm().then(function () {
      var ev = evidence(m.q, prev);
      turn.stage = '답 쓰는 중';
      var span = $('thread').querySelector('.turn:last-child .wait span');
      if (span) span.textContent = turn.stage;
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
      return fetch('/api/desk-ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ q: m.q, prev: prev, evidence: ev.map(function (e) { return { title: e.title, sector: e.sector, url: e.url, snippet: e.snippet }; }) }),
        signal: ctrl ? ctrl.signal : undefined,
      })
        .then(function (r) { return r.json().catch(function () { return { ok: false }; }); })
        .catch(function () { return { ok: false }; })
        .then(function (j) {
          clearTimeout(timer);
          finish(turn, j, ev);
        });
    });
  }
  function finish(turn, j, ev) {
    turn.wait = false;
    delete turn.stage; delete turn.go;
    if (j && j.ok && j.answer) {
      turn.a = j.answer;
      turn.provider = j.provider || '';
      turn.refs = (j.references || []).map(function (r) { return { title: r.title, sector: r.sector, url: local(r.url) }; })
        .filter(function (r) { return r.url; });
      turn.tools = (turn.provider === 'scope' || turn.provider === 'guard') ? [] : nextTools(turn.refs, ev, j.tool);
    } else if (j && j.message) {
      turn.a = j.message;
      turn.provider = 'router';
      turn.refs = []; turn.tools = [];
    } else {
      turn.fallback = true;
      turn.refs = ev.slice(0, 4).map(function (e) { return { title: e.title, sector: e.sector, url: local(e.url) }; })
        .filter(function (r) { return r.url; });
      turn.tools = nextTools([], ev, '');
    }
    st.busy = false;
    $('send').disabled = false;
    save();
    render();
    var last = $('thread').querySelector('.turn:last-child');
    if (last && window.innerWidth >= 900) $('thread').scrollTop = last.offsetTop - 12;
    else if (last) last.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
  }

  /* ── 입력칸 ───────────────────────────────────────── */
  var baseNote = '';
  function sizeInput() {
    var ta = $('q');
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight + 2, 148) + 'px';
  }
  function noteInput() {
    var note = $('note');
    var m = maskInfo($('q').value);
    if (m.note) { note.textContent = m.note.replace('가려서 보냄', '은 가려서 보내요'); note.classList.add('mask'); }
    else { note.textContent = baseNote; note.classList.remove('mask'); }
  }
  function initComposer() {
    baseNote = $('note').textContent;
    var ta = $('q');
    $('composer').addEventListener('submit', function (e) { e.preventDefault(); ask(ta.value); });
    ta.addEventListener('input', function () { sizeInput(); noteInput(); });
    ta.addEventListener('focus', warm, { once: true });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.innerWidth >= 900) { e.preventDefault(); ask(ta.value); }
    });
    $('asks').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) ask(b.textContent);
    });
    $('newChat').addEventListener('click', function () {
      if (st.busy) return;
      st.thread = [];
      save(); render();
      ta.focus();
    });
  }

  function boot() {
    initTheme();
    initTabs();
    initComposer();
    load();
    render();
    initBoard().catch(function () {
      $('tools').innerHTML = '<p class="tools-lead">업무 단계판을 불러오지 못했어요. 새로고침하면 다시 받아 옵니다.</p>';
    });
    /* 쉬는 시간에 검색 색인을 미리 받아 둔다 — 첫 질문이 빨라진다. 데이터 절약 모드에서는 입력칸을 누를 때 받는다. */
    var c = navigator.connection;
    if (!(c && (c.saveData || /2g/.test(c.effectiveType || '')))) {
      (window.requestIdleCallback || function (f) { setTimeout(f, 1200); })(function () { warm(); });
    }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
