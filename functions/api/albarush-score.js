// /api/albarush-score — ALBARUSH (알바러시) 서버 측 RIASEC/KSA 가중 채점 & 비식별 플레이 텔레메트리
//
// 역할:
//   - 클라이언트에서 넘어온 플레이 행동 로그(선택지 벡터, 미니게임 정확도, 동선, 반응 속도)에
//     서버 측 정규화 가중치를 적용해 6축 RIASEC·KSA·진정성 등급을 산출한다.
//   - 환경변수 SUPABASE_URL · SUPABASE_SERVICE_ROLE_KEY 가 설정된 경우에만
//     albarush_plays 테이블에 비식별 집계(개인정보 0)를 기록한다.
//   - 환경변수가 없거나 DB 호출이 실패해도 채점 JSON을 정상 반환한다.
//   - 헌법 제3조 준수: 개인정보 입력 없음, cache-control: no-store, 하드코딩 키 0.

const RIASEC_KEYS = ['R', 'I', 'A', 'S', 'E', 'C'];
const MIN_WAGE_2026 = 10320;
const RIASEC_LABELS = {
  R: { code: 'R', ko: '현장형', desc: '직접 만지고 고치고 조립할 때 에너지가 오르는 타입' },
  I: { code: 'I', ko: '탐구형', desc: '구조를 파헤치고 단서를 맞춰 답을 찾을 때 몰입하는 타입' },
  A: { code: 'A', ko: '예술형', desc: '색감·분위기·재치 있는 표현으로 판을 바꿀 때 빛나는 타입' },
  S: { code: 'S', ko: '사회형', desc: '사람의 표정과 마음을 읽고 편안하게 도울 때 보람을 느끼는 타입' },
  E: { code: 'E', ko: '진취형', desc: '분위기를 끌고 거래와 협상으로 성과를 낼 때 신나는 타입' },
  C: { code: 'C', ko: '관습형', desc: '기준과 숫자를 빈틈없이 맞추고 질서를 세울 때 안심하는 타입' },
};

// Server-side IP moat: hidden axis calibration weights (subtle rebalancing per signal type)
const SERVER_WEIGHTS = {
  choice: 1.08,
  minigame: 0.94,
  boss: 6.5,
  tutorial: 0.4,
};

function safeNum(v, fb = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fb;
}

function jsonResp(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-robots-tag': 'noindex, nofollow',
    },
  });
}

function computePathEfficiency(zonePath = [], zones = []) {
  if (!Array.isArray(zonePath) || zonePath.length < 2) return 0.78;
  const map = new Map();
  for (const z of zones || []) {
    if (z && z.id) map.set(z.id, { x: safeNum(z.x, 0.5), y: safeNum(z.y, 0.5) });
  }
  let dist = 0;
  let moves = 0;
  for (let i = 1; i < zonePath.length; i++) {
    const a = map.get(zonePath[i - 1]) || { x: 0.5, y: 0.5 };
    const b = map.get(zonePath[i]) || { x: 0.5, y: 0.5 };
    dist += Math.hypot(b.x - a.x, b.y - a.y);
    moves += 1;
  }
  if (!moves) return 0.78;
  const eff = 1 - Math.max(0, Math.min(1, ((dist / moves) - 0.25) / 0.75));
  return Math.round(Math.max(0.2, Math.min(1, eff)) * 100) / 100;
}

export function scorePayload(payload = {}) {
  const actionLogs = Array.isArray(payload.actionLogs) ? payload.actionLogs.slice(0, 80) : [];
  const miniGameResults = Array.isArray(payload.miniGameResults) ? payload.miniGameResults.slice(0, 30) : [];
  const tutorialResult = payload.tutorialResult || null;
  const bossOutcome = payload.bossOutcome || null;
  const storeMeta = payload.storeMeta || {};

  const raw = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  const ksaTally = new Map();
  const evidencePool = [];

  if (tutorialResult && Array.isArray(tutorialResult.answers)) {
    for (const a of tutorialResult.answers.slice(0, 12)) {
      if (!a || a.unknown || !a.riasec) continue;
      for (const k of RIASEC_KEYS) {
        raw[k] += safeNum(a.riasec[k], 0) * SERVER_WEIGHTS.tutorial;
      }
    }
  }

  let rapidClickCount = 0;
  let totalMs = 0;
  let totalChars = 0;
  const reactionMs = [];
  const decisionGapMs = [];

  for (let i = 0; i < actionLogs.length; i++) {
    const log = actionLogs[i];
    if (!log) continue;
    const rMs = Math.max(0, safeNum(log.reactionMs, 0));
    reactionMs.push(rMs);
    if (!log.timedOut && rMs > 0 && rMs < 150) rapidClickCount += 1;
    if (!log.timedOut && rMs > 0) {
      totalMs += rMs;
      totalChars += Math.max(8, safeNum(log.promptChars, 24));
    }
    if (i > 0) {
      decisionGapMs.push(Math.max(0, safeNum(log.ts, 0) - safeNum(actionLogs[i - 1].ts, 0)));
    }
    const speedFactor = log.timedOut ? 0.25 : (rMs >= 220 && rMs <= 6500 ? 1.12 : 0.94);
    const comboBoost = 1 + Math.min(0.25, safeNum(log.comboAtAction, 0) * 0.03);
    for (const k of RIASEC_KEYS) {
      raw[k] += safeNum(log.riasec && log.riasec[k], 0) * SERVER_WEIGHTS.choice * speedFactor * comboBoost;
    }
    if (Array.isArray(log.ksa)) {
      for (const tag of log.ksa.slice(0, 6)) {
        if (tag) ksaTally.set(String(tag).slice(0, 24), (ksaTally.get(String(tag).slice(0, 24)) || 0) + (log.success ? 2 : 1));
      }
    }
    if (log.evidence && !log.timedOut) {
      evidencePool.push({ text: String(log.evidence).slice(0, 120), weight: (log.success ? 2 : 1) + safeNum(log.comboAtAction, 0) * 0.2 });
    }
  }

  for (const mg of miniGameResults) {
    if (!mg) continue;
    const accFactor = 0.4 + Math.max(0, Math.min(1, safeNum(mg.accuracy, 0))) * 0.9;
    for (const k of RIASEC_KEYS) {
      raw[k] += safeNum(mg.riasec && mg.riasec[k], 0) * SERVER_WEIGHTS.minigame * accFactor;
    }
    if (Array.isArray(mg.ksa)) {
      for (const tag of mg.ksa.slice(0, 6)) {
        if (tag) ksaTally.set(String(tag).slice(0, 24), (ksaTally.get(String(tag).slice(0, 24)) || 0) + (mg.success ? 2 : 1));
      }
    }
    if (mg.evidence && mg.success) {
      evidencePool.push({ text: String(mg.evidence).slice(0, 120), weight: 2.5 });
    }
  }

  if (bossOutcome && Array.isArray(bossOutcome.rebuttalAxes)) {
    for (const ax of bossOutcome.rebuttalAxes.slice(0, 3)) {
      if (RIASEC_KEYS.includes(ax)) raw[ax] += SERVER_WEIGHTS.boss;
    }
  }

  const pathEfficiency = computePathEfficiency(payload.zonePath, storeMeta.zones);
  if (pathEfficiency >= 0.72) {
    raw.C += 3.5;
    raw.R += 2.5;
  }

  const rawTotal = RIASEC_KEYS.reduce((s, k) => s + Math.max(0, raw[k]), 0);
  const scores = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  if (rawTotal <= 0.001) {
    const primary = RIASEC_KEYS.includes(storeMeta.primaryAxis) ? storeMeta.primaryAxis : 'R';
    for (const k of RIASEC_KEYS) scores[k] = k === primary ? 38 : 24;
  } else {
    const maxRaw = Math.max(...RIASEC_KEYS.map((k) => Math.max(0, raw[k])), 1);
    for (const k of RIASEC_KEYS) {
      const norm = Math.max(0, raw[k]) / maxRaw;
      const val = Math.round(18 + norm * 74 + Math.min(4, (raw[k] / rawTotal) * 12));
      scores[k] = Math.max(0, Math.min(100, val));
    }
  }

  const ranks = RIASEC_KEYS.slice().sort((a, b) => {
    if (scores[b] !== scores[a]) return scores[b] - scores[a];
    if (raw[b] !== raw[a]) return raw[b] - raw[a];
    return RIASEC_KEYS.indexOf(a) - RIASEC_KEYS.indexOf(b);
  });

  const hollandCode = ranks.slice(0, 3).join('');
  const fullKsa = [...ksaTally.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);

  const seen = new Set();
  const topEvidence = evidencePool
    .sort((a, b) => b.weight - a.weight)
    .filter((e) => !seen.has(e.text) && seen.add(e.text))
    .slice(0, 3)
    .map((e) => e.text);
  if (topEvidence.length < 2) {
    topEvidence.push('105초 알바 러시 동안 중도 포기 없이 끝까지 매장을 지켰다');
    if (topEvidence.length < 2) topEvidence.push('사장님과의 정산 대결에서 2026 최저시급 기준을 확인했다');
  }

  const elapsedSec = Math.max(30, safeNum(payload.elapsedSec, 105));
  const virtualHours = Math.round((elapsedSec / 60) * 100) / 100;
  const minWageBaseline = Math.round(MIN_WAGE_2026 * virtualHours);
  const wageBase = Math.max(minWageBaseline, Math.round(safeNum(payload.wageBase, minWageBaseline)));
  const wageBonus = Math.max(0, Math.round(safeNum(payload.wageBonus, 0)));
  const wageTips = Math.max(0, Math.round(safeNum(payload.wageTips, 0)));
  const wagePenalty = Math.max(0, Math.round(safeNum(payload.wagePenalty, 0)));
  const bossBonus = Math.max(0, Math.round(safeNum(bossOutcome && bossOutcome.bonusWage, 0)));
  const actualEarned = Math.max(0, wageBase + wageBonus + wageTips + bossBonus - wagePenalty);

  const readTimePerChar = totalChars > 0 ? Math.round((totalMs / totalChars) * 10) / 10 : 0;
  let contradictionScore = 0;
  if (tutorialResult && Array.isArray(tutorialResult.answers)) {
    const traps = tutorialResult.answers.filter((a) => a && a.trapCode);
    if (traps.length >= 2 && traps[0].trapCode !== traps[1].trapCode) contradictionScore += 0.35;
  }
  if (actionLogs.length >= 4 && rapidClickCount >= Math.ceil(actionLogs.length * 0.45)) contradictionScore += 0.45;
  if (readTimePerChar > 0 && readTimePerChar < 8) contradictionScore += 0.35;
  contradictionScore = Math.round(Math.min(1, contradictionScore) * 100) / 100;

  const localPlaySeq = Math.max(1, safeNum(payload.localPlaySeq, 1));
  const avgReact = reactionMs.length ? reactionMs.reduce((a, b) => a + b, 0) / reactionMs.length : 1200;
  const incognitoRepeatSuspected = localPlaySeq === 1 && actionLogs.length >= 6 && avgReact < 320 && rapidClickCount >= 2;
  let grade = 'CLEAN';
  if (contradictionScore >= 0.55 || rapidClickCount >= 3 || (readTimePerChar > 0 && readTimePerChar < 8)) {
    grade = 'GAMING_SUSPECT';
  } else if (localPlaySeq > 1 || incognitoRepeatSuspected) {
    grade = 'REPEAT';
  }

  const pace = String(payload.pace || 'normal');
  const paceHistory = Array.isArray(payload.paceHistory) ? payload.paceHistory.slice(0, 20) : [];
  const commuteItem = Number(payload.commuteItem ?? 0);
  let tutSignal = null;
  if (tutorialResult && Array.isArray(tutorialResult.answers)) {
    const tally = {};
    for (const a of tutorialResult.answers) {
      if (a && a.ageHint) tally[a.ageHint] = (tally[a.ageHint] || 0) + 1;
    }
    const top = Object.entries(tally).sort((a, b) => b[1] - a[1])[0];
    if (top) tutSignal = top[0];
  }
  const validReact = reactionMs.filter((n) => n >= 200 && n <= 15000);
  const avgReactClean = validReact.length ? Math.round(validReact.reduce((a, b) => a + b, 0) / validReact.length) : null;
  const reactSignal = avgReactClean == null ? null : avgReactClean < 1150 ? '20s' : avgReactClean <= 2100 ? '30s' : '40s+';
  const loweredMidShift = paceHistory.some((h) => h && h.pace === 'relaxed' && h.phase === 'PLAYING');
  const paceSignal = pace === 'relaxed' || loweredMidShift ? '40s+' : pace === 'rush' ? '20s' : '30s';
  const itemSignal = commuteItem === 1 ? '30s' : commuteItem === 3 ? '10s' : '20s';
  const w = { '10s': 0, '20s': 0, '30s': 0, '40s+': 0 };
  if (tutSignal && w[tutSignal] != null) w[tutSignal] += 0.40;
  if (reactSignal && w[reactSignal] != null) w[reactSignal] += 0.25;
  if (w[paceSignal] != null) w[paceSignal] += 0.20;
  if (w[itemSignal] != null) w[itemSignal] += 0.15;
  const rankedAge = Object.entries(w).sort((a, b) => b[1] - a[1]);
  const ageBand = rankedAge[0][1] > 0 ? rankedAge[0][0] : 'unknown';
  const ageConfidence = rankedAge[0][1] >= 0.60 ? 'high' : rankedAge[0][1] >= 0.35 ? 'medium' : 'low';
  const paceKo = pace === 'relaxed' ? '여유' : pace === 'rush' ? '빠름' : '보통';
  const ageSummary = `추정 ${ageBand} (신뢰도 ${ageConfidence}) · 진행속도 ${paceKo}${loweredMidShift ? '(중도 하향)' : ''} · 튜토리얼 ${tutSignal || '미응답'} · 평균 반응 ${avgReactClean != null ? avgReactClean + 'ms' : '-'} · 소지품 ${itemSignal}`;

  const topInfo = RIASEC_LABELS[ranks[0]] || RIASEC_LABELS.R;
  const secInfo = RIASEC_LABELS[ranks[1]] || RIASEC_LABELS.C;

  return {
    ok: true,
    userReceipt: {
      disclaimer:
        '본 정산서와 유형 요약은 알바러시(ALBARUSH) 플레이 행동 기반의 비공식 체험 리포트이며, 공식 직업심리검사나 법적 임금 산정서가 아닙니다.',
      hollandCode,
      riasecProfile: { ...scores },
      riasecRanks: ranks.slice(),
      primaryLabel: `${topInfo.ko}(${topInfo.code}) · ${secInfo.ko}(${secInfo.code})`,
      primaryDesc: topInfo.desc,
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
    adminTelemetry: {
      riasecScores: scores,
      riasecRanks: ranks,
      fullKsa,
      selected_pace: pace,
      pace_history: paceHistory,
      age_band_est: ageBand,
      age_band_confidence: ageConfidence,
      age_band_signals: {
        tutorial: tutSignal || 'none',
        reaction_ms: reactSignal || 'none',
        avg_reaction_ms: avgReactClean,
        pace: paceSignal,
        selected_pace: pace,
        lowered_mid_shift: loweredMidShift,
        commute_item: itemSignal,
      },
      age_band_summary: ageSummary,
      crisis_queue_order: Array.isArray(payload.crisisQueueOrder) ? payload.crisisQueueOrder.slice(0, 40) : [],
      path_efficiency_score: pathEfficiency,
      decision_gap_ms: decisionGapMs,
      reaction_ms: reactionMs,
      local_play_seq: localPlaySeq,
      device_fp_hash: String(payload.deviceFpHash || '').slice(0, 16),
      contradiction_score: contradictionScore,
      read_time_per_char_ms: readTimePerChar,
      rapid_click_count: rapidClickCount,
      score_jump_anomaly: false,
      incognito_repeat_suspected: incognitoRepeatSuspected,
      authenticity_grade: grade,
    },
  };
}

async function persistOptionalSupabase(env, payload, scored) {
  const url = env && env.SUPABASE_URL;
  const key = env && env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  try {
    await fetch(`${String(url).replace(/\/+$/, '')}/rest/v1/albarush_plays`, {
      method: 'POST',
      headers: {
        apikey: key,
        authorization: `Bearer ${key}`,
        'content-type': 'application/json',
        prefer: 'return=minimal',
      },
      body: JSON.stringify({
        store_id: String(payload.storeId || '').slice(0, 24),
        holland_code: scored.userReceipt.hollandCode,
        riasec_scores: scored.adminTelemetry.riasecScores,
        authenticity_grade: scored.adminTelemetry.authenticity_grade,
        actual_earned: scored.userReceipt.wage.actualEarned,
        device_fp_hash: scored.adminTelemetry.device_fp_hash,
      }),
    });
  } catch {
    /* optional persistence never blocks scoring */
  }
}

export async function onRequestPost(context) {
  try {
    const rawText = await context.request.text();
    if (rawText.length > 65536) {
      return jsonResp({ ok: false, error: 'payload_too_large' }, 413);
    }
    const payload = JSON.parse(rawText || '{}');
    const scored = scorePayload(payload);
    await persistOptionalSupabase(context.env, payload, scored);
    return jsonResp(scored, 200);
  } catch {
    return jsonResp({ ok: false, error: 'invalid_json' }, 400);
  }
}
