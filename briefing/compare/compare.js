/* /briefing/compare/ — 「세계 숫자 / 한국 기준」 한 장 카드.
   ../data/world-kr.json 배열을 그대로 그린다. 카드를 늘리려면 배열에 항목을 하나 더하면 된다.
   문구 안의 **굵게** 표시만 <strong>으로 바꾸고 나머지는 글자 그대로 넣는다.
   상단 목차(nav.wk-toc)는 카드의 선택 필드 tag·summary로 그리고, 없으면 number·question으로 채운다. */
(function () {
  'use strict';

  var host = document.getElementById('wkCards');
  var loading = document.getElementById('wkLoading');
  var toc = document.getElementById('wkToc');
  var guide = document.getElementById('wkGuide');
  var done = document.getElementById('wkDone');
  if (!host) return;

  var DATA_URL = '../data/world-kr.json';

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function rich(value) {
    return esc(value).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  }

  function href(value) {
    var url = String(value || '');
    return /^https:\/\//.test(url) ? esc(url) : '#';
  }

  function pct(value) {
    var n = Number(value);
    return (isFinite(n) && n > 0 ? Math.min(100, n) : 0) + '%';
  }

  function isPctUnit(unit) {
    return unit === '%' || unit === '%p' || unit === '%포인트';
  }

  function unitText(unit) {
    if (!unit) return '';
    return isPctUnit(unit) ? esc(unit) : ' ' + esc(unit);
  }

  function barRow(bar) {
    return '<li>' +
      '<div class="wk-bar-top"><span class="wk-bar-lb">' + esc(bar.label) +
      (bar.denom ? ' <span class="wk-bar-d">' + esc(bar.denom) + '</span>' : '') + '</span>' +
      '<span class="wk-bar-v"><b>' + esc(bar.value) + '</b>' + unitText(bar.unit) + '</span></div>' +
      '<div class="wk-bar-track"><span class="wk-bar-fill is-' + esc(bar.tone) + '" style="width:' + pct(bar.pct) + '"></span></div>' +
      '</li>';
  }

  function statHtml(s) {
    var isPct = isPctUnit(s.unit);
    return '<div class="wk-stat">' +
      '<p class="wk-stat-v' + (isPct ? ' is-pct' : '') + '"><b>' + esc(s.value) + '</b>' + unitText(s.unit) + '</p>' +
      (s.denom ? '<p class="wk-stat-d">' + esc(s.denom) + '</p>' : '') +
      '<p class="wk-stat-t">' + esc(s.label) + '</p></div>';
  }

  function worldHtml(w) {
    var bars = (w.bars || []).map(barRow).join('');
    var stats = (w.stats || []).map(statHtml).join('');
    var tone = /^[a-z-]+$/.test(w.badgeTone || '') ? w.badgeTone : 'forecast';
    return '<section class="wk-pane wk-world" aria-labelledby="wk-world-h">' +
      '<div class="wk-pane-h"><h2 id="wk-world-h">' + esc(w.heading) + '</h2>' +
      '<span class="wk-badge is-' + esc(tone) + '">' + esc(w.badge) + '</span></div>' +
      '<p class="wk-lead">' + rich(w.lead) + '</p>' +
      (bars ? '<ul class="wk-bars" aria-label="' + esc(w.barsLabel) + '">' + bars + '</ul>' : '') +
      (w.barsNote ? '<p class="wk-bars-note">' + esc(w.barsNote) + '</p>' : '') +
      (stats ? '<div class="wk-stats" role="group"' + (w.statsLabel ? ' aria-label="' + esc(w.statsLabel) + '"' : '') + '>' + stats + '</div>' : '') +
      (w.extra ? '<p class="wk-extra">' + rich(w.extra) + '</p>' : '') +
      (w.statsNote ? '<p class="wk-stats-note">' + esc(w.statsNote) + '</p>' : '') +
      (w.caveat ? '<p class="wk-caveat"><b>유의</b>' + esc(w.caveat) + '</p>' : '') +
      '<footer class="wk-src"><span class="lb">출처</span>' +
      '<a href="' + href(w.source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(w.source.label) + '</a></footer>' +
      '</section>';
  }

  function bridgeHtml(b) {
    return '<section class="wk-bridge" aria-labelledby="wk-bridge-h">' +
      '<h2 id="wk-bridge-h">' + esc(b.heading) + '</h2>' +
      '<p>' + rich(b.text) + '</p>' +
      '</section>';
  }

  /* 같은 줄의 다른 카드(2026-12-25): 상단 길잡이 4묶음의 짝 카드를 카드 끝 한 줄 링크로 잇는다.
     법전 왕복 링크(.wk-law) 바로 아래 별도 줄에 두고, 누르면 대상 카드 #wk-0X로 건너간다. */
  var PAIRS = {
    'wk-01': { to: 'wk-02', label: '② 청년실업' },
    'wk-02': { to: 'wk-01', label: '① 훈련비' },
    'wk-03': { to: 'wk-06', label: '⑥ 성별 임금격차' },
    'wk-06': { to: 'wk-03', label: '③ 돌봄·육아기' },
    'wk-07': { to: 'wk-08', label: '⑧ 기간제' },
    'wk-08': { to: 'wk-07', label: '⑦ 연간 근로시간' },
    'wk-04': { to: 'wk-05', label: '⑤ 장애인 고용' },
    'wk-05': { to: 'wk-04', label: '④ 고령 근로자' }
  };

  function pairHtml(id) {
    var p = Object.prototype.hasOwnProperty.call(PAIRS, id) ? PAIRS[id] : null;
    if (!p) return '';
    /* 보이는 문안은 1줄 균일하게 «같은 줄의 다른 카드 — ⑥ 성별 임금격차»로 줄이고,
       스크린리더용 접근성 이름은 기존 전체 문안을 그대로 유지한다. */
    var shortLabel = '같은 줄의 다른 카드 — ' + p.label;
    var fullLabel = shortLabel + ', 세계 숫자와 국내 기준 보기';
    return '<a class="wk-pair" href="#' + esc(p.to) + '" aria-label="' + esc(fullLabel) + '"><span><b>같은 줄의 다른 카드</b> — ' + esc(p.label) + '</span><span class="go" aria-hidden="true">→</span></a>';
  }

  /* 자매 사이트 왕복 출구(2026-12-25): 카드 하단 짝 카드 링크(.wk-pair) 바로 아래 별도 줄에
     일다리·랜도파이·두루모두로 가는 한 줄 링크(.wk-exit)를 둔다. 새 탭으로 열고, 보이는 문안은
     1줄 균일하게 줄이되 스크린리더용 접근성 이름(aria-label)에는 박뮤 대리 초안 전체 문안을 그대로 둔다.
     딥링크 확인(2026-12-25): 일다리는 도구별 전용 페이지(/policy-match/·/intake/·/work-filter/)로 바로 열린다.
     랜도파이(트랙 1이 기본 열림·해시/쿼리 미지원)는 사이트 루트로 보내고 문구에 탭 이름을 명시한다.
     두루모두는 탭 버튼의 data-tab 값을 ?tab= 쿼리로 받는다(2026-12-26 추가) — 출구마다 의도한 탭으로 직행하고,
     잘못된 값은 기본 탭(노무검수, compliance)으로 돌아간다. */
  var EXITS = {
    'wk-01': { href: '../../policy-match/', site: '일다리', to: '지원제도 매칭기로', full: '내 훈련비, 겹치지 않게 받으려면 — 일다리 지원제도 매칭기로' },
    'wk-02': { href: '../../landofy/', site: '랜도파이', to: '공고 입력·분석으로', full: '밖에 있는 시간, 공고부터 다시 — 랜도파이 공고 입력·분석으로' },
    'wk-03': { href: '../../intake/', site: '일다리', to: '초기상담 시트로', full: '돌봄이랑 일, 상담 접수부터 정리하면 — 일다리 초기상담 시트로' },
    'wk-04': { href: '../../work-filter/', site: '일다리', to: '직업 현실 리얼 필터로', full: '5년 뒤 자리, 현실부터 견줘 보기 — 일다리 직업 현실 리얼 필터로' },
    'wk-05': { href: '../../durumodu/?tab=subsidy', site: '두루모두', to: '고용지원금으로', full: '의무고용, 지원금까지 같이 보면 — 두루모두 고용지원금으로' },
    'wk-06': { href: '../../durumodu/?tab=strategy', site: '두루모두', to: '채용·인건비로', full: '같은 가치의 일, 임금표에선 — 두루모두 채용·인건비로' },
    'wk-07': { href: '../../durumodu/?tab=compliance', site: '두루모두', to: '노무검수로', full: '내 한 주 52시간, 서류로 검수하면 — 두루모두 노무검수로' },
    'wk-08': { href: '../../durumodu/?tab=onboarding', site: '두루모두', to: '입사노무로', full: '2년 넘긴 계약, 입사 서류에선 — 두루모두 입사노무로' }
  };

  function exitHtml(id) {
    var x = Object.prototype.hasOwnProperty.call(EXITS, id) ? EXITS[id] : null;
    if (!x) return '';
    return '<a class="wk-exit" href="' + esc(x.href) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(x.full) + '"><span><b>' + esc(x.site) + '</b> — ' + esc(x.to) + '</span><span class="go" aria-hidden="true">↗</span></a>';
  }

  function koreaHtml(k, id) {
    var sources = (k.sources || []).map(function (s) {
      return '<a href="' + href(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a>';
    }).join('<span class="sep" aria-hidden="true"> · </span>');
    /* 법전 왕복(2026-12-24): 카드의 korea.law가 있으면 /law/#law=<id> 상세로 가는 한 줄 링크를 법령 출처 아래에 둔다.
       보이는 문안은 법령 약칭(law.short)으로 1줄 균일하게 줄이고(2026-12-25), 스크린리더용 접근성 이름(aria-label)은
       기존 전체 법령명 문안을 그대로 유지한다. */
    var law = (k.law && /^[a-z0-9-]+$/.test(k.law.id || '') && k.law.name) ?
      '<a class="wk-law" href="../../law/#law=' + esc(k.law.id) + '" aria-label="' + esc('법전에서 쉽게 보기 — ' + k.law.name + ' 상세로') + '"><span><b>법전에서 쉽게 보기</b> — ' + esc(k.law.short || k.law.name) + ' 상세로</span><span class="go" aria-hidden="true">→</span></a>' : '';
    /* 같은 줄 짝 카드(2026-12-25): 법전 왕복 링크와 같은 줄에 두지 않고 아래 별도 줄에 둔다. */
    var pair = pairHtml(id);
    /* 자매 사이트 왕복 출구(2026-12-25): 짝 카드 링크 바로 아래 별도 줄. */
    var exit = exitHtml(id);
    /* 큰 숫자 아래 분모 칩(2026-12-24): korea.denoms가 있으면 기관별 분모를 칩으로 붙인다. */
    var denoms = (k.denoms && k.denoms.length) ?
      '<ul class="wk-focal-denoms">' + k.denoms.map(function (d) {
        return '<li>' + esc(d) + '</li>';
      }).join('') + '</ul>' : '';
    return '<section class="wk-pane wk-kr" aria-labelledby="wk-kr-h">' +
      '<div class="wk-pane-h"><h2 id="wk-kr-h">' + esc(k.heading) + '</h2>' +
      '<span class="wk-badge is-law">' + esc(k.badge) + '</span></div>' +
      '<p class="wk-focal">' + esc(k.focal) + '</p>' +
      '<p class="wk-focal-cap">' + esc(k.focalLabel) + '</p>' +
      denoms +
      '<p class="wk-sum">' + esc(k.summary) + '</p>' +
      (k.exception ? '<p class="wk-exc"><b class="wk-exc-tag">' + esc(k.exceptionLabel) + '</b>' + esc(k.exception) + '</p>' : '') +
      '<footer class="wk-src"><span class="lb">법령</span>' + sources + '</footer>' +
      law +
      pair +
      exit +
      '</section>';
  }

  function anchorId(card, index) {
    var raw = String((card && card.id) || '').replace(/[^A-Za-z0-9_-]/g, '');
    return raw || 'wk-' + ('0' + (index + 1)).slice(-2);
  }

  function tocItemHtml(card, index) {
    var id = anchorId(card, index);
    var no = card.number ? '<span class="wk-toc-no" aria-hidden="true">' + esc(card.number) + '</span>' : '';
    var tag = card.tag ? '<span class="wk-toc-tag">' + esc(card.tag) + '</span>' : '';
    var head = (no || tag) ? '<span class="wk-toc-head">' + no + tag + '</span>' : '';
    var line = card.summary || card.question || card.title || '';
    var sum = line ? '<span class="wk-toc-sum">' + esc(line) + '</span>' : '';
    return '<li><a class="wk-toc-a" href="#' + esc(id) + '">' + head + sum + '</a></li>';
  }

  function renderToc(list) {
    if (!toc) return;
    toc.innerHTML = '<p class="wk-toc-h" id="wkTocH">차례</p>' +
      '<ol class="wk-toc-list">' + list.map(tocItemHtml).join('') + '</ol>';
    toc.hidden = false;
  }

  function cardHtml(card, index) {
    var rawId = anchorId(card, index);
    var id = esc(rawId);
    return '<article class="wk-card" id="' + id + '" aria-labelledby="' + id + '-q">' +
      '<div class="wk-mast">' +
      '<h1 class="wk-q" id="' + id + '-q"><span class="wk-series">' + esc(card.series) + ' <span class="wk-no">' + esc(card.number) + '</span></span>' +
      '<span class="wk-qt">' + esc(card.question) + '</span></h1>' +
      '</div>' +
      '<div class="wk-board">' + worldHtml(card.world) + bridgeHtml(card.bridge) + koreaHtml(card.korea, rawId) + '</div>' +
      '<section class="wk-counsel" aria-labelledby="' + id + '-c">' +
      '<h2 id="' + id + '-c">' + esc(card.counsel.heading) + '</h2>' +
      '<blockquote>“' + rich(card.counsel.quote) + '”</blockquote>' +
      '</section>' +
      '<footer class="wk-foot"><span>' + esc(card.footer) + '</span>' +
      '<span class="wk-date">' + esc(card.updated) + ' 기준</span></footer>' +
      '</article>';
  }

  function render(cards) {
    var list = (Array.isArray(cards) ? cards : [cards]).filter(Boolean);
    if (!list.length) throw new Error('empty card list');
    host.innerHTML = list.map(cardHtml).join('');
    host.hidden = false;
    renderToc(list);
    /* 길잡이·완주 한 줄은 차례 타일과 카드가 실제로 그려진 뒤에만 보여 준다(로딩 중 먼저 붙어 보임 방지). */
    if (guide) guide.hidden = false;
    if (done) done.hidden = false;
    if (loading) loading.hidden = true;
    jumpToHash();
  }

  /* 왕복 착지 하이라이트(2026-12-24): 해시로 착지한 카드에 1.2초 옅은 강조 테두리를 준다.
     같은 카드를 다시 눌러도 처음부터 돌도록 클래스를 뗐다(offsetWidth) 붙인다.
     다른 지면에서 오면 로딩이 사라지고 카드가 첫 프레임에 그려진 뒤에 시작하도록 rAF로 한 프레임 미룬다(2026-12-24). */
  var landTimer = 0;
  function pulseLanding(el) {
    if (!el || !el.classList || !el.classList.contains('wk-card')) return;
    clearTimeout(landTimer);
    el.classList.remove('is-landing');
    requestAnimationFrame(function () {
      clearTimeout(landTimer);
      el.classList.remove('is-landing');
      void el.offsetWidth;
      el.classList.add('is-landing');
      landTimer = setTimeout(function () { el.classList.remove('is-landing'); }, 1300);
    });
  }

  /* 다른 지면에서 #wk-0X로 들어오면 카드가 붙기 전에 브라우저의 닻 이동이 끝나 버린다.
     카드를 그린 뒤 한 번 더 그 카드로 옮겨 준다(여백은 .wk-card의 scroll-margin-top). */
  function jumpToHash() {
    var id = String(location.hash || '').replace(/^#/, '');
    if (!id) return;
    try { id = decodeURIComponent(id); } catch (e) { /* 그대로 */ }
    var el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView();
    pulseLanding(el);
  }

  window.addEventListener('hashchange', jumpToHash);

  /* 목차·길잡이에서 지금 보고 있는 카드를 다시 눌러도(해시 변화 없음) 하이라이트가 다시 돈다. */
  function replayHashClick(el) {
    if (!el) return;
    el.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a.wk-toc-a, a.wk-guide-a, a.wk-pair') : null;
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (href.charAt(0) !== '#' || location.hash !== href) return;
      e.preventDefault();
      jumpToHash();
    });
  }
  replayHashClick(toc);
  replayHashClick(guide);
  replayHashClick(host);

  fetch(DATA_URL, { cache: 'no-cache' })
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(render)
    .catch(function () {
      if (loading) loading.hidden = true;
      host.hidden = false;
      host.innerHTML = '<p class="wk-msg">카드를 불러오지 못했습니다. <a href="../">브리핑으로 돌아가기</a></p>';
    });
})();
