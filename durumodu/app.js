/* durumodu/app.js — 두루모두(DURUMODU) v2 실데이터·원장·게이지 엔진 */
(function () {
  'use strict';

  var LEGAL = window.JC_LEGAL || null;
  var SIGNALS = [];
  var POLICIES = [];
  var dmRagPromise = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* 처음 온 사업주가 막히는 용어 두 곳을 카드 문장 안에서도 바로 풀어 준다.
     모바일에는 title 툴팁이 잘 안 뜨므로 같은 풀이를 고용지원금 탭의 «용어 풀이» 접기 상자에도 둔다. */
  var DM_GLOSS = {
    '피보험자': '고용보험에 가입된 근로자',
    '우선지원대상기업': '고용보험법상 우선 지원 대상 중소기업'
  };
  function glossify(s) {
    var out = esc(s);
    Object.keys(DM_GLOSS).forEach(function (term) {
      var at = out.indexOf(term);
      if (at < 0) return;
      out = out.slice(0, at) + '<abbr class="dm-abbr" title="' + esc(DM_GLOSS[term]) + '">' + term + '</abbr>' + out.slice(at + term.length);
    });
    return out;
  }

  function loadScriptOnce(src) {
    return new Promise(function (resolve) {
      if (document.querySelector('script[src="' + src + '"]')) { resolve(true); return; }
      var sc = document.createElement('script');
      sc.src = src;
      sc.async = true;
      sc.onload = function () { resolve(true); };
      sc.onerror = function () { resolve(false); };
      document.head.appendChild(sc);
    });
  }

  function ensureDmRag() {
    if (dmRagPromise) return dmRagPromise;
    dmRagPromise = Promise.all([
      loadScriptOnce('/assistant/search.js'),
      loadScriptOnce('/assistant/chunks.js')
    ]).then(function () {
      var tasks = [];
      if (window.JCAssistSearch && typeof window.JCAssistSearch.load === 'function') {
        tasks.push(Promise.resolve(window.JCAssistSearch.load()).catch(function () { return null; }));
      }
      if (window.JCAssistChunks && typeof window.JCAssistChunks.use === 'function') {
        tasks.push(
          fetch('/assistant/data/chunks.json')
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (j) { if (j) window.JCAssistChunks.use(j); })
            .catch(function () { return null; })
        );
      }
      return Promise.all(tasks);
    }).catch(function () { return null; });
    return dmRagPromise;
  }

  function findDmEvidence(query) {
    var hits = [];
    var S = window.JCAssistSearch;
    if (S && typeof S.ready === 'function' && S.ready()) {
      try {
        hits = S.search(query, { limit: 5 }).map(function (x) {
          return { title: x.title || '', sector: x.sectorTitle || x.sector || '', url: x.url || '', snippet: x.snippet || '' };
        });
      } catch (e) { hits = []; }
    }
    var C = window.JCAssistChunks;
    if (C && typeof C.ready === 'function' && C.ready()) {
      try { hits = C.evidence(query, hits); } catch (e) {}
    }
    return hits.slice(0, 5).map(function (e) {
      return {
        title: String(e.title || '').slice(0, 70),
        sector: String(e.sector || '').slice(0, 40),
        url: String(e.url || '').slice(0, 120),
        snippet: String(e.snippet || '').slice(0, 180)
      };
    }).filter(function (e) { return e.title; });
  }

  function buildLocalSos(question, sizeLabel, evidence) {
    var q = String(question || '');
    var isUnder5 = /5인\s*미만/.test(sizeLabel);
    /* 최저임금 수습 감액 — «수습» 한 낱말만 보고 해고예고 답을 내지 않도록 먼저 가른다(2026-12-10).
       화면의 입력 예시(«예: 수습 기간 급여 90% 감액은 어떤 조건에서 가능한가요?»)가 곧 이 질문인데,
       모델 갈래가 내려갔을 때(내장 엔진) «수습» 이 먼저 잡혀 해고예고수당 답이 나가고 있었다.
       조문·숫자는 first-year 섹터의 «수습 3개월 10% 감액» 해설과 같은 값을 쓴다(10,320원 → 하한 9,288원). */
    if (/(수습|시용|견습|감액|삭감|깎|줄이|줄여)/.test(q) && /(최저임금|최저\s*시급|\d0\s*%|감액|삭감|깎|줄이|줄여)/.test(q)) {
      return {
        verdict: '수습 감액은 최저임금의 10%까지만 됩니다 — 1년 이상 계약·수습 3개월 이내·단순노무 아님, 세 조건을 모두 채울 때입니다.',
        summary: '최저임금법 제5조에 따라 1년 이상 기간을 정한 계약에서 수습 시작일부터 3개월 이내인 근로자는 최저임금의 10%를 뺀 금액까지 받을 수 있습니다. 2026년 시급 10,320원이면 9,288원이 하한입니다. 단순노무 고시 직종은 감액 자체가 안 되고, 3개월을 넘기거나 계약 기간이 1년 미만이면 최저임금 그대로 지급해야 합니다. 그 아래로 준 부분은 무효이고 최저임금액과 같은 임금을 주기로 한 것으로 봅니다(제6조).',
        actions: [
          '근로계약 기간이 1년 이상인지, 수습 시작일로부터 3개월이 지났는지부터 확인하세요.',
          '감액하더라도 2026년 최저임금의 90%(시급 9,288원) 아래로는 지급할 수 없습니다.',
          '단순노무 고시 직종은 감액 대상이 아니므로 해당 직무가 고시 직종인지 확인하세요.',
          '감액 조건·기간을 근로계약서에 적고 서면으로 알리세요.'
        ],
        lawRefs: ['최저임금법 제5조(수습 3개월 10% 감액)', '최저임금법 시행령 제3조(감액 제외 직종)', '최저임금법 제6조(2026년 시급 10,320원)']
      };
    }
    /* 계약 «만료 전» 해고 — 같은 계약직 질문이라도 기간이 남은 채 끝내는 «해고»는 제26조 예고 대상이다.
       아래 «만료» 갈래보다 먼저 가른다(만료 통보와 만료 전 해고를 섞지 않게, 2026-12-13). */
    if (/((만료|기간)\s*(전|이전)[^?]{0,20}(해고|해지|중도))|((해고|해지|중도\s*해지)[^?]{0,20}(만료\s*(전|이전)|기간\s*중))/.test(q)) {
      return {
        verdict: '계약기간이 남아 있는데 해고하면 «해고»입니다 — 30일 전 예고 또는 30일분 이상의 통상임금(해고예고수당)이 원칙입니다.',
        summary: '근로기준법 제26조에 따라 사용자가 해고하려면 30일 전에 예고하고, 예고하지 않으면 30일분 이상의 통상임금을 지급해야 합니다. 다만 계속 근로한 기간이 3개월 미만이면 예고 의무가 없습니다(같은 조 제1호). 반대로 계약기간이 다해 근로관계가 끝나는 «만료»는 해고가 아니어서 예고 규정이 적용되지 않습니다 — 만료 통보와 만료 전 해고를 구분해 확인하세요.',
        actions: [
          '해고일이 근로계약서의 종료일 전인지(기간이 남아 있는지) 먼저 확인하세요.',
          '계속 근로 3개월 이상이라면 30일 전 예고 또는 해고예고수당(30일분 통상임금)을 검토하세요.',
          '5인 이상 사업장은 해고 사유·시기를 서면으로 통지해야 효력이 있습니다(제27조).'
        ],
        lawRefs: ['근로기준법 제26조(해고의 예고)', '근로기준법 제27조(해고사유 등의 서면통지)']
      };
    }
    /* 계약기간 «만료» — 해고예고(제26조)는 «해고»에 적용되는 규정이라 계약기간이 다해 끝나는 경우에는
       30일 전 예고·해고예고수당 의무가 없다. 이 갈래가 없을 때는 «해고예고» 낱말만 보고 «3개월 미만 예외»
       답이 나가, 1년 계약직의 만료 통보 질문에 다른 답이 나갔다(2026-12-13). 만료 전 «중도 해지»는 해고다. */
    if (/(계약\s*(기간|기한)?\s*(만료|종료))|(기간\s*(만료|종료))|(만료\s*(통보|예고|2주|이주|전))/.test(q)) {
      return {
        verdict: '기간을 정한 근로계약은 그 기간이 끝나면 근로관계가 종료됩니다 — 계약 만료 자체는 제26조가 말하는 «해고»가 아니어서 30일 전 예고·해고예고수당 의무가 생기지 않습니다.',
        summary: '근로기준법 제26조는 사용자가 근로자를 «해고»하려면 30일 전에 예고하고, 예고하지 않으면 30일분 이상의 통상임금을 지급하도록 정합니다. 계약기간이 다해 근로관계가 끝나는 경우는 해고가 아니므로 이 예고·수당 규정이 적용되지 않습니다. 다만 ① 만료일 전에 중도 해지하면 해고예고 대상이고, ② 계약 갱신에 대한 기대가 인정되는 경우(반복 갱신 등)에는 갱신 거절이 부당해고로 다퉈질 수 있으며, ③ 기간제법 제4조에 따라 반복 갱신을 포함해 2년을 넘겨 사용하면 예외 사유가 없는 한 기간의 정함이 없는 근로계약으로 봅니다. 분쟁이 되면 공인노무사 확인을 권합니다.',
        actions: [
          '근로계약서의 계약기간(시작일·종료일)과 실제 근무한 기간을 먼저 확인하세요.',
          '만료 «통보»가 아니라 만료일 전 «해고»라면 30일 전 예고 또는 30일분 통상임금(해고예고수당)을 검토하세요.',
          '만료로 계약이 끝나더라도 임금·퇴직금 등 금품은 퇴직일부터 14일 이내에 정산하세요(제36조).'
        ],
        lawRefs: ['근로기준법 제26조(해고의 예고)', '근로기준법 제36조(금품 청산)', '기간제 및 단시간근로자 보호 등에 관한 법률 제4조(기간제근로자의 사용 기간)']
      };
    }
    if (/수습|해고\s*예고|본채용/.test(q)) {
      return {
        verdict: '계속근로기간 3개월 미만이면 해고예고수당 예외에 해당할 수 있으나, 정당한 사유·서면 통지는 별도 점검이 필요합니다.',
        summary: '근로기준법 제26조에 따라 3개월 미만 근로자는 30일 전 해고예고 의무가 제외됩니다. 다만 ' + (isUnder5 ? '5인 미만 사업장이라도 해고예고 규정은 적용되므로 3개월 도래 시점을 정확히 계산해야 합니다.' : '5인 이상 사업장은 수습 중이라도 객관적·합리적 사유와 서면 통지(제27조)가 없으면 부당해고 분쟁이 생깁니다.'),
        actions: [
          '입사일 기준 계속근로기간이 3개월(90일) 미만인지 근로계약서로 먼저 확인하세요.',
          '수습 평가표·피드백 기록 등 본채용 거절의 객관적 근거를 문서로 남기세요.',
          '5인 이상 사업장이라면 해고 사유와 시기를 반드시 서면으로 교부하세요.'
        ],
        lawRefs: ['근로기준법 제26조(해고의 예고)', '근로기준법 제27조(해고사유 등의 서면통지)']
      };
    }
    if (/주휴|14시간|15시간|초단시간/.test(q)) {
      return {
        verdict: '4주 평균 1주 소정근로시간이 15시간 미만이면 법정 주휴수당·퇴직금·연차 의무 대상에서 제외됩니다.',
        summary: '근로기준법 제18조 제3항에 따라 1주 소정근로시간이 15시간 미만인 초단시간 근로자는 주휴수당과 퇴직금 적용이 제외됩니다. 단, 실제 근무가 반복 연장되어 4주 평균 15시간 이상이 되면 지급 의무가 발생합니다.',
        actions: [
          '근로계약서상 소정근로시간뿐 아니라 실제 출퇴근 기록(4주 평균)이 15시간 미만인지 확인하세요.',
          '15시간 미만이라도 서면 근로계약서 교부(제17조)와 2026년 최저시급 10,320원은 필수입니다.',
          '산재보험은 1시간만 일해도 가입 의무이며, 3개월 이상 계속 근무 시 고용보험 가입 대상입니다.'
        ],
        lawRefs: ['근로기준법 제18조 제3항', '최저임금법 제6조(2026년 10,320원)']
      };
    }
    /* 연차 «발생일수» — «연차» 낱말만 보고 «5인 미만은 연차 제외» 답이 나가던 갈래를 가른다.
       조문: 제60조 제1항(1년 이상 15일)·제2항(1년 미만·80% 미만 출근은 1개월 개근마다 1일)·
       제4항(3년 이상은 2년마다 1일 가산, 총 25일 한도). «5인 미만» 이 함께 적힌 질문은 아래 갈래가 맡는다. */
    if (!/5인\s*미만/.test(q) && /연차|유급\s*휴가|휴가/.test(q) && /며칠|몇\s*일|1년\s*미만|개근|발생|얼마나|계산/.test(q)) {
      var over1 = /(1년\s*(이상|넘|지났|다녔|지나))|([23]년)\s*(이상|넘|차)/.test(q);
      return {
        verdict: over1
          ? '1년 이상 계속 근로했으면 연차는 15일이고, 3년 이상이면 최초 1년을 넘는 기간에 2년마다 1일씩 더해 총 25일까지 늘어납니다.'
          : '연차는 1년을 채우기 전에도 생깁니다 — 계속 근로 1년 미만이거나 1년간 80% 미만 출근이면 1개월 개근마다 1일입니다.',
        summary: '근로기준법 제60조 제2항에 따라 계속 근로한 기간이 1년 미만이거나 1년간 80% 이상 출근하지 못한 근로자는 1개월 개근마다 1일의 유급휴가를 받습니다(1년이 되기 전까지 최대 11일). 1년 이상 계속 근로하면 15일이 생기고, 3년 이상이면 최초 1년을 넘는 기간에 2년마다 1일을 더해 총 25일까지 늘어납니다(같은 조 제1항·제4항).',
        actions: [
          '입사일과 1개월 개근 여부를 출퇴근 기록으로 확인하세요.',
          '1년 미만은 최대 11일, 1년 이상은 15일, 3년 이상은 2년마다 1일 가산(총 25일 한도)입니다.',
          '연차 사용과 미사용분 정산(수당 지급 여부)을 임금명세서·근태 기록에 남기세요.'
        ],
        lawRefs: ['근로기준법 제60조(연차 유급휴가)', '근로기준법 제17조(근로조건의 명시)']
      };
    }
    if (/5인\s*미만|연차|가산\s*수당|야근/.test(q)) {
      return {
        verdict: '상시 5인 미만 사업장은 법정 연차유급휴가와 연장·야간·휴일 50% 가산수당 의무가 제외됩니다.',
        summary: '근로기준법 제11조에 따라 5인 미만 사업장은 연차(제60조), 연장·야간·휴일 가산수당(제56조), 부당해고 구제신청(제23조)이 적용되지 않습니다. 다만 실제 일한 시간만큼의 100% 통상임금, 최저임금, 주휴수당, 퇴직금은 반드시 지급해야 합니다.',
        actions: [
          '대표자·가족 제외하고 알바·단시간·기간제 포함 1개월 평균 상시근로자 수가 5인 미만인지 확인하세요.',
          '가산(50%)은 없더라도 추가 근로시간에 대한 100% 임금과 주휴수당은 누락 없이 지급하세요.',
          '5인 이상으로 늘어나는 시점부터 연차·가산수당·서면 해고통지가 즉시 적용됩니다.'
        ],
        lawRefs: ['근로기준법 제11조(적용 범위)', '근로기준법 제56조·제60조']
      };
    }
    if (/퇴직금|14일|금품\s*청산|마지막\s*급여/.test(q)) {
      return {
        verdict: '퇴직금과 미지급 급여는 퇴사일(지급 사유 발생일)로부터 14일 이내에 전액 지급해야 합니다.',
        summary: '근로기준법 제36조와 퇴직급여보장법 제9조에 따라 퇴직일로부터 14일 내 청산이 원칙입니다. 특별한 사정이 있어 기일을 연장하려면 반드시 퇴사자와 명시적으로 합의해야 하며, 미지급 시 연 20% 지연이자가 발생할 수 있습니다.',
        actions: [
          '1년 이상 계속 근로 + 4주 평균 주 15시간 이상 요건 충족 여부를 먼저 확인하세요.',
          '퇴직급여는 2022년 4월 이후 원칙적으로 근로자 개인형 퇴직연금(IRP) 계좌로 이전해야 합니다.',
          '14일 내 지급이 어렵다면 사전에 서면·문자 등으로 지급 기일 연장 합의를 받아 두세요.'
        ],
        lawRefs: ['근로기준법 제36조(금품 청산)', '근로자퇴직급여 보장법 제9조']
      };
    }
    var ev0 = evidence[0];
    return {
      verdict: ev0 ? ('위트 자료 「' + ev0.title + '」 기준을 먼저 확인하세요 (' + sizeLabel + ').') : (sizeLabel + ' 기준 법령 적용 여부와 서면 증빙을 우선 점검하세요.'),
      summary: ev0 && ev0.snippet
        ? ev0.snippet
        : '2026년 최저임금(시급 10,320원 · 월 2,156,880원)과 근로기준법 기본 요건(서면 계약서·임금명세서·4대보험)을 우선 확인하고, 구체적 분쟁 사안은 고용노동부(1350) 또는 공인노무사 상담을 권합니다.',
      actions: [
        '근로계약서·출퇴근 기록·임금명세서 등 객관적 증빙이 모두 갖춰져 있는지 점검하세요.',
        sizeLabel + ' 기준 해당 조항(연차·가산수당·취업규칙) 적용 대상인지 확인하세요.',
        '아래 연결된 위트(WITW) 공식 자료에서 세부 조건과 계산기를 바로 확인해 보세요.'
      ],
      lawRefs: ['근로기준법', '고용노동부 고객상담센터(1350)']
    };
  }

  var ROLE_BENCHMARKS = {
    dev: {
      label: '개발·IT 엔지니어',
      ksa: ['핵심 스택 실무 구현 및 코드 리뷰 역량', 'Git 협업·테스트·장애 대응 기본기', '요구사항을 기술 명세로 분해하는 능력'],
      contractNote: '개발 직군도 포괄임금·고정OT(매달 정해진 연장근로를 미리 급여에 포함하는 방식) 남용 시 법 위반 소지가 크므로 기본급과 연장수당 기준을 분리 기재하세요.'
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
      /* 「근로계약서 추후 작성」처럼 «추후 + 작성»이 함께 온 구절은 한 덩어리로 바꾼다 —
         꼬리의 「작성」이 남아 「…1부 교부 작성」이 되던 결함(2026-12-13 헬스 점검). */
      find: /근로계약서.{0,10}(?:생략|구두|미작성|추후(?:에)?\s*작성?)/g,
      replace: '근로 개시 전 서면 근로계약서 작성 및 1부 교부'
    },
    'overtime': {
      find: /야근\s*수당\s*없음|포괄임금제\(추가\s*수당\s*없음\)/g,
      replace: '연장·야간·휴일 근로 시 근로기준법 제56조에 따른 가산수당 지급'
    }
  };

  /* 적법 교체 한 번 — 같은 대체 문장이 한 줄에 두 번 들어가지 않게 한다.
     「용모 단정, 만 30세 이하 여성 우대」처럼 위반 표현이 한 줄에 여럿이면 정규식이 그때마다
     같은 대체 문장을 넣어 「직무 수행 역량 중심 평가(…)」가 3번 반복되던 결함(2026-12-13 헬스 점검).
     줄마다 한 번만 넣고, 남은 쉼표만 정리한다. */
  function applySafeFix(text, fix) {
    if (!fix) return text;
    return String(text == null ? '' : text).split('\n').map(function (line) {
      var used = false;
      var out = line.replace(fix.find, function () {
        if (used) return '';
        used = true;
        return fix.replace;
      });
      return out
        .replace(/(?:\s*,\s*){2,}/g, ', ')
        .replace(/\s+,/g, ',')
        .replace(/(?:,\s*)+$/, '');
    }).join('\n');
  }

  var SAMPLE_DRAFT = [
    '모집 직무: 주니어 운영 매니저 (정규직)',
    '급여: 최저임금 협의 (수습 6개월 80% 지급, 주휴수당 없음)',
    '근무조건: 야근 수당 없음, 4대보험 미가입, 근로계약서 추후 작성',
    '우대사항: 용모 단정, 만 30세 이하 여성 우대'
  ].join('\n');

  var ONBOARDING_ITEMS = [
    { id: 'ob1', title: '서면 근로계약서 작성 및 교부 (근로기준법 제17조)', desc: '임금 구성·계산·지급방법, 소정근로시간, 주휴일, 연차유급휴가를 서면 명시하고 1부 교부합니다.' },
    { id: 'ob2', title: '4대보험 취득신고 (입사일 기준 기한 준수)', desc: '새로 입사한 사람을 4대보험 가입자로 등록하는 신고입니다. 건강보험 14일 이내, 국민연금·고용·산재보험은 입사 다음 달 15일까지 신고합니다.' },
    { id: 'ob3', title: '임금명세서 교부 체계 준비 (근로기준법 제48조)', desc: '매월 급여 지급 시 기본급·각종 수당·공제 내역과 계산 방법을 서면·전자 교부합니다. 급여를 지급한 달의 다음 달 10일까지 원천징수이행상황신고로 신고합니다.' },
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
    var scoreCell = document.querySelector('.dm-score-cell');
    var ink = document.getElementById('dm-tab-ink');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function moveTabInk(activeTab) {
      if (!ink || !activeTab) return;
      var x = activeTab.offsetLeft;
      var w = activeTab.offsetWidth;
      ink.style.transform = 'translate3d(' + x + 'px,0,0) scaleX(' + w + ')';
    }

    function activateTab(tab) {
      var target = tab.getAttribute('data-tab');
      tabs.forEach(function (t) { t.setAttribute('aria-selected', t === tab ? 'true' : 'false'); });
      panels.forEach(function (p) { p.classList.toggle('active', p.id === 'panel-' + target); });
      if (scoreCell) {
        var showScore = target === 'compliance';
        scoreCell.style.visibility = showScore ? '' : 'hidden';
        scoreCell.setAttribute('aria-hidden', showScore ? 'false' : 'true');
      }
      moveTabInk(tab);
    }

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { activateTab(tab); });
    });

    /* ?tab=<data-tab> 딥링크(2026-12-26): compare 카드 출구에서 의도한 서류철 탭으로 바로 연다.
       탭 버튼의 data-tab 값과 정확히 같은 값만 받고, 잘못되거나 빠진 값이면 기본 탭(노무검수)을 그대로 둔다.
       잘못된 ?tab= 값은 주소창에도 남기지 않는다(2026-12-28): 인식된 값이면 주소를 건드리지 않고,
       모르는 값(빈 값 포함)이면 tab 파라미터만 history.replaceState로 빼고 다른 쿼리·해시는 그대로 둔다. */
    var tabParams = null;
    try { tabParams = new URLSearchParams(location.search); } catch (e) {}
    var wantTab = tabParams ? (tabParams.get('tab') || '').trim() : '';
    var matchedTab = null;
    if (wantTab) {
      for (var ti = 0; ti < tabs.length; ti++) {
        if (tabs[ti].getAttribute('data-tab') === wantTab) { matchedTab = tabs[ti]; break; }
      }
    }
    if (matchedTab) {
      activateTab(matchedTab);
    } else if (tabParams && tabParams.has('tab')) {
      try {
        var rawParts = location.search.replace(/^\?/, '').split('&');
        var keptParts = [];
        for (var qi = 0; qi < rawParts.length; qi++) {
          if (!rawParts[qi]) continue;
          var partKey = rawParts[qi].split('=')[0];
          try { partKey = decodeURIComponent(partKey.replace(/\+/g, ' ')); } catch (e) {}
          if (partKey === 'tab') continue;
          keptParts.push(rawParts[qi]);
        }
        var keptSearch = keptParts.length ? '?' + keptParts.join('&') : '';
        history.replaceState(history.state, '', location.pathname + keptSearch + location.hash);
      } catch (e) {}
    }

    var initActive = document.querySelector('.dm-folder-tab[aria-selected="true"]') || tabs[0];
    if (initActive) requestAnimationFrame(function () { moveTabInk(initActive); });
    /* 웹 글꼴이 늦게 바뀌면 탭 너비가 달라져 밑줄(ink)이 어긋난다(콜드 로드 실측). 글꼴 준비가 끝나면
       지금 선택된 탭 기준으로 한 번 더 맞춘다(딥링크로 들어온 탭도 같은 경로로 맞는다). */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        var cur = document.querySelector('.dm-folder-tab[aria-selected="true"]');
        if (cur) moveTabInk(cur);
      });
    }

    var rzRaf = 0;
    window.addEventListener('resize', function () {
      if (rzRaf) return;
      rzRaf = requestAnimationFrame(function () {
        rzRaf = 0;
        var cur = document.querySelector('.dm-folder-tab[aria-selected="true"]');
        if (cur) moveTabInk(cur);
      });
    });

    var stamp = document.getElementById('dm-stamp');
    if (stamp && !reduce) {
      stamp.addEventListener('click', function () {
        stamp.classList.remove('pop');
        void stamp.offsetWidth;
        stamp.classList.add('pop');
      });
    }

    var medallion = document.getElementById('dm-medallion');
    var auditStep = 0;
    if (medallion && !reduce) {
      medallion.addEventListener('click', function () {
        auditStep = (auditStep + 1) % 6;
        medallion.style.setProperty('--dm-shift', (-auditStep * 4) + 's');
        medallion.classList.add('dm-reset');
        void medallion.offsetWidth;
        medallion.classList.remove('dm-reset');
        if (stamp) {
          stamp.classList.remove('pop');
          void stamp.offsetWidth;
          stamp.classList.add('pop');
        }
      });
    }
  }

  function renderStrategy() {
    var roleKey = (document.getElementById('dm-role') || {}).value || 'dev';
    var sizeKey = (document.getElementById('dm-size') || {}).value || '5to9';
    var hours = Math.max(1, Math.min(40, Number((document.getElementById('dm-hours') || {}).value || 40)));
    var headcount = Math.max(1, Math.min(20, Number((document.getElementById('dm-headcount') || {}).value || 1)));
    var industrialRate = Number((document.getElementById('dm-industry') || {}).value || 0.007);
    var monthlyBudget = Number((document.getElementById('dm-budget') || {}).value || 300);

    var mw = LEGAL && LEGAL.minimumWage ? LEGAL.minimumWage : { hourly: 10320, monthly: 2156880 };
    var si = LEGAL && LEGAL.socialInsurance ? LEGAL.socialInsurance : {
      pensionRateWorker: 0.0475, pensionBaseMin: 410000, pensionBaseMax: 6590000,
      healthRateWorker: 0.03595, ltcRateOnHealth: 0.1314, employmentRateWorker: 0.009
    };

    var hasWeeklyRest = hours >= 15;
    var weeklyRestHours = hasWeeklyRest ? (hours / 5) : 0;
    var monthlyHours = Math.round((hours + weeklyRestHours) * (365 / 12 / 7));
    var minMonthly = Math.round(mw.hourly * monthlyHours);
    var proposedWon = monthlyBudget * 10000;

    // 4대보험 사업주 부담 항목별 정밀 추정 (2026 법정 요율 + 국민연금 상하한)
    var pensionBase = Math.max(si.pensionBaseMin || 410000, Math.min(si.pensionBaseMax || 6590000, proposedWon));
    var pensionEmp = Math.round(pensionBase * si.pensionRateWorker);
    var healthEmp = Math.round(proposedWon * si.healthRateWorker);
    var ltcEmp = Math.round(healthEmp * si.ltcRateOnHealth);
    var employEmp = Math.round(proposedWon * (si.employmentRateWorker + 0.0025)); // 실업급여 0.9% + 고안직능 0.25%(우선지원대상기업)
    var indEmp = Math.round(proposedWon * industrialRate);
    var employerInsuranceEst = pensionEmp + healthEmp + ltcEmp + employEmp + indEmp;

    var severanceReserve = hasWeeklyRest ? Math.round(proposedWon / 12) : 0;
    var totalMonthlyCost = proposedWon + employerInsuranceEst + severanceReserve;
    var annualAllCost = totalMonthlyCost * 12 * headcount;
    var wageShare = totalMonthlyCost > 0 ? Math.min(1, proposedWon / totalMonthlyCost) : 0.8;

    var bench = ROLE_BENCHMARKS[roleKey] || ROLE_BENCHMARKS.dev;
    var okWage = proposedWon >= minMonthly;
    var sizeLabel = sizeKey === 'under5' ? '5인 미만' : (sizeKey === '5to9' ? '5~9인' : '10인 이상');

    var statusBadge = document.getElementById('dm-wage-status');
    if (statusBadge) {
      statusBadge.textContent = okWage ? '법정 최저임금 충족' : '최저임금 미달';
      statusBadge.className = 'dm-badge ' + (okWage ? 'ok' : 'bad');
    }

    var out = document.getElementById('dm-strategy-out');
    if (!out) return;

    out.innerHTML =
      '<table class="dm-ledger-tbl">' +
        '<tr><th>2026 법정 월 하한 (' + monthlyHours + '시간 · ' + (hasWeeklyRest ? '주휴 포함' : '주휴 제외') + ')</th><td class="num">' + fmtWon(minMonthly) + '</td></tr>' +
        '<tr><th>제시 세전 월급 (연 ' + fmtWon(proposedWon * 12) + ')</th><td class="num">' + fmtWon(proposedWon) + '</td></tr>' +
        '<tr><th>국민연금 사업주분 (4.75% · 상하한 반영)</th><td class="num">' + fmtWon(pensionEmp) + '</td></tr>' +
        '<tr><th>건강·장기요양 사업주분 (3.595% + 13.14%)</th><td class="num">' + fmtWon(healthEmp + ltcEmp) + '</td></tr>' +
        '<tr><th>고용·산재 사업주분 (고안직능·업종요율 포함)</th><td class="num">' + fmtWon(employEmp + indEmp) + '</td></tr>' +
        '<tr><th>퇴직급여 월 충당금 (' + (hasWeeklyRest ? '1/12 적립' : '주 15시간 미만 제외') + ')</th><td class="num">' + fmtWon(severanceReserve) + '</td></tr>' +
        '<tr class="total"><th>1인 월 실질 총 인건비</th><td class="num">' + fmtWon(totalMonthlyCost) + '</td></tr>' +
        '<tr class="total"><th>연간 총 예산 (' + headcount + '명 기준)</th><td class="num">' + fmtWon(annualAllCost) + '</td></tr>' +
      '</table>' +
      '<div class="dm-issue-desc">급여 비중 <strong class="num">' + Math.round(wageShare * 100) + '%</strong> · 4대보험+퇴직충당 <strong class="num">' + Math.round((1 - wageShare) * 100) + '%</strong></div>' +
      '<div class="dm-ratio-bar"><div class="dm-ratio-fill" style="transform:scaleX(' + wageShare.toFixed(3) + ')"></div></div>' +
      '<div class="dm-issue">' +
        '<div class="dm-issue-top"><span class="dm-issue-title">' + bench.label + ' 핵심 채용 기준(K/S/A — 지식·기술·태도)</span><span class="dm-badge neutral">' + sizeLabel + '</span></div>' +
        bench.ksa.map(function (item) { return '<p class="dm-issue-desc">• ' + item + '</p>'; }).join('') +
        '<p class="dm-issue-desc"><strong>고문 노무사 메모:</strong> ' + bench.contractNote + (sizeKey === 'over10' ? ' (상시 10인 이상은 취업규칙 신고 필수)' : '') + '</p>' +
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
    var sampleNote = (raw === SAMPLE_DRAFT)
      ? '<div class="dm-issue"><p class="dm-issue-desc">지금 보이는 결과는 <strong>샘플 공고</strong> 기준입니다. 내 공고문을 붙여 넣으면 내 결과로 바뀝니다.</p></div>'
      : '';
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
    var circ = 213.63;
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
    var medEl = document.getElementById('dm-medallion');
    var teleEl = document.getElementById('dm-telemetry');
    var teleTxt = document.getElementById('dm-tele-t');
    var hasText = !!text.trim();
    var isClean = hasText && hits.length === 0;
    var hasRisk = hits.length > 0;
    /* 상단 적법성 지수·최종 결재가 «샘플 공고»를 채점한 값임을 그 자리에 표시한다(2026-12-27). */
    var refText = (raw === SAMPLE_DRAFT) ? '샘플 공고 기준' : (hasText ? '내 공고 기준' : '');
    ['dm-gauge-ref', 'dm-stamp-ref'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      el.textContent = refText;
      el.hidden = !refText;
    });
    if (medEl) {
      medEl.classList.toggle('is-ok', isClean);
      medEl.classList.toggle('has-risk', hasRisk);
    }
    if (teleEl) {
      teleEl.classList.toggle('is-ok', isClean);
      teleEl.classList.toggle('has-risk', hasRisk);
    }
    if (teleTxt) {
      teleTxt.textContent = !hasText
        ? '법령 원장 · 상시 검수'
        : (hits.length === 0 ? '법령 원장 · 적법 통과' : '법령 원장 · 위험 ' + hits.length + '건');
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

    var hlEl = document.getElementById('dm-highlight-preview');
    if (hlEl) {
      if (!text.trim()) {
        hlEl.textContent = '공고문을 입력하면 위반 소지가 있는 문구에 빨간 밑줄이 표시됩니다.';
      } else {
        var hlHtml = esc(text);
        hits.forEach(function (h) {
          var token = esc(h.matched);
          if (!token) return;
          hlHtml = hlHtml.split(token).join('<mark class="dm-mark-bad" title="' + esc(h.sig.label) + '">' + token + '</mark>');
        });
        hlEl.innerHTML = hlHtml;
      }
    }

    if (!text.trim()) {
      out.innerHTML = '<div class="dm-issue"><p class="dm-issue-desc">공고문이나 근로조건 초안을 입력하면 위트(WITW) 정본 법령 규칙 12종으로 즉시 사전 검수합니다.</p></div>';
      return;
    }

    if (hits.length === 0) {
      out.innerHTML = sampleNote +
        '<div class="dm-issue ok">' +
          '<div class="dm-issue-top"><span class="dm-issue-title">법 위반 의심 문구가 모두 해소되었습니다</span><span class="dm-badge ok">100점 적법</span></div>' +
          '<p class="dm-issue-desc">12개 노동법·채용절차법 감지기 기준 위험 표현이 없습니다. 최종 게시 전 실제 지급 시급(2026년 10,320원 이상)을 한 번 더 확인하세요.</p>' +
        '</div>';
      return;
    }

    out.innerHTML = sampleNote + '<ul class="dm-list">' + hits.map(function (h, idx) {
      var fix = SAFE_FIXES[h.sig.id];
      var lvlClass = h.sig.level === '위험' ? 'bad' : 'warn';
      var delay = Math.min(idx * 40, 300);
      return (
        '<li class="dm-issue bad" style="animation-delay:' + delay + 'ms">' +
          '<div class="dm-issue-top">' +
            '<span class="dm-issue-title">' + h.sig.label + '</span>' +
            '<span class="dm-badge ' + lvlClass + '">' + h.sig.level + '</span>' +
          '</div>' +
          '<p class="dm-issue-desc">검출: <span class="dm-strike">「' + h.matched + '」</span> · ' + (h.sig.why || '') + '</p>' +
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
        ta.value = applySafeFix(ta.value, fix);
        runComplianceCheck();
      });
    });
  }

  /* 태그·금액·근거는 policy.json 의 dm 블록(원문 대조값)에서만 읽는다.
     2026-12-14 이전에는 이름·요건 문장에 «청년»·«훈련» 이 들어 있는지만 보고 갈래를
     정했기에, 요건 문장에 «청년» 이 있는 국민취업지원제도 Ⅰ·Ⅱ유형이 «청년 채용» 에
     묶이고 «훈련» 언급만 있는 중장년·청년도전이 «직무훈련» 에 딸려 들어왔다. 금액도
     갈래마다 같은 값(청년 720만·새일 380만·중장년 360만·훈련 300만)을 돌려주는
     추정치여서 원문에 적힌 제도별 금액과 어긋났다. */
  function renderSubsidies() {
    var activeTags = [];
    document.querySelectorAll('#dm-sub-chips .dm-chip[aria-pressed="true"]').forEach(function (c) {
      activeTags.push(c.getAttribute('data-tag'));
    });

    var out = document.getElementById('dm-subsidy-out');
    var sumEl = document.getElementById('dm-sub-summary');
    var kpiSub = document.getElementById('kpi-sub');
    var cnt = Number((document.getElementById('dm-sub-headcount') || {}).value || 1);
    if (!out) return;

    var matched = POLICIES.filter(function (s) {
      var tags = (s.dm && Array.isArray(s.dm.tags)) ? s.dm.tags : [];
      if (activeTags.length === 0) return true;
      return activeTags.some(function (t) { return tags.indexOf(t) >= 0; });
    });

    /* 사업주가 직접 받는 지원금을 먼저, 채용하는 사람이 받는 제도를 뒤에 둔다. */
    matched.sort(function (a, b) {
      var ao = a.dm.audience === '사업주' ? 0 : 1;
      var bo = b.dm.audience === '사업주' ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return (b.dm.maxWon || 0) - (a.dm.maxWon || 0);
    });

    if (kpiSub) kpiSub.textContent = '매칭 ' + matched.length + '개 제도';
    var stateEl = document.getElementById('dm-sub-state');
    if (stateEl) {
      var picked = [];
      document.querySelectorAll('#dm-sub-chips .dm-chip[aria-pressed="true"]').forEach(function (c) {
        picked.push((c.textContent || '').replace(/\s+/g, ' ').trim());
      });
      stateEl.textContent = picked.length
        ? '선택한 조건: ' + picked.join(' · ') + ' → ' + matched.length + '개 제도'
        : '선택한 조건: 전체 → ' + matched.length + '개 제도';
      stateEl.classList.toggle('has-filter', picked.length > 0);
    }

    var preCount = 0;
    var maxWonPer = 0;
    matched.forEach(function (s) {
      if (s.dm.pre) preCount += 1;
      if (s.dm.maxWon && s.dm.maxWon > maxWonPer) maxWonPer = s.dm.maxWon;
    });

    if (sumEl) {
      sumEl.innerHTML =
        '<p class="dm-issue-desc" style="margin-top:0">사업주가 직접 받는 지원금과, 채용하는 사람이 받는 제도를 함께 적었습니다. 금액은 1인 기준 최대치이며 실제 수급은 요건 심사와 예산 상황으로 정해집니다.</p>' +
        '<div class="dm-sub-banner">' +
          '<div><div class="dm-sub-kpi-k">매칭된 공식 제도</div><div class="dm-sub-kpi-v num">' + matched.length + '건</div></div>' +
          '<div><div class="dm-sub-kpi-k">채용 전 사전신청 필수</div><div class="dm-sub-kpi-v num" style="color:var(--warn)">' + preCount + '건 주의</div></div>' +
          '<div><div class="dm-sub-kpi-k">1인 최대 지원액</div><div class="dm-sub-kpi-v num">' + (maxWonPer ? '최대 ' + fmtWon(maxWonPer) : '제도별 상이') + '</div></div>' +
        '</div>';
    }

    if (!matched.length) {
      out.innerHTML = '<div class="dm-issue"><p class="dm-issue-desc">이 채용 조건에 해당하는 제도가 확인되지 않았습니다. 조건을 바꾸거나 고용24에서 직접 확인하세요.</p></div>';
      return;
    }

    out.innerHTML = '<ul class="dm-list">' + matched.map(function (s, idx) {
      var m = s.dm;
      var total = m.maxWon ? ' · ' + cnt + '명이면 최대 <span class="num">' + fmtWon(m.maxWon * cnt) + '</span>' : '';
      return (
        '<li class="dm-issue ' + (m.pre ? 'warn' : 'ok') + '" style="animation-delay:' + Math.min(idx * 35, 280) + 'ms">' +
          '<div class="dm-issue-top">' +
            '<span class="dm-issue-title">' + esc(s.name || s.short || s.id) + '</span>' +
            '<span class="dm-badge ' + (m.pre ? 'warn' : 'ok') + '">' + esc(m.apply) + '</span>' +
          '</div>' +
          '<p class="dm-issue-desc">' + glossify(s.who || '') + '</p>' +
          '<p class="dm-issue-desc"><strong>' + esc(m.audience) + ' 지원:</strong> <span class="num">' + glossify(m.amount) + '</span>' + total + ' · ' + esc(m.payer) + '</p>' +
          '<p class="dm-issue-desc"><strong>근거:</strong> ' + glossify(m.basis) + '</p>' +
          '<a class="dm-btn" href="' + esc(m.url) + '" target="_blank" rel="noopener noreferrer">공식 원문 열기</a>' +
        '</li>'
      );
    }).join('') + '</ul>';
  }

  function setSosNotice(msg) {
    var m = document.getElementById('dm-sos-msg');
    var input = document.getElementById('dm-sos-input');
    if (m) { m.textContent = msg || ''; m.hidden = !msg; }
    if (input) {
      if (msg) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
  }

  function askLaborSos(presetQuestion) {
    var input = document.getElementById('dm-sos-input');
    var btn = document.getElementById('dm-sos-ask');
    var out = document.getElementById('dm-sos-out');
    if (!input || !out) return;
    if (presetQuestion) input.value = presetQuestion;
    var q = (input.value || '').trim();
    if (q.length < 3) {
      setSosNotice('「상황을 한 줄만 적어 주세요.」 예: 수습 2개월 해고예고수당은?');
      input.focus();
      return;
    }
    setSosNotice('');

    var sizeSel = document.getElementById('dm-size');
    var sizeVal = sizeSel ? sizeSel.value : '5to9';
    var sizeLabel = sizeVal === 'under5' ? '상시 5인 미만' : (sizeVal === '5to9' ? '상시 5~9인' : '상시 10인 이상');

    if (btn) { btn.disabled = true; btn.textContent = '근거 확인 중…'; }
    out.innerHTML = '<div class="dm-sos-card"><span class="dm-badge neutral">위트 법령 자료 검색 중…</span></div>';

    ensureDmRag().then(function () {
      var ev = findDmEvidence(q);
      return fetch('/api/durumodu-sos', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ question: q, companySize: sizeLabel, evidence: ev })
      }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (data) {
        var ans = (data && data.ok && data.verdict) ? data : buildLocalSos(q, sizeLabel, ev);
        var srcBadge = (data && data.ok) ? 'AI + 위트 법령 근거' : '위트 법령 + 내장 점검 엔진';
        out.innerHTML =
          '<div class="dm-sos-card">' +
            '<div class="dm-issue-top">' +
              '<span class="dm-badge ok">' + srcBadge + '</span>' +
              '<span class="dm-badge neutral">' + esc(sizeLabel) + ' 기준</span>' +
            '</div>' +
            '<p class="dm-sos-verdict">' + esc(ans.verdict) + '</p>' +
            '<p class="dm-issue-desc" style="margin:0;color:var(--ink)">' + esc(ans.summary) + '</p>' +
            (ans.actions && ans.actions.length
              ? '<ul class="dm-sos-actions">' + ans.actions.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul>'
              : '') +
            '<div class="dm-sos-refs">' +
              (ans.lawRefs || []).map(function (l) { return '<span class="dm-badge neutral">' + esc(l) + '</span>'; }).join('') +
              ev.slice(0, 3).map(function (e) {
                var href = e.url ? ('/' + e.url.replace(/^\.?\//, '')) : '/';
                return '<a class="dm-mini-btn" style="text-decoration:none" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(e.title) + '</a>';
              }).join('') +
            '</div>' +
          '</div>';
        if (btn) { btn.disabled = false; btn.textContent = '노무 근거 확인'; }
      });
    });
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

    function refreshObStatus() {
      var st = document.getElementById('dm-ob-status');
      if (!st) return;
      var n = 0;
      out.querySelectorAll('input[data-ob]').forEach(function (cb) { if (cb.checked) n++; });
      st.textContent = '체크한 항목 ' + n + ' / ' + ONBOARDING_ITEMS.length + ' — 내 준비 기록(실제 신고 아님)';
    }
    out.querySelectorAll('input[data-ob]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        saved[cb.getAttribute('data-ob')] = cb.checked;
        try { sessionStorage.setItem('dm_ob', JSON.stringify(saved)); } catch (e) {}
        refreshObStatus();
      });
    });
    refreshObStatus();
  }

  function boot() {
    initControls();
    initTabs();
    renderStrategy();
    renderOnboarding();

    ['dm-role', 'dm-size', 'dm-hours', 'dm-headcount', 'dm-industry', 'dm-budget'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) { el.addEventListener('input', renderStrategy); el.addEventListener('change', renderStrategy); }
    });

    document.querySelectorAll('#dm-wage-presets [data-wage]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var b = document.getElementById('dm-budget');
        if (b) { b.value = btn.getAttribute('data-wage'); renderStrategy(); }
      });
    });

    var draft = document.getElementById('dm-draft');
    if (draft) {
      draft.value = SAMPLE_DRAFT;
      draft.addEventListener('input', runComplianceCheck);
    }
    var fixAllBtn = document.getElementById('dm-fix-all');
    if (fixAllBtn && draft) {
      fixAllBtn.addEventListener('click', function () {
        var next = draft.value || '';
        Object.keys(SAFE_FIXES).forEach(function (k) {
          next = applySafeFix(next, SAFE_FIXES[k]);
        });
        draft.value = next;
        runComplianceCheck();
      });
    }
    var sampleBtn = document.getElementById('dm-load-sample');
    if (sampleBtn && draft) sampleBtn.addEventListener('click', function () { draft.value = SAMPLE_DRAFT; runComplianceCheck(); });
    var clearBtn = document.getElementById('dm-clear-draft');
    if (clearBtn && draft) clearBtn.addEventListener('click', function () { draft.value = ''; runComplianceCheck(); });

    var urlInput = document.getElementById('dm-url-input');
    var urlBtn = document.getElementById('dm-url-fetch');
    var urlStatus = document.getElementById('dm-url-status');
    var urlKwBox = document.getElementById('dm-url-keywords');
    function fetchPostingUrl() {
      if (!urlInput || !draft) return;
      var u = (urlInput.value || '').trim();
      if (!/^https:\/\//i.test(u)) {
        if (urlStatus) urlStatus.textContent = '공개 https:// 로 시작하는 채용공고 주소를 입력해 주세요.';
        urlInput.focus();
        return;
      }
      if (urlBtn) { urlBtn.disabled = true; urlBtn.textContent = '공고 읽는 중…'; }
      if (urlStatus) urlStatus.textContent = '채용공고 페이지에서 핵심 근로조건·자격 문장을 추출해 노무 검수 중입니다…';
      if (urlKwBox) urlKwBox.innerHTML = '';

      var sessionToken = '';
      try { sessionToken = localStorage.getItem('jc-sync-session') || ''; } catch (e) {}

      fetch('/api/landofy-parse', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: u, text: '', session: sessionToken })
      }).then(function (r) { return r.json().catch(function () { return null; }); }).catch(function () { return null; }).then(function (data) {
        if (urlBtn) { urlBtn.disabled = false; urlBtn.textContent = 'URL 읽어 검수 ⚡'; }
        if (!data || !data.ok) {
          if (urlStatus) {
            var bmsg = (data && data.message) || '해당 채용 사이트의 보안·접근 규정(robots.txt·봇 차단 등)상 URL 자동 읽기가 막혀 있습니다. 주요 채용 포털(잡코리아·사람인·고용24 등)은 자동 수집이 제한되므로, 아래 칸에 공고 내용을 직접 입력·붙여넣기 해 주세요.';
            urlStatus.innerHTML =
              '<span style="color:var(--danger,#b42318);font-weight:750">⛔ ' + esc(bmsg) + '</span>';
          }
          return;
        }
        var lines = [];
        if (data.company || data.jobTitle) lines.push('모집 직무: ' + [data.company, data.jobTitle].filter(Boolean).join(' · '));
        if (data.summary) lines.push('핵심 요약: ' + data.summary);
        if (data.must && data.must.length) {
          lines.push('[필수 자격·근로조건]');
          data.must.forEach(function (x) { lines.push('- ' + x); });
        }
        if (data.nice && data.nice.length) {
          lines.push('[우대 사항]');
          data.nice.forEach(function (x) { lines.push('- ' + x); });
        }
        if (data.extractedText) {
          // 급여·수습·주휴·4대보험·성별·연령 등 법령 검수 핵심 문장도 함께 포함
          var riskLines = data.extractedText.split(/(?:\r?\n|[.?!])+/).map(function (s) { return s.trim(); }).filter(function (s) {
            return s.length >= 6 && s.length <= 120 && /급여|연봉|최저임금|수습|주휴|4대\s*보험|프리랜서|계약서|야근|포괄|우대|연령|성별|용모|세\s*이하/.test(s);
          }).slice(0, 6);
          if (riskLines.length) {
            lines.push('[원문 주요 조건 문장]');
            riskLines.forEach(function (rl) { lines.push('- ' + rl); });
          }
        }
        draft.value = lines.join('\n');
        if (urlKwBox && data.keywords && data.keywords.length) {
          urlKwBox.innerHTML = data.keywords.map(function (k) {
            return '<span class="dm-badge neutral">#' + esc(k) + '</span>';
          }).join('');
        }
        if (urlStatus) urlStatus.textContent = '공고 핵심 문장을 불러와 즉시 노무 검수 및 위험 문구 하이라이트를 마쳤습니다.';
        runComplianceCheck();
      });
    }
    if (urlBtn) urlBtn.addEventListener('click', fetchPostingUrl);
    if (urlInput) {
      urlInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); fetchPostingUrl(); }
      });
    }

    document.querySelectorAll('#dm-sub-chips .dm-chip').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var cur = chip.getAttribute('aria-pressed') === 'true';
        chip.setAttribute('aria-pressed', cur ? 'false' : 'true');
        renderSubsidies();
      });
    });
    var subCnt = document.getElementById('dm-sub-headcount');
    if (subCnt) subCnt.addEventListener('change', renderSubsidies);

    var sosBtn = document.getElementById('dm-sos-ask');
    var sosInput = document.getElementById('dm-sos-input');
    if (sosBtn) sosBtn.addEventListener('click', function () { askLaborSos(''); });
    if (sosInput) {
      sosInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); askLaborSos(''); }
      });
      sosInput.addEventListener('input', function () {
        if (sosInput.value.trim()) setSosNotice('');
      });
    }
    document.querySelectorAll('#dm-sos-presets [data-sos]').forEach(function (pbtn) {
      pbtn.addEventListener('click', function () {
        askLaborSos(pbtn.getAttribute('data-sos') || '');
      });
    });

    var brandEl = document.querySelector('.dm-brand');
    if (brandEl && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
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

    Promise.all([
      fetch('/posting/data/signals.json').then(function (r) { return r.json(); }).catch(function () { return { types: [] }; }),
      fetch('/policy-match/data/policy.json').then(function (r) { return r.json(); }).catch(function () { return { systems: [] }; })
    ]).then(function (res) {
      SIGNALS = (res[0] && res[0].types) ? res[0].types : [];
      /* 두루모두는 사업주 화면이라, 원문 대조값(dm)이 붙은 제도만 보여 준다.
         실업급여처럼 채용과 무관한 퇴직자 급여는 이 목록에서 빼되, 원자료(policy.json)에는
         구직자용 정책매칭 화면이 그대로 쓰도록 남겨 둔다. */
      var rawSys = res[1] && res[1].systems ? res[1].systems : [];
      var rawSup = res[1] && res[1].support ? res[1].support : [];
      POLICIES = [].concat(rawSys, rawSup).filter(function (s) { return s && s.dm; });
      runComplianceCheck();
      renderSubsidies();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
