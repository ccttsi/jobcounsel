/**
 * ALBARUSH (알바러시) — Persistent Career Progression, Boss 3-Episode Story Arcs,
 * Store Mastery Stars, Achievements & Virtual-Wage Gear/Perk Shop.
 * Stored locally in localStorage['ar_career_v1'] (100% virtual currency, zero real money).
 */

const CAREER_KEY = 'ar_career_v1';

export const CAREER_RANKS = Object.freeze([
  { level: 1, title: '수습 대타', minXp: 0 },
  { level: 2, title: '성실 알바', minXp: 120 },
  { level: 3, title: '번화가 에이스', minXp: 300 },
  { level: 4, title: '프로 만능대타', minXp: 600 },
  { level: 5, title: '하늘빛 전설', minXp: 1000 },
]);

export const GEAR_CATALOG = Object.freeze([
  {
    id: 'sneakers',
    name: '초경량 스니커즈',
    price: 15000,
    desc: '미션 제한시간 +12%',
    effect: { timeMult: 1.12 },
    color: '#2d8fd5',
  },
  {
    id: 'gold_apron',
    name: '황금 단골 앞치마',
    price: 22000,
    desc: '업무 보너스·콤보 팁 +15%',
    effect: { tipMult: 1.15 },
    color: '#f4b829',
  },
  {
    id: 'espresso',
    name: '더블샷 에스프레소',
    price: 28000,
    desc: '피버 게이지 충전 +25%',
    effect: { feverMult: 1.25 },
    color: '#ea4f36',
  },
  {
    id: 'clover_pin',
    name: '네잎클로버 핀',
    price: 35000,
    desc: '실수·지연 차감 -30%',
    effect: { penaltyMult: 0.7 },
    color: '#18a999',
  },
  {
    id: 'chronograph',
    name: '프로 타임키퍼 시계',
    price: 45000,
    desc: '정산 대결 보스 보너스 +20%',
    effect: { bossMult: 1.2 },
    color: '#4d65b4',
  },
  {
    id: 'vip_badge',
    name: '하늘빛 번화가 VIP 배지',
    price: 60000,
    desc: '전 매장 기본급 +1,500원',
    effect: { baseBonus: 1500 },
    color: '#c864a0',
  },
]);

export const BOSS_STORIES = Object.freeze({
  'store-1': {
    storeName: '번개 바이크샵',
    bossName: '강철수 사장님',
    episodes: [
      {
        ep: 1,
        title: '녹슨 로드바이크의 첫 시동',
        line: '처음 온 대타군. 공구 잡는 손놀림부터 보겠어. 105초만 버텨 봐.',
        story: '철수 사장님은 10년 전 선수 시절 타던 로드바이크를 아직도 정비대 구석에 두고 있다. 손 빠른 대타를 만나면 꼭 보여 주고 싶은 비장의 정비 노트가 있다고 한다.',
      },
      {
        ep: 2,
        title: '주말 라이딩 동호회 대란',
        line: '지난번 솜씨가 괜찮더군! 오늘은 동호회 단체 정비 날이라 진짜 바쁠 거야.',
        story: '단골 라이더들이 번개 바이크샵을 찾는 진짜 이유는 꼼꼼한 공기압 체크 덕분이다. 사장님이 슬며시 낡은 황금 렌치 이야기를 꺼내기 시작했다.',
      },
      {
        ep: 3,
        title: '전설의 황금 렌치 계승',
        line: '자네라면 내 정비대를 믿고 맡길 수 있겠어. 오늘 최고 기록 한번 찍어 보자고!',
        story: '번화가 최고의 정비 콤비로 소문이 났다. 철수 사장님은 아끼던 황금 스패너 키링을 건네며 언제든 다시 대타로 와 달라고 웃었다.',
      },
    ],
  },
  'store-2': {
    storeName: '심야 오락연구실',
    bossName: '이박사 사장님',
    episodes: [
      {
        ep: 1,
        title: '사라진 8비트 하이스코어',
        line: '오차율 3% 미만 유지가 조건이야. 기판 식기 전에 바로 시작하지.',
        story: '이박사 사장님은 오래된 CRT 오락기 기판 속 숨겨진 1998년 하이스코어 기록을 복원 중이다. 논리적이고 침착한 파트너가 절실하다.',
      },
      {
        ep: 2,
        title: '보드게임 토너먼트 예선전',
        line: '지난 시프트 데이터 분석해 봤는데, 자네 반응속도가 연구원급이더군.',
        story: '손님들이 규칙을 헷갈릴 때마다 정확히 짚어 주는 대타 덕분에 연구실 평점이 급상승했다. 사장님의 안경 너머로 드물게 미소가 번졌다.',
      },
      {
        ep: 3,
        title: '레트로 롬팩 복원 성공',
        line: '오늘 시프트만 완벽히 끝내면 전설의 롬팩을 테스트해 볼 수 있어. 부탁하지!',
        story: '마침내 1998년 전설의 롬팩이 부팅되었다! 화면에 뜬 엔딩 크레딧 옆에 사장님이 당신의 닉네임을 공동 연구원으로 새겨 넣었다.',
      },
    ],
  },
  'store-3': {
    storeName: '네온 굿즈샵',
    bossName: '최아람 사장님',
    episodes: [
      {
        ep: 1,
        title: '첫 인디 팝업 마감 러시',
        line: '색감 틀어지면 환불이에요! 감각 믿고 맡겨 볼게요, 파이팅!',
        story: '아람 사장님은 이번 주말 첫 단독 일러스트 굿즈 발매를 앞두고 밤새 시안을 다듬었다. 포장 하나에도 리본 각도를 맞추는 완벽주의자다.',
      },
      {
        ep: 2,
        title: 'SNS 입소문 완판 대란',
        line: '어머, 지난번에 포장한 굿즈 사진이 SNS에서 난리 났어요! 오늘도 잘 부탁해요!',
        story: '손님들이 굿즈보다 패키지 색감이 더 예쁘다며 인증샷을 올렸다. 아람 사장님이 새 파스텔 컬러 팔레트 시안을 슬쩍 보여 주며 의견을 물었다.',
      },
      {
        ep: 3,
        title: '성수동 콜라보 제안서',
        line: '당신 덕분에 대형 콜라보 제안이 들어왔어요! 오늘 스튜디오 최고의 날로 만들어요!',
        story: '네온 굿즈샵은 번화가의 핫플레이스가 되었다. 아람 사장님은 당신을 모델로 한 한정판 아크릴 키링을 첫 번째 선물로 건넸다.',
      },
    ],
  },
  'store-4': {
    storeName: '동네 북&펫라운지',
    bossName: '한소라 사장님',
    episodes: [
      {
        ep: 1,
        title: '수줍은 유기견 두부의 첫날',
        line: '강아지들이 놀라지 않게 차분하게 부탁해요. 단골 손님들도 반겨 주실 거예요.',
        story: '소라 사장님은 유기견 임시보호와 동네 책방을 함께 운영한다. 오늘 막 라운지에 온 강아지 두부가 낯을 가려 따뜻한 손길이 필요하다.',
      },
      {
        ep: 2,
        title: '그림책 낭독회와 라떼 향기',
        line: '어머, 지난번에 두부가 당신을 엄청 따르던데요? 오늘 낭독회도 함께해요!',
        story: '차분한 응대 덕분에 두부가 꼬리를 흔들며 손님들 곁으로 다가오기 시작했다. 라운지엔 시나몬 라떼 향기와 책장 넘기는 소리가 가득하다.',
      },
      {
        ep: 3,
        title: '두부의 평생 가족을 찾은 날',
        line: '좋은 소식이 있어요! 오늘 두부 입양 가족이 오시는 날이에요. 최고로 따뜻하게 맞아 줘요!',
        story: '두부가 행복한 새 가족 품에 안겨 떠나는 날, 소라 사장님은 라운지 벽면 단골 명예의 전당 첫 자리에 당신의 사진을 걸었다.',
      },
    ],
  },
  'store-5': {
    storeName: '한정판 경매샵',
    bossName: '박대표 사장님',
    episodes: [
      {
        ep: 1,
        title: 'VIP 빈티지 프리뷰 나이트',
        line: '마진 지키고 텐션 올려! 오늘 잘 해내면 보너스는 확실히 챙겨 준다.',
        story: '박대표는 80년대 필름 카메라와 한정판 아트토이를 다루는 번화가 최고의 쇼호스트다. 진품 감별 눈썰미가 있는 대타를 늘 찾고 있다.',
      },
      {
        ep: 2,
        title: '라이브 커머스 동시접속 신기록',
        line: '오, 지난번 클로징 폼 미쳤던데? 오늘 라이브엔 큰손 VIP들이 잔뜩 들어온다고!',
        story: '당신의 빠른 검수와 매끄러운 진행 덕분에 라이브 방송 시청자가 두 배로 뛰었다. 박대표가 선글라스 너머로 엄지를 치켜세웠다.',
      },
      {
        ep: 3,
        title: '전설의 1984 크로노그래프 낙찰',
        line: '오늘 메인 매물이 떴어. 우리 콤비로 번화가 역대 최고 낙찰가 한번 찍어 보자!',
        story: '숨 막히는 호가 대결 끝에 사상 최고가 낙찰 성공! 박대표는 당신에게 명예 수석 딜러 명함을 건네며 다음 시즌도 함께하자고 약속했다.',
      },
    ],
  },
  'store-6': {
    storeName: '24시 만능창구',
    bossName: '정기준 사장님',
    episodes: [
      {
        ep: 1,
        title: '시재 오차 0원의 철학',
        line: '모든 기준은 정확도입니다. 선입선출과 정산 오차 0원, 시작하겠습니다.',
        story: '정기준 사장님은 동네 취준생들의 이력서 출력부터 심야 택배까지 책임지는 완벽주의자다. 겉은 차갑지만 누구보다 동네 사람들을 챙긴다.',
      },
      {
        ep: 2,
        title: '마감 10분 전 취업 서류 러시',
        line: '지난 근무 시재 오차 0원, 인상적이었습니다. 오늘도 정밀한 처리 부탁합니다.',
        story: '면접 10분 전 뛰어들어온 취준생의 포트폴리오를 제본해 준 일이 동네에 소문났다. 정기준 사장님이 몰래 따뜻한 캔커피를 카운터에 올려 두었다.',
      },
      {
        ep: 3,
        title: '하늘빛 번화가의 든든한 등대',
        line: '당신과 함께라면 어떤 러시도 오차 없이 넘길 수 있습니다. 오늘도 완벽하게 가죠.',
        story: '합격 소식을 들고 찾아온 취준생의 감사 인사에 정기준 사장님의 얼굴에 처음으로 환한 웃음이 번졌다. 24시 창구의 불빛이 어느 때보다 따뜻하다.',
      },
    ],
  },
});

export const ACHIEVEMENTS = Object.freeze([
  { id: 'first_shift', name: '첫 대타 완주', desc: '첫 번째 시프트 정산 완료', icon: '★' },
  { id: 'combo_8', name: '리듬 마스터', desc: '한 시프트에서 8콤보 달성', icon: '⚡' },
  { id: 'zero_miss', name: '무결점 에이스', desc: '실수 차감 0원으로 시프트 완료', icon: '✓' },
  { id: 'rank_s', name: 'S랭크 정산', desc: 'S등급 영수증 도장 획득', icon: 'S' },
  { id: 'all_stores', name: '번화가 전점 정복', desc: '6개 매장 모두 1회 이상 근무', icon: '6' },
  { id: 'rich_100k', name: '알바 통장 10만원', desc: '누적 정산액 100,000원 돌파', icon: '₩' },
]);

function defaultCareer() {
  return {
    wallet: 0,
    totalEarned: 0,
    xp: 0,
    totalShifts: 0,
    bestCombo: 0,
    perfectShifts: 0,
    stores: {},
    ownedPerks: [],
    achievements: [],
    regularBonds: {},
  };
}

export function loadCareer() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CAREER_KEY) : null;
    if (!raw) return defaultCareer();
    const parsed = JSON.parse(raw);
    return {
      ...defaultCareer(),
      ...parsed,
      stores: parsed && typeof parsed.stores === 'object' ? parsed.stores : {},
      ownedPerks: Array.isArray(parsed?.ownedPerks) ? parsed.ownedPerks : [],
      achievements: Array.isArray(parsed?.achievements) ? parsed.achievements : [],
      regularBonds: parsed && typeof parsed.regularBonds === 'object' ? parsed.regularBonds : {},
    };
  } catch {
    return defaultCareer();
  }
}

export function saveCareer(career) {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CAREER_KEY, JSON.stringify(career));
    }
  } catch {
    // ignore quota errors
  }
}

export function getRankInfo(xp = 0) {
  let current = CAREER_RANKS[0];
  let next = CAREER_RANKS[1] || null;
  for (let i = 0; i < CAREER_RANKS.length; i++) {
    if (xp >= CAREER_RANKS[i].minXp) {
      current = CAREER_RANKS[i];
      next = CAREER_RANKS[i + 1] || null;
    }
  }
  const progress = next
    ? Math.max(0, Math.min(1, (xp - current.minXp) / Math.max(1, next.minXp - current.minXp)))
    : 1;
  return { ...current, next, progress };
}

export function getCareerModifiers(career) {
  const owned = new Set((career && career.ownedPerks) || []);
  const mods = {
    timeMult: 1,
    tipMult: 1,
    feverMult: 1,
    penaltyMult: 1,
    bossMult: 1,
    baseBonus: 0,
  };
  for (const item of GEAR_CATALOG) {
    if (!owned.has(item.id)) continue;
    if (item.effect.timeMult) mods.timeMult *= item.effect.timeMult;
    if (item.effect.tipMult) mods.tipMult *= item.effect.tipMult;
    if (item.effect.feverMult) mods.feverMult *= item.effect.feverMult;
    if (item.effect.penaltyMult) mods.penaltyMult *= item.effect.penaltyMult;
    if (item.effect.bossMult) mods.bossMult *= item.effect.bossMult;
    if (item.effect.baseBonus) mods.baseBonus += item.effect.baseBonus;
  }
  return mods;
}

export function computeShiftGrade(summary = {}) {
  const earned = Number(summary.actualEarned || 0);
  const penalty = Number(summary.penalty || 0);
  const maxCombo = Number(summary.maxCombo || 0);
  if (earned >= 25000 || (penalty === 0 && earned >= 22000 && maxCombo >= 4)) {
    return { grade: 'S', label: '전설의 대타', stars: 3, color: '#d9462f' };
  }
  if (earned >= 21500) {
    return { grade: 'A', label: '에이스 대타', stars: 2, color: '#18a999' };
  }
  if (earned >= 18500) {
    return { grade: 'B', label: '든든한 대타', stars: 1, color: '#d99714' };
  }
  return { grade: 'C', label: '수습 완주', stars: 1, color: '#4d65b4' };
}

export function recordShiftResult(storeId, summary = {}) {
  const career = loadCareer();
  const prevRank = getRankInfo(career.xp);
  const earned = Math.max(0, Math.round(Number(summary.actualEarned || 0)));
  const penalty = Math.max(0, Math.round(Number(summary.penalty || 0)));
  const maxCombo = Math.max(0, Math.round(Number(summary.maxCombo || 0)));
  const gradeInfo = computeShiftGrade(summary);

  const xpGain = 55 + (gradeInfo.grade === 'S' ? 45 : gradeInfo.grade === 'A' ? 30 : gradeInfo.grade === 'B' ? 15 : 5) + Math.min(30, maxCombo * 3);
  career.wallet += earned;
  career.totalEarned += earned;
  career.xp += xpGain;
  career.totalShifts += 1;
  career.bestCombo = Math.max(career.bestCombo, maxCombo);
  if (penalty === 0) career.perfectShifts += 1;

  const st = career.stores[storeId] || { shifts: 0, bestWage: 0, stars: 0, bestGrade: '', unlockedEp: 1 };
  const prevEp = st.unlockedEp || 1;
  st.shifts += 1;
  st.bestWage = Math.max(st.bestWage, earned);
  st.stars = Math.max(st.stars, gradeInfo.stars);
  const gradeOrder = { S: 4, A: 3, B: 2, C: 1, '': 0 };
  if ((gradeOrder[gradeInfo.grade] || 0) >= (gradeOrder[st.bestGrade] || 0)) {
    st.bestGrade = gradeInfo.grade;
  }
  st.unlockedEp = Math.min(3, Math.max(prevEp, st.shifts >= 2 ? 3 : 2));
  career.stores[storeId] = st;

  const newAchievements = [];
  const grantAch = (id) => {
    if (!career.achievements.includes(id)) {
      career.achievements.push(id);
      const meta = ACHIEVEMENTS.find((a) => a.id === id);
      if (meta) newAchievements.push(meta);
    }
  };
  if (career.totalShifts >= 1) grantAch('first_shift');
  if (maxCombo >= 8) grantAch('combo_8');
  if (penalty === 0) grantAch('zero_miss');
  if (gradeInfo.grade === 'S') grantAch('rank_s');
  if (Object.keys(career.stores).length >= 6) grantAch('all_stores');
  if (career.totalEarned >= 100000) grantAch('rich_100k');

  saveCareer(career);
  const newRank = getRankInfo(career.xp);
  return {
    career,
    gradeInfo,
    xpGain,
    leveledUp: newRank.level > prevRank.level,
    newRank,
    storeProgress: st,
    newlyUnlockedEp: st.unlockedEp > prevEp ? st.unlockedEp : 0,
    newAchievements,
    walletAfter: career.wallet,
  };
}

export function buyPerk(perkId) {
  const career = loadCareer();
  const item = GEAR_CATALOG.find((g) => g.id === perkId);
  if (!item) return { ok: false, reason: 'not_found', career };
  if (career.ownedPerks.includes(perkId)) return { ok: false, reason: 'owned', career };
  if (career.wallet < item.price) return { ok: false, reason: 'funds', career };
  career.wallet -= item.price;
  career.ownedPerks.push(perkId);
  saveCareer(career);
  return { ok: true, item, career };
}

export function recordRegularVisit(regularId, satisfied = true) {
  if (!regularId) return null;
  const career = loadCareer();
  const prev = career.regularBonds[regularId] || { visits: 0, bond: 0, lastMood: 'happy' };
  const next = {
    visits: (Number(prev.visits) || 0) + 1,
    bond: satisfied ? Math.min(3, (Number(prev.bond) || 0) + 1) : Math.max(0, Number(prev.bond) || 0),
    lastMood: satisfied ? 'happy' : 'angry',
  };
  career.regularBonds[regularId] = next;
  saveCareer(career);
  return next;
}

export function getRegularBond(regularId) {
  const career = loadCareer();
  const rec = career.regularBonds[regularId];
  return rec ? { ...rec } : { visits: 0, bond: 0, lastMood: 'happy' };
}

export function getAllRegularBonds() {
  const career = loadCareer();
  return { ...(career.regularBonds || {}) };
}
