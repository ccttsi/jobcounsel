/**
 * ALBARUSH (알바러시) — Chunk 1: 60fps FSM Game Engine & 12 Arcade Mechanics
 * Communicates strictly via contracts.js & EventBus.
 * Supports both browser rAF loop and deterministic headless step(dt) for 1,000-run QA sim.
 */

import {
  STATES,
  EVENTS,
  MIN_WAGE_2026,
  SHIFT_SECONDS,
  WORK_PHASE_SECONDS,
  BOSS_PHASE_SECONDS,
  createPlayerProfile,
  createActionLog,
  createMiniGameResult,
  createBossOutcome,
  createSaveSnapshot,
} from './contracts.js';
import { buildProceduralDeck, markTemplatePlayed } from './minigame-factory.js';
import {
  pickShiftForecast,
  getStoreRegulars,
  pickDraftCards,
  getRegularGreeting,
} from './shift-systems.js';

const SNAPSHOT_STORAGE_KEY = 'albarush-save-snapshot-v1';

function createRng(seed) {
  let s = (Number(seed) || 1337) >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createGameEngine(bus, options = {}) {
  const rng = options.seed != null ? createRng(options.seed) : () => Math.random();
  const nowFn = typeof options.nowFn === 'function' ? options.nowFn : () => Date.now();
  const useStorage = options.useStorage !== false && typeof window !== 'undefined' && !!window.localStorage;

  let rafId = null;
  let lastFrameTs = 0;
  let paused = false;

  const state = {
    fsmState: STATES.CUSTOMIZE,
    profile: createPlayerProfile(options.profile || {}),
    store: null,
    tutorialData: null,
    tutorialNodeId: null,
    tutorialNodeStartTs: 0,
    tutorialAnswers: [],

    elapsedSec: 0,
    remainingSec: SHIFT_SECONDS,
    shiftStartTs: 0,

    wageBase: Math.round(MIN_WAGE_2026 * (SHIFT_SECONDS / 60)), // 105s = 1.75 virtual hours = 18,060원 base
    pace: 'normal', // 'relaxed' | 'normal' | 'rush'
    paceHistory: [{ pace: 'normal', atSec: 0, phase: STATES.CUSTOMIZE }],
    wageBonus: 0,
    wageTips: 0,
    wagePenalty: 0,
    combo: 0,
    maxCombo: 0,

    // In-basket concurrent crisis queue (up to 3 simultaneous)
    activeQueue: [],
    activeEventId: null,
    activeStepIndex: 0,
    activeEventShownTs: 0,
    completedEventIds: [],
    eventDeck: [],
    nextSpawnInSec: 1.0,

    // Active mini-game runtime state
    miniState: null,

    // Modifiers
    activeModifier: null, // 'blackout' | 'fever2x' | 'shake' | null
    modifierTimerSec: 0,

    // Commercial Gameplay: Fever Gauge (0..100) & Store-Unique Active Rush Skill
    feverGauge: 0,
    skillCooldownSec: 0,
    skillMaxCooldownSec: 20,
    hurryCued: false,

    // Axis 2: Daily Forecast, Regulars & Mid-Shift 3-Pick-1 Roguelite Draft
    forecast: null,
    draftTriggered: false,
    draftPending: false,
    draftCards: [],
    activeDraftCard: null,
    regularsSpawnedCount: 0,
    totalEventsSpawned: 0,
    regularVisitsThisShift: [],

    // Telemetry
    crisisQueueOrder: [],
    zonePath: ['counter'],
    actionLogs: [],
    miniGameResults: [],
    easterTags: {},
    easterUnlocked: false,

    // Boss Fight state
    bossBranch: 'mid',
    bossTurnIndex: 0,
    bossTurnsWon: 0,
    bossBonusWage: 0,
    bossRebuttalAxes: [],
    bossTimerSec: BOSS_PHASE_SECONDS,
    bossOutcome: null,
  };

  let perkMods = { timeMult: 1, tipMult: 1, feverMult: 1, penaltyMult: 1, bossMult: 1, baseBonus: 0 };
  let regularBondsMap = {};

  function setRegularBonds(map = {}) {
    regularBondsMap = map && typeof map === 'object' ? { ...map } : {};
  }

  function rollForecast(force = false) {
    if (!force && state.forecast) return state.forecast;
    state.forecast = pickShiftForecast(rng);
    return state.forecast;
  }

  function getEffectiveMods() {
    const fc = (state.forecast && state.forecast.mods) || {};
    const dc = (state.activeDraftCard && state.activeDraftCard.mods) || {};
    return {
      timeMult: (perkMods.timeMult || 1) * (fc.timeMult || 1) * (dc.timeMult || 1),
      bonusMult: (fc.bonusMult || 1) * (dc.bonusMult || 1),
      tipMult: (perkMods.tipMult || 1) * (fc.tipMult || 1) * (dc.tipMult || 1),
      feverMult: (perkMods.feverMult || 1) * (fc.feverMult || 1) * (dc.feverMult || 1),
      penaltyMult: (perkMods.penaltyMult || 1) * (fc.penaltyMult || 1) * (dc.penaltyMult || 1),
      bossMult: (perkMods.bossMult || 1) * (fc.bossMult || 1) * (dc.bossMult || 1),
      comboFlatTip: (fc.comboFlatTip || 0) + (dc.comboFlatTip || 0),
      highComboBonusMult: fc.highComboBonusMult || 1,
      regularTipMult: (fc.regularTipMult || 1) * (dc.regularTipMult || 1),
      regularCount: fc.regularCount || 2,
      skillCdMult: dc.skillCdMult || 1,
      spawnRateMult: fc.spawnRateMult || 1,
      baseBonus: perkMods.baseBonus || 0,
    };
  }

  function resolveRegularOutcome(entry, satisfied) {
    if (!entry || !entry.regular || entry.regularResolved) return 0;
    entry.regularResolved = true;
    const reg = entry.regular;
    state.regularVisitsThisShift.push({ regularId: reg.id, name: reg.name, satisfied: Boolean(satisfied) });
    if (satisfied) {
      const mods = getEffectiveMods();
      const tip = Math.round(400 * (1 + (reg.bond || 0)) * mods.regularTipMult);
      state.wageTips += tip;
      bus.emit(EVENTS.TOAST, {
        kind: 'fever',
        text: `♥ 단골 ${reg.name}님 만족! 단골 팁 +${tip.toLocaleString()}원!`,
      });
      return tip;
    }
    return 0;
  }
  function setPerkModifiers(mods = {}) {
    perkMods = {
      timeMult: Number(mods.timeMult) || 1,
      tipMult: Number(mods.tipMult) || 1,
      feverMult: Number(mods.feverMult) || 1,
      penaltyMult: Number(mods.penaltyMult) || 1,
      bossMult: Number(mods.bossMult) || 1,
      baseBonus: Number(mods.baseBonus) || 0,
    };
  }

  function setState(next) {
    if (state.fsmState === next) return;
    const prev = state.fsmState;
    state.fsmState = next;
    bus.emit(EVENTS.STATE_CHANGE, { prev, next, snapshot: getPublicState() });
  }

  function updateProfile(patch) {
    state.profile = createPlayerProfile({ ...state.profile, ...patch });
    bus.emit(EVENTS.PROFILE_UPDATE, state.profile);
    return state.profile;
  }

  const PACE_SPEED_MAP = { very_slow: 0.58, slow: 0.78, normal: 1.0, fast: 1.28, very_fast: 1.60 };
  const PACE_LIMIT_DIV = { very_slow: 0.68, slow: 0.84, normal: 1.0, fast: 1.18, very_fast: 1.38 };
  const PACE_REVEAL_SEC = { very_slow: 4.8, slow: 4.0, normal: 3.2, fast: 2.5, very_fast: 1.9 };

  function normalizePace(p) {
    if (p === 'relaxed') return 'slow';
    if (p === 'rush') return 'fast';
    return PACE_SPEED_MAP[p] ? p : 'normal';
  }

  function setPace(nextPace) {
    const norm = normalizePace(nextPace);
    if (state.pace !== norm) {
      state.pace = norm;
      state.paceHistory.push({ pace: norm, atSec: Math.round(state.elapsedSec), phase: state.fsmState });
    }
    return state.pace;
  }

  function paceSpeed() {
    return PACE_SPEED_MAP[state.pace] || 1.0;
  }

  function selectStore(storeData) {
    state.store = storeData;
    state.forecast = pickShiftForecast(rng);
    bus.emit(EVENTS.STORE_SELECT, { store: storeData, forecast: state.forecast });
  }

  function startTutorial(tutorialData) {
    state.tutorialData = tutorialData;
    state.tutorialAnswers = [];
    const first = tutorialData && Array.isArray(tutorialData.nodes) && tutorialData.nodes[0];
    state.tutorialNodeId = first ? first.id : null;
    state.tutorialNodeStartTs = nowFn();
    setState(STATES.TUTORIAL);
  }

  function markTutorialChoicesShown() {
    state.tutorialNodeStartTs = nowFn();
  }

  function answerTutorial(optionId) {
    if (state.fsmState !== STATES.TUTORIAL || !state.tutorialData) return null;
    const node = state.tutorialData.nodes.find((n) => n.id === state.tutorialNodeId);
    if (!node) return null;
    const opt = node.options.find((o) => o.id === optionId) || node.options[node.options.length - 1];
    const reactionMs = Math.max(20, nowFn() - state.tutorialNodeStartTs);
    state.tutorialAnswers.push({
      nodeId: node.id,
      optionId: opt.id,
      riasec: opt.riasec || {},
      ageHint: opt.ageHint || null,
      riskChoice: opt.riskChoice || null,
      trapCode: opt.trapCode || null,
      unknown: Boolean(opt.unknown),
      reactionMs,
    });
    if (opt.next) {
      state.tutorialNodeId = opt.next;
      state.tutorialNodeStartTs = nowFn();
      bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'tap' });
      return { done: false, nextNodeId: opt.next };
    }
    bus.emit(EVENTS.TUTORIAL_DONE, { answers: state.tutorialAnswers.slice() });
    setState(STATES.OPENING);
    return { done: true };
  }

  function skipTutorial() {
    bus.emit(EVENTS.TUTORIAL_DONE, { answers: state.tutorialAnswers.slice(), skipped: true });
    setState(STATES.OPENING);
  }

  const RUSH_SKILLS = {
    'store-1': { name: '터보 렌치', desc: '대기 타이머 +6초 · 보너스 +600원' },
    'store-2': { name: '크로노 슬로우', desc: '대기 타이머 +7초 · 피버 +25%' },
    'store-3': { name: '네온 플래시', desc: '방해 해제 · 피버 +35% · +500원' },
    'store-4': { name: '힐링 간식', desc: '대기 타이머 +5초 · 차감 50% 복구' },
    'store-5': { name: '골든 해머', desc: '콤보 +2 · 골든 팁 +1,200원' },
    'store-6': { name: '익스프레스 패스', desc: '현재 업무 즉시 완료 · +900원' },
  };

  function getStoreSkillDef() {
    const sid = state.store && state.store.id;
    return RUSH_SKILLS[sid] || RUSH_SKILLS['store-1'];
  }

  function addFever(delta) {
    if (state.activeModifier === 'fever2x') return;
    state.feverGauge = Math.max(0, Math.min(100, state.feverGauge + delta));
    if (state.feverGauge >= 100) {
      state.feverGauge = 100;
      setModifier('fever2x', 10);
      bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'combo' });
      bus.emit(EVENTS.TOAST, { kind: 'fever', text: '🔥 FEVER RUSH 발동! 10초간 보너스 2배!' });
    }
  }

  function useRushSkill() {
    if (state.fsmState !== STATES.PLAYING) return { ok: false, reason: 'not_playing' };
    if (state.skillCooldownSec > 0) return { ok: false, reason: 'cooldown' };
    const sid = (state.store && state.store.id) || 'store-1';
    const def = getStoreSkillDef();
    const mods = getEffectiveMods();
    state.skillCooldownSec = Math.max(6, Math.round(state.skillMaxCooldownSec * mods.skillCdMult));
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'clear' });
    bus.emit('mini:feedback', { kind: 'hit' });

    if (sid === 'store-1') {
      for (const q of state.activeQueue) {
        q.remainingSec = Math.min(q.maxSec + 6, q.remainingSec + 6);
        q.maxSec = Math.max(q.maxSec, q.remainingSec);
      }
      state.wageBonus += 600;
      bus.emit(EVENTS.TOAST, { kind: 'fever', text: `⚡ ${def.name}! 대기 시간 +6초 & +600원!` });
    } else if (sid === 'store-2') {
      for (const q of state.activeQueue) {
        q.remainingSec = Math.min(q.maxSec + 7, q.remainingSec + 7);
        q.maxSec = Math.max(q.maxSec, q.remainingSec);
      }
      addFever(25);
      bus.emit(EVENTS.TOAST, { kind: 'fever', text: `⏱ ${def.name}! 타이머 +7초 & 피버 +25%!` });
    } else if (sid === 'store-3') {
      if (state.activeModifier === 'blackout' || state.activeModifier === 'shake') {
        clearModifier();
      }
      state.wageBonus += 500;
      addFever(35);
      bus.emit(EVENTS.TOAST, { kind: 'fever', text: `✨ ${def.name}! 방해 해제 & 피버 +35%!` });
    } else if (sid === 'store-4') {
      for (const q of state.activeQueue) {
        q.remainingSec = Math.min(q.maxSec + 5, q.remainingSec + 5);
        q.maxSec = Math.max(q.maxSec, q.remainingSec);
      }
      if (state.wagePenalty > 0) {
        const refund = Math.round(state.wagePenalty * 0.5);
        state.wagePenalty = Math.max(0, state.wagePenalty - refund);
        bus.emit(EVENTS.TOAST, { kind: 'fever', text: `🐾 ${def.name}! 차감 ${refund.toLocaleString()}원 복구 & +5초!` });
      } else {
        state.wageTips += 700;
        bus.emit(EVENTS.TOAST, { kind: 'fever', text: `🐾 ${def.name}! 힐링 팁 +700원 & +5초!` });
      }
    } else if (sid === 'store-5') {
      state.combo += 2;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      state.wageTips += 1200;
      addFever(20);
      bus.emit(EVENTS.TOAST, { kind: 'fever', text: `🔨 ${def.name}! 콤보 +2 & 골든 팁 +1,200원!` });
    } else {
      const entry = getActiveEntry();
      state.wageBonus += 900;
      if (entry && entry.event.type === 'minigame') {
        completeMiniGame(true, 1.0);
        bus.emit(EVENTS.TOAST, { kind: 'fever', text: `⚡ ${def.name}! 현재 업무 즉시 패스 (+900원)!` });
      } else if (entry) {
        finishQueueEntry(entry.id);
        addFever(22);
        bus.emit(EVENTS.TOAST, { kind: 'fever', text: `⚡ ${def.name}! 대기 업무 즉시 처리 (+900원)!` });
      } else {
        addFever(25);
        bus.emit(EVENTS.TOAST, { kind: 'fever', text: `⚡ ${def.name}! 보너스 +900원!` });
      }
    }
    bus.emit(EVENTS.SHIFT_TICK, getPublicState());
    return { ok: true, skill: def };
  }

  const SIGNATURE_BY_STORE = {
    'store-1': ['multi_gauge', 'reaction_catch', 'physics_balance'],
    'store-2': ['anomaly_spot', 'rhythm_combo', 'order_memory'],
    'store-3': ['rhythm_combo', 'swipe_sort', 'anomaly_spot'],
    'store-4': ['physics_balance', 'reaction_catch', 'emotion_cue'],
    'store-5': ['rhythm_combo', 'multi_gauge', 'swipe_sort'],
    'store-6': ['swipe_sort', 'anomaly_spot', 'multi_gauge'],
  };

  function buildEventDeck(store) {
    if (!store) return [];
    const events = Array.isArray(store.events) ? store.events.slice() : [];
    return buildProceduralDeck(store, rng, events);
  }

  function startShift() {
    if (!state.store) throw new Error('No store selected');
    state.elapsedSec = 0;
    state.remainingSec = SHIFT_SECONDS;
    state.shiftStartTs = nowFn();
    state.wageBase = Math.round(MIN_WAGE_2026 * (SHIFT_SECONDS / 60)) + (perkMods.baseBonus || 0);
    state.wageBonus = 0;
    state.wageTips = 0;
    state.wagePenalty = 0;
    state.combo = 0;
    state.maxCombo = 0;
    state.activeQueue = [];
    state.activeEventId = null;
    state.activeStepIndex = 0;
    state.completedEventIds = [];
    state.eventDeck = buildEventDeck(state.store);
    state.nextSpawnInSec = 0.2;
    state.miniState = null;
    state.activeModifier = null;
    state.modifierTimerSec = 0;
    state.feverGauge = 0;
    state.skillCooldownSec = 0;
    state.hurryCued = false;
    if (!state.forecast) state.forecast = pickShiftForecast(rng);
    state.draftTriggered = false;
    state.draftPending = false;
    state.draftCards = [];
    state.activeDraftCard = null;
    state.regularsSpawnedCount = 0;
    state.totalEventsSpawned = 0;
    state.regularVisitsThisShift = [];
    bossPokeTriggered = false;
    state.crisisQueueOrder = [];
    state.zonePath = ['counter'];
    state.actionLogs = [];
    state.miniGameResults = [];
    state.easterTags = {};
    state.easterUnlocked = false;
    state.bossTurnIndex = 0;
    state.bossTurnsWon = 0;
    state.bossBonusWage = 0;
    state.bossRebuttalAxes = [];
    state.bossTimerSec = BOSS_PHASE_SECONDS;
    state.bossOutcome = null;
    paused = false;

    setState(STATES.PLAYING);
    spawnNextEvent();
    if (state.activeQueue.length > 0) {
      activateEvent(state.activeQueue[0].id);
    }
    bus.emit(EVENTS.SHIFT_START, { storeId: state.store.id, shiftSeconds: SHIFT_SECONDS });
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'bgm', name: (state.store && state.store.id) || 'work' });
    startLoop();
  }

  function setModifier(mod, durationSec = 7) {
    if (!mod) return;
    state.activeModifier = mod;
    state.modifierTimerSec = durationSec;
    bus.emit(EVENTS.MODIFIER_CHANGE, { modifier: mod, durationSec });
    if (mod === 'fever2x') {
      bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'feverStart' });
      bus.emit(EVENTS.AUDIO_EVENT, { type: 'bgm', name: 'fever' });
    }
  }

  function clearModifier() {
    if (!state.activeModifier) return;
    const prev = state.activeModifier;
    state.activeModifier = null;
    state.modifierTimerSec = 0;
    state.feverGauge = 0;
    state.skillCooldownSec = 0;
    state.hurryCued = false;
    if (!state.forecast) state.forecast = pickShiftForecast(rng);
    state.draftTriggered = false;
    state.draftPending = false;
    state.draftCards = [];
    state.activeDraftCard = null;
    state.regularsSpawnedCount = 0;
    state.totalEventsSpawned = 0;
    state.regularVisitsThisShift = [];
    bossPokeTriggered = false;
    bus.emit(EVENTS.MODIFIER_CHANGE, { modifier: null, prev });
    if (prev === 'fever2x' && state.fsmState === STATES.PLAYING) {
      // Principle #16: Brief 2.4s breathing room after Fever peak
      state.nextSpawnInSec = Math.max(state.nextSpawnInSec, 2.4);
      bus.emit(EVENTS.AUDIO_EVENT, { type: 'bgm', name: (state.store && state.store.id) || 'work' });
    }
  }

  function spawnNextEvent() {
    if (!state.store) return;
    if (state.activeQueue.length >= 3) return;
    let nextEv = state.eventDeck.shift();
    if (!nextEv) {
      // Recycle deck if player cleared all 15 events before 72s
      state.eventDeck = buildEventDeck(state.store);
      nextEv = state.eventDeck.shift();
    }
    if (!nextEv) return;

    const baseLimit = Number(nextEv.timeLimitSec || 12);
    const scaledLimit = nextEv.type === 'chain'
      ? Math.max(32, Math.round(baseLimit * 2.2))
      : Math.max(22, Math.round(baseLimit * 1.9));
    const mods = getEffectiveMods();
    const finalLimit = Math.round((scaledLimit / (PACE_LIMIT_DIV[state.pace] || 1.0)) * mods.timeMult);
    state.totalEventsSpawned += 1;

    // Tag up to mods.regularCount events per shift with a named Store Regular (1st, 4th, 7th event)
    let regular = null;
    const storeRegs = getStoreRegulars(state.store.id);
    const shouldSpawnReg =
      storeRegs.length > 0 &&
      state.regularsSpawnedCount < mods.regularCount &&
      (state.totalEventsSpawned === 1 || state.totalEventsSpawned === 4 || state.totalEventsSpawned === 7);
    if (shouldSpawnReg) {
      const regDef = storeRegs[state.regularsSpawnedCount % storeRegs.length];
      const bondInfo = regularBondsMap[regDef.id] || { visits: 0, bond: 0 };
      regular = {
        id: regDef.id,
        name: regDef.name,
        role: regDef.role,
        variant: regDef.variant,
        bond: Number(bondInfo.bond) || 0,
        visits: Number(bondInfo.visits) || 0,
        greeting: getRegularGreeting(regDef, Number(bondInfo.bond) || 0),
      };
      state.regularsSpawnedCount += 1;
    }

    const entry = {
      id: `${nextEv.id}_${state.completedEventIds.length + state.activeQueue.length}`,
      baseId: nextEv.id,
      event: nextEv,
      regular,
      remainingSec: finalLimit,
      maxSec: finalLimit,
      spawnedAt: nowFn(),
    };
    state.activeQueue.push(entry);
    markTemplatePlayed(state.store.id, nextEv.id);
    bus.emit(EVENTS.EVENT_SPAWN, { entry });
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'alert' });

    if (!state.activeEventId) {
      activateEvent(entry.id);
    }
  }

  function initMiniGameState(ev) {
    const cfg = ev.minigameConfig || {};
    const m = ev.mechanic;
    const sp = paceSpeed();
    switch (m) {
      case 'reaction_catch':
        return {
          mechanic: m,
          cursor: 0.12,
          dir: 1,
          speed: Math.min(0.65, (cfg.speed || 0.9) * 0.48) * sp,
          targetX: 0.25 + rng() * 0.5,
          targetY: 0.14,
          vx: (rng() > 0.5 ? 1 : -1) * 0.26 * sp,
          vy: 0.34 * sp,
          shape: ['circle', 'diamond', 'box'][Math.floor(rng() * 3)],
          hits: 0,
          targetHits: 2,
          misses: 0,
          zoneMin: 0.28,
          zoneMax: 0.72,
          burst: 0,
        };
      case 'physics_balance':
        return {
          mechanic: m,
          pos: 0.5,
          posY: 0.5,
          vel: 0,
          drift: 0.38 * sp,
          holdSec: 0,
          targetHoldSec: 1.8,
          safeMin: 0.24,
          safeMax: 0.76,
          safeRadius: 0.26,
        };
      case 'rhythm_combo':
        return { mechanic: m, cursor: 0, speed: 0.48 * sp, hits: 0, targetHits: 2, misses: 0, hitMin: 0.30, hitMax: 0.70, ripple: 0 };
      case 'anomaly_spot': {
        const size = cfg.gridSize || 9;
        const anomalyIndex = Math.floor(rng() * size);
        return { mechanic: m, gridSize: size, anomalyIndex, normalIcon: cfg.normalIcon || '⚙', anomalyIcon: cfg.anomalyIcon || '✖', wrongClicks: 0 };
      }
      case 'order_memory': {
        const syms = ['▲', '●', '■', '◆'];
        const seq = (cfg.sequence || syms).slice();
        let symbolLabels = cfg.symbolLabels ? { ...cfg.symbolLabels } : null;
        if (!symbolLabels && typeof ev.prompt === 'string' && ev.prompt.includes('→')) {
          const parts = ev.prompt.split('→').map((s) => s.replace(/순서.*|눌러.*|기억.*/g, '').trim()).filter(Boolean);
          if (parts.length >= 4) {
            symbolLabels = {};
            seq.slice(0, 4).forEach((s, idx) => { symbolLabels[s] = parts[idx]; });
          }
        }
        return {
          mechanic: m,
          sequence: seq,
          symbolLabels: symbolLabels || { '▲': '1단계', '●': '2단계', '■': '3단계', '◆': '4단계' },
          buttonOrder: (cfg.buttonOrder || syms).slice(),
          revealSec: PACE_REVEAL_SEC[state.pace] || 3.2,
          input: [],
          wrongClicks: 0,
        };
      }
      case 'swipe_sort':
        return { mechanic: m, items: (cfg.items || []).slice(), index: 0, correct: 0, wrong: 0, leftLabel: cfg.leftLabel || '왼쪽', rightLabel: cfg.rightLabel || '오른쪽' };
      case 'emotion_cue':
        return { mechanic: m, cue: cfg.cue || '', options: (cfg.options || []).slice() };
      case 'pos_math':
        return { mechanic: m, question: cfg.question || '', options: (cfg.options || []).slice(), answerIndex: cfg.answerIndex || 0 };
      case 'multi_gauge':
        return { mechanic: m, labels: cfg.gauges || ['A', 'B'], vals: [0.42, 0.45], holdSec: 0, targetHoldSec: 1.0, min: 0.45, max: 0.90 };
      case 'spatial_move': {
        const route = (cfg.route || ['phone', 'work', 'counter']).slice();
        const stops = Array.isArray(cfg.stops) && cfg.stops.length
          ? cfg.stops.slice()
          : route.map((zid, i) => ({ zoneId: zid, sec: 3 + i * 4 }));
        return { mechanic: m, route, stops, step: 0, wrong: 0 };
      }
      case 'craft_stack':
        return {
          mechanic: m,
          recipe: (cfg.recipe || ['베이스', '메인', '토핑', '마무리']).slice(),
          palette: (cfg.palette || ['베이스', '메인', '토핑', '마무리']).slice(),
          built: [],
          wrong: 0,
        };
      case 'whack_rush': {
        const tIdx = Math.floor(rng() * 9);
        const dIdx = (tIdx + 1 + Math.floor(rng() * 8)) % 9;
        return {
          mechanic: m,
          targetLabel: cfg.targetLabel || '잡기',
          decoyLabel: cfg.decoyLabel || '함정',
          targetIdx: tIdx,
          decoyIdx: dIdx,
          hits: 0,
          targetHits: cfg.targetHits || 5,
          misses: 0,
          hopTimer: 0.95 / sp,
        };
      }
      case 'hold_pour':
        return {
          mechanic: m,
          level: 0.08,
          holding: false,
          min: cfg.min != null ? cfg.min : 0.60,
          max: cfg.max != null ? cfg.max : 0.82,
          fillColor: cfg.fillColor || '#18a999',
          speed: 0.58 * sp,
        };
      case 'pair_flip':
        return {
          mechanic: m,
          cards: (cfg.cards || ['A', 'B', 'C', 'A', 'B', 'C']).slice(),
          flipped: [],
          matched: [],
          wrong: 0,
        };
      case 'color_stroop':
        return {
          mechanic: m,
          rounds: (cfg.rounds || []).slice(),
          index: 0,
          correct: 0,
          wrong: 0,
        };
      case 'scan_bag':
        return {
          mechanic: m,
          items: (cfg.items || ['상품1', '상품2', '상품3']).slice(),
          index: 0,
          cursor: 0.1,
          dir: 1,
          speed: 0.65 * sp,
          zoneMin: 0.34,
          zoneMax: 0.66,
          misses: 0,
          flash: 0,
        };
      case 'rush_serve': {
        const defaultCustomers = [
          { clue: '카페인 없이 속 편한 차', short: '무카페인 차', answer: '캐모마일 티' },
          { clue: '우유 소화 안 되는 라떼', short: '식물성 라떼', answer: '오트 라떼' },
          { clue: '책 읽다 표시해 둘 소품', short: '책 표시용', answer: '우드 책갈피' },
        ];
        return {
          mechanic: m,
          customers: (cfg.customers || defaultCustomers).slice(),
          tray: (cfg.tray || ['캐모마일 티', '오트 라떼', '우드 책갈피', '연어 져키']).slice(),
          served: 0,
          wrong: 0,
        };
      }
      default:
        return null;
    }
  }

  function activateEvent(queueEntryId) {
    const entry = state.activeQueue.find((q) => q.id === queueEntryId);
    if (!entry) return false;
    state.activeEventId = entry.id;
    state.activeStepIndex = 0;
    state.activeEventShownTs = nowFn();
    state.crisisQueueOrder.push(entry.baseId);
    if (entry.event.zone && state.zonePath[state.zonePath.length - 1] !== entry.event.zone) {
      state.zonePath.push(entry.event.zone);
    }
    if (entry.event.modifier) {
      setModifier(entry.event.modifier, 7);
    }
    state.miniState = entry.event.type === 'minigame' ? initMiniGameState(entry.event) : null;
    bus.emit(EVENTS.EVENT_ACTIVATE, { entry, miniState: state.miniState });
    return true;
  }

  function getActiveEntry() {
    return state.activeQueue.find((q) => q.id === state.activeEventId) || null;
  }

  function trackEasterTag(tag) {
    if (!tag || !state.store || !state.store.easterEgg) return;
    state.easterTags[tag] = (state.easterTags[tag] || 0) + 1;
    const egg = state.store.easterEgg;
    if (!state.easterUnlocked && tag === egg.triggerTag && state.easterTags[tag] >= (egg.requiredCount || 2)) {
      state.easterUnlocked = true;
      state.wageTips += 2000;
      bus.emit(EVENTS.EASTER_EGG, { easterEgg: egg });
      bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'easterEgg' });
      bus.emit(EVENTS.TOAST, { kind: 'easter', text: `히든 업적 해금: ${egg.stampTitle}! (+2,000원)` });
    }
  }

  function finishQueueEntry(entryId) {
    state.activeQueue = state.activeQueue.filter((q) => q.id !== entryId);
    state.completedEventIds.push(entryId);
    state.activeEventId = null;
    state.activeStepIndex = 0;
    state.miniState = null;

    if (state.activeQueue.length > 0) {
      activateEvent(state.activeQueue[0].id);
    } else if (state.fsmState === STATES.PLAYING && state.elapsedSec < WORK_PHASE_SECONDS - 2) {
      spawnNextEvent();
    }
  }

  function awardComboAndWage(baseDelta, isSuccess) {
    const mult = state.activeModifier === 'fever2x' ? 2 : 1;
    if (isSuccess) {
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      const mods = getEffectiveMods();
      const hiComboMult = state.combo >= 4 ? mods.highComboBonusMult : 1;
      const bonus = Math.round(
        (Math.max(0, baseDelta) * mult * mods.tipMult * mods.bonusMult * hiComboMult) + state.combo * mods.comboFlatTip
      );
      state.wageBonus += bonus;
      if (state.combo >= 3) {
        state.wageTips += Math.round(300 * mult * mods.tipMult);
        bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'combo', combo: state.combo });
      } else {
        bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'coin', combo: state.combo });
      }
      addFever(Math.round((22 + Math.min(5, state.combo) * 4) * mods.feverMult));
      return bonus;
    }
    state.combo = 0;
    addFever(-15);
    const mods = getEffectiveMods();
    const pen = Math.abs(Math.round(baseDelta * mods.penaltyMult));
    state.wagePenalty += pen;
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'penalty' });
    const nags = (state.store && state.store.boss && state.store.boss.nagLines) || ['서둘러!'];
    const nag = nags[Math.floor(rng() * nags.length)];
    bus.emit(EVENTS.TOAST, { kind: 'nag', text: `${state.store.boss.name}: "${nag}" (-${pen.toLocaleString()}원)` });
    return -pen;
  }

  /**
   * Resolve a story_chain or quick choice.
   */
  function chooseOption(choiceId) {
    if (state.fsmState !== STATES.PLAYING) return null;
    const entry = getActiveEntry();
    if (!entry) return null;
    const ev = entry.event;
    const stepObj = ev.type === 'chain' && Array.isArray(ev.steps) ? ev.steps[state.activeStepIndex] : ev;
    if (!stepObj || !Array.isArray(stepObj.choices)) return null;
    const choice = stepObj.choices.find((c) => c.id === choiceId) || stepObj.choices[0];
    if (!choice) return null;

    const reactionMs = Math.max(25, nowFn() - state.activeEventShownTs);
    const riskChance = Number(choice.riskFailChance || 0);
    const slipped = riskChance > 0 && rng() < riskChance;
    const wageDelta = slipped
      ? awardComboAndWage(choice.riskPenalty || 450, false)
      : awardComboAndWage(choice.wageDelta != null ? choice.wageDelta : (ev.baseReward || 800), true);
    if (slipped) {
      bus.emit(EVENTS.TOAST, { kind: 'nag', text: '리스크 발동! 급히 처리하다 실수가 났다!' });
    } else if (Number(choice.feverDelta)) {
      addFever(Number(choice.feverDelta));
    }
    if (Number(choice.timeDeltaSec)) {
      const td = Number(choice.timeDeltaSec);
      for (const q of state.activeQueue) {
        q.remainingSec = Math.max(2, Math.min(q.maxSec + 6, q.remainingSec + td));
        q.maxSec = Math.max(q.maxSec, q.remainingSec);
      }
    }
    if (entry.regular && !slipped) {
      resolveRegularOutcome(entry, true);
    } else if (entry.regular && slipped) {
      resolveRegularOutcome(entry, false);
    }
    const log = createActionLog({
      ts: nowFn(),
      eventId: ev.id,
      mechanic: ev.mechanic,
      zone: ev.zone,
      stepIndex: state.activeStepIndex,
      choiceId: choice.id,
      riasec: choice.riasec,
      ksa: choice.ksa,
      evidence: choice.evidence,
      reactionMs,
      promptChars: (stepObj.prompt || ev.prompt || '').length,
      success: !slipped,
      wageDelta,
      comboAtAction: state.combo,
      timedOut: false,
      easterTag: choice.easterTag || null,
    });
    state.actionLogs.push(log);
    if (choice.easterTag) trackEasterTag(choice.easterTag);

    bus.emit(EVENTS.ACTION_RESOLVED, { log, entry });

    if (ev.type === 'chain' && Array.isArray(ev.steps) && state.activeStepIndex + 1 < ev.steps.length) {
      state.activeStepIndex += 1;
      state.activeEventShownTs = nowFn();
      entry.remainingSec = Math.min(entry.maxSec, entry.remainingSec + 10);
      entry.maxSec = Math.max(entry.maxSec, entry.remainingSec);
      bus.emit(EVENTS.EVENT_ACTIVATE, { entry, stepIndex: state.activeStepIndex, miniState: null });
      return { completed: false, nextStep: state.activeStepIndex, log };
    }

    finishQueueEntry(entry.id);
    return { completed: true, log };
  }

  /**
   * Complete an active mini-game and record MiniGameResult.
   */
  function completeMiniGame(success, accuracy) {
    const entry = getActiveEntry();
    if (!entry) return null;
    const ev = entry.event;
    const cfg = ev.minigameConfig || {};
    const reactionMs = Math.max(80, nowFn() - state.activeEventShownTs);
    const scoreDelta = awardComboAndWage(success ? (ev.baseReward || 1350) : (ev.penalty || 500), success);
    if (entry.regular) resolveRegularOutcome(entry, success);

    const res = createMiniGameResult({
      eventId: ev.id,
      mechanic: ev.mechanic,
      success,
      accuracy,
      reactionMs,
      scoreDelta,
      riasec: cfg.riasec || {},
      ksa: cfg.ksa || [],
      evidence: cfg.evidence || '',
      easterTag: cfg.easterTag || null,
    });
    state.miniGameResults.push(res);
    state.actionLogs.push(
      createActionLog({
        ts: nowFn(),
        eventId: ev.id,
        mechanic: ev.mechanic,
        zone: ev.zone,
        choiceId: success ? 'mg_pass' : 'mg_fail',
        riasec: res.riasec,
        ksa: res.ksa,
        evidence: res.evidence,
        reactionMs,
        promptChars: (ev.prompt || '').length,
        success,
        wageDelta: scoreDelta,
        comboAtAction: state.combo,
        timedOut: false,
      })
    );
    bus.emit(EVENTS.MINIGAME_DONE, { result: res, entry });
    finishQueueEntry(entry.id);
    return res;
  }

  /**
   * Unified input handler for all 10 interactive arcade mini-games.
   */
  function interactMiniGame(action, payload = {}) {
    if (state.fsmState !== STATES.PLAYING || !state.miniState) return null;
    const ms = state.miniState;
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'tap' });

    switch (ms.mechanic) {
      case 'reaction_catch': {
        if (action === 'hit2d') {
          const dx = Number(payload.x) - ms.targetX;
          const dy = Number(payload.y) - ms.targetY;
          if (Math.hypot(dx, dy) <= 0.20) {
            ms.hits += 1;
            ms.burst = 1;
            bus.emit('mini:feedback', { kind: 'hit' });
            ms.targetX = 0.2 + rng() * 0.6;
            ms.targetY = 0.14;
            ms.vx = (rng() > 0.5 ? 1 : -1) * (0.22 + rng() * 0.14) * paceSpeed();
            ms.shape = ['circle', 'diamond', 'box'][ms.hits % 3];
            if (ms.hits >= ms.targetHits) {
              return completeMiniGame(true, ms.hits / Math.max(1, ms.hits + ms.misses));
            }
          } else {
            ms.misses += 1;
            bus.emit('mini:feedback', { kind: 'miss' });
            if (ms.misses >= 3) return completeMiniGame(false, ms.hits / (ms.hits + ms.misses));
          }
          return { done: false, miniState: ms };
        }
        const min = ms.zoneMin != null ? ms.zoneMin : 0.28;
        const max = ms.zoneMax != null ? ms.zoneMax : 0.72;
        if (ms.cursor >= min && ms.cursor <= max) {
          ms.hits += 1;
          ms.burst = 1;
          if (ms.hits >= ms.targetHits) {
            return completeMiniGame(true, ms.hits / Math.max(1, ms.hits + ms.misses));
          }
        } else {
          ms.misses += 1;
          if (ms.misses >= 3) return completeMiniGame(false, ms.hits / (ms.hits + ms.misses));
        }
        return { done: false, miniState: ms };
      }

      case 'rhythm_combo': {
        const min = ms.hitMin != null ? ms.hitMin : 0.30;
        const max = ms.hitMax != null ? ms.hitMax : 0.70;
        if (ms.cursor >= min && ms.cursor <= max) {
          ms.hits += 1;
          ms.ripple = 1;
          bus.emit('mini:feedback', { kind: 'hit' });
          if (ms.hits >= ms.targetHits) {
            return completeMiniGame(true, ms.hits / Math.max(1, ms.hits + ms.misses));
          }
        } else {
          ms.misses += 1;
          bus.emit('mini:feedback', { kind: 'miss' });
          if (ms.misses >= 3) {
            return completeMiniGame(false, ms.hits / (ms.hits + ms.misses));
          }
        }
        return { done: false, miniState: ms };
      }

      case 'physics_balance': {
        if (action === 'steer') {
          const tx = Number(payload.x);
          const ty = Number(payload.y);
          if (Number.isFinite(tx) && Number.isFinite(ty)) {
            ms.pos = Math.max(0.08, Math.min(0.92, ms.pos + (tx - ms.pos) * 0.48));
            ms.posY = Math.max(0.10, Math.min(0.90, ms.posY + (ty - ms.posY) * 0.48));
          }
        } else if (action === 'up') {
          ms.posY = Math.max(0.10, ms.posY - 0.16);
        } else if (action === 'down') {
          ms.posY = Math.min(0.90, ms.posY + 0.16);
        } else {
          const nudge = action === 'left' ? -0.14 : 0.14;
          ms.pos = Math.max(0.08, Math.min(0.92, ms.pos + nudge));
          ms.posY = ms.posY + (0.5 - ms.posY) * 0.25;
        }
        return { done: false, miniState: ms };
      }

      case 'anomaly_spot': {
        const idx = Number(payload.index);
        if (idx === ms.anomalyIndex) {
          return completeMiniGame(true, 1 / (1 + ms.wrongClicks));
        }
        ms.wrongClicks += 1;
        if (ms.wrongClicks >= 2) return completeMiniGame(false, 0.2);
        return { done: false, miniState: ms };
      }

      case 'order_memory': {
        if (ms.revealSec > 0) return { done: false, miniState: ms };
        const sym = payload.symbol;
        const expected = ms.sequence[ms.input.length];
        if (sym === expected) {
          ms.input.push(sym);
          if (ms.input.length >= ms.sequence.length) {
            return completeMiniGame(true, 1 / (1 + ms.wrongClicks));
          }
        } else {
          ms.wrongClicks += 1;
          ms.input = [];
          if (ms.wrongClicks >= 2) return completeMiniGame(false, 0.25);
        }
        return { done: false, miniState: ms };
      }

      case 'swipe_sort': {
        const current = ms.items[ms.index];
        if (!current) return completeMiniGame(true, 1);
        if (action === current.side) ms.correct += 1;
        else ms.wrong += 1;
        ms.index += 1;
        if (ms.index >= ms.items.length) {
          const acc = ms.correct / Math.max(1, ms.items.length);
          return completeMiniGame(acc >= 0.75, acc);
        }
        return { done: false, miniState: ms };
      }

      case 'emotion_cue': {
        const idx = Number(payload.index);
        const opt = ms.options[idx];
        return completeMiniGame(Boolean(opt && opt.correct), opt && opt.correct ? 1 : 0.2);
      }

      case 'pos_math': {
        const idx = Number(payload.index);
        const ok = idx === ms.answerIndex;
        return completeMiniGame(ok, ok ? 1 : 0.2);
      }

      case 'multi_gauge': {
        const gIdx = Number(payload.gaugeIndex || 0);
        const delta = action === 'vent' ? -0.14 : 0.16;
        if (ms.vals[gIdx] != null) {
          ms.vals[gIdx] = Math.max(0.05, Math.min(0.98, ms.vals[gIdx] + delta));
        }
        return { done: false, miniState: ms };
      }

      case 'spatial_move': {
        const zoneId = payload.zoneId;
        if (zoneId) state.zonePath.push(zoneId);
        if (zoneId === ms.route[ms.step]) {
          ms.step += 1;
          if (ms.step >= ms.route.length) {
            return completeMiniGame(true, 1 / (1 + ms.wrong));
          }
        } else {
          ms.wrong += 1;
          if (ms.wrong >= 2) return completeMiniGame(false, 0.3);
        }
        return { done: false, miniState: ms };
      }

      case 'craft_stack': {
        const part = payload.part;
        const expected = ms.recipe[ms.built.length];
        if (part === expected) {
          ms.built.push(part);
          if (ms.built.length >= ms.recipe.length) {
            return completeMiniGame(true, 1 / (1 + ms.wrong));
          }
        } else {
          ms.wrong += 1;
          if (ms.wrong >= 2) return completeMiniGame(false, 0.3);
        }
        return { done: false, miniState: ms };
      }

      case 'whack_rush': {
        const idx = Number(payload.index);
        if (idx === ms.targetIdx) {
          ms.hits += 1;
          if (ms.hits >= ms.targetHits) {
            return completeMiniGame(true, ms.hits / Math.max(1, ms.hits + ms.misses));
          }
          ms.targetIdx = Math.floor(rng() * 9);
          ms.decoyIdx = (ms.targetIdx + 1 + Math.floor(rng() * 8)) % 9;
          ms.hopTimer = 0.95 / paceSpeed();
        } else if (idx === ms.decoyIdx) {
          ms.misses += 1;
          if (ms.misses >= 2) return completeMiniGame(false, ms.hits / Math.max(1, ms.hits + ms.misses));
        }
        return { done: false, miniState: ms };
      }

      case 'hold_pour': {
        if (action === 'down') {
          ms.holding = true;
          return { done: false, miniState: ms };
        }
        if (action === 'up') {
          ms.holding = false;
          const ok = ms.level >= ms.min && ms.level <= ms.max;
          return completeMiniGame(ok, ok ? 1 : 0.25);
        }
        return { done: false, miniState: ms };
      }

      case 'pair_flip': {
        const idx = Number(payload.index);
        if (ms.matched.includes(idx) || ms.flipped.includes(idx)) return { done: false, miniState: ms };
        if (ms.flipped.length >= 2) ms.flipped = [];
        ms.flipped.push(idx);
        if (ms.flipped.length === 2) {
          const [a, b] = ms.flipped;
          if (ms.cards[a] === ms.cards[b]) {
            ms.matched.push(a, b);
            ms.flipped = [];
            if (ms.matched.length >= ms.cards.length) {
              return completeMiniGame(true, 1 / (1 + ms.wrong * 0.25));
            }
          } else {
            ms.wrong += 1;
          }
        }
        return { done: false, miniState: ms };
      }

      case 'color_stroop': {
        const cur = ms.rounds[ms.index];
        if (!cur) return completeMiniGame(true, 1);
        const userSaidMatch = action === 'match';
        const expected = cur.expectYes != null ? cur.expectYes : cur.isMatch;
        if (userSaidMatch === expected) ms.correct += 1;
        else ms.wrong += 1;
        ms.index += 1;
        if (ms.index >= ms.rounds.length) {
          const acc = ms.correct / Math.max(1, ms.rounds.length);
          return completeMiniGame(acc >= 0.75, acc);
        }
        return { done: false, miniState: ms };
      }

      case 'scan_bag': {
        if (ms.cursor >= ms.zoneMin && ms.cursor <= ms.zoneMax) {
          ms.index += 1;
          ms.flash = 1;
          ms.cursor = 0.08;
          ms.dir = 1;
          if (ms.index >= ms.items.length) {
            return completeMiniGame(true, 1 / (1 + ms.misses * 0.3));
          }
        } else {
          ms.misses += 1;
          if (ms.misses >= 3) return completeMiniGame(false, 0.25);
        }
        return { done: false, miniState: ms };
      }

      case 'rush_serve': {
        const item = payload.item;
        const cur = ms.customers[ms.served];
        const expected = cur && typeof cur === 'object' ? cur.answer : cur;
        if (item === expected) {
          ms.served += 1;
          if (ms.served >= ms.customers.length) {
            return completeMiniGame(true, 1 / (1 + ms.wrong * 0.3));
          }
        } else {
          ms.wrong += 1;
          if (ms.wrong >= 2) return completeMiniGame(false, 0.25);
        }
        return { done: false, miniState: ms };
      }

      default:
        return null;
    }
  }

  function handleZoneClick(zoneId) {
    if (state.fsmState !== STATES.PLAYING) return;
    if (state.miniState && state.miniState.mechanic === 'spatial_move') {
      interactMiniGame('zone', { zoneId });
      return;
    }
    const matching = state.activeQueue.find((q) => q.event.zone === zoneId);
    if (matching && matching.id !== state.activeEventId) {
      activateEvent(matching.id);
    } else if (state.zonePath[state.zonePath.length - 1] !== zoneId) {
      state.zonePath.push(zoneId);
    }
  }

  function handleEventTimeout(entry) {
    const ev = entry.event;
    if (entry.regular) resolveRegularOutcome(entry, false);
    const pen = awardComboAndWage(ev.penalty || 550, false);
    state.actionLogs.push(
      createActionLog({
        ts: nowFn(),
        eventId: ev.id,
        mechanic: ev.mechanic,
        zone: ev.zone,
        choiceId: 'timeout',
        riasec: {},
        ksa: [],
        evidence: '',
        reactionMs: Math.round((ev.timeLimitSec || 10) * 1000),
        promptChars: (ev.prompt || '').length,
        success: false,
        wageDelta: pen,
        comboAtAction: 0,
        timedOut: true,
      })
    );
    finishQueueEntry(entry.id);
  }

  function startBossFight() {
    clearModifier();
    state.activeQueue = [];
    state.activeEventId = null;
    state.miniState = null;

    // Determine opening boss branch from shift performance
    const successCount = state.actionLogs.filter((l) => l.success).length;
    const totalCount = Math.max(1, state.actionLogs.length);
    const ratio = successCount / totalCount;
    if (ratio >= 0.78 && state.wagePenalty <= 1200) state.bossBranch = 'high';
    else if (ratio >= 0.45) state.bossBranch = 'mid';
    else state.bossBranch = 'low';

    state.bossTurnIndex = 0;
    state.bossTurnsWon = 0;
    state.bossBonusWage = 0;
    state.bossRebuttalAxes = [];
    state.bossTimerSec = BOSS_PHASE_SECONDS;

    setState(STATES.BOSS_FIGHT);
    bus.emit(EVENTS.BOSS_START, {
      branch: state.bossBranch,
      branchInfo: state.store.bossFight.branches[state.bossBranch],
      turn: state.store.bossFight.turns[0],
    });
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'bossIntro' });
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'bgm', name: 'boss' });
  }

  function chooseBossCard(cardId) {
    if (state.fsmState !== STATES.BOSS_FIGHT || !state.store) return null;
    const turns = state.store.bossFight.turns || [];
    const turn = turns[state.bossTurnIndex];
    if (!turn) return finishBossFight();
    const card = turn.cards.find((c) => c.id === cardId) || turn.cards[0];

    state.bossTurnsWon += 1;
    const mods = getEffectiveMods();
    state.bossBonusWage += Math.round(Number(card.winBonus || 1800) * mods.bossMult);
    if (card.axis) state.bossRebuttalAxes.push(card.axis);

    if (entry.regular && !slipped) {
      resolveRegularOutcome(entry, true);
    } else if (entry.regular && slipped) {
      resolveRegularOutcome(entry, false);
    }
    const log = createActionLog({
      ts: nowFn(),
      eventId: `boss_turn_${state.bossTurnIndex + 1}`,
      mechanic: 'boss_rebuttal',
      zone: 'counter',
      choiceId: card.id,
      riasec: card.riasec,
      ksa: card.ksa,
      evidence: card.evidence,
      reactionMs: Math.max(250, Math.round((BOSS_PHASE_SECONDS - state.bossTimerSec) * 300)),
      promptChars: (turn.bossPrompt || '').length,
      success: true,
      wageDelta: card.winBonus || 1800,
      comboAtAction: state.bossTurnsWon,
      timedOut: false,
    });
    state.actionLogs.push(log);

    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'bossHit' });
    state.bossTurnIndex += 1;

    if (state.bossTurnIndex >= turns.length) {
      return finishBossFight();
    }
    bus.emit(EVENTS.BOSS_TURN, {
      turnIndex: state.bossTurnIndex,
      turn: turns[state.bossTurnIndex],
      turnsWon: state.bossTurnsWon,
    });
    return { done: false, turnIndex: state.bossTurnIndex };
  }

  function finishBossFight() {
    const praise = (state.store && state.store.boss && state.store.boss.praiseLines) || ['수고했어!'];
    const bossLine = state.bossTurnsWon >= 2
      ? praise[0]
      : '알았어, 알았어! 2026 최저시급 맞춰서 깔끔하게 정산해 줄게!';
    state.bossOutcome = createBossOutcome({
      branch: state.bossBranch,
      turnsWon: state.bossTurnsWon,
      bonusWage: state.bossBonusWage,
      rebuttalAxes: state.bossRebuttalAxes,
      bossLine,
    });
    bus.emit(EVENTS.BOSS_DONE, { outcome: state.bossOutcome });
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'clear' });
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'bgm', name: 'receipt' });
    stopLoop();
    clearSnapshot();
    setState(STATES.RECEIPT);
    bus.emit(EVENTS.SHIFT_COMPLETE, { payload: buildProfilerPayload() });
    return { done: true, outcome: state.bossOutcome };
  }

  function buildProfilerPayload() {
    return {
      storeId: state.store ? state.store.id : '',
      storeMeta: state.store || {},
      elapsedSec: Math.max(SHIFT_SECONDS, Math.round(state.elapsedSec)),
      wageBase: state.wageBase,
      wageBonus: state.wageBonus,
      wageTips: state.wageTips,
      wagePenalty: state.wagePenalty,
      actionLogs: state.actionLogs.slice(),
      miniGameResults: state.miniGameResults.slice(),
      tutorialResult: { answers: state.tutorialAnswers.slice() },
      bossOutcome: state.bossOutcome,
      zonePath: state.zonePath.slice(),
      crisisQueueOrder: state.crisisQueueOrder.slice(),
      easterUnlocked: state.easterUnlocked,
      pace: state.pace,
      paceHistory: state.paceHistory.slice(),
      commuteItem: state.profile.commuteItem,
      forecast: state.forecast,
      activeDraftCard: state.activeDraftCard,
      regularVisitsThisShift: state.regularVisitsThisShift.slice(),
    };
  }

  function pickDraftCard(cardId) {
    if (!state.draftPending) return null;
    const card = state.draftCards.find((c) => c.id === cardId) || state.draftCards[0];
    if (!card) {
      state.draftPending = false;
      return null;
    }
    state.activeDraftCard = card;
    state.draftPending = false;
    const m = card.mods || {};
    if (m.instantCash) state.wageBonus += Number(m.instantCash);
    if (m.instantFever) addFever(Number(m.instantFever));
    if (m.instantQueueBoost) {
      for (const q of state.activeQueue) {
        q.remainingSec = Math.min(q.maxSec + m.instantQueueBoost, q.remainingSec + m.instantQueueBoost);
        q.maxSec = Math.max(q.maxSec, q.remainingSec);
      }
    }
    if (m.resetSkill) state.skillCooldownSec = 0;
    // Principle #16: Brief 2.4s rhythmic breather after Mid-Shift Draft
    state.nextSpawnInSec = Math.max(state.nextSpawnInSec, 2.4);
    lastFrameTs = typeof performance !== 'undefined' ? performance.now() : 0;
    bus.emit(EVENTS.DRAFT_PICKED, { card });
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'combo', combo: 5 });
    return card;
  }

  /**
   * Core simulation tick (clamped dt <= 0.05s). Callable directly by headless simulator.
   */
  function step(rawDtSec) {
    if (paused || state.draftPending) return;
    const dt = Math.min(Math.max(0, Number(rawDtSec) || 0), 0.05);
    if (dt <= 0) return;

    if (state.fsmState === STATES.PLAYING) {
      state.elapsedSec += dt;
      state.remainingSec = Math.max(0, SHIFT_SECONDS - state.elapsedSec);

      // Mid-shift 3-Pick-1 Roguelite Tactical Card Draft at 36s midpoint
      if (!state.draftTriggered && state.elapsedSec >= 36) {
        state.draftTriggered = true;
        state.draftPending = true;
        state.draftCards = pickDraftCards(rng, 3);
        bus.emit(EVENTS.DRAFT_OFFER, { cards: state.draftCards, forecast: state.forecast });
        return;
      }

      // Update active modifier timer & Fever gauge drain
      if (state.activeModifier) {
        state.modifierTimerSec -= dt;
        if (state.activeModifier === 'fever2x') {
          state.feverGauge = Math.max(0, (state.modifierTimerSec / 10) * 100);
        }
        if (state.modifierTimerSec <= 0) {
          if (state.activeModifier === 'fever2x') state.feverGauge = 0;
          clearModifier();
        }
      }

      // Tick Rush Skill cooldown
      if (state.skillCooldownSec > 0) {
        state.skillCooldownSec = Math.max(0, state.skillCooldownSec - dt);
      }

      // Pacing tuned for ages 20s~50s: 0~20s calm single warmup; 20~58s steady 2-slot; 58~75s peak
      const sp = paceSpeed();
      const maxConcurrent = state.elapsedSec < 20 ? 1 : (state.elapsedSec >= 58 && (state.pace === 'fast' || state.pace === 'very_fast')) ? 3 : 2;
      const baseInterval = state.elapsedSec < 20 ? 11.0 : state.elapsedSec < 58 ? 9.5 : 7.5;
      const spawnInterval = (baseInterval / sp) * getEffectiveMods().spawnRateMult;

      state.nextSpawnInSec -= dt;
      if (state.nextSpawnInSec <= 0 && state.activeQueue.length < maxConcurrent) {
        spawnNextEvent();
        state.nextSpawnInSec = spawnInterval;
      }

      // Tick mini-game continuous physics
      if (state.miniState) {
        const ms = state.miniState;
        if (ms.mechanic === 'reaction_catch') {
          ms.cursor += ms.dir * ms.speed * dt;
          if (ms.cursor >= 1) { ms.cursor = 1; ms.dir = -1; }
          if (ms.cursor <= 0) { ms.cursor = 0; ms.dir = 1; }
          ms.targetX += ms.vx * dt;
          ms.targetY += ms.vy * dt;
          if (ms.targetX <= 0.12 || ms.targetX >= 0.88) {
            ms.vx = -ms.vx;
            ms.targetX = Math.max(0.12, Math.min(0.88, ms.targetX));
          }
          if (ms.targetY >= 0.88) {
            ms.targetY = 0.12;
            ms.targetX = 0.2 + rng() * 0.6;
          }
          if (ms.burst > 0) ms.burst = Math.max(0, ms.burst - dt * 3);
        } else if (ms.mechanic === 'rhythm_combo') {
          ms.cursor = (ms.cursor + ms.speed * dt) % 1;
          if (ms.ripple > 0) ms.ripple = Math.max(0, ms.ripple - dt * 2.5);
        } else if (ms.mechanic === 'physics_balance') {
          const wobbleX = Math.sin(state.elapsedSec * 2.0) * ms.drift * 0.36;
          const wobbleY = (Math.cos(state.elapsedSec * 1.65) * 0.24 + 0.08) * ms.drift;
          ms.pos = Math.max(0.08, Math.min(0.92, ms.pos + wobbleX * dt));
          ms.posY = Math.max(0.10, Math.min(0.90, (ms.posY != null ? ms.posY : 0.5) + wobbleY * dt));
          if (Math.hypot(ms.pos - 0.5, ms.posY - 0.5) <= (ms.safeRadius || 0.26)) {
            ms.holdSec += dt;
            if (ms.holdSec >= ms.targetHoldSec) {
              completeMiniGame(true, 1);
            }
          }
        } else if (ms.mechanic === 'order_memory' && ms.revealSec > 0) {
          ms.revealSec = Math.max(0, ms.revealSec - dt);
        } else if (ms.mechanic === 'multi_gauge') {
          ms.vals[0] = Math.max(0.05, ms.vals[0] - 0.06 * sp * dt);
          ms.vals[1] = Math.max(0.05, ms.vals[1] - 0.05 * sp * dt);
          if (ms.vals[0] >= ms.min && ms.vals[0] <= ms.max && ms.vals[1] >= ms.min && ms.vals[1] <= ms.max) {
            ms.holdSec += dt;
            if (ms.holdSec >= ms.targetHoldSec) {
              completeMiniGame(true, 1);
            }
          }
        } else if (ms.mechanic === 'whack_rush') {
          ms.hopTimer -= dt;
          if (ms.hopTimer <= 0) {
            ms.targetIdx = Math.floor(rng() * 9);
            ms.decoyIdx = (ms.targetIdx + 1 + Math.floor(rng() * 8)) % 9;
            ms.hopTimer = 1.05 / sp;
          }
        } else if (ms.mechanic === 'hold_pour') {
          if (ms.holding) {
            ms.level = Math.min(1.0, ms.level + ms.speed * dt);
            if (ms.level >= 0.99) {
              ms.holding = false;
              completeMiniGame(false, 0.15);
            }
          }
        } else if (ms.mechanic === 'scan_bag') {
          ms.cursor += ms.dir * ms.speed * dt;
          if (ms.cursor >= 0.96) { ms.cursor = 0.96; ms.dir = -1; }
          if (ms.cursor <= 0.04) { ms.cursor = 0.04; ms.dir = 1; }
          if (ms.flash > 0) ms.flash = Math.max(0, ms.flash - dt * 3);
        }
      }

      // Tick queue timers (background queued tasks drain gently at 0.35x so reading never feels unfair)
      for (const entry of state.activeQueue.slice()) {
        const drainRate = entry.id === state.activeEventId ? 1.0 : 0.35;
        entry.remainingSec -= dt * drainRate;
        if (entry.remainingSec <= 0) {
          handleEventTimeout(entry);
        }
      }

      // Hurry-up audio cue during final 18s of work shift
      const workRemSec = Math.max(0, WORK_PHASE_SECONDS - state.elapsedSec);
      if (!state.hurryCued && workRemSec <= 18 && workRemSec > 0) {
        state.hurryCued = true;
        bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'hurry' });
      }

      // Transition to Boss Fight at 72s
      if (state.elapsedSec >= WORK_PHASE_SECONDS) {
        startBossFight();
        return;
      }

      bus.emit(EVENTS.SHIFT_TICK, getPublicState());
    } else if (state.fsmState === STATES.BOSS_FIGHT) {
      state.elapsedSec += dt;
      state.remainingSec = Math.max(0, SHIFT_SECONDS - state.elapsedSec);
      state.bossTimerSec = Math.max(0, state.bossTimerSec - dt);
      bus.emit(EVENTS.SHIFT_TICK, getPublicState());
      if (state.bossTimerSec <= 0) {
        finishBossFight();
      }
    }
  }

  function startLoop() {
    if (typeof requestAnimationFrame !== 'function') return;
    stopLoop();
    lastFrameTs = performance.now();
    let accumulator = 0;
    const FIXED_DT = 1 / 60;
    const MAX_STEPS = 4;
    const frame = (ts) => {
      const rawDt = Math.min(Math.max(0, (ts - lastFrameTs) / 1000), 0.05);
      lastFrameTs = ts;
      accumulator += rawDt;
      let steps = 0;
      while (accumulator >= FIXED_DT && steps < MAX_STEPS) {
        step(FIXED_DT);
        accumulator -= FIXED_DT;
        steps += 1;
      }
      if (state.fsmState === STATES.PLAYING || state.fsmState === STATES.BOSS_FIGHT) {
        rafId = requestAnimationFrame(frame);
      } else {
        rafId = null;
      }
    };
    rafId = requestAnimationFrame(frame);
  }

  let bossPokeTriggered = false;
  function triggerBossPokeSecret() {
    if (bossPokeTriggered || !state.store) return false;
    bossPokeTriggered = true;
    state.wageTips += 300;
    state.easterUnlocked = true;
    const bossName = (state.store.boss && state.store.boss.name) || '사장님';
    bus.emit(EVENTS.AUDIO_EVENT, { type: 'sfx', name: 'easterEgg' });
    bus.emit(EVENTS.TOAST, { kind: 'easter', text: `${bossName}: "어? 사장님은 일 안 시켜도 돼! (+300원 비밀 팁)"` });
    return true;
  }

  function stopLoop() {
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function setPaused(flag) {
    paused = Boolean(flag);
    if (!paused) lastFrameTs = typeof performance !== 'undefined' ? performance.now() : 0;
  }

  function saveSnapshot() {
    const snap = createSaveSnapshot({
      savedAt: nowFn(),
      fsmState: state.fsmState,
      profile: state.profile,
      storeId: state.store ? state.store.id : '',
      elapsedSec: state.elapsedSec,
      remainingSec: state.remainingSec,
      wageBase: state.wageBase,
      wageBonus: state.wageBonus,
      wageTips: state.wageTips,
      wagePenalty: state.wagePenalty,
      combo: state.combo,
      maxCombo: state.maxCombo,
      activeQueue: state.activeQueue.map((q) => ({ id: q.id, baseId: q.baseId, remainingSec: q.remainingSec, maxSec: q.maxSec })),
      completedEventIds: state.completedEventIds,
      crisisQueueOrder: state.crisisQueueOrder,
      zonePath: state.zonePath,
      actionLogs: state.actionLogs,
      miniGameResults: state.miniGameResults,
      tutorialResult: { answers: state.tutorialAnswers.slice() },
      bossOutcome: state.bossOutcome,
      easterUnlocked: state.easterUnlocked,
    });
    if (useStorage) {
      try {
        window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(snap));
      } catch {
        /* ignore quota */
      }
    }
    bus.emit(EVENTS.SNAPSHOT_SAVED, snap);
    return snap;
  }

  function loadSnapshot() {
    if (!useStorage) return null;
    try {
      const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function clearSnapshot() {
    if (!useStorage) return;
    try {
      window.localStorage.removeItem(SNAPSHOT_STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }

  function restoreSnapshot(snap, storeData) {
    if (!snap || !storeData) return false;
    state.profile = createPlayerProfile(snap.profile);
    state.store = storeData;
    state.elapsedSec = Number(snap.elapsedSec || 0);
    state.remainingSec = Number(snap.remainingSec || SHIFT_SECONDS);
    state.wageBase = Number(snap.wageBase || Math.round(MIN_WAGE_2026 * 1.5));
    state.wageBonus = Number(snap.wageBonus || 0);
    state.wageTips = Number(snap.wageTips || 0);
    state.wagePenalty = Number(snap.wagePenalty || 0);
    state.combo = Number(snap.combo || 0);
    state.maxCombo = Number(snap.maxCombo || 0);
    state.completedEventIds = Array.isArray(snap.completedEventIds) ? snap.completedEventIds.slice() : [];
    state.crisisQueueOrder = Array.isArray(snap.crisisQueueOrder) ? snap.crisisQueueOrder.slice() : [];
    state.zonePath = Array.isArray(snap.zonePath) && snap.zonePath.length ? snap.zonePath.slice() : ['counter'];
    state.actionLogs = Array.isArray(snap.actionLogs) ? snap.actionLogs.slice() : [];
    state.miniGameResults = Array.isArray(snap.miniGameResults) ? snap.miniGameResults.slice() : [];
    state.tutorialAnswers = (snap.tutorialResult && Array.isArray(snap.tutorialResult.answers)) ? snap.tutorialResult.answers.slice() : [];
    state.easterUnlocked = Boolean(snap.easterUnlocked);
    state.eventDeck = buildEventDeck(storeData);

    // Rebuild active queue entries referencing storeData.events
    state.activeQueue = [];
    for (const q of snap.activeQueue || []) {
      const ev = (storeData.events || []).find((e) => e.id === q.baseId);
      if (ev) {
        state.activeQueue.push({
          id: q.id,
          baseId: ev.id,
          event: ev,
          remainingSec: Math.max(4, Number(q.remainingSec || 8)),
          maxSec: Number(q.maxSec || ev.timeLimitSec || 12),
          spawnedAt: nowFn(),
        });
      }
    }
    if (state.activeQueue.length === 0) spawnNextEvent();
    state.activeEventId = null;
    if (state.activeQueue[0]) activateEvent(state.activeQueue[0].id);

    paused = false;
    setState(snap.fsmState === STATES.BOSS_FIGHT ? STATES.BOSS_FIGHT : STATES.PLAYING);
    startLoop();
    return true;
  }

  function getPublicState() {
    return {
      fsmState: state.fsmState,
      paused,
      profile: state.profile,
      store: state.store,
      tutorialNode:
        state.tutorialData && state.tutorialNodeId
          ? state.tutorialData.nodes.find((n) => n.id === state.tutorialNodeId) || null
          : null,
      elapsedSec: state.elapsedSec,
      remainingSec: state.remainingSec,
      wageTotal: Math.max(0, state.wageBase + state.wageBonus + state.wageTips + state.bossBonusWage - state.wagePenalty),
      wageBase: state.wageBase,
      wageBonus: state.wageBonus,
      wageTips: state.wageTips,
      wagePenalty: state.wagePenalty,
      combo: state.combo,
      maxCombo: state.maxCombo,
      activeQueue: state.activeQueue,
      activeEntry: getActiveEntry(),
      activeStepIndex: state.activeStepIndex,
      miniState: state.miniState,
      activeModifier: state.activeModifier,
      feverGauge: Math.round(state.feverGauge),
      feverActive: state.activeModifier === 'fever2x',
      skill: {
        ...getStoreSkillDef(),
        cooldownSec: Math.ceil(state.skillCooldownSec),
        maxCooldownSec: state.skillMaxCooldownSec,
        ready: state.skillCooldownSec <= 0 && state.fsmState === STATES.PLAYING,
      },
      bossBranch: state.bossBranch,
      bossTurnIndex: state.bossTurnIndex,
      bossTurnsWon: state.bossTurnsWon,
      bossTimerSec: state.bossTimerSec,
      easterUnlocked: state.easterUnlocked,
      pace: state.pace,
      actionCount: state.actionLogs.length,
      forecast: state.forecast,
      activeDraftCard: state.activeDraftCard,
      draftPending: state.draftPending,
      draftCards: state.draftCards,
      regularVisitsThisShift: state.regularVisitsThisShift,
    };
  }

  if (typeof document !== 'undefined' && options.autoVisibilityPause !== false) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && (state.fsmState === STATES.PLAYING || state.fsmState === STATES.BOSS_FIGHT)) {
        setPaused(true);
      }
    });
  }

  return {
    getState: getPublicState,
    setState,
    updateProfile,
    selectStore,
    setPace,
    setPerkModifiers,
    setRegularBonds,
    rollForecast,
    pickDraftCard,
    startTutorial,
    markTutorialChoicesShown,
    answerTutorial,
    skipTutorial,
    startShift,
    activateEvent,
    chooseOption,
    interactMiniGame,
    handleZoneClick,
    chooseBossCard,
    useRushSkill,
    triggerBossPokeSecret,
    step,
    setPaused,
    stopLoop,
    saveSnapshot,
    loadSnapshot,
    restoreSnapshot,
    clearSnapshot,
    buildProfilerPayload,
  };
}

if (typeof window !== 'undefined') {
  window.ALBARUSH_ENGINE_FACTORY = createGameEngine;
}
export default createGameEngine;
