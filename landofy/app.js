/* landofy/app.js — 랜도파이(LANDOFY) v2 바이닐 데크 · 3D 틸트 · 3D 플립 면접 카드 엔진 */
(function () {
  'use strict';

  var TOOLS = Array.isArray(window.JC_TOOLS) ? window.JC_TOOLS : [];
  var INTERVIEW_DECK = [];
  var INTERVIEW_PACE = { '30': { intro: 5, case: 15, link: 10 }, '60': { intro: 10, case: 35, link: 15 }, '90': { intro: 15, case: 50, link: 25 } };
  var TRAIT_PAIRS = [];
  var TRAIT_NODES = [];
  var AI_PATTERNS = [];
  var draftHistory = [];
  var AI_SAMPLE_DRAFT = [
    '저는 다양한 팀 프로젝트를 통해 소통의 중요성을 깨달았습니다. 처음에는 일정 조율에 어려움을 겪었습니다. 하지만 이 과정에서 팀원들과 원활한 소통을 기반으로 문제를 다각도로 분석할 수 있었습니다.',
    '또한 단순히 기능을 구현하는 것을 넘어, 효율성, 안정성, 그리고 확장성을 함께 고민했습니다 — 즉, 사용자 중심의 최적의 솔루션을 지향했습니다. 이를 바탕으로 결과적으로 시너지를 창출할 수 있었습니다.',
    '결론적으로, 이러한 경험은 저에게 큰 자산이 되었습니다. 따라서 앞으로도 도전을 멈추지 않는 인재로서 귀사의 발전에 기여하겠습니다.'
  ].join('\n');
  var currentStep = 1;
  var spinDeg = 0;
  var doneSteps = {};
  var essayItems = [];
  var essaySeq = 0;
  var interviewCards = [];
  var interviewSeed = 0;
  var interviewDrawn = false;
  var ragPromise = null;
  var selectedSkills = {};
  var pfChecks = {};
  var timerSec = 30;
  var timerLeft = 30;
  var timerId = 0;

  /* 아이콘은 웹폰트에 없는 유니코드 글리프(↻·↺·⇄·⛔·⚡·▶·✕ 등) 대신 인라인 SVG로 그린다.
     currentColor라 테마·호버 색을 따라가고, 웹폰트가 막혀도 네모(tofu)가 되지 않는다. */
  var IC = {
    play: '<svg class="lf-ic" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><path d="M7 4.5v15l12-7.5z" fill="currentColor"/></svg>',
    stop: '<svg class="lf-ic" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" focusable="false"><rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor"/></svg>',
    check: '<svg class="lf-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M5 12.5l4.6 4.5L19 7"/></svg>',
    flip: '<svg class="lf-ic" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>',
    back: '<svg class="lf-ic" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M3 12a9 9 0 1 0 9-9c-2.52 0-4.93 1-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
    swap: '<svg class="lf-ic" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M4 8h14"/><path d="M15 5l3 3-3 3"/><path d="M20 16H6"/><path d="M9 13l-3 3 3 3"/></svg>',
    bolt: '<svg class="lf-ic" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false"><path d="M13.2 2.5 5 13.4h5.3L9.6 21.5 19 10.2h-5.4z" fill="currentColor"/></svg>',
    close: '<svg class="lf-ic" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    warn: '<svg class="lf-ic" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M12 3.2 2.4 20h19.2z"/><path d="M12 9.5v4.6"/><circle cx="12" cy="17" r="0.6" fill="currentColor"/></svg>',
    ext: '<svg class="lf-ic" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 4h6v6"/><path d="M20 4 10.5 13.5"/><path d="M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg>'
  };

  var ROLE_SKILLS = {
    dev: ['HTML', 'CSS', 'JavaScript', 'React', 'TypeScript', 'Git', 'API', '접근성', '데이터'],
    pm: ['리서치', '지표', '전환율', 'SQL', 'Figma', '협업', '데이터', '프로토타이핑'],
    design: ['UI/UX', 'Figma', '프로토타이핑', '접근성', 'HTML', 'CSS', '리서치', '협업'],
    counsel: ['직업상담사', '고용24', '국민취업지원제도', '노동법', '고용보험', '면접', '협업']
  };

  var PF_BLUEPRINTS = {
    dev: [
      { checks: ['해결하려던 사용자 문제 1문장 정의', '본인이 직접 구현한 영역·기여도(%) 분리', '배포 링크·실행 화면 스크린샷 포함'], tackle: '팀 프로젝트라면 본인 코드와 팀원 코드의 경계가 어디였나요?' },
      { checks: ['초기 병목(로딩·렌더링·API) 수치 기록', '고려한 대안 2개 이상 비교표 제시', '최종 기술 선택의 트레이드오프 명시'], tackle: '왜 그 라이브러리/방식을 골랐고, 다른 대안은 왜 버렸나요?' },
      { checks: ['개선 전/후 정량 지표(ms·점수·오류율) 비교', '측정에 사용한 도구·조건 명시', '사용자 체감 변화 1줄 요약'], tackle: '그 수치 개선이 실제 사용자 지표나 비즈니스에 어떤 영향을 줬나요?' },
      { checks: ['배포 후 발생한 장애·버그와 해결 과정', '다시 만든다면 바꿀 구조 1가지', '코드 리뷰·리팩토링 전후 변화'], tackle: '지금 다시 처음부터 설계한다면 무엇을 가장 먼저 고치겠나요?' }
    ],
    pm: [
      { checks: ['데이터·VOC로 확인한 핵심 이탈 구간', '타깃 사용자 페르소나 및 맥락 요약', '기존 화면·프로세스의 구체적 병목'], tackle: '그 문제가 정말 가장 시급한 문제라고 판단한 근거는 무엇인가요?' },
      { checks: ['핵심 가설 1줄 + 성공 측정 지표 정의', '기능 우선순위(임팩트 vs 공수) 기준표', '이번 범위에서 과감히 뺀 기능 명시'], tackle: '일정이 절반으로 줄었다면 어떤 기능을 가장 먼저 뺐을까요?' },
      { checks: ['개발·디자인 제약과 조율한 타협 기준', '와이어프레임·정책 예외 케이스 정리', '일정 리스크 대응 및 커뮤니케이션 기록'], tackle: '개발팀이나 디자인팀이 반대했을 때 어떻게 설득하거나 조율했나요?' },
      { checks: ['출시 후 핵심 지표(전환율·리텐션) 변화', '예상과 달랐던 실패·한계 요인 분석', '다음 이터레이션 액션 아이템 제시'], tackle: '지표가 기대만큼 오르지 않았던 지점은 왜 그랬다고 보시나요?' }
    ],
    design: [
      { checks: ['사용자 여정상 이탈·혼란 지점 캡처', '정성 인터뷰·UT에서 나온 핵심 인사이트', '디자인으로 풀어야 할 문제 1줄 정의'], tackle: '심미적 이유 외에 사용자 행동 데이터로 뒷받침된 근거가 있나요?' },
      { checks: ['버린 시안 1~2개와 최종안 나란히 비교', '최종 시안을 택한 사용성·가독성 기준', '정보구조(IA) 및 플로우 개선 전후'], tackle: '버린 시안이 가진 장점도 있었을 텐데 왜 최종안을 선택했나요?' },
      { checks: ['컬러 대비·타이포·간격 토큰 체계 정리', '기본/호버/오류/빈 화면 상태 정의', '개발 핸드오프용 스펙·반응형 규칙'], tackle: '개발 구현 과정에서 디자인이 다르게 나왔을 때 어떻게 협업했나요?' },
      { checks: ['UT 참여자 과업 성공률·소요시간 변화', '피드백 반영 전후 화면 비교', '운영 중 발견한 접근성·엣지케이스 개선'], tackle: '사용성 테스트에서 예상과 다르게 반응한 지점은 어떻게 수정했나요?' }
    ],
    counsel: [
      { checks: ['개인정보 완전 비식별화 확인(실명·연락처 0)', '내담자 유형별 초기상담(인테이크) 흐름도', '구직 장벽·강점 진단 기준표'], tackle: '초기상담에서 내담자의 진짜 구직 장벽을 어떻게 파악했나요?' },
      { checks: ['국민취업지원제도·내일배움카드 등 연계 기준', '훈련·지원제도 매칭 근거와 사후관리 주기', '고용24 등 행정 전산 활용 프로세스'], tackle: '제도 요건이 맞지 않는 내담자에게는 어떤 대안을 안내했나요?' },
      { checks: ['이력서·자소서·면접 클리닉 전후 개선 사례', '비식별 지표(서류 통과·취업 연계율 등)', '구직 의욕 저하 시 동기부여 개입 방법'], tackle: '상담을 중도 포기하려는 내담자를 어떻게 다시 이끌었나요?' },
      { checks: ['최신 노동법·고용정책 변화 정리 체계', '현장 상담 도구·체크리스트 활용 사례', '유관 기관(고용센터·새일센터 등) 협업 기록'], tackle: '정책이나 법령이 바뀔 때 현장에 어떻게 빠르게 반영하나요?' }
    ]
  };

  var ROLE_LABELS = {
    dev: '프론트엔드·웹 개발자',
    pm: '서비스 기획·PM',
    design: '프로덕트·UI/UX 디자이너',
    counsel: '직업상담사·고용서비스'
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderCue(s) {
    return esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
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

  function ensureWitwRag() {
    if (ragPromise) return ragPromise;
    ragPromise = Promise.all([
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
    return ragPromise;
  }

  function parseCharLimit(raw) {
    var m = String(raw || '').replace(/,/g, '').match(/(\d{2,5})/);
    if (!m) return 0;
    var n = parseInt(m[1], 10);
    return (n >= 30 && n <= 10000) ? n : 0;
  }

  function findWitwEvidence(queries) {
    var list = Array.isArray(queries) ? queries : [queries];
    var seen = {};
    var merged = [];
    var S = window.JCAssistSearch;
    var C = window.JCAssistChunks;

    list.forEach(function (q) {
      var sq = String(q || '').trim();
      if (!sq) return;
      var hits = [];
      if (S && typeof S.ready === 'function' && S.ready()) {
        try {
          hits = S.search(sq, { limit: 4 }).map(function (x) {
            return {
              title: x.title || '',
              sector: x.sectorTitle || x.sector || '',
              url: x.url || '',
              snippet: x.snippet || ''
            };
          });
        } catch (e) { hits = []; }
      }
      if (C && typeof C.ready === 'function' && C.ready()) {
        try { hits = C.evidence(sq, hits); } catch (e) {}
      }
      hits.forEach(function (e) {
        var key = (e.url || '') + '|' + (e.title || '');
        if (!e.title || seen[key]) return;
        seen[key] = 1;
        merged.push({
          title: String(e.title || '').slice(0, 70),
          sector: String(e.sector || '').slice(0, 40),
          url: String(e.url || '').slice(0, 120),
          snippet: String(e.snippet || '').slice(0, 180)
        });
      });
    });
    return merged.slice(0, 6);
  }

  function getUserContext() {
    var roleKey = (document.getElementById('lf-role') || {}).value || 'dev';
    var rawText = (document.getElementById('lf-posting-text') || {}).value || '';
    var companyUrl = ((document.getElementById('lf-company-url') || {}).value || '').trim();
    var myExp = ((document.getElementById('lf-my-exp') || {}).value || '').trim();
    var parsed = parsedOverride || parsePosting(rawText);
    var essayQuestions = essayItems.map(function (it) { return (it.question || '').trim(); }).filter(Boolean);
    var mySkills = getUserSkills();
    return {
      roleKey: roleKey,
      role: (parsedOverride && parsedOverride.jobTitle) || ROLE_LABELS[roleKey] || roleKey,
      companyUrl: companyUrl,
      must: parsed.must,
      nice: parsed.nice,
      keywords: parsed.keywords,
      mySkills: mySkills,
      myExp: myExp,
      essayQuestions: essayQuestions,
      parsed: parsed
    };
  }

  function buildLocalEssayGuide(item, ctx, evidence) {
    var q = (item.question || '').trim();
    var memo = (item.memo || '').trim();
    var chars = parseCharLimit(item.charLimit);
    var kwMain = ctx.keywords.slice(0, 4);
    var kw0 = kwMain[0] || ctx.role;
    var must0 = ctx.must[0] || (ctx.role + ' 필수 직무 요건');
    var nice0 = ctx.nice[0] || '협업 및 문제 해결 역량';
    var expLabel = memo ? ('「' + memo + '」 경험') : '대표 실전 경험 1건';
    var evTip = evidence[0]
      ? ('위트 「' + evidence[0].title + '」 기준을 참고해 ')
      : '';

    // 1) 문항 유형 분류
    var kind = 'general';
    if (/성장|배경|가치관|신조|좌우명|인생/.test(q)) kind = 'growth';
    else if (/장단점|장점|단점|성격|강점|약점/.test(q)) kind = 'trait';
    else if (/동기|포부|지원|입사|회사/.test(q)) kind = 'motive';
    else if (/갈등|협업|팀|소통|조율|리더/.test(q)) kind = 'team';
    else if (/문제|해결|실패|극복|도전|성취/.test(q)) kind = 'problem';

    var INTENTS = {
      growth: '성장 과정 자체가 아니라, ' + expLabel + '을 통해 형성된 «일하는 기준·가치관»이 ' + ctx.role + ' 직무와 맞는지 봅니다.',
      trait: '단순 성격 나열이 아니라, 강점이 직무에서 어떻게 작동하고 약점을 어떤 루틴으로 보완하는지 봅니다.',
      motive: '왜 이 직무이고 왜 이 회사인지, 입사 후 어떤 과제를 풀 수 있는지 현실적인 연결 근거를 봅니다.',
      team: '사람 탓이 아닌 역할·일정·기준 같은 조건으로 갈등을 풀어내는 협업 방식을 확인합니다.',
      problem: '예상치 못한 병목을 원인 분해하고 대안을 비교해 실행·검증한 사고 과정을 확인합니다.',
      general: '공고 필수 요건(「' + must0 + '」)을 실제로 수행해 본 근거와 판단 기준을 확인합니다.'
    };

    var intent = INTENTS[kind];
    var budget = '';
    var steps = [];
    var avoid = '';

    // 2) 글자수 구간별 구조·배분 완전 차별화
    if (chars > 0 && chars <= 200) {
      // 초단문 (예: 100자, 150자, 200자) — 딱 2단 (1~2문장)
      var c1 = Math.round(chars * 0.42);
      var c2 = chars - c1;
      budget = chars + '자 초단문 · 2단 1~2문장 압축 (배경 서사·소제목 생략)';
      if (kind === 'growth') {
        steps = [
          { step: '1단 · 핵심 가치관 + ' + (memo || '계기') + ' (약 ' + c1 + '자)', guide: '어린 시절·가족사 서론은 완전히 빼고, ' + expLabel + '에서 체득한 일하는 기준 1가지만 첫 문장에 압축하세요.' },
          { step: '2단 · 직무 연결 마무리 (약 ' + c2 + '자)', guide: '그 기준이 ' + ctx.role + ' 필수 요건(「' + must0 + '」)에서 어떤 강점으로 이어지는지 한 문장으로 바로 닫으세요.' }
        ];
        avoid = chars + '자 초단문에서 "어릴 때부터 화목한 가정에서~" 같은 서론이 들어가면 본론을 쓸 자리가 사라집니다. ' + (memo || '핵심 경험') + '→직무 연결만 남기세요.';
      } else if (kind === 'trait') {
        steps = [
          { step: '1단 · 강점·약점 핵심 1쌍 (약 ' + c1 + '자)', guide: expLabel + '으로 증명되는 직무 강점 1개와 과잉 시 생기는 약점을 한 문장에 묶어 제시하세요.' },
          { step: '2단 · 보완 루틴 한 줄 (약 ' + c2 + '자)', guide: '약점을 막기 위해 실제로 쓰는 체크 기준·습관 1가지만 짧게 붙여 신뢰를 확보하세요.' }
        ];
        avoid = chars + '자에서는 추상적 형용사 나열을 피하고 강점 1개 + 보완 습관 1개만 남기세요.';
      } else {
        steps = [
          { step: '1단 · 결론 & ' + (memo || '핵심 경험') + ' (약 ' + c1 + '자)', guide: '질문의 핵심 답과 ' + expLabel + '에서 본인이 해낸 역할·결과 1가지를 첫 문장에 바로 꺼내세요.' },
          { step: '2단 · 공고 요건 직결 (약 ' + c2 + '자)', guide: '그 경험이 「' + must0 + '」 업무에 바로 쓰이는 이유를 한 문장으로 닫으세요.' }
        ];
        avoid = chars + '자 초단문은 1~2문장 승부입니다. 상황 설명과 미사여구를 과감히 덜어내고 핵심 키워드만 남기세요.';
      }
    } else if (chars > 200 && chars <= 500) {
      // 단문 (예: 300자, 400자, 500자) — 3단 압축 (단일 에피소드)
      var d1 = Math.round(chars * 0.25);
      var d2 = Math.round(chars * 0.5);
      var d3 = chars - d1 - d2;
      budget = chars + '자 단문 · 3단 압축 (단일 에피소드 집중)';
      if (kind === 'growth') {
        steps = [
          { step: '1단 · 형성된 일의 기준 (약 ' + d1 + '자)', guide: expLabel + '을 통해 자리 잡은 본인만의 태도·기준 1가지를 결론처럼 먼저 제시하세요.' },
          { step: '2단 · ' + (memo || '대표 계기') + ' 속 구체 행동 (약 ' + d2 + '자)', guide: evTip + expLabel + '에서 마주한 구체적 상황과 본인이 직접 맡아 실행한 행동·변화를 한 토막으로 압축하세요.' },
          { step: '3단 · 직무 적용 한 문장 (약 ' + d3 + '자)', guide: '그 기준이 「' + must0 + '」을 수행할 때 어떤 기여로 이어지는지 연결해 마무리하세요.' }
        ];
        avoid = chars + '자 분량에 학창시절·아르바이트·' + (memo || '경험') + '을 여러 개 섞으면 나열로 끝납니다. ' + expLabel + ' 딱 1건만 깊게 쓰세요.';
      } else {
        steps = [
          { step: '1단 · 결론 선제시 (약 ' + d1 + '자)', guide: '질문에 대한 핵심 답과 ' + kw0 + ' 관련 ' + expLabel + '을 첫 두 문장에 먼저 꺼내세요.' },
          { step: '2단 · 행동과 기준 (약 ' + d2 + '자)', guide: evTip + expLabel + '에서 본인이 세운 판단 기준과 직접 실행한 조치·결과를 절반 분량으로 집중 서술하세요.' },
          { step: '3단 · 공고 요건 연결 (약 ' + d3 + '자)', guide: '필수 요건(「' + must0 + '」)과 연결해 입사 후 실행할 포인트 한 줄로 닫으세요.' }
        ];
        avoid = chars + '자 단문에서는 배경 설명(S)이 길어지면 행동(A)이 사라집니다. 경험은 1건으로 좁히세요.';
      }
    } else if (chars > 900) {
      // 장문 (예: 1000자, 1200자, 1500자) — 4단 심층 + 소제목 + 시행착오/대안 비교
      var l1 = Math.round(chars * 0.14);
      var l2 = Math.round(chars * 0.24);
      var l3 = Math.round(chars * 0.4);
      var l4 = chars - l1 - l2 - l3;
      budget = chars + '자 장문 · 4단 심층 전개 (소제목 필수 · 시행착오·대안 비교 포함)';
      steps = [
        { step: '1단 · 소제목 & 핵심 메시지 (약 ' + l1 + '자)', guide: '문항 핵심을 관통하는 소제목 1줄을 달고, ' + expLabel + '에서 얻은 핵심 기준과 결론을 먼저 선언하세요.' },
        { step: '2단 · 맥락·제약과 원인 분해 (약 ' + l2 + '자)', guide: expLabel + ' 당시 마주한 구체적 제약(시간·인력·기준)과 문제를 어떻게 쪼개어 정의했는지 입체적으로 설명하세요.' },
        { step: '3단 · 시행착오·대안 비교·수치 (약 ' + l3 + '자)', guide: evTip + '처음 시도한 방법의 한계 → 대안 비교 → 최종 선택한 기준과 전후 수치·산출물을 가장 길게 증명하세요.' },
        { step: '4단 · 직무 확장 & 90일 실행안 (약 ' + l4 + '자)', guide: '필수 요건(「' + must0 + '」)과 우대 역량(「' + nice0 + '」)을 묶어 입사 후 90일 안에 적용할 구체적 계획으로 닫으세요.' }
      ];
      avoid = chars + '자 장문을 미사여구나 감정 묘사로 채우면 지루해집니다. 소제목으로 시선을 잡고 «대안 비교·시행착오·수치»로 밀도를 높이세요.';
    } else {
      // 표준 중문 (501~900자 또는 분량 미입력 시 기본 700자 기준)
      var base = chars || 700;
      var m1 = Math.round(base * 0.16);
      var m2 = Math.round(base * 0.24);
      var m3 = Math.round(base * 0.38);
      var m4 = base - m1 - m2 - m3;
      budget = (chars ? (chars + '자 중문') : '표준(약 700자 기준)') + ' · 4단 논리 구조 (결론→맥락→증명→연결)';
      if (kind === 'growth') {
        steps = [
          { step: '1단 · 핵심 가치관 선언 (약 ' + m1 + '자)', guide: expLabel + '을 통해 형성된 본인만의 일하는 원칙 1가지를 소제목·첫 문장에 먼저 제시하세요.' },
          { step: '2단 · ' + (memo || '전환점') + '의 구체적 계기 (약 ' + m2 + '자)', guide: '단순 참여 사실이 아니라 ' + expLabel + '에서 어떤 문제를 마주했고 왜 직접 움직였는지 맥락을 짚으세요.' },
          { step: '3단 · 행동·기준·변화 증명 (약 ' + m3 + '자)', guide: evTip + '본인이 맡아 바꾼 과정과 주변·현장에 생긴 구체적 변화(지속 기간·참여 규모·개선 결과)를 보여 주세요.' },
          { step: '4단 · ' + ctx.role + ' 직무 연결 (약 ' + m4 + '자)', guide: '그 원칙이 공고 필수 요건(「' + must0 + '」)과 어떻게 맞닿아 입사 후 기여로 이어지는지 마무리하세요.' }
        ];
        avoid = '연대기식 일대기("어릴 적~대학 때~")를 피하고, ' + expLabel + '이 만든 «직무 태도» 하나에 초점을 맞추세요.';
      } else {
        steps = [
          { step: '1단 · 결론 선제시 (약 ' + m1 + '자)', guide: '첫 두 문장에 질문의 핵심 답과 ' + expLabel + '의 결론을 먼저 꺼내세요.' },
          { step: '2단 · 공고 요건·맥락 연결 (약 ' + m2 + '자)', guide: '공고 필수 요건(「' + must0 + '」)과 맞닿는 당시의 과제·제약 조건을 간결하게 정리하세요.' },
          { step: '3단 · 본인 행동·수치 검증 (약 ' + m3 + '자)', guide: evTip + '본인이 택한 판단 기준·실행 과정과 측정 가능한 변화(속도·오류율·산출물 등)를 분리해 증명하세요.' },
          { step: '4단 · 입사 후 기여 (약 ' + m4 + '자)', guide: (ctx.companyUrl ? '기업 방향(' + ctx.companyUrl + ')과 ' : '') + '우대 역량(「' + nice0 + '」)을 연결해 입사 후 실행 계획 한 줄로 닫으세요.' }
        ];
        avoid = '상황 설명(S)에 절반 이상을 쓰지 말고, 본인의 판단(A)과 결과(R)에 60% 이상을 배분하세요.';
      }
    }

    var kws = [];
    if (memo) kws.push(memo);
    kwMain.forEach(function (k) { if (kws.indexOf(k) < 0 && kws.length < 4) kws.push(k); });
    if (kws.length < 3) kws.push(kind === 'growth' ? '일의 기준' : '판단기준', '수치증명');

    return {
      intent: intent,
      budget: budget,
      steps: steps,
      keywords: kws.slice(0, 4),
      avoid: avoid
    };
  }

  function buildLocalInterviewCards(ctx, evidence, seed) {
    var cards = [];
    var must0 = ctx.must[0] || (ctx.role + ' 핵심 실무 역량');
    var must1 = ctx.must[1] || ctx.nice[0] || '협업 및 산출물 품질 관리';
    var kw0 = ctx.keywords[0] || ctx.role;
    var kw1 = ctx.keywords[1] || '문제 해결';

    cards.push({
      tag: '공고 필수 검증',
      q: '공고 필수 요건인 「' + must0 + '」을 실무나 프로젝트에서 가장 까다롭게 적용했던 순간은 언제였나요?',
      cue: '**문제 상황**을 한 줄로 짚고 본인이 세운 **판단 기준**과 **개선 수치**를 1분 안에 제시하세요.'
    });

    cards.push({
      tag: '우대·심화 검증',
      q: '「' + must1 + '」 역량을 증명할 수 있는 대표 산출물과, 당시 버렸던 대안이 있다면 이유를 말해 주세요.',
      cue: '**대안 비교 근거**를 먼저 꺼내고 **최종 선택 이유**와 **실제 결과물**을 연결해 답하세요.'
    });

    if (ctx.essayQuestions.length) {
      var eq = ctx.essayQuestions[seed % ctx.essayQuestions.length];
      var shortEq = eq.length > 48 ? (eq.slice(0, 48) + '…') : eq;
      cards.push({
        tag: '자소서 꼬리질문',
        q: '자소서 문항(「' + shortEq + '」)과 관련해, 당시 본인이 주도한 몫과 팀의 몫을 정확히 나눠 설명해 주세요.',
        cue: '팀 성과와 **개인 기여 범위**를 명확히 분리하고 **직접 실행한 조치**와 **재현 가능성**을 강조하세요.'
      });
    } else {
      cards.push({
        tag: '직무 실무',
        q: kw0 + '와 ' + kw1 + '이 동시에 요구되는 상황에서 일정이 빠듯할 때 우선순위를 어떻게 나누나요?',
        cue: '**사용자 영향도**와 **리스크 기준**으로 순서를 매기고 **중간 공유 시점**까지 함께 말하세요.'
      });
    }

    if (INTERVIEW_DECK.length) {
      var enc = INTERVIEW_DECK[seed % INTERVIEW_DECK.length];
      cards.push({
        tag: '위트 실전 면접덱',
        q: enc.question,
        cue: '**사실과 기준**을 분리해 말하고, ' + (enc.answer_goal ? ('**' + enc.answer_goal.slice(0, 26) + '** 방향으로 결론을 닫으세요.') : '**행동과 결과**를 숫자로 증명하세요.')
      });
    }

    var traitNode = TRAIT_NODES.length ? TRAIT_NODES[(seed * 3) % TRAIT_NODES.length] : null;
    if (TRAIT_PAIRS.length) {
      var tp = TRAIT_PAIRS[seed % TRAIT_PAIRS.length];
      cards.push({
        tag: '강점·약점 역공',
        q: tp.q || '본인의 강점이 과잉될 때 생기는 약점은 무엇이며 어떻게 관리하고 있나요?',
        cue: '약점을 **짧게 인정**한 뒤 **보완 루틴**과 **실제 개선 사례** 한 줄로 방어하세요.'
      });
    } else if (traitNode) {
      cards.push({
        tag: '강점·약점 역공',
        q: '스스로 「' + traitNode.label + '」 편이라고 느낄 때 업무에서 어떤 보완 장치를 두고 있나요?',
        cue: '**' + traitNode.label + '** 성향을 인정하고 **체크리스트·기준**으로 보완해 낸 **구체 사례**를 덧붙이세요.'
      });
    }

    var evHint = evidence[0] ? evidence[0].title : ctx.role;
    cards.push({
      tag: '입사 후 실행',
      q: '합류 후 첫 90일 안에 ' + ctx.role + '로서 가장 먼저 파악하고 개선해보고 싶은 지점은 무엇인가요?',
      cue: '**초기 30일 파악** → **60일 작은 개선** → **90일 정착 지표** 순으로 **' + evHint.slice(0, 14) + '** 관점을 녹이세요.'
    });

    return cards.slice(0, 6);
  }

  function renderEssayCustomList() {
    var listEl = document.getElementById('lf-essay-q-list');
    if (!listEl) return;
    if (!essayItems.length) {
      listEl.innerHTML = '<div class="lf-q-empty">위의 <strong>+ 질문 추가</strong> 버튼이나 예시 칩을 눌러 채용 양식의 자소서 문항을 넣어 보세요.</div>';
      return;
    }

    listEl.innerHTML = essayItems.map(function (it, idx) {
      var guideHtml = '';
      if (it.loading) {
        guideHtml = '<div class="lf-guide-out"><div class="lf-guide-meta"><span class="lf-pill">위트 자료 검색 · 가이드라인 설계 중…</span></div></div>';
      } else if (it.guide) {
        var g = it.guide;
        guideHtml =
          '<div class="lf-guide-out">' +
            '<div class="lf-guide-meta">' +
              '<span class="lf-pill">' + esc(it.source || '위트 자료 결합') + '</span>' +
              (g.budget ? '<span class="lf-pill">' + esc(g.budget) + '</span>' : '') +
              '<span class="lf-pill warn">대필 금지 · 구조 가이드</span>' +
            '</div>' +
            (g.intent ? '<p class="lf-guide-intent">문항 의도 · ' + esc(g.intent) + '</p>' : '') +
            '<ul class="lf-guide-steps">' +
              (g.steps || []).map(function (st) {
                return '<li class="lf-guide-step"><div class="lf-guide-step-k">' + esc(st.step) + '</div><p class="lf-guide-step-v">' + esc(st.guide) + '</p></li>';
              }).join('') +
            '</ul>' +
            (g.keywords && g.keywords.length
              ? '<div class="lf-chip-row">' + g.keywords.map(function (k) { return '<span class="lf-chip accent">' + esc(k) + '</span>'; }).join('') + '</div>'
              : '') +
            (g.avoid ? '<p class="lf-guide-avoid">피할 함정 · ' + esc(g.avoid) + '</p>' : '') +
            (it.evidence && it.evidence.length
              ? '<div class="lf-guide-refs"><span class="lf-label" style="margin:0;font-size:0.74rem">결합된 위트 자료:</span>' +
                  it.evidence.slice(0, 3).map(function (ev) {
                    var href = ev.url ? ('/' + ev.url.replace(/^\.?\//, '')) : '/';
                    return '<a class="lf-guide-ref" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer" title="' + esc(ev.title) + ' (새 탭)" aria-label="' + esc(ev.title) + ' (새 탭)">' + esc(ev.title) + ' ' + IC.ext + '</a>';
                  }).join('') +
                '</div>'
              : '') +
          '</div>';
      }

      return (
        '<div class="lf-q-box" data-qid="' + it.id + '">' +
          '<div class="lf-q-head">' +
            '<span class="lf-q-num num">문항 0' + (idx + 1) + '</span>' +
            '<button type="button" class="lf-q-del" data-del="' + it.id + '" aria-label="문항 삭제">삭제 ' + IC.close + '</button>' +
          '</div>' +
          '<input type="text" class="lf-input lf-eq-input" data-field="question" data-qid="' + it.id + '" value="' + esc(it.question) + '" placeholder="예: 지원 동기와 직무 관련 문제 해결 경험을 구체적으로 작성해 주세요.">' +
          '<div class="lf-q-subrow">' +
            '<input type="text" class="lf-input lf-eq-input" data-field="charLimit" data-qid="' + it.id + '" value="' + esc(it.charLimit) + '" placeholder="분량 (예: 700자)">' +
            '<input type="text" class="lf-input lf-eq-input" data-field="memo" data-qid="' + it.id + '" value="' + esc(it.memo) + '" placeholder="연결할 본인 경험 키워드 한 줄 (선택 · 개인정보 제외)">' +
            '<button type="button" class="lf-btn lime" data-gen="' + it.id + '"' + (it.loading ? ' disabled' : '') + '>' + (it.loading ? '설계 중…' : '가이드라인 생성 ' + IC.bolt) + '</button>' +
          '</div>' +
          guideHtml +
        '</div>'
      );
    }).join('');
  }

  function addEssayQuestion(presetText) {
    if (essayItems.length >= 6) return;
    var emptyOne = presetText && essayItems.find(function (it) { return !it.question.trim(); });
    if (emptyOne) {
      emptyOne.question = presetText;
      renderEssayCustomList();
      return;
    }
    essaySeq += 1;
    essayItems.push({
      id: essaySeq,
      question: presetText || '',
      charLimit: '',
      memo: '',
      loading: false,
      guide: null,
      evidence: [],
      source: ''
    });
    renderEssayCustomList();
  }

  function generateEssayGuide(qid) {
    var item = essayItems.find(function (it) { return it.id === qid; });
    if (!item || item.loading) return;
    var qText = (item.question || '').trim();
    if (qText.length < 3) {
      var inputEl = document.querySelector('.lf-eq-input[data-field="question"][data-qid="' + qid + '"]');
      if (inputEl) inputEl.focus();
      return;
    }

    item.loading = true;
    renderEssayCustomList();

    var ctx = getUserContext();
    var qMemo = [qText, (item.memo || '').trim()].filter(Boolean).join(' ');
    var qRole = [ctx.role, ctx.keywords.slice(0, 2).join(' '), '자소서 경험 면접'].filter(Boolean).join(' ');

    ensureWitwRag().then(function () {
      var ev = findWitwEvidence([qMemo, qRole]);
      item.evidence = ev;
      return fetch('/api/landofy-coach', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'essay',
          role: ctx.role,
          companyUrl: ctx.companyUrl,
          must: ctx.must,
          nice: ctx.nice,
          keywords: ctx.keywords,
          question: qText,
          charLimit: item.charLimit,
          memo: item.memo,
          evidence: ev
        })
      }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (data) {
        if (data && data.ok && Array.isArray(data.steps) && data.steps.length) {
          item.guide = {
            intent: data.intent || '',
            budget: data.budget || '',
            steps: data.steps,
            keywords: data.keywords || [],
            avoid: data.avoid || ''
          };
          item.source = 'AI + 위트 자료 결합';
        } else {
          item.guide = buildLocalEssayGuide(item, ctx, ev);
          item.source = '위트 자료 + 공고 엔진';
        }
        item.loading = false;
        renderEssayCustomList();
      });
    });
  }

  function renderInterviewCards(cards, metaText, flagHtml) {
    var ivEl = document.getElementById('lf-interview-out');
    var metaEl = document.getElementById('lf-interview-meta');
    if (metaEl && metaText) metaEl.textContent = metaText;
    if (!ivEl) return;

    ivEl.innerHTML = (flagHtml || '') + '<div class="lf-flip-grid">' + cards.map(function (c, i) {
      return (
        '<button type="button" class="lf-flip-card" aria-pressed="false" data-flip="' + i + '">' +
          '<div class="lf-flip-inner">' +
            '<div class="lf-flip-face">' +
              '<div><span class="lf-pill">' + esc(c.tag) + '</span><p class="lf-flip-q">' + esc(c.q) + '</p></div>' +
              '<span class="lf-flip-hint">클릭해서 핵심 답변 방향 보기 ' + IC.flip + '</span>' +
            '</div>' +
            '<div class="lf-flip-face lf-flip-back">' +
              '<div><span class="lf-pill">핵심 답변 방향</span><p class="lf-flip-cue">' + renderCue(c.cue) + '</p></div>' +
              '<span class="lf-flip-hint">질문으로 돌아가기 ' + IC.back + '</span>' +
            '</div>' +
          '</div>' +
        '</button>'
      );
    }).join('') + '</div>';

    ivEl.querySelectorAll('.lf-flip-card').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cur = btn.getAttribute('aria-pressed') === 'true';
        btn.setAttribute('aria-pressed', cur ? 'false' : 'true');
      });
    });
  }

  function interviewFlagHtml() {
    var roleKey = (document.getElementById('lf-role') || {}).value || 'dev';
    var rawNow = (document.getElementById('lf-posting-text') || {}).value || '';
    var expNow = ((document.getElementById('lf-my-exp') || {}).value || '').trim();
    var isSample = !!sampleRoleOf(rawNow) && isDefaultSkills(roleKey) && !expNow;
    return isSample
      ? flagBlock('샘플/기본값 예시', '지금 카드는 샘플 공고와 기본 스킬 기준 예시입니다. 내 공고를 붙여 넣고 «예상질문 뽑기»를 누르면 내 조건 기준으로 바뀝니다.', false)
      : flagBlock('내 조건 기준', '입력한 공고·직군·자소서 문항 기준으로 뽑았습니다.', true);
  }

  function drawInterviewQuestions() {
    var btn = document.getElementById('lf-draw-interview');
    if (btn && btn.disabled) return;
    interviewSeed += 1;
    if (btn) {
      btn.disabled = true;
      btn.textContent = '예상질문 뽑는 중…';
    }

    var ctx = getUserContext();
    var prevQuestions = interviewCards.map(function (c) { return c.q; });
    var qIv1 = ['면접', ctx.role, ctx.keywords.slice(0, 2).join(' ')].filter(Boolean).join(' ');
    var qIv2 = [ctx.essayQuestions[0] || '', '면접 질문 답변'].filter(Boolean).join(' ');

    ensureWitwRag().then(function () {
      var ev = findWitwEvidence([qIv1, qIv2]);
      return fetch('/api/landofy-coach', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          mode: 'interview',
          role: ctx.role,
          companyUrl: ctx.companyUrl,
          must: ctx.must,
          nice: ctx.nice,
          keywords: ctx.keywords,
          essayQuestions: ctx.essayQuestions,
          prevQuestions: prevQuestions,
          seed: interviewSeed,
          evidence: ev
        })
      }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (data) {
        var meta = '';
        if (data && data.ok && Array.isArray(data.cards) && data.cards.length) {
          interviewCards = data.cards;
          meta = 'AI + 위트 자료 결합 · 입력 정보 기반 맞춤 예상질문 ' + interviewCards.length + '건 (제' + interviewSeed + '회 뽑기)';
        } else {
          interviewCards = buildLocalInterviewCards(ctx, ev, interviewSeed);
          meta = '위트 자료 + 입력 정보 기반 맞춤 예상질문 ' + interviewCards.length + '건 (제' + interviewSeed + '회 뽑기)';
        }
        interviewDrawn = true;
        renderInterviewCards(interviewCards, meta, interviewFlagHtml());
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = '예상질문 다시 뽑기 ' + IC.bolt;
        }
      });
    });
  }

  var TRACK_TITLES = {
    1: '공고 입력 및 분석',
    2: '직무 해체 및 내 역량',
    3: '자소서 논리 전략',
    4: '포트폴리오 목차 설계',
    5: '면접 및 1분 프롬프터',
    6: '전자서명 스튜디오'
  };
  var parsedOverride = null;

  var ROLE_SAMPLES = {
    dev: {
      url: 'https://witw.pages.dev/',
      text: [
        '[필수 자격]',
        '- HTML/CSS/JavaScript 기반 반응형 웹 UI 구현 경험',
        '- Git 협업 및 REST API 연동, 성능 최적화 경험',
        '[우대 사항]',
        '- 접근성(WCAG) 및 크로스 브라우징 테스트 경험',
        '- 데이터 시각화 또는 사용자 문제 해결 지표 개선 사례'
      ].join('\n'),
      portfolio: [
        '1. 프로젝트 개요 — 해결하려던 사용자 문제와 본인 기여 범위(1장)',
        '2. 기술적 병목과 선택 근거 — 대안 비교 및 최종 아키텍처',
        '3. 수치화된 개선 결과 — 로딩 속도·오류율·전환율 전후 비교',
        '4. 회고 및 리팩토링 — 배포 후 발견한 한계와 개선 기록'
      ]
    },
    pm: {
      url: 'https://witw.pages.dev/',
      text: [
        '[필수 자격]',
        '- 사용자 리서치 기반 요구사항 정의 및 화면 설계서 작성',
        '- 개발·디자인 유관 부서 협업 및 일정 관리 경험',
        '[우대 사항]',
        '- 지표(전환율·리텐션) 기반 가설 검증 및 개선 경험',
        '- SQL 또는 데이터 분석 도구 활용 능력'
      ].join('\n'),
      portfolio: [
        '1. 문제 정의 — 데이터·VOC로 발견한 핵심 이탈 구간',
        '2. 가설 및 우선순위 — 왜 이 기능을 먼저 만들었는가',
        '3. 실행과 조율 — 개발·디자인 제약 속에서 타협한 기준',
        '4. 출시 후 지표 변화 — 성공·실패 요인과 다음 액션'
      ]
    },
    design: {
      url: 'https://witw.pages.dev/',
      text: [
        '[필수 자격]',
        '- 모바일·웹 서비스 UI/UX 설계 및 디자인 시스템 구축 경험',
        '- 프로토타이핑 및 사용성 테스트(UT) 진행 경험',
        '[우대 사항]',
        '- HTML/CSS 이해 기반 개발자와의 디자인 핸드오프 경험',
        '- 다크모드·접근성 대비 설계 경험'
      ].join('\n'),
      portfolio: [
        '1. 디자인 문제와 사용자 맥락 — 기존 화면의 병목 분석',
        '2. 탐색과 대안 비교 — 버린 시안과 최종안의 이유',
        '3. 시스템·디테일 — 타이포·간격·상태 변화(기본/호버/오류) 설계',
        '4. 실사용 검증 결과 — UT 피드백 반영 전후 변화'
      ]
    },
    counsel: {
      url: 'https://witw.pages.dev/',
      text: [
        '[필수 자격]',
        '- 직업상담사 2급 이상 자격 소지 또는 유관 상담 실무 경험',
        '- 구직자 초기상담(인테이크), 이력서·면접 코칭 및 취업 알선',
        '[우대 사항]',
        '- 국민취업지원제도·고용24 등 고용행정 전산 활용 능력',
        '- 노동법·고용보험·직업훈련 제도 안내 역량'
      ].join('\n'),
      portfolio: [
        '1. 담당 내담자 유형별 상담 프로세스 요약(개인정보 완전 제거)',
        '2. 구직 장벽 진단 및 맞춤형 훈련·지원제도 연계 구조',
        '3. 서류·면접 클리닉 개선 사례(비식별 지표 중심)',
        '4. 노동시장·정책 변화 학습 및 상담 도구 활용 체계'
      ]
    }
  };

  var WITW_ICON = {
    light: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>',
    dark: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19.5 14.6A8 8 0 0 1 9.4 4.5a8 8 0 1 0 10.1 10.1z"/></svg>',
    sepia: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 3.5h7.6l3.9 3.9v13.1H6.5z"/><path d="M14 3.6v4h4"/><path d="M9.3 12h5.4M9.3 15.4h5.4"/></svg>',
    auto: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="sl" d="M20 4 4 20"/><circle cx="7.6" cy="7.6" r="2.3"/><path d="M7.6 2.6v1.2M7.6 11.4v1.2M2.6 7.6h1.2M11.4 7.6h1.2M4.1 4.1l.8.8M10.3 10.3l.8.8M4.1 11.1l.8-.8M10.3 4.9l.8-.8"/><path d="M20.6 17.4a4.2 4.2 0 0 1-5.4-5.4 4.4 4.4 0 1 0 5.4 5.4z"/></svg>'
  };

  function initControls() {
    var html = document.documentElement;
    var modes = ['dark', 'light', 'sepia', 'auto'];
    var labels = { dark: '어둡게', light: '밝게', sepia: '세피아', auto: '자동(7~19시 밝게)' };
    var fsLabels = ['기본', '크게(40대)', '더 크게(50대)'];

    function getMode() {
      var m = '';
      try { m = localStorage.getItem('lf-theme') || 'dark'; } catch (e) { m = 'dark'; }
      return modes.indexOf(m) >= 0 ? m : 'dark';
    }
    function applyMode(m, swap) {
      try { localStorage.setItem('lf-theme', m); } catch (e) {}
      var h = new Date().getHours();
      var resolved = m === 'sepia' ? 'light' : (m === 'auto' ? (h >= 7 && h < 19 ? 'light' : 'dark') : m);
      html.setAttribute('data-theme', resolved);
      if (m === 'sepia') html.setAttribute('data-jc-tone', 'sepia');
      else html.removeAttribute('data-jc-tone');
      if (themeBtn) {
        themeBtn.innerHTML = WITW_ICON[m] + '<span class="jc-ibtn-t">테마</span>';
        themeBtn.dataset.m = m;
        themeBtn.title = '화면 테마: ' + labels[m];
        themeBtn.setAttribute('aria-label', '화면 테마: ' + labels[m]);
        if (swap) { themeBtn.classList.remove('sw'); void themeBtn.offsetWidth; themeBtn.classList.add('sw'); }
      }
    }

    var themeBtn = document.getElementById('lf-theme-btn');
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

    var fontBtn = document.getElementById('lf-font-btn');
    applyFont(getFont());
    if (fontBtn) {
      fontBtn.addEventListener('click', function () {
        applyFont((getFont() + 1) % 3);
      });
    }

    var brandEl = document.querySelector('.lf-brand');
    if (brandEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var flyTimer = 0;
      brandEl.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(flyTimer);
        brandEl.classList.remove('flying');
        void brandEl.offsetWidth;
        brandEl.classList.add('flying');
        flyTimer = setTimeout(function () { brandEl.classList.remove('flying'); }, 2350);
      });
    }

    var headBtn = document.getElementById('lf-head-toggle');
    var deck = document.getElementById('lf-deck');
    var consoleEl = document.getElementById('lf-console');
    if (headBtn && deck && consoleEl) {
      headBtn.addEventListener('click', function () {
        var open = headBtn.getAttribute('aria-expanded') === 'true';
        headBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
        deck.hidden = open;
        consoleEl.classList.toggle('head-collapsed', open);
        headBtn.setAttribute('aria-label', open ? '트랙 목록 펼치기' : '트랙 목록 접기');
        headBtn.title = open ? '트랙 목록 펼치기' : '트랙 목록 접기';
        var headT = document.getElementById('lf-head-toggle-t');
        if (headT) headT.textContent = open ? '펼치기' : '접기';
      });
    }
  }

  function initMagneticTilt() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!window.matchMedia('(hover: hover)').matches) return;
    document.querySelectorAll('.lf-tilt').forEach(function (card) {
      var raf = 0;
      card.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        if (raf) return;
        raf = requestAnimationFrame(function () {
          raf = 0;
          var r = card.getBoundingClientRect();
          var x = (e.clientX - r.left) / r.width - 0.5;
          var y = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform = 'perspective(900px) rotateX(' + (-y * 3.5).toFixed(2) + 'deg) rotateY(' + (x * 3.5).toFixed(2) + 'deg)';
        });
      });
      card.addEventListener('pointerleave', function () {
        card.style.transform = '';
      });
    });
  }

  function syncDoneUI() {
    var totalTracks = 6;
    var doneCount = Object.keys(doneSteps).filter(function (k) { return doneSteps[k]; }).length;
    var pct = Math.round((doneCount / totalTracks) * 100);
    var doneEl = document.getElementById('lf-done-counter');
    if (doneEl) doneEl.textContent = '준비도 ' + pct + '% (' + doneCount + ' / ' + totalTracks + ')';

    var ring = document.getElementById('lf-ring-fg');
    if (ring) {
      var circ = 314.16;
      ring.style.strokeDashoffset = (circ * (1 - doneCount / totalTracks)).toFixed(2);
    }

    document.querySelectorAll('.lf-track-row').forEach(function (btn) {
      var s = Number(btn.getAttribute('data-step'));
      var isDone = !!doneSteps[s];
      btn.classList.toggle('completed', isDone);
      var st = btn.querySelector('.lf-track-state');
      if (st) st.innerHTML = isDone ? IC.check : (s === currentStep ? IC.play : '·');
    });

    var markBtn = document.getElementById('lf-mark-done');
    if (markBtn) {
      var curDone = !!doneSteps[currentStep];
      markBtn.textContent = curDone ? '완료됨' : '이 트랙 완료';
      markBtn.classList.toggle('done', curDone);
    }

    updateEasterEggs(doneCount);
  }

  var EGG_HINTS = {
    dev: [
      '코드 양보다 "왜 이 구조를 택했는가"의 트레이드오프 한 문장을 먼저 봅니다.',
      '팀 프로젝트에서 본인 기여 지분과 직접 고친 병목 수치를 분리해 적으세요.',
      '배포 후 장애나 예외를 어떻게 발견·수정했는지가 신입 변별력 1순위입니다.'
    ],
    pm: [
      '기능 나열보다 "이번 범위에서 과감히 뺀 기능과 이유"에 실무 감각이 드러납니다.',
      '지표가 안 나왔던 실패 가설과 다음 수정안을 솔직히 적으면 신뢰가 올라갑니다.',
      '개발·디자인과 의견이 부딪혔을 때 사용한 객관적 판단 기준을 한 줄로 준비하세요.'
    ],
    design: [
      '최종 시안만 보여주기보다 버린 시안 1개와 비교해 선택 근거를 설명하세요.',
      '빈 화면·오류·긴 텍스트 같은 엣지케이스 처리가 실무 완성도를 가릅니다.',
      '개발 핸드오프 과정에서 달라진 구현을 어떻게 조율했는지 사례를 꼭 챙기세요.'
    ],
    counsel: [
      '상담 사례는 실명·연락처 등 개인정보를 100% 비식별 처리했는지부터 봅니다.',
      '제도 요건이 안 맞는 내담자에게 대안 경로를 제시한 경험이 핵심 강점입니다.',
      '최신 고용정책·노동법 변경점을 본인만의 체크리스트로 정리하는 루틴을 강조하세요.'
    ]
  };

  function buildBonusClosingScript() {
    var ctx = getUserContext();
    var kw = (ctx.keywords && ctx.keywords.length) ? ctx.keywords.slice(0, 2).join('과 ') : '핵심 직무 역량';
    var must0 = (ctx.must && ctx.must[0]) ? ctx.must[0].slice(0, 32) : (ctx.role + ' 실무');
    return '마지막으로 한 말씀 드리겠습니다.\n오늘 면접에서 ' + ctx.role + ' 팀이 지금 가장 중요하게 보는 과제가 ' + must0 + '이라는 점을 다시 확인했습니다.\n저는 ' + kw + '을 바탕으로 입사 후 첫 30일은 기존 흐름을 빠르게 익히고, 60일 안에 측정 가능한 작은 개선을 만들어 내겠습니다.\n기회를 주신다면 바로 현장에 보탬이 되는 동료로 증명하겠습니다. 감사합니다.';
  }

  function updateEasterEggs(doneCount) {
    var midUnlocked = !!(doneSteps[1] && doneSteps[2] && doneSteps[3]);
    var allUnlocked = doneCount >= 6;
    var lockEl = document.getElementById('lf-egg-lock');
    var midEl = document.getElementById('lf-egg-mid');
    var midBody = document.getElementById('lf-egg-mid-body');
    var allEl = document.getElementById('lf-egg-all');
    var allBody = document.getElementById('lf-egg-all-body');
    var roleKey = (document.getElementById('lf-role') || {}).value || 'dev';

    if (lockEl) {
      if (allUnlocked) lockEl.hidden = true;
      else if (midUnlocked) { lockEl.hidden = false; lockEl.textContent = '남은 트랙을 모두 완료하면 보너스 30초 클로징 스크립트가 열립니다.'; }
      else { lockEl.hidden = false; lockEl.textContent = '트랙 1~3을 완료하면 숨은 면접관 시선 힌트가 열립니다.'; }
    }
    if (midEl && midBody) {
      midEl.hidden = !midUnlocked;
      if (midUnlocked) {
        var hints = EGG_HINTS[roleKey] || EGG_HINTS.dev;
        midBody.innerHTML = '<ul class="lf-egg-list">' + hints.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul>';
      }
    }
    if (allEl && allBody) {
      allEl.hidden = !allUnlocked;
      if (allUnlocked) {
        allBody.textContent = buildBonusClosingScript();
      }
    }
  }

  /* 트랙을 바꾸면 새 트랙의 맨 위(첫 카드 제목)로 착지시킨다.
     아래쪽에서 「다음」을 눌렀을 때 이전 트랙의 스크롤 위치가 남아 착지 제목이 화면 밖에 있던 문제(박뮤 QA 후속). */
  function scrollToTrackTop() {
    var panel = document.getElementById('lf-step-' + currentStep);
    if (!panel) return;
    var bar = document.querySelector('.lf-bar');
    var barH = bar ? bar.getBoundingClientRect().height : 0;
    var y = (window.pageYOffset || document.documentElement.scrollTop || 0);
    var top = panel.getBoundingClientRect().top + y - barH - 8;
    if (top < 0) top = 0;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' }); }
    catch (e) { window.scrollTo(0, top); }
  }

  function goStep(step, opts) {
    var prevStep = currentStep;
    currentStep = Math.max(1, Math.min(6, step));
    document.querySelectorAll('.lf-track-row').forEach(function (btn) {
      var s = Number(btn.getAttribute('data-step'));
      btn.setAttribute('aria-selected', s === currentStep ? 'true' : 'false');
    });
    document.querySelectorAll('.lf-panel').forEach(function (p) {
      p.classList.toggle('active', p.id === 'lf-step-' + currentStep);
    });
    var titleEl = document.getElementById('lf-now-title');
    if (titleEl) titleEl.textContent = TRACK_TITLES[currentStep] || '';
    var countEl = document.getElementById('lf-step-counter');
    if (countEl) countEl.textContent = currentStep + ' / 6';

    if (prevStep !== currentStep) {
      spinDeg += 120;
      var vinyl = document.getElementById('lf-vinyl');
      var logo = document.getElementById('lf-brand-logo');
      if (vinyl) vinyl.style.transform = 'rotate(' + spinDeg + 'deg)';
      if (logo) {
        logo.style.transform = 'translate3d(5px, -3px, 0) scale(1.06)';
        setTimeout(function () { logo.style.transform = ''; }, 240);
      }
    }

    var prevBtn = document.getElementById('lf-prev');
    var nextBtn = document.getElementById('lf-next');
    if (prevBtn) prevBtn.disabled = currentStep === 1;
    if (nextBtn) nextBtn.textContent = currentStep === 6 ? '처음으로' : '다음';
    syncDoneUI();
    if (!(opts && opts.scroll === false)) scrollToTrackTop();
    try { window.dispatchEvent(new CustomEvent('lf-step-change', { detail: { step: currentStep } })); } catch (e) {}
  }

  function parsePosting(rawText) {
    var safeText = (window.JCPiiMask && typeof window.JCPiiMask.mask === 'function')
      ? window.JCPiiMask.mask(rawText).text
      : rawText;

    var lines = safeText.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var must = [];
    var nice = [];
    var mode = 'must';

    lines.forEach(function (line) {
      if (/우대|가점|선호|nice/i.test(line)) { mode = 'nice'; return; }
      if (/필수|자격|요건|must/i.test(line)) { mode = 'must'; return; }
      var clean = line.replace(/^[-•*·\d.)\s]+/, '').trim();
      if (!clean) return;
      if (mode === 'nice') nice.push(clean);
      else must.push(clean);
    });

    var kwRegex = /(React|TypeScript|JavaScript|HTML|CSS|Python|SQL|Git|API|UI\/UX|Figma|프로토타이핑|접근성|리서치|지표|전환율|직업상담사|고용24|국민취업지원제도|노동법|고용보험|협업|포트폴리오|면접|데이터)/gi;
    var kws = [];
    var m;
    while ((m = kwRegex.exec(safeText)) !== null) {
      if (kws.indexOf(m[1]) < 0) kws.push(m[1]);
    }
    return { must: must, nice: nice, keywords: kws.slice(0, 10), text: safeText };
  }

  function matchWitwTools(roleKey, parsed) {
    // 구직자 전용 위트(WITW) 실전 도구 풀: KSA·직무분석 · 기업분석 · 자소서/서류 · 포폴 · 면접 · 직업/산업정보만 매칭 (상담사 전용 도구 제외)
    var seekerPool = ['dacum', 'company', 'layer-merge', 'surgery', 'portfolio', 'interview', 'trait-flip', 'fin-lab', 'outlook', 'emerging', 'thermometer', 'careernet', 'cert', 'valuechain'];
    var preferredIds = ['dacum', 'company', 'layer-merge', 'portfolio', 'interview', 'emerging'];
    if (roleKey === 'pm') preferredIds = ['dacum', 'company', 'fin-lab', 'layer-merge', 'portfolio', 'interview'];
    if (roleKey === 'design') preferredIds = ['dacum', 'portfolio', 'layer-merge', 'surgery', 'interview', 'trait-flip'];
    if (roleKey === 'counsel') preferredIds = ['dacum', 'careernet', 'cert', 'layer-merge', 'surgery', 'interview'];

    var txt = (parsed && parsed.text) ? parsed.text : '';
    var boosted = [];
    if (/자격|기사|면허|직업상담사/.test(txt)) boosted.push('cert');
    if (/재무|매출|투자|상장|기업/.test(txt)) boosted.push('fin-lab');
    if (/AI|로봇|반도체|신산업|클라우드/i.test(txt)) boosted.push('emerging');
    if (/산업|전망|트렌드|밸류체인/.test(txt)) boosted.push('outlook');
    if (/이력서|자소서|서류/.test(txt)) boosted.push('surgery');

    var order = [];
    boosted.concat(preferredIds).concat(seekerPool).forEach(function (id) {
      if (seekerPool.indexOf(id) >= 0 && order.indexOf(id) < 0) order.push(id);
    });

    var picked = [];
    order.forEach(function (id) {
      if (picked.length >= 6) return;
      var found = TOOLS.find(function (t) { return t.id === id; });
      if (found) picked.push(found);
    });
    return picked.slice(0, 6);
  }

  function renderSkillChips(roleKey) {
    var box = document.getElementById('lf-skill-chips');
    if (!box) return;
    var list = ROLE_SKILLS[roleKey] || ROLE_SKILLS.dev;
    box.innerHTML = list.map(function (sk) {
      var on = !!selectedSkills[sk];
      return '<button type="button" class="lf-skill-chip" data-skill="' + esc(sk) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(sk) + '</button>';
    }).join('');
  }

  function getUserSkills() {
    var out = Object.keys(selectedSkills).filter(function (k) { return selectedSkills[k]; });
    var raw = ((document.getElementById('lf-my-skills') || {}).value || '').trim();
    if (raw) {
      raw.split(/[,/\n]+/).forEach(function (s) {
        var t = s.trim();
        if (t && out.indexOf(t) < 0) out.push(t);
      });
    }
    return out;
  }

  function renderSkillGap(parsed) {
    var out = document.getElementById('lf-gap-out');
    var badge = document.getElementById('lf-gap-badge');
    if (!out) return;
    var reqKws = parsed.keywords || [];
    var mySkills = getUserSkills();
    var myLow = mySkills.map(function (s) { return s.toLowerCase(); });

    var matched = [];
    var missing = [];
    reqKws.forEach(function (kw) {
      var hit = myLow.some(function (ms) {
        return ms === kw.toLowerCase() || ms.indexOf(kw.toLowerCase()) >= 0 || kw.toLowerCase().indexOf(ms) >= 0;
      });
      if (hit) matched.push(kw);
      else missing.push(kw);
    });

    var pct = reqKws.length ? Math.round((matched.length / reqKws.length) * 100) : 0;
    if (badge) {
      badge.textContent = '공고 매칭률 ' + pct + '% (' + matched.length + '/' + reqKws.length + ')';
      badge.title = '공고에서 추출한 핵심 키워드 ' + reqKws.length + '개 중 내 보유 스킬로 충족한 키워드 ' + matched.length + '개의 비율입니다.';
    }
    var roleKey = (document.getElementById('lf-role') || {}).value || 'dev';
    var rawNow = (document.getElementById('lf-posting-text') || {}).value || '';
    var expNow = ((document.getElementById('lf-my-exp') || {}).value || '').trim();
    var isSampleScenario = !!sampleRoleOf(rawNow) && isDefaultSkills(roleKey) && !expNow;
    var defSk = defaultSkillsFor(roleKey);
    var gapFlag = isSampleScenario
      ? flagBlock('기본값 예시', '스킬 칩 ' + defSk.length + '개(' + defSk.join('·') + ')는 미리 체크된 기본값이고 공고도 샘플입니다. 칩을 바꾸거나 공고를 넣으면 내 조건 기준으로 다시 계산합니다.', false)
      : flagBlock('내 조건 기준', '입력·체크한 공고와 내 스킬 기준으로 계산했습니다.', true);

    var defenseTip = missing.length
      ? ('부족 역량(' + missing.slice(0, 3).join(' · ') + ')은 Track 03 자소서에서 유사 경험·학습 산출물로 방어하고, Track 04 포폴에 학습 검증 1장을 추가하세요.')
      : (reqKws.length ? '공고 핵심 키워드를 모두 보유했습니다! Track 03·04에서 정량 수치와 의사결정 근거로 차별화하세요.' : 'Track 01에서 공고와 내 보유 스킬을 선택하면 매칭률이 자동 계산됩니다.');

    out.innerHTML =
      gapFlag +
      '<div class="lf-bar-row" style="margin-bottom:0.4rem" title="공고 매칭률 = 공고 핵심 키워드 중 내 스킬로 충족한 키워드의 비율"><span>스킬 매칭</span><div class="lf-bar-track"><div class="lf-bar-fill" style="transform:scaleX(' + (pct / 100).toFixed(2) + ')"></div></div><span class="num">' + pct + '%</span></div>' +
      '<div class="lf-gap-grid">' +
        '<div class="lf-gap-col">' +
          '<div class="lf-label">충족한 공고 역량 (' + matched.length + ')</div>' +
          '<div class="lf-chip-row">' +
            (matched.length ? matched.map(function (k) { return '<span class="lf-chip accent">' + esc(k) + ' ' + IC.check + '</span>'; }).join('') : '<span class="lf-chip">Track 01에서 내 스킬을 눌러 선택해 보세요</span>') +
          '</div>' +
        '</div>' +
        '<div class="lf-gap-col">' +
          '<div class="lf-label">보완·방어 필요 역량 (' + missing.length + ')</div>' +
          '<div class="lf-chip-row">' +
            (missing.length ? missing.map(function (k) { return '<span class="lf-chip warn">' + esc(k) + '</span>'; }).join('') : '<span class="lf-chip accent">누락 키워드 없음</span>') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<p class="lf-item-desc" style="margin-top:0.65rem;color:var(--ink)"><strong>보완 전략:</strong> ' + esc(defenseTip) + '</p>';
  }

  var MODEL_FAMILY_LABELS = {
    Gemini: 'Gemini (Carbon·Neon·Hydrogen)',
    GPT: 'GPT (~6.2 아스트라)',
    Claude: 'Claude (Opus 5.5·Fable 5.2)'
  };

  function analyzeAiWash(raw) {
    var text = String(raw || '');
    var hits = [];
    var catCounts = { translation: 0, connector: 0, cliche: 0, structure: 0 };
    var modelScores = { Gemini: 0, GPT: 0, Claude: 0 };
    var totalWeight = 0;

    AI_PATTERNS.forEach(function (p) {
      try {
        var re = new RegExp(p.regex, 'gm');
        var m;
        var matchedSamples = [];
        while ((m = re.exec(text)) !== null) {
          var frag = m[0].replace(/^[.?!\n\s]+/, '').trim();
          if (frag && matchedSamples.indexOf(frag) < 0) matchedSamples.push(frag);
          if (matchedSamples.length >= 3) break;
          if (m[0].length === 0) re.lastIndex += 1;
        }
        if (matchedSamples.length) {
          hits.push({ p: p, matches: matchedSamples });
          catCounts[p.cat] = (catCounts[p.cat] || 0) + matchedSamples.length;
          totalWeight += (p.weight || 5) * matchedSamples.length;
          var mlist = (p.models || []).filter(function (md) { return md in modelScores; });
          // 단일 계열 고유 패턴에는 가중치를 1.35배 부여해 3사 판별 정확도를 높인다
          var boost = mlist.length === 1 ? 1.35 : 1;
          mlist.forEach(function (md) {
            modelScores[md] += (p.weight || 5) * matchedSamples.length * boost;
          });
        }
      } catch (e) {}
    });

    // 문체론(Stylometry) · 구조/리듬 진단 (KatFishNet ACL + 버스티니스 + 3사 최신 계열 구조 지문)
    var sentences = text.split(/[.?!\n]+/).map(function (s) { return s.trim(); }).filter(function (s) { return s.length >= 6; });
    var rhythmFlags = [];
    var rhythmWeight = 0;

    if (sentences.length >= 4) {
      var lens = sentences.map(function (s) { return s.length; });
      var mean = lens.reduce(function (a, b) { return a + b; }, 0) / lens.length;
      var variance = lens.reduce(function (a, b) { return a + Math.pow(b - mean, 2); }, 0) / lens.length;
      var cv = mean > 0 ? Math.sqrt(variance) / mean : 1;
      if (cv < 0.28) {
        rhythmFlags.push('문장 길이 균일도 경고 (버스티니스 낮음 · 편차 ' + Math.round(cv * 100) + '%): AI처럼 문장 길이가 비슷하게 정렬돼 있습니다. 15~20자 짧은 단문과 긴 문장을 섞어 호흡을 깨세요.');
        rhythmWeight += 14;
        modelScores.Gemini += 4;
        modelScores.GPT += 4;
      }
      var commas = (text.match(/,/g) || []).length;
      var commaPerSent = commas / sentences.length;
      if (commaPerSent >= 1.4) {
        rhythmFlags.push('쉼표 밀도 과다 (문장당 ' + commaPerSent.toFixed(1) + '개 · KatFishNet 핵심 지표): 한국어 자연문 대비 쉼표가 많습니다. 쉼표로 잇지 말고 문장을 두 개로 끊어 보세요.');
        rhythmWeight += 12;
        modelScores.Gemini += 3;
      }
    }

    var endingRun = 0;
    var maxEndingRun = 0;
    sentences.forEach(function (s) {
      if (/(?:습니다|였습니다|했습니다|됩니다|겠습니다)$/.test(s)) {
        endingRun += 1;
        if (endingRun > maxEndingRun) maxEndingRun = endingRun;
      } else {
        endingRun = 0;
      }
    });
    if (maxEndingRun >= 4) {
      rhythmFlags.push('동일 종결어미 연속 반복 (' + maxEndingRun + '문장 연속 ~습니다): 단조로운 기계 리듬이 생깁니다. 중간에 짧은 단문이나 다른 서술어미로 리듬을 바꾸세요.');
      rhythmWeight += 10;
      modelScores.Gemini += 5;
    }

    var selfSubj = (text.match(/(?:^|[.?!\n]\s*)(?:저는|제가)/g) || []).length;
    if (selfSubj >= 3) {
      rhythmFlags.push('「저는 / 제가」 주어 반복 (' + selfSubj + '회): AI 초안의 대표 습관입니다. 주어를 «당시 프로젝트에서», «그 문제를 풀기 위해»처럼 행동·사건 중심으로 바꾸세요.');
      rhythmWeight += 8;
    }

    // 추상 한자어 동사 밀도 (Gemini Carbon·Neon·Hydrogen & GPT Astra 공통 지문)
    var absHits = (text.match(/(?:기여|창출|도출|극대화|최적화|구현|확보|달성|강화|제고|함양|배양|도모|이바지|고도화|내재화|선도)/g) || []).length;
    if (absHits >= 4) {
      rhythmFlags.push('추상 한자어 밀도 높음 (' + absHits + '회): «기여·극대화·도출·구현» 같은 보고서 명사 대신 실제 행동 동사(줄였다·고쳤다·설계했다)로 바꾸세요.');
      rhythmWeight += Math.min(16, absHits * 2);
      modelScores.Gemini += absHits * 1.5;
      modelScores.GPT += absHits * 1.0;
    }

    var aiScore = Math.min(100, Math.round(totalWeight * 1.35 + rhythmWeight));
    var topModel = '균형(자연스러움)';
    /* KPI 카드(390px 2×2)에는 가족명만 붙인다. 계열명 전체는 카드 아래 알약 줄이 맡는다(2026-12-09). */
    var topModelShort = '자연스러움';
    if (aiScore >= 22) {
      var best = Object.keys(modelScores).sort(function (a, b) { return modelScores[b] - modelScores[a]; })[0];
      if (modelScores[best] > 0) {
        topModel = (MODEL_FAMILY_LABELS[best] || best) + ' 우세';
        topModelShort = best;
      } else {
        topModel = '3사 공통 AI 패턴';
        topModelShort = '3사 공통';
      }
    }

    var sumM = modelScores.Gemini + modelScores.GPT + modelScores.Claude;
    var modelPct = {
      Gemini: sumM > 0 ? Math.round((modelScores.Gemini / sumM) * 100) : 0,
      GPT: sumM > 0 ? Math.round((modelScores.GPT / sumM) * 100) : 0,
      Claude: sumM > 0 ? Math.round((modelScores.Claude / sumM) * 100) : 0
    };

    return {
      hits: hits,
      catCounts: catCounts,
      rhythmFlags: rhythmFlags,
      aiScore: aiScore,
      topModel: topModel,
      topModelShort: topModelShort,
      modelPct: modelPct
    };
  }

  function renderDraftDiagnosis() {
    var ta = document.getElementById('lf-draft-text');
    var limEl = document.getElementById('lf-draft-limit');
    var out = document.getElementById('lf-draft-stats');
    if (!ta || !out) return;
    var raw = ta.value || '';
    var withSpace = raw.length;
    var noSpace = raw.replace(/\s+/g, '').length;
    var limit = Math.max(50, Number((limEl && limEl.value) || 700));
    var ratio = Math.round((withSpace / limit) * 100);

    var ctx = getUserContext();
    var reqKws = ctx.keywords || [];
    var hitKws = reqKws.filter(function (k) { return raw.toLowerCase().indexOf(k.toLowerCase()) >= 0; });
    var kwRate = reqKws.length ? Math.round((hitKws.length / reqKws.length) * 100) : 0;
    var numHits = (raw.match(/\d+(?:\.\d+)?\s*(?:%|명|건|회|배|개월|주|일|시간|초|만|원|px|ms)/g) || []);

    if (!withSpace) {
      out.innerHTML = '<div class="lf-q-empty">초안을 입력하거나 위의 <strong>AI 초안 예시</strong>를 눌러 보세요. 3사(GPT·Claude·Gemini) 말투 패턴과 문장 리듬을 진단해 사람 말투 대안을 제시합니다.</div>';
      return;
    }

    var wash = analyzeAiWash(raw);
    var lenClass = withSpace > limit ? 'warn' : (ratio >= 80 ? 'ok' : '');
    var aiClass = wash.aiScore >= 55 ? 'warn' : (wash.aiScore <= 20 ? 'ok' : '');

    // 원문 마킹 하이라이트 생성
    var hlHtml = esc(raw);
    var markedTokens = [];
    wash.hits.forEach(function (h) {
      h.matches.forEach(function (m) {
        if (m && markedTokens.indexOf(m) < 0) markedTokens.push(m);
      });
    });
    markedTokens.sort(function (a, b) { return b.length - a.length; });
    markedTokens.forEach(function (tok) {
      var safeTok = esc(tok);
      hlHtml = hlHtml.split(safeTok).join('<mark class="lf-ai-mark">' + safeTok + '</mark>');
    });

    var bars = [
      { k: '번역투·어휘', v: Math.min(100, wash.catCounts.translation * 22) },
      { k: '기계 접속사', v: Math.min(100, wash.catCounts.connector * 28) },
      { k: '판박이 클리셰', v: Math.min(100, wash.catCounts.cliche * 28) },
      { k: '구조·리듬', v: Math.min(100, (wash.catCounts.structure + wash.rhythmFlags.length) * 28) }
    ];

    out.innerHTML =
      (raw === AI_SAMPLE_DRAFT ? '<div class="lf-q-empty" style="margin-bottom:0.75rem">지금 보이는 수치는 <strong>예시 초안</strong> 기준입니다. 내 초안을 붙여 넣으면 내 결과로 바뀝니다.</div>' : '') +
      '<div class="lf-stat-grid">' +
        '<div class="lf-stat-box"><div class="lf-stat-k">글자수 (공백 포함/제외)</div><div class="lf-stat-v num ' + lenClass + '">' + withSpace + ' / ' + noSpace + '자</div></div>' +
        '<div class="lf-stat-box"><div class="lf-stat-k">공고 키워드 반영률</div><div class="lf-stat-v num ' + (kwRate >= 40 ? 'ok' : 'warn') + '">' + kwRate + '% (' + hitKws.length + '/' + reqKws.length + ')</div></div>' +
        '<div class="lf-stat-box"><div class="lf-stat-k">AI 말투 의심 지수</div><div class="lf-stat-v num ' + aiClass + '" title="' + esc(wash.topModel) + '">' + wash.aiScore + '%<span class="lf-stat-tag"> · ' + esc(wash.topModelShort) + '</span></div></div>' +
        '<div class="lf-stat-box"><div class="lf-stat-k">정량 수치 / 탐지 패턴</div><div class="lf-stat-v num">' + numHits.length + '건 / ' + wash.hits.length + '종</div></div>' +
      '</div>' +
      '<div class="lf-bars">' +
        bars.map(function (b) {
          return '<div class="lf-bar-row"><span>' + b.k + '</span><div class="lf-bar-track"><div class="lf-bar-fill" style="transform:scaleX(' + (b.v / 100).toFixed(2) + ')"></div></div><span class="num">' + b.v + '%</span></div>';
        }).join('') +
      '</div>' +
      (wash.aiScore >= 22 && wash.modelPct
        ? '<div class="lf-iv-bar" style="margin:0.55rem 0 0.7rem;flex-wrap:wrap">' +
            '<span class="lf-pill">Gemini(Carbon·Neon·Hydrogen) ' + wash.modelPct.Gemini + '%</span>' +
            '<span class="lf-pill">GPT(~6.2 아스트라) ' + wash.modelPct.GPT + '%</span>' +
            '<span class="lf-pill">Claude(Opus 5.5·Fable 5.2) ' + wash.modelPct.Claude + '%</span>' +
          '</div>'
        : '') +
      '<div class="lf-label">원문 AI 패턴 마킹 (주황 밑줄 부분을 아래 대안으로 직접 다듬어 보세요)</div>' +
      '<div class="lf-ai-hl">' + hlHtml + '</div>' +
      (wash.rhythmFlags.length
        ? '<div class="lf-rhythm-list">' + wash.rhythmFlags.map(function (rf) { return '<div class="lf-rhythm-item">' + IC.bolt + ' ' + esc(rf) + '</div>'; }).join('') + '</div>'
        : '') +
      (wash.hits.length
        ? '<div class="lf-ai-cards">' + wash.hits.map(function (h) {
            var sampleMatch = h.matches[0] || '';
            return (
              '<div class="lf-ai-card">' +
                '<div class="lf-ai-card-top">' +
                  '<span class="lf-ai-phrase">「' + esc(sampleMatch) + '」</span>' +
                  '<div class="lf-iv-bar">' +
                    (h.p.models || []).map(function (md) { return '<span class="lf-pill">' + esc(md) + ' 빈출</span>'; }).join('') +
                  '</div>' +
                '</div>' +
                '<p class="lf-item-desc">' + esc(h.p.why) + '</p>' +
                '<div class="lf-alt-row"><span class="lf-label" style="margin:0;font-size:0.74rem">사람 말투 대안:</span>' +
                  (h.p.alts || []).map(function (alt) {
                    var canSwap = !/^\(|두 문장|삭제|교체|풀기|압축|남기기/.test(alt);
                    return canSwap
                      ? '<button type="button" class="lf-alt-btn" data-swap-from="' + esc(sampleMatch) + '" data-swap-to="' + esc(alt) + '" title="클릭하면 이 표현만 대안으로 교체합니다">' + esc(alt) + ' ' + IC.swap + '</button>'
                      : '<span class="lf-chip">' + esc(alt) + '</span>';
                  }).join('') +
                '</div>' +
              '</div>'
            );
          }).join('') + '</div>'
        : '<div class="lf-q-empty" style="color:var(--lime)">탐지된 기계적 AI 표현이 없습니다! 사람 특유의 담백한 호흡이 잘 살아 있습니다.</div>');

    out.querySelectorAll('[data-swap-from]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var from = btn.getAttribute('data-swap-from') || '';
        var to = btn.getAttribute('data-swap-to') || '';
        if (!from || !to) return;
        draftHistory.push(ta.value);
        if (draftHistory.length > 20) draftHistory.shift();
        ta.value = ta.value.replace(from, to);
        var undoBtn = document.getElementById('lf-undo-draft');
        if (undoBtn) undoBtn.disabled = draftHistory.length === 0;
        renderDraftDiagnosis();
      });
    });
  }

  function updateTimerUI() {
    var clock = document.getElementById('lf-timer-clock');
    var phaseEl = document.getElementById('lf-timer-phase');
    var bar = document.getElementById('lf-timer-bar');
    var pace = INTERVIEW_PACE[String(timerSec)] || { intro: 10, case: 35, link: 15 };
    var elapsed = Math.max(0, timerSec - timerLeft);

    if (clock) clock.textContent = Math.max(0, timerLeft).toFixed(1) + 's';
    if (bar) bar.style.transform = 'scaleX(' + Math.max(0, timerLeft / timerSec).toFixed(3) + ')';
    if (phaseEl) {
      if (timerLeft <= 0) phaseEl.textContent = '종료 · 핵심 한 문장으로 마무리!';
      else if (!timerId && elapsed === 0) phaseEl.textContent = '대기 · 도입 ' + pace.intro + '초 → 사례 ' + pace.case + '초 → 연결 ' + pace.link + '초';
      else if (elapsed < pace.intro) phaseEl.textContent = '① 도입 구간 (결론 선제시 · ' + pace.intro + '초)';
      else if (elapsed < pace.intro + pace.case) phaseEl.textContent = '② 사례 구간 (행동·기준·수치 · ' + pace.case + '초)';
      else phaseEl.textContent = '③ 직무 연결 구간 (입사 후 기여 · ' + pace.link + '초)';
    }
  }

  function stopInterviewTimer() {
    if (timerId) { clearInterval(timerId); timerId = 0; }
    var startBtn = document.getElementById('lf-timer-start');
    if (startBtn) startBtn.innerHTML = '시작 ' + IC.play;
  }

  function toggleInterviewTimer() {
    var startBtn = document.getElementById('lf-timer-start');
    if (timerId) {
      stopInterviewTimer();
      updateTimerUI();
      return;
    }
    if (timerLeft <= 0) timerLeft = timerSec;
    if (startBtn) startBtn.innerHTML = '일시정지 ' + IC.stop;
    timerId = setInterval(function () {
      timerLeft = Math.max(0, timerLeft - 0.1);
      updateTimerUI();
      if (timerLeft <= 0) stopInterviewTimer();
    }, 100);
    updateTimerUI();
  }

  var ROLE_SAMPLE_NAMES = { dev: '웹개발', pm: '기획·PM', design: '디자인', counsel: '직업상담' };

  function sampleRoleOf(text) {
    var keys = Object.keys(ROLE_SAMPLES);
    for (var i = 0; i < keys.length; i++) {
      if (ROLE_SAMPLES[keys[i]].text === text) return keys[i];
    }
    return '';
  }
  function defaultSkillsFor(roleKey) { return (ROLE_SKILLS[roleKey] || []).slice(0, 3); }
  function isDefaultSkills(roleKey) {
    var def = defaultSkillsFor(roleKey);
    var cur = Object.keys(selectedSkills).filter(function (k) { return selectedSkills[k]; });
    if (cur.length !== def.length) return false;
    for (var i = 0; i < def.length; i++) { if (!selectedSkills[def[i]]) return false; }
    var extra = ((document.getElementById('lf-my-skills') || {}).value || '').trim();
    return !extra;
  }
  /* 위트 실데이터 기준 — 랜도파이 화면에 보여 주는 자격증·기업 숫자와 확인일은 여기 한 곳에서만 만든다.
     원천(저장소 데이터 파일에서 직접 확인 — 2026-12-29):
       · cert/data/certifications.json metadata — counts.total 830(513·212·101·4), generated_at 2026-11-15
       · company/data/companies.json meta — 대기업 3,521 + 중견기업 3,946 + 공공기관 355, built_at 2026-11-21
       · company/data/local-public.json meta — total 1,315, as_of 2026-06-30, built_at 2026-11-19
       · company/data/gangso.json meta — counts.new 1,029, as_of 2026-12-02
     합계 3,521 + 3,946 + 355 + 1,315 + 1,029 = 10,166곳 · 정리 시점 2026-11-19~12-02. */
  var DATA_BASIS = {
    cert: {
      count: 830,
      curated: '2026-11-15',
      breakdown: '국가기술자격 513 · 국가전문자격 212 · 국가공인 민간자격 101 · 국가주관 능력검정 4',
      sources: '공공데이터포털·국가법령정보센터·Q-net·민간자격정보서비스',
      titleSources: '공공데이터포털(data.go.kr)·국가법령정보센터·Q-net·민간자격정보서비스'
    },
    company: {
      count: 10166,
      curatedFrom: '2026-11-19',
      curatedTo: '2026-12-02',
      breakdown: '대기업 3,521 · 중견기업 3,946 · 중앙 공공기관 355 · 지방 공공기관 1,315 · 강소기업 신규 1,029',
      sources: '공정거래위원회·알리오·중견기업정보마당·국민연금공단·행정안전부·고용노동부·서울시',
      titleDates: '공정거래위원회 2026년 공시대상기업집단 지정 결과(2026-05-01)·알리오 2026년 3분기·중견기업정보마당(2026-11-16 기준)·행정안전부 지방공공기관 현황(2026-06-30 기준)·국민연금공단 가입 사업장(2026-09)·고용노동부·서울시 강소기업 명단(2026-12-02)'
    }
  };

  /* 「데이터 기준」 한 줄과 title을 DATA_BASIS 한 곳에서 렌더한다(HTML에 날짜를 따로 적지 않는다). */
  function renderDataBasis() {
    var el = document.getElementById('lf-tools-basis');
    if (!el) return;
    var cert = DATA_BASIS.cert, comp = DATA_BASIS.company;
    var certN = cert.count.toLocaleString('ko-KR');
    var compN = comp.count.toLocaleString('ko-KR');
    el.innerHTML = '데이터 기준 — <b>자격증 ' + certN + '건</b>(' + esc(cert.curated) + ' 정리 · ' + esc(cert.sources) + ') · ' +
      '<b>기업·기관 ' + compN + '곳</b>(' + esc(comp.curatedFrom) + '~' + esc(comp.curatedTo.slice(5)) + ' 정리 · ' + esc(comp.sources) + ')';
    el.title = '자격증 도감 — ' + cert.titleSources + ' 공개 자료를 ' + cert.curated + ' 정리(' + certN + '건: ' + cert.breakdown + '). ' +
      '기업 명함첩 — ' + comp.titleDates + '으로 정리한 기업·기관 ' + compN + '곳(' + comp.breakdown + ').';
  }

  function flagBlock(flagText, noteText, mine) {
    return '<p class="lf-flag-note"><span class="lf-flag' + (mine ? ' is-mine' : '') + '">' + esc(flagText) + '</span><span>' + esc(noteText) + '</span></p>';
  }
  /* 트랙 1 입력칸 위 «샘플/기본값 예시» ↔ «내 조건 기준» 꼬리표 */
  function syncPostingFlag() {
    var ta = document.getElementById('lf-posting-text');
    var raw = ta ? (ta.value || '') : '';
    var preview = document.getElementById('lf-image-preview');
    var hasImg = !!(preview && preview.style.display === 'block' && preview.getAttribute('src'));
    var sRole = sampleRoleOf(raw);
    var isSample = !!sRole && !hasImg;
    var flag = document.getElementById('lf-posting-flag');
    var note = document.getElementById('lf-posting-flag-note');
    var oneBtn = document.getElementById('lf-oneclick-sample');
    if (oneBtn) oneBtn.textContent = isSample ? '샘플 공고로 체험하기' : '샘플 공고 다시 채우기';
    if (flag) {
      flag.textContent = isSample ? '샘플/기본값 예시' : '내 조건 기준';
      flag.classList.toggle('is-mine', !isSample);
    }
    if (note) {
      if (isSample) note.textContent = '지금 채워진 글은 미리 준비한 샘플 공고(' + (ROLE_SAMPLE_NAMES[sRole] || sRole) + ')입니다. 직접 붙여 넣거나 고치면 «내 조건 기준»으로 바뀝니다.';
      else if (hasImg) note.textContent = '첨부한 공고 이미지는 브라우저 안에서만 열리며, 내 조건 기준으로 분석합니다.';
      else if (!raw.trim()) note.textContent = '아직 공고가 비어 있습니다. 공고 본문을 붙여 넣거나 위의 샘플 칩을 눌러 시작하세요.';
      else note.textContent = '직접 입력한 공고 기준입니다. 공고를 바꾸면 결과도 바로 다시 계산됩니다.';
    }
  }

  function renderAllTracks() {
    var roleKey = (document.getElementById('lf-role') || {}).value || 'dev';
    var rawText = (document.getElementById('lf-posting-text') || {}).value || '';
    var companyUrl = (document.getElementById('lf-company-url') || {}).value || '';
    var myExp = ((document.getElementById('lf-my-exp') || {}).value || '').trim();
    var parsed = parsedOverride || parsePosting(rawText);
    var sample = ROLE_SAMPLES[roleKey] || ROLE_SAMPLES.dev;
    syncPostingFlag();
    var sampleRole = sampleRoleOf(rawText);
    var isSamplePosting = !!sampleRole;
    var sampleLabel = sampleRole ? (ROLE_SAMPLE_NAMES[sampleRole] || sampleRole) : '';
    var defaultSk = defaultSkillsFor(roleKey);
    var isSampleScenario = isSamplePosting && isDefaultSkills(roleKey) && !myExp;
    var postingFlag = isSamplePosting
      ? flagBlock('샘플/기본값 예시', '지금 보이는 분석은 미리 준비한 샘플 공고(' + sampleLabel + ') 기준입니다. 내 공고를 붙여 넣으면 내 결과로 바뀝니다.', false)
      : flagBlock('내 조건 기준', '직접 입력한 공고 기준으로 분석했습니다.', true);
    var scenarioFlag = isSampleScenario
      ? flagBlock('샘플/기본값 예시', '지금 내용은 샘플 공고와 기본 스킬 ' + defaultSk.length + '개(' + defaultSk.join('·') + ') 기준 예시입니다. 내 공고를 붙여 넣거나 스킬·경험을 바꾸면 내 조건 기준으로 바뀝니다.', false)
      : flagBlock('내 조건 기준', '입력한 공고·직군·내 스킬 기준으로 만들었습니다.', true);
    var summaryEl = document.getElementById('lf-parsed-summary');
    if (summaryEl) {
      summaryEl.textContent = (parsedOverride && parsedOverride.summary)
        ? parsedOverride.summary
        : ('지원 직무: ' + (ROLE_LABELS[roleKey] || roleKey) + ' · 필수 ' + parsed.must.length + '건 · 우대 ' + parsed.nice.length + '건');
    }

    // Track 2: 4축 시그널 바 + 필수/우대 해체
    var breakdownEl = document.getElementById('lf-breakdown-out');
    if (breakdownEl) {
      var bars = [
        { k: '필수 요건', v: Math.min(100, parsed.must.length * 32), t: '공고에서 읽어낸 필수 자격 항목 수 × 32% (최대 100%). 공고 요건의 분량 신호이며 합격 확률이 아닙니다.' },
        { k: '우대 요건', v: Math.min(100, parsed.nice.length * 35), t: '공고에서 읽어낸 우대 사항 항목 수 × 35% (최대 100%).' },
        { k: '핵심 키워드', v: Math.min(100, parsed.keywords.length * 18), t: '공고에서 찾은 핵심 키워드 수 × 18% (최대 100%).' },
        { k: '협업·성과', v: /협업|지표|개선|상담|리서치/i.test(parsed.text || rawText) ? 88 : 35, t: '공고에 «협업·지표·개선·상담·리서치» 중 하나라도 있으면 88%, 없으면 35%.' }
      ];
      breakdownEl.innerHTML = postingFlag +
        '<div class="lf-bars">' +
          bars.map(function (b) {
            return '<div class="lf-bar-row" title="' + esc(b.t) + '"><span>' + b.k + '</span><div class="lf-bar-track"><div class="lf-bar-fill" style="transform:scaleX(' + (b.v / 100).toFixed(2) + ')"></div></div><span class="num">' + b.v + '%</span></div>';
          }).join('') +
        '</div>' +
        '<p class="lf-bar-note" id="lf-breakdown-bars-note">막대 4종은 공고에서 읽어낸 항목 수를 0~100%로 늘린 분량 신호입니다(합격 확률 아님). 내 스킬과 공고 키워드가 맞는 비율은 오른쪽 «공고 매칭률»에 따로 나옵니다.</p>' +
        '<div class="lf-field">' +
          '<div class="lf-label">추출된 핵심 키워드</div>' +
          '<div class="lf-chip-row">' +
            (parsed.keywords.length
              ? parsed.keywords.map(function (k) { return '<span class="lf-chip accent">' + esc(k) + '</span>'; }).join('')
              : '<span class="lf-chip">Track 01에서 공고를 입력해 분석해 보세요</span>') +
          '</div>' +
        '</div>' +
        '<div class="lf-field">' +
          '<div class="lf-label">필수 자격 (Must-have · ' + parsed.must.length + '건)</div>' +
          '<ul class="lf-list">' +
            (parsed.must.length ? parsed.must : ['Track 01에 공고 본문이나 URL을 입력해 주세요.']).map(function (x) {
              return '<li class="lf-item"><p class="lf-item-desc">• ' + esc(x) + '</p></li>';
            }).join('') +
          '</ul>' +
        '</div>' +
        '<div class="lf-field">' +
          '<div class="lf-label">우대 사항 (Nice-to-have · ' + parsed.nice.length + '건)</div>' +
          '<ul class="lf-list">' +
            (parsed.nice.length ? parsed.nice : ['우대 사항이 별도로 표시되지 않았습니다.']).map(function (x) {
              return '<li class="lf-item"><p class="lf-item-desc">• ' + esc(x) + '</p></li>';
            }).join('') +
          '</ul>' +
        '</div>';
    }

    var toolsEl = document.getElementById('lf-witw-tools-out');
    if (toolsEl) {
      var matchedTools = matchWitwTools(roleKey, parsed);
      toolsEl.innerHTML = '<div class="lf-tool-grid">' + matchedTools.map(function (t) {
        var href = t.href ? ('/' + t.href.replace(/^\.?\//, '')) : ('/' + t.id + '/');
        var badge = t.badge ? ('<span class="lf-pill" style="align-self:flex-start;margin-bottom:0.15rem">' + esc(t.badge) + '</span>') : '';
        var tn = t.name || t.title || t.id;
        return (
          '<a class="lf-tool-card" href="' + href + '" target="_blank" rel="noopener noreferrer" title="' + esc(tn) + ' — 새 탭에서 열기" aria-label="' + esc(tn) + ' — 새 탭에서 열기">' +
            '<span class="lf-tool-ext" aria-hidden="true">' + IC.ext + '</span>' +
            badge +
            '<span class="lf-tool-name">' + esc(tn) + '</span>' +
            '<span class="lf-tool-desc">' + esc(t.desc || t.sub || '위트(WITW) 구직자 실전 도구 — 새 탭에서 열기') + '</span>' +
          '</a>'
        );
      }).join('') + '</div>';
    }

    renderSkillGap(parsed);
    renderDraftDiagnosis();

    // Track 3: 자소서 전략
    var essayEl = document.getElementById('lf-essay-out');
    if (essayEl) {
      var topKw = parsed.keywords.slice(0, 4).join(' · ') || '직무 핵심 역량';
      var mySkList = getUserSkills().slice(0, 4).join(' · ');
      var hasSession = false;
      try { hasSession = /^[A-Za-z0-9._-]{20,}$/.test(localStorage.getItem('jc-sync-session') || ''); } catch (e) {}
      var companyName = (parsedOverride && parsedOverride.company) ? parsedOverride.company : '';
      var companyBrief = (parsedOverride && parsedOverride.companyBrief) ? parsedOverride.companyBrief : '';
      var hostLabel = '';
      if (companyUrl) {
        try { hostLabel = new URL(companyUrl).hostname.replace(/^www\./, ''); } catch (e) { hostLabel = ''; }
      }
      var companyText = companyBrief
        ? ((companyName ? ('<strong>' + esc(companyName) + '</strong> · ') : '') + esc(companyBrief) + (parsedOverride && parsedOverride.byok ? ' <span class="lf-pill">위트 비서(내 키) 연동</span>' : ' <span class="lf-pill">공고·무료 AI 분석</span>'))
        : (companyUrl
            ? ('채용공고 출처(<strong>' + esc(companyName || hostLabel || '입력 URL') + '</strong>)를 트랙 1에서 <strong>공고 분석 시작</strong>으로 읽으면 기업 방향·인재상 연결 포인트를 자동으로 정리합니다. ' + (hasSession ? '<span class="lf-pill">위트 로그인(내 키) 활성</span>' : '<a href="/company/" target="_blank" rel="noopener noreferrer" style="color:var(--lime)" title="위트 기업 명함첩에서 찾기 (새 탭)" aria-label="위트 기업 명함첩에서 찾기 (새 탭)">위트 기업 명함첩에서 찾기 ' + IC.ext + '</a>'))
            : 'Track 01에 채용공고 본문을 붙여 넣으면 기업 사업 방향·인재상 연결 포인트를 함께 정리합니다. (위트 로그인·내 Gemini 키 등록 시 심층 조회 자동 연동)');

      essayEl.innerHTML =
        scenarioFlag +
        '<ul class="lf-list">' +
          '<li class="lf-item"><div class="lf-item-title">1. 지원동기 &amp; 직무 적합성 구조</div><p class="lf-item-desc">핵심 키워드(<strong>' + esc(topKw) + '</strong>) 중 본인이 직접 결과를 만든 경험' + (myExp ? (' — 입력한 역량(<strong>' + esc(myExp.slice(0, 45)) + '</strong>) 중심') : '') + '을 «문제 상황 → 선택한 기준 → 수치·산출물 → 회사 적용» 4단으로 배치하세요.</p></li>' +
          '<li class="lf-item"><div class="lf-item-title">2. 필수 자격(Must-have) 증명 포인트</div><p class="lf-item-desc">필수 요건 첫 항목(<strong>' + esc(parsed.must[0] || '핵심 직무 요건') + '</strong>)을' + (mySkList ? (' 보유 스킬(<strong>' + esc(mySkList) + '</strong>)과 연결해') : '') + ' 실제로 수행한 증거(기간·역할·결과물)를 첫 두 문장에 꺼내세요.</p></li>' +
          '<li class="lf-item"><div class="lf-item-title">3. 기업 맥락 연결 체크</div><p class="lf-item-desc">' + companyText + '</p></li>' +
        '</ul>';
    }

    // Track 4: 포트폴리오 인터랙티브 카드 빌더
    var pfEl = document.getElementById('lf-portfolio-out');
    if (pfEl) {
      var bps = PF_BLUEPRINTS[roleKey] || PF_BLUEPRINTS.dev;
      /* 트랙 1·2·3·5와 같은 «샘플/기본값 예시» ↔ «내 조건 기준» 꼬리표 — 샘플 공고·기본 스킬·경험 없음이면 예시, 하나라도 바꾸면 내 조건 기준. */
      var pfFlag = isSampleScenario
        ? flagBlock('샘플/기본값 예시', '지금 목차는 샘플 공고와 기본 스킬(' + defaultSk.join('·') + ') 기준 예시입니다. 내 공고를 붙여 넣거나 스킬·경험을 바꾸면 내 조건 기준으로 바뀝니다.', false)
        : flagBlock('내 조건 기준', '입력한 공고·직군 기준으로 짠 포트폴리오 목차입니다.', true);
      pfEl.innerHTML =
        pfFlag +
        '<div class="lf-list">' +
          sample.portfolio.map(function (line, idx) {
            var parts = line.split('—');
            var title = (parts[0] || '').trim();
            var sub = (parts[1] || '').trim();
            var bp = bps[idx] || { checks: ['핵심 문제 정의', '본인 기여도 분리', '결과 수치 명시'], tackle: '이 과정에서 가장 어려웠던 판단 기준은 무엇이었나요?' };
            var doneCnt = bp.checks.filter(function (_c, ci) { return !!pfChecks[roleKey + '_' + idx + '_' + ci]; }).length;
            return (
              '<details class="lf-pf-card">' +
                '<summary><span>' + esc(title) + '</span><span class="lf-pill num">' + doneCnt + ' / ' + bp.checks.length + ' 체크</span></summary>' +
                '<div class="lf-pf-body">' +
                  '<p class="lf-item-desc">' + esc(sub) + '</p>' +
                  bp.checks.map(function (ck, ci) {
                    var key = roleKey + '_' + idx + '_' + ci;
                    return '<label class="lf-pf-check"><input type="checkbox" data-pfk="' + esc(key) + '"' + (pfChecks[key] ? ' checked' : '') + '><span>' + esc(ck) + '</span></label>';
                  }).join('') +
                  '<div class="lf-pf-tackle">' + IC.bolt + ' 면접관 예상 태클: ' + esc(bp.tackle) + '</div>' +
                '</div>' +
              '</details>'
            );
          }).join('') +
        '</div>';

      pfEl.querySelectorAll('input[data-pfk]').forEach(function (cb) {
        cb.addEventListener('change', function () {
          pfChecks[cb.getAttribute('data-pfk')] = cb.checked;
          var card = cb.closest('.lf-pf-card');
          if (card) {
            var all = card.querySelectorAll('input[data-pfk]');
            var checked = card.querySelectorAll('input[data-pfk]:checked');
            var pill = card.querySelector('.lf-pill');
            if (pill) pill.textContent = checked.length + ' / ' + all.length + ' 체크';
          }
        });
      });
    }

    // Track 5: 3D Flip Interview Flashcards (초기 카드 — 사용자가 뽑기 전에도 입력 정보 반영)
    if (!interviewDrawn) {
      var starterCtx = {
        roleKey: roleKey,
        role: ROLE_LABELS[roleKey] || roleKey,
        companyUrl: companyUrl,
        must: parsed.must,
        nice: parsed.nice,
        keywords: parsed.keywords,
        essayQuestions: essayItems.map(function (it) { return (it.question || '').trim(); }).filter(Boolean)
      };
      interviewCards = buildLocalInterviewCards(starterCtx, [], 0).slice(0, 3);
      renderInterviewCards(
        interviewCards,
        isSampleScenario
          ? '샘플 공고·기본 스킬 기준 예시 카드 3장입니다. «예상질문 뽑기»를 누르면 지금 입력 기준으로 6장을 뽑습니다.'
          : '지금까지 입력한 공고·직군·자소서 문항과 위트 자료를 결합해 예상질문을 뽑습니다.',
        interviewFlagHtml()
      );
    }
  }

  function boot() {
    renderDataBasis();
    initControls();
    initMagneticTilt();
    /* 첫 진입에서는 스크롤을 건드리지 않는다(모바일에서 덱 아래 작업대가 화면 위로 밀려오던 문제 방지) */
    goStep(1, { scroll: false });

    document.querySelectorAll('.lf-track-row').forEach(function (btn) {
      btn.addEventListener('click', function () {
        goStep(Number(btn.getAttribute('data-step')));
      });
    });

    var markBtn = document.getElementById('lf-mark-done');
    if (markBtn) {
      markBtn.addEventListener('click', function () {
        doneSteps[currentStep] = !doneSteps[currentStep];
        markBtn.classList.remove('pulse');
        void markBtn.offsetWidth;
        markBtn.classList.add('pulse');
        syncDoneUI();
      });
    }

    var prevBtn = document.getElementById('lf-prev');
    var nextBtn = document.getElementById('lf-next');
    if (prevBtn) prevBtn.addEventListener('click', function () { goStep(currentStep - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { goStep(currentStep === 6 ? 1 : currentStep + 1); });

    var roleSel = document.getElementById('lf-role');
    var postingTa = document.getElementById('lf-posting-text');
    var urlInput = document.getElementById('lf-company-url');

    function detectLocalRole(txt) {
      if (/직업상담|고용24|국민취업|내일배움|고용서비스|상담사/.test(txt)) return 'counsel';
      if (/UI\/UX|프로덕트\s*디자이너|Figma|UX\s*디자인|디자인\s*시스템/i.test(txt)) return 'design';
      if (/서비스\s*기획|\bPM\b|\bPO\b|요구사항\s*정의|화면\s*설계|리텐션/i.test(txt)) return 'pm';
      return 'dev';
    }

    function loadSampleForRole(roleKey, autoGo) {
      var s = ROLE_SAMPLES[roleKey] || ROLE_SAMPLES.dev;
      parsedOverride = null;
      if (roleSel) roleSel.value = roleKey;
      if (postingTa) postingTa.value = s.text;
      if (urlInput) urlInput.value = '';
      selectedSkills = {};
      var defaults = (ROLE_SKILLS[roleKey] || []).slice(0, 3);
      defaults.forEach(function (k) { selectedSkills[k] = true; });
      renderSkillChips(roleKey);
      renderAllTracks();
      if (autoGo) goStep(2);
    }

    function startAnalyze() {
      var btn = document.getElementById('lf-start-analyze');
      var stEl = document.getElementById('lf-parse-status');
      var txt = (postingTa && postingTa.value || '').trim();
      var url = (urlInput && urlInput.value || '').trim();
      var hasImg = !!(previewImg && previewImg.src && previewImg.style.display === 'block');

      if (!txt && !url && !hasImg) {
        if (stEl) stEl.textContent = '공고 본문 붙여넣기(직접 입력) 또는 공고 화면 캡처 이미지 첨부 중 하나를 먼저 입력해 주세요.';
        if (postingTa) postingTa.focus();
        return;
      }

      if (btn) { btn.disabled = true; btn.textContent = url && !txt ? '채용공고 URL 읽는 중…' : '공고 분석 중…'; }
      if (stEl) stEl.textContent = url && !txt ? '채용공고 페이지에서 직무·필수자격·우대사항을 읽어 오는 중입니다…' : '직무·필수자격·우대사항을 구조화하는 중입니다…';

      var sessionToken = '';
      try { sessionToken = localStorage.getItem('jc-sync-session') || ''; } catch (e) {}

      fetch('/api/landofy-parse', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ url: url, text: txt, session: sessionToken })
      }).then(function (r) { return r.json().catch(function () { return null; }); }).catch(function () { return null; }).then(function (data) {
        if (data && data.ok) {
          parsedOverride = {
            role: data.role || 'dev',
            jobTitle: data.jobTitle || ROLE_LABELS[data.role] || '지원 직무',
            company: data.company || '',
            companyBrief: data.companyBrief || '',
            byok: !!data.byok,
            must: data.must || [],
            nice: data.nice || [],
            keywords: data.keywords || [],
            summary: (data.company ? (data.company + ' · ') : '') + (data.jobTitle || '') + ' — ' + (data.summary || ''),
            text: data.extractedText || txt
          };
          if (data.extractedText && postingTa && !txt) postingTa.value = data.extractedText;
          if (roleSel && data.role) roleSel.value = data.role;
          renderSkillChips(data.role || 'dev');
          if (stEl) stEl.textContent = '분석 완료! Track 02에서 필수자격·우대사항을 확인하고 내 역량을 입력해 보세요.';
        } else {
          parsedOverride = null;
          // URL 입력 모드에서 사이트 보안·접근 규정으로 막힌 경우: 다음 트랙으로 넘어가지 않고 현 화면에서 명확히 고지
          if (url && !txt && !hasImg) {
            if (btn) { btn.disabled = false; btn.textContent = '공고 분석 시작'; }
            if (stEl) {
              var msg = (data && data.message)
                ? data.message
                : '해당 채용 사이트의 보안·접근 규정(robots.txt·봇 차단 등)상 URL 자동 읽기가 막혀 있습니다. 주요 채용 포털(잡코리아·사람인·고용24 등)은 자동 수집이 제한되므로, 공고 내용을 직접 입력·붙여넣기 하거나 화면을 캡처해 공고 이미지로 올려 시작해 주세요.';
              stEl.innerHTML =
                '<span style="display:inline-flex;align-items:flex-start;gap:6px;color:var(--warn,#b42318);font-weight:750">' + IC.warn + '<span>' + esc(msg) + '</span></span>';
            }
            if (urlInput) urlInput.focus();
            return;
          }
          var guessed = detectLocalRole(txt);
          if (roleSel) roleSel.value = guessed;
          renderSkillChips(guessed);
          if (stEl) {
            stEl.textContent = (data && data.message)
              ? data.message
              : '공고 본문 분석 완료! Track 02에서 내 역량을 입력해 보세요.';
          }
        }
        if (btn) { btn.disabled = false; btn.textContent = '공고 분석 시작'; }
        doneSteps[1] = true;
        renderAllTracks();
        goStep(2);
      });
    }

    var startBtn = document.getElementById('lf-start-analyze');
    if (startBtn) startBtn.addEventListener('click', startAnalyze);
    if (urlInput) {
      urlInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); startAnalyze(); }
      });
    }
    if (postingTa) {
      postingTa.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); startAnalyze(); }
      });
      postingTa.addEventListener('input', function () { parsedOverride = null; renderAllTracks(); });
    }
    document.querySelectorAll('#lf-sample-chips [data-sample]').forEach(function (sbtn) {
      sbtn.addEventListener('click', function () { loadSampleForRole(sbtn.getAttribute('data-sample') || 'dev', false); });
    });

    var oneClickSample = document.getElementById('lf-oneclick-sample');
    if (oneClickSample) {
      oneClickSample.addEventListener('click', function () {
        var rk = (roleSel && roleSel.value) || 'dev';
        doneSteps[1] = true;
        loadSampleForRole(rk, true);
        syncDoneUI();
      });
    }

    var eggSendKr = document.getElementById('lf-egg-send-kr');
    if (eggSendKr) {
      eggSendKr.addEventListener('click', function () {
        var script = buildBonusClosingScript();
        var krInput = document.getElementById('lf-kr-input');
        var krSec = document.getElementById('lf-kr-sec');
        var krApply = document.getElementById('lf-kr-apply');
        if (krInput) krInput.value = script;
        if (krSec) { krSec.value = '30'; krSec.dispatchEvent(new Event('change')); }
        if (krApply) krApply.click();
        goStep(5, { scroll: false });
        var card = document.getElementById('lf-karaoke-card');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    var goEssayBtn = document.getElementById('lf-go-essay');
    if (goEssayBtn) {
      goEssayBtn.addEventListener('click', function () {
        doneSteps[2] = true;
        syncDoneUI();
        goStep(3);
      });
    }

    var myExpTa = document.getElementById('lf-my-exp');
    if (myExpTa) myExpTa.addEventListener('input', renderAllTracks);

    if (roleSel) {
      roleSel.addEventListener('change', function () {
        var rk = roleSel.value;
        selectedSkills = {};
        (ROLE_SKILLS[rk] || []).slice(0, 3).forEach(function (k) { selectedSkills[k] = true; });
        renderSkillChips(rk);
        renderAllTracks();
      });
    }
    loadSampleForRole('dev', false);

    var skillChipsBox = document.getElementById('lf-skill-chips');
    if (skillChipsBox) {
      skillChipsBox.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-skill]');
        if (!btn) return;
        var sk = btn.getAttribute('data-skill');
        selectedSkills[sk] = !selectedSkills[sk];
        btn.setAttribute('aria-pressed', selectedSkills[sk] ? 'true' : 'false');
        /* 스킬을 바꿔 «내 조건 기준»이 되면 트랙 2 갭뿐 아니라 트랙 3·4·5 꼬리표도 함께 바꾼다. */
        renderAllTracks();
      });
    }
    var mySkillsInput = document.getElementById('lf-my-skills');
    if (mySkillsInput) {
      mySkillsInput.addEventListener('input', function () {
        renderAllTracks();
      });
    }

    var draftTa = document.getElementById('lf-draft-text');
    var draftLim = document.getElementById('lf-draft-limit');
    if (draftTa) draftTa.addEventListener('input', renderDraftDiagnosis);
    if (draftLim) draftLim.addEventListener('input', renderDraftDiagnosis);
    var aiSampleBtn = document.getElementById('lf-load-ai-sample');
    var undoDraftBtn = document.getElementById('lf-undo-draft');
    var clearDraftBtn = document.getElementById('lf-clear-draft');
    if (aiSampleBtn && draftTa) {
      aiSampleBtn.addEventListener('click', function () {
        if (draftTa.value.trim()) draftHistory.push(draftTa.value);
        draftTa.value = AI_SAMPLE_DRAFT;
        if (undoDraftBtn) undoDraftBtn.disabled = draftHistory.length === 0;
        renderDraftDiagnosis();
      });
    }
    if (undoDraftBtn && draftTa) {
      undoDraftBtn.addEventListener('click', function () {
        if (!draftHistory.length) return;
        draftTa.value = draftHistory.pop();
        undoDraftBtn.disabled = draftHistory.length === 0;
        renderDraftDiagnosis();
      });
    }
    if (clearDraftBtn && draftTa) {
      clearDraftBtn.addEventListener('click', function () {
        if (draftTa.value.trim()) draftHistory.push(draftTa.value);
        draftTa.value = '';
        if (undoDraftBtn) undoDraftBtn.disabled = draftHistory.length === 0;
        renderDraftDiagnosis();
        draftTa.focus();
      });
    }

    document.querySelectorAll('[data-pace]').forEach(function (pbtn) {
      pbtn.addEventListener('click', function () {
        stopInterviewTimer();
        timerSec = Number(pbtn.getAttribute('data-pace') || 30);
        timerLeft = timerSec;
        document.querySelectorAll('[data-pace]').forEach(function (b) { b.classList.toggle('active', b === pbtn); });
        updateTimerUI();
      });
    });
    var tStart = document.getElementById('lf-timer-start');
    var tReset = document.getElementById('lf-timer-reset');
    if (tStart) tStart.addEventListener('click', toggleInterviewTimer);
    if (tReset) {
      tReset.addEventListener('click', function () {
        stopInterviewTimer();
        timerLeft = timerSec;
        updateTimerUI();
      });
    }
    updateTimerUI();

    if (urlInput) urlInput.addEventListener('input', renderAllTracks);

    var fileInput = document.getElementById('lf-image-file');
    var previewImg = document.getElementById('lf-image-preview');
    var fileLabel = document.getElementById('lf-image-name');
    if (fileInput && previewImg) {
      fileInput.addEventListener('change', function () {
        var f = fileInput.files && fileInput.files[0];
        if (!f) return;
        if (fileLabel) fileLabel.textContent = '첨부됨(로컬): ' + f.name;
        var reader = new FileReader();
        reader.onload = function (ev) {
          previewImg.src = ev.target.result;
          previewImg.style.display = 'block';
        };
        reader.readAsDataURL(f);
      });
    }

    var addEssayBtn = document.getElementById('lf-add-essay-q');
    if (addEssayBtn) {
      addEssayBtn.addEventListener('click', function () { addEssayQuestion(''); });
    }
    document.querySelectorAll('.lf-preset-btn').forEach(function (pbtn) {
      pbtn.addEventListener('click', function () {
        addEssayQuestion(pbtn.getAttribute('data-eq') || '');
      });
    });

    var essayListEl = document.getElementById('lf-essay-q-list');
    if (essayListEl) {
      essayListEl.addEventListener('input', function (e) {
        var t = e.target;
        if (!t || !t.classList || !t.classList.contains('lf-eq-input')) return;
        var qid = Number(t.getAttribute('data-qid'));
        var field = t.getAttribute('data-field');
        var item = essayItems.find(function (it) { return it.id === qid; });
        if (item && field) item[field] = t.value;
      });
      essayListEl.addEventListener('click', function (e) {
        var delBtn = e.target.closest('[data-del]');
        if (delBtn) {
          var delId = Number(delBtn.getAttribute('data-del'));
          essayItems = essayItems.filter(function (it) { return it.id !== delId; });
          renderEssayCustomList();
          return;
        }
        var genBtn = e.target.closest('[data-gen]');
        if (genBtn) {
          generateEssayGuide(Number(genBtn.getAttribute('data-gen')));
        }
      });
    }
    renderEssayCustomList();

    var drawIvBtn = document.getElementById('lf-draw-interview');
    if (drawIvBtn) {
      drawIvBtn.addEventListener('click', drawInterviewQuestions);
    }

    var brandEl = document.querySelector('.lf-brand');
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (brandEl && !reduceMotion) {
      var flyTimer = 0;
      brandEl.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse') return;
        clearTimeout(flyTimer);
        brandEl.classList.remove('flying');
        void brandEl.offsetWidth;
        brandEl.classList.add('flying');
        flyTimer = setTimeout(function () { brandEl.classList.remove('flying'); }, 2350);
      });
    }

    var vinylWrap = document.querySelector('.lf-vinyl-wrap');
    if (vinylWrap && !reduceMotion) {
      vinylWrap.addEventListener('click', function () {
        vinylWrap.classList.remove('nudge');
        void vinylWrap.offsetWidth;
        vinylWrap.classList.add('nudge');
      });
    }

    if (!reduceMotion && window.matchMedia && window.matchMedia('(hover: hover)').matches) {
      var tiltRaf = 0;
      document.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        var card = e.target && e.target.closest ? e.target.closest('.lf-tool-card') : null;
        if (!card) return;
        var r = card.getBoundingClientRect();
        var rx = ((e.clientY - r.top) / r.height - 0.5) * -7;
        var ry = ((e.clientX - r.left) / r.width - 0.5) * 7;
        if (!tiltRaf) tiltRaf = requestAnimationFrame(function () {
          tiltRaf = 0;
          card.style.transform = 'perspective(900px) rotateX(' + rx.toFixed(1) + 'deg) rotateY(' + ry.toFixed(1) + 'deg) translate3d(0,-2px,0)';
        });
      });
      document.addEventListener('pointerout', function (e) {
        var card = e.target && e.target.closest ? e.target.closest('.lf-tool-card') : null;
        if (card && (!e.relatedTarget || !card.contains(e.relatedTarget))) {
          card.style.transform = '';
        }
      });
    }

    Promise.all([
      fetch('/interview/data/deck.json').then(function (r) { return r.json(); }).catch(function () { return { encounters: [] }; }),
      fetch('/trait-flip/data/traits.json').then(function (r) { return r.json(); }).catch(function () { return { pairs: [], nodes: {} }; }),
      /* 절대 경로를 쓴다 — landofy.pages.dev 의 «/» 는 미들웨어가 이 지면을 그대로 내보내므로
         상대 경로('./data/…')는 /data/… 로 풀려 404 가 되고, 세척기가 조용히 빈 규칙으로 돌았다(2026-12-09). */
      fetch('/landofy/data/ai-patterns.json').then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      }).catch(function () { return { patterns: [] }; })
    ]).then(function (res) {
      INTERVIEW_DECK = (res[0] && res[0].encounters) ? res[0].encounters : [];
      if (res[0] && res[0].rules && res[0].rules.pace_table) {
        INTERVIEW_PACE = res[0].rules.pace_table;
        updateTimerUI();
      }
      TRAIT_PAIRS = (res[1] && res[1].pairs) ? res[1].pairs : [];
      TRAIT_NODES = (res[1] && res[1].nodes) ? Object.keys(res[1].nodes).map(function (k) { return res[1].nodes[k]; }) : [];
      AI_PATTERNS = (res[2] && res[2].patterns) ? res[2].patterns : [];
      renderAllTracks();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
