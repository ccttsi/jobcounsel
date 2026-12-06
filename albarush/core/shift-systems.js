/**
 * ALBARUSH (알바러시) — Checkpoint 19 (Axis 2): Roguelite Shift Systems
 * 1) Daily Shift Forecasts (6 weather/city conditions affecting strategy)
 * 2) 12 Named Regular Customers (2 per store, 1:1 mapped to drawCustomerSprite variants 0..11)
 * 3) Mid-Shift 3-Pick-1 Tactical Build Cards (9 roguelite modifiers at 36s midpoint)
 */

export const SHIFT_FORECASTS = Object.freeze([
  {
    id: 'rainstorm',
    icon: '🌧',
    title: '폭우 경보',
    summary: '단골·팁 +40% / 대기 인내심 -15%',
    mods: { tipMult: 1.4, timeMult: 0.85, weather: 'rain' },
  },
  {
    id: 'influencer',
    icon: '📸',
    title: '인플루언서 방문',
    summary: '4콤보+ 보너스 +45% / 실수 차감 +25%',
    mods: { highComboBonusMult: 1.45, penaltyMult: 1.25 },
  },
  {
    id: 'payday',
    icon: '💰',
    title: '월급날 대란',
    summary: '보너스·팁 +35% / 주문 간격 빠름',
    mods: { bonusMult: 1.35, tipMult: 1.35, spawnRateMult: 0.84 },
  },
  {
    id: 'sunny_cruise',
    icon: '☀',
    title: '쾌청한 주말',
    summary: '피버 충전 +35% / 제한시간 +10%',
    mods: { feverMult: 1.35, timeMult: 1.1 },
  },
  {
    id: 'night_owl',
    icon: '🌙',
    title: '심야 단골 타임',
    summary: '단골 등장 증가 / 단골 팁 +50%',
    mods: { regularCount: 3, regularTipMult: 1.5 },
  },
  {
    id: 'rush_audit',
    icon: '⚡',
    title: '번화가 집중 점검',
    summary: '정산 대결 보너스 +35% / 콤보당 +120원',
    mods: { bossMult: 1.35, comboFlatTip: 120 },
  },
]);

export const REGULAR_CUSTOMERS = Object.freeze([
  {
    id: 'reg_1a',
    storeId: 'store-1',
    variant: 0,
    name: '민수',
    role: '배달 라이더',
    lines: [
      '체인 삐걱거리는데 빨리 봐주세요!',
      '저번에 꼼꼼히 봐주셔서 빗길도 끄떡없었어요!',
      '우리 배달팀 단골 정비사님! 오늘도 믿고 맡겨요!',
    ],
  },
  {
    id: 'reg_1b',
    storeId: 'store-1',
    variant: 10,
    name: '태호',
    role: '자전거 동호인',
    lines: [
      '주말 한강 라이딩 전 점검 왔습니다!',
      '동호회에 여기 소문 다 냈어요, 오늘도 부탁해요!',
      '사장님보다 손이 더 빠르시다던데, 최고 컨디션 부탁!',
    ],
  },
  {
    id: 'reg_2a',
    storeId: 'store-2',
    variant: 9,
    name: '지훈',
    role: '심야 게이머',
    lines: [
      '90년대 슈팅 기판 감도 좀 잡아주세요!',
      '저번 세팅으로 하이스코어 갈아치웠어요!',
      '레트로 장인님 또 왔습니다! 오늘 신기록 도전!',
    ],
  },
  {
    id: 'reg_2b',
    storeId: 'store-2',
    variant: 1,
    name: '유진',
    role: '캠퍼스 대학생',
    lines: [
      '보드게임 규칙이 헷갈려요, 도와주세요!',
      '설명 너무 잘해주셔서 친구들도 데려왔어요!',
      '이제 이 연구실 오면 대타님부터 찾게 돼요!',
    ],
  },
  {
    id: 'reg_3a',
    storeId: 'store-3',
    variant: 2,
    name: '하린',
    role: '인디 일러스트레이터',
    lines: [
      '리본 각도랑 색감 맞춰 포장해 주세요!',
      '저번 포장 인스타 좋아요 500개 터졌어요!',
      '내 굿즈는 무조건 대타님 손길 거쳐야 완성돼요!',
    ],
  },
  {
    id: 'reg_3b',
    storeId: 'store-3',
    variant: 8,
    name: '서아',
    role: '카페 인플루언서',
    lines: [
      '한정판 키링 색감 검수 부탁해요!',
      '여기 센스 진짜 미쳤어요! 오늘도 믿고 맡겨요!',
      '팔로워들이 포장 꿀팁 물어보던데요? 오늘도 파이팅!',
    ],
  },
  {
    id: 'reg_4a',
    storeId: 'store-4',
    variant: 3,
    name: '도윤',
    role: '반려견 산책러',
    lines: [
      '우리 두부가 낯을 가려요, 천천히 부탁해요!',
      '두부가 당신 보고 꼬리 흔드는 거 보셨어요?',
      '두부가 문 앞에서부터 여기 들어가자고 끌고 왔어요!',
    ],
  },
  {
    id: 'reg_4b',
    storeId: 'store-4',
    variant: 7,
    name: '옥순 할머니',
    role: '동네 단골',
    lines: [
      '따뜻한 차랑 글씨 큰 책 한 권 부탁해~',
      '저번에 골라준 책, 밤새 재밌게 읽었단다!',
      '우리 친절한 대타 학생 보러 오늘도 들렀지~',
    ],
  },
  {
    id: 'reg_5a',
    storeId: 'store-5',
    variant: 4,
    name: '현우',
    role: '빈티지 컬렉터',
    lines: [
      '진품 감정이랑 시세 계산 정확히 부탁해요.',
      '지난번 감정 정확해서 오늘 귀한 물건 가져왔소.',
      '자네 눈썰미라면 최고가 낙찰도 문제없겠어!',
    ],
  },
  {
    id: 'reg_5b',
    storeId: 'store-5',
    variant: 11,
    name: '미스터 K',
    role: '미스터리 VIP',
    lines: [
      '가치 있는 물건이라면 팁은 아끼지 않지.',
      '자네 안목은 믿을 만해. 특별 팁 챙겨 왔네.',
      '번화가 최고의 에이스로군. 오늘 거래도 기대하지.',
    ],
  },
  {
    id: 'reg_6a',
    storeId: 'store-6',
    variant: 5,
    name: '성민',
    role: '퇴근 직장인',
    lines: [
      '막차 전이라 급합니다! 서류 처리 부탁해요!',
      '저번에 덕분에 막차 탔어요! 정말 감사합니다!',
      '야근 끝나면 여기 창구 불빛이 제일 반갑네요!',
    ],
  },
  {
    id: 'reg_6b',
    storeId: 'store-6',
    variant: 6,
    name: '리나',
    role: '스트릿 댄서',
    lines: [
      '공연 소품 택배랑 출력 같이 되나요?',
      '역시 이 창구 에이스! 오늘도 스피드전 가요!',
      '무대 전 준비는 무조건 여기서 끝내야 안심돼요!',
    ],
  },
]);

export const MID_SHIFT_CARDS = Object.freeze([
  {
    id: 'combo_master',
    icon: '🔥',
    name: '콤보 가속기',
    tag: '하이리스크',
    desc: '성공 시 콤보 1당 추가 보너스 +220원',
    mods: { comboFlatTip: 220 },
  },
  {
    id: 'time_buffer',
    icon: '⏱',
    name: '여유 타임키퍼',
    tag: '안정형',
    desc: '대기 미션 +6초 연장 & 이후 제한시간 +20%',
    mods: { instantQueueBoost: 6, timeMult: 1.2 },
  },
  {
    id: 'fever_overdrive',
    icon: '⚡',
    name: '피버 오버드라이브',
    tag: '폭발형',
    desc: '즉시 피버 +55% 충전 & 충전 속도 +40%',
    mods: { instantFever: 55, feverMult: 1.4 },
  },
  {
    id: 'iron_shield',
    icon: '🛡',
    name: '실수 방패막',
    tag: '방어형',
    desc: '이후 실수·지연 차감 65% 경감',
    mods: { penaltyMult: 0.35 },
  },
  {
    id: 'vip_magnet',
    icon: '♥',
    name: '단골 러브콜',
    tag: '단골특화',
    desc: '단골 손님 팁 2배 & 즉시 +1,000원 보너스',
    mods: { regularTipMult: 2.0, instantCash: 1000 },
  },
  {
    id: 'skill_reset',
    icon: '⚙',
    name: '스킬 리부트',
    tag: '쿨감형',
    desc: '매장 스킬 즉시 초기화 & 쿨다운 -35%',
    mods: { resetSkill: true, skillCdMult: 0.65 },
  },
  {
    id: 'precision_lens',
    icon: '🎯',
    name: '정밀 보너스',
    tag: '숙련형',
    desc: '모든 성공 보너스 +30% 강화',
    mods: { bonusMult: 1.3 },
  },
  {
    id: 'boss_ace',
    icon: '👑',
    name: '정산 에이스',
    tag: '마감형',
    desc: '다가올 정산 대결 보너스 +50%',
    mods: { bossMult: 1.5 },
  },
  {
    id: 'cash_surge',
    icon: '💰',
    name: '긴급 인센티브',
    tag: '즉시보상',
    desc: '즉시 정산액 +2,200원 & 팁 +15%',
    mods: { instantCash: 2200, tipMult: 1.15 },
  },
]);

export function pickShiftForecast(rng = Math.random) {
  const idx = Math.floor(rng() * SHIFT_FORECASTS.length);
  return SHIFT_FORECASTS[Math.max(0, Math.min(SHIFT_FORECASTS.length - 1, idx))];
}

export function getStoreRegulars(storeId) {
  return REGULAR_CUSTOMERS.filter((r) => r.storeId === storeId);
}

export function getRegularGreeting(regular, bondLevel = 0) {
  if (!regular || !Array.isArray(regular.lines)) return '';
  const idx = Math.max(0, Math.min(regular.lines.length - 1, Math.floor(Number(bondLevel) || 0)));
  return regular.lines[idx] || regular.lines[0] || '';
}

export function pickDraftCards(rng = Math.random, count = 3) {
  const pool = MID_SHIFT_CARDS.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, Math.max(1, Math.min(count, pool.length)));
}
