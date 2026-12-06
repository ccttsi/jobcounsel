/* pii-mask.js — 비서에게 보내는 글에서 개인정보를 찾아 이름표로 가린다 (2026-11-30)
 *
 * 왜
 *   상담 현장 이야기를 그대로 적다 보면 내담자 이름·전화번호·주민번호·이메일·계좌·주소가
 *   질문에 섞여 들어간다. 그 글이 그대로 AI 쪽으로 나가면 자료실이 «받지 않기로 한» 개인정보가
 *   외부로 새는 것이므로, 보내기 전에 종류만 남기고 값은 지운다(「김민수」 → 「[이름]」).
 *
 * 무엇을 가리나 (일곱 가지)
 *   주민등록번호 · 전화번호 · 이메일 · 카드·계좌번호 · 도로명·지번 주소 · 이름 · 생년월일
 *
 * 무엇을 가리지 않나 (오탐 방지 — 정상 상담 수치를 건드리면 답이 망가진다)
 *   · 법정 수치·금액·시급·지원금 — 숫자만으로는 무엇인지 알 수 없다(단위·자릿수로 판단한다)
 *   · 연도·날짜·기간: 2026년 · 2026-11-30 · 2026년 1월 1일 → 2027년 12월 31일
 *   · 4자리 이하 코드·개수·나이·비율: 1234 · 3명 · 35세 · 9.86%
 *   · 사업자등록번호(3-2-5) — 회사 정보라 개인정보가 아니다
 *   · 이름·주소·생년월일은 «문맥이 분명할 때만» 가린다(이름은 성씨+이름 모양과 앞말을 함께 본다)
 *
 * 쓰는 곳
 *   assets/assistant.js  — 질문을 보내기 전에(화면), 지금 적는 글에 몇 곳이 가려질지 미리 알린다
 *   supabase/functions/assistant-proxy/pii-mask.js — 이 파일과 바이트까지 같은 사본(서버 최종 관문)
 */
(function () {
  'use strict';
  var G = typeof globalThis !== 'undefined' ? globalThis : this;
  if (G.JCPiiMask) return;

  /* 성씨 — 이름은 «성씨로 시작하는 2~4글자»일 때만 이름으로 본다(「대표」·「지원」 같은 낱말을 막는다). */
  var SURNAME = {};
  ('김이박최정강조윤장임한오서신권황안송전홍유고문양손배백허남심노하곽성차주우구민진지엄채원천방공현함염여추도석선설마길연위표명기반라왕금옥육인맹제모탁국어은편용예경봉사부가복태목형피두감음빈동온호범좌팽승간상시갈저걸견궉경계공곡과길긴나난내뇌단당대덕봉비사상서석선설소손송순시신아애야양어연염엽영옥옹완요우운원위유은음이익인임잠장전정제조종좌주준즉지진질차창채천초최추탄탁탄태편평포표풍피필하한함해허현형호홍황흥희')
    .split('').forEach(function (c) { SURNAME[c] = 1; });
  ['남궁', '황보', '제갈', '선우', '서문', '독고', '사공'].forEach(function (s) { SURNAME[s] = 1; });

  /* 이름 자리에 흔히 오지만 사람 이름이 아닌 낱말 — 이 낱말은 가리지 않는다.
     「이앤」은 회사 이름 꼬리 «이앤씨(E&C)»가 «○○씨»로 읽히지 않게 둔다(2026-12-02).
     「조작기·주도·소감」은 상담 이론·기법 글에 늘 나오는 낱말이라, 근거 조각(2026-12-06 이론·대화 확장)이
     «내담자 소감»·«상담자 주도는»·«조작기(11세»를 이름으로 가리던 오탐을 막아 둔다. */
  var NOT_NAME = {};
  ('이앤 지원 대표 상담 신청 근로 직원 학생 사장 과장 부장 팀장 대리 사원 주임 실장 원장 선생 강사 변호 의사 간호 경비 청소 배달 요리 운전 조리 판매 생산 현장 계약 정규 청년 중장년 여성 남성 장애 외국 결혼 이혼 사별 미혼 기혼 실업 고용 취업 구직 이직 퇴사 해고 권고 계좌 카드 은행 급여 임금 수당 보험 세금 부가 소득 재산 채무 대출 연체 신용 신용불량 파산 회생 개인 법인 회사 기업 사업 공고 채용 시험 자격 교육 훈련 과정 학원 학교 대학 대학원 연구 조사 자료 보고 서류 신청서 확인 문의 답변 질문 문제 해결 방법 절차 기간 일정 예정 마감 접수 결과 합격 불합격 면접 서류전형 실무 경력 신입 경단 경단녀 주부 가장 가구 세대 지역 서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주 동의 요청 반응 조건 정보 대신 전체 하루 복지 안내 대상 현황 비중 부모 가족 사람 모의고사 원통 반도체 배터리 이동수단 전력망 소년 상담소 노트 사연 경비아저 고민 문제 회사 측 관계 내용 일자리 직업 업무 근무 시간 장소 방문 연락 문자 전화 메시지 답장 회신 조작기 주도 소감')
    .split(' ').forEach(function (w) { NOT_NAME[w] = 1; });

  /* ---------- 도움 함수 ---------- */
  function isDigit(s, i) { return i >= 0 && i < s.length && s.charCodeAt(i) >= 48 && s.charCodeAt(i) <= 57; }
  function digits(s) { return String(s).replace(/[^0-9]/g, ''); }
  /* 날짜 모양인가 — 앞 네 자리가 19xx·20xx이고 뒤가 월·일이면 날짜로 본다(계좌 오탐 방지). */
  function looksDate(groups) {
    if (!groups.length || groups[0].length !== 4) return false;
    var y = +groups[0];
    if (y < 1900 || y > 2099) return false;
    var m = +groups[1], d = +groups[2];
    return groups.length === 3 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && groups[1].length <= 2 && groups[2].length <= 2;
  }
  /* ---------- 찾기 ---------- */
  /* group — 가린 대상이 정규식 전체가 아니라 몇 번째 묶음인지(0=전체, -1=마지막 묶음) */
  var RULES = [];
  function rule(type, label, re, check, group) { RULES.push({ type: type, label: label, re: re, check: check, group: group || 0 }); }

  /* ① 이메일 */
  rule('email', '이메일', /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g, function (s, m, a, b) {
    return !(a > 0 && /[A-Za-z0-9._%+-]/.test(s[a - 1]));
  });

  /* ② 주민등록번호 — 생년월일 6자리 + - + 7자리(뒷자리 첫 수 1~8) */
  rule('rrn', '주민번호', /\d{6}[-–]\d{7}/g, function (s, m, a, b) {
    if (isDigit(s, a - 1) || isDigit(s, b)) return false;
    var g = m[0].split(/[-–]/);
    var yy = +g[0].slice(0, 2), mm = +g[0].slice(2, 4), dd = +g[0].slice(4, 6);
    var back = +g[1].charAt(0);
    return mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 && back >= 1 && back <= 8 && yy >= 0;
  });

  /* ③ 전화번호 — 휴대폰·서울/지역 유선·국제 표기(+82) */
  rule('phone', '전화번호', /(?:\+?82[-\s.]?)?0?1[016789][-\s.]?\d{3,4}[-\s.]?\d{4}/g, function (s, m, a, b) {
    if (isDigit(s, a - 1) || isDigit(s, b)) return false;
    var n = digits(m[0]);
    if (n.length === 10 || n.length === 11) return true;
    return n.length === 12 || n.length === 13;   /* 82 + 0 + 10 … */
  });
  rule('phone', '전화번호', /0(?:2|3[1-3]|4[1-4]|5[1-5]|6[1-4])[-\s.]\d{3,4}[-\s.]\d{4}/g, function (s, m, a, b) {
    if (isDigit(s, a - 1) || isDigit(s, b)) return false;
    var n = digits(m[0]);
    return n.length >= 9 && n.length <= 11;
  });

  /* ④ 카드번호 — 4-4-4-4(16자리) · 4-6-5(아멕스) */
  rule('card', '카드·계좌번호', /\d{4}[-\s]\d{4}[-\s]\d{4}[-\s]\d{4}/g, function (s, m, a, b) {
    return !isDigit(s, a - 1) && !isDigit(s, b);
  });
  rule('card', '카드·계좌번호', /\d{4}[-\s]\d{6}[-\s]\d{5}/g, function (s, m, a, b) {
    return !isDigit(s, a - 1) && !isDigit(s, b);
  });

  /* ⑤ 계좌번호 — 앞에 「계좌·통장·입금·송금·카드·결제·은행」이 있을 때만(그냥 긴 수는 날짜·코드일 수 있다) */
  var ACCT_CTX = /(?:계좌|통장|입금|송금|이체|카드|결제|은행|환불)\s*(?:번호|계좌)?\s*[:：]?\s*$/;
  rule('card', '카드·계좌번호', /\d{2,6}-\d{2,6}-\d{2,8}(?:-\d{1,6})?/g, function (s, m, a, b) {
    if (isDigit(s, a - 1) || isDigit(s, b)) return false;
    if (!ACCT_CTX.test(s.slice(Math.max(0, a - 14), a))) return false;
    var groups = m[0].split('-'), n = digits(m[0]);
    if (n.length < 10 || n.length > 16) return false;
    if (looksDate(groups)) return false;
    if (groups.length === 3 && groups[0].length === 3 && groups[1].length === 2 && groups[2].length === 5) return false;  /* 사업자등록번호 */
    return true;
  });

  /* ⑥ 생년월일 — 「생년월일·생일·출생」 뒤에 오는 날짜, 또는 「…일생」 */
  rule('birth', '생년월일', /(?:생년월일|출생일|출생|생일|태어난\s*(?:날|해)?)[^0-9\n]{0,12}((?:19|20)\d{2}\s?[-./년]\s?\d{1,2}\s?[-./월]\s?\d{1,2}\s?일?)/g, function () {
    return true;
  }, 1);
  rule('birth', '생년월일', /(?:19|20)\d{2}년\s?\d{1,2}월\s?\d{1,2}일생/g, function () { return true; });

  /* ⑦ 주소 — 도로명(…로·길 + 번지) · 지번(…동·읍·면 + 번지) · 아파트 동·호 */
  var SIDO = '(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)';
  rule('addr', '주소', new RegExp('(?:' + SIDO + '(?:특별시|광역시|특별자치시|특별자치도|도|시)?\\s*)?[가-힣]{2,8}(?:시|군|구)\\s*[가-힣0-9]{2,12}(?:로|길)\\s*\\d{1,4}(?:-\\d{1,4})?', 'g'), function (s, m, a, b) {
    return !isDigit(s, a - 1) && !isDigit(s, b);
  });
  rule('addr', '주소', /(?:^|[^가-힣])([가-힣]{2,6}동\s?\d{1,4}(?:-\d{1,4})?)(?=\s|,|\.|$|[가는은는이가을를의에])/g, function () { return true; }, 1);
  rule('addr', '주소', /[가-힣]{2,8}(?:동|읍|면|리)\s?\d{1,4}(?:-\d{1,4})?\s?번지/g, function () { return true; });
  rule('addr', '주소', /[가-힣]{2,10}(?:아파트|빌라|오피스텔|주택|맨션)\s*\d{1,3}동\s*\d{1,4}호/g, function () { return true; });

  /* ⑧ 이름 — 문맥이 분명할 때만(그냥 낱말을 이름으로 보면 「고객 동의가」까지 가려진다)
     ① 「이름은·성함은」 뒤(띄어 쓴 경우만) ② 「이름: 」 ③ 「… 님·씨」 ④ 「…(35세)」
     ⑤ 「내담자·신청인 …」 뒤 — 앞말이 사람을 가리키고 이름 꼴(성씨+이름)일 때
     이름 꼴은 게으르게(2글자부터) 잡아 「비중은」처럼 조사가 붙은 낱말을 이름으로 삼키지 않는다. */
  var NAME = '([가-힣]{2,4}?)';
  var NAME_TAIL = '(?=\\s?\\d|,|\\.|\\(|\\uff09|입|예|인|님|씨|은|는|이|가|을|를|의|와|과|도|만|께|에게|한테|부터|까지|$)';
  rule('name', '이름', new RegExp('(?:이름|성함|성명)(?:은|는|이)\\s+' + NAME + NAME_TAIL, 'g'), function (s, m) {
    return okName(last(m));
  }, -1);
  /* 「이름: 김민수」 — 이름 뒤에 낱말이 이어지면 이름 길이를 알 수 없으므로, 낱말 경계(빈칸·끝·쉼표)까지
     네 글자 안에서 잡는다. 게으르게 두 글자만 잡으면 「[이름]수」처럼 끝 글자가 남는다(2026-12-01). */
  rule('name', '이름', new RegExp('(?:이름|성함|성명)\\s*[:：]\\s*([가-힣]{2,4})(?=\\s|$|,|\\.|\\(|\\)|님|씨)', 'g'), function (s, m) {
    return okName(last(m));
  }, -1);
  rule('name', '이름', new RegExp('(?:^|[^가-힣])' + NAME + '\\s?(?:님|씨)(?=[^가-힣]|가|는|은|이|를|을|의|와|과|도|만|께|에게|한테|부터|까지|야|여|$)', 'g'), function (s, m) {
    return okName(last(m));
  }, -1);
  rule('name', '이름', new RegExp(NAME + '\\s?\\(\\s?\\d{2,3}\\s?세', 'g'), function (s, m) {
    return okName(last(m));
  }, -1);
  rule('name', '이름', new RegExp('(?:내담자|신청인|보호자|구직자|상담자)\\s+' + NAME + NAME_TAIL, 'g'), function (s, m) {
    return okName(last(m));
  }, -1);
  function last(m) { return m[m.length - 1]; }

  function okName(w) {
    if (!w || w.length < 2 || w.length > 4) return false;
    if (NOT_NAME[w]) return false;
    var first = w.slice(0, 1), two = w.slice(0, 2);
    if (SURNAME[two] && w.length >= 3) return true;      /* 남궁·황보 같은 두 글자 성씨 */
    if (!SURNAME[first]) return false;
    if (w.length === 2) return true;
    return true;
  }

  /* ---------- 겹침 없이 훑기 ---------- */
  function overlaps(list, a, b) {
    for (var i = 0; i < list.length; i++) if (a < list[i].end && list[i].start < b) return true;
    return false;
  }

  /* 글자에서 개인정보를 찾는다 — {text, hits, counts, labels, total} */
  function mask(input) {
    var text = String(input == null ? '' : input);
    if (!text) return { text: '', hits: [], counts: {}, labels: [], total: 0 };
    var hits = [];
    RULES.forEach(function (r) {
      r.re.lastIndex = 0;
      var m;
      while ((m = r.re.exec(text)) !== null) {
        if (!m[0].length) { r.re.lastIndex++; continue; }
        var a = m.index, b = m.index + m[0].length;
        /* 가릴 대상 — 규칙이 정한 묶음(앞말은 문맥일 뿐이다) */
        var g = r.group < 0 ? m.length - 1 : r.group;
        var target = g > 0 && m[g] ? m[g] : m[0];
        var ta = m[0].indexOf(target), tb = ta + target.length;
        if (ta >= 0 && tb > ta) { a = m.index + ta; b = m.index + tb; }
        if (b - a < 1) continue;
        if (!r.check(text, m, a, b)) continue;
        if (overlaps(hits, a, b)) continue;
        hits.push({ type: r.type, label: r.label, start: a, end: b, value: text.slice(a, b) });
      }
    });
    hits.sort(function (x, y) { return x.start - y.start; });
    var out = '', last = 0, counts = {}, labels = [];
    hits.forEach(function (h) {
      out += text.slice(last, h.start) + '[' + h.label + ']';
      last = h.end;
      counts[h.type] = (counts[h.type] || 0) + 1;
      if (labels.indexOf(h.label) < 0) labels.push(h.label);
    });
    out += text.slice(last);
    return { text: out, hits: hits, counts: counts, labels: labels, total: hits.length };
  }

  function summary(result) {
    if (!result || !result.total) return '';
    return result.labels.map(function (lb) { return lb + ' ' + countOf(result, lb); }).join(' · ');
  }
  function countOf(result, label) {
    var n = 0;
    result.hits.forEach(function (h) { if (h.label === label) n++; });
    return n;
  }
  function phrase(result) {
    if (!result || !result.total) return '';
    return result.labels.join('·') + ' ' + result.total + '곳을 가려서 보내요';
  }

  G.JCPiiMask = { mask: mask, summary: summary, phrase: phrase, labels: RULES.map(function (r) { return r.label; }) };
})();
