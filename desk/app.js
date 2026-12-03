/* desk/app.js — 업무 데스크 화면.
 *
 * 하는 일
 *  1) 업무 단계판: desk/data/board.json(단계 묶음·«이럴 때» 한 줄) + assets/tools.js(JC_TOOLS: 도구 이름·주소).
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

  var st = { board: null, stage: 0, thread: [], busy: false };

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
  function boardIds() {
    var out = {};
    (st.board ? st.board.stages : []).forEach(function (s) { s.tools.forEach(function (t) { out[t.id] = t; }); });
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
    var ask = which !== 'board';
    $('tabAsk').setAttribute('aria-selected', ask ? 'true' : 'false');
    $('tabBoard').setAttribute('aria-selected', ask ? 'false' : 'true');
    $('ask').hidden = !ask;
    $('board').hidden = ask;
    $('composer').hidden = !ask && window.innerWidth < 900;
  }
  function initTabs() {
    $('tabAsk').addEventListener('click', function () { showTab('ask'); });
    $('tabBoard').addEventListener('click', function () { showTab('board'); });
    showTab('ask');
    window.addEventListener('resize', function () {
      if (window.innerWidth >= 900) $('composer').hidden = false;
      else $('composer').hidden = $('tabBoard').getAttribute('aria-selected') === 'true';
    });
  }

  /* ── 업무 단계판 ───────────────────────────────────── */
  function renderStages() {
    var b = st.board;
    var count = 0;
    b.stages.forEach(function (s) { count += s.tools.length; });
    $('boardSub').textContent = b.stages.length + '단계 · 도구 ' + count + '가지';
    $('stages').innerHTML = b.stages.map(function (s, i) {
      return '<button type="button" role="tab" class="press" data-i="' + i + '" aria-selected="' + (i === st.stage) + '">' +
        '<span class="no">' + String(i + 1).padStart(2, '0') + '</span><span>' + esc(s.label) + '</span></button>';
    }).join('');
    renderTools();
  }
  function renderTools() {
    var s = st.board.stages[st.stage];
    var html = '<p class="tools-lead">' + esc(s.lead) + '</p>';
    s.tools.forEach(function (t) {
      var tool = toolById(t.id);
      if (!tool) return;                         // 장부에 없는 도구는 그리지 않는다(빈 칸 0)
      html += '<a class="tool press" href="' + esc(local(tool.path)) + '">' +
        '<b>' + esc(tool.title) + '</b><span>' + esc(t.when) + '</span><i aria-hidden="true">→</i></a>';
    });
    var box = $('tools');
    box.innerHTML = html;
    enter(box);
  }
  function initBoard() {
    $('stages').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-i]');
      if (!btn) return;
      st.stage = +btn.getAttribute('data-i');
      Array.prototype.forEach.call($('stages').children, function (b, i) { b.setAttribute('aria-selected', i === st.stage ? 'true' : 'false'); });
      renderTools();
    });
    return fetch('/desk/data/board.json', { cache: 'default' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        st.board = j;
        renderStages();
        $('asks').innerHTML = (j.asks || []).map(function (q) {
          return '<li><button type="button" class="press">' + esc(q) + '</button></li>';
        }).join('');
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
    $('askH').hidden = st.thread.length === 0;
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
