#!/usr/bin/env node
/**
 * ALBARUSH (알바러시) — Chunk 6: 1,000-Run Deterministic Headless Simulator & Data Integrity QA
 * Run: node ops/qa/albarush_sim.mjs
 * Exit 0 = PASS, Exit 1 = FAIL
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  STATES,
  RIASEC_KEYS,
  MECHANIC_TYPES,
  MIN_WAGE_2026,
  createEventBus,
} from '../../albarush/core/contracts.js';
import { createGameEngine } from '../../albarush/core/engine.js';
import { computeLocalProfile } from '../../albarush/core/profiler.js';
import { scorePayload } from '../../functions/api/albarush-score.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const STORE_IDS = ['store-1', 'store-2', 'store-3', 'store-4', 'store-5', 'store-6'];

const failures = [];
function assert(cond, msg) {
  if (!cond) failures.push(msg);
}

// ---------------------------------------------------------------------------
// 1. Validate all 6 store JSONs + tutorial-gen.json
// ---------------------------------------------------------------------------
const stores = [];
const coveredMechanics = new Set(['boss_rebuttal']);

for (const id of STORE_IDS) {
  const filePath = path.join(ROOT, 'albarush', 'data', 'stores', `${id}.json`);
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  stores.push(data);

  assert(data.id === id, `${id}: id mismatch`);
  assert(typeof data.openingHook === 'string' && data.openingHook.includes('10,320'), `${id}: openingHook must mention 2026 min wage 10,320원`);
  assert(Array.isArray(data.zones) && data.zones.length === 4, `${id}: must have 4 spatial zones`);
  assert(Array.isArray(data.events) && data.events.length >= 15, `${id}: must have >= 15 events (got ${data.events?.length})`);
  assert(data.easterEgg && data.easterEgg.triggerTag && data.easterEgg.stampTitle, `${id}: missing easterEgg`);
  assert(data.bossFight && data.bossFight.branches && data.bossFight.branches.high && data.bossFight.branches.mid && data.bossFight.branches.low, `${id}: missing bossFight 3 branches`);
  assert(Array.isArray(data.bossFight.turns) && data.bossFight.turns.length === 3, `${id}: bossFight must have 3 turns`);

  const chains = data.events.filter((e) => e.type === 'chain');
  const minis = data.events.filter((e) => e.type === 'minigame');
  const quicks = data.events.filter((e) => e.type === 'quick');
  assert(chains.length >= 3, `${id}: must have >= 3 chain events`);
  assert(minis.length >= 7, `${id}: must have >= 7 minigame events`);
  assert(quicks.length >= 5, `${id}: must have >= 5 quick events`);

  for (const ev of data.events) {
    coveredMechanics.add(ev.mechanic);
    if (ev.type === 'chain') {
      assert(Array.isArray(ev.steps) && ev.steps.length === 3, `${id}/${ev.id}: chain must have 3 steps`);
      for (const [si, step] of (ev.steps || []).entries()) {
        assert(Array.isArray(step.choices) && step.choices.length >= 3, `${id}/${ev.id} step ${si}: must have >= 3 choices`);
        const stepAxes = new Set();
        for (const ch of step.choices || []) {
          assert(ch.riasec && Object.keys(ch.riasec).length > 0, `${id}/${ev.id} ${ch.id}: missing riasec`);
          assert(Array.isArray(ch.ksa) && ch.ksa.length > 0, `${id}/${ev.id} ${ch.id}: missing ksa`);
          assert(typeof ch.evidence === 'string' && ch.evidence.length >= 8, `${id}/${ev.id} ${ch.id}: missing evidence`);
          const topAx = Object.entries(ch.riasec).sort((a, b) => b[1] - a[1])[0]?.[0];
          if (topAx) stepAxes.add(topAx);
        }
        assert(stepAxes.size >= 3, `${id}/${ev.id} step ${si}: choices must span >= 3 distinct RIASEC axes (got ${[...stepAxes].join(',')})`);
      }
    } else if (ev.type === 'minigame') {
      const cfg = ev.minigameConfig || {};
      assert(cfg.riasec && Object.keys(cfg.riasec).length > 0, `${id}/${ev.id}: minigame missing riasec`);
      assert(Array.isArray(cfg.ksa) && cfg.ksa.length > 0, `${id}/${ev.id}: minigame missing ksa`);
      assert(typeof cfg.evidence === 'string' && cfg.evidence.length >= 8, `${id}/${ev.id}: minigame missing evidence`);
    } else if (ev.type === 'quick') {
      assert(Array.isArray(ev.choices) && ev.choices.length >= 3, `${id}/${ev.id}: quick must have >= 3 choices`);
      const axes = new Set();
      for (const ch of ev.choices || []) {
        assert(ch.riasec && Object.keys(ch.riasec).length > 0, `${id}/${ev.id} ${ch.id}: missing riasec`);
        assert(Array.isArray(ch.ksa) && ch.ksa.length > 0, `${id}/${ev.id} ${ch.id}: missing ksa`);
        assert(typeof ch.evidence === 'string' && ch.evidence.length >= 8, `${id}/${ev.id} ${ch.id}: missing evidence`);
        const topAx = Object.entries(ch.riasec).sort((a, b) => b[1] - a[1])[0]?.[0];
        if (topAx) axes.add(topAx);
      }
      assert(axes.size >= 3, `${id}/${ev.id}: quick choices must span >= 3 RIASEC axes`);
    }
  }
}

for (const m of MECHANIC_TYPES) {
  assert(coveredMechanics.has(m), `Mechanic "${m}" is not covered across the 6 stores`);
}

const tutPath = path.join(ROOT, 'albarush', 'data', 'tutorial-gen.json');
const tutorialData = JSON.parse(fs.readFileSync(tutPath, 'utf8'));
assert(Array.isArray(tutorialData.nodes) && tutorialData.nodes.length >= 6, 'tutorial-gen.json: must have >= 6 nodes');
for (const n of tutorialData.nodes) {
  const hasUnknown = (n.options || []).some((o) => o.unknown === true && String(o.label).includes('모르겠다'));
  assert(hasUnknown, `tutorial node ${n.id}: must include "모르겠다" option`);
}

// ---------------------------------------------------------------------------
// 2. Helper to run one full deterministic headless simulation
// ---------------------------------------------------------------------------
function simulateOneRun({ store, seed, mode = 'random', biasAxis = null, snapshotRoundTrip = false }) {
  let virtualNow = 1700000000000 + seed * 100000;
  const bus = createEventBus();
  const engine = createGameEngine(bus, {
    seed,
    useStorage: false,
    autoVisibilityPause: false,
    nowFn: () => virtualNow,
  });

  engine.selectStore(store);
  engine.startTutorial(tutorialData);

  // Answer tutorial
  let tutGuard = 0;
  while (engine.getState().fsmState === STATES.TUTORIAL && tutGuard < 15) {
    const node = engine.getState().tutorialNode;
    if (!node) break;
    virtualNow += mode === 'gaming' ? 60 : 1200;
    let pick = node.options[seed % node.options.length];
    if (mode === 'gaming' && node.trapPair) {
      pick = node.trapIndex === 1 ? node.options[0] : node.options[1];
    } else if (biasAxis) {
      const best = node.options.slice().sort((a, b) => ((b.riasec && b.riasec[biasAxis]) || 0) - ((a.riasec && a.riasec[biasAxis]) || 0))[0];
      if (best) pick = best;
    }
    engine.answerTutorial(pick.id);
    tutGuard += 1;
  }

  engine.startShift();
  let didSnapshot = false;
  let ticks = 0;

  while (engine.getState().fsmState !== STATES.RECEIPT && ticks < 3000) {
    ticks += 1;
    const dt = 0.05;
    virtualNow += mode === 'gaming' ? 40 : 50;
    engine.step(dt);

    const st = engine.getState();
    if (snapshotRoundTrip && !didSnapshot && st.elapsedSec >= 30 && st.fsmState === STATES.PLAYING) {
      const snap = engine.saveSnapshot();
      const restored = engine.restoreSnapshot(snap, store);
      assert(restored === true, `seed ${seed}: snapshot restore failed`);
      didSnapshot = true;
    }

    if (mode === 'timeout') {
      // Do nothing during PLAYING; let timeouts happen naturally, then finish boss
      if (st.fsmState === STATES.BOSS_FIGHT && ticks % 40 === 0) {
        const turn = store.bossFight.turns[st.bossTurnIndex];
        if (turn) engine.chooseBossCard(turn.cards[0].id);
      }
      continue;
    }

    if (st.fsmState === STATES.PLAYING && st.activeEntry) {
      const ev = st.activeEntry.event;
      const ms = st.miniState;
      const actEvery = mode === 'gaming' ? 2 : 12;
      if (ticks % actEvery !== 0) continue;

      if (ev.type === 'minigame' && ms) {
        switch (ms.mechanic) {
          case 'reaction_catch':
          case 'rhythm_combo':
            if (ms.cursor >= 0.30 && ms.cursor <= 0.70) engine.interactMiniGame('tap');
            break;
          case 'physics_balance':
            engine.interactMiniGame(ms.pos > 0.5 ? 'left' : 'right');
            break;
          case 'anomaly_spot':
            engine.interactMiniGame('cell', { index: ms.anomalyIndex });
            break;
          case 'order_memory':
            if (ms.revealSec <= 0) engine.interactMiniGame('symbol', { symbol: ms.sequence[ms.input.length] });
            break;
          case 'swipe_sort':
            if (ms.items[ms.index]) engine.interactMiniGame(ms.items[ms.index].side);
            break;
          case 'emotion_cue': {
            const cIdx = ms.options.findIndex((o) => o.correct);
            engine.interactMiniGame('opt', { index: cIdx >= 0 ? cIdx : 0 });
            break;
          }
          case 'pos_math':
            engine.interactMiniGame('ans', { index: ms.answerIndex });
            break;
          case 'multi_gauge':
            engine.interactMiniGame(ms.vals[0] < 0.7 ? 'pump' : 'vent', { gaugeIndex: 0 });
            engine.interactMiniGame(ms.vals[1] < 0.7 ? 'pump' : 'vent', { gaugeIndex: 1 });
            break;
          case 'spatial_move':
            engine.interactMiniGame('zone', { zoneId: ms.route[ms.step] });
            break;
        }
      } else {
        const stepObj = ev.type === 'chain' && Array.isArray(ev.steps) ? ev.steps[st.activeStepIndex] : ev;
        const choices = (stepObj && stepObj.choices) || [];
        if (choices.length > 0) {
          let chosen = choices[(seed + ticks) % choices.length];
          if (biasAxis) {
            chosen = choices
              .slice()
              .sort((a, b) => ((b.riasec && b.riasec[biasAxis]) || 0) - ((a.riasec && a.riasec[biasAxis]) || 0))[0];
          }
          engine.chooseOption(chosen.id);
        }
      }
    } else if (st.fsmState === STATES.BOSS_FIGHT && ticks % 20 === 0) {
      const turn = store.bossFight.turns[st.bossTurnIndex];
      if (turn) {
        let card = turn.cards[(seed + st.bossTurnIndex) % turn.cards.length];
        if (biasAxis) {
          card = turn.cards
            .slice()
            .sort((a, b) => ((b.riasec && b.riasec[biasAxis]) || 0) - ((a.riasec && a.riasec[biasAxis]) || 0))[0];
        }
        engine.chooseBossCard(card.id);
      }
    }
  }

  assert(engine.getState().fsmState === STATES.RECEIPT, `seed ${seed} (${mode}): deadlock — did not reach RECEIPT`);
  const payload = engine.buildProfilerPayload();
  const profiled = computeLocalProfile(payload, { skipStorage: true, localPlaySeq: 1 });

  // Validate 0 NaN & 0 zero-score locks
  const scores = profiled.adminTelemetry.riasecScores;
  let scoreSum = 0;
  for (const k of RIASEC_KEYS) {
    assert(Number.isFinite(scores[k]) && scores[k] >= 0 && scores[k] <= 100, `seed ${seed}: invalid score ${k}=${scores[k]}`);
    scoreSum += scores[k];
  }
  assert(scoreSum > 0, `seed ${seed}: zero-score lock`);
  assert(Number.isFinite(profiled.userReceipt.wage.actualEarned), `seed ${seed}: NaN actualEarned`);
  assert(profiled.userReceipt.wage.minWage2026 === MIN_WAGE_2026, `seed ${seed}: minWage2026 mismatch`);
  assert(profiled.userReceipt.playEvidence.length >= 2, `seed ${seed}: < 2 play evidence lines`);
  assert(typeof profiled.adminTelemetry.selected_pace === 'string', `seed ${seed}: missing selected_pace`);
  assert(profiled.adminTelemetry.age_band_signals && typeof profiled.adminTelemetry.age_band_signals.pace === 'string', `seed ${seed}: missing age_band_signals.pace`);

  return { payload, profiled, state: engine.getState() };
}

// ---------------------------------------------------------------------------
// 3. Execute 1,000 simulated runs across all 6 stores & scenarios
// ---------------------------------------------------------------------------
const TOTAL_RUNS = 1000;
const bossBranchesSeen = new Set();
let feverCount = 0;

for (let i = 0; i < TOTAL_RUNS; i++) {
  const store = stores[i % stores.length];
  let mode = 'random';
  if (i % 25 === 0) mode = 'timeout';
  const snapshotRoundTrip = i % 20 === 0;
  const res = simulateOneRun({ store, seed: i + 1, mode, snapshotRoundTrip });
  bossBranchesSeen.add(res.state.bossBranch);
  if (res.state.maxCombo >= 4) feverCount += 1;
}

assert(bossBranchesSeen.has('high') && bossBranchesSeen.has('low'), `Expected high & low boss branches across 1,000 runs (saw: ${[...bossBranchesSeen].join(',')})`);

// ---------------------------------------------------------------------------
// 4. R-biased bot vs S-biased bot must produce distinct top Holland codes
// ---------------------------------------------------------------------------
const rBot = simulateOneRun({ store: stores[0], seed: 9001, mode: 'random', biasAxis: 'R' });
const sBot = simulateOneRun({ store: stores[3], seed: 9002, mode: 'random', biasAxis: 'S' });
assert(
  rBot.profiled.userReceipt.hollandCode[0] === 'R',
  `R-biased bot expected top axis R, got ${rBot.profiled.userReceipt.hollandCode}`
);
assert(
  sBot.profiled.userReceipt.hollandCode[0] === 'S',
  `S-biased bot expected top axis S, got ${sBot.profiled.userReceipt.hollandCode}`
);
assert(
  rBot.profiled.userReceipt.hollandCode !== sBot.profiled.userReceipt.hollandCode,
  'R-biased bot and S-biased bot produced identical Holland codes'
);

// ---------------------------------------------------------------------------
// 5. Anti-gaming filter (<150ms rapid clicks + contradiction) -> GAMING_SUSPECT
// ---------------------------------------------------------------------------
const gamingRun = simulateOneRun({ store: stores[1], seed: 9999, mode: 'gaming' });
assert(
  gamingRun.profiled.adminTelemetry.authenticity_grade === 'GAMING_SUSPECT',
  `Gaming bot expected GAMING_SUSPECT, got ${gamingRun.profiled.adminTelemetry.authenticity_grade}`
);

// ---------------------------------------------------------------------------
// 6. Server-side scoring function (functions/api/albarush-score.js) check
// ---------------------------------------------------------------------------
const serverScored = scorePayload(rBot.payload);
assert(serverScored.ok === true && serverScored.userReceipt.hollandCode[0] === 'R', 'Server scorePayload failed R-bot parity');

if (failures.length > 0) {
  console.error(`ALBARUSH SIM FAILED (${failures.length} errors):`);
  for (const f of failures.slice(0, 20)) console.error('  -', f);
  process.exit(1);
}

console.log(
  `ALBARUSH SIM PASS: ${TOTAL_RUNS} runs across 6 stores (0 NaN, 0 deadlocks, 0 zero-score locks) | ` +
    `Mechanics=${coveredMechanics.size}/12 | BossBranches=${[...bossBranchesSeen].join(',')} | ` +
    `R-bot=${rBot.profiled.userReceipt.hollandCode} vs S-bot=${sBot.profiled.userReceipt.hollandCode} | ` +
    `GamingFilter=${gamingRun.profiled.adminTelemetry.authenticity_grade} | FeverRuns=${feverCount}`
);
