/**
 * ALBARUSH (알바러시) — Chunk 4: Composite RIASEC/KSA Profiler & 4-Layer Anti-Gaming Filter
 * Dual output: Lightweight User Receipt vs Admin-Only Full Telemetry (jc-sync-session admin:true).
 * Tries POST /api/albarush-score (server-side IP moat) and falls back cleanly to local calculation.
 */

import {
  RIASEC_KEYS,
  RIASEC_LABELS,
  MIN_WAGE_2026,
  SHIFT_SECONDS,
  VIRTUAL_HOURS_PER_MINUTE,
  emptyRiasec,
  createAdminTelemetry,
} from './contracts.js';

const LOCAL_SEQ_KEY = 'albarush-play-seq-v1';
const LOCAL_HIST_KEY = 'albarush-prev-scores-v1';
const JC_SESSION_KEY = 'jc-sync-session';

function safeNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function fnv1aHash(str) {
  let h = 0x811c9dc5;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function getNonIdentifyingDeviceHash() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return 'headless00';
  }
  const coarse = [
    navigator.language || 'ko',
    Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Seoul',
    Math.round((window.screen ? window.screen.width : 1280) / 100) * 100,
    Math.round((window.screen ? window.screen.height : 720) / 100) * 100,
    navigator.hardwareConcurrency ? Math.min(16, navigator.hardwareConcurrency) : 4,
  ].join('|');
  return fnv1aHash(coarse);
}

export function isAdminSession() {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    const raw = window.localStorage.getItem(JC_SESSION_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.admin === true);
  } catch {
    return false;
  }
}

export function getNextLocalPlaySeq(increment = true) {
  if (typeof window === 'undefined' || !window.localStorage) return 1;
  try {
    const prev = Math.max(0, parseInt(window.localStorage.getItem(LOCAL_SEQ_KEY) || '0', 10) || 0);
    const next = increment ? prev + 1 : Math.max(1, prev);
    if (increment) window.localStorage.setItem(LOCAL_SEQ_KEY, String(next));
    return next;
  } catch {
    return 1;
  }
}

function getPreviousScores() {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_HIST_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function saveScoreSnapshot(scores) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const arr = getPreviousScores().slice(-4);
    arr.push(scores);
    window.localStorage.setItem(LOCAL_HIST_KEY, JSON.stringify(arr));
  } catch {
    /* ignore storage quota errors */
  }
}

/**
 * Compute path efficiency (0~1) from visited zones.
 * Fewer redundant back-and-forth jumps = higher efficiency.
 */
export function computePathEfficiency(zonePath = [], zones = []) {
  if (!Array.isArray(zonePath) || zonePath.length < 2) return 0.78;
  const posMap = new Map();
  for (const z of zones || []) {
    posMap.set(z.id, { x: safeNum(z.x, 0.5), y: safeNum(z.y, 0.5) });
  }
  let totalDist = 0;
  let moves = 0;
  for (let i = 1; i < zonePath.length; i++) {
    const a = posMap.get(zonePath[i - 1]) || { x: 0.5, y: 0.5 };
    const b = posMap.get(zonePath[i]) || { x: 0.5, y: 0.5 };
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    totalDist += d;
    moves += 1;
  }
  if (moves === 0) return 0.78;
  const avgDist = totalDist / moves;
  // Optimal average hop ~0.35, worst ~0.85
  const eff = 1 - Math.max(0, Math.min(1, (avgDist - 0.25) / 0.75));
  return Math.round(Math.max(0.2, Math.min(1, eff)) * 100) / 100;
}

/**
 * Combined 4-signal implicit age-band inference (admin telemetry only — never shown to users).
 * Signals: tutorial tree (0.40) + reaction speed ms (0.25) + selected/adjusted pace (0.20) + commute item (0.15).
 */
function estimateCombinedAgeBand(payload, reactionMsList = []) {
  const tutorialResult = payload.tutorialResult || null;
  const pace = String(payload.pace || 'normal');
  const paceHistory = Array.isArray(payload.paceHistory) ? payload.paceHistory : [];
  const commuteItem = Number(payload.commuteItem ?? 0);

  // 1) Tutorial signal
  const tutTally = {};
  if (tutorialResult && Array.isArray(tutorialResult.answers)) {
    for (const a of tutorialResult.answers) {
      if (a && a.ageHint) tutTally[a.ageHint] = (tutTally[a.ageHint] || 0) + 1;
    }
  }
  const tutTop = Object.entries(tutTally).sort((a, b) => b[1] - a[1])[0];
  const tutSignal = tutTop ? tutTop[0] : null;

  // 2) Reaction speed signal
  const validReact = reactionMsList.filter((n) => n >= 200 && n <= 15000);
  const avgReact = validReact.length
    ? Math.round(validReact.reduce((a, b) => a + b, 0) / validReact.length)
    : null;
  const reactSignal = avgReact == null ? null : avgReact < 1150 ? '20s' : avgReact <= 2100 ? '30s' : '40s+';

  // 3) Pace choice & mid-game pace shift signal
  const loweredMidShift = paceHistory.some((h) => h && h.pace === 'relaxed' && h.phase === 'PLAYING');
  const paceSignal = pace === 'relaxed' || loweredMidShift ? '40s+' : pace === 'rush' ? '20s' : '30s';

  // 4) Commute item signal (0:가방, 1:텀블러, 2:헤드폰, 3:스케이트)
  const itemSignal = commuteItem === 1 ? '30s' : commuteItem === 3 ? '10s' : '20s';

  const weights = { '10s': 0, '20s': 0, '30s': 0, '40s+': 0 };
  const addW = (band, w) => { if (band && weights[band] != null) weights[band] += w; };
  addW(tutSignal, 0.40);
  addW(reactSignal, 0.25);
  addW(paceSignal, 0.20);
  addW(itemSignal, 0.15);

  const ranked = Object.entries(weights).sort((a, b) => b[1] - a[1]);
  const bestBand = ranked[0][1] > 0 ? ranked[0][0] : 'unknown';
  const topWeight = ranked[0][1];
  const confidence = topWeight >= 0.60 ? 'high' : topWeight >= 0.35 ? 'medium' : 'low';
  const paceKo = pace === 'relaxed' ? '여유' : pace === 'rush' ? '빠름' : '보통';
  const summary = `추정 ${bestBand} (신뢰도 ${confidence}) · 진행속도 ${paceKo}${loweredMidShift ? '(중도 하향)' : ''} · 튜토리얼 ${tutSignal || '미응답'} · 평균 반응 ${avgReact != null ? avgReact + 'ms' : '-'} · 소지품 ${itemSignal}`;

  return {
    est: bestBand,
    confidence,
    summary,
    signals: {
      tutorial: tutSignal || 'none',
      reaction_ms: reactSignal || 'none',
      avg_reaction_ms: avgReact,
      pace: paceSignal,
      selected_pace: pace,
      lowered_mid_shift: loweredMidShift,
      commute_item: itemSignal,
    },
  };
}

/**
 * 4-Layer Repeat & Gaming Detection Filter (pure deterministic logic).
 */
export function evaluateAuthenticity(payload, computedScores, opts = {}) {
  const actionLogs = Array.isArray(payload.actionLogs) ? payload.actionLogs : [];
  const tutorialResult = payload.tutorialResult || null;
  const localPlaySeq = safeNum(opts.localPlaySeq, 1);
  const prevScoresList = Array.isArray(opts.previousScores) ? opts.previousScores : [];

  // Layer 1: Rapid click (<150ms) & read_time_per_char anomaly
  let rapidClickCount = 0;
  let totalMs = 0;
  let totalChars = 0;
  const reactionMsList = [];
  const decisionGapMs = [];
  for (let i = 0; i < actionLogs.length; i++) {
    const log = actionLogs[i];
    const rMs = Math.max(0, safeNum(log.reactionMs, 0));
    reactionMsList.push(rMs);
    if (!log.timedOut && rMs > 0 && rMs < 150) {
      rapidClickCount += 1;
    }
    if (!log.timedOut && rMs > 0) {
      totalMs += rMs;
      totalChars += Math.max(8, safeNum(log.promptChars, 24));
    }
    if (i > 0) {
      const gap = Math.max(0, safeNum(log.ts, 0) - safeNum(actionLogs[i - 1].ts, 0));
      decisionGapMs.push(gap);
    }
  }
  const readTimePerChar = totalChars > 0 ? Math.round((totalMs / totalChars) * 10) / 10 : 0;

  // Layer 2: Contradiction score (tutorial consistency trap + framing flip + erratic variance)
  let contradictionScore = 0;
  if (tutorialResult && Array.isArray(tutorialResult.answers)) {
    const traps = tutorialResult.answers.filter((a) => a && a.trapCode);
    if (traps.length >= 2 && traps[0].trapCode !== traps[1].trapCode) {
      contradictionScore += 0.35;
    }
    const frames = tutorialResult.answers.filter((a) => a && a.riskChoice);
    if (frames.length >= 2 && frames[0].riskChoice !== frames[1].riskChoice) {
      contradictionScore += 0.15; // normal prospect-theory shift is mild
    }
    const rapidTut = tutorialResult.answers.filter((a) => a && safeNum(a.reactionMs, 500) < 150).length;
    if (rapidTut >= 2) contradictionScore += 0.35;
  }
  if (actionLogs.length >= 4 && rapidClickCount >= Math.ceil(actionLogs.length * 0.45)) {
    contradictionScore += 0.45;
  }
  if (readTimePerChar > 0 && readTimePerChar < 8) {
    contradictionScore += 0.35;
  }
  contradictionScore = Math.round(Math.min(1, contradictionScore) * 100) / 100;

  // Layer 3: Score jump anomaly vs previous local plays
  let scoreJumpAnomaly = false;
  if (prevScoresList.length > 0) {
    const prev = prevScoresList[prevScoresList.length - 1];
    let maxDiff = 0;
    for (const k of RIASEC_KEYS) {
      maxDiff = Math.max(maxDiff, Math.abs(safeNum(computedScores[k]) - safeNum(prev[k])));
    }
    if (maxDiff >= 48) scoreJumpAnomaly = true;
  }

  // Layer 4: Incognito repeat suspicion (first local_play_seq but unrealistically fast & accurate)
  const avgReaction = reactionMsList.length
    ? reactionMsList.reduce((a, b) => a + b, 0) / reactionMsList.length
    : 1200;
  const incognitoRepeatSuspected =
    localPlaySeq === 1 &&
    actionLogs.length >= 6 &&
    avgReaction < 320 &&
    rapidClickCount >= 2;

  let grade = 'CLEAN';
  if (
    contradictionScore >= 0.55 ||
    rapidClickCount >= 3 ||
    (readTimePerChar > 0 && readTimePerChar < 8) ||
    scoreJumpAnomaly
  ) {
    grade = 'GAMING_SUSPECT';
  } else if (localPlaySeq > 1 || incognitoRepeatSuspected) {
    grade = 'REPEAT';
  }

  return {
    reaction_ms: reactionMsList,
    decision_gap_ms: decisionGapMs,
    local_play_seq: localPlaySeq,
    device_fp_hash: opts.deviceFpHash || getNonIdentifyingDeviceHash(),
    contradiction_score: contradictionScore,
    read_time_per_char_ms: readTimePerChar,
    rapid_click_count: rapidClickCount,
    score_jump_anomaly: scoreJumpAnomaly,
    incognito_repeat_suspected: incognitoRepeatSuspected,
    authenticity_grade: grade,
  };
}

/**
 * Local canonical scoring engine (also mirrored by functions/api/albarush-score.js).
 */
export function computeLocalProfile(payload = {}, opts = {}) {
  const actionLogs = Array.isArray(payload.actionLogs) ? payload.actionLogs : [];
  const miniGameResults = Array.isArray(payload.miniGameResults) ? payload.miniGameResults : [];
  const tutorialResult = payload.tutorialResult || null;
  const bossOutcome = payload.bossOutcome || null;
  const storeMeta = payload.storeMeta || {};

  const raw = emptyRiasec();
  const ksaTally = new Map();
  const evidencePool = [];

  // 1) Tutorial mild prior (capped so gameplay dominates)
  if (tutorialResult && Array.isArray(tutorialResult.answers)) {
    for (const ans of tutorialResult.answers) {
      if (!ans || ans.unknown || !ans.riasec) continue;
      for (const k of RIASEC_KEYS) {
        raw[k] += safeNum(ans.riasec[k], 0) * 0.45;
      }
    }
  }

  // 2) Action choices (primary signal)
  for (const log of actionLogs) {
    if (!log) continue;
    const speedFactor = log.timedOut ? 0.25 : (log.reactionMs >= 220 && log.reactionMs <= 6500 ? 1.1 : 0.95);
    const comboBoost = 1 + Math.min(0.25, safeNum(log.comboAtAction, 0) * 0.03);
    for (const k of RIASEC_KEYS) {
      raw[k] += safeNum(log.riasec && log.riasec[k], 0) * speedFactor * comboBoost;
    }
    if (Array.isArray(log.ksa)) {
      for (const tag of log.ksa) {
        if (tag) ksaTally.set(tag, (ksaTally.get(tag) || 0) + (log.success ? 2 : 1));
      }
    }
    if (log.evidence && !log.timedOut) {
      evidencePool.push({
        text: String(log.evidence),
        weight: (log.success ? 2 : 1) + safeNum(log.comboAtAction, 0) * 0.2,
      });
    }
  }

  // 3) Mini-game performance
  for (const mg of miniGameResults) {
    if (!mg) continue;
    const accFactor = 0.4 + safeNum(mg.accuracy, 0) * 0.9;
    for (const k of RIASEC_KEYS) {
      raw[k] += safeNum(mg.riasec && mg.riasec[k], 0) * accFactor;
    }
    if (Array.isArray(mg.ksa)) {
      for (const tag of mg.ksa) {
        if (tag) ksaTally.set(tag, (ksaTally.get(tag) || 0) + (mg.success ? 2 : 1));
      }
    }
    if (mg.evidence && mg.success) {
      evidencePool.push({ text: String(mg.evidence), weight: 2.4 });
    }
  }

  // 4) Boss rebuttal bonus
  if (bossOutcome && Array.isArray(bossOutcome.rebuttalAxes)) {
    for (const ax of bossOutcome.rebuttalAxes) {
      if (RIASEC_KEYS.includes(ax)) {
        raw[ax] += 6;
      }
    }
  }

  // 5) Path efficiency & crisis queue order telemetry
  const pathEfficiency = computePathEfficiency(payload.zonePath, storeMeta.zones);
  if (pathEfficiency >= 0.72) {
    raw.C += 3.5;
    raw.R += 2.5;
  }

  // Ensure non-zero distribution even on 100% timeout runs (never NaN, never all-zero lock)
  const rawTotal = RIASEC_KEYS.reduce((s, k) => s + Math.max(0, raw[k]), 0);
  const scores = emptyRiasec();
  if (rawTotal <= 0.001) {
    const primary = RIASEC_KEYS.includes(storeMeta.primaryAxis) ? storeMeta.primaryAxis : 'R';
    for (const k of RIASEC_KEYS) {
      scores[k] = k === primary ? 38 : 24;
    }
  } else {
    const maxRaw = Math.max(...RIASEC_KEYS.map((k) => Math.max(0, raw[k])), 1);
    for (const k of RIASEC_KEYS) {
      // Map [0..maxRaw] smoothly into [18..96] so top axes stand out while keeping balanced scale
      const norm = Math.max(0, raw[k]) / maxRaw;
      const val = Math.round(18 + norm * 74 + Math.min(4, (raw[k] / (rawTotal || 1)) * 12));
      scores[k] = Math.max(0, Math.min(100, Number.isFinite(val) ? val : 20));
    }
  }

  // Deterministic rank order (tie-break by raw then primary axis then RIASEC order)
  const ranks = RIASEC_KEYS.slice().sort((a, b) => {
    if (scores[b] !== scores[a]) return scores[b] - scores[a];
    if (raw[b] !== raw[a]) return raw[b] - raw[a];
    if (a === storeMeta.primaryAxis) return -1;
    if (b === storeMeta.primaryAxis) return 1;
    return RIASEC_KEYS.indexOf(a) - RIASEC_KEYS.indexOf(b);
  });

  const hollandCode = ranks.slice(0, 3).join('');
  const fullKsa = [...ksaTally.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([tag]) => tag);

  // Deduplicate play evidence and select 2~3 concrete lines
  const seenEv = new Set();
  const topEvidence = evidencePool
    .sort((a, b) => b.weight - a.weight)
    .filter((e) => {
      if (seenEv.has(e.text)) return false;
      seenEv.add(e.text);
      return true;
    })
    .slice(0, 3)
    .map((e) => e.text);

  if (topEvidence.length < 2) {
    topEvidence.push('105초 알바 러시 동안 중도 포기 없이 끝까지 매장을 지켰다');
    if (topEvidence.length < 2) {
      topEvidence.push('사장님과의 정산 대결에서 2026 최저시급 기준을 확인했다');
    }
  }

  // 2026 Minimum Wage Comparison (1 minute = 1 virtual work hour => 105s = 1.75h => 18,060원 baseline)
  const shiftSec = Math.max(30, safeNum(payload.elapsedSec, SHIFT_SECONDS));
  const virtualHours = Math.round((shiftSec / 60) * VIRTUAL_HOURS_PER_MINUTE * 100) / 100;
  const minWageBaseline = Math.round(MIN_WAGE_2026 * virtualHours);

  const wageBase = Math.max(minWageBaseline, Math.round(safeNum(payload.wageBase, minWageBaseline)));
  const wageBonus = Math.max(0, Math.round(safeNum(payload.wageBonus, 0)));
  const wageTips = Math.max(0, Math.round(safeNum(payload.wageTips, 0)));
  const wagePenalty = Math.max(0, Math.round(safeNum(payload.wagePenalty, 0)));
  const bossBonus = Math.max(0, Math.round(safeNum(bossOutcome && bossOutcome.bonusWage, 0)));
  const actualEarned = Math.max(0, wageBase + wageBonus + wageTips + bossBonus - wagePenalty);

  // 4-Layer Anti-Gaming Filter
  const seq = opts.skipStorage ? safeNum(opts.localPlaySeq, 1) : getNextLocalPlaySeq(true);
  const prevScores = opts.skipStorage ? (opts.previousScores || []) : getPreviousScores();
  const auth = evaluateAuthenticity(payload, scores, {
    localPlaySeq: seq,
    previousScores: prevScores,
    deviceFpHash: opts.deviceFpHash,
  });
  if (!opts.skipStorage) saveScoreSnapshot(scores);

  const ageCombined = estimateCombinedAgeBand(payload, auth.reaction_ms);
  const adminTelemetry = createAdminTelemetry({
    riasecScores: scores,
    riasecRanks: ranks,
    fullKsa,
    selected_pace: String(payload.pace || 'normal'),
    pace_history: Array.isArray(payload.paceHistory) ? payload.paceHistory : [],
    age_band_est: ageCombined.est,
    age_band_confidence: ageCombined.confidence,
    age_band_signals: ageCombined.signals,
    age_band_summary: ageCombined.summary,
    crisis_queue_order: Array.isArray(payload.crisisQueueOrder) ? payload.crisisQueueOrder : [],
    path_efficiency_score: pathEfficiency,
    decision_gap_ms: auth.decision_gap_ms,
    reaction_ms: auth.reaction_ms,
    local_play_seq: auth.local_play_seq,
    device_fp_hash: auth.device_fp_hash,
    contradiction_score: auth.contradiction_score,
    read_time_per_char_ms: auth.read_time_per_char_ms,
    rapid_click_count: auth.rapid_click_count,
    score_jump_anomaly: auth.score_jump_anomaly,
    incognito_repeat_suspected: auth.incognito_repeat_suspected,
    authenticity_grade: auth.authenticity_grade,
  });

  const topAxisInfo = RIASEC_LABELS[ranks[0]] || RIASEC_LABELS.R;
  const secondAxisInfo = RIASEC_LABELS[ranks[1]] || RIASEC_LABELS.C;

  return {
    source: 'local',
    userReceipt: {
      disclaimer:
        '본 정산서와 유형 요약은 알바러시(ALBARUSH) 플레이 행동 기반의 비공식 체험 리포트이며, 공식 직업심리검사나 법적 임금 산정서가 아닙니다.',
      hollandCode,
      riasecProfile: { ...scores },
      riasecRanks: ranks.slice(),
      primaryLabel: `${topAxisInfo.ko}(${topAxisInfo.code}) · ${secondAxisInfo.ko}(${secondAxisInfo.code})`,
      primaryDesc: topAxisInfo.desc,
      topKsa: fullKsa.slice(0, 2),
      playEvidence: topEvidence,
      wage: {
        minWage2026: MIN_WAGE_2026,
        virtualHours,
        minWageBaseline,
        base: wageBase,
        bonus: wageBonus + bossBonus,
        tips: wageTips,
        penalty: wagePenalty,
        actualEarned,
        diffFromMinWage: actualEarned - minWageBaseline,
      },
      easterEgg: payload.easterUnlocked && storeMeta.easterEgg ? storeMeta.easterEgg : null,
      bossLine: (bossOutcome && bossOutcome.bossLine) || '',
    },
    adminTelemetry,
  };
}

/**
 * Primary entry: tries server-side IP moat (/api/albarush-score), falls back to local seamlessly.
 */
export async function profileShift(payload = {}, opts = {}) {
  const localResult = computeLocalProfile(payload, opts);
  if (opts.localOnly || typeof fetch !== 'function' || typeof window === 'undefined') {
    return localResult;
  }
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch('/api/albarush-score', {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        storeId: payload.storeId,
        storeMeta: {
          primaryAxis: payload.storeMeta && payload.storeMeta.primaryAxis,
          zones: payload.storeMeta && payload.storeMeta.zones,
          easterEgg: payload.storeMeta && payload.storeMeta.easterEgg,
        },
        elapsedSec: payload.elapsedSec,
        wageBase: payload.wageBase,
        wageBonus: payload.wageBonus,
        wageTips: payload.wageTips,
        wagePenalty: payload.wagePenalty,
        actionLogs: payload.actionLogs,
        miniGameResults: payload.miniGameResults,
        tutorialResult: payload.tutorialResult,
        bossOutcome: payload.bossOutcome,
        zonePath: payload.zonePath,
        crisisQueueOrder: payload.crisisQueueOrder,
        easterUnlocked: payload.easterUnlocked,
        pace: payload.pace || 'normal',
        paceHistory: payload.paceHistory || [],
        commuteItem: payload.commuteItem ?? 0,
        localPlaySeq: localResult.adminTelemetry.local_play_seq,
        deviceFpHash: localResult.adminTelemetry.device_fp_hash,
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return localResult;
    const data = await res.json();
    if (data && data.ok && data.userReceipt && data.adminTelemetry) {
      const scores = data.userReceipt.riasecProfile || data.adminTelemetry.riasecScores || localResult.userReceipt.riasecProfile;
      const ranks = data.userReceipt.riasecRanks || data.adminTelemetry.riasecRanks || localResult.userReceipt.riasecRanks;
      return {
        source: 'server',
        userReceipt: {
          ...data.userReceipt,
          riasecProfile: { ...scores },
          riasecRanks: Array.isArray(ranks) ? ranks.slice() : localResult.userReceipt.riasecRanks.slice(),
        },
        adminTelemetry: data.adminTelemetry,
      };
    }
    return localResult;
  } catch {
    return localResult;
  }
}

const exported = {
  computeLocalProfile,
  profileShift,
  evaluateAuthenticity,
  computePathEfficiency,
  isAdminSession,
  getNonIdentifyingDeviceHash,
  getNextLocalPlaySeq,
};

if (typeof window !== 'undefined') {
  window.ALBARUSH_PROFILER = exported;
}
export default exported;
