/**
 * desk/qual-check.js — 일다리 «기술사·기능장 응시 가능 체크 카드»
 * - 기준: 고용노동부 2026-12-15 국무회의 의결 「국가기술자격법 시행령」 개정안(2027년 시험부터 적용)
 * - 일정: /cert/data/schedule-2027.json (고용노동부 공고 제2026-518호, 2027년도 국가기술자격 검정시행계획) 동적 로드
 */
(function () {
  'use strict';

  var root = document.getElementById('qualCheck');
  if (!root) return;

  var $ = function (id) { return document.getElementById(id); };

  var TRACKS = {
    '기술사': [
      { id: 'univ4', label: '관련학과 4년제 대졸', oldY: 6, newY: 5 },
      { id: 'college3', label: '관련학과 전문대졸(3년제)', oldY: 7, newY: 6 },
      { id: 'train_eng', label: '기사 수준 기술훈련 이수', oldY: 6, newY: 5 },
      { id: 'career_only', label: '순수 실무 경력만', oldY: 9, newY: 8 },
      { id: 'eng', label: '기사 취득 후 경력 (유지)', oldY: 4, newY: 4 },
      { id: 'ind_eng', label: '산업기사 취득 후 경력 (유지)', oldY: 5, newY: 5 }
    ],
    '기능장': [
      { id: 'craftsman', label: '기능사 취득 후 경력', oldY: 7, newY: 6 },
      { id: 'career_only', label: '순수 실무 경력만', oldY: 9, newY: 8 },
      { id: 'train_eng', label: '기사 수준 기술훈련 이수', oldY: 6, newY: 5 },
      { id: 'ind_eng', label: '산업기사 취득 후 경력 (유지)', oldY: 5, newY: 5 }
    ]
  };

  /* 오프라인/초기 로드용 2027 정기검정 폴백(schedule-2027.json 로드 시 즉시 최신 데이터로 교체) */
  var schedules = {
    '기술사': [
      { round: '제141회', reg_start: '2027-01-05', reg_end: '2027-01-08', exam_start: '2027-01-30', base: '2027-01-30' },
      { round: '제142회', reg_start: '2027-04-05', reg_end: '2027-04-08', exam_start: '2027-05-22', base: '2027-05-22' },
      { round: '제143회', reg_start: '2027-07-12', reg_end: '2027-07-15', exam_start: '2027-08-21', base: '2027-08-21' }
    ],
    '기능장': [
      { round: '제81회', reg_start: '2027-01-05', reg_end: '2027-01-08', exam_start: '2027-01-23', base: '2027-01-23' },
      { round: '제82회', reg_start: '2027-06-07', reg_end: '2027-06-10', exam_start: '2027-06-26', base: '2027-06-26' }
    ]
  };

  var state = {
    grade: '기술사',
    trackId: 'univ4',
    years: 5,
    months: 0,
    touched: false,   /* 입력 전 기본값(기술사·관련학과 4년제·경력 5년 0개월)으로 계산한 결과인지 */
    lastVerdict: ''
  };

  function getKstToday() {
    var now = new Date();
    var kst = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60000);
    return { y: kst.getFullYear(), m: kst.getMonth() + 1, d: kst.getDate() };
  }

  function parseIso(s) {
    var p = String(s || '').split('-');
    if (p.length !== 3) return null;
    return { y: +p[0], m: +p[1], d: +p[2] };
  }

  function cmpDate(a, b) {
    if (a.y !== b.y) return a.y - b.y;
    if (a.m !== b.m) return a.m - b.m;
    return a.d - b.d;
  }

  function addMonths(dt, add) {
    var total = (dt.y * 12 + (dt.m - 1)) + add;
    var y = Math.floor(total / 12);
    var m = (total % 12) + 1;
    var lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return { y: y, m: m, d: Math.min(dt.d, lastDay) };
  }

  function fmtSlash(iso) {
    return String(iso || '').replace(/-/g, '/');
  }

  function fmtShortMmDd(iso) {
    var p = String(iso || '').split('-');
    return p.length === 3 ? (p[1] + '/' + p[2]) : iso;
  }

  function currentTrack() {
    var list = TRACKS[state.grade] || TRACKS['기술사'];
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === state.trackId) return list[i];
    }
    state.trackId = list[0].id;
    return list[0];
  }

  function syncTrackSelect() {
    var sel = $('qcTrack');
    var list = TRACKS[state.grade] || [];
    sel.innerHTML = '';
    list.forEach(function (t) {
      var opt = document.createElement('option');
      opt.value = t.id;
      var suffix = t.oldY > t.newY
        ? ' (' + t.oldY + '년→' + t.newY + '년)'
        : ' (' + t.newY + '년 유지)';
      opt.textContent = t.label + suffix;
      sel.appendChild(opt);
    });
    sel.value = currentTrack().id;
  }

  function evaluate() {
    var tr = currentTrack();
    var today = getKstToday();
    var curM = state.years * 12 + state.months;
    var reqNewM = tr.newY * 12;
    var reqOldM = tr.oldY * 12;
    var savedM = reqOldM - reqNewM;
    var shortfallM = Math.max(0, reqNewM - curM);
    var elig = addMonths(today, shortfallM);
    var minStart = cmpDate(elig, today) >= 0 ? elig : today;

    /* 2027년 1월 1일 시행 기준과 매칭되는 첫 2027 정기검정 회차 탐색 */
    var rounds = schedules[state.grade] || [];
    var matchedRound = null;
    for (var i = 0; i < rounds.length; i++) {
      var r = rounds[i];
      var baseDt = parseIso(r.base || r.exam_start);
      if (baseDt && cmpDate(baseDt, minStart) >= 0) {
        matchedRound = r;
        break;
      }
    }

    var verdict = '';
    var badge = '';
    var tone = 'acc';
    var sub = '';
    var roundLine = '';

    if (matchedRound) {
      var examDt = parseIso(matchedRound.exam_start);
      var examMonth = examDt ? examDt.m : 1;
      if (shortfallM === 0) {
        if (curM >= reqOldM) {
          badge = '요건 충족';
          tone = 'ok';
          verdict = today.y < 2027
            ? '2027년 ' + examMonth + '월 시험부터 가능'
            : matchedRound.round + '(' + examMonth + '월) 바로 응시';
          sub = '종전 기준(' + tr.oldY + '년)도 이미 충족해 가장 빠른 2027년 정기검정에 바로 응시할 수 있습니다.';
        } else {
          badge = '개정 혜택 · 1년 단축';
          tone = 'ok';
          verdict = '2027년 ' + examMonth + '월 시험부터 가능';
          sub = '시행령 개정(종전 ' + tr.oldY + '년→' + tr.newY + '년)으로 경력 1년을 더 채우지 않고 2027년 첫 시험에 바로 응시합니다.';
        }
      } else {
        badge = savedM > 0 ? '개정 혜택 · 1년 단축' : '2027년 응시 가능';
        tone = savedM > 0 ? 'acc' : 'keep';
        verdict = '2027년 ' + examMonth + '월(' + matchedRound.round + ')부터 가능';
        var remTxt = (shortfallM >= 12 ? Math.floor(shortfallM / 12) + '년 ' : '') + (shortfallM % 12) + '개월';
        sub = savedM > 0
          ? '앞으로 ' + remTxt + ' 채우면 요건 충족 — 종전 기준보다 1년 앞당겨 2027년 회차에 응시할 수 있습니다.'
          : '앞으로 ' + remTxt + ' 채우면 ' + matchedRound.round + ' 필기시험 기준일(' + fmtSlash(matchedRound.base) + ')에 요건을 충족합니다.';
      }
      roundLine = matchedRound.round +
        ' · 접수 ' + fmtShortMmDd(matchedRound.reg_start) + '~' + fmtShortMmDd(matchedRound.reg_end) +
        ' · 필기 ' + fmtSlash(matchedRound.exam_start);
    } else {
      var gapY = Math.floor(shortfallM / 12);
      var gapM = shortfallM % 12;
      var gapStr = (gapY ? gapY + '년 ' : '') + (gapM ? gapM + '개월' : (gapY ? '' : '0개월')).trim();
      verdict = elig.y + '년 ' + elig.m + '월 이후 가능';
      if (savedM > 0) {
        badge = '개정 혜택 · 1년 단축';
        tone = 'acc';
        sub = '개정 기준(' + tr.newY + '년)까지 ' + gapStr + ' 남았습니다. 종전 기준(' + (elig.y + 1) + '년 ' + elig.m + '월)보다 1년 앞당겨졌습니다.';
      } else {
        badge = '현행 기준 유지';
        tone = 'keep';
        sub = '현행 기준(' + tr.newY + '년)까지 ' + gapStr + ' 남았습니다. 실무 경력 기술서와 필기 과목 준비를 미리 설계해 두세요.';
      }
      roundLine = '2027년 마지막 정기검정 이후 요건 충족 · ' + elig.y + '년 정기검정 일정 공고 확인';
    }

    return {
      tr: tr,
      curM: curM,
      reqNewM: reqNewM,
      ratio: Math.min(1, reqNewM > 0 ? (curM / reqNewM) : 1),
      verdict: verdict,
      badge: badge,
      tone: tone,
      sub: sub,
      roundLine: roundLine
    };
  }

  function render(animate) {
    var r = evaluate();
    state.lastVerdict = r.verdict;

    $('qcYearVal').textContent = state.years + '년';
    $('qcMonthVal').textContent = state.months + '개월';
    $('qcYearMinus').disabled = state.years <= 0;
    $('qcYearPlus').disabled = state.years >= 15;
    $('qcMonthMinus').disabled = (state.years <= 0 && state.months <= 0);
    $('qcMonthPlus').disabled = (state.years >= 15 && state.months >= 11);

    var badgeEl = $('qcBadge');
    badgeEl.textContent = r.badge;
    badgeEl.setAttribute('data-tone', r.tone);

    $('qcReq').textContent = r.tr.oldY > r.tr.newY
      ? ('개정 ' + r.tr.newY + '년 (종전 ' + r.tr.oldY + '년)')
      : ('기준 ' + r.tr.newY + '년 유지');

    var vEl = $('qcVerdict');
    vEl.textContent = r.verdict;
    vEl.setAttribute('data-tone', r.tone === 'ok' ? 'ok' : 'acc');
    if (animate) {
      vEl.classList.remove('is-pop');
      void vEl.offsetWidth;
      vEl.classList.add('is-pop');
    }

    $('qcSub').textContent = r.sub;
    $('qcRound').textContent = r.roundLine;

    var fill = $('qcMeterFill');
    fill.style.setProperty('--p', r.ratio.toFixed(4));
    fill.setAttribute('data-tone', r.tone === 'ok' ? 'ok' : 'acc');

    $('qcMeterCur').textContent = '현재 ' + state.years + '년 ' + state.months + '개월';
    $('qcMeterGoal').textContent = '필요 ' + r.tr.newY + '년 (' + Math.round(r.ratio * 100) + '%)';
    renderNote();
  }

  /* 결과 위 «기본값 예시» 꼬리표와 한 줄 안내 — 조건을 바꾸면 «내 조건 기준»으로 바뀐다 */
  function renderNote() {
    var flag = $('qcFlag'), txt = $('qcNoteText');
    if (!flag || !txt) return;
    if (state.touched) {
      flag.textContent = '내 조건 기준';
      txt.textContent = '바꾼 조건으로 계산한 결과입니다. 조건을 바꾸면 이 결과도 바로 다시 바뀝니다.';
    } else {
      flag.textContent = '기본값 예시';
      txt.textContent = '입력 전 기본값(기술사 · 관련학과 4년제 대졸 · 경력 5년 0개월)으로 계산한 결과입니다. 조건을 바꾸면 내담자 기준으로 바로 다시 계산됩니다.';
    }
  }

  function setCollapsed(collapsed, save) {
    var body = $('qcBody');
    var btn = $('qcToggle');
    body.hidden = collapsed;
    btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    btn.textContent = collapsed ? '펼치기' : '접기';
    if (save) {
      try { localStorage.setItem('desk-qc-open', collapsed ? '0' : '1'); } catch (e) {}
    }
  }

  function bind() {
    var segBtns = root.querySelectorAll('.qc-seg-btn');
    segBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var g = btn.getAttribute('data-grade');
        if (!g || g === state.grade) return;
        state.grade = g;
        segBtns.forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        state.trackId = (TRACKS[g] && TRACKS[g][0] && TRACKS[g][0].id) || '';
        state.touched = true;
        syncTrackSelect();
        render(true);
      });
    });

    $('qcTrack').addEventListener('change', function (e) {
      state.trackId = e.target.value;
      state.touched = true;
      render(true);
    });

    $('qcYearMinus').addEventListener('click', function () {
      if (state.years > 0) { state.years--; state.touched = true; render(true); }
    });
    $('qcYearPlus').addEventListener('click', function () {
      if (state.years < 15) { state.years++; state.touched = true; render(true); }
    });
    $('qcMonthMinus').addEventListener('click', function () {
      if (state.months > 0) { state.months--; state.touched = true; render(true); }
      else if (state.years > 0) { state.years--; state.months = 11; state.touched = true; render(true); }
    });
    $('qcMonthPlus').addEventListener('click', function () {
      if (state.months < 11) { state.months++; state.touched = true; render(true); }
      else if (state.years < 15) { state.years++; state.months = 0; state.touched = true; render(true); }
    });

    $('qcToggle').addEventListener('click', function () {
      setCollapsed(!$('qcBody').hidden, true);
    });

    $('qcAskBtn').addEventListener('click', function () {
      var qEl = $('q');
      if (!qEl) return;
      var tr = currentTrack();
      var dur = state.years + '년' + (state.months ? ' ' + state.months + '개월' : '');
      qEl.value = tr.label + ' 조건으로 관련 경력 ' + dur + '을 가진 내담자가 ' +
        state.grade + '(' + state.lastVerdict + ') 응시를 준비할 때, 경력기술서 작성·필기 준비 일정과 연계 가능한 국비지원 훈련 제도를 안내해 주세요.';
      qEl.dispatchEvent(new Event('input', { bubbles: true }));
      qEl.focus();
      var comp = $('composer');
      if (comp && comp.scrollIntoView) {
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        comp.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
      }
    });
  }

  function loadSchedule() {
    fetch('/cert/data/schedule-2027.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) {
        var rs = (d && d.roundSets) || {};
        var mapGrade = function (key) {
          var arr = rs[key];
          if (!Array.isArray(arr) || !arr.length) return null;
          return arr.map(function (it) {
            var st = (it.stages || [])[0] || {};
            return {
              round: it.round,
              reg_start: st.reg_start || '',
              reg_end: st.reg_end || '',
              exam_start: st.exam_start || '',
              base: (it.docs && it.docs.base) || st.exam_start || ''
            };
          }).filter(function (x) { return !!x.exam_start; });
        };
        var t = mapGrade('kitco:기술사:141,142,143');
        var m = mapGrade('kitco:기능장:81,82');
        if (t && t.length) schedules['기술사'] = t;
        if (m && m.length) schedules['기능장'] = m;
        render(false);
      })
      .catch(function () {});

    fetch('/briefing/data/briefing.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) {
        var lnk = $('qcBriefLink');
        if (!lnk || !d || !d.edition) return;
        lnk.setAttribute('href', d.edition.date === '2026-12-16' ? '/briefing/#c01' : '/briefing/?date=2026-12-16#c01');
      })
      .catch(function () {});
  }

  /* 초기화 */
  syncTrackSelect();
  bind();
  try {
    if (localStorage.getItem('desk-qc-open') === '0') setCollapsed(true, false);
  } catch (e) {}
  render(false);
  loadSchedule();
})();
