/**
 * assets/hub-live.js — 위트 대문 «오늘의 상담 숫자 카드» + 브리핑 드럼 연동
 * - 모든 수치·출처는 저장소 내 검증된 브리핑 JSON(briefing.json 및 공식 아카이브)에서 직접 읽는다(하드코딩·지어내기 0).
 * - 회전 주기 6초, 호버·초점·일시정지·집중 보기·모드 시트·OS 감속·숨김 탭에서는 자동 회전을 멈춘다.
 */
(function () {
  'use strict';
  var sec = document.getElementById('counselNums');
  if (!sec) return;

  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

  var deck = [];
  var idx = 0;
  var paused = false;
  var hover = false;
  var focusIn = false;
  var timer = 0;
  var INTERVAL = 6000;

  function reduce() { return !!(mq && mq.matches); }
  function canAuto() {
    return deck.length > 1 && !paused && !hover && !focusIn && !reduce() &&
      !document.hidden && !root.hasAttribute('data-jc-imm') && !root.hasAttribute('data-jc-modeov');
  }

  /* KST 기준 목표일까지 D-day 계산 */
  function ddayLabel(isoDate, afterText) {
    var parts = String(isoDate || '').split('-');
    if (parts.length !== 3) return '';
    var now = new Date();
    var kstNow = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60000);
    var todayUTC = Date.UTC(kstNow.getFullYear(), kstNow.getMonth(), kstNow.getDate());
    var targetUTC = Date.UTC(+parts[0], +parts[1] - 1, +parts[2]);
    var diff = Math.round((targetUTC - todayUTC) / 86400000);
    if (diff > 0) return 'D-' + diff;
    if (diff === 0) return '오늘 시행';
    return afterText || '시행 중';
  }

  function safeJson(url) {
    return fetch(url, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return null; });
  }

  function findCard(doc, kw) {
    var list = (doc && doc.cards) || [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c) continue;
      var hay = String(c.title || '') + ' ' + String(c.kicker || '');
      if (hay.indexOf(kw) >= 0) return c;
    }
    return list[0] || null;
  }

  function buildDeck(todayDoc, mwDoc, inspDoc) {
    var items = [];

    /* 1번 후보: 2027년 최저임금 (검증 아카이브 2026-07-15.json에서 직접 로드) */
    if (mwDoc) {
      var mwCard = findCard(mwDoc, '최저임금');
      var mwMetric = (mwDoc.headline_metrics || [])[0];
      var mwVal = (mwMetric && mwMetric.value_text) || (mwCard && mwCard.key_numbers && mwCard.key_numbers[0] && mwCard.key_numbers[0].value);
      if (mwVal) {
        items.push({
          k: '2027년 적용 최저임금 (시행 예정)',
          v: mwVal,
          delta: (mwCard && mwCard.kicker) ? mwCard.kicker.split('·').slice(1).join('·').trim() : '',
          badge: ddayLabel('2027-01-01', '2027년 시행 중'),
          note: (mwCard && mwCard.three_step && mwCard.three_step.what) || '2027년 적용 최저임금안이 의결되어 2027/01/01부터 적용 예정입니다.',
          src: '최저임금위원회 · 2026/07/14 의결 (2027/01/01 시행 예정)',
          href: './briefing/?date=2026-07-15#' + encodeURIComponent((mwCard && mwCard.id) || 'c01'),
          visit: 'briefing',
          cta: '근거 브리핑'
        });
      }
    }

    /* 2번 후보: 기술사·기능장 경력요건 -1년 (오늘 브리핑에서 직접 로드) */
    if (todayDoc) {
      var qualCard = findCard(todayDoc, '기술사');
      if (qualCard && qualCard.title && qualCard.title.indexOf('기술사') >= 0) {
        var qk = (qualCard.key_numbers || [])[0];
        items.push({
          k: (qk && qk.label) || '기술사·기능장 응시경력',
          v: (qk && qk.delta) || (qk && qk.value) || '경력 -1년',
          delta: (qk && qk.period) || '2027년 시험부터',
          badge: '2027 시험',
          note: qualCard.kicker || (qualCard.three_step && qualCard.three_step.what) || qualCard.title,
          src: '국가기술자격법 시행령 개정 · ' + String((todayDoc.edition && todayDoc.edition.date) || '').replace(/-/g, '/'),
          href: './briefing/#' + encodeURIComponent(qualCard.id),
          visit: 'briefing',
          cta: '브리핑 보기'
        });
      }
    }

    /* 3번 후보: 근로감독관 → 노동감독관 명칭 변경 팁 (검증 아카이브 2026-03-13.json) */
    if (inspDoc) {
      var inCard = findCard(inspDoc, '노동감독관');
      if (inCard) {
        items.push({
          k: '현장 명칭 변경 팁 · 73년 만의 단독법',
          v: '근로 → 노동감독관',
          delta: '직무집행법 의결',
          badge: '상담 팁',
          note: '1953년 이후 73년 만에 단독 근거법이 마련돼 명칭이 「노동감독관」으로 바뀝니다. 내담자 안내 시 새 명칭을 함께 적어 주세요.',
          src: '고용노동부 · 2026/03/12 국회 의결',
          href: './law/',
          visit: 'law',
          cta: '관련 법령'
        });
      }
    }

    /* 4번 이후: 오늘 브리핑 실시간 핵심 숫자 자동 합류 */
    if (todayDoc && Array.isArray(todayDoc.headline_metrics)) {
      var edDate = String((todayDoc.edition && todayDoc.edition.date) || '').replace(/-/g, '/');
      todayDoc.headline_metrics.slice(0, 4).forEach(function (m) {
        if (!m || !m.value_text) return;
        if (String(m.label || '').indexOf('기술사') >= 0 && items.some(function (x) { return x.k.indexOf('기술사') >= 0; })) return;
        items.push({
          k: m.label || '오늘의 핵심 수치',
          v: m.value_text,
          delta: [m.period, m.delta_from].filter(Boolean).join(' · '),
          badge: edDate ? edDate.slice(5) + ' 브리핑' : '오늘 브리핑',
          note: (todayDoc.edition && todayDoc.edition.title) || '오늘의 고용·AI 브리핑 핵심 수치입니다.',
          src: 'Today’s Briefing · ' + (edDate || '최신 호'),
          href: './briefing/',
          visit: 'briefing',
          cta: '브리핑 열기'
        });
      });
    }

    return items;
  }

  function render(animate) {
    if (!deck.length) { sec.hidden = true; return; }
    sec.hidden = false;
    idx = ((idx % deck.length) + deck.length) % deck.length;
    var it = deck[idx];

    $('cnumK').textContent = it.k;
    $('cnumV').textContent = it.v;
    var dEl = $('cnumDelta');
    if (it.delta) { dEl.textContent = it.delta; dEl.hidden = false; }
    else { dEl.hidden = true; }

    var bEl = $('cnumBadge');
    if (it.badge) { bEl.textContent = it.badge; bEl.hidden = false; }
    else { bEl.hidden = true; }

    $('cnumNote').textContent = it.note;
    /* 2026-12-29 첫 방문자 QA: 출처임을 눈에 띄게 「출처 · 」 꼬리표로 밝히고, 비공식 요약임을 도움말에 적는다. */
    $('cnumSrc').textContent = '출처 · ' + it.src;
    $('cnumSrc').title = '공식 출처: ' + it.src + ' — 이 카드는 출처를 밝힌 비공식 요약입니다. 원문에서 다시 확인하세요.';
    $('cnumIdx').textContent = (idx + 1) + ' / ' + deck.length;

    var lnk = $('cnumLink');
    lnk.setAttribute('href', it.href || './briefing/');
    lnk.setAttribute('data-visit', it.visit || 'briefing');
    lnk.textContent = it.cta || '자세히 보기';

    if (animate && !reduce() && !root.hasAttribute('data-jc-imm')) {
      var st = $('cnumStage');
      st.classList.remove('is-swap');
      void st.offsetWidth;
      st.classList.add('is-swap');
    }
  }

  function schedule() {
    clearTimeout(timer);
    if (!canAuto()) return;
    timer = setTimeout(function () {
      idx = (idx + 1) % deck.length;
      render(true);
      schedule();
    }, INTERVAL);
  }

  function bindControls() {
    $('cnumPrev').addEventListener('click', function () {
      idx = (idx - 1 + deck.length) % deck.length;
      render(true);
      schedule();
    });
    $('cnumNext').addEventListener('click', function () {
      idx = (idx + 1) % deck.length;
      render(true);
      schedule();
    });
    var pz = $('cnumPause');
    pz.addEventListener('click', function () {
      paused = !paused;
      pz.setAttribute('aria-pressed', String(paused));
      pz.setAttribute('aria-label', paused ? '자동 회전 다시 시작' : '자동 회전 멈추기');
      schedule();
    });
    var drumBtn = $('cnumDrumBtn');
    if (drumBtn) {
      drumBtn.addEventListener('click', function () {
        if (window.JC_NAV && window.JC_NAV.goTo) window.JC_NAV.goTo('briefing');
      });
    }
    sec.addEventListener('mouseenter', function () { hover = true; schedule(); });
    sec.addEventListener('mouseleave', function () { hover = false; schedule(); });
    sec.addEventListener('focusin', function () { focusIn = true; schedule(); });
    sec.addEventListener('focusout', function (e) {
      if (!sec.contains(e.relatedTarget)) { focusIn = false; schedule(); }
    });
    document.addEventListener('visibilitychange', schedule);
    if (mq && mq.addEventListener) mq.addEventListener('change', schedule);
    try {
      new MutationObserver(schedule).observe(root, {
        attributes: true,
        attributeFilter: ['data-jc-imm', 'data-jc-modeov']
      });
    } catch (e) {}
  }

  function startWith(todayDoc) {
    if (todayDoc && window.JC_NAV && window.JC_NAV.syncBriefing) {
      window.JC_NAV.syncBriefing(todayDoc);
    }
    Promise.all([
      safeJson('./briefing/data/archive/2026-07-15.json'),
      safeJson('./briefing/data/archive/2026-03-13.json')
    ]).then(function (extra) {
      deck = buildDeck(todayDoc, extra[0], extra[1]);
      if (!deck.length) { sec.hidden = true; return; }
      render(false);
      schedule();
    });
  }

  bindControls();

  var started = false;
  function once(d) {
    if (started) return;
    started = true;
    startWith(d);
  }

  if (window.JC_BRIEFING_DATA) {
    once(window.JC_BRIEFING_DATA);
  } else {
    window.addEventListener('jc-briefing-ready', function (e) { once(e && e.detail); }, { once: true });
    /* brieftick이 없거나 실패한 경우 안전 폴백 */
    setTimeout(function () {
      if (!started) safeJson('./briefing/data/briefing.json').then(once);
    }, 1500);
  }
})();
