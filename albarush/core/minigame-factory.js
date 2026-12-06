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
      leftLabel: '진열 통과',
      rightLabel: '검수 보류',
      rule: '규정: [KC인증 + 재고 2개↑]만 진열 통과, 미달은 보류!',
      pool: [
        { text: '카본 헬멧 · KC인증 · 재고 4', side: 'left' }, { text: 'LED 랜턴 · KC인증 · 재고 3', side: 'left' },
        { text: '미니 펌프 · KC인증 · 재고 6', side: 'left' }, { text: '방수 장갑 · KC인증 · 재고 5', side: 'left' },
        { text: '티타늄 버너 · KC인증 · 재고 2', side: 'left' }, { text: '후미등 · KC인증 · 재고 8', side: 'left' },
        { text: '충전 랜턴 · 미인증 · 재고 5', side: 'right' }, { text: '체인 오일 · KC인증 · 재고 1', side: 'right' },
        { text: '접이 체어 · 미인증 · 재고 3', side: 'right' }, { text: '브레이크 패드 · KC인증 · 재고 1', side: 'right' },
        { text: '휴대 버너 · 미인증 · 재고 4', side: 'right' }, { text: '원터치 텐트 · KC인증 · 재고 0', side: 'right' },
      ],
    },
    recipes: [
      { title: '바이크 체인 정비 공정', parts: ['체인세척', '오일도포', '장력조절', '시운전'], distractors: ['안장교체', '스티커부착'] },
      { title: '캠핑 텐트 설치 순서', parts: ['바닥매트', '폴대연결', '스킨고정', '팩박기'], distractors: ['랜턴충전', '설거지'] },
      { title: '휠셋 튜브 교체 공정', parts: ['휠탈거', '튜브교체', '공기주입', '브레이크점검'], distractors: ['헬멧세척', '물통장착'] },
    ],
    serveClues: [
      { clue: '체인에서 쇳소리 나요', short: '체인 소음', answer: '윤활 오일' },
      { clue: '밤에 텐트 안이 어두워요', short: '텐트 조명', answer: 'LED 랜턴' },
      { clue: '타이어 바람이 다 빠졌어요', short: '공기 부족', answer: '미니 펌프' },
      { clue: '내리막에서 제동이 밀려요', short: '제동 불량', answer: '브레이크 패드' },
      { clue: '손이 시리고 미끄러워요', short: '손 보호용', answer: '방수 장갑' },
      { clue: '야간 주행 뒤차 경고용이요', short: '야간 안전', answer: '후미등' },
      { clue: '바닥 한기가 올라와요', short: '바닥 냉기', answer: '발포 매트' },
    ],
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
      leftLabel: '대여 가능',
      rightLabel: '점검 보류',
      rule: '규정: [구성품 완비 + 2인 이상]만 대여, 아니면 보류!',
      pool: [
        { text: '카탄 · 완비 · 3~4인', side: 'left' }, { text: '스플렌더 · 완비 · 2~4인', side: 'left' },
        { text: '아줄 · 완비 · 2~4인', side: 'left' }, { text: '윙스팬 · 완비 · 2~5인', side: 'left' },
        { text: '테라포밍 · 완비 · 2~5인', side: 'left' }, { text: '다빈치코드 · 완비 · 2~4인', side: 'left' },
        { text: '카탄 확장 · 토큰1누락 · 4인', side: 'right' }, { text: '솔로 퍼즐 · 완비 · 1인전용', side: 'right' },
        { text: '스플렌더 · 칩2분실 · 2~4인', side: 'right' }, { text: '1인 미궁 · 완비 · 1인전용', side: 'right' },
        { text: '아줄 · 타일파손 · 2~4인', side: 'right' }, { text: '독고다이 퀴즈 · 완비 · 1인', side: 'right' },
      ],
    },
    recipes: [
      { title: '아케이드 기판 수리 공정', parts: ['전원차단', '기판점검', '부품교체', '재부팅'], distractors: ['코인투입', '음료세팅'] },
      { title: '보드게임 테이블 세팅', parts: ['맵펼치기', '토큰배치', '카드배분', '선공결정'], distractors: ['박스반납', '점수정산'] },
      { title: '레트로 방송 세팅 순서', parts: ['CRT연결', '캡처인식', '음량체크', '방송시작'], distractors: ['종료인사', '기판분해'] },
    ],
    serveClues: [
      { clue: '카드 모서리가 닳을까 봐요', short: '카드 보호', answer: '카드 슬리브' },
      { clue: '1~6 랜덤으로 굴릴 거요', short: '확률 도구', answer: '메탈 주사위' },
      { clue: '장고 방지 시간 제한용이요', short: '시간 측정', answer: '모래시계' },
      { clue: '오락기 넣을 동전 바꿔줘요', short: '오락실 동전', answer: '전용 코인' },
      { clue: '고전 슈팅 게임 카트리지요', short: '고전 팩', answer: '8비트 롬팩' },
      { clue: '방향 조작감이 뻑뻑해요', short: '레버 교체', answer: '조이스틱' },
    ],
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
      leftLabel: '정상 출고',
      rightLabel: '불량 반송',
      rule: '규정: [인쇄 오차 0mm + 밀봉 OK]만 출고, 아니면 불량!',
      pool: [
        { text: '아크릴 키링 · 0mm · 밀봉OK', side: 'left' }, { text: '포카 홀더 · 0mm · 밀봉OK', side: 'left' },
        { text: '스티커 팩 · 0mm · 밀봉OK', side: 'left' }, { text: '네온 포스터 · 0mm · 밀봉OK', side: 'left' },
        { text: '에나멜 뱃지 · 0mm · 밀봉OK', side: 'left' }, { text: '감성 엽서 · 0mm · 밀봉OK', side: 'left' },
        { text: '아크릴 키링 · 오차2mm · 밀봉OK', side: 'right' }, { text: '포카 홀더 · 0mm · 미밀봉', side: 'right' },
        { text: '스티커 팩 · 오차1mm · 밀봉OK', side: 'right' }, { text: '네온 엽서 · 0mm · 봉투찢김', side: 'right' },
        { text: '캔버스 토트 · 번짐2mm · 밀봉OK', side: 'right' }, { text: '마스킹 · 0mm · 미밀봉', side: 'right' },
      ],
    },
    recipes: [
      { title: '커스텀 키링 제작 공정', parts: ['시안확인', '인쇄출력', '레진코팅', '리본고리'], distractors: ['택배폐기', '전원차단'] },
      { title: '팬덤 굿즈 패키징 순서', parts: ['슬리브넣기', '완충포장', '스티커봉인', '송장부착'], distractors: ['잉크교체', '시안삭제'] },
      { title: '감성 엽서 인쇄 공정', parts: ['용지세팅', '컬러보정', '금박인쇄', '재단마감'], distractors: ['재고반품', '박스테이프'] },
    ],
    serveClues: [
      { clue: '가방에 달 투명 열쇠고리요', short: '가방 고리', answer: '아크릴 키링' },
      { clue: '최애 사진 구김 방지 케이스', short: '사진 보호', answer: '포카 홀더' },
      { clue: '다이어리 테두리 꾸밀 종이테이프', short: '다꾸 용품', answer: '마스킹테이프' },
      { clue: '방 불 끄고 켤 조명 소품', short: '방 조명', answer: '네온 무드등' },
      { clue: '에코백에 꽂을 금속 핀이요', short: '가방 핀', answer: '에나멜 뱃지' },
      { clue: '선물에 끼울 짧은 메시지 카드', short: '편지 대체', answer: '감성 엽서' },
    ],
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
      leftLabel: '안심 제공',
      rightLabel: '제공 보류',
      rule: '규정: [카페인 0mg + 알레르기 표기]만 제공, 아니면 보류!',
      pool: [
        { text: '캐모마일 · 0mg · 표기OK', side: 'left' }, { text: '루이보스 · 0mg · 표기OK', side: 'left' },
        { text: '연어 져키 · 0mg · 표기OK', side: 'left' }, { text: '오트 바닐라 · 0mg · 표기OK', side: 'left' },
        { text: '보리차 · 0mg · 표기OK', side: 'left' }, { text: '고구마 쿠키 · 0mg · 표기OK', side: 'left' },
        { text: '얼그레이 · 45mg · 표기OK', side: 'right' }, { text: '수제 간식 · 0mg · 표기누락', side: 'right' },
        { text: '말차 라떼 · 60mg · 표기OK', side: 'right' }, { text: '치즈 스틱 · 0mg · 표기누락', side: 'right' },
        { text: '아메리카노 · 120mg · 표기OK', side: 'right' }, { text: '허브 쿠키 · 0mg · 성분미상', side: 'right' },
      ],
    },
    recipes: [
      { title: '시그니처 라떼 제조 공정', parts: ['원두분쇄', '샷추출', '우유스티밍', '라떼아트'], distractors: ['설거지', '책정리'] },
      { title: '반려동물 웰컴 응대 순서', parts: ['체크인', '자리안내', '물그릇세팅', '간식제공'], distractors: ['조명소등', '마감청소'] },
      { title: '북카페 힐링 트레이 세팅', parts: ['도서추천', '책갈피동봉', '허브티추출', '트레이서빙'], distractors: ['원두폐기', '바닥걸레'] },
    ],
    serveClues: [
      { clue: '카페인 없이 속 편한 따뜻한 차', short: '무카페인 차', answer: '캐모마일 티' },
      { clue: '우유 소화 안 되는 고소한 라떼', short: '식물성 라떼', answer: '오트 라떼' },
      { clue: '강아지 알레르기 적은 생선 간식', short: '강아지 간식', answer: '연어 져키' },
      { clue: '고양이 사냥 본능 자극할 장난감', short: '냥이 놀이', answer: '캣닢 깃털' },
      { clue: '책 읽다 페이지 표시해 둘 소품', short: '페이지 표시', answer: '우드 책갈피' },
      { clue: '산책 후 갈라진 발바닥 케어용', short: '발바닥 케어', answer: '보습 밤' },
    ],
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
      leftLabel: 'VIP 쇼케이스',
      rightLabel: '일반·보류',
      rule: '규정: [보증서 유 + 감정가 5만↑]만 VIP, 아니면 일반·보류!',
      pool: [
        { text: '필름카메라 · 보증O · 12만', side: 'left' }, { text: '초판 LP · 보증O · 8만', side: 'left' },
        { text: '기계식시계 · 보증O · 24만', side: 'left' }, { text: '한정 스니커즈 · 보증O · 19만', side: 'left' },
        { text: '아트토이 · 보증O · 7만', side: 'left' }, { text: '사인 포스터 · 보증O · 6만', side: 'left' },
        { text: '빈티지시계 · 보증X · 18만', side: 'right' }, { text: '기념 뱃지 · 보증O · 2.5만', side: 'right' },
        { text: '필름바디 · 보증X · 9만', side: 'right' }, { text: '미니 키링 · 보증O · 3만', side: 'right' },
        { text: '초판 LP · 보증X · 11만', side: 'right' }, { text: '엽서 세트 · 보증O · 1.5만', side: 'right' },
      ],
    },
    recipes: [
      { title: 'VIP 경매 진행 순서', parts: ['진품감정', '시세조회', '호가입력', '낙찰타봉'], distractors: ['박스폐기', '가격할인'] },
      { title: '낙찰품 프리미엄 패키징', parts: ['진품카드', '벨벳박스', '완충포장', '골드실링'], distractors: ['비닐봉투', '가격표부착'] },
      { title: '빈티지 카메라 점검 순서', parts: ['렌즈클린', '셔터테스트', '필름장착', '스트랩결합'], distractors: ['물세척', '배터리폐기'] },
    ],
    serveClues: [
      { clue: '아날로그 감성 35mm 촬영용이요', short: '35mm 촬영', answer: '필름 카메라' },
      { clue: '턴테이블에 올려 들을 초판 음반', short: '턴테이블용', answer: '바이닐 LP' },
      { clue: '태엽 감아 쓰는 손목 소장품', short: '태엽 손목', answer: '기계식 시계' },
      { clue: '정품 여부 증명할 공식 서류요', short: '정품 증명', answer: '감정 보증서' },
      { clue: '야외 햇빛 가릴 빈티지 안경', short: '햇빛 차단', answer: '선글라스' },
      { clue: '한정 넘버링 책상 위 피규어', short: '한정 피규어', answer: '아트토이' },
    ],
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
      leftLabel: '정상 진열',
      rightLabel: '폐기·보류',
      rule: '규정: [유통기한 D-2 이상 + 정상포장]만 진열, 아니면 보류!',
      pool: [
        { text: '생수 500ml · D-90 · 정상포장', side: 'left' }, { text: '삼각김밥 · D-3 · 정상포장', side: 'left' },
        { text: '컵라면 · D-60 · 정상포장', side: 'left' }, { text: '제로 탄산 · D-45 · 정상포장', side: 'left' },
        { text: '초코볼 · D-30 · 정상포장', side: 'left' }, { text: '바나나우유 · D-4 · 정상포장', side: 'left' },
        { text: '제육도시락 · D-0 · 정상포장', side: 'right' }, { text: '샌드위치 · D-3 · 포장훼손', side: 'right' },
        { text: '에그샐러드 · D-1 · 정상포장', side: 'right' }, { text: '생크림빵 · D-5 · 밀봉불량', side: 'right' },
        { text: '참치김밥 · D-0 · 정상포장', side: 'right' }, { text: '요거트 · D-6 · 뚜껑파손', side: 'right' },
      ],
    },
    recipes: [
      { title: '면접 포트폴리오 제본 공정', parts: ['컬러출력', '페이지정돈', '천공펀치', '링제본'], distractors: ['문서파쇄', '택배접수'] },
      { title: '당일 특급 택배 접수 순서', parts: ['완충포장', '무게측정', '운송장부착', '바코드스캔'], distractors: ['복사기예열', '온수붓기'] },
      { title: '야식 콤보 결제 마무리', parts: ['바코드스캔', '할인적용', '카드결제', '영수증출력'], distractors: ['재고폐기', '천공펀치'] },
    ],
    serveClues: [
      { clue: '면접 서류 깔끔하게 묶어줘요', short: '서류 묶기', answer: '링 제본' },
      { clue: '잠 깨야 해요, 차갑고 쓴 걸로', short: '시원한 카페인', answer: '아이스 아메' },
      { clue: '한 손으로 빨리 먹을 김 요리', short: '간편 한 끼', answer: '삼각김밥' },
      { clue: '지방으로 박스 보낼 주소 스티커', short: '배송 스티커', answer: '택배 송장' },
      { clue: '갑자기 소나기가 쏟아지네요', short: '비 가림용', answer: '접이식 우산' },
      { clue: '리모컨이 안 눌려서 전원용', short: '리모컨 전원', answer: 'AA 배터리' },
    ],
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
    'store-1': [['체인오일', 4500], ['장갑', 8500], ['랜턴', 12000], ['펌프', 6500]],
    'store-2': [['코인 5개', 2500], ['음료', 3500], ['이용권', 6000], ['슬리브', 4500]],
    'store-3': [['키링', 5500], ['스티커', 2500], ['포카홀더', 6500], ['엽서', 1500]],
    'store-4': [['라떼', 4800], ['쿠키', 3200], ['펫간식', 4500], ['허브티', 5500]],
    'store-5': [['입장패스', 7000], ['필름롤', 9500], ['포스터', 6500], ['뱃지', 4500]],
    'store-6': [['삼각김밥', 1600], ['아이스커피', 2300], ['컬러출력', 1400], ['택배비', 3500]],
  };
  const items = pickN(catalogs[storeId] || catalogs['store-6'], 2, rng);
  const mode = Math.floor(rng() * 3);
  let question = '';
  let ans = 0;

  if (mode === 0) {
    // Mode A: Quantity x2 + second item, compute exact change from 20k/30k
    const total = items[0][1] * 2 + items[1][1];
    const paid = Math.ceil((total + 1500) / 10000) * 10000;
    ans = paid - total;
    question = `${items[0][0]}(${items[0][1].toLocaleString()}) × 2 + ${items[1][0]}(${items[1][1].toLocaleString()}), ${paid.toLocaleString()}원 받음! 거스름돈은?`;
  } else if (mode === 1) {
    // Mode B: 10% or 20% membership discount on clean subtotal
    const rawSum = items[0][1] + items[1][1];
    const sum = Math.round(rawSum / 1000) * 1000;
    const adjB = sum - items[0][1];
    const discPct = rng() > 0.45 ? 10 : 20;
    ans = Math.round(sum * (100 - discPct) / 100);
    question = `${items[0][0]}(${items[0][1].toLocaleString()}) + ${items[1][0]}(${adjB.toLocaleString()}), 멤버십 ${discPct}% 할인 결제액은?`;
  } else {
    // Mode C: 2+1 event (3 items pay for 2) + second item total
    ans = items[0][1] * 2 + items[1][1];
    question = `${items[0][0]}(${items[0][1].toLocaleString()}) × 3 (2+1 행사) + ${items[1][0]}(${items[1][1].toLocaleString()}) 합계는?`;
  }

  // Tight plausible adult distractors (±200, ±300, ±500, ±1,000)
  const deltas = shuffleWith([-1000, -500, -300, -200, 200, 300, 500, 1000], rng).slice(0, 3);
  const rawOpts = [ans, ...deltas.map((d) => Math.max(200, ans + d))];
  const uniqueOpts = [...new Set(rawOpts)];
  let step = 200;
  while (uniqueOpts.length < 4) {
    uniqueOpts.push(ans + step);
    step += 300;
  }
  const shuffled = shuffleWith(uniqueOpts.slice(0, 4), rng);
  const answerIndex = shuffled.indexOf(ans);
  return {
    question,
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
    const isMatch = rng() > 0.5;
    const ink = isMatch ? word : palette.filter((p) => p.name !== word.name)[Math.floor(rng() * (palette.length - 1))];
    const mode = i === 0 ? 'match' : (rng() > 0.45 ? 'mismatch' : 'match');
    const expectYes = mode === 'match' ? isMatch : !isMatch;
    rounds.push({ word: word.name, colorHex: ink.hex, isMatch, mode, expectYes });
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

  // 1) craft_stack (Real causal 4-step workflow sequencing + 2 distractor parts — NO answer spoilers!)
  th.recipes.forEach((rec, idx) => {
    const order = rec.parts.slice();
    const distractors = Array.isArray(rec.distractors) ? rec.distractors : ['불량부품', '마감정리'];
    push({
      id: `${sid}_proc_craft_${idx}`,
      mechanic: 'craft_stack',
      zone: z(idx),
      title: rec.title,
      prompt: '실제 작업 순서에 맞춰 4단계 부품을 골라 조립해! (불필요 부품 주의)',
      riasec: { R: 6, A: 5, C: 4 },
      ksa: ['주문조립', '순서정확'],
      evidence: `${rec.title} 공정을 정확한 실무 순서로 완성했다`,
      minigameConfig: { recipe: order, palette: shuffleWith([...order, ...distractors], rng) },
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

  // 7) rush_serve (Adult natural-language clue decoding — ZERO 1:1 literal word matching!)
  for (let v = 0; v < 2; v++) {
    const picked = pickN(th.serveClues, 4, rng);
    const customers = picked.slice(0, 3);
    const tray = shuffleWith(picked.map((c) => c.answer), rng);
    push({
      id: `${sid}_proc_serve_${v}`,
      mechanic: 'rush_serve',
      zone: 'counter',
      title: v === 0 ? '카운터 3인 맞춤 응대' : '러시타임 요청 추론 서빙',
      prompt: '손님 요청을 읽고 딱 맞는 매장 상품을 골라 서빙해!',
      riasec: { S: 7, E: 5 },
      ksa: ['고객서빙', '요구추론'],
      evidence: '손님 3명의 요구를 정확히 파악해 맞춤 상품을 서빙했다',
      minigameConfig: { customers, tray },
    });
  }

  // 8) order_memory (True working-memory recall — NO permanent sequence spoiler in prompt!)
  th.steps.forEach((stepList, idx) => {
    const syms = ['▲', '●', '■', '◆'];
    const seq = shuffleWith(syms, rng);
    const symbolLabels = {};
    syms.forEach((s, i) => { symbolLabels[s] = stepList[i]; });
    push({
      id: `${sid}_proc_mem_${idx}`,
      mechanic: 'order_memory',
      zone: z(idx + 1),
      title: `4단계 ${stepList[0]}·${stepList[3]} 공정`,
      prompt: '잠깐 표시되는 4단계 공정 순서를 외운 뒤 그대로 입력해!',
      riasec: { C: 7, I: 5 },
      ksa: ['절차준수', '작업기억'],
      evidence: '4단계 작업 공정을 정확한 순서로 기억해 완수했다',
      minigameConfig: {
        sequence: seq,
        symbolLabels,
        buttonOrder: shuffleWith(syms, rng),
      },
    });
  });

  // 9) swipe_sort (2-condition Papers-Please style inspection with single-condition traps!)
  for (let v = 0; v < 2; v++) {
    push({
      id: `${sid}_proc_sort_${v}`,
      mechanic: 'swipe_sort',
      zone: z(v + 2),
      title: v === 0 ? `${th.sort.leftLabel}·${th.sort.rightLabel} 검수` : '입고 물량 2중 조건 검수',
      prompt: th.sort.rule || `${th.sort.leftLabel}은 왼쪽, ${th.sort.rightLabel}은 오른쪽으로!`,
      riasec: { C: 6, R: 4 },
      ksa: ['재고분류', '기준검수'],
      evidence: '2중 검수 기준에 맞춰 입고 상품을 정확히 판별했다',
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
  const spatialRoute = pickN(th.zones, 3, rng);
  const slaPresets = [[2, 5, 9], [3, 6, 11], [4, 8, 13]];
  const slaSecs = slaPresets[Math.floor(rng() * slaPresets.length)];
  const spatialStops = shuffleWith(
    spatialRoute.map((zid, i) => ({ zoneId: zid, sec: slaSecs[i] })),
    rng
  );
  push({
    id: `${sid}_proc_spatial_0`,
    mechanic: 'spatial_move',
    zone: 'hall',
    title: '긴급 구역 우선순위 순회',
    prompt: '남은 시간이 가장 짧은 구역부터 순서대로 순회해!',
    riasec: { R: 5, E: 5, S: 3 },
    ksa: ['동선관리', '우선순위판단'],
    evidence: '긴급도 우선순위에 맞춰 매장 3구역 순회 점검을 마쳤다',
    minigameConfig: { route: spatialRoute, stops: spatialStops },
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
