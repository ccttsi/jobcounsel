/* desk/app.js — 일다리 화면.
 *
 * 하는 일
 *  1) 다리 놓기: 왼쪽 둑(A · 사람 = 내담자 파트)과 오른쪽 둑(B · 일 = 사업 파트)에서 한 칸씩 고르면
 *     가운데 상판에 도구가 «양쪽 모두 / 사람 쪽 / 일 쪽» 줄로 모인다. 한쪽만 골라도 된다.
 *     desk/data/board.json(파트·도구 순서·«이럴 때» 한 줄) + assets/tools.js(JC_TOOLS: 도구 이름·주소).
 *     고른 짝은 주소(#c=…&w=…)에 남는다(옛 주소 #p= 도 받는다).
 *  2) 비서: 질문 → 자료실 비서와 «같은» 앞단을 그대로 탄다.
 *     · 이어지는 질문 다시 쓰기(assistant/rewrite.js) — «그럼 수습 기간엔요?»에 앞 질문의 주제어를 붙여
 *       검색·근거 고르기에만 쓴다(비서에게 가는 질문은 사용자가 쓴 그대로).
 *     · 제도·법령 지식 그래프(assistant/graph.js + data/graph.json) — 질문의 제도에서 예외·제한·근거 법령을
 *       펼쳐 지침(body.graph)과 근거(섹터)에 함께 싣고, 답 아래에 두 줄까지 보인다. 다리에서는 그래프 문턱을
 *       한 격자 좁혔다 — 제도·요건·예외·법령 노드에 3글자 이상으로 닿았을 때만·1칸 관계만(두 글자 흔한 말로
 *       엉뚱한 제도가 섞이지 않게, graphOf·relRows 참고).
 *     · 뜻 벡터(/api/embed → assistant/search.js setQueryVector) — 질문과 뜻이 가까운 섹터를 조금 민다.
 *     · 선참조 지도(search.js map·route) — 지침이 후보 섹터를 먼저 보게 한다.
 *     → 근거는 검색 엔진(assistant/search.js)·근거 조각(assistant/chunks.js)이 고르고,
 *     → /api/desk-ask(키 없는 서버 대화)에 답을 부탁한다 → 답·근거·«이어서 쓸 도구» 단추를 그린다.
 *     서버가 답을 못 쓰면(한도·시간 초과) 찾은 자료만으로 같은 모양의 카드를 그린다(빈 화면 0).
 *     그래프·벡터·색인이 아직 없거나 못 받아도 검색 근거만으로 그대로 돈다(무중단 폴백).
 *     · 로그인했으면(자료실과 같은 jc-sync-session) 요청에 계정 토큰을 함께 싣는다 — 그 계정에 «내 Gemini 키»가
 *       등록돼 있으면 서버가 공용 무료 한도(1분 6회·하루 60회) 대신 그 키로 답하고, 답 머리에 «내 Gemini 키 · 한도 없음»이 붙는다.
 *       키가 없거나 틀렸거나 로그인이 만료됐으면 서버가 조용히 공용 무료로 내려간다(화면은 구분할 필요 없다).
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

  var st = { board: null, c: null, w: null, mode: 'tools', thread: [], busy: false };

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
    if (st.w) ps.unshift(st.w);
    if (st.c) ps.unshift(st.c);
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

  /* ── 화면 설정(테마 4종·글자 크기)은 desk/settings.js 가 맡는다 — 자료실(witw)과 같은 키·같은 규칙.
        첫 그림 전 적용은 index.html 머리 스크립트가 이미 했다(깜빡임 0). 여기서는 단추만 살린다. ── */
  function initLook() {
    if (window.DeskLook && !window.__deskLookReady) window.DeskLook.init();
  }

  /* ── 머리말 접기·펼치기(상태는 이 기기의 desk-hf 하나, 첫 값은 index.html 머리 스크립트가 정한다) ── */
  function initFold() {
    var btn = $('foldBtn'), top = d.querySelector('.top');
    if (!btn || !top) return;
    function paint() {
      var off = d.documentElement.getAttribute('data-desk-hf') === 'off';
      btn.setAttribute('aria-expanded', off ? 'false' : 'true');
      btn.setAttribute('aria-label', off ? '머리말 펼치기' : '머리말 접기');
      btn.title = off ? '머리말 펼치기' : '머리말 접기';
    }
    btn.addEventListener('click', function () {
      var off = d.documentElement.getAttribute('data-desk-hf') !== 'off';
      if (off) d.documentElement.setAttribute('data-desk-hf', 'off'); else d.documentElement.removeAttribute('data-desk-hf');
      try { localStorage.setItem('desk-hf', off ? 'off' : 'on'); } catch (e) {}
      top.classList.remove('hf-in'); void top.offsetWidth; top.classList.add('hf-in');
      paint();
    });
    paint();
  }

  /* ── 상판 보기(도구 | 대화) ─────────────────────── */
  function showMode(which) {
    var chat = which === 'chat';
    st.mode = chat ? 'chat' : 'tools';
    $('modeChat').setAttribute('aria-selected', chat ? 'true' : 'false');
    $('modeTools').setAttribute('aria-selected', chat ? 'false' : 'true');
    $('chat').hidden = !chat;
    $('tools').hidden = chat;
    /* 대화를 처음 열 때 지식 그래프를 받아 둔다 — 타자를 처기 전에 도착해야 첫 질문부터 예외·제한이 붙는다. */
    if (chat) warmGraph();
  }
  function initModes() {
    $('modeTools').addEventListener('click', function () { showMode('tools'); });
    $('modeChat').addEventListener('click', function () { showMode('chat'); });
    $('clearSel').addEventListener('click', function () { st.c = null; st.w = null; bridge(true); });
    showMode('tools');
  }

  /* ── 다리: 왼쪽 둑(사람) · 오른쪽 둑(일) ───────────── */
  function toolCount(p) {
    var n = 0;
    p.tools.forEach(function (x) { if (toolById(toolRef(x).id)) n++; });
    return n;
  }
  function pierHtml(p, i) {
    return '<li><button type="button" class="pier press" data-p="' + esc(p.id) + '" aria-pressed="false" title="' + esc(p.label + ' · ' + p.lead) + '">' +
      '<b><span class="pl">' + esc(p.label) + '</span><span class="ps">' + esc(p.short) + '</span></b>' +
      '<span class="n" aria-label="도구 ' + toolCount(p) + '개">' + toolCount(p) + '</span>' +
      '<span class="ld">' + esc(p.lead) + '</span></button></li>';
  }
  /* 묶음(band)마다 작은 머리줄을 끼우고, 번호는 둑 안에서 01부터 끊김 없이 센다. 묶음이 없으면 그냥 나열. */
  function bankHtml(gid) {
    var g = (st.board.groups || []).filter(function (x) { return x.id === gid; })[0] || {};
    var ps = st.board.parts.filter(function (p) { return p.group === gid; });
    var bands = g.bands || [];
    if (!bands.length) return ps.map(pierHtml).join('');
    var i = 0, html = '';
    bands.concat([{ id: '', label: '' }]).forEach(function (b) {
      var inB = ps.filter(function (p) { return b.id ? p.band === b.id : !bands.some(function (x) { return x.id === p.band; }); });
      if (!inB.length) return;
      if (b.label) html += '<li class="band" role="presentation"><span>' + esc(b.label) + '</span><i>' + inB.length + '</i></li>';
      /* 묶음의 마지막 칸이 줄을 다 못 채우면 남은 칸만큼 늘려 표 모서리를 닫는다(3칸·2칸 격자 각각) */
      var r3 = 3 - (inB.length % 3 || 3) + 1, r2 = 2 - (inB.length % 2 || 2) + 1;
      inB.forEach(function (p, k) {
        var h = pierHtml(p, i++);
        if (k === inB.length - 1) h = h.replace('<li>', '<li class="s3-' + r3 + ' s2-' + r2 + '">');
        html += h;
      });
    });
    return html;
  }
  function renderPiers() {
    $('piersC').innerHTML = bankHtml('client');
    $('piersW').innerHTML = bankHtml('program');
  }
  /* 한 파트의 도구 → [{id, when}] (장부에 없는 도구는 뺀다 — 빈 칸 0) */
  function partTools(p) {
    var out = [];
    (p ? p.tools : []).forEach(function (x) {
      var r = toolRef(x);
      if (toolById(r.id)) out.push({ id: r.id, when: r.when || st.board.tools[r.id] || '' });
    });
    return out;
  }
  var rowNo = 0;
  function rowHtml(r, side, cls) {
    var t = toolById(r.id), k = (st.board.kinds || {})[r.id] || '';
    rowNo++;
    /* «×21»은 여러 파트에 걸친 도구 수 — 숫자만 보면 모르므로 툴팁으로 풀어 둔다(2026-12-28) */
    var freq = /^×\d+$/.test(side);
    var sideTip = freq ? ' title="상담 영역 ' + esc(side.slice(1)) + '곳에서 함께 쓰는 도구"' : '';
    return '<a class="row press" href="' + esc(local(t.path)) + '" data-n="' + rowNo + '">' +
      '<span class="no" aria-hidden="true">' + (rowNo < 10 ? '0' : '') + rowNo + '</span>' +
      '<span class="side' + (cls ? ' ' + cls : '') + '"' + sideTip + '>' + esc(side) + '</span>' +
      '<b>' + esc(t.title) + '</b>' + (k ? '<span class="kd">' + esc(k) + '</span>' : '') +
      (r.when ? '<span class="w">' + esc(r.when) + '</span>' : '') +
      '<span class="ar" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5L10.5 8 6 12.5"/></svg></span></a>';
  }
  function lane(lbl, sub, rows, side, cls) {
    if (!rows.length) return '';
    return '<div class="lane"><span class="lbl">' + esc(lbl) + '</span><span>' + esc(sub) + '</span></div>' +
      '<div class="rows stagger' + (rows.length > 3 ? ' two' : '') + '">' +
      rows.map(function (r) { return rowHtml(r, side, cls); }).join('') + '</div>';
  }
  function renderTools() {
    var c = st.c, w = st.w, html = '', n = 0;
    rowNo = 0;
    if (c && w) {
      var tc = partTools(c), tw = partTools(w), inW = {}, inC = {};
      tw.forEach(function (r) { inW[r.id] = r; });
      tc.forEach(function (r) { inC[r.id] = 1; });
      /* 양쪽 모두: 사업 쪽 «이럴 때»가 더 구체적이면 그걸, 아니면 사람 쪽 문장을 쓴다. */
      var both = tc.filter(function (r) { return inW[r.id]; });
      var onlyC = tc.filter(function (r) { return !inW[r.id]; });
      var onlyW = tw.filter(function (r) { return !inC[r.id]; });
      html = lane('A+B', '양쪽 모두에 걸치는 도구', both, 'A+B', 'both') +
        lane('A', c.label + ' 쪽', onlyC, 'A') +
        lane('B', w.label + ' 쪽', onlyW, 'B');
      n = both.length + onlyC.length + onlyW.length;
    } else if (c || w) {
      var p = c || w, rows = partTools(p);
      html = '<div class="lane"><span class="lbl">' + (c ? 'A' : 'B') + '</span><span>' + esc(p.lead) + '</span></div>' +
        '<div class="rows stagger' + (rows.length > 3 ? ' two' : '') + '">' +
        rows.map(function (r) { return rowHtml(r, c ? 'A' : 'B'); }).join('') + '</div>' +
        '<p class="guide-s next">' + (c ? 'B에서 사업을 고르면 두 쪽에 함께 걸리는 도구가 위로 모입니다.' : 'A에서 내담자를 고르면 두 쪽에 함께 걸리는 도구가 위로 모입니다.') + '</p>';
      n = rows.length;
    } else {
      /* 아무것도 안 골랐을 때 — 안내 + 여러 파트에 걸치는 도구(많이 걸리는 순) */
      var cnt = {}, order = [];
      st.board.parts.forEach(function (p) {
        partTools(p).forEach(function (r) { if (!cnt[r.id]) { cnt[r.id] = 0; order.push(r.id); } cnt[r.id]++; });
      });
      var top = order.slice().sort(function (a, b) { return cnt[b] - cnt[a] || order.indexOf(a) - order.indexOf(b); }).slice(0, 6)
        .map(function (id) { return { id: id, when: st.board.tools[id] || '' }; });
      html = '<div class="guide"><p class="guide-t">사람과 일을 연결하면 그 상담에 쓸 도구가 모입니다</p>' +
        '<p class="guide-s">패널<span class="only-narrow">(휴대폰에서는 아래)</span>에서 내담자와 사업을 고르거나, 위 입력칸에 상황을 바로 적어 질문하세요.</p></div>' +
        '<div class="lane"><span class="lbl">자주 쓰는 도구</span><span>여러 상담 영역에 공통으로 쓰이는 실무 도구</span></div>' +
        '<div class="rows stagger two freq">' + top.map(function (r) {
          return rowHtml(r, '×' + cnt[r.id]);
        }).join('') + '</div>';
      n = 0;
    }
    $('tools').innerHTML = html;
    $('toolN').textContent = n ? String(n) : '';
    if ($('stTools')) $('stTools').textContent = n ? '도구 ' + n + '종' : '도구 대기';
    stagger($('tools'));
  }
  function stagger(root) {
    var groups = root.querySelectorAll('.stagger');
    Array.prototype.forEach.call(groups, function (g) {
      if (reduce) { g.classList.remove('stagger'); return; }
      var kids = g.children;
      Array.prototype.forEach.call(kids, function (k, i) { k.style.transitionDelay = Math.min(i * 28, 220) + 'ms'; });
      requestAnimationFrame(function () { requestAnimationFrame(function () { g.classList.remove('stagger'); }); });
    });
  }
  function bridge(push) {
    ['piersC', 'piersW'].forEach(function (id) {
      Array.prototype.forEach.call($(id).querySelectorAll('.pier'), function (b) {
        var pid = b.getAttribute('data-p');
        var on = (st.c && st.c.id === pid) || (st.w && st.w.id === pid);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        b.parentNode.classList.toggle('sel', !!on);
      });
    });
    /* 휴대폰: 고른 둑은 고른 칸 하나만 남기고 접는다(«모두 보기»로 다시 펼침) — 사람·사업이 늘어도 분량이 늘지 않게 */
    [['bankC', st.c], ['bankW', st.w]].forEach(function (x) {
      var bank = $(x[0]);
      bank.classList.toggle('picked', !!x[1]);
      if (!x[1]) bank.classList.remove('open');
      var t = bank.querySelector('.bank-more');
      if (t) t.setAttribute('aria-expanded', bank.classList.contains('open') ? 'true' : 'false');
    });
    var eC = $('endC'), eW = $('endW'), cab = $('cable');
    var labelText = (st.c || st.w)
      ? (st.c ? st.c.short : '사람 미선택') + ' × ' + (st.w ? st.w.short : '사업 미선택')
      : '선택 없음';
    $('caseCode').textContent = labelText;
    if ($('stCase')) $('stCase').textContent = labelText;
    if ($('deskSignal')) {
      $('deskSignal').classList.toggle('has-a', !!st.c);
      $('deskSignal').classList.toggle('has-b', !!st.w);
      $('deskSignal').classList.toggle('connected', !!(st.c && st.w));
      $('deskSignal').title = st.c && st.w
        ? '내담자와 사업이 모두 골라졌습니다 — 두 쪽에 함께 걸리는 도구가 위로 모입니다.'
        : (st.c || st.w)
          ? '한쪽만 골랐습니다 — 반대쪽을 고르면 함께 걸리는 도구가 위로 모입니다.'
          : '아직 내담자와 사업을 고르지 않았습니다 — 오른쪽 패널에서 고르면 연결 상태가 여기에 표시됩니다.';
    }
    if ($('deskTeleT')) {
      $('deskTeleT').textContent = st.c && st.w
        ? '내담자 · 사업 연결됨'
        : (st.c || st.w) ? '연결 진행 중' : '내담자 · 사업 대기';
    }
    if (push && (st.c || st.w)) shuffleFolio();
    eC.textContent = st.c ? st.c.short : '사람';
    eW.textContent = st.w ? st.w.short : '일';
    eC.classList.toggle('on', !!st.c);
    eW.classList.toggle('on', !!st.w);
    var bm = $('beam');
    if (bm) {
      bm.classList.toggle('half', !!(st.c || st.w) && !(st.c && st.w));
      bm.classList.toggle('connected', !!(st.c && st.w));
      if (!reduce && (st.c || st.w)) {
        bm.classList.remove('beam-surge');
        void bm.offsetWidth;
        bm.classList.add('beam-surge');
      }
    }
    cab.classList.toggle('from-r', !!st.w && !st.c);
    cab.style.transform = st.c && st.w ? 'scaleX(1)' : (st.c || st.w) ? 'scaleX(.5)' : 'scaleX(0)';
    $('clearSel').hidden = !(st.c || st.w);
    renderTools();
    renderAsks();
    showMode('tools');
    if (push) {
      var q = [];
      if (st.c) q.push('c=' + encodeURIComponent(st.c.id));
      if (st.w) q.push('w=' + encodeURIComponent(st.w.id));
      try { history.replaceState(null, '', location.pathname + (q.length ? '?' + q.join('&') : '')); } catch (e) {}
    }
  }
  function fromHash() {
    var qs = location.search || '';
    var h = location.hash || '';
    var src = qs + '&' + h;
    var c = /[?#&]c=([a-z0-9-]+)/.exec(src), w = /[?#&]w=([a-z0-9-]+)/.exec(src), p = /[?#&]p=([a-z0-9-]+)/.exec(src);
    var pc = c ? partById(c[1]) : null, pw = w ? partById(w[1]) : null;
    if (p) { var x = partById(p[1]); if (x && x.group === 'client') pc = pc || x; else if (x) pw = pw || x; }
    st.c = pc && pc.group === 'client' ? pc : null;
    st.w = pw && pw.group === 'program' ? pw : null;
  }
  function onPier(e) {
    var b = e.target.closest('.pier');
    if (!b) return;
    var p = partById(b.getAttribute('data-p'));
    if (!p) return;
    if (p.group === 'client') st.c = st.c === p ? null : p;
    else st.w = st.w === p ? null : p;
    bridge(true);
    if (window.innerWidth < 900 && st.c && st.w) {
      var dk = $('deck');
      window.scrollTo({ top: dk.getBoundingClientRect().top + window.scrollY - 60, behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  function initBoard() {
    $('piersC').addEventListener('click', onPier);
    $('piersW').addEventListener('click', onPier);
    ['bankC', 'bankW'].forEach(function (id) {
      var bank = $(id), btn = bank.querySelector('.bank-more');
      if (btn) btn.addEventListener('click', function () {
        bank.classList.toggle('open');
        btn.setAttribute('aria-expanded', bank.classList.contains('open') ? 'true' : 'false');
      });
    });
    window.addEventListener('hashchange', function () { fromHash(); bridge(false); });
    return fetch('/desk/data/board.json', { cache: 'default' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        st.board = j;
        try { window.dispatchEvent(new CustomEvent('desk-data')); } catch (e) {}
        renderPiers();
        renderAsks();
        fromHash();
        bridge(false);
      });
  }
  /* 대화 첫 화면의 예시 질문 — 고른 파트의 질문이 앞에 선다. */
  function renderAsks() {
    var qs = [], seen = {};
    [st.c, st.w].forEach(function (p) { if (p) (p.asks || []).forEach(function (q) { if (!seen[q]) { seen[q] = 1; qs.push(q); } }); });
    (st.board.asks || []).forEach(function (q) { if (!seen[q] && qs.length < 4) { seen[q] = 1; qs.push(q); } });
    $('asks').innerHTML = qs.slice(0, 4).map(function (q) {
      return '<li><button type="button" class="press">' + esc(q) + '</button></li>';
    }).join('');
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
        return window.JCAssistSearch ? window.JCAssistSearch.load() : null;   // 색인·선참조 지도·뜻 벡터(없으면 검색만)
      }),
      script('/assistant/chunks.js').then(function () {
        if (!window.JCAssistChunks) return null;
        return fetch('/assistant/data/chunks.json', { cache: 'default' })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (j) { if (j) window.JCAssistChunks.use(j); })
          .catch(function () {});
      }),
      /* 이어지는 질문 다시 쓰기 — 작은 규칙 파일이라 미리 받아 둔다(못 받으면 원문 그대로 검색). */
      script('/assistant/rewrite.js'),
    ]).catch(function () {});
    return engine;
  }
  /* 독자 트랙 2 — 제도·법령 지식 그래프(assistant/graph.js + data/graph.json, 약 155KB).
     대화를 처음 열 때 받는다 — 도구만 쓰는 사람에게는 내려보내지 않는다. 못 받아도 답은 검색 근거만으로 돈다. */
  var graphP = null;
  function warmGraph() {
    if (graphP) return graphP;
    graphP = script('/assistant/graph.js').then(function () {
      if (!window.JCGraph) return null;
      return fetch('/assistant/data/graph.json', { cache: 'default' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j) window.JCGraph.use(j); })
        .catch(function () {});
    }).catch(function () {});
    return graphP;
  }
  /* 이어지는 질문이면 앞 질문의 주제어를 붙여 «혼자 읽어도 통하는» 검색 문장을 만든다(assistant/rewrite.js). */
  function searchQ(q, prev) {
    var R = window.JCAssistRewrite;
    if (!R || !prev || !prev.length) return q;
    try { return R.rewrite(q, prev).q || q; } catch (e) { return q; }
  }
  /* 질문에서 관계를 펼친다 — 그래프가 아직 없거나 앵커가 없으면 null.
     다리(데스크)는 「청년」「경력」「직무」 같은 두 글자 흔한 말이 어느 제도에나 붙어 있어 그대로 펼치면
     관계없는 제도 줄이 답에 섞인다. 그래서 **제도·요건·예외·법령 노드에 3글자 이상으로 닿았을 때만** 쓴다
     (자료실 비서보다 한 격자 좁힌 문턱 — 여기서는 답의 정확도가 먼저다). */
  var GRAPH_STRONG = { system: 1, condition: 1, exception: 1, law: 1 };
  function graphOf(q) {
    var G = window.JCGraph;
    if (!G || !G.ready()) return null;
    try {
      var ctx = G.query(q);
      var anchors = (ctx && ctx.anchors) || [];
      if (!anchors.length) return null;
      var solid = anchors.some(function (a) {
        return GRAPH_STRONG[a.type] && String(a.hit || '').length >= 3;
      });
      return solid ? ctx : null;
    } catch (e) { return null; }
  }
  /* 그래프가 가리킨 관계 → 지침·화면의 한 줄. 차례는 1칸 예외 → 1칸 제한 → 근거 법령.
     두 칸(2-hop)은 멀리 돌아온 관계라 답에 섞이면 엉뚱한 제도를 끌어와 펴지 않는다(비서와 다른 점). */
  function relRows(ctx) {
    var out = [];
    function pair(r) { return (r.fromLabel || '') + ' ↔ ' + (r.toLabel || ''); }
    function add(list, label) {
      (list || []).forEach(function (r) {
        if ((r.level || 1) > 1) return;
        out.push({ k: label, t: r.why || pair(r) });
      });
    }
    add(ctx.exceptions, '예외');
    add(ctx.exclusions, '제한');
    (ctx.laws || []).slice(0, 2).forEach(function (l) {
      var a = [];
      (l.art ? [l.art] : []).concat(l.articles || []).forEach(function (x) { if (x && a.indexOf(x) < 0) a.push(x); });
      out.push({ k: '근거', t: l.name + (a.length ? ' ' + a.slice(0, 3).join('·') : '') });
    });
    return out.filter(function (r) { return r.t; });
  }
  /* 지침에 붙일 줄 — 예외 두 줄 · 제한 세 줄 · 근거 법령 두 줄까지, 모두 여섯 줄.
     (관계가 길어 토큰을 많이 먹는다 — Groq 무료 분당 한도 안에서 답을 잃지 않게 줄 수를 묶는다.) */
  function graphBrief(ctx) {
    var cap = { '예외': 2, '제한': 3, '근거': 2 }, seen = {};
    return relRows(ctx).filter(function (r) {
      seen[r.k] = (seen[r.k] || 0) + 1;
      return seen[r.k] <= (cap[r.k] || 1);
    }).slice(0, 6).map(function (r) { return r.k + ' · ' + r.t; });
  }
  /* 답 아래에 보일 줄 — 두 줄까지(답을 가리지 않게), 문장은 그래프가 가진 설명 그대로 96자까지. */
  function graphSay(ctx) {
    return relRows(ctx).slice(0, 2).map(function (r) {
      return { k: r.k, t: r.t.length > 96 ? r.t.slice(0, 95) + '…' : r.t };
    });
  }
  /* 뜻 벡터(AUP-7) — 질문 하나를 /api/embed 로 1024차원으로 바꿔 검색에 앉힌다.
     경로가 꺼져 있거나(provider 없음) 1.4초 안에 답이 없으면 그냥 글자 검색으로 돈다. */
  function queryVector(q) {
    var S = window.JCAssistSearch;
    if (!S || !S.provider || !S.provider()) return Promise.resolve(false);
    var p = S.provider();
    var url = p + (p.indexOf('?') < 0 ? '?' : '&') + 'q=' + encodeURIComponent(q);
    var late = new Promise(function (ok) { setTimeout(function () { ok(null); }, 1400); });
    return Promise.race([
      fetch(url, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      late,
    ]).then(function (j) {
      var v = j && (j.vector || j.embedding);
      var good = !!(v && S.setQueryVector(q, v, (j && j.model) || S.providerModel()));
      return good;
    }).catch(function () { try { S.setQueryVector(q, null); } catch (e) {} return false; });
  }
  /* 근거 고르기 — 일다리는 «실무 지면 먼저»(2026-12-12): 선참조 지도 순서 → 실무 지면 → 배경 이론·용어,
     그래프가 가리킨 섹터를 마지막에. 고르는 규칙은 자료실 비서와 같은 파일(search.js·chunks.js·graph.js)
     하나이고, 이 화면만 field: true 로 그 차례를 쓴다. */
  function evidence(sq, prev, ctx, lead) {
    var hits = [];
    var S = window.JCAssistSearch;
    if (S && S.ready()) {
      /* 후보 12개까지 받고 근거는 6칸 — 검색 6위 밖은 선참조 지도가 집은 섹터만 근거에 든다(chunks.js field 차례). */
      var opt = { limit: 12 };
      if (prev && prev.length) opt.ctx = prev;
      try {
        hits = S.search(sq, opt).map(function (x) {
          return { title: x.title, sector: x.sectorTitle || x.sector, sid: x.sector, url: x.url, snippet: x.snippet || '', score: x.score };
        });
      } catch (e) { hits = []; }
    }
    var list = hits;
    var C = window.JCAssistChunks;
    if (C && C.ready && C.ready()) {
      /* 실무 지면 먼저 — 선참조 지도 순서(lead)를 따라 근거 앞자리에 그 상황의 도구 지면을 세운다(2026-12-12).
         이 화면(일다리)만 field: true 다 — 자료실 본체 비서는 종전 차례를 쓴다(chunks.js 머리말). */
      try { list = C.evidence(sq, hits, 6, { field: true, lead: lead || [] }); } catch (e) { list = hits; }
    }
    if (ctx && window.JCGraph && window.JCGraph.merge) {
      try { list = window.JCGraph.merge(list, ctx, 6); } catch (e) {}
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
    if (st.c || st.w) {
      var inPart = {};
      [st.c, st.w].forEach(function (p) { if (p) p.tools.forEach(function (x) { inPart[toolRef(x).id] = 1; }); });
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
    text = String(text || '').replace(/\s*[(（\[]\s*e\d+(?:\s*[,·]\s*e\d+)*\s*[)）\]]/g, '');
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
  var PROVIDER = { calc: '법정 산식 계산', groq: '자료실 근거 답', 'workers-ai': '자료실 근거 답', zerogpu: '자료실 근거 답', byok: '내 Gemini 키 · 한도 없음', scope: '범위 밖', guard: '안내', router: '안내' };
  function copyText(txt, btn, doneLabel) {
    var orig = btn.getAttribute('data-orig') || btn.textContent;
    btn.setAttribute('data-orig', orig);
    function done() {
      btn.textContent = doneLabel || '복사됨';
      btn.classList.add('copied');
      setTimeout(function () { btn.textContent = orig; btn.classList.remove('copied'); }, 2000);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(function () { fallbackCopy(txt, done); });
    } else {
      fallbackCopy(txt, done);
    }
  }
  function fallbackCopy(txt, cb) {
    try {
      var ta = d.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.left = '-9999px';
      d.body.appendChild(ta); ta.select(); d.execCommand('copy'); d.body.removeChild(ta);
      cb();
    } catch (e) {}
  }
  function memoFromTurn(t) {
    var now = new Date();
    var yyyy = now.getFullYear(), mm = String(now.getMonth() + 1).padStart(2, '0'), dd = String(now.getDate()).padStart(2, '0');
    var lines = ['[IAP·상담일지 메모] ' + yyyy + '/' + mm + '/' + dd];
    if (st.c || st.w) lines.push('상담 조합: ' + (st.c ? st.c.label : '미선택') + ' × ' + (st.w ? st.w.label : '미선택'));
    lines.push('질문: ' + (t.q || '') + (t.sample ? ' (예시)' : ''));
    if (t.a) lines.push('', '답변 요약:', String(t.a).replace(/\*\*([^*\n]+)\*\*/g, '$1'));
    if (t.graph && t.graph.length) {
      lines.push('', '연관 제도·법령:');
      t.graph.forEach(function (g) { lines.push('- [' + g.k + '] ' + g.t); });
    }
    if (t.refs && t.refs.length) {
      lines.push('', '확인한 근거:');
      t.refs.forEach(function (r, i) { lines.push((i + 1) + '. ' + r.title + (r.sector ? ' (' + r.sector + ')' : '')); });
    }
    return lines.join('\n');
  }
  function turnHtml(t, idx) {
    var h = '<div class="qb">' + esc(t.q) + '</div>';
    if (t.sample) h += '<div class="sample-tag"><span>예시</span> 예시 질문으로 돌린 답이에요. 내 상황을 적으면 내 답으로 바뀌어요.</div>';
    if (t.mask) h += '<div class="mask-tag">' + esc(t.mask) + '</div>';
    if (t.wait) {
      return h + '<div class="ab wait" role="status"><span>' + esc(t.stage || '자료 찾는 중') + '</span><div class="bar' + (t.go ? ' go' : '') + '"><i></i></div></div>';
    }
    h += '<div class="ab">';
    if (t.fallback) {
      h += '<div class="ab-h"><span class="badge warn">찾은 자료</span><div class="ab-acts"><button type="button" class="memo-copy press" data-copy-turn="' + idx + '" title="IAP(개인별 취업활동계획)·상담일지 메모로 복사">IAP·상담일지 메모 복사</button><button type="button" class="turn-del press" data-del-turn="' + idx + '" aria-label="이 대화 삭제">삭제</button></div></div>' +
        '<div class="ab-body"><p>지금은 답을 쓰지 못했어요. 아래 자료에서 바로 확인할 수 있어요.</p></div>';
    } else {
      h += '<div class="ab-h"><span class="badge">' + esc(PROVIDER[t.provider] || '답') + '</span><div class="ab-acts"><button type="button" class="memo-copy press" data-copy-turn="' + idx + '" title="IAP(개인별 취업활동계획)·상담일지 메모로 복사">IAP·상담일지 메모 복사</button><button type="button" class="turn-del press" data-del-turn="' + idx + '" aria-label="이 대화 삭제">삭제</button></div></div>' +
        '<div class="ab-body">' + rich(t.a) + '</div>';
    }
    /* 지식 그래프가 가리킨 예외·제한·근거 법령 — 답이 빠뜨려도 확인할 수 있게 두 줄까지(누르는 곳 아님). */
    if (t.graph && t.graph.length) {
      h += '<div class="sub"><p class="sub-t">연관 제도·법령</p><dl class="rel">' + t.graph.map(function (g) {
        return '<div><dt>' + esc(g.k) + '</dt><dd>' + esc(g.t) + '</dd></div>';
      }).join('') + '</dl></div>';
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
    if ($('chatBar')) {
      $('chatBar').hidden = st.thread.length === 0;
      if ($('chatBarCnt')) $('chatBarCnt').textContent = '대화 ' + st.thread.length + '건';
    }
    $('chatN').textContent = st.thread.length ? String(st.thread.length) : '';
    Array.prototype.slice.call(th.querySelectorAll('.turn')).forEach(function (n) { n.remove(); });
    st.thread.forEach(function (t, idx) {
      var el = d.createElement('div');
      el.className = 'turn';
      el.innerHTML = turnHtml(t, idx);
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
    var pane = $('chat');
    if (window.innerWidth >= 900) pane.scrollTop = pane.scrollHeight;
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
  /* 자료실과 같은 로그인 표(jc-sync-session) — 있으면 서버가 그 계정의 «내 Gemini 키»로 답한다(공용 무료 한도 밖).
     키가 없거나 만료됐으면 서버가 조용히 공용 무료로 내려가므로, 화면은 토큰만 실어 보내면 된다. */
  function sessionToken() {
    try {
      var j = JSON.parse(localStorage.getItem('jc-sync-session') || 'null');
      return j && j.token ? String(j.token) : '';
    } catch (e) { return ''; }
  }
  function ask(raw, sample) {
    raw = String(raw || '').trim();
    if (raw.length < 2 || st.busy) return;
    var m = maskInfo(raw);
    showMode('chat');
    var turn = { q: m.q, mask: m.note, sample: !!sample, wait: true, stage: '자료 찾는 중' };
    st.thread.push(turn);
    st.busy = true;
    $('send').disabled = true;
    $('q').value = '';
    sizeInput(); noteInput();
    render(turn); scrollEnd();

    var prev = prevQs(turn);
    /* 앞단 — 색인·근거 조각·다시 쓰기(warm) → 지식 그래프 → 뜻 벡터 → 근거 고르기.
       어느 하나가 늦거나 실패해도 그 단계만 건너뛰고 다음으로 간다(빈 화면 0). */
    warm().then(function () { return warmGraph(); }).then(function () {
      var sq = searchQ(m.q, prev);
      var gctx = graphOf(sq);
      return queryVector(sq).then(function () { return { sq: sq, gctx: gctx }; });
    }).then(function (pre) {
      var S = window.JCAssistSearch;
      /* 선참조 지도 — 근거 고르기 전에 섹터 순서를 먼저 집는다(근거 앞자리에 그 지면을 세운다). */
      var rt = [], lead = [];
      try { lead = (S && S.route) ? S.route(pre.sq, { limit: 4 }).map(function (r) { return r.id || ''; }) : []; } catch (e) { lead = []; }
      var ev = evidence(pre.sq, prev, pre.gctx, lead);
      var body = {
        q: m.q, prev: prev,
        evidence: ev.map(function (e) { return { title: e.title, sector: e.sector, url: e.url, snippet: e.snippet }; }),
      };
      /* 그래프가 펼친 예외·제한·근거 법령 — 지침에 «참고 데이터»로 붙이고, 답 아래에 두 줄까지 보인다. */
      if (pre.gctx) {
        var gl = graphBrief(pre.gctx);
        if (gl.length) body.graph = gl;
        turn.graph = graphSay(pre.gctx);
      }
      /* 선참조 지도 — 지침이 후보 섹터를 먼저 보고, 근거가 얇을 때만 전체 섹터 목록을 편다(토큰 절약). */
      if (S && S.map && S.preface && S.preface()) {
        body.map = S.map(30);
        try { rt = S.route ? S.route(pre.sq, { limit: 3 }) : []; } catch (e) { rt = []; }
        if (rt.length) {
          body.route = rt.map(function (r) { return { no: r.no || '', title: r.title, url: r.url, why: r.why || [] }; });
        }
      }
      /* 로그인했으면 계정 토큰도 함께 — 내 키가 있으면 서버가 공용 한도 없이 본인 키로 답한다. */
      var tok = sessionToken();
      if (tok) body.session = tok;
      turn.stage = '답 쓰는 중';
      var span = $('thread').querySelector('.turn:last-child .wait span');
      if (span) span.textContent = turn.stage;
      var ctrl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 45000);
      return fetch('/api/desk-ask', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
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
      turn.byok = !!j.byok;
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
    if (last && window.innerWidth >= 900) $('chat').scrollTop = last.offsetTop - $('chat').offsetTop - 12;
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
    baseNote = window.innerWidth >= 900 && window.matchMedia && matchMedia('(hover: hover)').matches
      ? 'Enter 보내기 · Shift+Enter 줄바꿈 · / 묻기 · 1–9 도구 열기 · 이름·연락처는 가려서 보냄'
      : '이름·연락처는 가려서 보내요 · 서버에 저장하지 않아요';
    $('note').textContent = baseNote;
    var ta = $('q');
    $('composer').addEventListener('submit', function (e) { e.preventDefault(); ask(ta.value); });
    ta.addEventListener('input', function () { sizeInput(); noteInput(); });
    ta.addEventListener('focus', warm, { once: true });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.innerWidth >= 900) { e.preventDefault(); ask(ta.value); }
    });
    $('asks').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (b) ask(b.textContent, true);
    });
    var qc = $('quickChips');
    if (qc) qc.addEventListener('click', function (e) {
      var b = e.target.closest('.qchip');
      if (b) ask(b.getAttribute('data-q') || b.textContent, true);
    });
    var sr = $('sampleRun');
    if (sr) sr.addEventListener('click', function () {
      var firstAsk = $('asks').querySelector('button');
      var firstChip = qc && qc.querySelector('.qchip');
      if (firstAsk) ask(firstAsk.textContent, true);
      else if (firstChip) ask(firstChip.getAttribute('data-q') || firstChip.textContent, true);
    });
    var sb = $('shareBridge');
    if (sb) sb.addEventListener('click', function () {
      var q = [];
      if (st.c) q.push('c=' + encodeURIComponent(st.c.id));
      if (st.w) q.push('w=' + encodeURIComponent(st.w.id));
      var url = location.origin + location.pathname + (q.length ? '?' + q.join('&') : '');
      copyText(url, sb, '사전 준비 링크 복사됨');
    });
    $('thread').addEventListener('click', function (e) {
      var delBtn = e.target.closest('[data-del-turn]');
      if (delBtn) {
        if (st.busy) return;
        var delIdx = +delBtn.getAttribute('data-del-turn');
        if (delIdx >= 0 && delIdx < st.thread.length) {
          st.thread.splice(delIdx, 1);
          save(); render();
        }
        return;
      }
      var btn = e.target.closest('[data-copy-turn]');
      if (!btn) return;
      var idx = +btn.getAttribute('data-copy-turn');
      var t = st.thread[idx];
      if (t) copyText(memoFromTurn(t), btn, '메모 복사됨');
    });
    function clearAllTurns() {
      if (st.busy) return;
      st.thread = [];
      try { sessionStorage.removeItem(KEY); } catch (e) {}
      save(); render();
      ta.focus();
    }
    $('newChat').addEventListener('click', clearAllTurns);
    if ($('clearAllChat')) $('clearAllChat').addEventListener('click', clearAllTurns);

    var brandEl = d.querySelector('.brand');
    if (brandEl && !reduce) {
      var brTimer = 0;
      brandEl.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(brTimer);
        brandEl.classList.remove('bridging');
        void brandEl.offsetWidth;
        brandEl.classList.add('bridging');
        brTimer = setTimeout(function () { brandEl.classList.remove('bridging'); }, 950);
      });
    }
  }

  /* 관리 칸(account.js)이 읽는 데이터 — 공개 자료뿐이다. */
  window.DeskData = function () {
    var S = window.JCAssistSearch;
    return { board: st.board, tools: tools(), engine: !!(S && S.ready && S.ready()) };
  };

  /* ── 단축키(키보드가 있는 화면): / 묻기 · 1~9 n번째 도구 열기 · Esc 입력칸에서 나가기 ── */
  function typing(t) { return t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.isContentEditable); }
  function initKeys() {
    d.addEventListener('keydown', function (e) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var acct = $('acct');
      if (acct && !acct.hidden) return;
      if (typing(e.target)) {
        if (e.key === 'Escape') e.target.blur();
        return;
      }
      if (e.key === '/') { e.preventDefault(); $('q').focus(); return; }
      if (/^[1-9]$/.test(e.key) && st.mode === 'tools') {
        var a = $('tools').querySelector('.row[data-n="' + e.key + '"]');
        if (a) { e.preventDefault(); location.href = a.getAttribute('href'); }
      }
    });
  }
  /* 자료실 주소 — witw 주소 안(/desk/)에서 열었으면 같은 곳, 일다리 주소(ildari.pages.dev)에서는 witw.
     일다리 주소의 /desk/도 경로만 보면 witw 안과 같으므로 호스트를 함께 본다. */
  function initHub() {
    /* ildari 사이트(J C_SITE=desk 프로젝트)는 미리보기 주소(<해시>.ildari.pages.dev)까지 포함해 알아본다 —
       그 주소에서는 «/»가 다시 /desk/로 돌아오므로 자료실은 늘 witw 주소로 보낸다. */
    var isIldari = /(^|\.)ildari\.pages\.dev$/i.test(location.hostname || '');
    var inWitw = /^\/desk\//.test(location.pathname) && !isIldari;
    if (!inWitw) $('hubLnk').href = 'https://witw.pages.dev/';
  }

  /* 데스크톱 호버 시 주요 실행 단추의 미세 마그네틱 추종(GPU translate3d 전용) */
  function initMagnetic() {
    if (reduce || !(window.matchMedia && matchMedia('(hover: hover)').matches)) return;
    d.querySelectorAll('.cmd .go, .sample-run').forEach(function (el) {
      var raf = 0, tx = 0, ty = 0;
      el.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || el.disabled) return;
        var r = el.getBoundingClientRect();
        tx = Math.max(-4, Math.min(4, ((e.clientX - r.left) / r.width - 0.5) * 7));
        ty = Math.max(-3, Math.min(3, ((e.clientY - r.top) / r.height - 0.5) * 5));
        if (!raf) raf = requestAnimationFrame(function () {
          raf = 0;
          el.style.transform = 'translate3d(' + tx.toFixed(1) + 'px,' + ty.toFixed(1) + 'px,0)';
        });
      });
      el.addEventListener('pointerleave', function () {
        if (raf) { cancelAnimationFrame(raf); raf = 0; }
        el.style.transform = '';
      });
    });
  }

  /* ── 오른쪽 사람·일 패널의 스크롤 단서 — 아래에 더 있을 때만 목록 아래에 «아래로 더 보기»를 둔다 ── */
  function initBanksCue() {
    var banks = d.querySelector('.banks'), scroll = $('banksScroll'), cue = $('banksCue'), btn = $('banksMore');
    if (!banks || !scroll || !cue) return;
    function upd() {
      var desktop = window.innerWidth >= 900;
      var more = scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop > 8;
      banks.classList.toggle('has-more', desktop && more);
      cue.hidden = !(desktop && more);
    }
    scroll.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    window.addEventListener('desk-data', function () { setTimeout(upd, 80); });
    if (btn) btn.addEventListener('click', function () {
      scroll.scrollBy({ top: Math.round(scroll.clientHeight * 0.72), behavior: reduce ? 'auto' : 'smooth' });
    });
    upd();
    setTimeout(upd, 500);
    window.addEventListener('load', upd);
  }

  /* ── 5종 스탬프 단추(공용 assets/family-stamp.js가 상태줄에 앉힘)에 풀이 툴팁을 붙인다 ── */
  function initStampTip() {
    function tag() {
      var f = $('jcStampFab');
      if (!f) return false;
      if (!f.getAttribute('title')) f.title = '5종 스탬프 — 위트·일다리·랜도파이·두루모두·알바러시 다섯 사이트를 돌며 모으는 방문 도장입니다. 누르면 여권이 열립니다.';
      return true;
    }
    if (tag()) return;
    var foot = d.querySelector('footer.status');
    if (foot && window.MutationObserver) {
      var mo = new MutationObserver(function () { if (tag()) mo.disconnect(); });
      mo.observe(foot, { childList: true });
    }
    window.addEventListener('load', tag);
    setTimeout(tag, 400);
  }

  var folioStep = 0;
  function shuffleFolio() {
    var fol = $('deskFolio');
    if (!fol || reduce) return;
    folioStep = (folioStep + 1) % 4;
    fol.style.setProperty('--df-shift', (-folioStep * 4.5) + 's');
    fol.classList.add('df-reset');
    void fol.offsetWidth;
    fol.classList.remove('df-reset');
  }

  function boot() {
    initLook();
    initHub();
    initKeys();
    initFold();
    initModes();
    initComposer();
    initMagnetic();
    initBanksCue();
    initStampTip();
    var fol = $('deskFolio');
    if (fol) {
      fol.addEventListener('click', shuffleFolio);
    }
    /* 보기 설정에서 글자 크기를 바꾸면 입력칸 높이를 다시 잰다(글자가 칸에 가리지 않게) */
    d.addEventListener('desk-font', function () { try { sizeInput(); } catch (e) {} });
    load();
    render();
    initBoard().catch(function () {
      $('tools').innerHTML = '<p class="guide-s">파트 목록을 불러오지 못했어요. 새로고침하면 다시 받아 옵니다.</p>';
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
