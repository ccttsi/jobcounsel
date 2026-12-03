/* durumodu/app.js — 두루모두(DURUMODU) v2 실데이터·원장·게이지 엔진 */
(function () {
  'use strict';

  var LEGAL = window.JC_LEGAL || null;
  var SIGNALS = [];
  var POLICIES = [];

  var ROLE_BENCHMARKS = {
    dev: {
      label: '개발·IT 엔지니어',
      ksa: ['핵심 스택 실무 구현 및 코드 리뷰 역량', 'Git 협업·테스트·장애 대응 기본기', '요구사항을 기술 명세로 분해하는 능력'],
      contractNote: '개발 직군도 포괄임금·고정OT 남용 시 법 위반 소지가 크므로 기본급과 연장수당 기준을 분리 기재하세요.'
    },
    mkt: {
      label: '마케팅·그로스',
      ksa: ['성과 지표(CAC·전환율) 기반 캠페인 기획·운영', '콘텐츠 제작 또는 퍼포먼스 채널 집행 경험', '데이터 리포팅 및 유관 부서 협업'],
      contractNote: '인센티브(성과급) 지급 조건과 산정 주기를 근로계약서에 명확히 적어야 분쟁을 예방합니다.'
    },
    ops: {
      label: '경영지원·인사·총무',
      ksa: ['회계·세무·4대보험 및 근태 기초 관리', '정부 지원사업·계약서·문서 체계화 능력', '대내외 커뮤니케이션 및 일정 조율'],
      contractNote: '단순 반복 행정 업무 비중이 높다면 수습 감액 적용 가능 여부를 단순노무직 고시 기준으로 확인하세요.'
    },
    cs: {
      label: '고객응대·영업·현장 운영',
      ksa: ['고객 문의 유형 분류 및 신속 응대 매뉴얼 준수', '이탈 징후 파악 및 재구매·유지 커뮤니케이션', '현장 이슈 기록 및 개선안 공유'],
      contractNote: '교대·주말 근무가 포함되면 주휴일 지정, 휴게시간(4시간당 30분 이상), 가산수당을 명시해야 합니다.'
    }
  };

  var SAFE_FIXES = {
    'mw-below': {
      find: /최저임금.{0,12}(미만|협의|별도\s*협의|적용\s*제외|적용하지|이하)|최저임금보다\s*(낮|적)/g,
      replace: '2026년 법정 최저임금 이상(시급 10,320원 · 월 2,156,880원 이상, 주휴수당 포함)'
    },
    'probation': {
      find: /수습.{0,15}(70%|80%|무급|6개월|반액)/g,
      replace: '수습 3개월(1년 이상 근로계약 체결 시 법정 최저임금의 90% 이상, 단순노무직 제외)'
    },
    'rest': {
      find: /주휴수당\s*(없음|미지급|별도\s*없음)/g,
      replace: '주 15시간 이상 소정근로 개근 시 법정 주휴수당 지급'
    },
    'insurance': {
      find: /4대\s*보험\s*(미가입|없음|제외)|프리랜서\s*계약/g,
      replace: '입사일 기준 4대보험(국민연금·건강·고용·산재) 법정 가입'
    },
    'bias': {
      find: /(남성\s*우대|여성\s*우대|미혼\s*우대|용모\s*단정|신체\s*조건|출신\s*지역|가족\s*직업|만\s*\d{2}세\s*이하)/g,
      replace: '직무 수행 역량 중심 평가(성별·연령·외모·출신 무관)'
    },
    'contract': {
      find: /근로계약서.{0,10}(생략|구두|미작성|추후)/g,
      replace: '근로 개시 전 서면 근로계약서 작성 및 1부 교부'
    },
    'overtime': {
      find: /야근\s*수당\s*없음|포괄임금제\(추가\s*수당\s*없음\)/g,
      replace: '연장·야간·휴일 근로 시 근로기준법 제56조에 따른 가산수당 지급'
    }
  };

  var SAMPLE_DRAFT = [
    '모집 직무: 주니어 운영 매니저 (정규직)',
    '급여: 최저임금 협의 (수습 6개월 80% 지급, 주휴수당 없음)',
    '근무조건: 야근 수당 없음, 4대보험 미가입, 근로계약서 추후 작성',
    '우대사항: 용모 단정, 만 30세 이하 여성 우대'
  ].join('\n');

  var ONBOARDING_ITEMS = [
    { id: 'ob1', title: '서면 근로계약서 작성 및 교부 (근로기준법 제17조)', desc: '임금 구성·계산·지급방법, 소정근로시간, 주휴일, 연차유급휴가를 서면 명시하고 1부 교부합니다.' },
    { id: 'ob2', title: '4대보험 취득신고 (입사일 기준 기한 준수)', desc: '건강보험 14일 이내, 국민연금·고용·산재보험은 입사 다음 달 15일까지 신고합니다.' },
    { id: 'ob3', title: '임금명세서 교부 체계 준비 (근로기준법 제48조)', desc: '매월 급여 지급 시 기본급·각종 수당·공제 내역과 계산 방법을 서면·전자 교부합니다.' },
    { id: 'ob4', title: '법정의무교육 연간 일정 등록', desc: '성희롱 예방·개인정보보호·장애인 인식개선·산업안전보건교육(해당 시)을 연 1회 실시합니다.' },
    { id: 'ob5', title: '취업규칙 작성·신고 확인 (상시 근로자 10인 이상)', desc: '상시 10인 이상 사업장은 취업규칙을 작성해 관할 지방고용노동관서에 신고해야 합니다.' }
  ];

  function fmtWon(n) {
    return Number(n || 0).toLocaleString('ko-KR') + '원';
  }

  var WITW_ICON = {
    light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
    dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z"/></svg>',
    sepia: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h7.6l3.9 3.9v13.1H6.5z"/><path d="M14 3.6v4h4"/><path d="M9.3 12h5.4M9.3 15.4h5.4"/></svg>',
    auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="sl" d="M20 4 4 20"/><circle cx="7.6" cy="7.6" r="2.3"/><path d="M7.6 2.6v1.2M7.6 11.4v1.2M2.6 7.6h1.2M11.4 7.6h1.2M4.1 4.1l.8.8M10.3 10.3l.8.8M4.1 11.1l.8-.8M10.3 4.9l.8-.8"/><path d="M20.6 17.4a4.2 4.2 0 0 1-5.4-5.4 4.4 4.4 0 1 0 5.4 5.4z"/></svg>'
  };

  function initControls() {
    var html = document.documentElement;
    var modes = ['light', 'sepia', 'dark', 'auto'];
    var labels = { light: '밝게', sepia: '세피아', dark: '어둡게', auto: '자동(7~19시 밝게)' };
    var fsLabels = ['기본', '크게(40대)', '더 크게(50대)'];

    function getMode() {
      var m = '';
      try { m = localStorage.getItem('jc-theme') || 'auto'; } catch (e) { m = 'auto'; }
      var tone = '';
      try { tone = localStorage.getItem('jc-tone') || ''; } catch (e) {}
      if (m === 'light' && tone === 'sepia') return 'sepia';
      return m === 'light' || m === 'dark' ? m : 'auto';
    }
    function applyMode(m, swap) {
      var stored = m === 'sepia' ? 'light' : m;
      try { localStorage.setItem('jc-theme', stored); localStorage.setItem('jc-tone', m === 'sepia' ? 'sepia' : ''); } catch (e) {}
      var h = new Date().getHours();
      var resolved = m === 'sepia' ? 'light' : (m === 'auto' ? (h >= 7 && h < 19 ? 'light' : 'dark') : m);
      html.setAttribute('data-theme', resolved);
      if (m === 'sepia') html.setAttribute('data-jc-tone', 'sepia');
      else html.removeAttribute('data-jc-tone');
      if (themeBtn) {
        themeBtn.innerHTML = WITW_ICON[m];
        themeBtn.dataset.m = m;
        themeBtn.title = '화면 테마: ' + labels[m];
        themeBtn.setAttribute('aria-label', '화면 테마: ' + labels[m]);
        if (swap) { themeBtn.classList.remove('sw'); void themeBtn.offsetWidth; themeBtn.classList.add('sw'); }
      }
    }

    var themeBtn = document.getElementById('dm-theme-btn');
    applyMode(getMode(), false);
    if (themeBtn) {
      themeBtn.addEventListener('click', function () {
        var cur = getMode();
        applyMode(modes[(modes.indexOf(cur) + 1) % modes.length], true);
      });
    }

    function getFont() {
      var n = 0;
      try { n = Number(localStorage.getItem('jc-font') || 0); } catch (e) {}
      return n === 1 || n === 2 ? n : 0;
    }
    function applyFont(n) {
      try { localStorage.setItem('jc-font', String(n)); } catch (e) {}
      html.setAttribute('data-jc-font', String(n));
      if (fontBtn) {
        fontBtn.dataset.l = String(n);
        fontBtn.title = '글자 크기: ' + fsLabels[n];
        fontBtn.setAttribute('aria-label', '글자 크기: ' + fsLabels[n]);
      }
    }

    var fontBtn = document.getElementById('dm-font-btn');
    applyFont(getFont());
    if (fontBtn) {
      fontBtn.addEventListener('click', function () {
        applyFont((getFont() + 1) % 3);
      });
    }

    var brandEl = document.querySelector('.dm-brand');
    if (brandEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var brushTimer = 0;
      var triggerBrush = function () {
        clearTimeout(brushTimer);
        brandEl.classList.remove('writing');
        void brandEl.offsetWidth;
        brandEl.classList.add('writing');
        brushTimer = setTimeout(function () { brandEl.classList.remove('writing'); }, 1850);
      };
      brandEl.addEventListener('pointerenter', function (e) {
        if (e.pointerType === 'mouse') triggerBrush();
      });
      brandEl.addEventListener('pointerdown', function (e) {
        if (e.pointerType !== 'mouse') triggerBrush();
      });
    }

    var headBtn = document.getElementById('dm-head-toggle');
    var hero = document.getElementById('dm-dossier-hero');
    if (headBtn && hero) {
      headBtn.addEventListener('click', function () {
        var open = headBtn.getAttribute('aria-expanded') === 'true';
        headBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
        hero.hidden = open;
        headBtn.setAttribute('aria-label', open ? '헤드 펼치기' : '헤드 접기');
        headBtn.title = open ? '헤드 펼치기' : '헤드 접기';
      });
    }
  }

  function initTabs() {
    var tabs = document.querySelectorAll('.dm-folder-tab');
    var panels = document.querySelectorAll('.dm-panel');
    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var target = tab.getAttribute('data-tab');
        tabs.forEach(function (t) { t.setAttribute('aria-selected', t === tab ? 'true' : 'false'); });
        panels.forEach(function (p) { p.classList.toggle('active', p.id === 'panel-' + target); });
      });
    });
  }

  function renderStrategy() {
    var roleKey = (document.getElementById('dm-role') || {}).value || 'dev';
    var sizeKey = (document.getElementById('dm-size') || {}).value || 'under10';
    var hours = Number((document.getElementById('dm-hours') || {}).value || 40);
    var monthlyBudget = Number((document.getElementById('dm-budget') || {}).value || 300);

    var mw = LEGAL && LEGAL.minimumWage ? LEGAL.minimumWage : { hourly: 10320, monthly: 2156880 };
    var si = LEGAL && LEGAL.socialInsurance ? LEGAL.socialInsurance : { pensionRateWorker: 0.0475, healthRateWorker: 0.03595, ltcRateOnHealth: 0.1314, employmentRateWorker: 0.009 };

    var weeklyTotalHours = hours >= 15 ? hours + (hours / 5) : hours;
    var monthlyHours = Math.round(weeklyTotalHours * (365 / 12 / 7));
    var minMonthly = Math.round(mw.hourly * monthlyHours);
    var proposedWon = monthlyBudget * 10000;
    var employerRate = si.pensionRateWorker + si.healthRateWorker + (si.healthRateWorker * si.ltcRateOnHealth) + si.employmentRateWorker;
    var employerInsuranceEst = Math.round(proposedWon * employerRate);
    var severanceReserve = Math.round(proposedWon / 12);
    var totalMonthlyCost = proposedWon + employerInsuranceEst + severanceReserve;
    var wageShare = totalMonthlyCost > 0 ? Math.min(1, proposedWon / totalMonthlyCost) : 0.8;

    var bench = ROLE_BENCHMARKS[roleKey] || ROLE_BENCHMARKS.dev;
    var okWage = proposedWon >= minMonthly;

    var statusBadge = document.getElementById('dm-wage-status');
    if (statusBadge) {
      statusBadge.textContent = okWage ? '법정 최저임금 충족' : '최저임금 미달';
      statusBadge.className = 'dm-badge ' + (okWage ? 'ok' : 'bad');
    }

    var out = document.getElementById('dm-strategy-out');
    if (!out) return;

    out.innerHTML =
      '<table class="dm-ledger-tbl">' +
        '<tr><th>2026 법정 월 하한 (' + monthlyHours + '시간)</th><td class="num">' + fmtWon(minMonthly) + '</td></tr>' +
        '<tr><th>제시 세전 월급 (연 ' + fmtWon(proposedWon * 12) + ')</th><td class="num">' + fmtWon(proposedWon) + '</td></tr>' +
        '<tr><th>사업주 4대보험 부담 추정 (산재 별도)</th><td class="num">약 ' + fmtWon(employerInsuranceEst) + '</td></tr>' +
        '<tr><th>퇴직금 월 적립액 (1년 이상 근속 대비)</th><td class="num">약 ' + fmtWon(severanceReserve) + '</td></tr>' +
        '<tr class="total"><th>월 실질 총 인건비 예상</th><td class="num">' + fmtWon(totalMonthlyCost) + '</td></tr>' +
      '</table>' +
      '<div class="dm-issue-desc">급여 비중 <strong class="num">' + Math.round(wageShare * 100) + '%</strong> · 4대보험+퇴직충당 <strong class="num">' + Math.round((1 - wageShare) * 100) + '%</strong></div>' +
      '<div class="dm-ratio-bar"><div class="dm-ratio-fill" style="transform:scaleX(' + wageShare.toFixed(3) + ')"></div></div>' +
      '<div class="dm-issue">' +
        '<div class="dm-issue-top"><span class="dm-issue-title">' + bench.label + ' 핵심 채용 기준(K/S/A)</span><span class="dm-badge neutral">' + (sizeKey === 'under10' ? '10인 미만' : '10인 이상') + '</span></div>' +
        bench.ksa.map(function (item) { return '<p class="dm-issue-desc">• ' + item + '</p>'; }).join('') +
        '<p class="dm-issue-desc"><strong>고문 노무사 메모:</strong> ' + bench.contractNote + '</p>' +
      '</div>';
  }

  function runComplianceCheck() {
    var ta = document.getElementById('dm-draft');
    var out = document.getElementById('dm-compliance-out');
    var badge = document.getElementById('dm-compliance-badge');
    var kpiRisk = document.getElementById('kpi-risk');
    var scoreEl = document.getElementById('dm-gauge-score');
    var arcEl = document.getElementById('dm-gauge-arc');
    var stamp = document.getElementById('dm-stamp');
    if (!ta || !out) return;

    var raw = ta.value || '';
    var text = (window.JCPiiMask && typeof window.JCPiiMask.mask === 'function')
      ? window.JCPiiMask.mask(raw).text
      : raw;

    var hits = [];
    SIGNALS.forEach(function (sig) {
      var vetoed = (sig.veto || []).some(function (vp) {
        try { return new RegExp(vp, 'i').test(text); } catch (e) { return false; }
      });
      if (vetoed) return;
      var matched = null;
      (sig.patterns || []).some(function (pat) {
        try {
          var m = text.match(new RegExp(pat, 'i'));
          if (m) { matched = m[0]; return true; }
        } catch (e) {}
        return false;
      });
      if (matched) hits.push({ sig: sig, matched: matched });
    });

    var score = Math.max(0, 100 - hits.length * 16);
    var circ = 201.06;
    if (scoreEl) scoreEl.textContent = score + '점';
    if (arcEl) {
      arcEl.style.strokeDashoffset = (circ * (1 - score / 100)).toFixed(2);
      arcEl.classList.toggle('bad', hits.length > 0);
    }
    if (kpiRisk) kpiRisk.textContent = '리스크 ' + hits.length + '건';
    if (badge) {
      badge.textContent = hits.length === 0 ? '적법 통과 (0건)' : '수정 요망 ' + hits.length + '건';
      badge.className = 'dm-badge ' + (hits.length === 0 ? 'ok' : 'bad');
    }
    if (stamp) {
      stamp.classList.remove('pop', 'ok');
      void stamp.offsetWidth;
      if (hits.length === 0) {
        stamp.textContent = '적법 확정';
        stamp.classList.add('ok', 'pop');
      } else {
        stamp.textContent = '수정 요망 · ' + hits.length + '건';
        stamp.classList.add('pop');
      }
    }

    if (!text.trim()) {
      out.innerHTML = '<div class="dm-issue"><p class="dm-issue-desc">공고문이나 근로조건 초안을 입력하면 위트(WITW) 정본 법령 규칙 12종으로 즉시 사전 검수합니다.</p></div>';
      return;
    }

    if (hits.length === 0) {
      out.innerHTML =
        '<div class="dm-issue ok">' +
          '<div class="dm-issue-top"><span class="dm-issue-title">법 위반 의심 문구가 모두 해소되었습니다</span><span class="dm-badge ok">100점 적법</span></div>' +
          '<p class="dm-issue-desc">12개 노동법·채용절차법 감지기 기준 위험 표현이 없습니다. 최종 게시 전 실제 지급 시급(2026년 10,320원 이상)을 한 번 더 확인하세요.</p>' +
        '</div>';
      return;
    }

    out.innerHTML = '<ul class="dm-list">' + hits.map(function (h, idx) {
      var fix = SAFE_FIXES[h.sig.id];
      var lvlClass = h.sig.level === '위험' ? 'bad' : 'warn';
      var delay = Math.min(idx * 40, 300);
      return (
        '<li class="dm-issue bad" style="animation-delay:' + delay + 'ms">' +
          '<div class="dm-issue-top">' +
            '<span class="dm-issue-title">' + h.sig.label + '</span>' +
            '<span class="dm-badge ' + lvlClass + '">' + h.sig.level + '</span>' +
          '</div>' +
          '<p class="dm-issue-desc">검출: <span class="dm-strike">「' + h.matched + '」</span> — ' + (h.sig.why || '') + '</p>' +
          (fix
            ? '<div class="dm-fix-box"><span>적법 대체안: <strong>' + fix.replace + '</strong></span>' +
              '<button type="button" class="dm-btn primary" data-fix-id="' + h.sig.id + '">원클릭 적법 교체</button></div>'
            : '') +
          '<details class="dm-details"><summary>근거 조문 펼치기</summary><p>' + (h.sig.articles || []).join(' · ') + '</p></details>' +
        '</li>'
      );
    }).join('') + '</ul>';

    out.querySelectorAll('[data-fix-id]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var fix = SAFE_FIXES[btn.getAttribute('data-fix-id')];
        if (!fix) return;
        ta.value = ta.value.replace(fix.find, fix.replace);
        runComplianceCheck();
      });
    });
  }

  function renderSubsidies() {
    var activeTags = [];
    document.querySelectorAll('#dm-sub-chips .dm-chip[aria-pressed="true"]').forEach(function (c) {
      activeTags.push(c.getAttribute('data-tag'));
    });

    var out = document.getElementById('dm-subsidy-out');
    var kpiSub = document.getElementById('kpi-sub');
    if (!out) return;

    var matched = POLICIES.filter(function (s) {
      if (activeTags.length === 0) return true;
      var hay = ((s.name || '') + ' ' + (s.who || '') + ' ' + (s.summary || '') + ' ' + (s.id || '')).toLowerCase();
      return activeTags.some(function (t) {
        if (t === 'youth') return hay.indexOf('청년') >= 0 || s.id === 'exp' || s.id === 'youth';
        if (t === 'mid') return hay.indexOf('중장년') >= 0 || s.id === 'mid';
        if (t === 'woman') return hay.indexOf('여성') >= 0 || hay.indexOf('새일') >= 0 || s.id === 'saeil';
        if (t === 'train') return hay.indexOf('배움') >= 0 || hay.indexOf('훈련') >= 0 || s.id === 'card';
        return true;
      });
    });

    if (kpiSub) kpiSub.textContent = '매칭 ' + matched.length + '개 제도';

    out.innerHTML = '<ul class="dm-list">' + matched.map(function (s, idx) {
      var url = s.official_url || s.url || 'https://www.work24.go.kr/';
      return (
        '<li class="dm-issue ok" style="animation-delay:' + Math.min(idx * 35, 280) + 'ms">' +
          '<div class="dm-issue-top">' +
            '<span class="dm-issue-title">' + (s.name || s.title || s.id) + '</span>' +
            '<span class="dm-badge ok">공식 제도</span>' +
          '</div>' +
          '<p class="dm-issue-desc">' + (s.summary || s.oneLine || s.who || '고용24 공식 안내에서 최신 지원 요건을 확인하세요.') + '</p>' +
          '<a class="dm-btn" href="' + url + '" target="_blank" rel="noopener noreferrer">고용24 공식 안내 →</a>' +
        '</li>'
      );
    }).join('') + '</ul>';
  }

  function renderOnboarding() {
    var out = document.getElementById('dm-onboarding-out');
    if (!out) return;
    var saved = {};
    try { saved = JSON.parse(sessionStorage.getItem('dm_ob') || '{}'); } catch (e) {}

    out.innerHTML = '<ul class="dm-list">' + ONBOARDING_ITEMS.map(function (it) {
      var checked = saved[it.id] ? ' checked' : '';
      return (
        '<li><label class="dm-check-item">' +
          '<input type="checkbox" data-ob="' + it.id + '"' + checked + '>' +
          '<div><div class="dm-issue-title">' + it.title + '</div><p class="dm-issue-desc" style="margin:0.25rem 0 0">' + it.desc + '</p></div>' +
        '</label></li>'
      );
    }).join('') + '</ul>';

    out.querySelectorAll('input[data-ob]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        saved[cb.getAttribute('data-ob')] = cb.checked;
        try { sessionStorage.setItem('dm_ob', JSON.stringify(saved)); } catch (e) {}
      });
    });
  }

  function boot() {
    initControls();
    initTabs();
    renderStrategy();
    renderOnboarding();

    ['dm-role', 'dm-size', 'dm-hours', 'dm-budget'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.addEventListener('input', renderStrategy); el.addEventListener('change', renderStrategy); }
    });

    var draft = document.getElementById('dm-draft');
    if (draft) {
      draft.value = SAMPLE_DRAFT;
      draft.addEventListener('input', runComplianceCheck);
    }
    var sampleBtn = document.getElementById('dm-load-sample');
    if (sampleBtn && draft) sampleBtn.addEventListener('click', function () { draft.value = SAMPLE_DRAFT; runComplianceCheck(); });
    var clearBtn = document.getElementById('dm-clear-draft');
    if (clearBtn && draft) clearBtn.addEventListener('click', function () { draft.value = ''; runComplianceCheck(); });

    document.querySelectorAll('#dm-sub-chips .dm-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var cur = chip.getAttribute('aria-pressed') === 'true';
        chip.setAttribute('aria-pressed', cur ? 'false' : 'true');
        renderSubsidies();
      });
    });

    Promise.all([
      fetch('/posting/data/signals.json').then(function (r) { return r.json(); }).catch(function () { return { types: [] }; }),
      fetch('/policy-match/data/policy.json').then(function (r) { return r.json(); }).catch(function () { return { systems: [] }; })
    ]).then(function (res) {
      SIGNALS = (res[0] && res[0].types) ? res[0].types : [];
      var rawSys = res[1] && res[1].systems ? res[1].systems : [];
      POLICIES = Array.isArray(rawSys) ? rawSys : Object.keys(rawSys).map(function (k) { return rawSys[k]; });
      runComplianceCheck();
      renderSubsidies();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
