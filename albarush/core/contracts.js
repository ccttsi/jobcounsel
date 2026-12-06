/**
 * ALBARUSH (알바러시) — Chunk 0: Contracts & EventBus
 * Strict Hotfix Isolation: all chunks communicate ONLY via these contracts and EventBus.
 * Original IP — 2026 ALBARUSH.
 */

export const STATES = Object.freeze({
  CUSTOMIZE: 'CUSTOMIZE',
  STREET: 'STREET',
  TUTORIAL: 'TUTORIAL',
  OPENING: 'OPENING',
  PLAYING: 'PLAYING',
  BOSS_FIGHT: 'BOSS_FIGHT',
  RECEIPT: 'RECEIPT',
});

export const RIASEC_KEYS = Object.freeze(['R', 'I', 'A', 'S', 'E', 'C']);

export const RIASEC_LABELS = Object.freeze({
  R: { code: 'R', ko: '현장형', short: '손기술·장비', desc: '직접 만지고 고치고 조립할 때 에너지가 오르는 타입' },
  I: { code: 'I', ko: '탐구형', short: '원인·분석', desc: '구조를 파헤치고 단서를 맞춰 답을 찾을 때 몰입하는 타입' },
  A: { code: 'A', ko: '예술형', short: '감각·연출', desc: '색감·분위기·재치 있는 표현으로 판을 바꿀 때 빛나는 타입' },
  S: { code: 'S', ko: '사회형', short: '공감·케어', desc: '사람의 표정과 마음을 읽고 편안하게 도울 때 보람을 느끼는 타입' },
  E: { code: 'E', ko: '진취형', short: '설득·주도', desc: '분위기를 끌고 거래와 협상으로 성과를 낼 때 신나는 타입' },
  C: { code: 'C', ko: '관습형', short: '정리·정확', desc: '기준과 숫자를 빈틈없이 맞추고 질서를 세울 때 안심하는 타입' },
});

/** 2026년 대한민국 법정 최저시급 (고용노동부 고시 기준, 원) */
export const MIN_WAGE_2026 = 10320;

/** 105초 시프트(게임 75초 본편 + 30초 정산 대결) = 가상 근무 1.75시간 환산 (1분 = 가상 근무 1시간) */
export const SHIFT_SECONDS = 105;
export const WORK_PHASE_SECONDS = 75;
export const BOSS_PHASE_SECONDS = 30;
export const VIRTUAL_HOURS_PER_MINUTE = 1;

export const MECHANIC_TYPES = Object.freeze([
  'story_chain',
  'spatial_move',
  'reaction_catch',
  'physics_balance',
  'rhythm_combo',
  'anomaly_spot',
  'order_memory',
  'swipe_sort',
  'emotion_cue',
  'pos_math',
  'multi_gauge',
  'boss_rebuttal',
]);

export const MODIFIER_TYPES = Object.freeze(['blackout', 'fever2x', 'shake']);

export const EVENTS = Object.freeze({
  STATE_CHANGE: 'state:change',
  PROFILE_UPDATE: 'profile:update',
  STORE_SELECT: 'store:select',
  TUTORIAL_DONE: 'tutorial:done',
  SHIFT_START: 'shift:start',
  SHIFT_TICK: 'shift:tick',
  EVENT_SPAWN: 'event:spawn',
  EVENT_ACTIVATE: 'event:activate',
  ACTION_RESOLVED: 'action:resolved',
  MINIGAME_DONE: 'minigame:done',
  MODIFIER_CHANGE: 'modifier:change',
  BOSS_START: 'boss:start',
  BOSS_TURN: 'boss:turn',
  BOSS_DONE: 'boss:done',
  EASTER_EGG: 'easter:egg',
  SHIFT_COMPLETE: 'shift:complete',
  DRAFT_OFFER: 'shift:draft_offer',
  DRAFT_PICKED: 'shift:draft_picked',
  TOAST: 'ui:toast',
  AUDIO_EVENT: 'audio:event',
  SNAPSHOT_SAVED: 'save:snapshot',
});

export function emptyRiasec() {
  return { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
}

export function createPlayerProfile(overrides = {}) {
  const gender = overrides.gender === 'female' ? 'female' : 'male';
  const defaultName = gender === 'female' ? '제인' : '존';
  const rawName = typeof overrides.nickname === 'string' ? overrides.nickname.trim() : '';
  const clampInt = (v, min, max, def) => (Number.isInteger(v) ? Math.max(min, Math.min(max, v)) : def);
  return {
    nickname: (rawName || defaultName).slice(0, 12),
    gender,
    skinTone: clampInt(overrides.skinTone, 0, 3, 1),
    hairStyle: clampInt(overrides.hairStyle, 0, 5, 0),
    hair: clampInt(overrides.hair, 0, 7, 0),
    accessory: clampInt(overrides.accessory, 0, 5, 0),
    outfit: clampInt(overrides.outfit, 0, 7, 0),
    bottom: clampInt(overrides.bottom, 0, 3, 0),
    commuteItem: clampInt(overrides.commuteItem, 0, 3, 0),
    accountId: typeof overrides.accountId === 'string' ? overrides.accountId.slice(0, 32) : '',
  };
}

export function createGameEvent(raw = {}) {
  return {
    id: String(raw.id || ''),
    storeId: String(raw.storeId || ''),
    type: String(raw.type || 'quick'), // 'chain' | 'minigame' | 'quick'
    mechanic: String(raw.mechanic || 'story_chain'),
    zone: String(raw.zone || 'counter'),
    title: String(raw.title || ''),
    prompt: String(raw.prompt || ''),
    urgency: Number(raw.urgency || 1),
    timeLimitSec: Number(raw.timeLimitSec || 12),
    modifier: raw.modifier || null,
    steps: Array.isArray(raw.steps) ? raw.steps : null,
    choices: Array.isArray(raw.choices) ? raw.choices : [],
    minigameConfig: raw.minigameConfig || null,
    baseReward: Number(raw.baseReward || 1200),
    penalty: Number(raw.penalty || 600),
    easterTag: raw.easterTag || null,
  };
}

export function createActionLog(entry = {}) {
  return {
    ts: Number(entry.ts || Date.now()),
    eventId: String(entry.eventId || ''),
    mechanic: String(entry.mechanic || 'story_chain'),
    zone: String(entry.zone || 'counter'),
    stepIndex: Number(entry.stepIndex || 0),
    choiceId: String(entry.choiceId || ''),
    riasec: normalizeRiasecVector(entry.riasec),
    ksa: Array.isArray(entry.ksa) ? entry.ksa.slice(0, 6) : [],
    evidence: String(entry.evidence || ''),
    reactionMs: Math.max(0, Math.round(Number(entry.reactionMs || 0))),
    promptChars: Math.max(1, Math.round(Number(entry.promptChars || 20))),
    success: Boolean(entry.success),
    wageDelta: Math.round(Number(entry.wageDelta || 0)),
    comboAtAction: Math.max(0, Math.round(Number(entry.comboAtAction || 0))),
    timedOut: Boolean(entry.timedOut),
    easterTag: entry.easterTag || null,
  };
}

export function createMiniGameResult(res = {}) {
  return {
    eventId: String(res.eventId || ''),
    mechanic: String(res.mechanic || 'reaction_catch'),
    success: Boolean(res.success),
    accuracy: clamp01(res.accuracy),
    reactionMs: Math.max(0, Math.round(Number(res.reactionMs || 0))),
    scoreDelta: Math.round(Number(res.scoreDelta || 0)),
    riasec: normalizeRiasecVector(res.riasec),
    ksa: Array.isArray(res.ksa) ? res.ksa.slice(0, 6) : [],
    evidence: String(res.evidence || ''),
    easterTag: res.easterTag || null,
  };
}

export function createBossOutcome(res = {}) {
  return {
    branch: ['high', 'mid', 'low'].includes(res.branch) ? res.branch : 'mid',
    turnsWon: Math.max(0, Math.min(3, Math.round(Number(res.turnsWon || 0)))),
    turnsTotal: 3,
    bonusWage: Math.round(Number(res.bonusWage || 0)),
    rebuttalAxes: Array.isArray(res.rebuttalAxes) ? res.rebuttalAxes.slice(0, 3) : [],
    bossLine: String(res.bossLine || ''),
  };
}

export function createSaveSnapshot(state = {}) {
  return {
    version: 1,
    savedAt: Number(state.savedAt || Date.now()),
    fsmState: String(state.fsmState || STATES.STREET),
    profile: createPlayerProfile(state.profile),
    storeId: String(state.storeId || ''),
    elapsedSec: Number(state.elapsedSec || 0),
    remainingSec: Number(state.remainingSec || SHIFT_SECONDS),
    wageBase: Math.round(Number(state.wageBase || 0)),
    wageBonus: Math.round(Number(state.wageBonus || 0)),
    wageTips: Math.round(Number(state.wageTips || 0)),
    wagePenalty: Math.round(Number(state.wagePenalty || 0)),
    combo: Math.max(0, Math.round(Number(state.combo || 0))),
    maxCombo: Math.max(0, Math.round(Number(state.maxCombo || 0))),
    activeQueue: Array.isArray(state.activeQueue) ? state.activeQueue.slice() : [],
    completedEventIds: Array.isArray(state.completedEventIds) ? state.completedEventIds.slice() : [],
    crisisQueueOrder: Array.isArray(state.crisisQueueOrder) ? state.crisisQueueOrder.slice() : [],
    zonePath: Array.isArray(state.zonePath) ? state.zonePath.slice() : [],
    actionLogs: Array.isArray(state.actionLogs) ? state.actionLogs.slice() : [],
    miniGameResults: Array.isArray(state.miniGameResults) ? state.miniGameResults.slice() : [],
    tutorialResult: state.tutorialResult || null,
    bossOutcome: state.bossOutcome || null,
    easterUnlocked: Boolean(state.easterUnlocked),
  };
}

export function createAdminTelemetry(data = {}) {
  return {
    riasecScores: normalizeRiasecVector(data.riasecScores),
    riasecRanks: Array.isArray(data.riasecRanks) ? data.riasecRanks.slice(0, 6) : RIASEC_KEYS.slice(),
    fullKsa: Array.isArray(data.fullKsa) ? data.fullKsa.slice() : [],
    selected_pace: String(data.selected_pace || 'normal'),
    pace_history: Array.isArray(data.pace_history) ? data.pace_history.slice() : [],
    age_band_est: String(data.age_band_est || 'unknown'),
    age_band_confidence: String(data.age_band_confidence || 'low'),
    age_band_signals: data.age_band_signals && typeof data.age_band_signals === 'object' ? { ...data.age_band_signals } : {},
    age_band_summary: String(data.age_band_summary || ''),
    crisis_queue_order: Array.isArray(data.crisis_queue_order) ? data.crisis_queue_order.slice() : [],
    path_efficiency_score: Number(data.path_efficiency_score || 0),
    decision_gap_ms: Array.isArray(data.decision_gap_ms) ? data.decision_gap_ms.slice() : [],
    reaction_ms: Array.isArray(data.reaction_ms) ? data.reaction_ms.slice() : [],
    local_play_seq: Number(data.local_play_seq || 1),
    device_fp_hash: String(data.device_fp_hash || ''),
    contradiction_score: Number(data.contradiction_score || 0),
    read_time_per_char_ms: Number(data.read_time_per_char_ms || 0),
    rapid_click_count: Number(data.rapid_click_count || 0),
    score_jump_anomaly: Boolean(data.score_jump_anomaly),
    incognito_repeat_suspected: Boolean(data.incognito_repeat_suspected),
    authenticity_grade: ['CLEAN', 'REPEAT', 'GAMING_SUSPECT'].includes(data.authenticity_grade)
      ? data.authenticity_grade
      : 'CLEAN',
  };
}

export function normalizeRiasecVector(vec) {
  const out = emptyRiasec();
  if (!vec || typeof vec !== 'object') return out;
  for (const k of RIASEC_KEYS) {
    const n = Number(vec[k]);
    out[k] = Number.isFinite(n) ? n : 0;
  }
  return out;
}

export function clamp01(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export function createEventBus() {
  const map = new Map();
  return {
    on(event, fn) {
      if (typeof fn !== 'function') return () => {};
      if (!map.has(event)) map.set(event, new Set());
      map.get(event).add(fn);
      return () => this.off(event, fn);
    },
    off(event, fn) {
      const set = map.get(event);
      if (set) set.delete(fn);
    },
    emit(event, payload) {
      const set = map.get(event);
      if (!set) return;
      for (const fn of [...set]) {
        try {
          fn(payload);
        } catch (err) {
          if (typeof console !== 'undefined' && console.error) {
            console.error('[ALBARUSH EventBus]', event, err);
          }
        }
      }
    },
    clear() {
      map.clear();
    },
  };
}

const exported = {
  STATES,
  RIASEC_KEYS,
  RIASEC_LABELS,
  MIN_WAGE_2026,
  SHIFT_SECONDS,
  WORK_PHASE_SECONDS,
  BOSS_PHASE_SECONDS,
  VIRTUAL_HOURS_PER_MINUTE,
  MECHANIC_TYPES,
  MODIFIER_TYPES,
  EVENTS,
  emptyRiasec,
  createPlayerProfile,
  createGameEvent,
  createActionLog,
  createMiniGameResult,
  createBossOutcome,
  createSaveSnapshot,
  createAdminTelemetry,
  normalizeRiasecVector,
  clamp01,
  createEventBus,
};

if (typeof window !== 'undefined') {
  window.ALBARUSH_CONTRACTS = exported;
}
export default exported;
