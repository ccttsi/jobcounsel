/**
 * ALBARUSH (알바러시) — App Assembly (Wires Chunks 0~5 strictly via EventBus)
 */

import { STATES, EVENTS, createEventBus } from './core/contracts.js';
import { createGameEngine } from './core/engine.js';
import { profileShift, isAdminSession } from './core/profiler.js';
import { audio } from './audio/chiptune.js';
import {
  createPixelStageRenderer,
  renderAvatarPreview,
  drawBossSprite,
  drawBossPortrait,
  drawPlayerSprite,
  drawDowntownStreet,
  getSkyPhase,
  drawTutorialScene,
  drawOpeningPreview,
  drawStoreMiniGameArena,
} from './art/pixel-renderer.js';

const STORE_IDS = ['store-1', 'store-2', 'store-3', 'store-4', 'store-5', 'store-6'];
const STORE_ICONS = {
  // 1. 번개 바이크 & 캠핑 기어샵 — 도트 번개 & 렌치 기어
  'store-1': '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="4" height="2" fill="currentColor"/><rect x="5" y="3" width="4" height="2" fill="currentColor"/><rect x="4" y="5" width="7" height="2" fill="currentColor"/><rect x="7" y="7" width="5" height="2" fill="currentColor"/><rect x="6" y="9" width="4" height="2" fill="currentColor"/><rect x="4" y="11" width="4" height="2" fill="currentColor"/><rect x="3" y="13" width="3" height="2" fill="currentColor"/></svg>',
  // 2. 심야 보드게임 & 고전 오락 연구실 — 도트 아케이드 조이스틱
  'store-2': '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="6" y="1" width="4" height="4" fill="currentColor"/><rect x="7" y="5" width="2" height="4" fill="currentColor"/><rect x="2" y="9" width="12" height="5" fill="currentColor"/><rect x="4" y="11" width="2" height="1" fill="#141210"/><rect x="10" y="10" width="2" height="2" fill="#141210"/></svg>',
  // 3. 네온 굿즈 & 커스텀 스튜디오 — 도트 스파크 별 & 브러시
  'store-3': '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="2" height="14" fill="currentColor"/><rect x="1" y="7" width="14" height="2" fill="currentColor"/><rect x="5" y="5" width="6" height="6" fill="currentColor"/><rect x="7" y="7" width="2" height="2" fill="#141210"/><rect x="3" y="3" width="2" height="2" fill="currentColor"/><rect x="11" y="11" width="2" height="2" fill="currentColor"/></svg>',
  // 4. 포근한 동네 북&펫 라운지 — 도트 강아지 발바닥
  'store-4': '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="3" width="2" height="3" fill="currentColor"/><rect x="6" y="2" width="2" height="3" fill="currentColor"/><rect x="9" y="2" width="2" height="3" fill="currentColor"/><rect x="11" y="4" width="2" height="3" fill="currentColor"/><rect x="4" y="7" width="8" height="5" fill="currentColor"/><rect x="5" y="12" width="6" height="2" fill="currentColor"/></svg>',
  // 5. 한정판 팝업 & 빈티지 경매샵 — 도트 가격표 태그
  'store-5': '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="2" width="6" height="2" fill="currentColor"/><rect x="2" y="4" width="8" height="2" fill="currentColor"/><rect x="4" y="6" width="8" height="2" fill="currentColor"/><rect x="6" y="8" width="8" height="2" fill="currentColor"/><rect x="8" y="10" width="6" height="2" fill="currentColor"/><rect x="10" y="12" width="4" height="2" fill="currentColor"/><rect x="4" y="4" width="2" height="2" fill="#141210"/></svg>',
  // 6. 24시 만능 편의·문서/복사 창구 — 도트 영수증 & 체크
  'store-6': '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="1" width="10" height="13" fill="currentColor"/><rect x="5" y="3" width="6" height="1" fill="#141210"/><rect x="5" y="6" width="6" height="1" fill="#141210"/><rect x="5" y="9" width="4" height="1" fill="#141210"/><rect x="3" y="14" width="2" height="1" fill="currentColor"/><rect x="7" y="14" width="2" height="1" fill="currentColor"/><rect x="11" y="14" width="2" height="1" fill="currentColor"/></svg>',
};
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

// Interactive Customize locker-room state
let avatarJumpVel = 0;
let avatarJumpY = 0;
let avatarSparkles = [];

// Interactive Downtown Street Map state
let streetShopRects = [];
let selectedStreetStoreId = null;
let hoveredStreetStoreId = null;
let streetRafId = null;
let streetSkyMode = 'auto';
const SKY_CYCLE = ['auto', 'dawn', 'day', 'sunset', 'night'];
const SKY_LABELS = { dawn: '새벽', day: '낮', sunset: '노을', night: '심야' };

function updateSkyBtnLabel() {
  const btn = $('skyModeBtn');
  if (!btn) return;
  if (streetSkyMode === 'auto') {
    btn.textContent = `🕒 실시간 · ${SKY_LABELS[getSkyPhase('auto')] || '심야'}`;
  } else {
    btn.textContent = `🕒 미리보기 · ${SKY_LABELS[streetSkyMode] || streetSkyMode}`;
  }
}

// Visual-Novel Boss Dialogue state
let tutPhase = 'intro'; // 'intro' | 'story' | 'choices'
let tutIntroIdx = 0;
let tutFullText = '';
let tutCharIdx = 0;
let tutTypeTimer = null;
let tutRafId = null;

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

  if (fsmState === STATES.STREET) startStreetLoop();
  else stopStreetLoop();

  if (fsmState === STATES.TUTORIAL) startTutLoop();
  else stopTutLoop();

  if (fsmState === STATES.OPENING) startOpenLoop();
  else stopOpenLoop();
}

function updateHud(st) {
  $('hudTimer').textContent = `${Math.ceil(st.remainingSec)}초`;
  $('hudWage').textContent = `${st.wageTotal.toLocaleString()}원`;
  $('hudCombo').textContent = st.activeModifier === 'fever2x' ? `${st.combo} (2배!)` : `${st.combo}`;

  // Sync Fever Gauge & Store Active Rush Skill HUD
  const feverBox = $('feverBox');
  const feverLabel = $('feverLabel');
  const feverPct = $('feverPct');
  const feverFill = $('feverFill');
  if (feverBox && feverFill && feverPct) {
    const pct = Math.max(0, Math.min(100, Number(st.feverGauge || 0)));
    feverBox.classList.toggle('is-fever', Boolean(st.feverActive));
    if (feverLabel) feverLabel.textContent = st.feverActive ? '🔥 FEVER ×2 RUSH!' : 'FEVER';
    feverPct.textContent = `${pct}%`;
    feverFill.style.width = `${pct}%`;
    const track = feverBox.querySelector('.ar-fever-track');
    if (track) track.setAttribute('aria-valuenow', String(pct));
  }
  const skillBtn = $('rushSkillBtn');
  if (skillBtn && st.skill) {
    const ready = Boolean(st.skill.ready);
    skillBtn.classList.toggle('is-ready', ready);
    skillBtn.disabled = !ready;
    skillBtn.title = `${st.skill.name}: ${st.skill.desc} (단축키 E)`;
    const nameEl = $('rushSkillName');
    const cdEl = $('rushSkillCd');
    if (nameEl) nameEl.textContent = st.skill.name;
    if (cdEl) cdEl.textContent = ready ? 'READY' : `${st.skill.cooldownSec}s`;
  }
}

function openStoreBubble(st) {
  if (!st) return;
  selectedStreetStoreId = st.id;
  setStoreTheme(st);
  const bubble = $('streetBubble');
  if (!bubble) return;
  $('bubbleStoreName').textContent = st.name;
  $('bubbleBossName').textContent = `${st.boss.name} · ${st.boss.outfit}`;
  $('bubbleTagline').textContent = `"${st.tagline}"`;
  const bcv = $('bubbleBossCanvas');
  if (bcv) {
    const bctx = bcv.getContext('2d');
    if (bctx) {
      bctx.imageSmoothingEnabled = false;
      bctx.clearRect(0, 0, bcv.width, bcv.height);
      drawBossPortrait(bctx, 0, 0, 2, st.boss.spriteId, 0, true);
    }
  }
  bubble.classList.remove('hidden');
  document.querySelectorAll('#storeList .ar-store-row').forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.storeId === st.id);
  });
}

function closeStoreBubble() {
  const bubble = $('streetBubble');
  if (bubble) bubble.classList.add('hidden');
  selectedStreetStoreId = null;
  document.querySelectorAll('#storeList .ar-store-row').forEach((btn) => btn.classList.remove('is-selected'));
}

function enterSelectedStore(st) {
  if (!st) return;
  audio.playSfx('tap');
  closeStoreBubble();
  setStoreTheme(st);
  engine.selectStore(st);
  if (tutorialData && engine.getState().actionCount === 0) {
    tutPhase = 'intro';
    tutIntroIdx = 0;
    engine.startTutorial(tutorialData);
    renderTutorialBeat();
  } else {
    engine.setState(STATES.OPENING);
    renderOpening();
  }
}

function startStreetLoop() {
  stopStreetLoop();
  updateSkyBtnLabel();
  const tick = (ts) => {
    const cv = $('streetCanvas');
    if (cv && !$('secStreet').classList.contains('hidden')) {
      const ctx = cv.getContext('2d');
      if (ctx) {
        streetShopRects = drawDowntownStreet(
          ctx,
          cv.width,
          cv.height,
          stores,
          selectedStreetStoreId,
          hoveredStreetStoreId,
          ts / 1000,
          drawBossSprite,
          streetSkyMode
        );
      }
      streetRafId = requestAnimationFrame(tick);
    } else {
      streetRafId = null;
    }
  };
  streetRafId = requestAnimationFrame(tick);
}

function stopStreetLoop() {
  if (streetRafId !== null) {
    cancelAnimationFrame(streetRafId);
    streetRafId = null;
  }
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
      <span class="ar-axis-tag" style="background:${st.accent};color:${st.accentInk};" aria-hidden="true">${STORE_ICONS[st.id] || ''}</span>
      <p class="ar-store-title">${st.shortName || st.name}</p>
    `;
    btn.addEventListener('click', () => {
      audio.playSfx('tap');
      if (selectedStreetStoreId === st.id && !$('streetBubble').classList.contains('hidden')) {
        enterSelectedStore(st);
      } else {
        openStoreBubble(st);
      }
    });
    list.appendChild(btn);
  }
}

function startTutLoop() {
  stopTutLoop();
  const tick = (ts) => {
    const cv = $('tutSceneCanvas');
    if (cv && !$('secTutorial').classList.contains('hidden')) {
      const ctx = cv.getContext('2d');
      const st = engine.getState();
      if (ctx) {
        const talking = tutPhase !== 'choices' || tutCharIdx < tutFullText.length;
        ctx.save();
        ctx.scale(cv.width / 400, cv.height / 240);
        drawTutorialScene(ctx, 400, 240, st.store, st.profile, ts / 1000, talking, drawPlayerSprite);
        ctx.restore();
      }
      tutRafId = requestAnimationFrame(tick);
    } else {
      tutRafId = null;
    }
  };
  tutRafId = requestAnimationFrame(tick);
}

function stopTutLoop() {
  if (tutRafId !== null) {
    cancelAnimationFrame(tutRafId);
    tutRafId = null;
  }
  if (tutTypeTimer) {
    clearInterval(tutTypeTimer);
    tutTypeTimer = null;
  }
}

function syncTutorialCursor() {
  const cur = $('tutCursor');
  if (!cur) return;
  const show = tutPhase !== 'choices' && tutCharIdx >= tutFullText.length;
  cur.classList.toggle('is-off', !show);
}

function typeDialogueText(text, onDone) {
  if (tutTypeTimer) {
    clearInterval(tutTypeTimer);
    tutTypeTimer = null;
  }
  tutFullText = String(text || '');
  const el = $('tutPrompt');
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced || tutFullText.length <= 2) {
    tutCharIdx = tutFullText.length;
    if (el) el.textContent = tutFullText;
    syncTutorialCursor();
    if (onDone) onDone();
    return;
  }
  tutCharIdx = 0;
  if (el) el.textContent = '';
  syncTutorialCursor();
  tutTypeTimer = setInterval(() => {
    tutCharIdx = Math.min(tutFullText.length, tutCharIdx + 2);
    if (el) el.textContent = tutFullText.slice(0, tutCharIdx);
    if (tutCharIdx >= tutFullText.length) {
      clearInterval(tutTypeTimer);
      tutTypeTimer = null;
      syncTutorialCursor();
      if (onDone) onDone();
    }
  }, 18);
}

function finishTypewriterNow() {
  if (tutTypeTimer) {
    clearInterval(tutTypeTimer);
    tutTypeTimer = null;
  }
  tutCharIdx = tutFullText.length;
  const el = $('tutPrompt');
  if (el) el.textContent = tutFullText;
  syncTutorialCursor();
}

const TUT_PACE_LABELS = { relaxed: '여유', normal: '보통', rush: '빠름' };
const TUT_ITEM_LABELS = ['가방', '텀블러', '헤드폰', '스케이트'];

function renderTutorialSidebar(st, store, nodes, nodeIdx) {
  const paceLabel = TUT_PACE_LABELS[st.pace] || '보통';
  if ($('tutStoreTag')) {
    $('tutStoreTag').textContent = (store && (store.shortName || store.name)) || '출근 전 브리핑';
  }
  if ($('tutMemoMeta')) {
    $('tutMemoMeta').textContent = `2026 시급 · ${paceLabel}`;
  }

  // Progress pips (1 intro pip + N warmup nodes)
  const pipsWrap = $('tutProgressPips');
  if (pipsWrap) {
    const totalPips = nodes.length + 1;
    const currentPip = tutPhase === 'intro' ? 0 : nodeIdx + 1;
    pipsWrap.innerHTML = '';
    for (let i = 0; i < totalPips; i++) {
      const pip = document.createElement('span');
      pip.className = 'ar-vn-pip' + (i < currentPip ? ' is-done' : i === currentPip ? ' is-now' : '');
      pipsWrap.appendChild(pip);
    }
  }

  // Checklist status
  const list = $('tutChecklist');
  if (list) {
    const items = list.querySelectorAll('li[data-check]');
    items.forEach((li) => {
      const key = li.dataset.check;
      const box = li.querySelector('.ar-chk-box');
      let state = 'pending';
      if (key === 'intro') state = tutPhase === 'intro' ? 'active' : 'done';
      else if (key === 'warmup') state = tutPhase === 'intro' ? 'pending' : 'active';
      else if (key === 'ready') state = 'pending';
      li.classList.toggle('is-active', state === 'active');
      li.classList.toggle('is-done', state === 'done');
      if (box) box.textContent = state === 'done' ? '✓' : state === 'active' ? '▸' : '';
    });
  }

  // Profile mini-chips
  const chipsWrap = $('tutProfileChips');
  if (chipsWrap && st.profile) {
    const p = st.profile;
    const itemLabel = TUT_ITEM_LABELS[p.commuteItem || 0] || '가방';
    const labels = [`대타: ${p.nickname || '존'}`, `속도: ${paceLabel}`, `소품: ${itemLabel}`];
    chipsWrap.innerHTML = '';
    for (const txt of labels) {
      const span = document.createElement('span');
      span.className = 'ar-vn-chip';
      span.textContent = txt;
      chipsWrap.appendChild(span);
    }
  }
}

function renderTutorialBeat() {
  const st = engine.getState();
  const store = st.store;
  const node = st.tutorialNode;
  if (!node) {
    renderOpening();
    return;
  }
  const bossName = store && store.boss ? `${store.boss.name} · ${store.shortName}` : '사장님';
  $('tutBossTag').textContent = bossName;

  const intros = (tutorialData && tutorialData.storeIntros && store && tutorialData.storeIntros[store.id]) || [
    '어서 와, 오늘 대타 왔구나! 시작하기 전에 가볍게 이야기 좀 나눠 보자.',
  ];
  const nodes = (tutorialData && tutorialData.nodes) || [];
  const nodeIdx = Math.max(0, nodes.findIndex((n) => n.id === node.id));
  renderTutorialSidebar(st, store, nodes, nodeIdx);

  const advRow = $('tutAdvanceRow');
  const nextBtn = $('tutNextBtn');
  const optWrap = $('tutOptions');
  const padHint = $('tutPadHint');

  if (tutPhase === 'intro') {
    $('tutStepBadge').textContent = `출근 인사 (${tutIntroIdx + 1}/${intros.length})`;
    optWrap.classList.add('hidden');
    advRow.classList.remove('hidden');
    nextBtn.textContent = tutIntroIdx + 1 < intros.length ? '▼ 다음' : '▼ 이야기 시작';
    if (padHint) padHint.textContent = '사장님의 첫 인사를 듣고 시프트 호흡을 맞춰 보세요.';
    typeDialogueText(`"${intros[tutIntroIdx]}"`);
    return;
  }

  if (tutPhase === 'story' && node.storyLead) {
    $('tutStepBadge').textContent = `대화 ${nodeIdx + 1} / ${nodes.length}`;
    optWrap.classList.add('hidden');
    advRow.classList.remove('hidden');
    nextBtn.textContent = '▼ 답지 보기';
    if (padHint) padHint.textContent = '상황을 확인한 뒤 [답지 보기]를 눌러 선택하세요.';
    typeDialogueText(`"${node.storyLead}"`);
    return;
  }

  // Choices phase
  tutPhase = 'choices';
  $('tutStepBadge').textContent = `대화 ${nodeIdx + 1} / ${nodes.length}`;
  advRow.classList.add('hidden');
  optWrap.classList.remove('hidden');
  optWrap.innerHTML = '';
  if (typeof engine.markTutorialChoicesShown === 'function') engine.markTutorialChoicesShown();
  typeDialogueText(`"${node.prompt}"`);

  node.options.forEach((opt, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-choice-btn';
    const numSpan = document.createElement('span');
    numSpan.className = 'ar-choice-num';
    numSpan.textContent = String(idx + 1);
    const labelSpan = document.createElement('span');
    labelSpan.className = 'ar-choice-label';
    labelSpan.textContent = opt.label;
    b.appendChild(numSpan);
    b.appendChild(labelSpan);
    if (opt.tradeoffTag) {
      const tagSpan = document.createElement('span');
      tagSpan.className = 'ar-tradeoff-tag';
      tagSpan.textContent = opt.tradeoffTag;
      b.appendChild(tagSpan);
    }
    b.addEventListener('click', () => {
      const res = engine.answerTutorial(opt.id);
      if (res && res.done) renderOpening();
      else {
        tutPhase = 'story';
        renderTutorialBeat();
      }
    });
    optWrap.appendChild(b);
  });
}

function advanceTutorialBeat() {
  if (tutCharIdx < tutFullText.length) {
    finishTypewriterNow();
    return;
  }
  const st = engine.getState();
  const store = st.store;
  const intros = (tutorialData && tutorialData.storeIntros && store && tutorialData.storeIntros[store.id]) || [];
  audio.playSfx('tap');
  if (tutPhase === 'intro') {
    if (tutIntroIdx + 1 < intros.length) {
      tutIntroIdx += 1;
      renderTutorialBeat();
    } else {
      tutPhase = 'story';
      renderTutorialBeat();
    }
  } else if (tutPhase === 'story') {
    tutPhase = 'choices';
    renderTutorialBeat();
  }
}

let openRafId = null;

function startOpenLoop() {
  stopOpenLoop();
  const tick = (ts) => {
    const cv = $('openSceneCanvas');
    if (cv && !$('secOpening').classList.contains('hidden')) {
      const ctx = cv.getContext('2d');
      const st = engine.getState();
      if (ctx && st.store) {
        ctx.save();
        ctx.scale(cv.width / 416, cv.height / 260);
        drawOpeningPreview(ctx, 416, 260, st.store, st.profile, ts / 1000, drawBossSprite);
        ctx.restore();
      }
      openRafId = requestAnimationFrame(tick);
    } else {
      openRafId = null;
    }
  };
  openRafId = requestAnimationFrame(tick);
}

function stopOpenLoop() {
  if (openRafId !== null) {
    cancelAnimationFrame(openRafId);
    openRafId = null;
  }
}

const AXIS_BADGE_MAP = {
  R: 'R · 현장 정비형',
  I: 'I · 분석 연구형',
  A: 'A · 크리에이티브형',
  S: 'S · 케어 소통형',
  E: 'E · 세일즈 주도형',
  C: 'C · 정밀 관리형',
};

function renderOpening() {
  const st = engine.getState();
  const store = st.store;
  if (!store) return;
  $('openStoreName').textContent = store.name;
  $('openBossName').textContent = `${store.boss.name} · ${store.boss.outfit}`;
  $('openHookLine').textContent = `"${store.openingHook}"`;
  if ($('openAxisBadge')) {
    $('openAxisBadge').textContent = AXIS_BADGE_MAP[store.primaryAxis] || 'SHIFT READY';
  }
  const zonesGrid = $('openZonesGrid');
  if (zonesGrid) {
    zonesGrid.innerHTML = '';
    for (const z of store.zones || []) {
      const chip = document.createElement('div');
      chip.className = 'ar-open-zone-chip';
      const dot = document.createElement('span');
      dot.className = 'ar-open-zone-dot';
      const txt = document.createElement('span');
      txt.textContent = z.label;
      chip.appendChild(dot);
      chip.appendChild(txt);
      zonesGrid.appendChild(chip);
    }
  }
  const sigWrap = $('openSigList');
  if (sigWrap) {
    sigWrap.innerHTML = '';
    for (const tag of store.signatureTags || ['현장 미니게임', '위기 대응', '정산 보스전']) {
      const sp = document.createElement('span');
      sp.className = 'ar-open-sig-chip';
      sp.textContent = tag;
      sigWrap.appendChild(sp);
    }
  }
  startOpenLoop();
}

function renderQueueStrip(st) {
  const wrap = $('queueStrip');
  wrap.innerHTML = '';
  for (const q of st.activeQueue) {
    const ratio = Math.max(0, Math.min(1, q.remainingSec / Math.max(1, q.maxSec || 22)));
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-queue-btn' + (st.activeEntry && st.activeEntry.id === q.id ? ' is-active' : '');
    b.dataset.qid = q.id;
    const barCls = ratio <= 0.25 ? ' is-danger' : ratio <= 0.55 ? ' is-warn' : '';
    b.innerHTML = `<span class="ar-q-top"><span>${q.event.title}</span><span class="ar-q-sec">${Math.ceil(q.remainingSec)}초</span></span><span class="ar-q-bar"><i class="ar-q-fill${barCls}" style="transform:scaleX(${ratio.toFixed(3)})"></i></span>`;
    b.addEventListener('click', () => {
      audio.playSfx('tap');
      engine.activateEvent(q.id);
      renderPlayDeck();
    });
    wrap.appendChild(b);
  }
}

function updateQueueBars(st) {
  const wrap = $('queueStrip');
  if (!wrap) return;
  const qMap = new Map((st.activeQueue || []).map((q) => [q.id, q]));
  const btns = wrap.querySelectorAll('.ar-queue-btn');
  if (btns.length !== qMap.size) {
    renderQueueStrip(st);
    return;
  }
  for (const b of btns) {
    const q = qMap.get(b.dataset.qid);
    if (!q) { renderQueueStrip(st); return; }
    const ratio = Math.max(0, Math.min(1, q.remainingSec / Math.max(1, q.maxSec || 22)));
    const secEl = b.querySelector('.ar-q-sec');
    if (secEl) secEl.textContent = `${Math.ceil(q.remainingSec)}초`;
    const fill = b.querySelector('.ar-q-fill');
    if (fill) {
      fill.style.transform = `scaleX(${ratio.toFixed(3)})`;
      fill.classList.toggle('is-danger', ratio <= 0.25);
      fill.classList.toggle('is-warn', ratio > 0.25 && ratio <= 0.55);
    }
  }
}

function renderMiniGameDeck(entry, ms) {
  const body = $('deckBody');
  body.innerHTML = '';
  if (!ms) return;

  if (ms.mechanic === 'reaction_catch') {
    body.innerHTML = `
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="400" aria-label="낙하 도형 직접 터치 영역"></canvas>
      <p id="mgStatusText" style="margin:0;font-size:13px;color:var(--muted);">움직이는 아이템을 직접 탭! (${ms.hits} / ${ms.targetHits})</p>
    `;
    const cv = $('mgCanvas');
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width);
      const ny = (e.clientY - r.top) / Math.max(1, r.height);
      engine.interactMiniGame('hit2d', { x: nx, y: ny });
      renderPlayDeck();
    });
  } else if (ms.mechanic === 'rhythm_combo') {
    body.innerHTML = `
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="400" aria-label="원형 궤도 타이밍 링"></canvas>
      <p id="mgStatusText" style="margin:0;font-size:13px;color:var(--muted);">구슬이 초록 구간을 지날 때 탭! (${ms.hits} / ${ms.targetHits})</p>
    `;
    const cv = $('mgCanvas');
    cv.addEventListener('pointerdown', () => {
      engine.interactMiniGame('tap');
      renderPlayDeck();
    });
  } else if (ms.mechanic === 'physics_balance') {
    body.innerHTML = `
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="400" aria-label="2D 상하좌우 균형 필드"></canvas>
      <p id="mgHoldText" style="margin:0;font-size:13px;color:var(--muted);">중앙 영역 안에 유지 ${ms.holdSec.toFixed(1)}초 / ${ms.targetHoldSec}초 (화면 터치 또는 방향 버튼)</p>
      <div class="ar-dpad">
        <button type="button" id="mgLeftBtn" class="ar-btn ar-btn-sm ar-btn-gold">왼쪽</button>
        <button type="button" id="mgUpBtn" class="ar-btn ar-btn-sm ar-btn-gold">위로</button>
        <button type="button" id="mgDownBtn" class="ar-btn ar-btn-sm ar-btn-gold">아래</button>
        <button type="button" id="mgRightBtn" class="ar-btn ar-btn-sm ar-btn-gold">오른쪽</button>
      </div>
    `;
    const cv = $('mgCanvas');
    const steerFromEvent = (e) => {
      const r = cv.getBoundingClientRect();
      engine.interactMiniGame('steer', {
        x: (e.clientX - r.left) / Math.max(1, r.width),
        y: (e.clientY - r.top) / Math.max(1, r.height),
      });
    };
    cv.addEventListener('pointerdown', steerFromEvent);
    $('mgLeftBtn').addEventListener('click', () => engine.interactMiniGame('left'));
    $('mgRightBtn').addEventListener('click', () => engine.interactMiniGame('right'));
    $('mgUpBtn').addEventListener('click', () => engine.interactMiniGame('up'));
    $('mgDownBtn').addEventListener('click', () => engine.interactMiniGame('down'));
  } else if (ms.mechanic === 'anomaly_spot') {
    body.innerHTML = `
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="400" aria-label="움직이는 도형 중 불량품 찾기"></canvas>
      <p style="margin:0;font-size:13px;color:var(--muted);">흔들리는 9개 중 불량품 1개를 직접 탭!</p>
    `;
    const cv = $('mgCanvas');
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width);
      const ny = (e.clientY - r.top) / Math.max(1, r.height);
      const col = Math.max(0, Math.min(2, Math.floor(nx * 3)));
      const row = Math.max(0, Math.min(2, Math.floor(ny * 3)));
      engine.interactMiniGame('cell', { index: row * 3 + col });
      renderPlayDeck();
    });
  } else if (ms.mechanic === 'order_memory') {
    const storeId = (engine.getState().store && engine.getState().store.id) || 'store-1';
    const themeSymMap = {
      'store-1': { '▲': '렌치', '●': '기어', '■': '텐트', '◆': '체인' },
      'store-2': { '▲': '스틱', '●': '코인', '■': '팩', '◆': '주사위' },
      'store-3': { '▲': '스타', '●': '하트', '■': '리본', '◆': '팔레트' },
      'store-4': { '▲': '라떼', '●': '발바닥', '■': '그림책', '◆': '간식' },
      'store-5': { '▲': '망치', '●': 'VIP', '■': '트로피', '◆': '시계' },
      'store-6': { '▲': '김밥', '●': '택배', '■': '복사', '◆': '영수증' },
    };
    const labelMap = themeSymMap[storeId] || {};
    const fmtSeq = (arr) => arr.map((s) => `${s}${labelMap[s] ? ' ' + labelMap[s] : ''}`).join(' → ');
    const info = document.createElement('p');
    info.id = 'mgMemInfo';
    info.style.margin = '0';
    info.style.fontWeight = '800';
    info.style.color = '#f9c22b';
    info.textContent = ms.revealSec > 0 ? `기억하세요: ${fmtSeq(ms.sequence)}` : `입력: ${ms.input.length ? fmtSeq(ms.input) : '차례대로 누르세요'}`;
    body.appendChild(info);

    const row = document.createElement('div');
    row.className = 'ar-mg-row';
    const syms = ['▲', '●', '■', '◆'];
    for (const sym of syms) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-btn';
      b.textContent = labelMap[sym] ? `${sym} ${labelMap[sym]}` : sym;
      b.addEventListener('click', () => {
        engine.interactMiniGame('symbol', { symbol: sym });
        renderPlayDeck();
      });
      row.appendChild(b);
    }
    body.appendChild(row);
  } else if (ms.mechanic === 'swipe_sort') {
    const cur = ms.items && ms.items[ms.index];
    body.innerHTML = `
      <div class="ar-mg-sort-header">
        <span id="mgSortLeftPill" class="ar-mg-chute-pill"></span>
        <span id="mgSortRightPill" class="ar-mg-chute-pill is-right"></span>
      </div>
      <div id="mgSortItemText" class="ar-mg-sort-card"></div>
      <canvas id="mgCanvas" class="ar-mg-arena is-sort" width="680" height="240" aria-label="좌우 분류 아레나"></canvas>
      <div class="ar-mg-row">
        <button type="button" id="mgSortL" class="ar-btn ar-btn-primary"></button>
        <button type="button" id="mgSortR" class="ar-btn ar-btn-gold"></button>
      </div>
    `;
    $('mgSortLeftPill').textContent = `◀ ${ms.leftLabel}`;
    $('mgSortRightPill').textContent = `${ms.rightLabel} ▶`;
    $('mgSortItemText').textContent = cur ? (cur.text || cur.label || '') : '분류 완료';
    $('mgSortL').textContent = `◀ ${ms.leftLabel}`;
    $('mgSortR').textContent = `${ms.rightLabel} ▶`;
    const cv = $('mgCanvas');
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width);
      engine.interactMiniGame(nx < 0.5 ? 'left' : 'right');
      renderPlayDeck();
    });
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
    body.innerHTML = `
      <canvas id="mgCanvas" class="ar-mg-arena is-gauge" width="680" height="320" aria-label="수직 압력 실린더 게이지"></canvas>
      <div class="ar-mg-gauge-readout">
        <span id="mgGaugeVal0" class="ar-mg-gauge-chip"></span>
        <span id="mgGaugeVal1" class="ar-mg-gauge-chip"></span>
      </div>
      <p style="margin:0;font-size:12.5px;color:var(--muted);">기둥 위쪽 터치=상승 · 아래쪽 터치=방출 (초록 구간 유지)</p>
      <div class="ar-dpad">
        <button type="button" class="ar-btn ar-btn-sm" data-g-pump="0">${ms.labels[0]} ↑</button>
        <button type="button" class="ar-btn ar-btn-sm" data-g-vent="0">${ms.labels[0]} ↓</button>
        <button type="button" class="ar-btn ar-btn-sm" data-g-pump="1">${ms.labels[1]} ↑</button>
        <button type="button" class="ar-btn ar-btn-sm" data-g-vent="1">${ms.labels[1]} ↓</button>
      </div>
    `;
    $('mgGaugeVal0').textContent = `${ms.labels[0]} ${Math.round((ms.vals[0] || 0) * 100)}%`;
    $('mgGaugeVal1').textContent = `${ms.labels[1]} ${Math.round((ms.vals[1] || 0) * 100)}%`;
    const cv = $('mgCanvas');
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      const nx = (e.clientX - r.left) / Math.max(1, r.width);
      const ny = (e.clientY - r.top) / Math.max(1, r.height);
      const gIdx = nx < 0.5 ? 0 : 1;
      engine.interactMiniGame(ny < 0.5 ? 'pump' : 'vent', { gaugeIndex: gIdx });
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
    b.textContent = card.label;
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
    if ($('deckZoneTag')) $('deckZoneTag').textContent = '정산 보스전';
    if ($('deckKindTag')) $('deckKindTag').textContent = `TURN ${st.bossTurnIndex + 1} / 3`;
    renderBossDeck(st);
    return;
  }

  const entry = st.activeEntry;
  if (!entry) {
    if ($('deckZoneTag')) $('deckZoneTag').textContent = '대기 중';
    if ($('deckKindTag')) $('deckKindTag').textContent = 'STANDBY';
    $('deckTitle').textContent = '다음 손님 대기 중';
    $('deckPrompt').textContent = '잠시 숨을 고르세요. 곧 다음 러시가 들어옵니다.';
    $('deckBody').innerHTML = '';
    return;
  }

  const ev = entry.event;
  if (renderer && st.store) {
    const z = st.store.zones.find((it) => it.id === ev.zone);
    if (z) {
      renderer.setPlayerZone(z);
      if ($('deckZoneTag')) $('deckZoneTag').textContent = z.label;
    }
  }
  if ($('deckKindTag')) {
    $('deckKindTag').textContent = ev.type === 'minigame' ? 'ACTION MINI-GAME' : 'FIELD CHOICE';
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
    b.className = ch.tradeoffTag ? 'ar-choice-btn ar-choice-has-tag' : 'ar-choice-btn';
    const lbl = document.createElement('span');
    lbl.className = 'ar-choice-label';
    lbl.textContent = ch.label;
    b.appendChild(lbl);
    if (ch.tradeoffTag) {
      const tagSpan = document.createElement('span');
      tagSpan.className = 'ar-tradeoff-tag';
      tagSpan.textContent = ch.tradeoffTag;
      b.appendChild(tagSpan);
    }
    b.addEventListener('click', () => {
      engine.chooseOption(ch.id);
      renderPlayDeck();
    });
    body.appendChild(b);
  }
}

function renderMiniGameCanvas(ms, tSec) {
  const cv = $('mgCanvas');
  if (!cv || !ms) return;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const st = engine.getState();
  const storeId = (st.store && st.store.id) || 'store-1';
  const lw = 340;
  const lh = Math.round(cv.height / 2);
  ctx.save();
  ctx.scale(cv.width / lw, cv.height / lh);
  drawStoreMiniGameArena(ctx, lw, lh, storeId, ms, tSec);
  ctx.restore();
}

function updateLiveMiniGameDom(st) {
  const ms = st.miniState;
  if (!ms) return;
  renderMiniGameCanvas(ms, st.elapsedSec || performance.now() / 1000);
  if (ms.mechanic === 'physics_balance') {
    const hold = $('mgHoldText');
    if (hold) hold.textContent = `중앙 영역 안에 유지 ${ms.holdSec.toFixed(1)}초 / ${ms.targetHoldSec}초 (화면 터치 또는 방향 버튼)`;
  } else if (ms.mechanic === 'multi_gauge') {
    const g0 = $('mgGaugeVal0');
    const g1 = $('mgGaugeVal1');
    if (g0) g0.textContent = `${ms.labels[0]} ${Math.round((ms.vals[0] || 0) * 100)}%`;
    if (g1) g1.textContent = `${ms.labels[1]} ${Math.round((ms.vals[1] || 0) * 100)}%`;
  } else if (ms.mechanic === 'order_memory') {
    const info = $('mgMemInfo');
    if (info && ms.revealSec <= 0 && info.textContent.startsWith('기억')) {
      info.textContent = `입력: ${ms.input.join(' ') || '차례대로 누르세요'}`;
    }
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

  bus.on(EVENTS.SHIFT_TICK, (st) => {
    updateHud(st);
    if (st.fsmState === STATES.PLAYING) updateQueueBars(st);
  });

  bus.on(EVENTS.EVENT_SPAWN, () => renderPlayDeck());
  bus.on(EVENTS.EVENT_ACTIVATE, () => renderPlayDeck());
  bus.on(EVENTS.BOSS_START, () => renderPlayDeck());
  bus.on(EVENTS.BOSS_TURN, () => renderPlayDeck());

  bus.on(EVENTS.ACTION_RESOLVED, ({ log }) => {
    if (renderer) {
      const ok = log.wageDelta >= 0;
      const sign = ok ? '+' : '';
      renderer.spawnPopup(0.5, 0.45, `${sign}${log.wageDelta.toLocaleString()}원`, ok ? '#f9c22b' : '#b33831');
      renderer.triggerHitstop(0.06);
      renderer.triggerFlash(0.08);
      if (ok) {
        renderer.spawnBurst(0.5, 0.48, '#f9c22b');
        renderer.addTrauma(0.28);
      } else {
        renderer.addTrauma(0.62);
      }
    }
  });

  bus.on(EVENTS.MINIGAME_DONE, ({ result }) => {
    if (renderer) {
      const sign = result.scoreDelta >= 0 ? '+' : '';
      renderer.spawnPopup(0.5, 0.42, `${sign}${result.scoreDelta.toLocaleString()}원`, result.success ? '#91db69' : '#b33831');
      renderer.triggerHitstop(0.06);
      renderer.triggerFlash(0.08);
      if (result.success) {
        renderer.spawnBurst(0.5, 0.44, '#91db69');
        renderer.addTrauma(0.32);
      } else {
        renderer.addTrauma(0.65);
      }
    }
  });

  bus.on('mini:feedback', ({ kind }) => {
    if (!renderer) return;
    renderer.triggerHitstop(0.06);
    if (kind === 'hit') {
      renderer.addTrauma(0.24);
    } else {
      renderer.triggerFlash(0.08);
      renderer.addTrauma(0.55);
    }
  });

  bus.on(EVENTS.SHIFT_COMPLETE, ({ payload }) => {
    renderReceipt(payload);
  });

  // Customize Controls + Interactive Locker Stage Jump & Sparkles
  const spawnAvatarSparkles = () => {
    const colors = ['#f0b429', '#fff6d6', '#d95b2b', '#4d8b55'];
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8;
      avatarSparkles.push({
        x: 120 + Math.cos(ang) * 20,
        y: 130 + Math.sin(ang) * 20,
        vx: Math.cos(ang) * 55,
        vy: Math.sin(ang) * 55 - 25,
        life: 0.75,
        color: colors[i % colors.length],
      });
    }
    avatarJumpVel = 160;
  };

  const refreshAvatar = (celebrate = false) => {
    const p = engine.getState().profile;
    if (celebrate) spawnAvatarSparkles();
    renderAvatarPreview($('avatarPreview'), p, performance.now() / 1000, avatarJumpY, avatarSparkles);
    $('avatarNameTag').textContent = `${p.nickname} · 준비 완료`;
  };

  $('avatarPreview').addEventListener('click', () => {
    audio.playSfx('tap');
    spawnAvatarSparkles();
  });

  // Downtown Street Canvas pointer hit-test
  const findShopAt = (clientX, clientY) => {
    const cv = $('streetCanvas');
    if (!cv) return null;
    const r = cv.getBoundingClientRect();
    const x = ((clientX - r.left) / Math.max(1, r.width)) * cv.width;
    const y = ((clientY - r.top) / Math.max(1, r.height)) * cv.height;
    for (const sr of streetShopRects) {
      if (x >= sr.x && x <= sr.x + sr.w && y >= sr.y && y <= sr.y + sr.h) {
        return stores.find((s) => s.id === sr.storeId) || null;
      }
    }
    return null;
  };
  $('streetCanvas').addEventListener('pointermove', (e) => {
    const hit = findShopAt(e.clientX, e.clientY);
    hoveredStreetStoreId = hit ? hit.id : null;
  });
  $('streetCanvas').addEventListener('pointerleave', () => { hoveredStreetStoreId = null; });
  $('streetCanvas').addEventListener('click', (e) => {
    const hit = findShopAt(e.clientX, e.clientY);
    if (hit) {
      audio.playSfx('tap');
      openStoreBubble(hit);
    }
  });
  $('streetBubbleCloseBtn').addEventListener('click', () => {
    audio.playSfx('tap');
    closeStoreBubble();
  });
  $('streetEnterBtn').addEventListener('click', () => {
    const target = stores.find((s) => s.id === selectedStreetStoreId);
    if (target) enterSelectedStore(target);
  });

  // Boss Dialogue Simulation advance triggers
  $('tutNextBtn').addEventListener('click', advanceTutorialBeat);
  $('tutPrompt').addEventListener('click', () => {
    if (tutCharIdx < tutFullText.length) finishTypewriterNow();
    else if (tutPhase !== 'choices') advanceTutorialBeat();
  });
  document.addEventListener('keydown', (e) => {
    const sec = $('secTutorial');
    if (!sec || sec.classList.contains('hidden')) return;
    if (($('accountModal') && !$('accountModal').classList.contains('hidden'))
      || ($('logoModal') && !$('logoModal').classList.contains('hidden'))) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if ((e.key === ' ' || e.key === 'Enter') && tutPhase !== 'choices') {
      e.preventDefault();
      advanceTutorialBeat();
    } else if (tutPhase === 'choices' && /^[1-4]$/.test(e.key)) {
      const idx = Number(e.key) - 1;
      const btns = $('tutOptions') ? $('tutOptions').querySelectorAll('.ar-choice-btn') : [];
      if (btns[idx]) {
        e.preventDefault();
        btns[idx].click();
      }
    }
  });

  $('nicknameInput').addEventListener('input', (e) => {
    const raw = e.target.value;
    const safe = window.JCPiiMask && typeof window.JCPiiMask.mask === 'function'
      ? window.JCPiiMask.mask(raw).text
      : raw;
    engine.updateProfile({ nickname: safe });
    refreshAvatar();
  });

  const syncGenderLabels = (gender) => {
    const isF = gender === 'female';
    const hsLabels = isF ? ['긴생머리', 'C컬단발', '포니테일', '반묶음'] : ['투블럭', '쉼표펌', '올백', '볼캡'];
    const hsGroup = $('hairStyleGroup');
    if (hsGroup) {
      hsGroup.querySelectorAll('button').forEach((b, i) => {
        if (hsLabels[i]) b.textContent = hsLabels[i];
      });
    }
    const accBtn3 = document.querySelector('#accGroup [data-acc="3"]');
    if (accBtn3) accBtn3.textContent = isF ? '리본핀' : '피어싱';
    const botBtn2 = document.querySelector('#bottomGroup [data-bottom="2"]');
    if (botBtn2) {
      botBtn2.innerHTML = isF
        ? '<span class="ar-sw" style="background:#34294a;"></span>플리츠'
        : '<span class="ar-sw" style="background:#3c5442;"></span>카고';
    }
  };

  $('genderGroup').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gender]');
    if (!btn) return;
    audio.playSfx('tap');
    const gender = btn.dataset.gender;
    $('genderGroup').querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    const curName = $('nicknameInput').value.trim();
    const nextName = curName === '존' || curName === '제인' || !curName ? (gender === 'female' ? '제인' : '존') : curName;
    $('nicknameInput').value = nextName;
    syncGenderLabels(gender);
    engine.updateProfile({ gender, nickname: nextName });
    refreshAvatar(true);
  });

  const bindToggle = (groupId, attr, key) => {
    const grp = $(groupId);
    if (!grp) return;
    grp.addEventListener('click', (e) => {
      const btn = e.target.closest(`[data-${attr}]`);
      if (!btn) return;
      audio.playSfx('tap');
      grp.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      engine.updateProfile({ [key]: Number(btn.dataset[attr]) });
      refreshAvatar(true);
    });
  };
  bindToggle('skinGroup', 'skin', 'skinTone');
  bindToggle('hairStyleGroup', 'hairstyle', 'hairStyle');
  bindToggle('hairGroup', 'hair', 'hair');
  bindToggle('accGroup', 'acc', 'accessory');
  bindToggle('outfitGroup', 'outfit', 'outfit');
  bindToggle('bottomGroup', 'bottom', 'bottom');
  bindToggle('itemGroup', 'item', 'commuteItem');

  const wardrobeTabs = $('wardrobeTabs');
  if (wardrobeTabs) {
    wardrobeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wtab]');
      if (!btn) return;
      audio.playSfx('tap');
      const target = btn.dataset.wtab;
      wardrobeTabs.querySelectorAll('[data-wtab]').forEach((t) => {
        const active = t === btn;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
      document.querySelectorAll('[data-wtab-pane]').forEach((pane) => {
        pane.classList.toggle('hidden', pane.dataset.wtabPane !== target);
      });
    });
  }

  const randomLookBtn = $('randomLookBtn');
  if (randomLookBtn) {
    randomLookBtn.addEventListener('click', () => {
      audio.playSfx('combo');
      const rInt = (n) => Math.floor(Math.random() * n);
      const patch = {
        skinTone: rInt(4),
        hairStyle: rInt(4),
        hair: rInt(6),
        accessory: rInt(4),
        outfit: rInt(6),
        bottom: rInt(4),
        commuteItem: rInt(4),
      };
      engine.updateProfile(patch);
      const syncGroup = (id, attr, val) => {
        const g = $(id);
        if (g) g.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset[attr]) === val)));
      };
      syncGroup('skinGroup', 'skin', patch.skinTone);
      syncGroup('hairStyleGroup', 'hairstyle', patch.hairStyle);
      syncGroup('hairGroup', 'hair', patch.hair);
      syncGroup('accGroup', 'acc', patch.accessory);
      syncGroup('outfitGroup', 'outfit', patch.outfit);
      syncGroup('bottomGroup', 'bottom', patch.bottom);
      syncGroup('itemGroup', 'item', patch.commuteItem);
      refreshAvatar(true);
    });
  }

  $('goStreetBtn').addEventListener('click', () => {
    audio.playSfx('tap');
    engine.setState(STATES.STREET);
  });
  $('backCustomizeBtn').addEventListener('click', () => engine.setState(STATES.CUSTOMIZE));
  const skyModeBtn = $('skyModeBtn');
  if (skyModeBtn) {
    updateSkyBtnLabel();
    skyModeBtn.addEventListener('click', () => {
      audio.playSfx('tap');
      const idx = SKY_CYCLE.indexOf(streetSkyMode);
      streetSkyMode = SKY_CYCLE[(idx + 1) % SKY_CYCLE.length];
      updateSkyBtnLabel();
    });
  }
  $('skipTutBtn').addEventListener('click', () => {
    engine.skipTutorial();
    renderOpening();
  });
  $('startShiftBtn').addEventListener('click', () => {
    audio.playSfx('tap');
    engine.startShift();
    renderPlayDeck();
  });
  const rushSkillBtn = $('rushSkillBtn');
  if (rushSkillBtn) {
    rushSkillBtn.addEventListener('click', () => {
      const res = engine.useRushSkill();
      if (res && res.ok) renderPlayDeck();
    });
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'e' && e.key !== 'E') return;
    const sec = $('secPlay');
    if (!sec || sec.classList.contains('hidden')) return;
    if (($('accountModal') && !$('accountModal').classList.contains('hidden'))
      || ($('logoModal') && !$('logoModal').classList.contains('hidden'))) return;
    const tag = (document.activeElement && document.activeElement.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const res = engine.useRushSkill();
    if (res && res.ok) {
      e.preventDefault();
      renderPlayDeck();
    }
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

  // Pace selector + 2D continuous geometric preview canvas (0.00px aligned with the 3 buttons above)
  const PACE_ORDER = ['relaxed', 'normal', 'rush'];
  const PACE_LABELS = { relaxed: '여유', normal: '보통', rush: '빠름' };
  const PACE_TEMPO = { relaxed: 0.88, normal: 1.0, rush: 1.15 };
  const PACE_DEMO_SPEED = { relaxed: 1.35, normal: 2.45, rush: 4.35 };
  let paceDemoPhase = 0;
  let paceDemoSpeed = PACE_DEMO_SPEED.normal;
  let paceDemoLastTs = performance.now();

  const drawPaceDemoFrame = (ts) => {
    const customizeVisible = !$('secCustomize').classList.contains('hidden');
    if (customizeVisible) {
      const dt = Math.min(0.05, Math.max(0.001, (ts - paceDemoLastTs) / 1000));
      paceDemoLastTs = ts;
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) paceDemoPhase += dt * paceDemoSpeed;

      // Update & render animated Locker Room Avatar Stage
      if (avatarJumpY > 0 || avatarJumpVel !== 0) {
        avatarJumpY += avatarJumpVel * dt;
        avatarJumpVel -= 520 * dt;
        if (avatarJumpY <= 0) {
          avatarJumpY = 0;
          avatarJumpVel = 0;
        }
      }
      for (const sp of avatarSparkles) {
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt * 1.4;
      }
      avatarSparkles = avatarSparkles.filter((sp) => sp.life > 0);
      renderAvatarPreview($('avatarPreview'), engine.getState().profile, reduced ? 0 : ts / 1000, avatarJumpY, avatarSparkles);

      // Render 2D geometric Pace Preview Canvas (Resurrect 64, integer pixels, strict floor collision)
      const cv = $('paceDemoCanvas');
      if (cv) {
        const ctx = cv.getContext('2d');
        if (ctx) {
          const W = cv.width;
          const H = cv.height;
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = '#2e222f';
          ctx.fillRect(0, 0, W, H);
          // 1) Left: 12-dot crisp pixel orbit ring (NO anti-aliased arc!)
          const c1x = 36, c1y = 34, r1 = 18;
          ctx.fillStyle = '#625565';
          for (let i = 0; i < 12; i++) {
            const a = (Math.PI * 2 * i) / 12;
            ctx.fillRect(Math.round(c1x + Math.cos(a) * r1) - 1, Math.round(c1y + Math.sin(a) * r1) - 1, 2, 2);
          }
          const ox = Math.round(c1x + Math.cos(paceDemoPhase) * r1);
          const oy = Math.round(c1y + Math.sin(paceDemoPhase) * r1);
          ctx.fillStyle = '#f9c22b';
          ctx.fillRect(ox - 4, oy - 4, 8, 8);
          ctx.fillStyle = '#fbff86';
          ctx.fillRect(ox - 2, oy - 2, 4, 4);

          // 2) Center: Parabolic pixel bounce pinned strictly ON top of floorY = 54 (never crosses floor!)
          const c2x = 105;
          const floorY = 54;
          const bounce = Math.abs(Math.sin(paceDemoPhase * 1.35));
          const squash = bounce < 0.14;
          const bw = squash ? 16 : 14;
          const bh = squash ? 11 : 14;
          const bottomY = Math.round(floorY - bounce * 30);
          const topY = bottomY - bh; // at bounce=0 -> topY + bh === floorY (54) exactly!
          // Floor platform line
          ctx.fillStyle = '#625565';
          ctx.fillRect(c2x - 16, floorY, 32, 3);
          ctx.fillStyle = '#9babbf';
          ctx.fillRect(c2x - 16, floorY, 32, 1);
          // Bouncing pixel block
          ctx.fillStyle = '#239063';
          ctx.fillRect(Math.round(c2x - bw / 2), topY, bw, bh);
          ctx.fillStyle = '#91db69';
          ctx.fillRect(Math.round(c2x - bw / 2) + 2, topY + 2, bw - 4, 3);
          ctx.strokeStyle = '#e7d5b3';
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(c2x - bw / 2) + 0.5, topY + 0.5, bw - 1, bh - 1);

          // 3) Right: 2D figure-8 pixel diamond (stepped pixel blocks)
          const c3x = Math.round(172 + Math.sin(paceDemoPhase * 0.9) * 18);
          const c3y = Math.round(34 + Math.sin(paceDemoPhase * 1.8) * 14);
          ctx.fillStyle = '#ea4f36';
          ctx.fillRect(c3x - 2, c3y - 8, 4, 16);
          ctx.fillRect(c3x - 6, c3y - 4, 12, 8);
          ctx.fillRect(c3x - 8, c3y - 2, 16, 4);
          ctx.fillStyle = '#fbff86';
          ctx.fillRect(c3x - 2, c3y - 2, 4, 4);
        }
      }
    } else {
      paceDemoLastTs = ts;
    }
    requestAnimationFrame(drawPaceDemoFrame);
  };
  requestAnimationFrame(drawPaceDemoFrame);

  let bgmMutedUi = false;
  let sfxMutedUi = false;
  const syncTopbarLabels = () => {
    const compact = window.innerWidth <= 640;
    const p = engine.getState().pace || 'normal';
    const paused = Boolean(engine.getState().paused);
    if ($('hudPaceBtn')) $('hudPaceBtn').textContent = compact ? PACE_LABELS[p] : `속도: ${PACE_LABELS[p]}`;
    if ($('bgmBtn')) $('bgmBtn').textContent = compact ? (bgmMutedUi ? '♪OFF' : '♪ON') : (bgmMutedUi ? '음악 꺼짐' : '음악 켜짐');
    if ($('sfxBtn')) $('sfxBtn').textContent = compact ? (sfxMutedUi ? 'FX×' : 'FX') : (sfxMutedUi ? '효과음 끔' : '효과음');
    if ($('pauseBtn')) $('pauseBtn').textContent = compact ? (paused ? '▶' : '⏸') : (paused ? '계속하기' : '일시정지');
    if ($('saveBtn')) $('saveBtn').textContent = '저장';
    if ($('accountBtn')) $('accountBtn').textContent = compact ? '계정' : '저장 계정';
  };

  const applyPace = (nextPace, notify = false) => {
    const p = PACE_ORDER.includes(nextPace) ? nextPace : 'normal';
    engine.setPace(p);
    if (audio.setTempoScale) audio.setTempoScale(PACE_TEMPO[p]);
    paceDemoSpeed = PACE_DEMO_SPEED[p];
    syncTopbarLabels();
    const pg = $('paceGroup');
    if (pg) {
      pg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pace === p)));
    }
    if (notify) showToast(`진행 속도를 '${PACE_LABELS[p]}'으로 바꿨습니다.`);
  };

  if ($('paceGroup')) {
    $('paceGroup').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pace]');
      if (!btn) return;
      audio.playSfx('tap');
      applyPace(btn.dataset.pace, false);
    });
  }

  if ($('hudPaceBtn')) {
    $('hudPaceBtn').addEventListener('click', () => {
      audio.playSfx('tap');
      const cur = engine.getState().pace || 'normal';
      const next = PACE_ORDER[(PACE_ORDER.indexOf(cur) + 1) % PACE_ORDER.length];
      applyPace(next, true);
    });
  }

  // Topbar audio / pause / save controls
  $('bgmBtn').addEventListener('click', () => {
    bgmMutedUi = audio.toggleBgmMute();
    $('bgmBtn').setAttribute('aria-pressed', String(bgmMutedUi));
    syncTopbarLabels();
  });
  $('sfxBtn').addEventListener('click', () => {
    sfxMutedUi = audio.toggleSfxMute();
    $('sfxBtn').setAttribute('aria-pressed', String(sfxMutedUi));
    syncTopbarLabels();
  });
  $('pauseBtn').addEventListener('click', () => {
    const nextPaused = !engine.getState().paused;
    engine.setPaused(nextPaused);
    syncTopbarLabels();
    showToast(nextPaused ? '일시정지되었습니다.' : '근무를 재개합니다!');
  });
  window.addEventListener('resize', syncTopbarLabels);
  syncTopbarLabels();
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

  // Top-left Logo Click -> Return to Home Screen (Customize Lobby)
  $('logoMenuBtn').addEventListener('click', () => {
    audio.playSfx('tap');
    engine.stopLoop();
    if (audio.stopBgm) audio.stopBgm();
    closeStoreBubble();
    if ($('accountModal')) $('accountModal').classList.add('hidden');
    if ($('pauseBtn')) $('pauseBtn').textContent = '일시정지';
    engine.setState(STATES.CUSTOMIZE);
    switchSection(STATES.CUSTOMIZE);
  });
  if ($('closeLogoModalBtn')) {
    $('closeLogoModalBtn').addEventListener('click', () => $('logoModal').classList.add('hidden'));
  }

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
  // Bind events & start locker-room avatar + pace demo loops IMMEDIATELY (0ms blank canvas!)
  bindEvents();
  switchSection(STATES.CUSTOMIZE);

  const [tutRes, ...storeRes] = await Promise.all([
    fetch('/albarush/data/tutorial-gen.json').then((r) => r.json()).catch(() => null),
    ...STORE_IDS.map((id) => fetch(`/albarush/data/stores/${id}.json`).then((r) => r.json())),
  ]);
  tutorialData = tutRes;
  for (const s of storeRes) {
    if (s && s.id) stores.push(s);
  }
  renderStoreList();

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
