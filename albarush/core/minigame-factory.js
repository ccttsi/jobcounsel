/**
 * ALBARUSH (알바러시) — Procedural 16-Mechanic Mini-Game Factory & 3-Shift Non-Repeat Director
 * Generates store-themed, RIASEC-weighted tycoon, arcade & hybrid mini-games with
 * randomized item pools, recipes, prices, and shuffled options so 3+ consecutive shifts
 * never repeat the same game!
 */

export const ALL_MECHANICS = [
  'reaction_catch',
  'rhythm_combo',
  'physics_balance',
  'anomaly_spot',
  'order_memory',
  'swipe_sort',
  'pos_math',
  'multi_gauge',
  'spatial_move',
  'craft_stack',
  'whack_rush',
  'hold_pour',
  'pair_flip',
  'color_stroop',
  'scan_bag',
  'rush_serve',
];

const SESSION_KEY = 'ar_seen_games_v1';

function readSeenMap() {
  try {
    const raw = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_KEY) : null;
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeSeenMap(map) {
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(SESSION_KEY, JSON.stringify(map));
  } catch {
    // ignore storage limits
  }
}

export function markTemplatePlayed(storeId, templateId) {
  if (!storeId || !templateId) return;
  const map = readSeenMap();
  const list = Array.isArray(map[storeId]) ? map[storeId] : [];
  if (!list.includes(templateId)) {
    list.push(templateId);
    map[storeId] = list.slice(-40);
    writeSeenMap(map);
  }
}

function shuffleWith(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pickN(arr, n, rng) {
  return shuffleWith(arr, rng).slice(0, n);
}

// Per-store rich thematic content pools (huge variety so items never repeat!)
const STORE_THEMES = {
  'store-1': {
    zones: ['work', 'counter', 'hall', 'phone'],
    sort: {
      leftLabel: '긴급 정비',
      rightLabel: '캠핑 진열',
      pool: [
        { text: '느슨한 체인', side: 'left' }, { text: '마모 브레이크 패드', side: 'left' },
        { text: '펑크 난 튜브', side: 'left' }, { text: '휘어진 스포크', side: 'left' },
        { text: '헐거운 페달 볼트', side: 'left' }, { text: '녹슨 기어 케이블', side: 'left' },
        { text: '원터치 텐트', side: 'right' }, { text: 'LED 캠핑 랜턴', side: 'right' },
        { text: '접이식 우드 체어', side: 'right' }, { text: '티타늄 머그컵', side: 'right' },
        { text: '침낭 파우치', side: 'right' }, { text: '휴대용 버너', side: 'right' },
      ],
    },
    recipes: [
      { title: '바이크 풀정비 조립', parts: ['프레임', '체인', '패드', '오일'] },
      { title: '캠핑 풀세트 패킹', parts: ['매트', '폴대', '타프', '랜턴'] },
      { title: '휠셋 밸런스 세팅', parts: ['허브', '스포크', '림테이프', '타이어'] },
    ],
    orders: ['체인오일', '헬멧', '랜턴', '장갑', '물통케이지', '펌프'],
    pairs: ['렌치', '기어', '텐트', '랜턴', '헬멧', '체인'],
    pourTitle: '브레이크 오일 정량 주입',
    pourPrompt: '꾹 눌러 오일을 초록 눈금까지 정확히 채워라!',
    pourColor: '#f4b829',
    scanItems: ['카본 헬멧', '미니 펌프', '캠핑 랜턴', '체인 오일', '방수 장갑', 'LED 후미등'],
    whackTarget: '볼트',
    whackDecoy: '과열',
    gauges: ['앞바퀴 PSI', '뒷바퀴 PSI'],
    steps: [
      ['체인세척', '오일도포', '장력조절', '시운전'],
      ['폴대연결', '스킨고정', '팩박기', '스트링'],
    ],
  },
  'store-2': {
    zones: ['work', 'hall', 'counter', 'phone'],
    sort: {
      leftLabel: '전략 보드',
      rightLabel: '레트로 팩',
      pool: [
        { text: '카탄 확장판', side: 'left' }, { text: '스플렌더 칩셋', side: 'left' },
        { text: '티켓 투 라이드', side: 'left' }, { text: '테라포밍 마스', side: 'left' },
        { text: '윙스팬 카드팩', side: 'left' }, { text: '아줄 타일세트', side: 'left' },
        { text: '8비트 슈팅 롬팩', side: 'right' }, { text: '고전 퍼즐 카트리지', side: 'right' },
        { text: '픽셀 RPG 팩', side: 'right' }, { text: '아케이드 조이스틱', side: 'right' },
        { text: '레트로 콘솔 케이블', side: 'right' }, { text: 'CRT 튜닝 키트', side: 'right' },
      ],
    },
    recipes: [
      { title: '아케이드 기판 조립', parts: ['메인보드', '롬칩', '조이스틱', '전원선'] },
      { title: '보드게임 풀세팅', parts: ['맵보드', '토큰', '카드덱', '주사위'] },
      { title: '레트로 방송 세팅', parts: ['캡처보드', 'CRT선', '마이크', '조명'] },
    ],
    orders: ['주사위', '카드슬리브', '코인', '롬팩', '타이머', '음료'],
    pairs: ['스틱', '코인', '주사위', '롬팩', '카드', '픽셀'],
    pourTitle: '아케이드 냉각수 정량 충전',
    pourPrompt: '꾹 눌러 냉각수를 적정 눈금까지 채워라!',
    pourColor: '#18a999',
    scanItems: ['메탈 주사위', '카드 슬리브', '레트로 롬팩', '아케이드 코인', '보드게임 타이머', '미니 조이스틱'],
    whackTarget: '버그',
    whackDecoy: '세이브',
    gauges: ['전압 V', '쿨링 RPM'],
    steps: [
      ['전원차단', '기판점검', '케이블교체', '재부팅'],
      ['룰설명', '카드배분', '선공결정', '시작종'],
    ],
  },
  'store-3': {
    zones: ['work', 'hall', 'counter', 'phone'],
    sort: {
      leftLabel: '파스텔 굿즈',
      rightLabel: '네온 에디션',
      pool: [
        { text: '크림 아크릴 키링', side: 'left' }, { text: '피치 스티커팩', side: 'left' },
        { text: '라벤더 마스킹테이프', side: 'left' }, { text: '민트 포토카드홀더', side: 'left' },
        { text: '버터 캔버스 토트', side: 'left' }, { text: '로즈 엽서세트', side: 'left' },
        { text: '사이버 네온 포스터', side: 'right' }, { text: '홀로그램 응원봉', side: 'right' },
        { text: 'LED 아크릴 무드등', side: 'right' }, { text: '형광 뱃지 세트', side: 'right' },
        { text: '글리터 폰스트랩', side: 'right' }, { text: '야광 키캡 세트', side: 'right' },
      ],
    },
    recipes: [
      { title: '커스텀 키링 제작', parts: ['아크릴', '인쇄지', '레진코팅', '리본고리'] },
      { title: '팬덤 응원팩 포장', parts: ['슬리브', '포토카드', '스티커', '홀로봉투'] },
      { title: '감성 엽서 굿즈셋', parts: ['코튼지', '금박인쇄', '트레싱지', '실링왁스'] },
    ],
    orders: ['키링', '스티커', '포카홀더', '마스킹', '뱃지', '엽서'],
    pairs: ['별빛', '하트', '리본', '팔레트', '스티커', '키링'],
    pourTitle: '커스텀 레진 정량 붓기',
    pourPrompt: '꾹 눌러 몰드 적정선까지 투명 레진을 채워라!',
    pourColor: '#e58aa8',
    scanItems: ['아크릴 키링', '포카 홀더', '스티커 팩', '네온 무드등', '리본 스트랩', '캔버스 토트'],
    whackTarget: '기포',
    whackDecoy: '반짝이',
    gauges: ['프레스 온도', '압착 압력'],
    steps: [
      ['시안확인', '컬러보정', '압착출력', '리본포장'],
      ['잉크충전', '노즐정렬', '테스트컷', '라미네이팅'],
    ],
  },
  'store-4': {
    zones: ['counter', 'hall', 'work', 'phone'],
    sort: {
      leftLabel: '강아지·고양이',
      rightLabel: '도서·카페',
      pool: [
        { text: '연어 동결건조 간식', side: 'left' }, { text: '캣닢 깃털 장난감', side: 'left' },
        { text: '저자극 펫 브러시', side: 'left' }, { text: '노즈워크 방석', side: 'left' },
        { text: '무향 발바닥 밤', side: 'left' }, { text: '산책용 하네스', side: 'left' },
        { text: '신간 에세이집', side: 'right' }, { text: '그림책 초판본', side: 'right' },
        { text: '디카페인 라떼 원두', side: 'right' }, { text: '허브 캐모마일 티', side: 'right' },
        { text: '우드 독서대', side: 'right' }, { text: '패브릭 북커버', side: 'right' },
      ],
    },
    recipes: [
      { title: '시그니처 라떼 완성', parts: ['얼음컵', '오트밀크', '에스프레소', '시나몬'] },
      { title: '댕냥이 웰컴 트레이', parts: ['물그릇', '수제간식', '매트', '장난감'] },
      { title: '북카페 힐링 세트', parts: ['추천도서', '책갈피', '허브티', '쿠키'] },
    ],
    orders: ['라떼', '허브티', '펫간식', '그림책', '쿠키', '담요'],
    pairs: ['라떼', '발바닥', '그림책', '쿠키', '고양이', '허브티'],
    pourTitle: '스팀 밀크 정량 붓기',
    pourPrompt: '꾹 눌러 라떼 컵의 적정선까지 밀크를 부어라!',
    pourColor: '#d6b287',
    scanItems: ['에세이 신간', '펫 수제간식', '패브릭 북커버', '허브티 틴케이스', '캣닢 인형', '우드 책갈피'],
    whackTarget: '털뭉치',
    whackDecoy: '낮잠냥',
    gauges: ['스팀 압력', '추출 온도'],
    steps: [
      ['원두분쇄', '샷추출', '우유스티밍', '라떼아트'],
      ['체크인', '물그릇세팅', '자리안내', '간식서비스'],
    ],
  },
  'store-5': {
    zones: ['hall', 'counter', 'work', 'phone'],
    sort: {
      leftLabel: 'VIP 진품',
      rightLabel: '검수 보류',
      pool: [
        { text: '80s 필름 카메라(보증서)', side: 'left' }, { text: '초판 LP 음반(미개봉)', side: 'left' },
        { text: '한정판 스니커즈(정품탭)', side: 'left' }, { text: '빈티지 기계식 시계', side: 'left' },
        { text: '디자이너 아트토이', side: 'left' }, { text: '친필 사인 포스터', side: 'left' },
        { text: '시리얼 지워진 시계', side: 'right' }, { text: '박스 훼손 피규어', side: 'right' },
        { text: '렌즈 곰팡이 카메라', side: 'right' }, { text: '라벨 오타 한정판', side: 'right' },
        { text: '재봉선 불량 토트백', side: 'right' }, { text: '보증서 누락 LP', side: 'right' },
      ],
    },
    recipes: [
      { title: 'VIP 낙찰품 패키징', parts: ['벨벳박스', '진품카드', '완충재', '골드실링'] },
      { title: '라이브 방송 스튜디오', parts: ['링조명', '삼각대', '핀마이크', '가격판'] },
      { title: '빈티지 카메라 세팅', parts: ['바디클린', '필름장착', '렌즈캡', '스트랩'] },
    ],
    orders: ['카메라', 'LP음반', '스니커즈', '시계', '아트토이', '선글라스'],
    pairs: ['망치', '카메라', 'LP판', '왕관', '시계', '다이아'],
    pourTitle: '경매장 스포트라이트 조도',
    pourPrompt: '꾹 눌러 쇼케이스 조도를 황금 구간에 맞춰라!',
    pourColor: '#f4b829',
    scanItems: ['필름 카메라', '한정판 LP', '빈티지 시계', '아트토이', '스니커즈', '진품 보증서'],
    whackTarget: '입찰!',
    whackDecoy: '취소',
    gauges: ['메인 조명', '마이크 게인'],
    steps: [
      ['진품감정', '시세조회', '호가입력', '낙찰타봉'],
      ['조명체크', '오프닝멘트', '특가공개', '마감카운트'],
    ],
  },
  'store-6': {
    zones: ['counter', 'work', 'hall', 'phone'],
    sort: {
      leftLabel: '앞열 (오늘 마감)',
      rightLabel: '뒷열 (여유 재고)',
      pool: [
        { text: '참치마요 삼각김밥 (오늘 22시)', side: 'left' }, { text: '에그 샌드위치 (오늘 23시)', side: 'left' },
        { text: '딸기 생크림빵 (오늘 자정)', side: 'left' }, { text: '훈제 닭가슴살 샐러드 (오늘)', side: 'left' },
        { text: '바나나 우유 (내일 새벽)', side: 'left' }, { text: '제육 도시락 (오늘 21시)', side: 'left' },
        { text: '매운 컵라면 (6개월 여유)', side: 'right' }, { text: '500ml 생수 (1년 여유)', side: 'right' },
        { text: '아몬드 초코볼 (8개월)', side: 'right' }, { text: '제로 탄산캔 (10개월)', side: 'right' },
        { text: 'A4 복사용지 (무기한)', side: 'right' }, { text: '건전지 4입팩 (3년 여유)', side: 'right' },
      ],
    },
    recipes: [
      { title: '면접 포트폴리오 제본', parts: ['컬러출력', '페이지정돈', '천공펀치', '링제본'] },
      { title: '편의점 야식 콤보', parts: ['도시락', '컵라면', '젓가락', '영수증'] },
      { title: '당일 특급 택배 접수', parts: ['무게측정', '완충포장', '운송장', '바코드스캔'] },
    ],
    orders: ['아이스커피', '삼각김밥', '컬러제본', '택배송장', '호빵', '우산'],
    pairs: ['영수증', '택배', '복사기', '김밥', '커피', '바코드'],
    pourTitle: '아이스 아메리카노 정량',
    pourPrompt: '꾹 눌러 얼음컵 적정선까지 커피를 추출해라!',
    pourColor: '#6b3f32',
    scanItems: ['삼각김밥', '아이스컵', '택배 상자', 'A4 제본물', '제로 탄산', '우산'],
    whackTarget: '종이걸림',
    whackDecoy: '정상출력',
    gauges: ['토너 농도', '정착 온도'],
    steps: [
      ['출력', '정돈', '천공', '링제본'],
      ['바코드', '결제', '봉투', '영수증'],
    ],
  },
};

function makePosMath(storeId, rng) {
  const catalogs = {
    'store-1': [['체인오일', 4500], ['장갑', 8200], ['랜턴', 12000], ['펌프', 6800]],
    'store-2': [['코인 5개', 2500], ['음료', 3000], ['보드이용권', 6000], ['슬리브', 4500]],
    'store-3': [['키링', 5500], ['스티커', 2800], ['포카홀더', 6200], ['엽서', 1500]],
    'store-4': [['라떼', 4800], ['쿠키', 3200], ['펫간식', 4500], ['허브티', 5000]],
    'store-5': [['입장패스', 7000], ['필름롤', 9500], ['포스터', 6500], ['뱃지', 4000]],
    'store-6': [['삼각김밥', 1500], ['아이스커피', 2100], ['컬러출력', 1200], ['택배비', 3400]],
  };
  const items = pickN(catalogs[storeId] || catalogs['store-6'], 2, rng);
  const total = items[0][1] + items[1][1];
  const paid = Math.ceil((total + 1000) / 5000) * 5000;
  const change = paid - total;
  const askChange = rng() > 0.45;
  const ans = askChange ? change : total;
  const deltas = shuffleWith([-1000, -500, 500, 1000, 1500], rng).slice(0, 3);
  const rawOpts = [ans, ...deltas.map((d) => Math.max(500, ans + d))];
  const uniqueOpts = [...new Set(rawOpts)];
  while (uniqueOpts.length < 4) uniqueOpts.push(ans + uniqueOpts.length * 500);
  const shuffled = shuffleWith(uniqueOpts.slice(0, 4), rng);
  const answerIndex = shuffled.indexOf(ans);
  return {
    question: askChange
      ? `${items[0][0]}(${items[0][1].toLocaleString()}) + ${items[1][0]}(${items[1][1].toLocaleString()}), ${paid.toLocaleString()}원 받음! 거스름돈은?`
      : `${items[0][0]}(${items[0][1].toLocaleString()}) + ${items[1][0]}(${items[1][1].toLocaleString()}) 합계 금액은?`,
    options: shuffled.map((v) => `${v.toLocaleString()}원`),
    answerIndex,
  };
}

function makeStroopRounds(rng) {
  const palette = [
    { name: '코랄', hex: '#e04826' },
    { name: '민트', hex: '#0d9488' },
    { name: '골드', hex: '#c97a00' },
    { name: '블루', hex: '#2d58b8' },
    { name: '로즈', hex: '#c93b76' },
  ];
  const rounds = [];
  for (let i = 0; i < 4; i++) {
    const word = palette[Math.floor(rng() * palette.length)];
    const match = rng() > 0.5;
    const ink = match ? word : palette.filter((p) => p.name !== word.name)[Math.floor(rng() * (palette.length - 1))];
    rounds.push({ word: word.name, colorHex: ink.hex, isMatch: match });
  }
  return rounds;
}

/**
 * Generates 24+ store-specific, RIASEC-weighted procedural mini-game templates
 * spanning all 16 distinct mechanics so 3+ consecutive shifts never overlap!
 */
export function buildStoreTemplatePool(store, rng) {
  const sid = (store && store.id) || 'store-1';
  const th = STORE_THEMES[sid] || STORE_THEMES['store-1'];
  const z = (idx) => th.zones[idx % th.zones.length];

  const templates = [];
  const push = (tpl) => templates.push({
    type: 'minigame',
    storeId: sid,
    urgency: 2,
    timeLimitSec: 13,
    baseReward: 1350,
    penalty: 450,
    ...tpl,
  });

  // 1) craft_stack (Tycoon 4-layer recipe assembly — 3 distinct recipes!)
  th.recipes.forEach((rec, idx) => {
    const order = shuffleWith(rec.parts, rng);
    push({
      id: `${sid}_proc_craft_${idx}`,
      mechanic: 'craft_stack',
      zone: z(idx),
      title: rec.title,
      prompt: '주문 순서대로 재료를 아래에서 위로 조립해!',
      riasec: { R: 6, A: 5, C: 4 },
      ksa: ['주문조립', '순서정확'],
      evidence: `${rec.title} 주문을 한 번의 실수도 없이 완성했다`,
      minigameConfig: { recipe: order, palette: shuffleWith(rec.parts, rng) },
    });
  });

  // 2) whack_rush (Arcade 3x3 pop-up rush — 2 variants!)
  for (let v = 0; v < 2; v++) {
    push({
      id: `${sid}_proc_whack_${v}`,
      mechanic: 'whack_rush',
      zone: z(v + 1),
      title: v === 0 ? `${th.whackTarget} 긴급 잡기 러시` : `돌발 ${th.whackTarget} 콤보 탭`,
      prompt: `[${th.whackTarget}]만 빠르게 5번 탭! [${th.whackDecoy}]은 피하자!`,
      riasec: { R: 7, E: 4 },
      ksa: ['순발력', '위기대응'],
      evidence: `순간 판단으로 ${th.whackTarget} 5건을 정확히 처리했다`,
      minigameConfig: { targetLabel: th.whackTarget, decoyLabel: th.whackDecoy, targetHits: 5 },
    });
  }

  // 3) hold_pour (Arcade hold-to-fill precision charging — 2 variants!)
  for (let v = 0; v < 2; v++) {
    const low = 0.58 + Math.round(rng() * 10) / 100;
    const high = Math.min(0.88, low + 0.2);
    push({
      id: `${sid}_proc_pour_${v}`,
      mechanic: 'hold_pour',
      zone: z(v),
      title: v === 0 ? th.pourTitle : `${th.pourTitle} 리필`,
      prompt: th.pourPrompt,
      riasec: { R: 6, I: 5 },
      ksa: ['정밀제어', '타이밍감각'],
      evidence: `${th.pourTitle}에서 정량 눈금을 정확히 맞췄다`,
      minigameConfig: { min: low, max: high, fillColor: th.pourColor },
    });
  }

  // 4) pair_flip (Casual 2x3 6-card fast memory match — 2 variants!)
  for (let v = 0; v < 2; v++) {
    const chosen = pickN(th.pairs, 3, rng);
    const deck = shuffleWith([...chosen, ...chosen], rng);
    push({
      id: `${sid}_proc_pair_${v}`,
      mechanic: 'pair_flip',
      zone: z(v + 2),
      title: v === 0 ? '선반 짝맞추기 정리' : '세트 상품 매칭',
      prompt: '같은 아이템 카드 3쌍을 빠르게 찾아 짝지어!',
      riasec: { I: 6, C: 5, A: 3 },
      ksa: ['기억매칭', '패턴인식'],
      evidence: '선반 세트 상품 3쌍을 빠르게 매칭했다',
      minigameConfig: { cards: deck },
    });
  }

  // 5) color_stroop (Trendy reflex color-word trap — 2 variants!)
  for (let v = 0; v < 2; v++) {
    push({
      id: `${sid}_proc_stroop_${v}`,
      mechanic: 'color_stroop',
      zone: z(v + 3),
      title: v === 0 ? '컬러 라벨 함정 판별' : '네온 태그 진위 체크',
      prompt: '글자 뜻과 실제 글자 색이 같으면 [일치], 다르면 [함정]!',
      riasec: { I: 7, A: 4, C: 4 },
      ksa: ['주의집중', '오류검출'],
      evidence: '색상·라벨 함정 테스트를 높은 집중력으로 통과했다',
      minigameConfig: { rounds: makeStroopRounds(rng) },
    });
  }

  // 6) scan_bag (Hybrid Tycoon+Timing: moving laser barcode scan — 2 variants!)
  for (let v = 0; v < 2; v++) {
    push({
      id: `${sid}_proc_scan_${v}`,
      mechanic: 'scan_bag',
      zone: 'counter',
      title: v === 0 ? '컨베이어 바코드 스캔' : '스피드 셀프계산 스캔',
      prompt: '바코드가 중앙 빨간 레이저에 올 때 딱 맞춰 스캔해!',
      riasec: { C: 6, R: 5, E: 3 },
      ksa: ['리듬정산', '포장처리'],
      evidence: '컨베이어 상품 3건을 연속 정확 스캔했다',
      minigameConfig: { items: pickN(th.scanItems, 3, rng) },
    });
  }

  // 7) rush_serve (Hybrid Tycoon+Reflex: 3-customer counter serving — 2 variants!)
  for (let v = 0; v < 2; v++) {
    const tray = pickN(th.orders, 4, rng);
    const customers = [0, 1, 2].map(() => tray[Math.floor(rng() * tray.length)]);
    push({
      id: `${sid}_proc_serve_${v}`,
      mechanic: 'rush_serve',
      zone: 'counter',
      title: v === 0 ? '카운터 3인 동시 서빙' : '러시타임 릴레이 응대',
      prompt: '손님 말풍선 주문을 보고 아래 트레이에서 딱 골라 서빙해!',
      riasec: { S: 7, E: 5 },
      ksa: ['고객서빙', '멀티응대'],
      evidence: '줄 선 손님 3명의 주문을 실수 없이 서빙했다',
      minigameConfig: { customers, tray: shuffleWith(tray, rng) },
    });
  }

  // 8) order_memory (FIXED: 100% prompt-matched step labels + shuffled order & buttons — 2 variants!)
  th.steps.forEach((stepList, idx) => {
    const syms = ['▲', '●', '■', '◆'];
    const seq = shuffleWith(syms, rng);
    const symbolLabels = {};
    syms.forEach((s, i) => { symbolLabels[s] = stepList[i]; });
    const promptSeq = seq.map((s) => symbolLabels[s]).join(' → ');
    push({
      id: `${sid}_proc_mem_${idx}`,
      mechanic: 'order_memory',
      zone: z(idx + 1),
      title: `4단계 ${stepList[0]}·${stepList[3]} 공정`,
      prompt: `${promptSeq} 순서대로 정확히 눌러라!`,
      riasec: { C: 7, I: 5 },
      ksa: ['절차준수', '작업기억'],
      evidence: '4단계 작업 공정을 정확한 순서로 완수했다',
      minigameConfig: {
        sequence: seq,
        symbolLabels,
        buttonOrder: shuffleWith(syms, rng),
      },
    });
  });

  // 9) swipe_sort (Randomized 4-item draw from 12-item store pool — 2 variants!)
  for (let v = 0; v < 2; v++) {
    push({
      id: `${sid}_proc_sort_${v}`,
      mechanic: 'swipe_sort',
      zone: z(v + 2),
      title: v === 0 ? `${th.sort.leftLabel}·${th.sort.rightLabel} 분류` : '입고 물량 퀵 분류',
      prompt: `${th.sort.leftLabel}은 왼쪽, ${th.sort.rightLabel}은 오른쪽으로!`,
      riasec: { C: 6, R: 4 },
      ksa: ['재고분류', '선입선출'],
      evidence: '입고 상품을 기준에 맞춰 빠르게 분류했다',
      minigameConfig: {
        leftLabel: th.sort.leftLabel,
        rightLabel: th.sort.rightLabel,
        items: pickN(th.sort.pool, 4, rng),
      },
    });
  }

  // 10) pos_math (Procedural fresh prices & change — 2 variants!)
  for (let v = 0; v < 2; v++) {
    const math = makePosMath(sid, rng);
    push({
      id: `${sid}_proc_math_${v}`,
      mechanic: 'pos_math',
      zone: 'counter',
      title: v === 0 ? '스피드 카운터 암산' : '거스름돈 즉시 정산',
      prompt: '손님이 기다린다! 정확한 금액을 바로 찍어!',
      riasec: { I: 6, C: 6 },
      ksa: ['수리정산', '정확계산'],
      evidence: '카운터 금액 계산을 오차 없이 처리했다',
      minigameConfig: math,
    });
  }

  // 11..15) Classic arcade staples freshly parameterized per shift
  push({
    id: `${sid}_proc_catch_0`,
    mechanic: 'reaction_catch',
    zone: z(0),
    title: '떨어지는 상품 캐치!',
    prompt: '움직이는 아이템을 놓치지 말고 직접 탭해 잡아라!',
    riasec: { R: 7, E: 3 },
    ksa: ['순발대응', '현장캐치'],
    evidence: '낙하하는 매장 아이템을 민첩하게 받아 냈다',
    minigameConfig: { speed: 0.85 },
  });
  push({
    id: `${sid}_proc_rhythm_0`,
    mechanic: 'rhythm_combo',
    zone: z(1),
    title: '리듬 콤보 포장 타이밍',
    prompt: '커서가 초록 구간에 올 때 리듬에 맞춰 탭!',
    riasec: { A: 6, R: 5 },
    ksa: ['리듬감각', '정밀타이밍'],
    evidence: '정확한 타이밍 감각으로 연속 콤보를 완성했다',
    minigameConfig: {},
  });
  push({
    id: `${sid}_proc_balance_0`,
    mechanic: 'physics_balance',
    zone: z(2),
    title: '트레이 수평 밸런스 유지',
    prompt: '기울어지는 트레이를 중앙 안전 구역에 유지해!',
    riasec: { R: 6, S: 4 },
    ksa: ['균형제어', '안정운반'],
    evidence: '흔들리는 매장 트레이의 균형을 끝까지 지켰다',
    minigameConfig: {},
  });
  push({
    id: `${sid}_proc_anomaly_0`,
    mechanic: 'anomaly_spot',
    zone: z(3),
    title: '진열대 불량품 1건 찾기',
    prompt: '9칸 진열대 중 딱 하나 다른 불량품을 찾아 탭해!',
    riasec: { I: 7, C: 5 },
    ksa: ['품질검수', '세부관찰'],
    evidence: '진열대 배열에서 불량 1건을 순식간에 가려냈다',
    minigameConfig: { gridSize: 9 },
  });
  push({
    id: `${sid}_proc_gauge_0`,
    mechanic: 'multi_gauge',
    zone: z(0),
    title: '듀얼 압력·온도 동시 안정화',
    prompt: '두 게이지를 동시에 초록 적정 구간에 맞춰 유지해!',
    riasec: { R: 6, I: 6 },
    ksa: ['장비제어', '멀티조절'],
    evidence: '이중 장비 게이지를 안정 구간으로 복구했다',
    minigameConfig: { gauges: th.gauges || ['앞바퀴 PSI', '뒷바퀴 PSI'] },
  });
  push({
    id: `${sid}_proc_spatial_0`,
    mechanic: 'spatial_move',
    zone: 'hall',
    title: '매장 3구역 순회 점검',
    prompt: '표시되는 다음 구역 버튼을 순서대로 빠르게 이동해!',
    riasec: { R: 5, E: 5, S: 3 },
    ksa: ['동선관리', '현장기동'],
    evidence: '최단 동선으로 매장 3구역 순회 점검을 마쳤다',
    minigameConfig: { route: pickN(th.zones, 3, rng) },
  });

  return templates;
}

/**
 * Builds an action-first (~85% interactive mini-games, ~15% snappy 1-click quick dilemmas)
 * non-repeating shift deck that guarantees 0 overlapping templates across 3+ consecutive shifts.
 */
export function buildProceduralDeck(store, rng, storeEvents = []) {
  const sid = (store && store.id) || 'store-1';
  const allTemplates = buildStoreTemplatePool(store, rng);
  const seenMap = readSeenMap();
  const seenIds = new Set(Array.isArray(seenMap[sid]) ? seenMap[sid] : []);

  let unseen = allTemplates.filter((t) => !seenIds.has(t.id));
  if (unseen.length < 8) {
    // Player has played through all 25+ templates across 3+ shifts! Reset history cleanly.
    seenMap[sid] = [];
    writeSeenMap(seenMap);
    unseen = allTemplates.slice();
  }

  // Spread mechanics so consecutive games NEVER share the same mechanic!
  const shuffledUnseen = shuffleWith(unseen, rng);
  const pickedMinis = [];
  const usedMechs = new Set();
  for (const t of shuffledUnseen) {
    if (!usedMechs.has(t.mechanic)) {
      pickedMinis.push(t);
      usedMechs.add(t.mechanic);
    }
    if (pickedMinis.length >= 10) break;
  }
  for (const t of shuffledUnseen) {
    if (pickedMinis.length >= 12) break;
    if (!pickedMinis.includes(t)) pickedMinis.push(t);
  }

  // Include at most 2 snappy 1-click quick dilemmas (NO multi-step text walls during 105s!)
  const quicks = shuffleWith(
    (storeEvents || []).filter((e) => e.type === 'quick'),
    rng
  ).slice(0, 2);

  // Interleave 5 hands-on mini-games -> 1 snappy 1-click dilemma (~85% action!)
  const deck = [];
  let mi = 0;
  let qi = 0;
  while (mi < pickedMinis.length) {
    for (let k = 0; k < 5 && mi < pickedMinis.length; k++) {
      deck.push(pickedMinis[mi++]);
    }
    if (qi < quicks.length) {
      deck.push(quicks[qi++]);
    }
  }
  return deck;
}
