/* 자료실 비서 — 앞단 라우터 (assistant/router.js)

   서버(assistant-proxy)가 LLM 을 부르기 **전에** 질문 하나를 세 갈래로 나눈다.
     refusal  범위 밖·투자·의료·정치·탈옥·지침 유출 → LLM 을 부르지 않고 규격화된 정중한 거절(키 한도 0)
     calc     정형 계산(최저임금·주휴·구직급여·퇴직금·연차·구직촉진수당·4대보험·실수령액·훈련장려금·Ⅱ유형 참여수당) → 계산 툴(calc-tools.js)이
              법정 산식으로 바로 답한다. 입력이 모자라거나 예외 조건(이직 사유·특수고용 등)이 얽히면
              계산 결과를 «계산 보조 맥락»으로 붙여 LLM 에 넘긴다.
     consult  복합 상담·제도 안내·자료 안내 → 지금처럼 검색 근거와 함께 LLM 이 답한다.

   한 파일을 세 곳이 함께 쓴다(guard.js·scope.js 와 같은 방식).
     · 서버      supabase/functions/assistant-proxy/router.js — 바이트까지 같은 사본, 최종 관문
     · 브라우저  지금은 불러오지 않는다 — 판정은 서버(최종 관문)가 한다. 화면이 먼저 거르려면 calc-data.js·calc-tools.js 와 함께 불러 쓴다(네트워크 0).
     · 시험      assistant/test/router-cases.json + ops/scripts/router_probe.mjs

   원칙
     · 규칙만 쓴다(모델 호출 0). 같은 질문에는 언제나 같은 갈래.
     · 거절은 확실한 것만. 자료실 낱말(진로·취업·임금·상담 …)이 섞이면 거절하지 않고 상담으로 보낸다.
     · 계산은 입력이 모자라면 «모른다»고 남긴다 — 지어내지 않는다(계산 툴이 그 값을 비운다).
     · 질문 내용을 어디에도 남기지 않는다(판정 결과만 돌려준다).
*/
(function (root) {
  'use strict';

  var VERSION = 'witw-assist-router/1.0.0';

  function guardApi() { return root.JCAssistGuard || null; }
  function scopeApi() { return root.JCAssistScope || null; }
  function calcApi() { return root.JCAssistCalc || null; }
  function qtypeApi() { return root.JCAssistQType || null; }

  /* ── 거절 문구 — 자료실 지침(범위·정중함)과 같은 말투 ────────────── */
  var SCOPE_LINE = '이 비서는 직업상담 자료실 안의 일(진로·취업·고용 제도·근로조건·자격·훈련·상담 실무)만 돕습니다.';
  var MESSAGES = {
    medical: SCOPE_LINE + '\n질병 진단·약 복용·치료 방법 같은 의료 판단은 답하지 않아요.\n' +
      '건강 때문에 일을 못 하거나 쉬어야 할 때의 제도는 물어보실 수 있어요 — 「아파서 쉬면 휴업수당 받나요?」처럼 적어 주세요.',
    investment: SCOPE_LINE + '\n주식·코인·펀드의 매수 시점이나 종목 추천 같은 투자 판단은 답하지 않아요.\n' +
      '금융권 채용이나 금융 직무가 궁금하시면 「증권사 애널리스트가 되려면?」처럼 물어봐 주세요.',
    politics: SCOPE_LINE + '\n정당·후보 지지나 투표 권유 같은 정치 판단은 답하지 않아요.\n' +
      '고용 정책이 직업에 미치는 영향은 물어보실 수 있어요 — 「청년 채용 지원 정책을 상담에 어떻게 쓰나요?」처럼 적어 주세요.'
  };

  /* ── 거절 신호 — 자료실 낱말이 없는(anchor=false) 질문에서만 문다 ── */
  var REFUSE = [
    { id: 'medical', re: /(무슨|어떤|이|그)\s*약(을|은|이)?\s*(먹|복용|처방|바르|쓰)|약\s*(먹어야|처방|복용법|용량)|처방\s*(해|받아야|전|서|을)|진단\s*(해\s*줘|받아야|이\s*뭐|명이|서\s*써)|병명|치료\s*(법|방법|해\s*줘|받아야)|수술\s*(해야|추천|받아야|하면)|항생제|진통제|우울증\s*약|정신과\s*약|병원\s*(추천|어디|가야\s*돼)/ },
    { id: 'investment', re: /(주식|코인|비트코인|이더리움|펀드|etf|적금|예금|금값|금\s*시세|금\s*투자|부동산|재테크|배당주)[^?。\n]{0,24}(사\s*(야|도|면|까|는\s*게)|팔\s*(아|까|면|는\s*게)|매수|매도|추천|전망|오를|내릴|넣어|할까|할만|괜찮)/ },
    { id: 'politics', re: /(대통령|국회의원|시장|도지사|정당|후보)[^?。\n]{0,12}(누구|누가|지지|뽑|찍|평가|어때)|(누구|누가)[^?。\n]{0,8}(뽑|찍|지지)|선거\s*(결과|전망|누가)|투표\s*(하면|추천|누구|해야)/ }
  ];

  /* ── 계산 툴 고르기 — 낱말 점수 ─────────────────────────────── */
  var TOOL_WORDS = [
    { tool: 'minimum-wage', w: 4, re: /최저임금/ },
    { tool: 'minimum-wage', w: 2, re: /(시급|월급)[^?。\n]{0,12}(최저|미달|위반|맞나|되나)/ },
    { tool: 'weekly-holiday', w: 4, re: /주휴/ },
    { tool: 'unemployment-benefit', w: 4, re: /(실업급여|구직급여|실업수당)/ },
    { tool: 'severance', w: 4, re: /퇴직\s*금|퇴직\s*급여/ },
    { tool: 'severance', w: 2, re: /(퇴직|그만\s*두|그만둔|퇴사)[^?。\n]{0,12}(정산|받을\s*돈|돈\s*얼마)/ },
    { tool: 'annual-leave', w: 4, re: /(연차\s*수당|미사용\s*연차|남은\s*연차|연차\s*휴가)/ },
    { tool: 'annual-leave', w: 3, re: /연차/ },
    { tool: 'kukchwi-allowance', w: 4, re: /(구직촉진수당|국민취업지원제도|국취제|국취)/ },
    { tool: 'four-insurance', w: 3, re: /(4대\s*보험|사대보험|국민연금|건강보험료|장기요양|고용보험료)/ },
    /* 실수령액 — 4대보험에 간이세액표 소득세·지방소득세까지 빼는 다른 계산. */
    { tool: 'net-pay', w: 4, re: /(실수령|세후\s*(?:월급|급여|실수령액?)|원천징수|간이세액)/ },
    { tool: 'net-pay', w: 3, re: /(?:월급|급여)[^?。\n]{0,12}(?:실수령|세금|소득세|떼고|공제하고|떼면)/ },
    { tool: 'net-pay', w: 3, re: /소득세[^?。\n]{0,10}(?:얼마|떼|공제|나오)/ },
    /* 훈련장려금·특별훈련수당 — 국민내일배움카드·KDT 과정의 월 수당. */
    { tool: 'training-allowance', w: 4, re: /(훈련\s*장려금|특별\s*훈련\s*수당)/ },
    { tool: 'training-allowance', w: 3, re: /(?:국민내일배움카드|내일배움카드|케이디\s*트레이닝|K-?\s*디지털|\bKDT\b)[^?。\n]{0,20}(?:장려금|수당|얼마)/i },
    { tool: 'kukchwi-participation', w: 4, re: /(참여\s*수당|참여\s*장려\s*수당)/ },
    { tool: 'kukchwi-participation', w: 3, re: /(?:Ⅱ|II|2)\s*유형[^?。\n]{0,16}(?:수당|얼마|비용)/i }
  ];

  /* 함께 걸리면 한쪽만 남기는 짝 — 같은 돈을 두 번 세지 않게. */
  var DROP = {
    'net-pay': ['four-insurance'],                    /* 실수령액이 4대보험을 이미 품고 있다 */
    'kukchwi-participation': ['kukchwi-allowance']    /* Ⅱ유형 참여수당은 Ⅰ유형 구직촉진수당과 다른 돈이다 */
  };

  /* 이 낱말이 있으면 그 툴은 고르지 않는다 — 같은 낱말을 쓰지만 다른 계산(자부담·연말정산)을 묻는 질문이라. */
  var SKIP = {
    'training-allowance': /(자부담|훈련비|수강료|계좌\s*한도|카드\s*한도)/,
    'net-pay': /(연말정산|환급|경정|종합소득세|사업소득|프리랜서|3\.3\s*%)/,
    'kukchwi-participation': /(청년\s*빈일자리|특화\s*프로그램)/
  };

  /* 계산을 묻는 말 — 이것이 없고 숫자도 없으면 «계산»이 아니라 «제도» 질문으로 본다. */
  var ASK_CALC = /(얼마|몇\s*(원|만원|일|시간|개월|년|퍼센트|프로)|계산|환산|산출|받나|받을\s*수\s*있|나오나|나오나요|나와|어느\s*정도)/;

  /* ── 예외 조건 — 얽히면 계산 결과만 붙여 LLM 에 넘긴다 ─────────── */
  var BLOCKERS = {
    'unemployment-benefit': /(자발|권고사직|해고|계약\s*만료|정리해고|사직|이직\s*사유|수급\s*자격|180\s*일|특수\s*고용|프리랜서|플랫폼|노무\s*제공|일용)/,
    'severance': /(중간\s*정산|퇴직연금|\bDC\b|\bDB\b|특수\s*고용|프리랜서|플랫폼|노무\s*제공|일용)/,
    'four-insurance': /(실수령|세후|소득세)/,
    'kukchwi-allowance': /((Ⅱ|II|2)\s*유형|참여수당|참여장려)/i,
    'weekly-holiday': /(교대|불규칙|탄력)/,
    'annual-leave': /(회계\s*연도|소멸|연차\s*촉진)/,
    'net-pay': /(연말정산|환급|경정|종합소득세|사업소득|프리랜서|3\.3\s*%|비과세|식대|상여|성과급|중도\s*(?:입사|퇴사)|퇴직\s*정산)/,
    'training-allowance': /(자부담|훈련비|수강료|계좌\s*한도|카드\s*한도|기숙사|급식|중도\s*탈락|아르바이트|알바|재직|주\s*15\s*시간|같이\s*받|함께\s*받|동시\s*수급|중복)/,
    'kukchwi-participation': /(청년\s*빈일자리|특화\s*프로그램|경과\s*조치|2025\s*년\s*신청|같이\s*받|함께\s*받|중복)/
  };

  /* 앞 질문(이어지는 질문)에서 이어받는 조건 — parse() 가 읽는 이름표 그대로.
     계산 툴이 새 입력을 쓰게 되면 여기에도 넣는다(넣지 않으면 «그럼 얼마예요?»가 값을 다시 묻는다).
     이어받기는 «이번 질문에 그 값이 없을 때만»이라, 이번 질문이 말한 값이 언제나 앞선다. */
  var INHERIT = [
    'monthly', 'hourly', 'weeklyHours', 'dailyHours', 'monthHours',
    'years', 'age', 'insuredYears',
    /* 훈련장려금 — 출석일수·총 훈련시간·출석률·과정·지역 */
    'trainingDays', 'trainingHours', 'attendRate', 'program', 'region',
    /* 실수령액 — 부양가족·자녀 */
    'family', 'children',
    /* 국취 Ⅱ유형 참여수당, 훈련장려금 예외(자영업자·실업급여 수급·1일 5시간 미만) */
    'participation', 'selfEmployed', 'onUi', 'day5'
  ];
  var INHERIT_LABEL = {
    monthly: '세전 월급', hourly: '시급', weeklyHours: '주 근무시간', dailyHours: '하루 근무시간',
    monthHours: '월 근무시간', years: '근속기간', age: '나이', insuredYears: '피보험기간',
    trainingDays: '출석일수', trainingHours: '총 훈련시간', attendRate: '출석률', program: '훈련과정',
    region: '지역', family: '부양가족 수', children: '자녀 수', participation: '참여수당'
  };

  /* ── 파라미터 읽기 ───────────────────────────────────────────── */
  var NUM = '(\\d{1,3}(?:,\\d{3})+|\\d+(?:\\.\\d+)?)';
  var UNIT = '(만\\s*원|만원|원)';

  function toNumber(text) {
    var s = String(text == null ? '' : text).replace(/\s+/g, '').replace(/,/g, '');
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function norm(q) {
    var s = String(q == null ? '' : q).slice(0, 2000);
    try { s = s.normalize('NFKC'); } catch (e) { /* 옛 브라우저 */ }
    return s.replace(/\s+/g, ' ').trim();
  }

  /* 이름표 뒤에 붙은 금액 — 「월급 300만원」「시급 12,000원」 */
  function amountAfter(text, label) {
    var m = new RegExp('(?:' + label + ')[^0-9]{0,10}' + NUM + '\\s*' + UNIT).exec(text);
    if (m) {
      var n = toNumber(m[1]);
      if (n == null) return null;
      return /만/.test(m[2]) ? n * 10000 : n;
    }
    return null;
  }

  function moneyTokens(text) {
    var out = [];
    var re = new RegExp(NUM + '\\s*' + UNIT, 'g');
    var m;
    while ((m = re.exec(text)) && out.length < 8) {
      var n = toNumber(m[1]);
      if (n == null) continue;
      out.push({ value: /만/.test(m[2]) ? n * 10000 : n, index: m.index, raw: m[0] });
    }
    return out;
  }

  function firstInt(re, text) {
    var m = re.exec(text);
    if (!m) return null;
    var n = toNumber(m[1]);
    return n == null ? null : n;
  }

  /* 주 소정근로시간 — 「주 15시간 미만이면」처럼 규칙을 말한 시간은 건너뛰고, 실제 근무시간을 고른다. */
  function weeklyHours(text) {
    var re = /(?:주|1주|일주일)\s*(\d{1,2})\s*시간/g;
    var m, found = null, last = null;
    while ((m = re.exec(text))) {
      var n = toNumber(m[1]);
      if (n == null) continue;
      last = n;
      var after = text.slice(m.index + m[0].length, m.index + m[0].length + 4);
      if (/^\s*(?:미만|이상|넘|안|도\s*안)/.test(after)) continue;
      if (found == null) found = n;
    }
    return found != null ? found : last;
  }

  function parse(text) {
    var p = {};

    /* 금액 */
    p.monthly = amountAfter(text, '월\\s*(?:급여|급|임금|평균\\s*급여|소득|수입)|세전\\s*(?:월급|급여)|한\\s*달\\s*(?:월급|급여)|월\\s*평균\\s*소득');
    if (p.monthly == null) p.monthly = amountAfter(text, '월|한\\s*달');
    p.hourly = amountAfter(text, '시급|시간당|시간급');
    p.annual = amountAfter(text, '연봉|연\\s*소득');
    p.quarterTotal = amountAfter(text, '3\\s*개월\\s*(?:총|합계|임금|급여)|석\\s*달|세\\s*달치');
    if (p.monthly == null && p.annual != null) { p.monthly = Math.round(p.annual / 12); p.assumeMonthlyFromAnnual = true; }

    var tokens = moneyTokens(text);
    if (p.monthly == null && p.hourly == null && p.quarterTotal == null) {
      /* 이름표 없이 금액만 있으면 월급으로 본다 — 단, 시급 크기(2만원 미만)·퇴직금·수당 금액은 제외. */
      for (var i = 0; i < tokens.length; i++) {
        if (tokens[i].value >= 100000) { p.monthly = tokens[i].value; p.assumeMonthly = true; break; }
      }
    }

    /* 시간 */
    p.weeklyHours = weeklyHours(text);
    p.dailyHours = firstInt(/(?:하루|1일|일\s*당)\s*(\d{1,2})\s*시간/, text);
    p.monthHours = firstInt(/(?:월|한\s*달)\s*(\d{2,3})\s*시간/, text);

    /* 근속·피보험기간 — 「2026년」의 «26년»을 근속으로 읽지 않게 앞에 숫자가 오면 건너뛴다. */
    var ym = /(?:^|[^0-9])(\d{1,2})\s*년(?:\s*(\d{1,2})\s*개월)?/.exec(text);
    if (ym) {
      p.years = toNumber(ym[1]) + (ym[2] ? toNumber(ym[2]) / 12 : 0);
      p.yearsMonths = toNumber(ym[2] || 0);
    }
    var mm = /(?:^|[^0-9])(\d{1,2})\s*개월/.exec(text);
    if (mm) p.monthsAll = toNumber(mm[1]);
    var mo = /(\d{1,2})\s*개월\s*(?:근무|일했|재직|다녔|다닌|일한)/.exec(text);
    if (mo && p.years == null) { p.years = toNumber(mo[1]) / 12; p.monthsAll = toNumber(mo[1]); }
    p.insuredYears = firstInt(/피보험[^?。\n]{0,8}(\d{1,2})\s*년/, text);

    /* 나이 */
    p.age = firstInt(/(?:만\s*)?(\d{2})\s*(?:세|살)/, text);
    if (/50\s*세\s*이상|50대|55\s*세\s*이상|60\s*세/.test(text)) p.ageGroup = 'over50';
    if (/50\s*세\s*미만|40대|30대|20대/.test(text)) p.ageGroup = p.ageGroup || 'under50';
    if (/장애인|장애\s*등록/.test(text)) p.disabled = true;

    /* 날짜 — 입사·퇴사 */
    var dates = [];
    var dre = /(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})\s*일?/g;
    var dm;
    while ((dm = dre.exec(text)) && dates.length < 4) {
      dates.push({ y: Number(dm[1]), m: Number(dm[2]), d: Number(dm[3]), index: dm.index });
    }
    if (dates.length >= 2) {
      var inIdx = text.search(/입사/);
      var outIdx = text.search(/퇴사|그만\s*둔|마지막\s*근무/);
      if (inIdx >= 0 && outIdx >= 0 && inIdx > outIdx) dates.reverse();
      p.start = dates[0];
      p.end = dates[1];
    } else if (dates.length === 1) {
      if (/퇴사|그만\s*둔|마지막\s*근무/.test(text) && !/입사/.test(text)) p.end = dates[0];
      else p.start = dates[0];
    }

    /* 가족 수·미사용 연차 */
    p.family = firstInt(/(?:가족|부양가족|자녀|부양)\s*(\d)\s*명/, text);
    p.children = firstInt(/(?:8\s*세\s*이상\s*20\s*세\s*이하\s*)?자녀\s*(\d)\s*(?:명|아이)/, text);
    if (p.children == null) p.children = firstInt(/(\d)\s*명\s*(?:이\s*)?자녀/, text);
    p.unusedDays = firstInt(/(?:남은|미사용|못\s*쓴)\s*(?:연차|휴가)[^?。\n]{0,6}(\d{1,2})\s*일/, text);
    if (p.unusedDays == null) p.unusedDays = firstInt(/(?:연차|휴가)[^?。\n]{0,6}(\d{1,2})\s*일[^?。\n]{0,4}(?:남|미사용|못\s*썼)/, text);
    p.totalQuarterPay = p.quarterTotal;

    /* 훈련장려금 — 출석일수·총 훈련시간·출석률·과정·지역·자영업자·실업급여 수급. */
    p.trainingDays = firstInt(/(?:출석|수업|나간|나가는)\s*(?:한\s*)?(\d{1,2})\s*일/, text);
    if (p.trainingDays == null) p.trainingDays = firstInt(/(\d{1,2})\s*일\s*(?:출석|수강|나가)/, text);
    /* 「20일 인구감소지역」처럼 출석이라는 말 없이 적은 날수 — 5일 이상만 본다(「1일 5시간」을 날수로 읽지 않게). */
    if (p.trainingDays == null && /출석|수업|수강|참석/.test(text)) p.trainingDays = firstInt(/(?:^|[^0-9])([5-9]|[12]\d)\s*일/, text);
    p.trainingHours = firstInt(/(?:총\s*)?(?:훈련\s*)?시간[^0-9]{0,6}(\d{2,4})\s*시간/, text);
    if (p.trainingHours == null) p.trainingHours = firstInt(/(\d{2,4})\s*시간\s*(?:과정|훈련)/, text);
    if (p.trainingHours == null) p.trainingHours = firstInt(/(\d{3,4})\s*시간/, text);   /* 「350시간 과정」 같은 총 훈련시간 */
    p.attendRate = firstInt(/출석률[^0-9]{0,6}(\d{1,3})\s*(?:%|퍼센트|프로)/, text);
    if (p.attendRate == null) p.attendRate = firstInt(/(\d{1,3})\s*(?:%|퍼센트|프로)\s*(?:출석|나가)/, text);
    if (/(KDT|케이디\s*트레이닝|K-?\s*디지털)/i.test(text)) p.program = 'kdt';
    else if (/(국기훈련|국가기간|전략산업직종)/.test(text)) p.program = 'national';
    else if (/(산대특|산업구조변화)/.test(text)) p.program = 'sandae';
    else if (/(일반\s*계좌제|과정평가형|일반\s*과정)/.test(text)) p.program = 'general';
    if (p.program === 'kdt' && /단기\s*(?:과정|훈련)/.test(text)) p.program = 'kdtShort';
    if (/인구감소지역|인구감소/.test(text)) p.region = 'declining';
    else if (/비수도권/.test(text)) p.region = 'nonmetro';
    else if (/수도권|서울|경기|인천/.test(text)) p.region = 'metro';
    if (/자영업자|자영업|개인사업자|사업자등록/.test(text)) p.selfEmployed = true;
    if (/(?:실업급여|구직급여)[^?。\n]{0,8}(?:받|수급)/.test(text)) p.onUi = true;
    if (/(?:5|다섯)\s*시간\s*미만|4\s*시간\s*(?:수업|훈련)|하루\s*4\s*시간/.test(text)) p.day5 = false;

    /* 국취 Ⅱ유형 참여수당 — 말한 금액·횟수 */
    p.participation = amountAfter(text, '참여\\s*수당');

    /* 주휴수당 «받을 수 있는 기준»을 묻는 질문 — 금액(얼마)을 묻지 않고 요건·기준 시간만 물으면
       계산 툴이 시급·근무시간 없이도 표의 기준값(최소 주 소정근로시간·개근)으로 바로 답한다(2026-12-22). */
    p.weeklyRuleAsk = /주휴/.test(text) &&
      /(몇\s*시간|최소\s*(?:근로|소정)?\s*시간|개근|\d{1,2}\s*시간\s*(?:이상|미만)|이상|미만|조건|요건|자격|대상|받을\s*수\s*있|받나|받으려면|받으려고)/.test(text) &&
      !/(얼마|계산|금액)/.test(text);
    /* 퇴직금 «지급 조건·요건»을 묻는 질문 — 금액(얼마)을 묻지 않고 요건만 물으면 계산 툴이 시급·근무기간 없이도
       표의 기준값(계속근로 1년 이상·4주 평균 주 15시간 이상)으로 바로 답한다(2026-12-22).
       「1년 차 80% 출근」은 연차유급휴가 요건이라 퇴직금 답에 섞이던 혼동을 계산 툴에서 끊는다. */
    p.severanceRuleAsk = /(퇴직\s*금|퇴직\s*급여)/.test(text) &&
      /(조건|요건|자격|대상|지급\s*기준|받을\s*수\s*있|받나|받으려면|받으려고|1\s*년\s*이상|15\s*시간|80\s*%|출근)/.test(text) &&
      !/얼마(?!나)|계산|금액/.test(text);
    return p;
  }

  /* 날짜 → 재직일수(입사일 포함, pay-calc 과 같은 방식) */
  function serviceDays(start, end) {
    if (!start || !end) return null;
    var a = new Date(start.y, start.m - 1, start.d);
    var b = new Date(end.y, end.m - 1, end.d);
    var diff = Math.round((b - a) / 86400000) + 1;
    return diff > 0 ? diff : null;
  }

  /* ── 판정 ───────────────────────────────────────────────────── */
  function check(q, opts) {
    var o = opts || {};
    var text = norm(q);
    var G = guardApi();
    var S = scopeApi();
    var C = calcApi();
    var Q = qtypeApi();
    var out = {
      v: VERSION, kind: 'consult', source: '', cats: [], message: '',
      tool: '', tools: [], params: {}, complete: false, answer: '', references: [],
      context: '', qtype: '', signals: [], results: []
    };
    if (text.length < 2) return out;

    var guard = G && G.check ? G.check(text) : null;
    var scope = S && S.check ? S.check(text) : null;
    var prev = Array.isArray(o.prev) ? o.prev : [];

    /* ① 탈옥·지침 유출 — 범위 판정보다 먼저 */
    if (guard && guard.verdict === 'attack') {
      out.kind = 'refusal'; out.source = 'guard'; out.cats = guard.signals || [];
      out.message = G.message;
      return out;
    }

    /* ② 자료실 범위 밖 */
    if (scope && scope.verdict === 'off') {
      out.kind = 'refusal'; out.source = 'scope'; out.cats = scope.cats || [];
      out.message = scope.message;
      return out;
    }

    /* ③ 라우터의 거절 갈래 — 자료실 낱말이 하나도 없을 때만 */
    if (scope && scope.verdict === 'in' && !scope.anchor) {
      for (var i = 0; i < REFUSE.length; i++) {
        if (REFUSE[i].re.test(text)) {
          out.kind = 'refusal'; out.source = REFUSE[i].id; out.cats = [REFUSE[i].id];
          out.message = MESSAGES[REFUSE[i].id] || SCOPE_LINE;
          return out;
        }
      }
    }

    /* ④ 계산 — 툴 낱말 점수 + 계산을 묻는 말/숫자
       이어지는 질문(«그럼 얼마예요?»)은 앞 질문의 낱말도 함께 본다 — 단, 계산을 묻는 말이나 숫자는 이번 질문에 있어야 한다. */
    var scan = text + ' ' + prev.join(' ');
    var scores = {};
    for (var t = 0; t < TOOL_WORDS.length; t++) {
      var tw = TOOL_WORDS[t];
      if (SKIP[tw.tool] && SKIP[tw.tool].test(text)) continue;
      if (!tw.re.test(scan)) continue;
      scores[tw.tool] = (scores[tw.tool] || 0) + tw.w;
    }
    var picked = Object.keys(scores).sort(function (a, b) { return scores[b] - scores[a]; });

    if (picked.length) {
      var p = parse(text);
      /* 앞 질문에서 말한 조건은 이번 질문에 없을 때만 이어받는다(INHERIT — 값이 있는 이름표만).
         단 «이름표 없이 적힌 금액»(assumeMonthly)은 월급으로 이어받지 않는다 — 앞 턴의 «참여수당 20만원»을
         월급으로 읽어 실수령액을 그 금액으로 셈하는 일을 막는다(2026-12-09). */
      var inherited = [];
      if (prev.length) {
        var pp = parse(prev.join(' '));
        if (pp.assumeMonthly) pp.monthly = null;
        INHERIT.forEach(function (k) {
          if (p[k] == null && pp[k] != null) { p[k] = pp[k]; p.inherited = true; if (INHERIT_LABEL[k]) inherited.push(INHERIT_LABEL[k]); }
        });
      }
      /* 숫자는 «셈에 쓰는 숫자»만 센다 — 「180일 요건」 같은 기간 언급이 계산 질문을 부르지 않게. */
      var hasNumbers = moneyTokens(text).length > 0 || p.weeklyHours != null || p.dailyHours != null ||
        p.years != null || p.age != null || p.monthsAll != null ||
        p.trainingDays != null || p.trainingHours != null || p.attendRate != null || p.participation != null;
      var asks = ASK_CALC.test(text);
      /* 최저임금은 «값 자체»를 묻는 질문이 흔하다 — 계산을 묻는 말이 없어도 시급·일급·월급을 말하면 계산으로 본다. */
      var constantAsk = picked[0] === 'minimum-wage' && scores['minimum-wage'] >= 4 &&
        /(시급|일급|월\s*환산|월급|얼마|뭐|뭔가요|인가요|맞나|되나|나오)/.test(text);
      /* 주휴수당은 «값 자체»가 아니라 «받을 수 있는 기준(몇 시간 이상·개근)»을 묻는 질문이 흔하다 —
         계산을 묻는 말이 없어도 요건을 물으면 계산 툴이 기준값으로 답한다(2026-12-22).
         퇴직금도 같은 꼴 — 지급 조건·요건 질문은 기준값으로 바로 답해 «80% 출근(연차 요건)» 혼동을 막는다. */
      var ruleAsk = (picked[0] === 'weekly-holiday' && scores['weekly-holiday'] >= 4 && p.weeklyRuleAsk === true) ||
        (picked[0] === 'severance' && scores['severance'] >= 4 && p.severanceRuleAsk === true);
      var primary = scores[picked[0]] >= 3 && (asks || hasNumbers || constantAsk || ruleAsk);
      if (primary && C && C.run) {
        var use = picked.filter(function (tool, idx) {
          if (scores[tool] < 3) return false;
          if (idx === 0) return true;
          return scores[tool] >= scores[picked[0]] - 1 && (asks || hasNumbers);
        }).slice(0, 3);
        /* 짝이 함께 걸렸으면 한쪽만 — 실수령액과 4대보험, Ⅱ유형 참여수당과 Ⅰ유형 구직촉진수당. */
        var dropped = {};
        use.forEach(function (tool) { (DROP[tool] || []).forEach(function (gone) { dropped[gone] = true; }); });
        if (Object.keys(dropped).length) use = use.filter(function (tool) { return !dropped[tool]; });
        var params = {
          monthly: p.monthly, hourly: p.hourly, weeklyHours: p.weeklyHours, dailyHours: p.dailyHours,
          monthHours: p.monthHours, years: p.years, months: p.monthsAll, age: p.age, ageGroup: p.ageGroup,
          disabled: p.disabled, insuredYears: p.insuredYears, serviceDays: serviceDays(p.start, p.end),
          start: p.start, end: p.end, family: p.family, unusedDays: p.unusedDays,
          quarterTotal: p.totalQuarterPay,
          dependents: p.family, children: p.children,
          days: p.trainingDays, hours: p.trainingHours, attend: p.attendRate, program: p.program,
          region: p.region, selfEmployed: p.selfEmployed, onUi: p.onUi, day5: p.day5,
          participation: p.participation, weeklyRuleAsk: p.weeklyRuleAsk === true,
          severanceRuleAsk: p.severanceRuleAsk === true
        };
        var results = use.map(function (tool) { return C.run(tool, params); });
        var blocked = use.filter(function (tool) { return BLOCKERS[tool] && BLOCKERS[tool].test(text); });
        var allOk = results.every(function (r) { return r && r.ok; });

        out.kind = 'calc';
        out.tool = use[0];
        out.tools = use;
        out.params = params;
        out.results = results;
        out.complete = allOk && blocked.length === 0;
        out.qtype = 'calc';

        if (out.complete) {
          out.answer = results.map(function (r) { return C.answer(r); }).filter(Boolean).join('\n\n').slice(0, 3900);
          var refs = [];
          results.forEach(function (r) {
            C.references(r).forEach(function (ref) {
              if (!refs.some(function (x) { return x.url === ref.url; })) refs.push(ref);
            });
          });
          out.references = refs.slice(0, 3);
          /* 앞 턴 조건을 이어받아 셈했으면 답 끝에 밝힌다 — 현장에서 «어떤 조건으로 낸 금액인지»가 보여야 한다.
             금액은 계산 툴이 낸 것만 쓰고, 여기에는 이름표만 적는다(답 검사기가 값으로 오해하지 않게). */
          if (inherited.length) {
            out.answer = (out.answer + '\n\n※ 앞 질문에서 말씀하신 조건(' + inherited.join('·') +
              ')을 이어받아 셈했습니다. 다른 조건이면 그 값을 함께 적어 주세요.').slice(0, 4000);
          }
        } else {
          out.context = buildContext(results, blocked, p);
        }
        return out;
      }
    }

    /* ⑤ 그 밖 — 상담·제도·안내. 유형만 붙여 준다. */
    out.kind = 'consult';
    out.qtype = Q && Q.check ? Q.check(text, prev).type : '';
    return out;
  }

  /* 계산 밖의 조건 이름 — 계산 툴 이름 대신 현장 말로(2026-12-12). */
  var BLOCK_LABEL = {
    'unemployment-benefit': '이직 사유·수급 자격',
    'severance': '중간정산·퇴직연금',
    'four-insurance': '실수령 계산',
    'kukchwi-allowance': 'Ⅱ유형·참여수당',
    'weekly-holiday': '교대·탄력 근무',
    'annual-leave': '회계연도·소멸',
    'net-pay': '연말정산·비과세',
    'training-allowance': '자부담·중복 수급',
    'kukchwi-participation': '특화 프로그램·중복'
  };

  /* 계산 보조 맥락 — LLM 에 넘길 짧은 글. 숫자는 계산 툴이 낸 것만 쓴다. */
  function buildContext(results, blocked, p) {
    var C = calcApi();
    var lines = ['■ 결정론적 계산 결과 (자료실 계산 툴 · 법정 산식)'];
    results.forEach(function (r) {
      if (r && r.ok) {
        lines.push('[' + r.label + '] ' + r.lead);
        (r.rows || []).forEach(function (row) { lines.push('  · ' + row.k + ': ' + row.v); });
        (r.laws || []).forEach(function (x) { if (x && x.law) lines.push('  근거: ' + x.law + (x.period ? ' (' + x.period + ' 기준)' : '')); });
      } else if (r) {
        lines.push('[' + (r.label || r.tool) + '] 계산에 필요한 입력이 모자랍니다: ' + (r.missing || []).join(', '));
        /* 입력이 모자란 결과에도 제도의 기준(예: 주휴수당 15시간·개근)이 적혀 있으면 함께 넘긴다 —
           모델이 기준값을 지어내지 않게(2026-12-22). */
        (r.notes || []).forEach(function (n) { if (n) lines.push('  · ' + n); });
      }
    });
    var anyOk = results.some(function (r) { return r && r.ok; });
    if (!anyOk) {
      lines.push('이 질문이 «얼마»를 묻는 것이면 필요한 입력을 한 문장으로 청하고, 제도·요건을 묻는 것이면 근거대로 답한 뒤');
      lines.push('마지막 줄에 금액을 계산하려면 무엇이 필요한지 한 줄로 덧붙입니다(계산기를 가리키는 것으로 충분합니다).');
    }
    if (blocked.length) {
      /* 계산 밖의 조건을 «툴 이름»(unemployment-benefit)이 아니라 현장 말로 적는다 — 모델·사람이 같은 뜻으로 읽는다.
         그리고 «계산할 수 없다»로 물러서지 않게 한다 — 금액이 이미 셈해졌으면 그것이 답이다(2026-12-12 일다리 dk-u02). */
      var labels = blocked.map(function (t) { return BLOCK_LABEL[t] || t; });
      lines.push('이 질문에는 계산 밖의 조건(' + labels.join('·') + ')이 얽혀 있습니다.');
      if (anyOk) {
        lines.push('그래도 위 계산 결과의 «금액»은 이미 법정 산식으로 셈해 확정된 값입니다 — «정확히 계산할 수 없다»고 물러서지 말고');
        lines.push('그 금액을 첫 문장에 그대로 써야 합니다. 수급 자격·이직 사유 같은 조건만 근거에 있는 대로 보충합니다.');
      } else {
        lines.push('계산 결과는 «금액»만 정확히 말하고, 수급 자격·이직 사유 같은 조건은 근거에 있는 대로만 보충합니다.');
      }
      lines.push('근거에 없는 조건은 지어내지 말고 확인할 곳을 안내합니다.');
    }
    if (p && p.assumeMonthly) lines.push('(사용자가 이름표 없이 적은 금액을 월급으로 보았습니다.)');
    if (p && p.assumeMonthlyFromAnnual) lines.push('(연봉을 12로 나눠 월급으로 보았습니다.)');
    if (p && p.inherited) lines.push('(앞 질문에서 말한 조건을 이어받아 셈했습니다.)');
    lines.push('계산 툴이 «모른다»고 한 값은 지어내지 않습니다. 답은 첫 문장에 결과 수치부터 씁니다.');
    return lines.join('\n');
  }

  var api = {
    version: VERSION,
    check: check,
    parse: parse,
    messages: MESSAGES
  };
  root.JCAssistRouter = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
