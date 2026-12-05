/**
 * ALBARUSH (알바러시) — App Assembly (Wires Chunks 0~5 strictly via EventBus)
 */

import { STATES, EVENTS, createEventBus } from './core/contracts.js';
import { createGameEngine } from './core/engine.js';
import { profileShift, isAdminSession } from './core/profiler.js';
import { audio } from './audio/chiptune.js';
import { createPixelStageRenderer, renderAvatarPreview } from './art/pixel-renderer.js';

const STORE_IDS = ['store-1', 'store-2', 'store-3', 'store-4', 'store-5', 'store-6'];
const LOGO_MAP = {
  a: '/albarush/logo-mark.svg',
  b: '/albarush/logo-concept-b.svg',
  c: '/albarush/logo-concept-c.svg',
};

const bus = createEventBus();
const engine = createGameEngine(bus);

const stores = [];
let tutorialData = null;
let renderer = null;
let stageRafId = null;
let lastStageTs = 0;
let toastTimer = null;
let lastAdminTelemetry = null;

const $ = (id) => document.getElementById(id);

function showToast(text) {
  const el = $('toastBar');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function setStoreTheme(store) {
  if (!store) return;
  document.documentElement.style.setProperty('--acc', store.accent || '#d95b2b');
  document.documentElement.style.setProperty('--acc-ink', store.accentInk || '#fffaf2');
}

function switchSection(fsmState) {
  const map = {
    [STATES.CUSTOMIZE]: 'secCustomize',
    [STATES.STREET]: 'secStreet',
    [STATES.TUTORIAL]: 'secTutorial',
    [STATES.OPENING]: 'secOpening',
    [STATES.PLAYING]: 'secPlay',
    [STATES.BOSS_FIGHT]: 'secPlay',
    [STATES.RECEIPT]: 'secReceipt',
  };
  const activeId = map[fsmState] || 'secCustomize';
  for (const id of ['secCustomize', 'secStreet', 'secTutorial', 'secOpening', 'secPlay', 'secReceipt']) {
    const el = $(id);
    if (el) el.classList.toggle('hidden', id !== activeId);
  }
  const inShift = fsmState === STATES.PLAYING || fsmState === STATES.BOSS_FIGHT;
  $('hudMetrics').classList.toggle('hidden', !inShift);
  $('pauseBtn').classList.toggle('hidden', !inShift);
  $('saveBtn').classList.toggle('hidden', !inShift);

  if (inShift) startStageLoop();
  else stopStageLoop();
}

function updateHud(st) {
  $('hudTimer').textContent = `${Math.ceil(st.remainingSec)}초`;
  $('hudWage').textContent = `${st.wageTotal.toLocaleString()}원`;
  $('hudCombo').textContent = st.activeModifier === 'fever2x' ? `${st.combo} (2배!)` : `${st.combo}`;
}

function renderStoreList() {
  const list = $('storeList');
  list.innerHTML = '';
  for (const st of stores) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ar-store-row';
    btn.dataset.storeId = st.id;
    btn.innerHTML = `
      <div>
        <p class="ar-store-title">${st.name}</p>
        <p class="ar-store-sub">${st.boss.name} (${st.boss.outfit}) · ${st.tagline}</p>
      </div>
      <span class="ar-axis-tag" style="background:${st.accent};color:${st.accentInk};">${st.primaryAxis}</span>
    `;
    btn.addEventListener('click', () => {
      audio.playSfx('tap');
      setStoreTheme(st);
      engine.selectStore(st);
      if (tutorialData && engine.getState().actionCount === 0) {
        engine.startTutorial(tutorialData);
        renderTutorialNode();
      } else {
        engine.setState(STATES.OPENING);
        renderOpening();
      }
    });
    list.appendChild(btn);
  }
}

function renderTutorialNode() {
  const st = engine.getState();
  const node = st.tutorialNode;
  if (!node) {
    renderOpening();
    return;
  }
  $('tutPrompt').textContent = node.prompt;
  const wrap = $('tutOptions');
  wrap.innerHTML = '';
  for (const opt of node.options) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-choice-btn';
    b.textContent = opt.label;
    b.addEventListener('click', () => {
      const res = engine.answerTutorial(opt.id);
      if (res && res.done) renderOpening();
      else renderTutorialNode();
    });
    wrap.appendChild(b);
  }
}

function renderOpening() {
  const st = engine.getState();
  const store = st.store;
  if (!store) return;
  $('openStoreName').textContent = store.name;
  $('openBossName').textContent = `${store.boss.name} · ${store.boss.outfit}`;
  $('openHookLine').textContent = `"${store.openingHook}"`;
}

function renderQueueStrip(st) {
  const wrap = $('queueStrip');
  wrap.innerHTML = '';
  for (const q of st.activeQueue) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-queue-btn' + (st.activeEntry && st.activeEntry.id === q.id ? ' is-active' : '');
    b.textContent = `${q.event.title} (${Math.ceil(q.remainingSec)}초)`;
    b.addEventListener('click', () => {
      audio.playSfx('tap');
      engine.activateEvent(q.id);
      renderPlayDeck();
    });
    wrap.appendChild(b);
  }
}

function renderMiniGameDeck(entry, ms) {
  const body = $('deckBody');
  body.innerHTML = '';
  if (!ms) return;

  if (ms.mechanic === 'reaction_catch' || ms.mechanic === 'rhythm_combo') {
    body.innerHTML = `
      <div class="ar-mg-track">
        <div class="ar-mg-zone"></div>
        <div id="mgCursor" class="ar-mg-cursor"></div>
      </div>
      <p style="margin:0;font-size:13px;color:var(--muted);">성공 ${ms.hits} / ${ms.targetHits} (초록 구간에 올 때 탭!)</p>
      <button type="button" id="mgTapBtn" class="ar-btn ar-btn-primary">지금 탭!</button>
    `;
    $('mgTapBtn').addEventListener('click', () => {
      engine.interactMiniGame('tap');
      renderPlayDeck();
    });
  } else if (ms.mechanic === 'physics_balance') {
    body.innerHTML = `
      <div class="ar-mg-track">
        <div class="ar-mg-zone"></div>
        <div id="mgCursor" class="ar-mg-cursor"></div>
      </div>
      <p id="mgHoldText" style="margin:0;font-size:13px;color:var(--muted);">유지 ${ms.holdSec.toFixed(1)}초 / ${ms.targetHoldSec}초</p>
      <div class="ar-mg-row">
        <button type="button" id="mgLeftBtn" class="ar-btn ar-btn-gold">왼쪽 밀기</button>
        <button type="button" id="mgRightBtn" class="ar-btn ar-btn-gold">오른쪽 밀기</button>
      </div>
    `;
    $('mgLeftBtn').addEventListener('click', () => engine.interactMiniGame('left'));
    $('mgRightBtn').addEventListener('click', () => engine.interactMiniGame('right'));
  } else if (ms.mechanic === 'anomaly_spot') {
    const grid = document.createElement('div');
    grid.className = 'ar-mg-grid';
    for (let i = 0; i < ms.gridSize; i++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'ar-mg-cell';
      cell.textContent = i === ms.anomalyIndex ? ms.anomalyIcon : ms.normalIcon;
      cell.addEventListener('click', () => {
        engine.interactMiniGame('cell', { index: i });
        renderPlayDeck();
      });
      grid.appendChild(cell);
    }
    body.appendChild(grid);
  } else if (ms.mechanic === 'order_memory') {
    const info = document.createElement('p');
    info.id = 'mgMemInfo';
    info.style.margin = '0';
    info.style.fontWeight = '800';
    info.textContent = ms.revealSec > 0 ? `기억하세요: ${ms.sequence.join(' ')}` : `입력: ${ms.input.join(' ') || '차례대로 누르세요'}`;
    body.appendChild(info);

    const row = document.createElement('div');
    row.className = 'ar-mg-row';
    const syms = ['▲', '●', '■', '◆'];
    for (const sym of syms) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-btn';
      b.textContent = sym;
      b.addEventListener('click', () => {
        engine.interactMiniGame('symbol', { symbol: sym });
        renderPlayDeck();
      });
      row.appendChild(b);
    }
    body.appendChild(row);
  } else if (ms.mechanic === 'swipe_sort') {
    const cur = ms.items[ms.index];
    body.innerHTML = `
      <div style="padding:12px;background:#141210;border:2px solid var(--gold);text-align:center;font-weight:900;font-size:17px;">
        ${cur ? cur.text : '분류 완료'}
      </div>
      <div class="ar-mg-row">
        <button type="button" id="mgSortL" class="ar-btn ar-btn-primary">${ms.leftLabel}</button>
        <button type="button" id="mgSortR" class="ar-btn ar-btn-gold">${ms.rightLabel}</button>
      </div>
    `;
    $('mgSortL').addEventListener('click', () => {
      engine.interactMiniGame('left');
      renderPlayDeck();
    });
    $('mgSortR').addEventListener('click', () => {
      engine.interactMiniGame('right');
      renderPlayDeck();
    });
  } else if (ms.mechanic === 'emotion_cue') {
    const cueP = document.createElement('p');
    cueP.style.margin = '0';
    cueP.style.color = 'var(--gold)';
    cueP.style.fontWeight = '800';
    cueP.textContent = `관찰: ${ms.cue}`;
    body.appendChild(cueP);
    ms.options.forEach((opt, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-choice-btn';
      b.textContent = opt.label;
      b.addEventListener('click', () => {
        engine.interactMiniGame('opt', { index: idx });
        renderPlayDeck();
      });
      body.appendChild(b);
    });
  } else if (ms.mechanic === 'pos_math') {
    const qP = document.createElement('p');
    qP.style.margin = '0';
    qP.style.fontWeight = '900';
    qP.style.color = 'var(--gold)';
    qP.textContent = ms.question;
    body.appendChild(qP);
    const grid = document.createElement('div');
    grid.className = 'ar-mg-row';
    ms.options.forEach((opt, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-btn';
      b.textContent = opt;
      b.addEventListener('click', () => {
        engine.interactMiniGame('ans', { index: idx });
        renderPlayDeck();
      });
      grid.appendChild(b);
    });
    body.appendChild(grid);
  } else if (ms.mechanic === 'multi_gauge') {
    ms.labels.forEach((lbl, idx) => {
      const box = document.createElement('div');
      box.className = 'ar-gauge-box';
      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;">
          <span>${lbl} (목표 55~85%)</span>
          <span id="mgVal${idx}" class="tabular">${Math.round(ms.vals[idx] * 100)}%</span>
        </div>
        <div class="ar-gauge-bar"><div id="mgBar${idx}" class="ar-gauge-fill" style="transform:scaleX(${ms.vals[idx]})"></div></div>
        <div class="ar-mg-row">
          <button type="button" class="ar-btn ar-btn-sm" data-g-pump="${idx}">올리기</button>
          <button type="button" class="ar-btn ar-btn-sm" data-g-vent="${idx}">낮추기</button>
        </div>
      `;
      body.appendChild(box);
    });
    body.querySelectorAll('[data-g-pump]').forEach((b) =>
      b.addEventListener('click', () => engine.interactMiniGame('pump', { gaugeIndex: Number(b.dataset.gPump) }))
    );
    body.querySelectorAll('[data-g-vent]').forEach((b) =>
      b.addEventListener('click', () => engine.interactMiniGame('vent', { gaugeIndex: Number(b.dataset.gVent) }))
    );
  } else if (ms.mechanic === 'spatial_move') {
    const store = engine.getState().store;
    const zLabel = (zid) => {
      const z = store && store.zones.find((it) => it.id === zid);
      return z ? z.label : zid;
    };
    const info = document.createElement('p');
    info.style.margin = '0';
    info.style.fontWeight = '800';
    info.textContent = `다음 목적지: ${zLabel(ms.route[ms.step])} (${ms.step}/${ms.route.length})`;
    body.appendChild(info);

    const grid = document.createElement('div');
    grid.className = 'ar-mg-row';
    for (const z of (store && store.zones) || []) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-btn';
      b.textContent = z.label;
      b.addEventListener('click', () => {
        engine.interactMiniGame('zone', { zoneId: z.id });
        renderPlayDeck();
      });
      grid.appendChild(b);
    }
    body.appendChild(grid);
  }
}

function renderBossDeck(st) {
  const store = st.store;
  if (!store || !store.bossFight) return;
  const branch = store.bossFight.branches[st.bossBranch] || store.bossFight.branches.mid;
  const turn = store.bossFight.turns[st.bossTurnIndex];
  $('deckTitle').textContent = `정산 대결 (${st.bossTurnIndex + 1}/3) · ${branch.title}`;
  $('deckPrompt').textContent = st.bossTurnIndex === 0 ? `"${branch.line}" — ${turn ? turn.bossPrompt : ''}` : (turn ? turn.bossPrompt : '');
  const body = $('deckBody');
  body.innerHTML = '';
  if (!turn) return;
  for (const card of turn.cards) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-choice-btn';
    b.textContent = `[${card.axis}] ${card.label}`;
    b.addEventListener('click', () => {
      engine.chooseBossCard(card.id);
      if (renderer) renderer.triggerShake(0.25);
      renderPlayDeck();
    });
    body.appendChild(b);
  }
}

function renderPlayDeck() {
  const st = engine.getState();
  updateHud(st);
  renderQueueStrip(st);

  if (st.fsmState === STATES.BOSS_FIGHT) {
    renderBossDeck(st);
    return;
  }

  const entry = st.activeEntry;
  if (!entry) {
    $('deckTitle').textContent = '다음 손님 대기 중';
    $('deckPrompt').textContent = '잠시 숨을 고르세요. 곧 다음 러시가 들어옵니다.';
    $('deckBody').innerHTML = '';
    return;
  }

  const ev = entry.event;
  if (renderer && st.store) {
    const z = st.store.zones.find((it) => it.id === ev.zone);
    if (z) renderer.setPlayerZone(z);
  }

  $('deckTitle').textContent = ev.title;

  if (ev.type === 'minigame') {
    $('deckPrompt').textContent = ev.prompt;
    renderMiniGameDeck(entry, st.miniState);
    return;
  }

  const stepObj = ev.type === 'chain' && Array.isArray(ev.steps) ? ev.steps[st.activeStepIndex] : ev;
  $('deckPrompt').textContent = stepObj ? stepObj.prompt : ev.prompt;
  const body = $('deckBody');
  body.innerHTML = '';
  for (const ch of (stepObj && stepObj.choices) || []) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-choice-btn';
    b.textContent = ch.label;
    b.addEventListener('click', () => {
      engine.chooseOption(ch.id);
      renderPlayDeck();
    });
    body.appendChild(b);
  }
}

function updateLiveMiniGameDom(st) {
  const ms = st.miniState;
  if (!ms) return;
  if (ms.mechanic === 'reaction_catch' || ms.mechanic === 'rhythm_combo' || ms.mechanic === 'physics_balance') {
    const cur = $('mgCursor');
    const track = cur && cur.parentElement;
    if (cur && track) {
      const px = Math.round(ms.cursor != null ? ms.cursor * (track.clientWidth - 14) : ms.pos * (track.clientWidth - 14));
      cur.style.transform = `translate3d(${px}px, 0, 0)`;
    }
    const hold = $('mgHoldText');
    if (hold) hold.textContent = `유지 ${ms.holdSec.toFixed(1)}초 / ${ms.targetHoldSec}초`;
  } else if (ms.mechanic === 'order_memory') {
    const info = $('mgMemInfo');
    if (info && ms.revealSec <= 0 && info.textContent.startsWith('기억')) {
      info.textContent = `입력: ${ms.input.join(' ') || '차례대로 누르세요'}`;
    }
  } else if (ms.mechanic === 'multi_gauge') {
    ms.vals.forEach((v, idx) => {
      const bar = $(`mgBar${idx}`);
      const val = $(`mgVal${idx}`);
      if (bar) bar.style.transform = `scaleX(${v.toFixed(3)})`;
      if (val) val.textContent = `${Math.round(v * 100)}%`;
    });
  }
}

async function renderReceipt(payload) {
  const profiled = await profileShift(payload);
  const rc = profiled.userReceipt;
  lastAdminTelemetry = profiled.adminTelemetry;
  const st = engine.getState();

  $('rcTitle').textContent = `${st.store ? st.store.shortName : 'ALBARUSH'} 정산서`;
  $('rcMeta').textContent = `근무자: ${st.profile.nickname} · 기준: 2026 법정 최저시급 ${rc.wage.minWage2026.toLocaleString()}원`;
  $('rcHolland').textContent = `유형 코드 ${rc.hollandCode} · ${rc.primaryLabel}`;
  $('rcHollandDesc').textContent = rc.primaryDesc;
  $('rcKsaLine').textContent = rc.topKsa.length ? `핵심 역량 태그: ${rc.topKsa.join(' · ')}` : '핵심 역량 태그: 현장 적응력';

  const evUl = $('rcEvidenceList');
  evUl.innerHTML = '';
  for (const line of rc.playEvidence) {
    const li = document.createElement('li');
    li.textContent = line;
    evUl.appendChild(li);
  }

  $('rcHours').textContent = String(rc.wage.virtualHours);
  $('rcBaseline').textContent = `${rc.wage.minWageBaseline.toLocaleString()}원`;
  $('rcBase').textContent = `${rc.wage.base.toLocaleString()}원`;
  $('rcBonus').textContent = `+${rc.wage.bonus.toLocaleString()}원`;
  $('rcTips').textContent = `+${rc.wage.tips.toLocaleString()}원`;
  $('rcPenalty').textContent = `-${rc.wage.penalty.toLocaleString()}원`;
  $('rcTotal').innerHTML = `<strong>${rc.wage.actualEarned.toLocaleString()}원</strong>`;

  if (rc.easterEgg) {
    $('rcEasterBox').classList.remove('hidden');
    $('rcEasterStamp').textContent = `히든 도장: ${rc.easterEgg.stampTitle}`;
    $('rcEasterLine').textContent = `"${rc.easterEgg.bossSecretLine}"`;
  } else {
    $('rcEasterBox').classList.add('hidden');
  }

  $('rcBossLine').textContent = rc.bossLine ? `사장님 한마디: "${rc.bossLine}"` : '';
  $('rcDisclaimer').textContent = rc.disclaimer;

  const linksWrap = $('rcWitwLinks');
  linksWrap.innerHTML = '';
  for (const lk of rc.witwLinks) {
    const a = document.createElement('a');
    a.className = 'ar-btn';
    a.href = lk.url;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = lk.label;
    linksWrap.appendChild(a);
  }

  // Admin-only drawer strictly gated by jc-sync-session admin:true
  const adminDrawer = $('adminDrawer');
  if (isAdminSession()) {
    adminDrawer.classList.remove('hidden');
    $('adminJsonPre').textContent = JSON.stringify(profiled.adminTelemetry, null, 2);
  } else {
    adminDrawer.classList.add('hidden');
  }
}

function startStageLoop() {
  stopStageLoop();
  lastStageTs = performance.now();
  const tick = (ts) => {
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastStageTs) / 1000));
    lastStageTs = ts;
    const st = engine.getState();
    if (renderer) renderer.render(st, dt, audio.getAnalyser());
    updateLiveMiniGameDom(st);
    if (st.fsmState === STATES.PLAYING || st.fsmState === STATES.BOSS_FIGHT) {
      stageRafId = requestAnimationFrame(tick);
    } else {
      stageRafId = null;
    }
  };
  stageRafId = requestAnimationFrame(tick);
}

function stopStageLoop() {
  if (stageRafId !== null) {
    cancelAnimationFrame(stageRafId);
    stageRafId = null;
  }
}

function bindEvents() {
  // EventBus subscriptions
  bus.on(EVENTS.STATE_CHANGE, ({ next }) => {
    switchSection(next);
    if (next === STATES.STREET) audio.playBgm('street');
  });

  bus.on(EVENTS.AUDIO_EVENT, ({ type, name }) => {
    if (type === 'bgm') audio.playBgm(name);
    else if (type === 'sfx') audio.playSfx(name);
  });

  bus.on(EVENTS.TOAST, ({ text }) => showToast(text));

  bus.on(EVENTS.SHIFT_TICK, (st) => updateHud(st));

  bus.on(EVENTS.EVENT_SPAWN, () => renderPlayDeck());
  bus.on(EVENTS.EVENT_ACTIVATE, () => renderPlayDeck());
  bus.on(EVENTS.BOSS_START, () => renderPlayDeck());
  bus.on(EVENTS.BOSS_TURN, () => renderPlayDeck());

  bus.on(EVENTS.ACTION_RESOLVED, ({ log }) => {
    if (renderer) {
      const sign = log.wageDelta >= 0 ? '+' : '';
      renderer.spawnPopup(0.5, 0.45, `${sign}${log.wageDelta.toLocaleString()}원`, log.wageDelta >= 0 ? '#f0b429' : '#d64545');
      if (log.wageDelta >= 0) renderer.spawnBurst(0.5, 0.48, '#f0b429');
      else renderer.triggerShake(0.3);
    }
  });

  bus.on(EVENTS.MINIGAME_DONE, ({ result }) => {
    if (renderer) {
      const sign = result.scoreDelta >= 0 ? '+' : '';
      renderer.spawnPopup(0.5, 0.42, `${sign}${result.scoreDelta.toLocaleString()}원`, result.success ? '#4d8b55' : '#d64545');
      if (!result.success) renderer.triggerShake(0.35);
    }
  });

  bus.on(EVENTS.SHIFT_COMPLETE, ({ payload }) => {
    renderReceipt(payload);
  });

  // Customize Controls
  const refreshAvatar = () => {
    const p = engine.getState().profile;
    renderAvatarPreview($('avatarPreview'), p);
    $('avatarNameTag').textContent = `${p.nickname} · 대타 준비 완료`;
  };

  $('nicknameInput').addEventListener('input', (e) => {
    const raw = e.target.value;
    const safe = window.JCPiiMask && typeof window.JCPiiMask.mask === 'function'
      ? window.JCPiiMask.mask(raw).text
      : raw;
    engine.updateProfile({ nickname: safe });
    refreshAvatar();
  });

  $('genderGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gender]');
    if (!btn) return;
    audio.playSfx('tap');
    const gender = btn.dataset.gender;
    $('genderGroup').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    const curName = $('nicknameInput').value.trim();
    const nextName = curName === '존' || curName === '제인' || !curName ? (gender === 'female' ? '제인' : '존') : curName;
    $('nicknameInput').value = nextName;
    engine.updateProfile({ gender, nickname: nextName });
    refreshAvatar();
  });

  const bindToggle = (groupId, attr, key) => {
    $(groupId).addEventListener('click', (e) => {
      const btn = e.target.closest(`[data-${attr}]`);
      if (!btn) return;
      audio.playSfx('tap');
      $(groupId).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      engine.updateProfile({ [key]: Number(btn.dataset[attr]) });
      refreshAvatar();
    });
  };
  bindToggle('hairGroup', 'hair', 'hair');
  bindToggle('outfitGroup', 'outfit', 'outfit');
  bindToggle('itemGroup', 'item', 'commuteItem');

  $('goStreetBtn').addEventListener('click', () => {
    audio.playSfx('tap');
    engine.setState(STATES.STREET);
  });
  $('backCustomizeBtn').addEventListener('click', () => engine.setState(STATES.CUSTOMIZE));
  $('skipTutBtn').addEventListener('click', () => {
    engine.skipTutorial();
    renderOpening();
  });
  $('startShiftBtn').addEventListener('click', () => {
    audio.playSfx('tap');
    engine.startShift();
    renderPlayDeck();
  });
  $('openBackStreetBtn').addEventListener('click', () => engine.setState(STATES.STREET));

  $('playAgainBtn').addEventListener('click', () => engine.setState(STATES.STREET));
  $('retryStoreBtn').addEventListener('click', () => {
    engine.startShift();
    renderPlayDeck();
  });

  // Canvas zone clicks
  $('stageCanvas').addEventListener('click', (e) => {
    if (!renderer) return;
    const zid = renderer.hitTestZone(e.clientX, e.clientY);
    if (zid) {
      audio.playSfx('tap');
      engine.handleZoneClick(zid);
      renderPlayDeck();
    }
  });

  // Topbar audio / pause / save controls
  $('bgmBtn').addEventListener('click', () => {
    const muted = audio.toggleBgmMute();
    $('bgmBtn').textContent = muted ? '음악 꺼짐' : '음악 켜짐';
    $('bgmBtn').setAttribute('aria-pressed', String(muted));
  });
  $('sfxBtn').addEventListener('click', () => {
    const muted = audio.toggleSfxMute();
    $('sfxBtn').textContent = muted ? '효과음 끔' : '효과음';
    $('sfxBtn').setAttribute('aria-pressed', String(muted));
  });
  $('pauseBtn').addEventListener('click', () => {
    const nextPaused = !engine.getState().paused;
    engine.setPaused(nextPaused);
    $('pauseBtn').textContent = nextPaused ? '계속하기' : '일시정지';
    showToast(nextPaused ? '일시정지되었습니다.' : '근무를 재개합니다!');
  });
  $('saveBtn').addEventListener('click', () => {
    engine.saveSnapshot();
    showToast('현재 근무 상태를 이 기기에 저장했습니다.');
  });

  // Resume saved snapshot
  const savedSnap = engine.loadSnapshot();
  if (savedSnap && savedSnap.storeId) {
    $('resumeBtn').classList.remove('hidden');
    $('resumeBtn').addEventListener('click', () => {
      const target = stores.find((s) => s.id === savedSnap.storeId);
      if (target) {
        setStoreTheme(target);
        engine.restoreSnapshot(savedSnap, target);
        renderPlayDeck();
        showToast('저장된 근무를 이어서 시작합니다!');
      }
    });
  }

  // Portrait guard escape
  $('forcePortraitBtn').addEventListener('click', () => {
    document.body.classList.add('force-portrait');
  });

  // Dot Logo Concepts Modal (A / B / C) + Splash Replay
  const openLogoModal = () => $('logoModal').classList.remove('hidden');
  const closeLogoModal = () => $('logoModal').classList.add('hidden');
  $('logoMenuBtn').addEventListener('click', openLogoModal);
  $('openLogoModalBtn').addEventListener('click', openLogoModal);
  $('closeLogoModalBtn').addEventListener('click', closeLogoModal);

  $('logoModal').querySelectorAll('[data-pick-logo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.pickLogo;
      if (LOGO_MAP[key]) {
        $('headerLogoImg').src = LOGO_MAP[key];
        showToast(`도트 로고 ${key.toUpperCase()}안을 적용했습니다.`);
      }
    });
  });

  $('logoModal').querySelectorAll('[data-replay-logo]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.replayLogo;
      closeLogoModal();
      if (window.ALBARUSH_LAUNCH && typeof window.ALBARUSH_LAUNCH.replay === 'function') {
        window.ALBARUSH_LAUNCH.replay(key);
      }
    });
  });

  // Optional Save Login Modal (jc-sync-session compatible, ID/PW only)
  $('accountBtn').addEventListener('click', () => $('accountModal').classList.remove('hidden'));
  $('closeAccountModalBtn').addEventListener('click', () => $('accountModal').classList.add('hidden'));
  $('accConnectBtn').addEventListener('click', () => {
    const id = $('accIdInput').value.trim();
    const pw = $('accPwInput').value.trim();
    if (!id || !pw) {
      showToast('아이디와 비밀번호를 입력해 주세요.');
      return;
    }
    try {
      const prev = JSON.parse(localStorage.getItem('jc-sync-session') || '{}');
      localStorage.setItem('jc-sync-session', JSON.stringify({ ...prev, user: id, connectedAt: Date.now() }));
      engine.updateProfile({ accountId: id });
      $('accountModal').classList.add('hidden');
      showToast(`${id} 저장 계정이 연결되었습니다.`);
    } catch {
      showToast('브라우저 저장소를 사용할 수 없습니다.');
    }
  });
  $('accLogoutBtn').addEventListener('click', () => {
    try {
      localStorage.removeItem('jc-sync-session');
      engine.updateProfile({ accountId: '' });
      $('accountModal').classList.add('hidden');
      showToast('저장 계정 연결을 해제했습니다.');
    } catch {
      /* ignore */
    }
  });

  // Admin telemetry copy
  $('copyAdminJsonBtn').addEventListener('click', () => {
    if (!lastAdminTelemetry || !navigator.clipboard) return;
    navigator.clipboard.writeText(JSON.stringify(lastAdminTelemetry, null, 2)).then(
      () => showToast('관리자 텔레메트리 JSON을 복사했습니다.'),
      () => showToast('복사에 실패했습니다.')
    );
  });

  refreshAvatar();
}

async function init() {
  renderer = createPixelStageRenderer($('stageCanvas'));
  const [tutRes, ...storeRes] = await Promise.all([
    fetch('/albarush/data/tutorial-gen.json').then((r) => r.json()).catch(() => null),
    ...STORE_IDS.map((id) => fetch(`/albarush/data/stores/${id}.json`).then((r) => r.json())),
  ]);
  tutorialData = tutRes;
  for (const s of storeRes) {
    if (s && s.id) stores.push(s);
  }
  renderStoreList();
  bindEvents();
  switchSection(STATES.CUSTOMIZE);

  // Clean QA hook
  window.ALBARUSH_APP = {
    engine,
    bus,
    audio,
    stores,
    getAdminTelemetry: () => lastAdminTelemetry,
  };
}

init();
