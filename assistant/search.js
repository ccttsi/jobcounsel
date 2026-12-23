/* assistant/search.js — 자료실 통합 검색 엔진 (키 없이도 도는 쪽)
 *
 * AUP-9 이어지는 질문·2단계 재정렬 (2026-11-29)
 *   ① 앞 턴 맥락 — search(q, { ctx: [앞 질문…] }). 이어지는 질문(«그럼 하루 8시간이면요?»)이면
 *      앞 턴의 주제어와 섹터를 조금 실어 «같은 자리»를 이어 본다(followCtx). 규칙만 쓴다.
 *   ② 2단계 재정렬 — 1단계 상위 30건을 «질문의 성격»으로 다시 줄 세운다(roleFactor).
 *      번역기·기업 명함첩·면접 질문 덱은 그 성격의 질문일 때만 앞에 선다(지우지 않고 순서만 바꾼다).
 *
 * 자료실 색인(assistant/data/index.json + index-dirs.json)을 읽어, 불완전한 입력에서도
 * 상관성 높은 순으로 자료를 늘어놓는다. AI(키 등록) 없이도 이 엔진만으로 쓸 수 있다.
 *
 * 다루는 입력
 *   - 띄어쓰기·조사·어미가 어긋난 문장        「수습인데 짤렸어요」 → 수습 / 짤리
 *   - 초성만 친 말                            「ㅂㄷㅊ」 → 반도체, 「ㄱㅊㅈ」 → 공기업
 *   - 구어체·동의어                           「막막해」 → 취업 현위치, 「뜨는 직업」 → 산업 온도계
 *   - 어순이 다른 말                          「자격증 시험 일정」 = 「시험 일정 자격증」
 *   - 현장 약어·쓰다 만 줄임말                「경단녀」「경단」 → 경력단절여성,
 *                                             「국취제」「국취」 → 국민취업지원제도, 「내배」 → 국민내일배움카드
 *   - 상담 은어·동의어(2순위 보완)            「3.3%」 → 프리랜서·위장도급, 「MES」 → 생산관리시스템,
 *                                             「상담일지」 → 실무 상담 HUD, 「긴급복지」 → 트리아지·제도 매칭
 *     ※ 원본은 `assistant/data/synonym-map.json` → build_index.py → rag-preface.json 의 dict(p·t)
 *     ※ 그 파일을 못 읽어 dict 에 p·t 가 없으면 예전과 똑같이 돈다(폴백).
 *
 * 먼저 보는 것 — 선참조 지도(assistant/data/rag-preface.json, 약 73KB)
 *   섹터 37장의 핵심 낱말·약어·은어 사전만 담은 작은 지도다. index.json(1.7MB)보다 먼저 받아
 *   ① 약어를 정식 용어로 펼치고 ② 어느 섹터부터 볼지 좁힌 뒤(route) ③ 색인 전체에서 순위를 매긴다.
 *   약어 때문에 점수를 올리는 섹터는 근거가 보이게 하는 것이 아니라 순위만 살짝 민다.
 * 원칙: 색인에 있는 말만 근거로 삼는다. 없는 내용을 만들어 내지 않는다.
 *
 * 미매칭 의심 질의 (2026-11-22)
 *   찾았는데 결과가 비었거나 약했던 질의를 익명으로 **이 기기에만** 남긴다(네트워크 요청 0).
 *   `ops/scripts/mlc_gap_feed.py` 가 이 기록을 빈틈 후보 질문으로 바꿔 MLC 자가질문에 급식한다.
 *   개인정보로 보이는 입력은 담지 않고, 눌러서 들어간 질의는 빈틈으로 남기지 않는다.
 *   «눌러서 들어감»은 링크 클릭뿐 아니라 결과 고르기 단추·카드([data-gap-pick]), 비서의
 *   「첫 자료 바로 열기」(.jca-open), 자바스크립트로 옮기는 선택(Navigation API)까지 센다
 *   (2026-12-24 — 주소를 풀어서 견주어 일반 UI 단추·href="#" 링크는 세지 않는다).
 */
(function () {
  'use strict';

  var BASE = window.JCA_BASE || '';
  var INDEX_URL = BASE + 'assistant/data/index.json';
  var DIRS_URL = BASE + 'assistant/data/index-dirs.json';
  var PREFACE_URL = BASE + 'assistant/data/rag-preface.json';
  var COMPANIES_URL = BASE + 'assistant/data/index-companies.json';
  var VECTORS_URL = BASE + 'assistant/data/semantic-vectors.json';

  /* ---------- 글자 다루기 ---------- */

  var CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
  var JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

  function isHangul(c) {
    var n = c.charCodeAt(0);
    return n >= 0xac00 && n <= 0xd7a3;
  }

  /* 한글 음절의 첫소리(초성)만 뽑는다. 한글 음절이 아닌 글자는 그대로 둔다. */
  function toChoseong(s) {
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (isHangul(c)) out += CHO[Math.floor((c.charCodeAt(0) - 0xac00) / 588)];
      else out += c;
    }
    return out;
  }

  /* 소리나는 대로 적은 초성(ㅂㄷㅊ)과, 한글을 초성으로 바꾼 것(반도체→ㅂㄷㅊ)을 같은 모양으로 만든다. */
  function normalizeChoseong(s) {
    return s.replace(/[ㄱ-ㅎ]/g, function (c) { return c; }).replace(/[^ㄱ-ㅎa-z0-9]/g, '');
  }

  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .replace(/[\u2018\u2019\u201c\u201d]/g, '')
      .replace(/(\d)[.,](\d)/g, '$1$2')     /* 3.3%·10,320원 — 숫자 사이 구두점은 붙여 둔다 */
      .replace(/[^0-9a-z가-힣ㄱ-ㅎ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function compact(s) {
    return norm(s).replace(/ /g, '');
  }

  /* 조사·어미 — 낱말 끝에서 떼어 낸다. 남는 말이 2글자 이상일 때만 뗀다. */
  var TAIL = ['에서는', '에게서', '이라고', '이라고는', '으로서', '으로써', '이랑은', '한테서',
    /* 이어지는 질문의 꼬리 — «하한액은요?» «건강보험은요?» 에서 낱말만 남긴다 */
    '에서는요', '에선요', '에게는요', '한테는요', '이라면요', '라면요', '면요', '으론요', '엔요',
    '은요', '는요', '이요', '도요', '만요', '네요', '군요', '다면요',
    '에서', '에게', '한테', '으로', '라고', '라는', '이라', '이며', '이고', '이랑', '부터', '까지',
    '보다', '처럼', '만큼', '조차', '마저', '밖에', '하고', '이나', '라도', '라서',
    '은', '는', '이', '가', '을', '를', '의', '에', '와', '과', '도', '만', '로', '랑', '나', '든',
    '했다', '한다', '하면', '해서', '하는', '할', '된', '된다', '되는', '되어', '인데', '이고', '인',
    '이야', '이에요', '예요', '이죠', '는데', '지만', '으면', '으니', '아서', '어서'];

  function stripTail(t) {
    for (var i = 0; i < TAIL.length; i++) {
      var tail = TAIL[i];
      if (t.length > tail.length + 1 && t.slice(-tail.length) === tail) return t.slice(0, -tail.length);
    }
    return t;
  }

  /* 물음말·군더더기 — 검색어로 쓰지 않는다. */
  var STOP = { '뭐': 1, '뭔가': 1, '뭐가': 1, '무엇': 1, '어떤': 1, '어떻게': 1, '어떡': 1, '알려줘': 1, '알려': 1,
    '알려주세요': 1, '있어': 1, '있나요': 1, '있는': 1, '할까': 1, '해야': 1, '하나요': 1, '싶어요': 1, '싶다': 1,
    '거야': 1, '건가요': 1, '인가요': 1, '좀': 1, '그': 1, '이': 1, '저': 1, '및': 1, '그리고': 1, '경우': 1,
    '때': 1, '것': 1, '게': 1, '더': 1, '잘': 1, '제발': 1, '궁금': 1, '궁금해': 1, '검색': 1, '찾아': 1, '찾아줘': 1, '추천': 1, '추천해': 1,
    '받았어요': 1, '받았는데': 1, '있는데': 1, '하는데': 1, '한데': 1, '해요': 1, '입니다': 1 };

  function tokens(q) {
    var raw = norm(q).split(' ');
    var out = [], seen = {};
    for (var i = 0; i < raw.length; i++) {
      var t = raw[i];
      if (!t || STOP[t]) continue;
      if (/^[ㄱ-ㅎ]+$/.test(t)) {                 // 초성만 친 말은 그대로 둔다
        if (!seen[t]) { seen[t] = 1; out.push(t); }
        continue;
      }
      var s = stripTail(t);
      if (s.length >= 2 && !seen[s]) { seen[s] = 1; out.push(s); }
      if (t !== s && t.length >= 2 && !seen[t] && !STOP[t]) { seen[t] = 1; out.push(t); }
    }
    return out;
  }

  /* 초성만 쳐도 뜻이 분명한 말 — 사전에 있는 것으로 바로 펼친다. */
  var CHO_ALIAS = {
    'ㅂㄷㅊ': ['반도체'],
    'ㄱㅊㅈ': ['공기업', '공공기관'],
    'ㅈㅇㅅㄷㅅ': ['직업상담사'],
    'ㅅㅇㄱㅇ': ['실업급여'],
    'ㄱㅊ': ['국취', '국민취업지원제도'],
    'ㅈㅇㅈ': ['직업전망'],
    'ㅎㄱ': ['해고'],
    'ㅁㅈ': ['면접'],
    'ㅈㄱㅈ': ['자격증'],
    'ㄴㅊ': ['노동통계'],
    'ㅅㅅ': ['상담']
  };

  /* ---------- 구어체·동의어 사전 ----------
     왼쪽 말이 들어 있으면 오른쪽 낱말도 같이 찾고, 그 섹터를 조금 더 위로 올린다. */
  var SYN = [
    { k: ['짤리', '짤림', '짤렸', '잘리', '잘림', '해고', '수습', '권고사직', '정리해고', '계약만료', '부당해고'],
      t: ['해고', '수습', '근로기준법', '해고예고', '부당해고'], s: { law: 1.5, manual: 1.15, labor: 1.1 } },
    { k: ['막막', '자신감', '자존감', '뭐부터', '모르겠', '의욕', '방향', '진로', '취업이 안', '안 되'],
      t: ['취업 현위치', '진로', '의사결정', '자기효능감'], s: { reality: 1.5, theory: 1.2, hud: 1.1 } },
    { k: ['공기업', '공사', '공단', '지방', '공무원', '공공기관'],
      t: ['공공기관', '지방공기업'], s: { company: 1.5, portals: 1.15 } },
    { k: ['뜨는', '유망', '전망', '핫', '신산업', '미래', '요즘'],
      t: ['산업', '전망', '신산업', '직무'], s: { thermometer: 1.45, emerging: 1.45, briefing: 1.1 } },
    { k: ['실업급여', '구직급여', '수급', '실업'],
      t: ['구직급여', '수급자격', '실업'], s: { manual: 1.3, labor: 1.25, hud: 1.3 } },
    { k: ['국취', '국민취업', '취업지원', '내일배움', '카드'],
      t: ['국민취업지원제도', '취업지원', '훈련'], s: { manual: 1.5, hud: 1.4, transit: 1.1 } },
    { k: ['이력서', '자소서', '자기소개', '포트폴리오', '경력기술', '서류'],
      t: ['이력서', '자기소개서', '포트폴리오', '공고'], s: { surgery: 1.4, portfolio: 1.4, interview: 1.1 } },
    { k: ['면접', '질문', '압박', '꼬리'],
      t: ['면접', '질문', '역질문'], s: { interview: 1.5, surgery: 1.15 } },
    { k: ['자격증', '자격', '기사', '기능사', '면허'],
      t: ['자격', '시험', '종목'], s: { cert: 1.5 } },
    { k: ['학과', '전공', '대학', '진학', '대학원'],
      t: ['학과', '전공', '대학원', '계열'], s: { univ: 1.4, grad: 1.4, decalcomania: 1.3 } },
    { k: ['직업분류', '코드', '직종', '세분류', '분류'],
      t: ['분류', '코드', 'KECO', 'KSCO'], s: { taxonomy: 1.5 } },
    { k: ['이론', '상담기법', '파슨스', '홀랜드', '수퍼'],
      t: ['이론', '상담'], s: { theory: 1.4 } },
    { k: ['심리검사', '흥미', 'L형', '검사', 'RIASEC', '해석'],
      t: ['검사', '흥미', '해석', 'L형'], s: { vpi: 1.5, theory: 1.1 } },
    { k: ['데이컴', '직무분석', '과업', '책무'],
      t: ['데이컴', '직무분석', '과업', '책무'], s: { dacum: 1.5 } },
    { k: ['실업률', '고용률', '통계', '경제활동', '착시', '비경제'],
      t: ['실업률', '고용률', '통계', '경제활동인구'], s: { labor: 1.4, reality: 1.4 } },
    { k: ['채용', '구인', '사이트', '플랫폼', '어디서'],
      t: ['채용', '구인', '포털'], s: { portals: 1.5, transit: 1.2 } },
    { k: ['노선', '환승', '준비물', '절차', '순서'],
      t: ['노선', '환승', '절차', '준비물'], s: { transit: 1.5 } },
    { k: ['책', '보고서', '논문', '자료', '서재'],
      t: ['서재', '보고서', '자료'], s: { library: 1.5 } },
    { k: ['법', '조문', '법령', '규정', '시행령'],
      t: ['법', '조문', '법령'], s: { law: 1.45, manual: 1.2 } },
    { k: ['기업', '회사', '매출', '직원수', '재무'],
      t: ['기업', '회사', '매출', '직원'], s: { company: 1.45 } },
    { k: ['주휴수당', '임금체불', '체불', '월급', '최저임금', '연장수당', '야근수당', '퇴직금', '급여', '해고예고', '근로계약'],
      t: ['임금', '최저임금', '근로기준법', '퇴직금', '해고'], s: { law: 1.5, labor: 1.2, manual: 1.15 } },
    { k: ['가족관계', '부모', '결혼', '출산', '종교', '신체', '몸무게', '출신', '재산', '나이', '키가'],
      t: ['면접', '차별', '질문'], s: { interview: 1.45, law: 1.35 } },
    { k: ['번아웃', '소진', '퇴사', '이직', '그만두', '그만둘', '지쳐', '회사 때려'],
      t: ['소진', '전환', '이직', '스트레스'], s: { theory: 1.35, labor: 1.2, interview: 1.15, reality: 1.1 } },
    { k: ['뭐부터', '어디서부터', '어떻게 시작', '처음인데', '첫 단계', '준비하려면', '준비하는데'],
      t: ['절차', '노선', '준비'], s: { transit: 1.45, reality: 1.25, portals: 1.15 } },
    { k: ['기온', '온도', '업황', '호황', '불황', '지표'],
      t: ['온도', '업황', '지표'], s: { thermometer: 1.45 } }
  ];

  /* ---------- 선참조 지도 · 약어 사전 ----------
     rag-preface.json 의 dict 가 원본이다(assistant/aliases.json → build_index.py).
     여기서는 «찾는 법»만 둔다: 같은 말 · 앞부분 · 쓰다 만 줄임말(글자가 차례대로). */

  var PREF = null;                 // 선참조 지도 전체

  function isSubseq(short, long) {
    var i = 0;
    for (var k = 0; k < long.length && i < short.length; k++) {
      if (long.charAt(k) === short.charAt(i)) i++;
    }
    return i === short.length;
  }

  function dictEntries() { return (PREF && PREF.dict) || []; }

  /* 낱말 하나가 사전의 어느 항목과 맞는지 — ①같은 말 ②앞부분 ③쓰다 만 줄임말 */
  function dictHits(tok) {
    var list = dictEntries(), out = [];
    if (!tok || tok.length < 2) return out;
    var t = tok.replace(/ /g, '');
    for (var i = 0; i < list.length; i++) {
      var e = list[i], forms = [String(e.c || '')].concat(e.a || []), kind = '';
      for (var j = 0; j < forms.length; j++) {
        var w = norm(forms[j]).replace(/ /g, '');
        if (!w) continue;
        if (w === t) { kind = 'same'; break; }
        /* 쓰다 만 앞부분은 «한 글자 모자란» 정도만 받는다(경단→경단녀, 경력단→경력단절).
           두 글자 이상 모자라면 다른 낱말일 가능성이 커서 받지 않는다(경력≠경력단절, 산업≠산업 공정).
           동의어 사전 항목은 세 글자 이상일 때만 — 「보고」(보다)가 「보고서」로 새는 것을 막는다. */
        if (e.m && t.length < 3) continue;
        if (w.indexOf(t) === 0 && w.length - t.length <= 1) kind = kind || 'prefix';
      }
      if (!kind && !e.m) {        /* 쓰다 만 줄임말(글자를 건너뛰는 것)은 약어 사전에만 — 동의어 사전은 문장 대조를 쓴다 */
        for (var g = 0; g < forms.length; g++) {
          var w2 = norm(forms[g]).replace(/ /g, '');
          /* 쓰다 만 줄임말(국취→국민취업지원제도)만 받는다. 낱말 속에 그대로 들어 있는 것은
             다른 낱말이다 — 「임금」이 「포괄임금」에, 「신고」가 「실업 신고」에 이어지면 안 된다. */
          if (w2.length > t.length && w2.indexOf(t) < 0 && isSubseq(t, w2)) { kind = 'part'; break; }
        }
      }
      if (kind) out.push({ c: e.c, a: e.a || [], s: e.s || [], ps: e.ps || [], x: e.x || '', p: e.p || 0, t: e.t || [], m: e.m || 0, kind: kind, q: tok });
      if (out.length >= 3) break;      // 한 낱말이 너무 많은 곳으로 펼쳐지지 않게
    }
    return out;
  }

  /* 동의어 사전 항목을 «문장 전체»와 대조한다 — 「수당이 깎」·「죽고 싶」처럼 두 낱말이 붙어야 뜻이 서는 말,
     조사·어미가 붙은 말(「상담일지까지」)을 받기 위해서다. 한 번 걸리면 같은 항목은 다시 담지 않는다. */
  function synPhrase(nq, seen) {
    var list = dictEntries(), out = [];
    if (!nq) return out;
    var flat = nq.replace(/ /g, '');
    for (var i = 0; i < list.length && out.length < 6; i++) {
      var e = list[i];
      if (!e.m || seen[e.c]) continue;
      var forms = [String(e.c || '')].concat(e.a || []);
      for (var j = 0; j < forms.length; j++) {
        var w = norm(forms[j]).replace(/ /g, '');
        if (w.length < 2) continue;
        if (flat.indexOf(w) >= 0) {
          seen[e.c] = 1;
          out.push({ c: e.c, a: e.a || [], s: e.s || [], ps: e.ps || [], x: e.x || '', p: e.p || 0, t: e.t || [], m: 1, kind: 'same', q: forms[j] });
          break;
        }
      }
    }
    return out;
  }

  function dictAll(toks) {
    var out = [], seen = {};
    (toks || []).forEach(function (t) {
      dictHits(t).forEach(function (h) {
        if (seen[h.c]) return;
        seen[h.c] = 1;
        out.push(h);
      });
    });
    return out;
  }

  /* ---------- 색인 ---------- */

  var S = { index: null, dirs: null, ready: false, err: '', loading: null };
  var D = [];     // 문서(정규화된 검색용 필드 포함)
  var DIRROWS = []; // 직업분류

  /* 기업 명함첩(9,137곳)은 따로 — 검색을 처음 할 때만 받는다.
     대문 첫 화면과 비서를 여는 순간에는 내려받지 않는다(휴대폰 데이터·첫 그리기 보호). */
  var COMP = { rows: [], ready: false, loading: null, err: '' };
  var UPD = [];   // 기업 색인이 늦게 도착하면 화면에 다시 그리라고 알린다
  var CAT_NAME = { E: '대기업', M: '중견기업', P: '중앙 공공기관', L: '지방 공공기관' };
  var CAT_HEAD = { E: 'ENT-', M: 'MID-', P: 'PUB-', L: 'LPI-' };
  function prepDoc(d) {
    var title = d.t || '';
    var kws = d.k || '';
    return {
      kind: 'doc', id: d.i, sector: d.s, title: title, snippet: d.x || '', url: d.u || './',
      nt: compact(title), nk: compact(kws), nx: compact(d.x || ''),
      cs: toChoseong(compact(title)), ck: toChoseong(compact(kws)),
      raw: d
    };
  }

  /* 기업 한 줄 색인 → 검색용 행. 형식은 assistant/build_index.py 의 index-companies.json 머리말 참고. */
  function parseCompanies(d) {
    var out = [], lines = String((d && d.rows) || '').split('\n');
    for (var i = 0; i < lines.length; i++) {
      var p = lines[i].split('|');
      if (p.length < 5 || !p[1]) continue;
      var cat = CAT_HEAD[p[3]] ? p[3] : 'E';
      var ind = p[2] || '', kw = p[6] || '', al = (p[5] || '').split(';');
      var row = { kind: 'company', id: CAT_HEAD[cat] + p[0], cat: cat, title: p[1],
        industry: ind, emp: parseInt(p[4], 10) || 0, kw: kw, al: [], na: [], cas: [],
        nt: compact(p[1]), ni: compact(ind), nk: compact(kw), cs: toChoseong(compact(p[1])),
        sector: 'company' };
      for (var j = 0; j < al.length; j++) {
        var a = al[j].trim();
        if (!a) continue;
        row.al.push(a);
        row.na.push(compact(a));
        row.cas.push(toChoseong(compact(a)));   // 「ㅎㅋㅅ」으로 해커스까지
      }
      out.push(row);
    }
    return out;
  }

  function loadCompanies() {
    if (COMP.ready) return Promise.resolve(COMP);
    if (COMP.loading) return COMP.loading;
    COMP.loading = fetch(COMPANIES_URL, { cache: 'default' })
      .then(function (r) { if (!r.ok) throw new Error('companies ' + r.status); return r.json(); })
      .then(function (d) {
        COMP.rows = parseCompanies(d);
        COMP.ready = true;
        UPD.forEach(function (fn) { try { fn('companies'); } catch (e) {} });
        return COMP;
      })
      .catch(function (e) {
        COMP.err = String(e && e.message || e);
        COMP.loading = null;      // 다음 검색에서 다시 시도한다
        throw e;
      });
    return COMP.loading;
  }

  function load() {
    if (S.ready) return Promise.resolve(S);
    if (S.loading) return S.loading;
    /* 기업 색인(중견기업 포함 9,137곳)은 index.json 보다 늦게 도착해 왔다. 검색창을 열 때 같이 받아 두어
       첫 검색에서도 기업 카드가 문서와 같은 차례로 줄을 서게 한다(실패해도 본 색인은 그대로 쓴다). */
    try { loadCompanies().catch(function () {}); } catch (e) {}
    S.loading = Promise.all([
      fetch(INDEX_URL, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('index ' + r.status); return r.json(); }),
      fetch(DIRS_URL, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }),
      fetch(PREFACE_URL, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    ]).then(function (res) {
      S.index = res[0];
      S.dirs = res[1];
      PREF = res[2] || null;
      try { loadVectors(); } catch (e) {}      // 뜻 벡터는 늦게 도착해도 된다(없으면 지금과 똑같이)
      D = (S.index.docs || []).map(prepDoc);
      DIRROWS = [];
      if (S.dirs) {
        /* 기업은 index-companies.json 이 맡는다(예전 판의 index-dirs.company 는 빈 배열). */
        (S.dirs.company || []).forEach(function (c) {
          if (!c || !c[0]) return;
          var catWo = c[3] === 2 ? '공공기관 공기업' : c[3] === 1 ? '중견기업' : '대기업';
          DIRROWS.push({ kind: 'company', title: c[0], name: c[0], industry: c[1] || '', emp: c[2] || 0, cat: c[3],
            nt: compact(c[0]), nk: compact((c[1] || '') + ' ' + catWo + ' 기업 회사'),
            cs: toChoseong(compact(c[0])), ck: '', sector: 'company' });
        });
        var tx = S.dirs.taxonomy || '';
        if (tx) {
          var lines = tx.split('\n');
          for (var i = 0; i < lines.length; i++) {
            var p = lines[i].split('|');
            if (!p[0]) continue;
            DIRROWS.push({ kind: 'job', title: p[0], keco: p[1] || '', ksco: p[2] || '',
              nt: compact(p[0]), nk: '', nx: '', cs: toChoseong(compact(p[0])), ck: '', sector: 'taxonomy' });
          }
        }
      }
      S.ready = true;
      return S;
    }).catch(function (e) {
      S.err = String(e && e.message || e);
      S.loading = null;
      throw e;
    });
    return S.loading;
  }

  function sectorOf(id) {
    var arr = (S.index && S.index.sectors) || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return { id: id, title: id, url: './' + id + '/', no: '' };
  }

  /* ---------- 뜻 벡터(AUP-7) — 섹터 하나를 384차원 벡터로 견준다 ----------
     assistant/data/semantic-vectors.json 은 라이선스가 확인된 공개 임베딩 모델로 섹터·조각을
     미리 임베딩해 둔 정적 파일이다(ops/scripts/build_semantic_vectors.py).
     **질문 벡터는 여기서 만들지 않는다** — 만드는 곳(경량 질의 임베딩 경로)이 있을 때만
     setQueryVector 로 받아 «뜻이 가까운 섹터»를 조금 밀어 준다. 경로가 없거나 실패하면
     이 절은 통째로 잠들고 검색은 지금과 똑같이 돈다(무중단 폴백). */
  var SEM = { url: VECTORS_URL, secs: null, chunks: null, model: '', dim: 0, q: '', v: null, loading: null, err: '',
    provider: '', providerModel: '' };
  var SEM_LO = 0.55;        // 이 아래 코사인은 «같은 분야»일 뿐이라 밀지 않는다
  var SEM_HI = 0.665;       // 여기부터는 뜻이 확실히 가깝다 — 이 구간에서 0→최대로 오른다
  var SEM_W = 2.0;          // 섹터를 미는 최대 세기(×3.0 = 점수 세 배까지) — 문턱 위에서만

  /* int8(base64) → 길이 1로 맞춘 Float32Array. 미리 맞춰 두면 검색할 때 나눗셈이 없다. */
  function b64unit(s) {
    try {
      var bin = atob(String(s || '')), n = bin.length;
      if (!n) return null;
      var out = new Float32Array(n), i, x, sum = 0;
      for (i = 0; i < n; i++) { x = (bin.charCodeAt(i) << 24) >> 24; out[i] = x; sum += x * x; }
      sum = Math.sqrt(sum);
      if (!sum) return null;
      for (i = 0; i < n; i++) out[i] /= sum;
      return out;
    } catch (e) { return null; }
  }

  function loadVectors() {
    if (SEM.secs || SEM.loading) return SEM.loading || Promise.resolve(SEM);
    SEM.loading = fetch(SEM.url, { cache: 'default' })
      .then(function (r) { if (!r.ok) throw new Error('vectors ' + r.status); return r.json(); })
      .then(function (d) {
        if (!d || !d.sectors) throw new Error('vectors shape');
        SEM.model = String(d.model || '');
        SEM.dim = Number(d.dim) || 0;
        SEM.provider = String(d.provider || '');
        SEM.providerModel = String(d.provider_model || '');
        SEM.secs = {};
        Object.keys(d.sectors).forEach(function (k) { var v = b64unit(d.sectors[k]); if (v) SEM.secs[k] = v; });
        SEM.chunks = {};
        Object.keys(d.chunks || {}).forEach(function (k) { var v = b64unit(d.chunks[k]); if (v) SEM.chunks[k] = v; });
        return SEM;
      })
      .catch(function (e) { SEM.err = String(e && e.message || e); SEM.loading = null; return SEM; });
    return SEM.loading;
  }

  /* 질문 벡터를 받는다 — 부르는 쪽(경량 질의 임베딩 경로)이 있다면. 없으면 null 을 넘겨 끈다.
     두 번째 칸으로 그 벡터를 만든 모델 이름을 받아, 정적 벡터와 같은 모델일 때만 쓴다
     (다른 모델의 벡터를 섞으면 코사인이 뜻을 잃는다). */
  function setQueryVector(q, vec, model) {
    if (!vec || !vec.length) { SEM.q = ''; SEM.v = null; return false; }
    var n = 0, i;
    for (i = 0; i < vec.length; i++) n += vec[i] * vec[i];
    n = Math.sqrt(n);
    if (!n) { SEM.q = ''; SEM.v = null; return false; }
    if (SEM.dim && vec.length !== SEM.dim) { SEM.q = ''; SEM.v = null; return false; }
    if (model && SEM.model && String(model) !== SEM.model) { SEM.q = ''; SEM.v = null; return false; }
    var v = new Float32Array(vec.length);
    for (i = 0; i < vec.length; i++) v[i] = vec[i] / n;
    SEM.v = v; SEM.q = compact(String(q || ''));
    return true;
  }

  /* 섹터 하나의 뜻 가까움(코사인, -1~1). 둘 다 길이 1로 맞춰 두어 내적이 곧 코사인이다. */
  function semOf(sector) {
    if (!SEM.v || !SEM.secs) return null;
    var sv = SEM.secs[sector];
    if (!sv || sv.length !== SEM.v.length) return null;
    var dot = 0;
    for (var i = 0; i < sv.length; i++) dot += sv[i] * SEM.v[i];
    return dot;
  }

  /* 뜻이 가까운 만큼만 민다 — 문턱(LO) 아래는 1.0(그대로), 문턱 위에서 HI 까지 오르면 1+SEM_W. */
  function semBoost(sector) {
    var c = semOf(sector);
    if (c == null) return 1;
    var g = (c - SEM_LO) / (SEM_HI - SEM_LO);
    if (g <= 0) return 1;
    if (g > 1) g = 1;
    return 1 + SEM_W * g;
  }

  /* ---------- 점수 ---------- */

  /* 흔한 말(직업·상담·자료)은 가볍게, 드문 말(ㅂㄷㅊ·수습·KECO)은 무겁게 — 색인에서 몇 번 나오는지로 잰다. */
  var DFCACHE = {};
  function dfOf(t) {
    var key = String(t || '').replace(/ /g, '');
    if (DFCACHE[key] != null) return DFCACHE[key];
    var n = 0, i;
    for (i = 0; i < D.length; i++) if (D[i].nt.indexOf(key) >= 0 || D[i].nk.indexOf(key) >= 0) n++;
    for (i = 0; i < DIRROWS.length; i++) if (DIRROWS[i].nt.indexOf(key) >= 0 || DIRROWS[i].nk.indexOf(key) >= 0) n++;
    DFCACHE[key] = n;
    return n;
  }

  function weightsOf(toks) {
    var total = D.length + DIRROWS.length || 1, w = [], max = 0.001;
    for (var i = 0; i < toks.length; i++) {
      var x = 1 + Math.log(1 + total / (1 + dfOf(toks[i])));
      w.push(x);
      if (x > max) max = x;
    }
    for (var j = 0; j < w.length; j++) w[j] = 0.42 + 0.58 * (w[j] / max);
    return w;
  }

  /* 왜 이 자료가 떴는지 — 화면에 그대로 적는 짧은 이름표. */
  var WHY = { same: '이름이 같음', prefix: '이름 앞부분', name: '이름에 있음', key: '찾기 낱말', body: '본문', cho: '초성',
    alias: '별칭', brand: '대표 브랜드', industry: '업종', product: '제품·서비스' };

  /* 반환값 {s:점수, why:근거 이름표, mw:걸린 낱말} — 근거를 같이 돌려줘 화면이 «왜 떴는지»를 적는다. */
  function scoreFields(nt, nk, nx, cs, ck, toks, phrase, isDir, w) {
    var s = 0, hit = 0, why = '', mw = '';
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      var got = 0, wy = '';
      if (nt.indexOf(t) >= 0) {
        got = nt === t ? 12 : nt.indexOf(t) === 0 ? 10 : 7.5;
        wy = nt === t ? WHY.same : nt.indexOf(t) === 0 ? WHY.prefix : WHY.name;
      } else if (nk && nk.indexOf(t) >= 0) { got = 5.5; wy = WHY.key; }
      else if (nx && nx.indexOf(t) >= 0) { got = 2.2; wy = WHY.body; }
      else if (t.length >= 2 && nt.indexOf(t.slice(0, 2)) >= 0) { got = 1.6; wy = WHY.name; }
      if (got) { s += got * (w ? w[i] : 1); hit++; if (!why) { why = wy; mw = t; } continue; }
      /* 초성: 「ㅂㄷㅊ」로 반도체를, 「공ㄱㅊ」처럼 섞인 입력도 받는다 */
      /* 초성 검색은 사용자가 실제로 초성(ㄱ·ㅊ 같은 자모)을 쳤을 때만 — 일반 낱말을 초성으로 바꿔
         맞추면 「번아웃」이 「바이오」와 걸리는 식의 오탐이 난다. */
      var ct = /[ㄱ-ㅎ]/.test(t) ? toChoseong(t) : '';
      if (ct && ct.length >= 2) {
        if (cs.indexOf(ct) >= 0) { s += 6.5 * (w ? w[i] : 1); hit++; if (!why) { why = WHY.cho; mw = t; } }
        else if (ck && ck.indexOf(ct) >= 0) { s += 4.5 * (w ? w[i] : 1); hit++; if (!why) { why = WHY.cho; mw = t; } }
      }
    }
    if (phrase && nt.indexOf(phrase) >= 0) { s += 9; if (!why) { why = WHY.same; mw = phrase; } }
    if (!hit) return { s: 0, why: '', mw: '' };
    var cov = hit / Math.max(1, toks.length);
    s *= 0.5 + 0.5 * cov;
    if (isDir) s *= 0.9;   // 이름 한 줄짜리 색인은 문서보다 살짝 아래로
    return { s: s, why: why, mw: mw };
  }

  /* 기업 한 곳 — 이름·별칭·업종·대표 제품 순으로 본다.
     이름이 같거나 부르는 별칭이 같으면(해커스·삼전·파바) 섹터 문보다도 위로 올린다. */
  function scoreCompany(c, toks, phrase, w) {
    var s = 0, hit = 0, why = '', mw = '';
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i], got = 0, wy = '', m = '';
      if (/[ㄱ-ㅎ]/.test(t)) {
        /* 초성은 «앞머리»만 본다 — 『ㅎㅋㅅ』이 한국능률협회컨설팅까지 끌어오면 안 된다. */
        var ct = toChoseong(t);
        if (ct.length >= 2 && c.cs.indexOf(ct) === 0) { got = 11; wy = WHY.cho; m = t; }
        else if (ct.length >= 2) {
          for (var z = 0; z < c.cas.length; z++) {
            if (c.cas[z].indexOf(ct) === 0) { got = 10; wy = WHY.cho + ' · ' + WHY.alias; m = c.al[z]; break; }
          }
        }
      } else if (c.nt === t) { got = 26; wy = WHY.same; m = t; }
      else if (c.nt.indexOf(t) === 0) { got = 16; wy = WHY.prefix; m = t; }
      else if (c.nt.indexOf(t) >= 0) { got = 9; wy = WHY.name; m = t; }
      if (!got) {
        var best = 0, bi = -1;
        for (var j = 0; j < c.na.length; j++) {
          var a = c.na[j];
          if (!a) continue;
          if (a === t) { best = 24; bi = j; break; }
          if (a.indexOf(t) === 0) { best = Math.max(best, 15); bi = j; }
          else if (a.indexOf(t) > 0) { best = Math.max(best, 8); bi = j; }
        }
        if (best) { got = best; wy = WHY.alias; m = bi >= 0 ? c.al[bi] : t; }
      }
      if (!got && c.nk && c.nk.indexOf(t) >= 0) { got = 5; wy = WHY.brand; m = t; }
      if (!got && c.ni && c.ni.indexOf(t) >= 0) { got = 4; wy = WHY.industry; m = t; }
      if (got) { s += got * (w ? w[i] : 1); hit++; if (!why) { why = wy; mw = m; } }
    }
    var exact = false;
    if (phrase && phrase.length >= 3) {
      if (c.nt === phrase) { s += 14; exact = true; }
      else if (c.nt.indexOf(phrase) >= 0) s += 6;
    }
    if (!hit) return { s: 0, why: '', mw: '' };
    var cov = hit / Math.max(1, toks.length);
    s *= 0.55 + 0.45 * cov;
    if (c.emp) s += Math.log10(1 + c.emp) * 0.35;   // 이름값이 비기면 큰 기관이 위로(아주 살짝)
    return { s: s, why: why, mw: mw, exact: exact };
  }

  var SITU = /(내담자|내담|고객|학생|분이|분은|사람이|친구가|동생이|엄마|아빠|와이프|남편|저는|제가|저희|상담|사례|상황|고민|힘들|막막|모르겠|어떡|어떻게 해|뭐부터)/;

  /* 이 문장을 어떻게 읽었는지 — 화면에 낱말 칩으로 보여 준다. */
  function analyze(q) {
    var toks = tokens(q), added = [], seen = {};
    toks.forEach(function (t) { seen[t] = 1; });
    function add(w, why) {
      w = norm(w);
      if (!w || seen[w]) return;
      if (!dfOf(w)) return;          // 색인에 없는 말은 더하지 않는다(순위만 흔든다)
      seen[w] = 1; added.push({ word: w, why: why });
    }
    var nq = norm(q);
    /* 초성 별칭 */
    toks.forEach(function (t) {
      if (CHO_ALIAS[t]) CHO_ALIAS[t].forEach(function (w) { add(w, '초성'); });
    });
    /* 구어체·동의어 */
    SYN.forEach(function (g) {
      if (!g.k.some(function (w) { return nq.indexOf(norm(w)) >= 0; })) return;
      g.t.forEach(function (w) { add(w, '비슷한 말'); });
    });
    /* 현장 약어·쓰다 만 줄임말 → 정식 용어 (선참조 지도 dict) */
    var dh = dictAll(toks);
    /* 동의어 사전 — 문장 전체와 대조해 걸린 항목을 보탠다(낱말 대조로 이미 걸린 것은 빼고). */
    var seenC = {};
    dh.forEach(function (d) { seenC[d.c] = 1; });
    dh = dh.concat(synPhrase(nq, seenC));
    dh.forEach(function (d) {
      var q = String(d.q || '').replace(/ /g, '');
      var canon = norm(d.c).replace(/ /g, '');
      var isAliasQuery = q !== canon;      // 사용자가 별칭(경단녀·니트)을 쳤다
      var canonAdded = !isAliasQuery;     // 정식 용어를 직접 쳤으면 있는 셈
      var forms = [d.c].concat(d.a || []);
      /* 쓰다 만 앞부분·줄임말(kind≠same)은 정식 용어 하나만 더한다 — 「경력」이 「경력단절여성」을
         끌어오는 것은 받아 주되, 그 낱말로 섹터를 세게 밀지는 않는다(아래 syn 은 same 만). */
      var n = 0, maxForms = d.kind === 'same' ? 3 : 1;
      for (var i = 0; i < forms.length && n < maxForms; i++) {
        var f = norm(forms[i]).replace(/ /g, '');
        if (!f || f === q) continue;
        /* 별칭을 쳤고 정식 용어가 색인에 있으면 그것만 더한다(철자만 다른 별칭은 뺀다).
           정식 용어가 색인에 없으면 별칭 중 색인에 있는 것으로 잇는다(니트 → NEET). */
        if (isAliasQuery && i > 0 && canonAdded) continue;
        if (i > 0 && f.indexOf(q) >= 0 && f.length > q.length) continue;
        var before = added.length;
        add(forms[i], '약어');
        if (added.length > before) { n++; if (i === 0) canonAdded = true; }
      }
    });
    var situation = SITU.test(nq) && (toks.length >= 2 || added.length > 0);
    /* 동의어 사전(2순위) — 정식 용어만으로는 색인에 닿지 않는 말을 표준 낱말로 잇는다.
       예: 「3.3%」 → 프리랜서·위장도급, 「MES」 → 생산관리시스템. p 는 그 섹터를 미는 세기다. */
    var syn = [];
    dh.forEach(function (d) {
      var p = Number(d.p) || 0;
      (d.t || []).forEach(function (w) { add(w, '동의어'); });
      if (p > 1 && d.kind === 'same' && (d.s || []).length) syn.push({ c: d.c, s: d.s.slice(0, 3), ps: (d.ps || []).slice(0, 3), p: p, q: d.q || '' });
    });
    /* 초성 별칭이 있으면 초성 자체는 점수에서 뺀다(ㄱㅊㅈ → 공기업·공공기관).
       짧은 현장말(경단·니트·실급)도 같은 이유로 뺀다 — 그 글자만으로는 엉뚱한 이름에 걸린다
       (예: 니트 → 코오롱베니트). 펼친 말이 있을 때만 뺴고, 없으면 그대로 쓴다. */
    var drop = {};
    if (added.length) {
      dh.forEach(function (d) {
        var q = String(d.q || '').replace(/ /g, '');
        if (d.kind === 'same' && q.length <= 2 && norm(d.c).replace(/ /g, '') !== q) drop[d.q] = 1;
      });
    }
    var strong = toks.filter(function (t) {
      if (CHO_ALIAS[t] && /^[ㄱ-ㅎ]+$/.test(t)) return false;
      return !drop[t];
    });
    return { tokens: toks, added: added, dict: dh, syn: syn, situation: situation, dropped: Object.keys(drop),
             all: strong.concat(added.map(function (a) { return a.word; })) };
  }

  /* ---------- 선참조: 질문 → 먼저 볼 섹터 ----------
     색인 전체를 뒤지기 전에 작은 지도만으로 후보 섹터를 좁힌다.
     약어(경단·국취)나 섹터 이름이 걸리면 그 섹터를 앞에 두고, 추측이 약하면 빈 손으로 돌아온다. */
  function route(q, opt) {
    opt = opt || {};
    if (!PREF) return [];
    var nq = norm(q);
    if (!nq) return [];
    var toks = tokens(q), sc = {}, why = {};
    function bump(id, w, label) {
      if (!id) return;
      sc[id] = (sc[id] || 0) + w;
      if (label) {
        var arr = why[id] || (why[id] = []);
        if (arr.indexOf(label) < 0 && arr.length < 4) arr.push(label);
      }
    }
    dictAll(toks).forEach(function (d) {
      var base = d.kind === 'part' ? 2 : 3;
      var pin = Number(d.p) || 0;
      /* 사전에 적힌 차례가 곧 우선순위 — 첫 자리에 적힌 섹터부터 앞으로(종전 그대로). */
      (d.s || []).forEach(function (id, i) {
        bump(id, Math.max(1.6, base - i * 0.45), d.c);
      });
      /* 동의어 사전은 «미는 세기»만 보탠다 — 차례(ps)는 검색의 섹터 핀에만 쓴다.
         이렇게 해야 약어 사전이 이미 정해 둔 선참조 순위를 흔들지 않는다. */
      if (pin > 1) (d.ps || []).slice(0, 2).forEach(function (id, i) {
        bump(id, Math.max(0.6, (pin - 1) * (i === 0 ? 1.4 : 0.8)), d.c);
      });
    });
    var terms = PREF.terms || {};
    Object.keys(terms).forEach(function (k) {
      if (k.length < 2 || nq.indexOf(norm(k)) < 0) return;
      terms[k].forEach(function (id) { bump(id, 1.2, k); });
    });
    var secs = PREF.sectors || [], byId = {};
    secs.forEach(function (s) { byId[s.id] = s; });
    var flat = nq.replace(/ /g, '');
    secs.forEach(function (s) {
      var t = compact(s.title);
      if (t && flat.indexOf(t) >= 0) bump(s.id, 4, s.title);
      for (var j = 0; j < toks.length; j++) {
        if (toks[j].length >= 2 && t.indexOf(compact(toks[j])) >= 0) { bump(s.id, 1.5, ''); break; }
      }
    });
    var out = [];
    Object.keys(sc).forEach(function (id) {
      if (!byId[id] || sc[id] < 1.2) return;
      out.push({ id: id, no: byId[id].no || '', title: byId[id].title, url: byId[id].url,
                 desc: byId[id].d || '', score: sc[id], why: why[id] || [] });
    });
    out.sort(function (x, y) { return y.score - x.score; });
    return out.slice(0, opt.limit || 3);
  }

  /* ---------- 이어지는 질문의 맥락 (AUP-8, 2026-11-29) ----------
     «최저임금 시급이 얼마예요?» 다음의 «그럼 하루 8시간이면요?»는 그 문장만으로는
     무엇을 묻는지 모른다. 앞 턴의 ① 섹터(그 주제가 있던 자리)와 ② 주제어를 조금만 실어
     검색이 «같은 자리»를 이어 보게 한다. 규칙만 쓴다(모델·네트워크 없음).

     지키는 선
       · 이어지는 질문일 때만 — 문장이 짧고(26자 이내) 앞을 가리키는 말(그럼·이거·그 중에)이나
         꼬리(«~은요?»)가 있을 때. 제 주제가 뚜렷한 긴 문장은 건드리지 않는다(주제 전환 보호).
       · 앞 턴 말은 «보탬»일 뿐이다 — 사용자가 이번에 쓴 말보다 낮은 무게(×0.62)로 더한다.
       · 앞 턴 섹터는 순위만 살짝 민다(최대 ×1.2) — 다른 섹터를 밀어내지 않는다. */
  var CTX_LEAD = /^(그럼|그러면|그렇다면|그럼요|그러니까|그런데|근데|그리고|그래서|그건|그거|그게|그걸|그거는|그건요|이건|이거|이게|이걸|저건|저거|거기|거기서|그때|그\s*경우|그\s*다음|그\s*중에?|그\s*중에서|또|아\s*그럼|아니면)(\s|,|$)/;
  var CTX_POINT = /(그거|그건|그게|이거|이건|이게|거기|그\s*경우|그\s*제도|그\s*검사|위에서|아까|그\s*중에)/;
  var CTX_TAIL = /(은요|는요|이면요|면요|라면요|엔요|에선요|에서는요|도요|달라져요|달라지나요|달라지죠|바뀌나요|바뀌어요|어떻게\s*돼요|어떻게\s*되나요|되나요|돼요|가능해요|가능한가요)\s*[?？.!]*$/;

  function followCtx(q, ctx) {
    if (!ctx || !ctx.length) return null;
    var list = [];
    for (var i = 0; i < ctx.length; i++) { var p = String(ctx[i] == null ? '' : ctx[i]).trim(); if (p) list.push(p); }
    list = list.slice(-2);
    if (!list.length) return null;
    var raw = String(q == null ? '' : q).trim();
    var nq = norm(raw), flat = nq.replace(/ /g, '');
    var follow = CTX_LEAD.test(raw) || (flat.length <= 26 && (CTX_POINT.test(raw) || CTX_TAIL.test(raw)));
    if (!follow) return null;
    var last = list[list.length - 1], words = [], seen = {};
    tokens(last).forEach(function (t) {
      if (t.length < 2 || t.length > 12 || seen[t] || nq.indexOf(t) >= 0 || STOP[t]) return;
      seen[t] = 1; words.push(t);
    });
    var secs = {};
    route(last, { limit: 3 }).forEach(function (r, k) {
      secs[r.id] = Math.max(secs[r.id] || 1, 1.2 - k * 0.04);
    });
    if (!words.length && !Object.keys(secs).length) return null;
    return { words: words.slice(-3), sectors: secs, from: last };
  }

  /* ---------- AUP-9 2단계 재정렬 — «자료의 성격»을 보고 순위를 고친다 (2026-11-29)
     1단계는 낱말이 겹친 만큼 점수를 준다. 그 점수만으로는 성격이 다른 자료가 1순위에 서는 일이 있다.
       · 번역기(5,020개 낱말) — 문장형 질문에도 그 낱말 하나가 제목과 같아 1위가 된다
       · 기업 명함첩(9,137곳) — «서울»·«하루» 같은 흔한 말이 이름 앞머리에 걸려 1위가 된다
       · 면접 질문 덱 — «질문»이라는 말만으로 면접 질문 한 줄이 1위가 된다
     그래서 1단계 상위 후보(30건)만 다시 줄 세운다. 2단계는 «무엇을 묻는 질문인가»를 보고
     그 성격의 자료가 아니면 내린다(지우지 않는다 — 자리는 남기고 순서만 바꾼다).
     새 낱말·자료를 더하지 않으므로 없는 근거를 만들지 않는다. */
  var ROLE = { tr: 0.8, co: 0.7, iv: 0.85 };
  function intentOf(q) {
    var f = compact(q), len = f.length;
    return {
      len: len,
      term: /(무슨 ?뜻|뜻이|뜻은|뜻인가|라는 ?말|이라고|용어|약자|줄임말|뭐라고 ?부|어떤 ?산업|무슨 ?산업|업종)/.test(f),
      dir: /(기업|회사|공기업|대기업|중견|본사|사업장|매출|직원 ?수|연봉|채용|구인|공고|명함)/.test(f),
      iv: /(면접|자소서|자기 ?소개|지원 ?동기|질문|답변|꼬리 ?질문)/.test(f)
    };
  }
  function headerRole(list, intent) {
    for (var i = 0; i < list.length; i++) {
      var it = list[i].d, f = roleFactor(it, intent);
      if (f !== 1) list[i].s *= f;
    }
  }
  /* 후보 하나의 «성격 보정» — 1이면 그대로, 1보다 작으면 내린다. */
  function roleFactor(it, intent) {
    var sid = it.sector || '', id = String(it.id || '');
    if (id.indexOf('sector:') === 0) return 1;                  // 섹터의 «문»은 늘 그대로
    if (sid === 'translator' && !intent.term && intent.len > 14) return ROLE.tr;
    if (sid === 'company' && it.exact !== true && !intent.dir) return ROLE.co;
    if (sid === 'interview' && !intent.iv) return ROLE.iv;
    return 1;
  }

  var CURQ = '';      // 지금 검색어 — 결과 주소에 실어 보낼 때 쓴다(toResult)

  /* ---------- 미매칭 의심 질의 — 이 기기 안 기록 (MLC 급식, 2026-11-22) ----------
     찾았는데 결과가 비었거나 약했던 질의를 **익명으로 이 기기에만** 남긴다. 목적은 하나다 —
     사람이 무엇을 찾다가 돌아섰는지 모아, MLC 자가질문 파이프라인이 다음 빈틈을 스스로 묻게 하는 것
     (`ops/scripts/mlc_gap_feed.py` 가 이 기록을 읽어 빈틈 후보 질문으로 바꾼다).

     · 네트워크로 보내지 않는다 — 이 절에는 fetch 가 없다. 기기 밖으로 나가는 요청 0.
     · 개인정보로 보이는 입력은 애초에 담지 않는다(전화·주민등록·메일·네 자리 이상 숫자·「김씨」).
       걸러진 질의는 내용 없이 버린다.
     · 정크 필터 규칙은 ops/scripts/mlc_gap_feed.py 와 짝이다 — ops/tests 가 둘을 맞대어 본다.
     · 마이덱 행동 기록(live.js)과 같은 방식: sessionStorage 의 세션 이름 + localStorage 고리 40개, 7일.
     · 신호 셋: zero(결과 0건) · weak(첫 결과 점수가 약함) · dim(애매 — «누르지 않고 떠났을 때»만 남긴다).
     · 끄고 싶으면 localStorage 에 jc-mlc-unmatched-off=1 을 두거나 브라우저 데이터를 지우면 된다. */
  var GAP = {
    key: 'jc-mlc-unmatched-v1', schema: 'witw-mlc-unmatched/1.0.0',
    max: 40, ttl: 7 * 24 * 3600 * 1000, weak: 8, unsure: 14, wait: 900,
    timer: 0, pending: null, held: null, watch: null, armed: false
  };
  var GAP_JUNK = /^(asdf|qwer|zxcv|test|qwerty|asdfasdf|1234|12345|abcd+|ㅁㄴㅇㄹ|ㅂㅈㄷㄱ|ㅋㅋ+|ㅎㅎ+|ㅇㅇ+|ㄱㄱ+)$/i;
  var GAP_BAD = /(씨발|시발|ㅅㅂ|개새끼|병신|좆|야동|카지노|바카라|도박|대출광고)/;
  var GAP_PII = [
    /\d{6}\s?-?\s?\d{7}/,                                        /* 주민등록번호 */
    /\b0\d{1,2}\s?-?\s?\d{3,4}\s?-?\s?\d{4}\b/,                  /* 전화번호 */
    /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,             /* 메일 */
    /\d{5,}/,                                                     /* 다섯 자리 이상 숫자(계좌·사번) */
    /\b(?!(?:19|20)\d{2}\b)\d{4}\b/,                              /* 생년이 아닌 네 자리 숫자 */
    /(계좌|카드번호|비밀번호|주민등록|여권번호|인적사항)/,
    /[가-힣](?:씨|님)(?![가-힣])/                                   /* 「김씨」처럼 이름을 붙여 부른 말 */
  ];

  /* 통과 여부와 이유 — 화면 어디에도 보이지 않는다(기록 판단에만 쓴다).
     개인정보를 도배 검사보다 먼저 본다 — 숫자만 늘어놓은 전화번호도 «도배»가 아니라 «개인정보»다
     (ops/scripts/mlc_gap_feed.py 의 guard 와 같은 차례). */
  function gapCheck(q) {
    var s = String(q == null ? '' : q).replace(/\s+/g, ' ').trim();
    if (s.length < 2) return { ok: false, why: 'short' };
    if (s.length > 120) return { ok: false, why: 'long' };
    for (var i = 0; i < GAP_PII.length; i++) if (GAP_PII[i].test(s)) return { ok: false, why: 'pii' };
    if (!/[가-힣a-zA-Z0-9]{2}/.test(s)) return { ok: false, why: 'junk' };
    var flat = compact(s);
    if (!flat) return { ok: false, why: 'blank' };
    if (/^(.)\1+$/.test(flat)) return { ok: false, why: 'repeat' };
    if (GAP_JUNK.test(flat)) return { ok: false, why: 'junk' };
    if (/^[\d\s\-+().]+$/.test(s)) return { ok: false, why: 'digits' };
    if (/^(https?:|www\.)/i.test(s)) return { ok: false, why: 'url' };
    var words = norm(s).split(' ');
    if (words.length >= 3 && new RegExp('^(.)\\1*$').test(words.join(''))) return { ok: false, why: 'repeat' };
    if (GAP_BAD.test(norm(s))) return { ok: false, why: 'spam' };
    return { ok: true, why: '', q: s.slice(0, 80) };
  }

  function gapOff() {
    try { if (navigator && navigator.doNotTrack === '1') return true; } catch (e) {}
    try { if (window.localStorage.getItem('jc-mlc-unmatched-off') === '1') return true; } catch (e) {}
    return false;
  }
  function gapSid() {
    try {
      var s = window.sessionStorage.getItem('jc-mlc-sid');
      if (!s) { s = 's-' + Math.random().toString(36).slice(2, 8); window.sessionStorage.setItem('jc-mlc-sid', s); }
      return s;
    } catch (e) { return 'mem'; }
  }
  function gapPath() {
    try { return String(location.pathname || '/').slice(0, 40); } catch (e) { return ''; }
  }
  function gapRead() {
    try { var j = JSON.parse(window.localStorage.getItem(GAP.key) || '[]'); return Array.isArray(j) ? j : []; } catch (e) { return []; }
  }
  function gapPrune(list) {
    var cut = Date.now() - GAP.ttl;
    return (list || []).filter(function (e) {
      var t = Date.parse(e && e.at);
      return !isNaN(t) && t >= cut;
    }).slice(-GAP.max);
  }
  function gapWrite(list) {
    try { window.localStorage.setItem(GAP.key, JSON.stringify(gapPrune(list))); } catch (e) {}
  }
  /* 같은 질의가 12시간 안에 또 나오면 새 줄을 만들지 않고 횟수를 올린다. */
  function gapStore(rec, left) {
    if (!rec) return null;
    delete rec.urls;
    var list = gapRead(), now = Date.parse(rec.at) || Date.now();
    for (var i = list.length - 1; i >= 0; i--) {
      var e = list[i];
      if (!e || compact(e.q) !== compact(rec.q) || e.signal !== rec.signal) continue;
      if (Math.abs((Date.parse(e.at) || 0) - now) > 12 * 3600 * 1000) continue;
      e.count = (Number(e.count) || 1) + 1;
      e.at = rec.at; e.top = rec.top; e.n = rec.n;
      if (left) e.left = true;
      gapWrite(list);
      return e;
    }
    rec.count = 1;
    rec.left = !!left;
    list.push(rec);
    gapWrite(list);
    return rec;
  }
  function gapWatchUrl(rec) {
    return compact(rec.q) + '|' + rec.signal;
  }
  /* 지금 결과가 «빈틈일 만한가» — 결과가 없거나 첫 점수가 문턱 아래일 때만 후보로 삼는다. */
  function gapCandidate(q, res) {
    var chk = gapCheck(q);
    if (!chk.ok) return null;
    /* 자료실 범위 밖 질의(주가·코드·날씨 …)는 빈틈이 아니다 — 자가질문 재료로 넘기지 않는다(assistant/scope.js). */
    try { if (window.JCAssistScope && window.JCAssistScope.check(chk.q).verdict === 'off') return null; } catch (e) {}
    /* 지침을 흔들려는 질의(주입·탈옥)도 빈틈이 아니다(assistant/guard.js). */
    try { if (window.JCAssistGuard && window.JCAssistGuard.check(chk.q).verdict !== 'clean') return null; } catch (e) {}
    var list = res || [], top = list.length ? (Number(list[0].score) || 0) : 0;
    var signal = list.length ? (top < GAP.weak ? 'weak' : (top < GAP.unsure ? 'dim' : '')) : 'zero';
    if (!signal) return null;
    var toks = tokens(chk.q), unknown = 0;
    for (var i = 0; i < toks.length; i++) if (!dfOf(toks[i])) unknown++;
    var sectors = [];
    list.slice(0, 3).forEach(function (r) { if (r && r.sector && sectors.indexOf(r.sector) < 0) sectors.push(r.sector); });
    return {
      schema: GAP.schema, at: new Date().toISOString(), sid: gapSid(), src: gapPath(),
      q: chk.q, signal: signal, n: list.length, top: Math.round(top * 10) / 10, unk: unknown,
      sectors: sectors, picked: false,
      urls: list.slice(0, 5).map(function (r) { return r.url; }).filter(function (u) { return !!u; })
    };
  }
  /* 검색이 잠잠해진 뒤(900ms) 한 번만 판단한다 — 타자 중간의 글자마다 줄이 쌓이지 않게. */
  function gapWatch(q, res) {
    if (gapOff()) return;
    gapArm();
    if (GAP.held) { gapStore(GAP.held, true); GAP.held = null; }   /* 앞 질의를 두고 다시 쳤다 */
    var rec = null;
    try { rec = gapCandidate(q, res); } catch (e) { rec = null; }
    clearTimeout(GAP.timer);
    GAP.pending = rec;
    if (!rec) return;
    GAP.timer = setTimeout(function () {
      var held = GAP.pending;
      GAP.pending = null;
      if (!held) return;
      if (held.signal === 'dim') { GAP.held = held; return; }   /* 약한 정도는 «떠난 뒤»에만 남긴다 */
      var urls = held.urls;
      var stored = gapStore(held, false);
      GAP.watch = { key: gapWatchUrl(stored || held), urls: urls || [], keys: gapKeys(urls), picked: false };
    }, GAP.wait);
  }
  /* 떠났는가 — 화면이 가려지거나 닫힐 때, 아직 안 담긴 질의를 «이탈»로 남긴다. */
  function gapLeave() {
    if (GAP.pending) {
      var pending = GAP.pending;
      GAP.pending = null;
      clearTimeout(GAP.timer);
      if (pending.signal === 'dim') { GAP.held = pending; }
      else {
        var urls = pending.urls;
        var stored = gapStore(pending, true);
        GAP.watch = { key: gapWatchUrl(stored || pending), urls: urls || [], keys: gapKeys(urls), picked: false };
      }
    }
    if (GAP.held) { gapStore(GAP.held, true); GAP.held = null; }
    if (GAP.watch && !GAP.watch.picked) {
      var list = gapRead();
      for (var i = list.length - 1; i >= 0; i--) {
        if (list[i] && gapWatchUrl(list[i]) === GAP.watch.key) { list[i].left = true; break; }
      }
      gapWrite(list);
    }
  }
  /* ---------- 눌러서 들어갔는가 ----------
     결과 주소(상위 5건)와 «고른 곳»의 주소를 풀어서 견준다. 누른 질의는 빈틈이 아니다.
     · 링크(<a href>·<area href>) 안쪽 글자·아이콘을 눌러도 그 링크로 올라가 견준다.
     · 링크 아닌 결과 고르기 단추·카드 — [data-gap-pick] 표시(값이 주소, 없으면 data-url·data-href·href).
     · 비서 답변의 「첫 자료 바로 열기」 단추(.jca-open)는 바로 위 근거 목록의 첫 링크와 같은 곳으로 간다.
     · 자바스크립트로 옮기는 선택(대문 빠른 검색의 Enter → go(), 위 단추 → openRef())은
       Navigation API 의 navigate 이벤트가 옮겨 가는 주소(destination.url)를 알려 준다.
     · 주소는 글자 포함(href 가 결과 주소 안에 있나)이 아니라 **풀어서** 견준다 — 「법전」 같은
       일반 링크(/law/)가 결과(/law/#law=…)로 세어지거나 href="#" 단추가 결과로 세어지지 않게.
     · 900ms 안에 눌러 아직 담기 전(pending·held)인 질의도 고른 것이면 아예 담지 않는다. */
  function gapUrlBase() {
    try {
      var b = String(window.JCA_BASE || '');
      if (b) return new URL(b, location.href).href;
      return new URL('./', location.href).href;
    } catch (e) { return ''; }
  }
  function gapNormPath(p) {
    p = String(p || '/').replace(/\/index\.html?$/i, '/');
    if (p.charAt(0) !== '/') p = '/' + p;
    if (p.length > 1 && p.charAt(p.length - 1) !== '/' && p.indexOf('.', p.lastIndexOf('/')) < 0) p += '/';
    return p;
  }
  function gapUrlKey(u, base) {
    var s = String(u == null ? '' : u).trim();
    if (!s || s === '#' || /^javascript:/i.test(s)) return '';
    try {
      var a = new URL(s, base || undefined);
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return '';
      return a.origin + gapNormPath(a.pathname) + a.search + a.hash;
    } catch (e) { return ''; }
  }
  /* 결과 주소 — 자료실 뿌리(JCA_BASE) 기준으로 풀어 둔다. */
  function gapKeys(urls) {
    var base = gapUrlBase(), out = [];
    (urls || []).forEach(function (u) {
      var k = gapUrlKey(u, base);
      if (k && out.indexOf(k) < 0) out.push(k);
    });
    return out;
  }
  /* 누른 링크 — 뿌리 기준과 지금 문서 기준 둘 다 풀어 본다
     (#law=… 같은 같은 문서 안 해시 링크, ../law/… 같은 상대 링크가 둘 다 있다). */
  function gapClickKeys(href) {
    var out = [], k = gapUrlKey(href, gapUrlBase());
    if (k) out.push(k);
    try {
      var doc = String(location.href || '').replace(/#.*$/, '');
      if (doc) { var k2 = gapUrlKey(href, doc); if (k2 && out.indexOf(k2) < 0) out.push(k2); }
    } catch (e) {}
    return out;
  }
  function gapSplitKey(k) {
    var h = k.indexOf('#'), hash = h >= 0 ? k.slice(h) : '';
    var body = h >= 0 ? k.slice(0, h) : k;
    var q = body.indexOf('?'), search = q >= 0 ? body.slice(q) : '';
    if (q >= 0) body = body.slice(0, q);
    return { path: body, search: search, hash: hash };
  }
  function gapSameUrl(a, b) {
    if (a === b) return true;
    var pa = gapSplitKey(a), pb = gapSplitKey(b);
    if (pa.path !== pb.path || pa.hash !== pb.hash) return false;
    if (pa.search === pb.search) return true;
    /* 결과 주소에 없던 ?q= 를 화면(마이덱 등)이 덧붙인 경우만 같은 곳으로 본다 */
    return !pa.search && pb.search.indexOf('?q=') === 0;
  }
  function gapHitKeys(keys, href) {
    if (!keys || !keys.length) return false;
    var cands = gapClickKeys(href);
    if (!cands.length) return false;
    for (var i = 0; i < keys.length; i++) {
      for (var j = 0; j < cands.length; j++) if (gapSameUrl(keys[i], cands[j])) return true;
    }
    return false;
  }
  function gapMarkPicked(key) {
    var list = gapRead();
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i] && gapWatchUrl(list[i]) === key) { list[i].picked = true; list[i].left = false; break; }
    }
    gapWrite(list);
  }
  /* 하나의 주소를 «결과 고르기»로 센다 — 지켜보는 질의(watch)·담기 전(pending)·어중간(held) 차례. */
  function gapPickUrl(href) {
    var hit = false;
    if (GAP.watch && !GAP.watch.picked && gapHitKeys(GAP.watch.keys, href)) {
      GAP.watch.picked = true;
      gapMarkPicked(GAP.watch.key);
      hit = true;
    }
    if (GAP.pending && gapHitKeys(gapKeys(GAP.pending.urls), href)) {
      clearTimeout(GAP.timer);
      var rec = GAP.pending;
      GAP.pending = null;
      gapMarkPicked(gapWatchUrl(rec));           /* 같은 질의가 이미 담겨 있으면 그 줄도 */
      hit = true;
    }
    if (GAP.held && gapHitKeys(gapKeys(GAP.held.urls), href)) {
      var hrec = GAP.held;
      GAP.held = null;                           /* 떠날 때 «이탈»로 담기 전에 지운다 */
      gapMarkPicked(gapWatchUrl(hrec));
      hit = true;
    }
    return hit;
  }
  function gapPicked(e) {
    if (!GAP.watch && !GAP.pending && !GAP.held) return;
    if (e && e.type === 'auxclick' && e.button !== 1) return;   /* 가운데 단추(새 탭)만 */
    var node = e && e.target;
    if (node && node.nodeType === 3) node = node.parentNode;
    if (!node || !node.closest) return;
    /* 1) 화면이 결과 고르기로 표시해 둔 것 — data-gap-pick (값이 주소, 없으면 data-url·data-href·href) */
    var pick = node.closest('[data-gap-pick]');
    if (pick) {
      var pu = pick.getAttribute('data-gap-pick');
      if (!pu || pu === '1' || pu === 'true') pu = pick.getAttribute('data-url') || pick.getAttribute('data-href') || pick.getAttribute('href') || '';
      if (pu && gapPickUrl(pu)) return;
    }
    /* 2) 비서 답변의 「첫 자료 바로 열기」 단추 — 위 근거 목록(.jca-refs)의 첫 링크와 같은 곳으로 간다 */
    var open = node.closest('.jca-open');
    if (open) {
      var box = open.closest('.jca-a') || open.parentNode;
      var first = box && box.querySelector ? box.querySelector('.jca-refs a[href]') : null;
      if (first && gapPickUrl(first.getAttribute('href'))) return;
    }
    /* 3) 결과 링크 — 안쪽 글자·아이콘을 눌러도 <a href>·<area href> 로 올라간다 */
    var a = node.closest('a[href], area[href]');
    if (!a) return;
    var href = String(a.getAttribute('href') || '');
    if (!href || href === '#' || /^\s*javascript:/i.test(href)) return;
    gapPickUrl(href);
  }
  /* 자바스크립트로 화면을 옮기는 선택 — 대문 빠른 검색의 Enter(go()), 「첫 자료 바로 열기」(openRef()) 등.
     링크 클릭은 gapPicked 가 먼저 보므로, sourceElement 가 링크면 건너뛴다. */
  function gapNavigated(e) {
    if (!GAP.watch && !GAP.pending && !GAP.held) return;
    var type = e && e.navigationType;
    if (type === 'reload' || type === 'traverse') return;
    var src = e && e.sourceElement;
    if (src && src.closest && src.closest('a[href], area[href]')) return;
    var dest = e && e.destination && e.destination.url;
    if (dest) gapPickUrl(dest);
  }
  function gapArm() {
    if (GAP.armed || typeof document === 'undefined' || !document.addEventListener) return;
    GAP.armed = true;
    document.addEventListener('click', gapPicked, true);
    document.addEventListener('auxclick', gapPicked, true);
    try {
      if (window.navigation && window.navigation.addEventListener) {
        window.navigation.addEventListener('navigate', gapNavigated);
      }
    } catch (e) {}
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'hidden') gapLeave();
    });
    if (window.addEventListener) window.addEventListener('pagehide', gapLeave);
  }

  function search(q, opt) {
    opt = opt || {};
    if (!S.ready) return [];
    CURQ = String(q || '');
    var a = analyze(q);
    var all = a.all;
    var phrase = compact(q);
    /* 이어지는 질문이면 앞 턴의 주제어를 조금 보탠다 — 빈 검색(«하한액은요?»)도 여기서 살아난다. */
    var fc = followCtx(q, opt.ctx);
    if (fc && fc.words.length) {
      var has = {};
      for (var ai = 0; ai < all.length; ai++) has[all[ai]] = 1;
      fc.words.forEach(function (w0) { if (!has[w0]) { all.push(w0); has[w0] = 1; } });
    }
    if (!all.length) { gapWatch(q, []); return []; }
    var boost = {}, nq = norm(q);
    SYN.forEach(function (g) {
      if (!g.k.some(function (w) { return nq.indexOf(norm(w)) >= 0; })) return;
      Object.keys(g.s || {}).forEach(function (k) { boost[k] = Math.max(boost[k] || 1, g.s[k]); });
    });
    /* 동의어 사전의 «미는 세기» — 그 말이 질문에 있으면 적힌 섹터를 세게 민다.
       첫 섹터는 p, 다음은 조금씩 약하게. 1.9 를 넘기지 않는다(한 낱말이 판을 다 덮지 않게).
       차례는 사전의 ps(없으면 s)를 따른다 — 약어 사전의 기존 차례는 건드리지 않는다. */
    (a.syn || []).forEach(function (g) {
      var order = (g.ps && g.ps.length) ? g.ps : (g.s || []);
      order.forEach(function (id, i) {
        var pw = Math.min(1.9, (Number(g.p) || 1) - i * 0.3);
        if (pw > 1) boost[id] = Math.max(boost[id] || 1, pw);
      });
    });
    /* 선참조 지도가 집은 섹터를 살짝 앞으로 — 섹터를 꿰뚫지 않고 순위만 민다. */
    var rt = route(q, { limit: 4 });
    rt.forEach(function (r) {
      boost[r.id] = Math.max(boost[r.id] || 1, 1 + Math.min(0.3, 0.06 * r.score));
    });
    if (a.situation) {
      ['law', 'manual', 'interview', 'surgery', 'reality', 'hud', 'labor', 'preset'].forEach(function (k) {
        boost[k] = Math.max(boost[k] || 1, 1.22);
      });
    }
    /* 앞 턴이 있던 자리(섹터)를 살짝 민다 — «같은 주제의 다음 질문»이 다른 곳으로 새지 않게. */
    if (fc) {
      Object.keys(fc.sectors).forEach(function (k) {
        boost[k] = Math.max(boost[k] || 1, fc.sectors[k]);
      });
    }
    var w = weightsOf(all);
    /* 뜻으로 미는 힘 — 질문 벡터가 지금 질문의 것이고 정적 벡터가 준비됐을 때만 산다. */
    var semLive = !!(SEM.v && SEM.secs && SEM.q === phrase);
    /* 펼쳐서 더한 말은 살짝 낮춘다 — 사용자가 적은 말과 같은 무게는 아니다. */
    var addedFrom = all.length - a.added.length - (fc ? fc.words.length : 0);
    for (var wi = addedFrom; wi < all.length; wi++) w[wi] *= 0.62;
    var out = [], i;

    for (i = 0; i < D.length; i++) {
      var d = D[i];
      var r0 = scoreFields(d.nt, d.nk, d.nx, d.cs, d.ck, all, phrase, false, w);
      if (!r0.s) continue;
      var sc = r0.s;
      /* 포털 이름을 그대로 치면(「고용24」·「링크드인」) 그 포털 카드를 먼저 보여 준다 —
         같은 이름의 용어·설명 문서보다 "가서 볼 곳"이 먼저다. */
      if (phrase && d.id && d.id.indexOf('portals:') === 0 && d.nt === phrase) sc += 2;
      if (boost[d.sector]) {
        sc *= boost[d.sector];
        /* 섹터를 콕 집은 말이면 그 섹터의 «문»(섹터 문서)을 앞에 세운다 — 들어가서 더 찾도록 */
        if (d.id && d.id.indexOf('sector:') === 0) sc *= 1.3;
      }
      if (semLive) sc *= semBoost(d.sector);
      out.push({ d: d, s: sc, why: r0.why, mw: r0.mw });
    }
    for (i = 0; i < DIRROWS.length; i++) {
      var r = DIRROWS[i];
      var r1 = scoreFields(r.nt, r.nk, '', r.cs, '', all, phrase, true, w);
      if (!r1.s) continue;
      var s1 = r1.s;
      if (boost[r.sector]) s1 *= boost[r.sector];
      if (semLive) s1 *= semBoost(r.sector);
      /* 「공기업」처럼 섹터를 콕 집은 말이면 그 섹터의 해당 갈래를 더 위로 */
      if (r.kind === 'company' && r.cat === 2 && boost.company) s1 *= 1.5;
      if (r.kind === 'company' && r.emp) s1 += Math.log10(1 + r.emp) * 0.7;   // 같은 이름값이면 큰 기관이 위로
      out.push({ d: r, s: s1, why: r1.why, mw: r1.mw });
    }
    /* 기업 명함첩 — 색인이 아직 없으면 지금 받아 두고(다음 검색·다시 그리기에 반영), 있으면 함께 줄 세운다. */
    if (!COMP.ready) { try { loadCompanies(); } catch (e) {} }
    for (i = 0; i < COMP.rows.length; i++) {
      var c = COMP.rows[i];
      var r2 = scoreCompany(c, all, phrase, w);
      if (!r2.s) continue;
      if (boost.company) r2.s *= boost.company;
      if (semLive) r2.s *= semBoost('company');
      out.push({ d: c, s: r2.s, why: r2.why, mw: r2.mw });
    }
    out.sort(function (x, y) { return y.s - x.s || x.d.title.length - y.d.title.length; });
    /* 2단계 — 상위 30건만 «질문의 성격»에 맞춰 다시 줄 세운다. */
    var intent = intentOf(q);
    if (out.length > 1) {
      var head = out.slice(0, 30);
      headerRole(head, intent);
      head.sort(function (x, y) { return y.s - x.s || x.d.title.length - y.d.title.length; });
      out = head.concat(out.slice(30));
    }

    var limit = opt.limit || 14, seen = {}, res = [], rest = [];
    /* 한 섹터가 목록을 다 차지하지 않게 — 「국취」에 실무 가이드 장만 일곱 줄 깔리면 다른 곳을 못 본다. */
    var cap = opt.perSector || 3, per = {};
    /* 기업은 모두 같은 sector('company')로 묶여 있어 섹터 상한 3에 걸린다. 중견기업·공공기관까지
       대기업과 같은 몫으로 보이도록 기업 몫만 넉넉히 둔다(문서·직업분류 상한은 그대로). */
    var capCompany = Math.max(cap, 6);
    for (var k = 0; k < out.length && (res.length < limit || rest.length < limit * 2); k++) {
      var it = out[k].d;
      /* 같은 이름이라도 가는 곳이 다르면 둘 다 남긴다 — 「고용24」 포털 문서가
         같은 이름의 용어 문서에 가려 사라지지 않게. 같은 곳으로 가는 중복만 막는다. */
      var key = it.kind + ':' + it.title + ':' + (it.url || '');
      if (seen[key]) continue;
      seen[key] = 1;
      var rr = toResult(it, out[k].s, out[k].why, out[k].mw);
      rr.situation = a.situation;
      per[it.sector] = per[it.sector] || 0;
      var capNow = it.sector === 'company' ? capCompany : cap;
      if (per[it.sector] < capNow && res.length < limit) { per[it.sector]++; res.push(rr); }
      else rest.push(rr);
    }
    /* 자리가 남으면 막아 둔 것부터 채운다(결과가 모자라지 않게). */
    for (var q2 = 0; q2 < rest.length && res.length < limit; q2++) res.push(rest[q2]);
    gapWatch(q, res);
    return res;
  }

  function encodeQ(s) { return encodeURIComponent(String(s || '')); }

  function toResult(it, score, why, mw) {
    var sec = sectorOf(it.sector);
    var reason = why ? String(why) + (mw ? ' “' + mw + '”' : '') : '';
    if (it.kind === 'company') {
      /* 한 곳을 바로 연다 — 목록으로 보내면 다시 찾아야 한다. */
      return { kind: 'company', title: it.title, sector: 'company', sectorTitle: sec.title,
        snippet: [CAT_NAME[it.cat] || '', it.industry,
          it.emp ? '직원 ' + it.emp.toLocaleString('ko-KR') + '명' : ''].filter(Boolean).join(' · '),
        url: './company/#' + encodeQ(it.id), why: reason, reason: why || '', score: score };
    }
    if (it.kind === 'job') {
      var codes = [it.keco ? 'KECO ' + it.keco : '', it.ksco ? 'KSCO ' + it.ksco : ''].filter(Boolean).join(' · ');
      return { kind: 'job', title: it.title, sector: 'taxonomy', sectorTitle: sec.title,
        snippet: codes, url: './taxonomy/?q=' + encodeQ(it.title), why: reason, reason: why || '', score: score };
    }
    var url = it.url;
    if (url && url.indexOf('./') !== 0) url = './' + url;
    var door = it.id && it.id.indexOf('sector:') === 0;
    /* 주소에 이미 ?q=나 #…(색인이 만든 정확한 자리)가 있으면 그대로 둔다.
       없으면 «찾은 낱말»을 실어 보낸다 — 섹터 첫 화면으로만 떨어져 다시 찾게 되는 일을 막는다.
       섹터 문(door)에서 들어갈 때도 찾던 낱말을 들고 간다(그 섹터가 검색창을 채우고 바로 거른다).
       단, 낱말이 섹터 이름에 걸린 것(«기업» → 기업 명함첩)이면 그 섹터를 찾은 것이라 싣지 않는다 —
       도착한 화면 검색창에 «기업»이 남아 다시 지워야 하던 문제(2026-12-05 태화님 제보). */
    if (url && url.indexOf('?') < 0 && url.indexOf('#') < 0) {
      var nameHit = door && CURQ && compact(it.title).indexOf(compact(CURQ)) >= 0;
      var w = nameHit ? '' : door ? CURQ : ((mw && compact(it.title).indexOf(compact(mw)) >= 0) ? mw : (it.title || mw));
      if (w) url += '?q=' + encodeQ(w);
    }
    return { kind: 'doc', type: door ? 'sector' : 'doc', title: it.title, sector: it.sector, sectorTitle: sec.title,
      snippet: it.snippet, url: url, why: reason, reason: why || '', score: score };
  }

  /* ---------- 바깥에 내놓는 것 ---------- */

  window.JCAssistSearch = {
    load: load,
    loadCompanies: loadCompanies,
    companiesReady: function () { return COMP.ready; },
    /* 기업 색인이 늦게 도착하면 화면을 다시 그린다 — hub 팔레트·비서 찾기가 같이 쓴다. */
    onUpdate: function (fn) { if (typeof fn === 'function') UPD.push(fn); },
    search: search,
    /* AUP-7 뜻으로 찾는 검색 — 질문 벡터를 받아 섹터를 «뜻»으로 조금 민다.
       부르는 쪽이 없으면(키·경로 없음) 아무 일도 일어나지 않는다(지금과 100% 같은 결과). */
    setQueryVector: setQueryVector,
    vectors: function () {
      return SEM.secs ? { model: SEM.model, dim: SEM.dim, sectors: Object.keys(SEM.secs).length,
        chunks: Object.keys(SEM.chunks || {}).length, query: !!SEM.v, provider: SEM.provider } : null;
    },
    /* 질의 임베딩 주소 — semantic-vectors.json 의 provider 가 비어 있으면 ''(꺼짐). */
    provider: function () { return SEM.provider || ''; },
    providerModel: function () { return SEM.providerModel || SEM.model || ''; },
    loadVectors: loadVectors,
    /* 시험·조율용 — 문턱과 세기를 바꿔 본다(화면에서는 쓰지 않는다). */
    semCfg: function (lo, hi, w) {
      if (typeof lo === 'number') SEM_LO = lo;
      if (typeof hi === 'number') SEM_HI = hi;
      if (typeof w === 'number') SEM_W = w;
      return { lo: SEM_LO, hi: SEM_HI, w: SEM_W };
    },
    ready: function () { return S.ready; },
    error: function () { return S.err; },
    count: function () { return D.length + DIRROWS.length + COMP.rows.length; },
    sectors: function () { return (S.index && S.index.sectors) || []; },
    tokenize: tokens,
    _role: function (o) { if (o) for (var k in o) if (k in ROLE) ROLE[k] = o[k]; return { tr: ROLE.tr, co: ROLE.co, iv: ROLE.iv }; },
    analyze: analyze,
    route: route,
    /* 선참조 지도 — 비서가 AI 지침에 넘기거나, 화면에 후보 섹터를 바로 보일 때 쓴다. */
    preface: function () { return PREF; },
    map: function (limit) {
      var secs = (PREF && PREF.sectors) || [];
      return secs.slice(0, limit || secs.length).map(function (s) {
        return { no: s.no || '', title: s.title, url: s.url };
      });
    },
    choseong: toChoseong,
    /* 미매칭 의심 질의 — 무엇을 찾다가 돌아섰는지(익명·이 기기 안). 화면에 단추는 두지 않는다.
       기록은 `ops/scripts/mlc_gap_feed.py` 가 읽는 모양 그대로이고, jsonl() 은 손으로 꺼내 볼 때
       쓰는 접근자다(화면 내보내기 기능이 아니다). */
    gap: {
      schema: function () { return GAP.schema; },
      check: gapCheck,
      list: function () { return gapPrune(gapRead()); },
      jsonl: function () {
        return gapPrune(gapRead()).map(function (e) { return JSON.stringify(e); }).join('\n');
      },
      clear: function () { try { window.localStorage.removeItem(GAP.key); } catch (e) {} }
    }
  };
})();
