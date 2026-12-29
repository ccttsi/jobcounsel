/**
 * ALBARUSH (알바러시) — App Assembly (Wires Chunks 0~5 strictly via EventBus)
 */

import { STATES, EVENTS, createEventBus } from './core/contracts.js';
import { createGameEngine } from './core/engine.js';
import { profileShift, isAdminSession } from './core/profiler.js';
import {
  GEAR_CATALOG,
  BOSS_STORIES,
  ACHIEVEMENTS,
  loadCareer,
  getRankInfo,
  getCareerModifiers,
  recordShiftResult,
  buyPerk,
  recordRegularVisit,
  getAllRegularBonds,
} from './core/career.js';
import { REGULAR_CUSTOMERS, getRegularGreeting } from './core/shift-systems.js';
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
  drawDeckStoreDiorama,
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

// Crisp 16x16 Pixel SVG Action Icons for Choice Buttons (instant visual scannability)
const PIXEL_CHOICE_ICONS = {
  R: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="9" y="2" width="4" height="2" fill="currentColor"/><rect x="8" y="3" width="2" height="4" fill="currentColor"/><rect x="11" y="4" width="3" height="2" fill="currentColor"/><rect x="6" y="6" width="4" height="2" fill="currentColor"/><rect x="4" y="8" width="4" height="2" fill="currentColor"/><rect x="2" y="10" width="4" height="4" fill="currentColor"/></svg>',
  I: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="2" width="5" height="2" fill="currentColor"/><rect x="2" y="4" width="2" height="5" fill="currentColor"/><rect x="9" y="4" width="2" height="5" fill="currentColor"/><rect x="4" y="9" width="5" height="2" fill="currentColor"/><rect x="9" y="9" width="2" height="2" fill="currentColor"/><rect x="11" y="11" width="3" height="3" fill="currentColor"/></svg>',
  A: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="2" height="14" fill="currentColor"/><rect x="1" y="7" width="14" height="2" fill="currentColor"/><rect x="5" y="5" width="6" height="6" fill="currentColor"/><rect x="3" y="3" width="2" height="2" fill="currentColor"/><rect x="11" y="11" width="2" height="2" fill="currentColor"/></svg>',
  S: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="3" width="4" height="3" fill="currentColor"/><rect x="9" y="3" width="4" height="3" fill="currentColor"/><rect x="2" y="5" width="12" height="4" fill="currentColor"/><rect x="4" y="9" width="8" height="2" fill="currentColor"/><rect x="6" y="11" width="4" height="2" fill="currentColor"/><rect x="7" y="13" width="2" height="1" fill="currentColor"/></svg>',
  E: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="10" width="12" height="3" fill="currentColor"/><rect x="2" y="5" width="2" height="5" fill="currentColor"/><rect x="7" y="3" width="2" height="7" fill="currentColor"/><rect x="12" y="5" width="2" height="5" fill="currentColor"/><rect x="4" y="7" width="3" height="3" fill="currentColor"/><rect x="9" y="7" width="3" height="3" fill="currentColor"/></svg>',
  C: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="2" width="10" height="12" fill="currentColor"/><rect x="5" y="4" width="6" height="8" fill="#ffffff"/><rect x="6" y="7" width="2" height="2" fill="currentColor"/><rect x="8" y="5" width="2" height="4" fill="currentColor"/></svg>',
  bolt: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="4" height="3" fill="currentColor"/><rect x="5" y="4" width="4" height="3" fill="currentColor"/><rect x="4" y="7" width="8" height="2" fill="currentColor"/><rect x="6" y="9" width="4" height="3" fill="currentColor"/><rect x="4" y="12" width="4" height="3" fill="currentColor"/></svg>',
  clock: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="2" width="8" height="2" fill="currentColor"/><rect x="4" y="12" width="8" height="2" fill="currentColor"/><rect x="2" y="4" width="2" height="8" fill="currentColor"/><rect x="12" y="4" width="2" height="8" fill="currentColor"/><rect x="7" y="4" width="2" height="5" fill="currentColor"/><rect x="9" y="7" width="2" height="2" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="2" width="10" height="3" fill="currentColor"/><rect x="3" y="5" width="10" height="4" fill="currentColor"/><rect x="4" y="9" width="8" height="2" fill="currentColor"/><rect x="6" y="11" width="4" height="2" fill="currentColor"/><rect x="7" y="13" width="2" height="1" fill="currentColor"/></svg>',
  fire: '<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="2" height="3" fill="currentColor"/><rect x="5" y="4" width="6" height="3" fill="currentColor"/><rect x="3" y="7" width="10" height="4" fill="currentColor"/><rect x="4" y="11" width="8" height="3" fill="currentColor"/><rect x="6" y="8" width="4" height="4" fill="#fff3cc"/></svg>',
};

function getPrimaryAxis(item) {
  if (!item) return 'R';
  if (item.axis && PIXEL_CHOICE_ICONS[item.axis]) return item.axis;
  const r = item.riasec;
  if (r && typeof r === 'object') {
    let best = 'R';
    let bestV = -1;
    for (const k of ['R', 'I', 'A', 'S', 'E', 'C']) {
      if ((r[k] || 0) > bestV) {
        bestV = r[k] || 0;
        best = k;
      }
    }
    return best;
  }
  return 'R';
}

function createChoiceIconEl(item, fallbackKey) {
  const axis = getPrimaryAxis(item);
  const icoKey = (item && item.icon && PIXEL_CHOICE_ICONS[item.icon]) ? item.icon : (fallbackKey && PIXEL_CHOICE_ICONS[fallbackKey] ? fallbackKey : axis);
  const span = document.createElement('span');
  span.className = `ar-choice-ico is-axis-${axis}`;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = PIXEL_CHOICE_ICONS[icoKey] || PIXEL_CHOICE_ICONS.R;
  return span;
}

// Exaggerated Tactile Juice Engine: Pixel Shards + Shockwave + Squish-Bounce + Screen Micro-Shake
let juiceCanvas = null;
let juiceParticles = [];
let juiceRings = [];
let juiceRafId = null;
let juiceLastTs = 0;

function ensureJuiceCanvas() {
  if (juiceCanvas && juiceCanvas.isConnected) return juiceCanvas;
  juiceCanvas = document.createElement('canvas');
  juiceCanvas.id = 'arJuiceCanvas';
  document.body.appendChild(juiceCanvas);
  const syncSize = () => {
    if (!juiceCanvas) return;
    juiceCanvas.width = Math.max(1, window.innerWidth);
    juiceCanvas.height = Math.max(1, window.innerHeight);
  };
  syncSize();
  window.addEventListener('resize', syncSize);
  return juiceCanvas;
}

function runJuiceLoop(ts) {
  if (!juiceCanvas) {
    juiceRafId = null;
    return;
  }
  const ctx = juiceCanvas.getContext('2d');
  if (!ctx) {
    juiceRafId = null;
    return;
  }
  const dt = Math.min(0.05, Math.max(0.004, (ts - juiceLastTs) / 1000));
  juiceLastTs = ts;
  ctx.clearRect(0, 0, juiceCanvas.width, juiceCanvas.height);

  for (const ring of juiceRings) {
    ring.age += dt;
    const p = Math.min(1, ring.age / ring.dur);
    const rad = Math.round(ring.r0 + (ring.r1 - ring.r0) * (1 - Math.pow(1 - p, 3)));
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = Math.max(2, Math.round(4 * (1 - p)));
    ctx.strokeRect(Math.round(ring.x - rad), Math.round(ring.y - rad * 0.65), rad * 2, Math.round(rad * 1.3));
    ctx.restore();
  }
  juiceRings = juiceRings.filter((r) => r.age < r.dur);

  for (const pt of juiceParticles) {
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 760 * dt;
    pt.vx *= 0.96;
    const life = Math.max(0, 1 - pt.age / pt.dur);
    const sz = Math.max(2, Math.round(pt.size * (0.45 + 0.55 * life)));
    ctx.save();
    ctx.globalAlpha = life;
    ctx.fillStyle = pt.color;
    const rx = Math.round(pt.x - sz / 2);
    const ry = Math.round(pt.y - sz / 2);
    ctx.fillRect(rx, ry, sz, sz);
    if (pt.outline) {
      ctx.fillStyle = '#2a444d';
      ctx.fillRect(rx, ry + sz, sz, 1);
    }
    ctx.restore();
  }
  juiceParticles = juiceParticles.filter((p) => p.age < p.dur);

  if (juiceParticles.length > 0 || juiceRings.length > 0) {
    juiceRafId = requestAnimationFrame(runJuiceLoop);
  } else {
    ctx.clearRect(0, 0, juiceCanvas.width, juiceCanvas.height);
    juiceRafId = null;
  }
}

function spawnChoiceJuice(btnEl, evt, opts = {}) {
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const count = opts.count != null ? opts.count : 22;
  const doShake = opts.shake !== false;
  const tapClass = opts.tapClass || 'is-juicy-press';

  if (btnEl) {
    btnEl.classList.remove(tapClass);
    void btnEl.offsetWidth;
    btnEl.classList.add(tapClass);
    if (tapClass === 'is-juicy-tap') {
      setTimeout(() => btnEl.classList.remove(tapClass), 240);
    }
  }

  if (reduced) return;

  if (doShake) {
    const mainEl = $('appMain');
    if (mainEl) {
      mainEl.classList.remove('is-micro-shake');
      void mainEl.offsetWidth;
      mainEl.classList.add('is-micro-shake');
      setTimeout(() => mainEl.classList.remove('is-micro-shake'), 200);
    }
    if (renderer && typeof renderer.triggerShake === 'function') {
      renderer.triggerShake(0.2);
    }
  }

  const cv = ensureJuiceCanvas();
  let cx = cv.width / 2;
  let cy = cv.height / 2;
  if (evt && typeof evt.clientX === 'number' && evt.clientX > 0 && evt.clientY > 0) {
    cx = evt.clientX;
    cy = evt.clientY;
  } else if (btnEl) {
    const r = btnEl.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
  }

  const colors = opts.colors || ['#f26a3d', '#18a999', '#f4b829', '#fffdf7', '#2a444d'];
  juiceRings.push({ x: cx, y: cy, r0: 14, r1: opts.ringMax || 58, age: 0, dur: 0.28, color: '#f4b829' });
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const spd = (opts.speed || 150) + Math.random() * 210;
    juiceParticles.push({
      x: cx + (Math.random() - 0.5) * 16,
      y: cy + (Math.random() - 0.5) * 10,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 95 - Math.random() * 75,
      size: 4 + Math.floor(Math.random() * 5),
      color: colors[i % colors.length],
      outline: i % 3 === 0,
      age: 0,
      dur: 0.34 + Math.random() * 0.16,
    });
  }
  if (!juiceRafId) {
    juiceLastTs = performance.now();
    juiceRafId = requestAnimationFrame(runJuiceLoop);
  }
}

function triggerJuicyChoice(btnEl, evt, containerEl, onCommit) {
  if (containerEl && containerEl.dataset.choiceBusy === '1') return;
  if (containerEl) containerEl.dataset.choiceBusy = '1';
  audio.playSfx('combo');
  spawnChoiceJuice(btnEl, evt, { count: 22, shake: true, tapClass: 'is-juicy-press' });
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => {
    if (containerEl) delete containerEl.dataset.choiceBusy;
    onCommit();
  }, reduced ? 20 : 185);
}

function renderDeckSceneIcon(canvas, st, ev) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#eef6f2';
  ctx.fillRect(0, 0, W, H);

  const store = st && st.store;
  const isBoss = (st && st.fsmState === STATES.BOSS_FIGHT) || !ev;
  if (isBoss && store && store.boss && store.boss.spriteId) {
    drawBossPortrait(ctx, 0, 0, 2, store.boss.spriteId, 0, true);
    return;
  }

  // Cute 16x16 pixel situation illustration scaled 6x (96x96) based on store & event kind
  const s = 6;
  const px = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(x * s, y * s, w * s, h * s);
  };
  const sid = (store && store.id) || 'store-1';
  const bgMap = {
    'store-1': '#ffe9df',
    'store-2': '#e1effa',
    'store-3': '#fce6f4',
    'store-4': '#e2f7ec',
    'store-5': '#fff3d6',
    'store-6': '#e7edf9',
  };
  px(0, 0, 16, 16, bgMap[sid] || '#eef6f2');
  // Subtle corner pixel frame
  px(1, 1, 14, 1, '#2a444d');
  px(1, 14, 14, 1, '#2a444d');
  px(1, 1, 1, 14, '#2a444d');
  px(14, 1, 1, 14, '#2a444d');
  px(2, 2, 12, 12, '#fffdf7');

  // Cute pixel customer head + exclamation spark
  const skin = '#f6d5b8';
  const hairColors = { 'store-1': '#3b2c26', 'store-2': '#2b3d66', 'store-3': '#9e2b6b', 'store-4': '#6b4226', 'store-5': '#2a2a33', 'store-6': '#334a54' };
  const shirtColors = { 'store-1': '#f26a3d', 'store-2': '#1e88b5', 'store-3': '#d9468f', 'store-4': '#18a999', 'store-5': '#e09f1f', 'store-6': '#3f62a3' };
  const hair = hairColors[sid] || '#2a3441';
  const shirt = shirtColors[sid] || '#18a999';

  // Hair & head
  px(5, 4, 6, 2, hair);
  px(4, 5, 1, 3, hair);
  px(11, 5, 1, 3, hair);
  px(5, 6, 6, 4, skin);
  // Eyes & surprised/chatting mouth
  px(6, 7, 1, 1, '#1f303d');
  px(9, 7, 1, 1, '#1f303d');
  px(7, 9, 2, 1, '#c94c26');
  // Shoulders
  px(4, 10, 8, 4, shirt);
  px(6, 10, 4, 2, '#fffdf7');
  // Vivid alert/speech pixel spark in top-right!
  const sparkColor = ev && ev.type === 'minigame' ? '#f4b829' : '#f26a3d';
  px(12, 2, 2, 3, sparkColor);
  px(12, 6, 2, 1, sparkColor);
}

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

const UI_PIXEL_ICONS = {
  bolt: '<svg class="ar-px-ico-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="4" height="3" fill="#f26a3d"/><rect x="5" y="4" width="4" height="3" fill="#f4b829"/><rect x="4" y="7" width="8" height="2" fill="#f4b829"/><rect x="6" y="9" width="4" height="3" fill="#f26a3d"/><rect x="4" y="12" width="4" height="3" fill="#f26a3d"/></svg>',
  bubble: '<svg class="ar-px-ico-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="2" width="12" height="9" fill="#18a999"/><rect x="4" y="4" width="8" height="5" fill="#fffdf7"/><rect x="5" y="6" width="2" height="1" fill="#1d313a"/><rect x="9" y="6" width="2" height="1" fill="#1d313a"/><rect x="4" y="11" width="3" height="2" fill="#18a999"/><rect x="3" y="13" width="2" height="1" fill="#18a999"/></svg>',
  clock: '<svg class="ar-px-ico-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="2" width="8" height="2" fill="currentColor"/><rect x="4" y="12" width="8" height="2" fill="currentColor"/><rect x="2" y="4" width="2" height="8" fill="currentColor"/><rect x="12" y="4" width="2" height="8" fill="currentColor"/><rect x="7" y="4" width="2" height="5" fill="currentColor"/><rect x="9" y="7" width="2" height="2" fill="currentColor"/></svg>',
  fire: '<svg class="ar-px-ico-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="7" y="1" width="2" height="3" fill="#f26a3d"/><rect x="5" y="4" width="6" height="3" fill="#f26a3d"/><rect x="3" y="7" width="10" height="4" fill="#f26a3d"/><rect x="4" y="11" width="8" height="3" fill="#f4b829"/><rect x="6" y="8" width="4" height="4" fill="#fff3cc"/></svg>',
};

// 2026-12-29 첫 방문자 QA: 장비 상점·업적의 «작은 색 네모»를 픽셀 SVG 아이콘으로 명확히
const SHOP_PIXEL_ICONS = {
  sneakers: '<rect x="3" y="4" width="4" height="4"/><rect x="3" y="8" width="8" height="4"/><rect x="11" y="9" width="3" height="3"/><rect x="2" y="12" width="13" height="2"/>',
  gold_apron: '<rect x="5" y="1" width="2" height="3"/><rect x="9" y="1" width="2" height="3"/><rect x="4" y="4" width="8" height="4"/><rect x="1" y="8" width="2" height="1"/><rect x="13" y="8" width="2" height="1"/><rect x="3" y="8" width="10" height="6"/>',
  espresso: '<rect x="5" y="1" width="1" height="3"/><rect x="8" y="1" width="1" height="2"/><rect x="10" y="2" width="1" height="2"/><rect x="3" y="5" width="8" height="2"/><rect x="4" y="7" width="6" height="5"/><rect x="5" y="12" width="4" height="1"/><rect x="11" y="6" width="2" height="1"/><rect x="13" y="7" width="1" height="3"/><rect x="11" y="10" width="2" height="1"/>',
  clover_pin: '<rect x="4" y="2" width="3" height="3"/><rect x="9" y="2" width="3" height="3"/><rect x="4" y="6" width="3" height="3"/><rect x="9" y="6" width="3" height="3"/><rect x="7" y="5" width="2" height="2"/><rect x="7" y="9" width="2" height="5"/><rect x="4" y="12" width="3" height="1"/>',
  chronograph: '<rect x="6" y="1" width="4" height="2"/><rect x="6" y="13" width="4" height="2"/><rect x="5" y="3" width="6" height="2"/><rect x="5" y="11" width="6" height="2"/><rect x="3" y="5" width="2" height="6"/><rect x="11" y="5" width="2" height="6"/><rect x="7" y="5" width="2" height="4"/><rect x="9" y="8" width="2" height="2"/>',
  vip_badge: '<rect x="7" y="1" width="2" height="2"/><rect x="5" y="3" width="6" height="2"/><rect x="2" y="5" width="12" height="2"/><rect x="5" y="7" width="6" height="2"/><rect x="4" y="9" width="3" height="3"/><rect x="9" y="9" width="3" height="3"/>',
  first_shift: '<rect x="4" y="2" width="2" height="12"/><rect x="6" y="3" width="7" height="2"/><rect x="6" y="5" width="5" height="2"/><rect x="6" y="7" width="3" height="2"/>',
  combo_8: '<rect x="7" y="1" width="4" height="3"/><rect x="5" y="4" width="4" height="3"/><rect x="4" y="7" width="8" height="2"/><rect x="6" y="9" width="4" height="3"/><rect x="4" y="12" width="4" height="3"/>',
  zero_miss: '<rect x="2" y="7" width="2" height="2"/><rect x="4" y="9" width="2" height="2"/><rect x="6" y="11" width="2" height="2"/><rect x="8" y="9" width="2" height="2"/><rect x="10" y="7" width="2" height="2"/><rect x="12" y="5" width="2" height="2"/>',
  rank_s: '<rect x="5" y="2" width="6" height="2"/><rect x="4" y="4" width="2" height="2"/><rect x="5" y="6" width="6" height="2"/><rect x="10" y="8" width="2" height="2"/><rect x="4" y="10" width="6" height="2"/>',
  all_stores: '<rect x="2" y="3" width="3" height="3"/><rect x="7" y="3" width="3" height="3"/><rect x="12" y="3" width="3" height="3"/><rect x="2" y="10" width="3" height="3"/><rect x="7" y="10" width="3" height="3"/><rect x="12" y="10" width="3" height="3"/>',
  rich_100k: '<rect x="4" y="3" width="8" height="2"/><rect x="3" y="6" width="10" height="2"/><rect x="4" y="9" width="8" height="2"/><rect x="3" y="12" width="10" height="2"/>',
};
const GEAR_ICON_INK = { gold_apron: '#1d313a' };
function shopPixelIcon(id, fallback) {
  const shapes = SHOP_PIXEL_ICONS[id];
  if (!shapes) return fallback || '';
  return `<svg viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true" fill="currentColor">${shapes}</svg>`;
}

function updateSkyBtnLabel() {
  const btn = $('skyModeBtn');
  if (!btn) return;
  if (streetSkyMode === 'auto') {
    btn.innerHTML = `${UI_PIXEL_ICONS.clock} 실시간 · ${SKY_LABELS[getSkyPhase('auto')] || '심야'}`;
  } else {
    btn.innerHTML = `${UI_PIXEL_ICONS.clock} 미리보기 · ${SKY_LABELS[streetSkyMode] || streetSkyMode}`;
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

// Principle #10: Tactile Rolling Wage Counter (zero width shift)
let displayedWage = 0;
let targetWage = 0;
let wageRollRaf = null;
function setRollingWage(nextVal) {
  const el = $('hudWage');
  if (!el) return;
  const target = Math.max(0, Math.round(Number(nextVal) || 0));
  if (displayedWage === 0 || Math.abs(target - displayedWage) < 40) {
    displayedWage = target;
    targetWage = target;
    el.textContent = `${target.toLocaleString()}원`;
    return;
  }
  if (target === targetWage) return;
  targetWage = target;
  el.classList.remove('is-wage-pop');
  void el.offsetWidth;
  el.classList.add('is-wage-pop');
  if (wageRollRaf) cancelAnimationFrame(wageRollRaf);
  const startVal = displayedWage;
  const startTs = performance.now();
  const durMs = 200;
  const stepRoll = (now) => {
    const p = Math.min(1, (now - startTs) / durMs);
    const ease = 1 - Math.pow(1 - p, 3);
    displayedWage = Math.round(startVal + (targetWage - startVal) * ease);
    el.textContent = `${displayedWage.toLocaleString()}원`;
    if (p < 1) {
      wageRollRaf = requestAnimationFrame(stepRoll);
    } else {
      displayedWage = targetWage;
      wageRollRaf = null;
      el.classList.remove('is-wage-pop');
    }
  };
  wageRollRaf = requestAnimationFrame(stepRoll);
}

// Principle #15: Lightweight 0.28s 4-band GPU Pixel Shutter Transition
function playPixelTransition() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let el = document.getElementById('pixelShutter');
  if (!el) {
    el = document.createElement('div');
    el.id = 'pixelShutter';
    el.className = 'ar-pixel-shutter';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span></span><span></span><span></span><span></span>';
    document.body.appendChild(el);
  }
  el.classList.remove('is-go');
  void el.offsetWidth;
  el.classList.add('is-go');
}

function updateHud(st) {
  const secLeft = Math.ceil(st.remainingSec);
  const timerEl = $('hudTimer');
  if (timerEl) {
    timerEl.textContent = `${secLeft}초`;
    const timerChip = timerEl.closest('.ar-hud-chip');
    if (timerChip) timerChip.classList.toggle('is-urgent', secLeft <= 15);
  }
  setRollingWage(st.wageTotal);
  $('hudCombo').textContent = st.activeModifier === 'fever2x' ? `${st.combo} ×2` : `${st.combo}`;

  // Sync Fever Gauge & Store Active Rush Skill HUD
  const feverBox = $('feverBox');
  const feverLabel = $('feverLabel');
  const feverPct = $('feverPct');
  const feverFill = $('feverFill');
  if (feverBox && feverFill && feverPct) {
    const pct = Math.max(0, Math.min(100, Number(st.feverGauge || 0)));
    feverBox.classList.toggle('is-fever', Boolean(st.feverActive));
    if (feverLabel) feverLabel.innerHTML = st.feverActive ? `${UI_PIXEL_ICONS.fire} FEVER ×2!` : 'FEVER';
    feverPct.textContent = `${pct}%`;
    feverFill.style.transform = `scaleX(${(pct / 100).toFixed(3)})`;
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
          streetSkyMode,
          careerState.stores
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
      <span class="ar-store-desc">${st.cardLine || st.tagline || ''}</span>
    `;
    btn.title = `${st.name} — ${st.tagline || ''}`;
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
        drawTutorialScene(ctx, 400, 240, st.store, st.profile, ts / 1000, talking, drawPlayerSprite, drawBossSprite, streetSkyMode);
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
    if (tutCharIdx < tutFullText.length && audio.playVoiceBlip) {
      const stNow = engine.getState();
      audio.playVoiceBlip((stNow && stNow.store && stNow.store.id) || 'default');
    }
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

const TUT_PACE_LABELS = { very_slow: '매우느림', slow: '느림', relaxed: '느림', normal: '보통', fast: '빠르게', rush: '빠르게', very_fast: '매우빠르게' };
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

  // Profile mini-chips (clean shift metadata without unnecessary item clutter)
  const chipsWrap = $('tutProfileChips');
  if (chipsWrap && st.profile) {
    const p = st.profile;
    const labels = [`대타: ${p.nickname || '존'}`, `속도: ${paceLabel}`, '시프트: 105초'];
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
    nextBtn.textContent = '▼ 내 선택 보기';
    if (padHint) padHint.textContent = '사장님 말을 듣고 [내 선택 보기]를 눌러 봐!';
    typeDialogueText(`"${node.storyLead}"`);
    return;
  }

  // Choices phase
  tutPhase = 'choices';
  $('tutStepBadge').textContent = `대화 ${nodeIdx + 1} / ${nodes.length}`;
  advRow.classList.add('hidden');
  optWrap.classList.remove('hidden');
  optWrap.innerHTML = '';
  delete optWrap.dataset.choiceBusy;
  if (typeof engine.markTutorialChoicesShown === 'function') engine.markTutorialChoicesShown();
  typeDialogueText(`"${node.prompt}"`);

  node.options.forEach((opt, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-choice-btn';
    const numSpan = document.createElement('span');
    numSpan.className = 'ar-choice-num';
    numSpan.textContent = String(idx + 1);
    const icoSpan = createChoiceIconEl(opt, opt.icon);
    const labelSpan = document.createElement('span');
    labelSpan.className = 'ar-choice-label';
    labelSpan.textContent = opt.label;
    b.appendChild(numSpan);
    b.appendChild(icoSpan);
    b.appendChild(labelSpan);
    if (opt.tradeoffTag) {
      const tagSpan = document.createElement('span');
      tagSpan.className = 'ar-tradeoff-tag';
      tagSpan.textContent = opt.tradeoffTag;
      b.appendChild(tagSpan);
    }
    b.addEventListener('click', (e) => {
      triggerJuicyChoice(b, e, optWrap, () => {
        const res = engine.answerTutorial(opt.id);
        if (res && res.done) renderOpening();
        else {
          tutPhase = 'story';
          renderTutorialBeat();
        }
      });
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
let openSelectedZoneIdx = 0;
let openZoneRects = [];
let openPlayerCur = { x: 160, y: 240 };
let openPlayerTarget = { x: 160, y: 240 };

function selectOpeningZone(idx, withSfx = true) {
  openSelectedZoneIdx = Math.max(0, Math.min(3, idx));
  const r = openZoneRects[openSelectedZoneIdx];
  if (r) {
    openPlayerTarget = { x: r.cx, y: r.cy };
  }
  const grid = $('openZonesGrid');
  if (grid) {
    grid.querySelectorAll('.ar-open-zone-chip').forEach((el, i) => {
      el.classList.toggle('is-active', i === openSelectedZoneIdx);
    });
  }
  if (withSfx) audio.playSfx('tap');
}

function startOpenLoop() {
  stopOpenLoop();
  const tick = (ts) => {
    const cv = $('openSceneCanvas');
    if (cv && !$('secOpening').classList.contains('hidden')) {
      const ctx = cv.getContext('2d');
      const st = engine.getState();
      // Smoothly move character toward clicked zone
      openPlayerCur.x += (openPlayerTarget.x - openPlayerCur.x) * 0.22;
      openPlayerCur.y += (openPlayerTarget.y - openPlayerCur.y) * 0.22;
      if (ctx && st.store) {
        ctx.save();
        ctx.scale(cv.width / 640, cv.height / 400);
        openZoneRects = drawOpeningPreview(
          ctx,
          640,
          400,
          st.store,
          st.profile,
          ts / 1000,
          drawBossSprite,
          drawPlayerSprite,
          openSelectedZoneIdx,
          openPlayerCur,
          streetSkyMode
        ) || [];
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
  openSelectedZoneIdx = 0;
  const z0 = (store.zones && store.zones[0]) || { x: 0.25, y: 0.68 };
  const initX = Math.max(82, Math.min(640 - 82, Math.round(z0.x * 640)));
  const initY = Math.max(Math.round(400 * 0.27) + 52, Math.min(400 - 50, Math.round(z0.y * 400)));
  openPlayerCur = { x: initX, y: initY };
  openPlayerTarget = { x: initX, y: initY };
  $('openStoreName').textContent = store.name;
  $('openBossName').textContent = `${store.boss.name} · ${store.boss.outfit}`;
  const cStore = (careerState.stores && careerState.stores[store.id]) || null;
  const epNum = cStore ? Math.min(3, cStore.unlockedEp || 1) : 1;
  const storyPack = BOSS_STORIES[store.id];
  const epObj = storyPack && storyPack.episodes[epNum - 1];
  const hookLine = epObj ? `[Ep.${epObj.ep} · ${epObj.title}] "${epObj.line}"` : `"${store.openingHook}"`;
  $('openHookLine').textContent = hookLine;
  const fcPill = $('openForecastPill');
  if (fcPill) {
    const fc = st.forecast || (engine.rollForecast && engine.rollForecast());
    if (fc) {
      fcPill.textContent = `${fc.icon} 오늘의 변수: ${fc.title} — ${fc.summary}`;
      fcPill.classList.remove('hidden');
    } else {
      fcPill.classList.add('hidden');
    }
  }
  if ($('openAxisBadge')) {
    const starsStr = cStore && cStore.stars > 0 ? ` · ${'★'.repeat(cStore.stars)}${'☆'.repeat(3 - cStore.stars)}` : '';
    $('openAxisBadge').textContent = (AXIS_BADGE_MAP[store.primaryAxis] || '출근 준비') + starsStr;
  }
  const zonesGrid = $('openZonesGrid');
  if (zonesGrid) {
    zonesGrid.innerHTML = '';
    (store.zones || []).forEach((z, zi) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'ar-open-zone-chip' + (zi === openSelectedZoneIdx ? ' is-active' : '');
      const dot = document.createElement('span');
      dot.className = 'ar-open-zone-dot';
      const txt = document.createElement('span');
      txt.textContent = z.label;
      chip.appendChild(dot);
      chip.appendChild(txt);
      chip.addEventListener('click', (e) => {
        spawnChoiceJuice(chip, e, { count: 8, shake: false, tapClass: 'is-juicy-tap', ringMax: 30 });
        selectOpeningZone(zi, true);
      });
      zonesGrid.appendChild(chip);
    });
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
  if (!wrap) return;
  wrap.innerHTML = '';
  const list = st.activeQueue || [];
  wrap.classList.toggle('has-3', list.length >= 3);
  const slotCount = Math.max(2, list.length);
  for (let i = 0; i < slotCount; i++) {
    const q = list[i];
    if (!q) {
      const ph = document.createElement('div');
      ph.className = 'ar-queue-slot-empty';
      ph.setAttribute('aria-hidden', 'true');
      ph.innerHTML = '<span>대기 슬롯</span>';
      wrap.appendChild(ph);
      continue;
    }
    const ratio = Math.max(0, Math.min(1, q.remainingSec / Math.max(1, q.maxSec || 22)));
    const sec = Math.ceil(q.remainingSec);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-queue-btn' + (st.activeEntry && st.activeEntry.id === q.id ? ' is-active' : '');
    b.dataset.qid = q.id;
    const barCls = ratio <= 0.25 ? ' is-danger' : ratio <= 0.55 ? ' is-warn' : '';
    const secCls = sec <= 5 ? ' is-urgent' : '';
    b.innerHTML = `<span class="ar-q-top"><span class="ar-q-title">${q.event.title}</span><span class="ar-q-sec${secCls}">${sec}초</span></span><span class="ar-q-bar"><i class="ar-q-fill${barCls}" style="transform:scaleX(${ratio.toFixed(3)})"></i></span>`;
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
    const sec = Math.ceil(q.remainingSec);
    const secEl = b.querySelector('.ar-q-sec');
    if (secEl) {
      secEl.textContent = `${sec}초`;
      secEl.classList.toggle('is-urgent', sec <= 5);
    }
    const fill = b.querySelector('.ar-q-fill');
    if (fill) {
      fill.style.transform = `scaleX(${ratio.toFixed(3)})`;
      fill.classList.toggle('is-danger', ratio <= 0.25);
      fill.classList.toggle('is-warn', ratio > 0.25 && ratio <= 0.55);
    }
  }
}

const MINI_PIXEL_ICONS = {
  target: '<svg class="ar-mg-px-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="3" width="10" height="10" fill="#ea4f36"/><rect x="5" y="5" width="6" height="6" fill="#fffdf7"/><rect x="7" y="7" width="2" height="2" fill="#ea4f36"/><rect x="7" y="1" width="2" height="3" fill="#1d313a"/><rect x="7" y="12" width="2" height="3" fill="#1d313a"/><rect x="1" y="7" width="3" height="2" fill="#1d313a"/><rect x="12" y="7" width="3" height="2" fill="#1d313a"/></svg>',
  decoy: '<svg class="ar-mg-px-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="2" width="12" height="12" fill="#1d313a"/><rect x="3" y="3" width="10" height="10" fill="#ffe0db"/><rect x="5" y="5" width="2" height="2" fill="#c9352b"/><rect x="9" y="5" width="2" height="2" fill="#c9352b"/><rect x="7" y="7" width="2" height="2" fill="#c9352b"/><rect x="5" y="9" width="2" height="2" fill="#c9352b"/><rect x="9" y="9" width="2" height="2" fill="#c9352b"/></svg>',
  cardBack: '<svg class="ar-mg-px-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="2" y="2" width="4" height="4" fill="#7ef7c8"/><rect x="10" y="2" width="4" height="4" fill="#7ef7c8"/><rect x="6" y="6" width="4" height="4" fill="#fffdf7"/><rect x="2" y="10" width="4" height="4" fill="#7ef7c8"/><rect x="10" y="10" width="4" height="4" fill="#7ef7c8"/></svg>',
  check: '<svg class="ar-mg-px-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="8" width="2" height="2" fill="currentColor"/><rect x="5" y="10" width="2" height="2" fill="currentColor"/><rect x="7" y="8" width="2" height="2" fill="currentColor"/><rect x="9" y="6" width="2" height="2" fill="currentColor"/><rect x="11" y="4" width="2" height="2" fill="currentColor"/></svg>',
  custs: [
    '<svg class="ar-mg-cust-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="4" y="2" width="8" height="3" fill="#4b352a"/><rect x="4" y="5" width="8" height="6" fill="#f5cba7"/><rect x="6" y="7" width="1" height="2" fill="#1d313a"/><rect x="9" y="7" width="1" height="2" fill="#1d313a"/><rect x="7" y="9" width="2" height="1" fill="#c95d6b"/><rect x="3" y="11" width="10" height="4" fill="#f26a3d"/></svg>',
    '<svg class="ar-mg-cust-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="2" width="10" height="4" fill="#293859"/><rect x="4" y="5" width="8" height="6" fill="#e6ba91"/><rect x="6" y="7" width="1" height="2" fill="#1d313a"/><rect x="9" y="7" width="1" height="2" fill="#1d313a"/><rect x="7" y="9" width="2" height="1" fill="#8f5d42"/><rect x="3" y="11" width="10" height="4" fill="#18a999"/></svg>',
    '<svg class="ar-mg-cust-svg" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true"><rect x="3" y="2" width="10" height="4" fill="#c864a0"/><rect x="4" y="5" width="8" height="6" fill="#fde4c8"/><rect x="6" y="7" width="1" height="2" fill="#1d313a"/><rect x="9" y="7" width="1" height="2" fill="#1d313a"/><rect x="7" y="9" width="2" height="1" fill="#c95d6b"/><rect x="3" y="11" width="10" height="4" fill="#4d65b4"/></svg>',
  ],
};

function buildPipsHtml(done, total) {
  const n = Math.max(1, total || 1);
  let out = '<span class="ar-mg-pips" aria-hidden="true">';
  for (let i = 0; i < n; i++) {
    out += `<span class="ar-mg-pip${i < done ? ' is-done' : ''}"></span>`;
  }
  return out + '</span>';
}

function renderMiniGameDeck(entry, ms) {
  const body = $('deckBody');
  body.innerHTML = '';
  if (!ms) return;

  if (ms.mechanic === 'reaction_catch') {
    body.innerHTML = `
      <div class="ar-mg-top-bar">
        <span class="ar-mg-top-lbl">아이템 캐치</span>
        ${buildPipsHtml(ms.hits || 0, ms.targetHits || 2)}
        <span class="ar-mg-top-num">${ms.hits || 0} / ${ms.targetHits || 2}</span>
      </div>
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="360" aria-label="낙하 도형 직접 터치 영역"></canvas>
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
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="300" aria-label="원형 궤도 타이밍 링"></canvas>
      <div class="ar-mg-row is-single">
        <button type="button" id="mgRhythmBtn" class="ar-btn ar-btn-primary" style="width:100%;">지금 맞춰 탭! (${ms.hits || 0} / ${ms.targetHits || 2})</button>
      </div>
    `;
    const fire = (e) => {
      spawnChoiceJuice($('mgRhythmBtn'), e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 30 });
      engine.interactMiniGame('tap');
      renderPlayDeck();
    };
    $('mgCanvas').addEventListener('pointerdown', fire);
    $('mgRhythmBtn').addEventListener('click', fire);
  } else if (ms.mechanic === 'physics_balance') {
    body.innerHTML = `
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="290" aria-label="2D 상하좌우 균형 필드"></canvas>
      <div class="ar-dpad">
        <button type="button" id="mgLeftBtn" class="ar-btn ar-btn-sm ar-btn-gold" aria-label="왼쪽">◀</button>
        <button type="button" id="mgUpBtn" class="ar-btn ar-btn-sm ar-btn-gold" aria-label="위로">▲</button>
        <button type="button" id="mgDownBtn" class="ar-btn ar-btn-sm ar-btn-gold" aria-label="아래">▼</button>
        <button type="button" id="mgRightBtn" class="ar-btn ar-btn-sm ar-btn-gold" aria-label="오른쪽">▶</button>
      </div>
    `;
    const cv = $('mgCanvas');
    let dragging = false;
    const steerFromEvent = (e) => {
      const r = cv.getBoundingClientRect();
      engine.interactMiniGame('steer', {
        x: (e.clientX - r.left) / Math.max(1, r.width),
        y: (e.clientY - r.top) / Math.max(1, r.height),
      });
    };
    cv.addEventListener('pointerdown', (e) => { dragging = true; steerFromEvent(e); });
    cv.addEventListener('pointermove', (e) => { if (dragging) steerFromEvent(e); });
    cv.addEventListener('pointerup', () => { dragging = false; });
    cv.addEventListener('pointercancel', () => { dragging = false; });
    $('mgLeftBtn').addEventListener('click', () => engine.interactMiniGame('left'));
    $('mgRightBtn').addEventListener('click', () => engine.interactMiniGame('right'));
    $('mgUpBtn').addEventListener('click', () => engine.interactMiniGame('up'));
    $('mgDownBtn').addEventListener('click', () => engine.interactMiniGame('down'));
  } else if (ms.mechanic === 'anomaly_spot') {
    body.innerHTML = `
      <div class="ar-mg-top-bar">
        <span class="ar-mg-top-lbl">불량 1건 찾기</span>
        <span class="ar-mg-top-num">3×3 진열대</span>
      </div>
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="360" aria-label="진열대 불량품 찾기"></canvas>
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
    const labelMap = ms.symbolLabels || { '▲': '1단계', '●': '2단계', '■': '3단계', '◆': '4단계' };
    const topBar = document.createElement('div');
    topBar.id = 'mgMemInfo';
    topBar.className = 'ar-mg-mem-strip';
    const seq = ms.sequence || [];
    if (ms.revealSec > 0) {
      topBar.innerHTML = `<span class="ar-mg-mem-tag is-reveal">기억</span>` +
        seq.map((s) => `<span class="ar-mg-recipe-chip is-now">${labelMap[s] || s}</span>`).join('');
    } else {
      topBar.innerHTML = `<span class="ar-mg-mem-tag">입력</span>` +
        seq.map((s, idx) => {
          const entered = ms.input[idx];
          return `<span class="ar-mg-recipe-chip${entered ? ' is-done' : idx === ms.input.length ? ' is-now' : ''}">${entered ? (labelMap[entered] || entered) : `${idx + 1}단계`}</span>`;
        }).join('');
    }
    body.appendChild(topBar);

    const row = document.createElement('div');
    row.className = 'ar-mg-row';
    const syms = (ms.buttonOrder && ms.buttonOrder.length === 4) ? ms.buttonOrder : ['▲', '●', '■', '◆'];
    for (const sym of syms) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-btn';
      b.textContent = `${sym} ${labelMap[sym] || sym}`;
      b.addEventListener('click', (e) => {
        spawnChoiceJuice(b, e, { count: 8, shake: false, tapClass: 'is-juicy-tap', ringMax: 28 });
        engine.interactMiniGame('symbol', { symbol: sym });
        renderPlayDeck();
      });
      row.appendChild(b);
    }
    body.appendChild(row);
  } else if (ms.mechanic === 'swipe_sort') {
    const cur = ms.items && ms.items[ms.index];
    const total = (ms.items && ms.items.length) || 4;
    const idxNum = Math.min(total, (ms.index || 0) + 1);
    body.innerHTML = `
      <div class="ar-mg-top-bar">
        <span class="ar-mg-sort-ticket">${cur ? (cur.text || cur.label || '') : '분류 완료'}</span>
        ${buildPipsHtml(ms.index || 0, total)}
        <span class="ar-mg-top-num">${idxNum}/${total}</span>
      </div>
      <canvas id="mgCanvas" class="ar-mg-arena is-sort" width="680" height="220" aria-label="좌우 분류 컨베이어"></canvas>
      <div class="ar-mg-row">
        <button type="button" id="mgSortL" class="ar-btn ar-btn-coral"></button>
        <button type="button" id="mgSortR" class="ar-btn ar-btn-teal"></button>
      </div>
    `;
    $('mgSortL').textContent = `◀ ${ms.leftLabel}`;
    $('mgSortR').textContent = `${ms.rightLabel} ▶`;
    const cv = $('mgCanvas');
    let downX = null;
    cv.addEventListener('pointerdown', (e) => { downX = e.clientX; });
    cv.addEventListener('pointerup', (e) => {
      const r = cv.getBoundingClientRect();
      const dx = downX !== null ? e.clientX - downX : 0;
      downX = null;
      const side = Math.abs(dx) > 24 ? (dx < 0 ? 'left' : 'right') : ((e.clientX - r.left) / Math.max(1, r.width) < 0.5 ? 'left' : 'right');
      engine.interactMiniGame(side);
      renderPlayDeck();
    });
    $('mgSortL').addEventListener('click', (e) => {
      spawnChoiceJuice($('mgSortL'), e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 30 });
      engine.interactMiniGame('left');
      renderPlayDeck();
    });
    $('mgSortR').addEventListener('click', (e) => {
      spawnChoiceJuice($('mgSortR'), e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 30 });
      engine.interactMiniGame('right');
      renderPlayDeck();
    });
  } else if (ms.mechanic === 'emotion_cue') {
    const cueP = document.createElement('div');
    cueP.className = 'ar-mg-pos-screen';
    cueP.innerHTML = `<span class="ar-mg-pos-sub">손님 표정 · 말투 관찰</span><strong>${ms.cue}</strong>`;
    body.appendChild(cueP);
    ms.options.forEach((opt, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-choice-btn';
      b.appendChild(createChoiceIconEl(opt, 'S'));
      const lbl = document.createElement('span');
      lbl.className = 'ar-choice-label';
      lbl.textContent = opt.label;
      b.appendChild(lbl);
      b.addEventListener('click', (e) => {
        triggerJuicyChoice(b, e, body, () => {
          engine.interactMiniGame('opt', { index: idx });
          renderPlayDeck();
        });
      });
      body.appendChild(b);
    });
  } else if (ms.mechanic === 'pos_math') {
    const screen = document.createElement('div');
    screen.className = 'ar-mg-pos-screen';
    const qParts = String(ms.question || '').split('!');
    const topLine = qParts[0] || ms.question;
    const askLine = qParts[1] ? qParts[1].trim() : '정확한 금액 선택';
    screen.innerHTML = `<span class="ar-mg-pos-sub">${topLine}</span><strong>${askLine}</strong>`;
    body.appendChild(screen);
    const grid = document.createElement('div');
    grid.className = 'ar-mg-row';
    ms.options.forEach((opt, idx) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-btn';
      b.textContent = opt;
      b.addEventListener('click', (e) => {
        spawnChoiceJuice(b, e, { count: 8, shake: false, tapClass: 'is-juicy-tap', ringMax: 28 });
        engine.interactMiniGame('ans', { index: idx });
        renderPlayDeck();
      });
      grid.appendChild(b);
    });
    body.appendChild(grid);
  } else if (ms.mechanic === 'multi_gauge') {
    body.innerHTML = `
      <canvas id="mgCanvas" class="ar-mg-arena is-gauge" width="680" height="280" aria-label="수직 압력 실린더 게이지"></canvas>
      <div class="ar-mg-gauge-controls">
        <div class="ar-mg-gauge-pod">
          <button type="button" class="ar-btn ar-btn-sm ar-btn-teal" data-g-pump="0">▲ 올림</button>
          <button type="button" class="ar-btn ar-btn-sm" data-g-vent="0">▼ 내림</button>
        </div>
        <div class="ar-mg-gauge-pod">
          <button type="button" class="ar-btn ar-btn-sm ar-btn-teal" data-g-pump="1">▲ 올림</button>
          <button type="button" class="ar-btn ar-btn-sm" data-g-vent="1">▼ 내림</button>
        </div>
      </div>
    `;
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
    const visitedSet = new Set((ms.route || []).slice(0, ms.step || 0));
    const stops = Array.isArray(ms.stops) && ms.stops.length
      ? ms.stops
      : (ms.route || []).map((zid, i) => ({ zoneId: zid, sec: 3 + i * 4 }));

    const routeBar = document.createElement('div');
    routeBar.className = 'ar-mg-route-bar';
    stops.forEach((stItem) => {
      const isDone = visitedSet.has(stItem.zoneId);
      const node = document.createElement('span');
      node.className = 'ar-mg-route-node' + (isDone ? ' is-done' : ' is-sla');
      node.innerHTML = isDone
        ? `${MINI_PIXEL_ICONS.check} ${zLabel(stItem.zoneId)}`
        : `${zLabel(stItem.zoneId)} <strong>${stItem.sec}초</strong>`;
      routeBar.appendChild(node);
    });
    body.appendChild(routeBar);

    const grid = document.createElement('div');
    grid.className = 'ar-mg-row';
    for (const z of (store && store.zones) || []) {
      const b = document.createElement('button');
      b.type = 'button';
      const isVisited = visitedSet.has(z.id);
      b.className = 'ar-btn' + (isVisited ? ' is-used' : '');
      b.textContent = isVisited ? `✓ ${z.label}` : z.label;
      b.addEventListener('click', (e) => {
        spawnChoiceJuice(b, e, { count: 8, shake: false, tapClass: 'is-juicy-tap', ringMax: 28 });
        engine.interactMiniGame('zone', { zoneId: z.id });
        renderPlayDeck();
      });
      grid.appendChild(b);
    }
    body.appendChild(grid);
  } else if (ms.mechanic === 'craft_stack') {
    const bar = document.createElement('div');
    bar.className = 'ar-mg-recipe-bar';
    ms.recipe.forEach((_, idx) => {
      const sp = document.createElement('span');
      const isDone = idx < ms.built.length;
      const isNow = idx === ms.built.length;
      sp.className = 'ar-mg-recipe-chip' + (isDone ? ' is-done' : isNow ? ' is-now' : '');
      sp.innerHTML = isDone
        ? `${MINI_PIXEL_ICONS.check} ${ms.built[idx]}`
        : `${idx + 1}단계 ?`;
      bar.appendChild(sp);
    });
    body.appendChild(bar);
    const grid = document.createElement('div');
    grid.className = 'ar-mg-row' + (ms.palette.length > 4 ? ' is-3col' : '');
    ms.palette.forEach((part) => {
      const used = ms.built.includes(part);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-btn' + (used ? ' is-used' : '');
      b.textContent = part;
      b.addEventListener('click', (e) => {
        spawnChoiceJuice(b, e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 30 });
        engine.interactMiniGame('part', { part });
        renderPlayDeck();
      });
      grid.appendChild(b);
    });
    body.appendChild(grid);
  } else if (ms.mechanic === 'whack_rush') {
    const topBar = document.createElement('div');
    topBar.className = 'ar-mg-top-bar';
    topBar.innerHTML = `
      <span class="ar-mg-top-lbl">목표: ${ms.targetLabel}</span>
      <span id="mgWhackPips">${buildPipsHtml(ms.hits || 0, ms.targetHits || 5)}</span>
      <span id="mgWhackStat" class="ar-mg-top-num">${ms.hits || 0} / ${ms.targetHits || 5}</span>
    `;
    body.appendChild(topBar);
    const grid = document.createElement('div');
    grid.id = 'mgWhackGrid';
    grid.className = 'ar-mg-whack-grid';
    for (let i = 0; i < 9; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.widx = String(i);
      const isT = i === ms.targetIdx;
      const isD = i === ms.decoyIdx;
      b.dataset.wstate = isT ? 't' : isD ? 'd' : 'e';
      b.className = 'ar-mg-whack-cell' + (isT ? ' is-target is-pop' : isD ? ' is-decoy is-pop' : '');
      b.innerHTML = isT
        ? `${MINI_PIXEL_ICONS.target}<span>${ms.targetLabel}</span>`
        : isD
          ? `${MINI_PIXEL_ICONS.decoy}<span>${ms.decoyLabel}</span>`
          : '<span class="ar-mg-hole-dot" aria-hidden="true"></span>';
      b.addEventListener('click', (e) => {
        spawnChoiceJuice(b, e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 28 });
        engine.interactMiniGame('whack', { index: i });
        renderPlayDeck();
      });
      grid.appendChild(b);
    }
    body.appendChild(grid);
  } else if (ms.mechanic === 'hold_pour') {
    body.innerHTML = `
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="230" aria-label="정량 홀드 차징 아레나"></canvas>
      <div class="ar-mg-row is-single">
        <button type="button" id="mgPourBtn" class="ar-btn ar-btn-primary" style="width:100%;">꾹 눌러 채우기 · 초록 구간에서 떼기</button>
      </div>
    `;
    const btn = $('mgPourBtn');
    const cv = $('mgCanvas');
    const startHold = () => engine.interactMiniGame('down');
    const endHold = () => {
      engine.interactMiniGame('up');
      renderPlayDeck();
    };
    [btn, cv].forEach((el) => {
      el.addEventListener('pointerdown', startHold);
      el.addEventListener('pointerup', endHold);
      el.addEventListener('pointercancel', endHold);
    });
  } else if (ms.mechanic === 'pair_flip') {
    const matchedPairs = Math.floor((ms.matched ? ms.matched.length : 0) / 2);
    const totalPairs = Math.max(1, Math.floor((ms.cards ? ms.cards.length : 6) / 2));
    const topBar = document.createElement('div');
    topBar.className = 'ar-mg-top-bar';
    topBar.innerHTML = `
      <span class="ar-mg-top-lbl">짝 맞추기</span>
      ${buildPipsHtml(matchedPairs, totalPairs)}
      <span class="ar-mg-top-num">${matchedPairs} / ${totalPairs}쌍</span>
    `;
    body.appendChild(topBar);
    const grid = document.createElement('div');
    grid.className = 'ar-mg-pair-grid';
    ms.cards.forEach((label, idx) => {
      const isM = ms.matched.includes(idx);
      const isO = ms.flipped.includes(idx);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-mg-pair-card' + (isM ? ' is-matched' : isO ? ' is-open' : '');
      b.innerHTML = (isM || isO)
        ? `<span class="ar-mg-pair-txt">${label}</span>`
        : MINI_PIXEL_ICONS.cardBack;
      b.addEventListener('click', (e) => {
        spawnChoiceJuice(b, e, { count: 8, shake: false, tapClass: 'is-juicy-tap', ringMax: 26 });
        engine.interactMiniGame('flip', { index: idx });
        renderPlayDeck();
      });
      grid.appendChild(b);
    });
    body.appendChild(grid);
  } else if (ms.mechanic === 'color_stroop') {
    const cur = ms.rounds[ms.index];
    const total = (ms.rounds && ms.rounds.length) || 4;
    const isFlip = cur && cur.mode === 'mismatch';
    const topBar = document.createElement('div');
    topBar.className = 'ar-mg-top-bar' + (isFlip ? ' is-flip' : '');
    topBar.innerHTML = `
      <span class="ar-mg-top-lbl">${isFlip ? '규칙 반전: 뜻 ≠ 색 다르면 O' : '규칙: 뜻 = 색 같으면 O'}</span>
      ${buildPipsHtml(ms.index || 0, total)}
      <span class="ar-mg-top-num">${Math.min(total, (ms.index || 0) + 1)} / ${total}</span>
    `;
    body.appendChild(topBar);
    const box = document.createElement('div');
    box.className = 'ar-mg-stroop-box';
    box.style.color = cur ? cur.colorHex : '#0d9488';
    box.textContent = cur ? cur.word : '완료';
    body.appendChild(box);
    const row = document.createElement('div');
    row.className = 'ar-mg-row';
    const bYes = document.createElement('button');
    bYes.type = 'button';
    bYes.className = 'ar-btn ar-btn-teal';
    bYes.textContent = 'O 맞다';
    bYes.addEventListener('click', (e) => {
      spawnChoiceJuice(bYes, e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 30 });
      engine.interactMiniGame('match');
      renderPlayDeck();
    });
    const bNo = document.createElement('button');
    bNo.type = 'button';
    bNo.className = 'ar-btn ar-btn-coral';
    bNo.textContent = 'X 아니다';
    bNo.addEventListener('click', (e) => {
      spawnChoiceJuice(bNo, e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 30 });
      engine.interactMiniGame('trap');
      renderPlayDeck();
    });
    row.appendChild(bYes);
    row.appendChild(bNo);
    body.appendChild(row);
  } else if (ms.mechanic === 'scan_bag') {
    const curItem = ms.items[ms.index] || '포장 완료';
    const total = (ms.items && ms.items.length) || 3;
    body.innerHTML = `
      <div class="ar-mg-top-bar">
        <span class="ar-mg-sort-ticket">${curItem}</span>
        ${buildPipsHtml(ms.index || 0, total)}
        <span class="ar-mg-top-num">${Math.min(total, (ms.index || 0) + 1)}/${total}</span>
      </div>
      <canvas id="mgCanvas" class="ar-mg-arena" width="680" height="220" aria-label="바코드 스캔 컨베이어"></canvas>
      <div class="ar-mg-row is-single">
        <button type="button" id="mgScanBtn" class="ar-btn ar-btn-primary" style="width:100%;">바코드 스캔!</button>
      </div>
    `;
    const fire = (e) => {
      spawnChoiceJuice($('mgScanBtn'), e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 32 });
      engine.interactMiniGame('scan');
      renderPlayDeck();
    };
    $('mgScanBtn').addEventListener('click', fire);
    $('mgCanvas').addEventListener('pointerdown', fire);
  } else if (ms.mechanic === 'rush_serve') {
    const cRow = document.createElement('div');
    cRow.className = 'ar-mg-serve-row';
    ms.customers.forEach((ord, idx) => {
      const isDone = idx < ms.served;
      const isNow = idx === ms.served;
      const label = ord && typeof ord === 'object' ? ord.clue : String(ord);
      const card = document.createElement('div');
      card.className = 'ar-mg-cust-card' + (isDone ? ' is-done' : isNow ? ' is-now' : '');
      card.innerHTML = `
        <span class="ar-mg-cust-bubble">${isDone ? '완료 ✓' : label}</span>
        ${MINI_PIXEL_ICONS.custs[idx % MINI_PIXEL_ICONS.custs.length]}
        <span class="ar-mg-cust-tag">${isNow ? '주문 중' : isDone ? '완료' : `대기 ${idx + 1}`}</span>
      `;
      cRow.appendChild(card);
    });
    body.appendChild(cRow);
    const tRow = document.createElement('div');
    tRow.className = 'ar-mg-row';
    ms.tray.forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ar-btn';
      b.textContent = item;
      b.addEventListener('click', (e) => {
        spawnChoiceJuice(b, e, { count: 10, shake: false, tapClass: 'is-juicy-tap', ringMax: 30 });
        engine.interactMiniGame('serve', { item });
        renderPlayDeck();
      });
      tRow.appendChild(b);
    });
    body.appendChild(tRow);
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
  delete body.dataset.choiceBusy;
  renderDeckSceneIcon($('deckNpcCanvas'), st, null);
  if (!turn) return;
  for (const card of turn.cards) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ar-choice-btn';
    b.appendChild(createChoiceIconEl(card));
    const lbl = document.createElement('span');
    lbl.className = 'ar-choice-label';
    lbl.textContent = card.label;
    b.appendChild(lbl);
    b.addEventListener('click', (e) => {
      triggerJuicyChoice(b, e, body, () => {
        engine.chooseBossCard(card.id);
        renderPlayDeck();
      });
    });
    body.appendChild(b);
  }
}

const DECK_TOY_REACTIONS = {
  'store-1': '위이잉! 정비 완료!',
  'store-2': '1UP! 콤보 충전!',
  'store-3': '반짝반짝 커스텀!',
  'store-4': '멍! 기분 좋아!',
  'store-5': '찰칵! 낙찰!',
  'store-6': '삐빅! 영수증 출력!',
};
let deckToyReactTimer = 0;
let deckToyReactText = '';

function syncDeckToyVisibility() {
  // Always keep diegetic counter diorama visible on desktop (hidden only via CSS on narrow/short screens)
  const wrap = $('deckToyWrap');
  if (wrap) wrap.classList.remove('hidden');
}

function renderPlayDeck() {
  const st = engine.getState();
  updateHud(st);
  renderQueueStrip(st);

  if (st.fsmState === STATES.BOSS_FIGHT) {
    if ($('deckZoneTag')) $('deckZoneTag').textContent = '정산 보스전';
    if ($('deckKindTag')) $('deckKindTag').textContent = `TURN ${st.bossTurnIndex + 1} / 3`;
    syncDeckToyVisibility(st, false);
    renderBossDeck(st);
    return;
  }

  const entry = st.activeEntry;
  if (!entry) {
    if ($('deckZoneTag')) $('deckZoneTag').textContent = '대기 중';
    if ($('deckKindTag')) $('deckKindTag').textContent = 'STANDBY';
    $('deckTitle').textContent = '다음 손님 대기 중';
    $('deckPrompt').textContent = '잠깐 숨 돌리는 중! 곧 다음 손님이 뛰어 들어와!';
    renderDeckSceneIcon($('deckNpcCanvas'), st, null);
    syncDeckToyVisibility(st, false);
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
    $('deckKindTag').innerHTML = ev.type === 'minigame'
      ? `${UI_PIXEL_ICONS.bolt} 액션 미니게임`
      : `${UI_PIXEL_ICONS.bubble} 돌발 상황`;
  }

  $('deckTitle').textContent = ev.title;
  renderDeckSceneIcon($('deckNpcCanvas'), st, ev);

  const formatPromptWithRegular = (baseText) => {
    const el = $('deckPrompt');
    if (!el) return;
    if (entry.regular) {
      const reg = entry.regular;
      const hearts = '♥'.repeat(Math.max(1, Math.min(3, (reg.bond || 0) + 1)));
      el.innerHTML = `<span class="ar-regular-badge">${hearts} 단골 · ${reg.name}</span> ${reg.greeting} <span class="ar-regular-task">${baseText}</span>`;
    } else {
      el.textContent = baseText;
    }
  };

  if (ev.type === 'minigame') {
    syncDeckToyVisibility(st, true);
    formatPromptWithRegular(ev.prompt);
    renderMiniGameDeck(entry, st.miniState);
    return;
  }

  syncDeckToyVisibility(st, false);
  const stepObj = ev.type === 'chain' && Array.isArray(ev.steps) ? ev.steps[st.activeStepIndex] : ev;
  formatPromptWithRegular(stepObj ? stepObj.prompt : ev.prompt);
  const body = $('deckBody');
  body.innerHTML = '';
  delete body.dataset.choiceBusy;
  for (const ch of (stepObj && stepObj.choices) || []) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = ch.tradeoffTag ? 'ar-choice-btn ar-choice-has-tag' : 'ar-choice-btn';
    b.appendChild(createChoiceIconEl(ch));
    const mainWrap = document.createElement('span');
    mainWrap.className = 'ar-choice-main';
    const lbl = document.createElement('span');
    lbl.className = 'ar-choice-label';
    lbl.textContent = ch.label;
    mainWrap.appendChild(lbl);
    if (ch.tradeoffTag) {
      const tagSpan = document.createElement('span');
      tagSpan.className = 'ar-tradeoff-tag';
      tagSpan.textContent = ch.tradeoffTag;
      mainWrap.appendChild(tagSpan);
    }
    b.appendChild(mainWrap);
    b.addEventListener('click', (e) => {
      triggerJuicyChoice(b, e, body, () => {
        engine.chooseOption(ch.id);
        renderPlayDeck();
      });
    });
    body.appendChild(b);
  }
}

function renderMiniGameCanvas(ms, tSec) {
  const cv = $('mgCanvas');
  if (!cv || !ms) return;
  const rect = cv.getBoundingClientRect();
  const rw = Math.max(240, Math.round(rect.width));
  const rh = Math.max(84, Math.round(rect.height));
  if (cv.width !== rw || cv.height !== rh) {
    cv.width = rw;
    cv.height = rh;
  }
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const st = engine.getState();
  const storeId = (st.store && st.store.id) || 'store-1';
  const s = rh / 115;
  const lw = Math.round(rw / s);
  const lh = 115;
  ctx.save();
  ctx.scale(s, s);
  drawStoreMiniGameArena(ctx, lw, lh, storeId, ms, tSec);
  ctx.restore();
}

function updateLiveMiniGameDom(st) {
  const ms = st.miniState;
  if (!ms) return;
  renderMiniGameCanvas(ms, st.elapsedSec || performance.now() / 1000);
  if (ms.mechanic === 'order_memory') {
    const info = $('mgMemInfo');
    if (info && ms.revealSec <= 0 && info.querySelector('.is-reveal')) {
      const lm = ms.symbolLabels || {};
      const seq = ms.sequence || [];
      info.innerHTML = `<span class="ar-mg-mem-tag">입력</span>` +
        seq.map((s, idx) => {
          const entered = ms.input[idx];
          return `<span class="ar-mg-recipe-chip${entered ? ' is-done' : idx === ms.input.length ? ' is-now' : ''}">${entered ? (lm[entered] || entered) : `${idx + 1}단계`}</span>`;
        }).join('');
    }
  } else if (ms.mechanic === 'whack_rush') {
    const grid = $('mgWhackGrid');
    if (grid) {
      grid.querySelectorAll('.ar-mg-whack-cell').forEach((btn) => {
        const idx = Number(btn.dataset.widx);
        const nextState = idx === ms.targetIdx ? 't' : idx === ms.decoyIdx ? 'd' : 'e';
        if (btn.dataset.wstate !== nextState) {
          btn.dataset.wstate = nextState;
          btn.classList.toggle('is-target', nextState === 't');
          btn.classList.toggle('is-decoy', nextState === 'd');
          btn.classList.toggle('is-pop', nextState !== 'e');
          btn.innerHTML = nextState === 't'
            ? `${MINI_PIXEL_ICONS.target}<span>${ms.targetLabel}</span>`
            : nextState === 'd'
              ? `${MINI_PIXEL_ICONS.decoy}<span>${ms.decoyLabel}</span>`
              : '<span class="ar-mg-hole-dot" aria-hidden="true"></span>';
        }
      });
    }
    const stat = $('mgWhackStat');
    if (stat) stat.textContent = `${ms.hits || 0} / ${ms.targetHits || 5}`;
    const pips = $('mgWhackPips');
    if (pips && pips.dataset.hits !== String(ms.hits || 0)) {
      pips.dataset.hits = String(ms.hits || 0);
      pips.innerHTML = buildPipsHtml(ms.hits || 0, ms.targetHits || 5);
    }
  }
}

function drawHollandHexagon(canvas, scores, ranks) {
  if (!canvas || !scores) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const cx = Math.round(W / 2);
  const cy = Math.round(H / 2) + 2;
  const R = Math.min(W, H) * 0.36;
  const axes = [
    { key: 'R', ko: '현장', color: '#f26a3d' },
    { key: 'I', ko: '탐구', color: '#2d8fd5' },
    { key: 'A', ko: '예술', color: '#c864a0' },
    { key: 'S', ko: '사회', color: '#18a999' },
    { key: 'E', ko: '진취', color: '#e8a317' },
    { key: 'C', ko: '관습', color: '#4d65b4' },
  ];

  const pt = (idx, ratio) => {
    const ang = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
    return { x: cx + Math.cos(ang) * R * ratio, y: cy + Math.sin(ang) * R * ratio };
  };

  // Concentric pastel-mint hexagonal radar rings (outer to inner for layered fill)
  const rings = [
    { ratio: 1.0, fill: '#f3faf6', stroke: '#2a444d', lw: 2 },
    { ratio: 0.66, fill: '#e7f3ec', stroke: '#b3c9c1', lw: 1 },
    { ratio: 0.33, fill: '#dbece3', stroke: '#b3c9c1', lw: 1 },
  ];
  rings.forEach((ring) => {
    ctx.beginPath();
    axes.forEach((_, i) => {
      const p = pt(i, ring.ratio);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = ring.fill;
    ctx.fill();
    ctx.strokeStyle = ring.stroke;
    ctx.lineWidth = ring.lw;
    ctx.stroke();
  });

  // 6 radial spokes
  axes.forEach((_, i) => {
    const p = pt(i, 1);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(p.x, p.y);
    ctx.strokeStyle = '#c1d6ce';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Data polygon on exact 0..100 scale matching the 6 bars
  ctx.beginPath();
  axes.forEach((a, i) => {
    const val = Math.max(12, Math.min(100, Number(scores[a.key] || 0)));
    const p = pt(i, val / 100);
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(24, 169, 153, 0.24)';
  ctx.fill();
  ctx.strokeStyle = '#f26a3d';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Vertex pixel pins (per-axis color) & crisp axis labels
  const top2 = new Set((ranks || []).slice(0, 2));
  axes.forEach((a, i) => {
    const val = Math.max(12, Math.min(100, Number(scores[a.key] || 0)));
    const p = pt(i, val / 100);
    ctx.fillStyle = a.color;
    ctx.fillRect(Math.round(p.x) - 4, Math.round(p.y) - 4, 8, 8);
    ctx.strokeStyle = '#1d313a';
    ctx.lineWidth = 1;
    ctx.strokeRect(Math.round(p.x) - 4, Math.round(p.y) - 4, 8, 8);

    const lp = pt(i, 1.24);
    ctx.fillStyle = top2.has(a.key) ? '#b53517' : '#263b45';
    ctx.font = '12.5px "DungGeunMo", "Galmuri14", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${a.key} ${a.ko}`, lp.x, lp.y);
  });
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

  // Record Career Progression + Slam Grade Rubber Stamp onto Thermal Receipt!
  const storeId = (st.store && st.store.id) || 'store-1';
  const careerOutcome = recordShiftResult(storeId, {
    actualEarned: rc.wage.actualEarned,
    penalty: rc.wage.penalty,
    maxCombo: st.maxCombo || 0,
  });
  careerState = careerOutcome.career;
  syncCareerHud();
  if (engine && engine.setPerkModifiers) engine.setPerkModifiers(getCareerModifiers(careerState));

  const stampEl = $('rcGradeStamp');
  if (stampEl) {
    const gi = careerOutcome.gradeInfo;
    const gKey = String(gi.grade || '').toLowerCase();
    const hasPxStamp = ['s', 'a', 'b', 'c'].includes(gKey);
    stampEl.className = `ar-grade-stamp is-grade-${gi.grade}`;
    stampEl.innerHTML = hasPxStamp
      ? `<img class="ar-stamp-px" src="/albarush/assets/pixel/stamp_${gKey}.png" alt="${gi.grade} 등급 도장" width="44" height="44" decoding="async"><span class="ar-stamp-lbl">${gi.label}</span>`
      : `<span class="ar-stamp-grade">${gi.grade}</span><span class="ar-stamp-lbl">${gi.label}</span>`;
    stampEl.classList.remove('hidden');
  }
  const gainBar = $('rcCareerGain');
  const gainTxt = $('rcCareerText');
  if (gainBar && gainTxt) {
    const parts = [
      `+${rc.wage.actualEarned.toLocaleString()}원 입금`,
      `+${careerOutcome.xpGain} XP`,
      `Lv.${careerOutcome.newRank.level} ${careerOutcome.newRank.title}`,
    ];
    if (careerOutcome.leveledUp) parts.push('승급!');
    if (careerOutcome.newlyUnlockedEp) parts.push(`사장님 Ep.${careerOutcome.newlyUnlockedEp} 해금!`);
    gainTxt.textContent = parts.join(' · ');
    gainBar.classList.remove('hidden');
  }
  if (audio && audio.playStampSlam) audio.playStampSlam();
  if (audio && audio.haptic) audio.haptic('stamp');

  // Render Holland RIASEC Hexagon Radar Chart + 6-Axis Strength Bars
  const hexCode = $('rcHexCode');
  if (hexCode) hexCode.textContent = rc.hollandCode || 'RIC';
  const rScores = rc.riasecProfile
    || (profiled.adminTelemetry && profiled.adminTelemetry.riasecScores)
    || { R: 50, I: 50, A: 50, S: 50, E: 50, C: 50 };
  const rRanks = rc.riasecRanks
    || (profiled.adminTelemetry && profiled.adminTelemetry.riasecRanks)
    || (rc.hollandCode ? rc.hollandCode.split('') : ['R', 'I', 'C']);
  drawHollandHexagon($('rcHexCanvas'), rScores, rRanks);
  const barsEl = $('rcHexBars');
  if (barsEl) {
    const axisNames = { R: 'R 현장', I: 'I 탐구', A: 'A 예술', S: 'S 사회', E: 'E 진취', C: 'C 관습' };
    const top2 = new Set(rRanks.slice(0, 2));
    barsEl.innerHTML = '';
    for (const k of ['R', 'I', 'A', 'S', 'E', 'C']) {
      const v = Math.max(0, Math.min(100, Math.round(Number(rScores[k] || 0))));
      const pct = Math.max(4, Math.min(100, v));
      const row = document.createElement('div');
      row.className = 'ar-hex-bar-row' + (top2.has(k) ? ' is-top' : '');
      row.innerHTML = `<span class="ar-hex-bar-lbl">${axisNames[k]}</span><span class="ar-hex-bar-track"><span class="ar-hex-bar-fill is-axis-${k}" style="transform:scaleX(${(pct / 100).toFixed(3)})"></span></span><span class="ar-hex-bar-val">${v}</span>`;
      barsEl.appendChild(row);
    }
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
    if (renderer) renderer.render(st, dt, audio.getAnalyser(), streetSkyMode);
    updateLiveMiniGameDom(st);
    const toyWrap = $('deckToyWrap');
    const toyCv = $('deckToyCanvas');
    if (toyWrap && toyCv && !toyWrap.classList.contains('hidden') && toyWrap.offsetParent !== null) {
      if (deckToyReactTimer > 0) deckToyReactTimer = Math.max(0, deckToyReactTimer - dt);
      const rect = toyCv.getBoundingClientRect();
      const rw = Math.max(240, Math.round(rect.width));
      const rh = Math.max(96, Math.round(rect.height));
      if (toyCv.width !== rw || toyCv.height !== rh) {
        toyCv.width = rw;
        toyCv.height = rh;
      }
      const tctx = toyCv.getContext('2d');
      if (tctx) {
        drawDeckStoreDiorama(tctx, toyCv.width, toyCv.height, st.store, ts / 1000, deckToyReactTimer, deckToyReactText, streetSkyMode);
      }
    }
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
    if (next === STATES.PLAYING || next === STATES.RECEIPT) playPixelTransition();
    if (next === STATES.PLAYING) bossPokeCount = 0;
    switchSection(next);
    if (next === STATES.STREET) audio.playBgm('street');
    if (next === STATES.STREET || next === STATES.CUSTOMIZE || next === STATES.RECEIPT) {
      if (audio.setShiftIntensity) {
        audio.setShiftIntensity({ combo: 0, fever: false, hurry: false, boss: false });
      }
    }
  });

  bus.on(EVENTS.AUDIO_EVENT, ({ type, name, combo }) => {
    if (type === 'bgm') audio.playBgm(name);
    else if (type === 'sfx') {
      if (name === 'feverStart') {
        if (audio.playFeverFanfare) audio.playFeverFanfare();
        if (audio.haptic) audio.haptic('fever');
      } else if (name === 'hurry') {
        if (audio.playHurryCue) audio.playHurryCue();
        if (audio.haptic) audio.haptic('tap');
      } else if (name === 'bossIntro') {
        if (audio.playBossIntro) audio.playBossIntro();
        if (audio.haptic) audio.haptic('stamp');
      } else if (name === 'combo' && audio.playComboCoin) {
        audio.playComboCoin(combo || 3);
        if (audio.haptic) audio.haptic('combo');
      } else if (name === 'alert' && audio.playDoorbell) {
        audio.playDoorbell();
      } else {
        audio.playSfx(name);
        if (audio.haptic && (name === 'penalty' || name === 'tap')) audio.haptic(name);
      }
    }
  });

  bus.on(EVENTS.TOAST, ({ text }) => showToast(text));

  bus.on(EVENTS.SHIFT_TICK, (st) => {
    updateHud(st);
    if (st.fsmState === STATES.PLAYING) updateQueueBars(st);
    if (audio.setShiftIntensity) {
      const workRem = Math.max(0, 72 - (st.elapsedSec || 0));
      audio.setShiftIntensity({
        combo: st.combo || 0,
        fever: st.activeModifier === 'fever2x',
        hurry: st.fsmState === STATES.PLAYING && (workRem <= 18 || st.remainingSec <= 18),
        boss: st.fsmState === STATES.BOSS_FIGHT,
      });
    }
  });

  bus.on(EVENTS.EVENT_SPAWN, () => renderPlayDeck());
  bus.on(EVENTS.EVENT_ACTIVATE, () => renderPlayDeck());
  bus.on(EVENTS.BOSS_START, () => renderPlayDeck());
  bus.on(EVENTS.BOSS_TURN, () => renderPlayDeck());

  const BOSS_CUTIN_LINES = {
    'store-1': { fever: '좋아! 정비대 풀가동, 피버 타임이다!', skill: '터보 렌치 발동! 손발 딱 맞네!' },
    'store-2': { fever: '최적 효율 돌파! 지금이 피버 구간이야!', skill: '오버클럭 스캔! 완벽한 판독이군!' },
    'store-3': { fever: '대박! 색감도 속도도 완벽해요, 피버!', skill: '네온 플래시! 굿즈가 빛이 나요!' },
    'store-4': { fever: '손님들 표정이 환해졌어요! 피버 타임!', skill: '라떼 힐링 발동! 분위기가 따뜻해졌어요!' },
    'store-5': { fever: '낙찰가 급등! 지금이 골든 피버다!', skill: '황금 망치! 단골 팁까지 싹쓸이하자고!' },
    'store-6': { fever: '대기열 클리어! 전 창구 피버 가동!', skill: '패스트트랙 승인! 처리 속도 최고네요!' },
  };
  const fireBossCutIn = (kind) => {
    if (!renderer || !renderer.triggerBossCutIn) return;
    const stNow = engine.getState();
    if (!stNow || !stNow.store) return;
    const pack = BOSS_CUTIN_LINES[stNow.store.id] || BOSS_CUTIN_LINES['store-1'];
    renderer.triggerBossCutIn(stNow.store, pack[kind] || pack.fever, kind);
    if (renderer.spawnCoinFlight) renderer.spawnCoinFlight(kind === 'fever' ? 0.5 : null, kind === 'fever' ? 0.5 : null, kind === 'fever' ? 8 : 6);
  };

  bus.on(EVENTS.MODIFIER_CHANGE, ({ modifier }) => {
    if (modifier === 'fever2x') fireBossCutIn('fever');
  });

  bus.on(EVENTS.ACTION_RESOLVED, ({ log }) => {
    if (audio && audio.haptic) audio.haptic(log.wageDelta >= 0 ? 'perfect' : 'penalty');
    if (renderer) {
      const stNow = engine.getState();
      const ok = log.wageDelta >= 0;
      const sign = ok ? '+' : '';
      const combo = (stNow && stNow.combo) || 0;
      renderer.spawnPopup(null, null, `${sign}${log.wageDelta.toLocaleString()}원`, ok ? '#f9c22b' : '#ff6b6b', ok ? 'perfect' : 'normal');
      renderer.triggerHitstop(0.04);
      renderer.triggerFlash(0.07);
      if (ok) {
        renderer.spawnBurst(null, null, '#f9c22b');
        if (renderer.spawnCoinFlight) renderer.spawnCoinFlight(null, null, Math.min(8, 3 + Math.floor(combo / 2)));
        if (combo >= 3) renderer.spawnPopup(null, 0.28, `${combo} COMBO!`, '#7ef7c8', 'combo');
        renderer.addTrauma(0.24);
      } else {
        renderer.addTrauma(0.58);
      }
    }
  });

  bus.on(EVENTS.MINIGAME_DONE, ({ result }) => {
    if (renderer) {
      const stNow = engine.getState();
      const combo = (stNow && stNow.combo) || 0;
      const sign = result.scoreDelta >= 0 ? '+' : '';
      renderer.spawnPopup(null, null, `${sign}${result.scoreDelta.toLocaleString()}원`, result.success ? '#7ef7c8' : '#ff6b6b', result.success ? 'perfect' : 'normal');
      renderer.triggerHitstop(0.04);
      renderer.triggerFlash(0.07);
      if (result.success) {
        renderer.spawnBurst(null, null, '#7ef7c8');
        if (renderer.spawnCoinFlight) renderer.spawnCoinFlight(null, null, Math.min(8, 4 + Math.floor(combo / 2)));
        renderer.addTrauma(0.28);
      } else {
        renderer.addTrauma(0.60);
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

  const renderDraftModal = (cards = []) => {
    const modal = $('draftModal');
    const grid = $('draftCardsGrid');
    if (!modal || !grid) return;
    grid.innerHTML = '';
    cards.forEach((card, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ar-draft-card';
      btn.dataset.draftCardId = card.id;
      btn.innerHTML = `
        <div class="ar-draft-card-top">
          <span class="ar-draft-ico">${card.icon}</span>
          <strong class="ar-draft-name">${card.name}</strong>
          <span class="ar-draft-tag">${card.tag}</span>
        </div>
        <p class="ar-draft-desc">${card.desc}</p>
        <span class="ar-draft-kbd">[${idx + 1}] 선택</span>
      `;
      btn.addEventListener('click', () => {
        engine.pickDraftCard(card.id);
      });
      grid.appendChild(btn);
    });
    modal.classList.remove('hidden');
  };

  bus.on(EVENTS.DRAFT_OFFER, ({ cards }) => {
    renderDraftModal(cards || []);
    if (audio && audio.playDoorbell) audio.playDoorbell();
    if (audio && audio.haptic) audio.haptic('tap');
  });

  bus.on(EVENTS.DRAFT_PICKED, ({ card }) => {
    const modal = $('draftModal');
    if (modal) modal.classList.add('hidden');
    if (card) {
      showToast(`✨ 전략 카드 적용: ${card.icon} ${card.name}!`);
      if (renderer && renderer.spawnCoinFlight) renderer.spawnCoinFlight(0.5, 0.5, 6);
    }
    renderPlayDeck();
  });

  document.addEventListener('keydown', (e) => {
    const modal = $('draftModal');
    if (!modal || modal.classList.contains('hidden')) return;
    if (e.key === '1' || e.key === '2' || e.key === '3') {
      const idx = Number(e.key) - 1;
      const cards = (engine.getState().draftCards || []);
      if (cards[idx]) {
        e.preventDefault();
        engine.pickDraftCard(cards[idx].id);
      }
    }
  });

  // Subtle tactile micro-haptic on touch press for primary game buttons
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    const t = e.target && e.target.closest ? e.target.closest('.ar-choice-btn, .ar-btn, .ar-draft-card') : null;
    if (t && audio && audio.haptic) audio.haptic('tap');
  }, { passive: true });

  bus.on(EVENTS.SHIFT_COMPLETE, ({ payload }) => {
    if (payload && Array.isArray(payload.regularVisitsThisShift)) {
      for (const v of payload.regularVisitsThisShift) {
        recordRegularVisit(v.regularId, v.satisfied);
      }
      careerState = loadCareer();
    }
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
    const defBadge = $('nicknameDefaultBadge');
    if (defBadge) {
      const nm = String(p.nickname || '').trim();
      defBadge.classList.toggle('hidden', !(nm === '존' || nm === '제인'));
    }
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
    const hsLabels = isF
      ? ['긴생머리', '레이어드', '포니테일', '반묶음', '웨이브펌', '양갈래번']
      : ['투블럭', '쉼표펌', '애즈펌', '올백', '볼캡', '비니'];
    const hsGroup = $('hairStyleGroup');
    if (hsGroup) {
      hsGroup.querySelectorAll('button').forEach((b, i) => {
        if (hsLabels[i]) b.textContent = hsLabels[i];
      });
    }
    const accLabels = isF
      ? ['없음', '뿔테', '선글라스', '리본핀', '진주귀걸이', '베레모']
      : ['없음', '뿔테', '선글라스', '피어싱', '실버체인', '헤어밴드'];
    const accGroup = $('accGroup');
    if (accGroup) {
      accGroup.querySelectorAll('button').forEach((b, i) => {
        if (accLabels[i]) b.textContent = accLabels[i];
      });
    }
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
    spawnChoiceJuice(btn, e, { count: 8, shake: false, tapClass: 'is-juicy-tap', ringMax: 34 });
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
      spawnChoiceJuice(btn, e, { count: 8, shake: false, tapClass: 'is-juicy-tap', ringMax: 34 });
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

  let activeWardrobeTab = 'look';
  const applyWardrobeTab = (requestedTab) => {
    const isDesktop = window.innerWidth >= 900 && window.innerHeight >= 560;
    let tab = requestedTab || activeWardrobeTab;
    if (isDesktop) {
      tab = tab === 'pace' ? 'pace' : 'look';
    } else {
      if (tab === 'look') tab = 'face';
    }
    activeWardrobeTab = tab;
    const wt = $('wardrobeTabs');
    if (wt) {
      wt.querySelectorAll('[data-wtab]').forEach((t) => {
        const active = t.dataset.wtab === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', String(active));
      });
    }
    document.querySelectorAll('[data-wtab-pane]').forEach((pane) => {
      const id = pane.dataset.wtabPane;
      const show = isDesktop
        ? (tab === 'look' ? (id === 'face' || id === 'outfit') : id === 'pace')
        : (id === tab);
      pane.classList.toggle('hidden', !show);
    });
  };
  const wardrobeTabs = $('wardrobeTabs');
  if (wardrobeTabs) {
    wardrobeTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-wtab]');
      if (!btn) return;
      audio.playSfx('tap');
      applyWardrobeTab(btn.dataset.wtab);
    });
    window.addEventListener('resize', () => applyWardrobeTab(activeWardrobeTab));
    applyWardrobeTab('look');
  }

  const randomLookBtn = $('randomLookBtn');
  if (randomLookBtn) {
    randomLookBtn.addEventListener('click', () => {
      audio.playSfx('combo');
      const rInt = (n) => Math.floor(Math.random() * n);
      const patch = {
        skinTone: rInt(4),
        hairStyle: rInt(6),
        hair: rInt(8),
        accessory: rInt(6),
        outfit: rInt(8),
        bottom: rInt(4),
        commuteItem: rInt(3),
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
  function syncAdaptiveHints() {
    const coarse = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) ||
      ('ontouchstart' in window && window.innerWidth < 900);
    const pill = $('inputModePill');
    if (pill) pill.textContent = coarse ? '터치 최적화 모드' : '클릭·키보드 모드';
    const hint = $('streetGuideHint');
    if (hint) hint.textContent = coarse
      ? '가게를 탭하거나 아래 카드로 바로 출근'
      : '가게 클릭 또는 아래 카드로 바로 출근';
  }
  syncAdaptiveHints();
  window.addEventListener('resize', syncAdaptiveHints, { passive: true });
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
    if (engine.setRegularBonds) engine.setRegularBonds(getAllRegularBonds());
    engine.startShift();
    renderPlayDeck();
  });
  const rushSkillBtn = $('rushSkillBtn');
  if (rushSkillBtn) {
    rushSkillBtn.addEventListener('click', () => {
      const res = engine.useRushSkill();
      if (res && res.ok) {
        fireBossCutIn('skill');
        renderPlayDeck();
      }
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
      fireBossCutIn('skill');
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
  const openCv = $('openSceneCanvas');
  if (openCv) {
    openCv.addEventListener('click', (e) => {
      const r = openCv.getBoundingClientRect();
      const lx = ((e.clientX - r.left) / Math.max(1, r.width)) * 640;
      const ly = ((e.clientY - r.top) / Math.max(1, r.height)) * 400;
      const hit = openZoneRects.find((z) => lx >= z.x && lx <= z.x + z.w && ly >= z.y && ly <= z.y + z.h);
      if (hit) {
        spawnChoiceJuice(openCv, e, { count: 10, shake: false, ringMax: 34 });
        selectOpeningZone(hit.idx, true);
      }
    });
  }

  const deckToyCv = $('deckToyCanvas');
  if (deckToyCv) {
    deckToyCv.addEventListener('click', (e) => {
      const st = engine.getState();
      const sid = (st.store && st.store.id) || 'store-1';
      deckToyReactTimer = 0.72;
      deckToyReactText = DECK_TOY_REACTIONS[sid] || '좋아! 화이팅!';
      audio.playSfx('combo');
      spawnChoiceJuice(deckToyCv, e, { count: 14, shake: false, ringMax: 40 });
    });
  }

  let bossPokeCount = 0;
  $('stageCanvas').addEventListener('click', (e) => {
    if (!renderer) return;
    if (renderer.hitTestBoss && renderer.hitTestBoss(e.clientX, e.clientY)) {
      bossPokeCount += 1;
      audio.playSfx('tap');
      renderer.spawnPopup(0.84, 0.16, bossPokeCount < 5 ? '?' : '♥ +300원!', '#ffe14d', 'perfect');
      if (bossPokeCount === 5 && engine.triggerBossPokeSecret) {
        if (engine.triggerBossPokeSecret()) {
          if (renderer.spawnCoinFlight) renderer.spawnCoinFlight(0.84, 0.22, 5);
          updateHud(engine.getState());
        }
      }
      return;
    }
    const zid = renderer.hitTestZone(e.clientX, e.clientY);
    if (zid) {
      audio.playSfx('tap');
      engine.handleZoneClick(zid);
      renderPlayDeck();
    }
  });

  // 5-Level Pace selector + Live Real-Gameplay Preview Canvas (0.00px aligned with the 5 buttons above)
  const PACE_ORDER = ['very_slow', 'slow', 'normal', 'fast', 'very_fast'];
  const PACE_LABELS = { very_slow: '매우느림', slow: '느림', normal: '보통', fast: '빠르게', very_fast: '매우빠르게' };
  const PACE_SHORT = { very_slow: '초느림', slow: '느림', normal: '보통', fast: '빠름', very_fast: '초빠름' };
  const PACE_DESC = { very_slow: '여유롭게 진행', slow: '차분한 속도', normal: '표준 속도', fast: '긴박한 러시', very_fast: '최고속 챌린지' };
  const PACE_TEMPO = { very_slow: 0.80, slow: 0.90, normal: 1.0, fast: 1.12, very_fast: 1.24 };
  const PACE_DEMO_SPEED = { very_slow: 0.58, slow: 0.78, normal: 1.0, fast: 1.28, very_fast: 1.60 };
  let paceDemoPhase = 0;
  let paceDemoSpeed = PACE_DEMO_SPEED.normal;
  let paceDemoLastTs = performance.now();

  const drawPaceDemoFrame = (ts) => {
    const secCust = $('secCustomize');
    if (!secCust) return;
    const customizeVisible = !secCust.classList.contains('hidden');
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

      // Render Live Mini-Gameplay Preview (1:1 crisp aspect-safe pixel art on both wide Laptop & tall Mobile!)
      const cv = $('paceDemoCanvas');
      if (cv) {
        const rect = cv.getBoundingClientRect();
        const targetW = Math.max(240, Math.round(rect.width));
        const targetH = Math.max(84, Math.round(rect.height));
        if (targetW > 0 && targetH > 0 && (cv.width !== targetW || cv.height !== targetH)) {
          cv.width = targetW;
          cv.height = targetH;
        }
        const ctx = cv.getContext('2d');
        if (ctx) {
          const W = cv.width;
          const H = cv.height;
          ctx.imageSmoothingEnabled = false;
          const st = engine.getState();
          const curPace = st.pace || 'normal';
          const cycle = (paceDemoPhase * 0.42) % 2;
          const goingRight = cycle < 1;
          const localT = goingRight ? cycle : cycle - 1;
          const moveNorm = Math.min(1, localT / 0.55);
          const ease = 1 - Math.pow(1 - moveNorm, 3);
          const atStation = localT >= 0.55;
          const stationProgress = atStation ? (localT - 0.55) / 0.45 : 0;
          const isWide = W / Math.max(1, H) >= 2.6;

          // Backdrop: Bright Eye-Comfortable Daylight Mint-Cream Store Floor
          ctx.fillStyle = '#e8f2ed';
          ctx.fillRect(0, 0, W, H);

          const splitX = Math.round(W * (isWide ? 0.54 : 0.52));
          const wallH = isWide ? 20 : 30;
          ctx.fillStyle = '#d4e6de';
          ctx.fillRect(0, 0, splitX, wallH);
          ctx.fillStyle = '#2a444d';
          ctx.fillRect(0, wallH - 2, splitX, 2);
          for (let gx = 0; gx < splitX; gx += 16) {
            for (let gy = wallH; gy < H; gy += 16) {
              ctx.fillStyle = ((gx / 16 + (gy - wallH) / 16) | 0) % 2 === 0 ? '#eef5f1' : '#e1ece6';
              ctx.fillRect(gx, gy, 16, 16);
            }
          }
          // Store signboard
          const sbW = Math.min(160, splitX - 16);
          ctx.fillStyle = '#fffdf7';
          ctx.fillRect(Math.round((splitX - sbW) / 2), 3, sbW, wallH - 7);
          ctx.strokeStyle = '#18a999';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(Math.round((splitX - sbW) / 2) + 0.5, 3.5, sbW - 1, wallH - 8);
          ctx.fillStyle = '#1f303d';
          ctx.font = `${isWide ? 10 : 11}px "DungGeunMo", "Galmuri14", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('미리보기 · 매장 시프트', Math.round(splitX / 2), Math.round(wallH / 2));

          // Two workstations positioned proportionally
          const stW = Math.min(96, Math.round(splitX * 0.34));
          const stH = Math.min(54, Math.max(38, H - wallH - 18));
          const stY = Math.round(wallH + (H - wallH - stH) / 2 + 4);
          const stX1 = Math.round(splitX * 0.08);
          const stX2 = Math.round(splitX - stW - splitX * 0.08);
          const drawMiniStation = (sx, sy, label, active) => {
            ctx.fillStyle = active ? '#fffdf7' : '#f2f7f4';
            ctx.fillRect(sx, sy, stW, stH);
            ctx.strokeStyle = active ? '#f26a3d' : '#8aa8a1';
            ctx.lineWidth = 2;
            ctx.strokeRect(sx + 1, sy + 1, stW - 2, stH - 2);
            ctx.fillStyle = '#d4a373';
            ctx.fillRect(sx + 6, sy + 6, stW - 12, Math.max(8, Math.round(stH * 0.24)));
            ctx.fillStyle = active ? '#1f303d' : '#dce8e2';
            ctx.fillRect(sx + 5, sy + stH - 22, stW - 10, 14);
            ctx.fillStyle = active ? '#fbff86' : '#36505c';
            ctx.font = '11px "DungGeunMo", "Galmuri14", monospace';
            ctx.textAlign = 'center';
            ctx.fillText(label, sx + Math.round(stW / 2), sy + stH - 15);
            if (active) {
              const rem = Math.max(0.08, 1 - localT * 0.85);
              ctx.fillStyle = '#cfe0da';
              ctx.fillRect(sx + 5, sy + stH - 6, stW - 10, 4);
              ctx.fillStyle = rem < 0.35 ? '#e0485c' : '#27a36a';
              ctx.fillRect(sx + 5, sy + stH - 6, Math.round((stW - 10) * rem), 4);
              ctx.fillStyle = '#f26a3d';
              ctx.fillRect(sx + stW - 14, sy - 8, 12, 12);
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 10px monospace';
              ctx.fillText('!', sx + stW - 8, sy - 2);
            }
          };
          drawMiniStation(stX1, stY, '계산대', !goingRight);
          drawMiniStation(stX2, stY, '정비대', goingRight);

          // Actual custom player dashing smoothly between stations!
          const pPx = isWide ? 3 : 4;
          const startX = (goingRight ? stX1 : stX2) + Math.round((stW - 16 * pPx) / 2);
          const endX = (goingRight ? stX2 : stX1) + Math.round((stW - 16 * pPx) / 2);
          const curX = Math.round(startX + (endX - startX) * ease);
          const curY = Math.round(stY + stH - 16 * pPx + 2) - (atStation ? 0 : Math.round(Math.sin(moveNorm * Math.PI) * 5));
          const walkFrame = atStation ? 0 : Math.floor(paceDemoPhase * 8) % 4;
          drawPlayerSprite(ctx, curX, curY, pPx, st.profile || {}, walkFrame, !goingRight);

          if (atStation) {
            const popY = Math.round(stY - 4 - stationProgress * 14);
            ctx.globalAlpha = Math.max(0, 1 - stationProgress * 0.9);
            ctx.fillStyle = '#f26a3d';
            ctx.font = '12px "DungGeunMo", "Galmuri14", monospace';
            ctx.textAlign = 'center';
            ctx.fillText('+1,200원!', curX + 8 * pPx, Math.max(12, popY));
            ctx.globalAlpha = 1;
          }

          // Vertical divider
          ctx.fillStyle = '#8aa8a1';
          ctx.fillRect(splitX, 0, 2, H);

          // ---- RIGHT HALF: Crisp Proportional Mini-Games ----
          const rx = splitX + 8;
          const rw = W - rx - 8;
          const padY = isWide ? 5 : 10;
          const hdrH = isWide ? 18 : 26;
          ctx.fillStyle = '#fff6db';
          ctx.fillRect(rx, padY, rw, hdrH);
          ctx.strokeStyle = '#e09f1f';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(rx + 0.5, padY + 0.5, rw - 1, hdrH - 1);
          ctx.fillStyle = '#1f303d';
          ctx.font = `${isWide ? 11 : 12}px "DungGeunMo", "Galmuri14", monospace`;
          ctx.textAlign = 'left';
          ctx.fillText(`속도: ${PACE_LABELS[curPace] || '보통'}`, rx + 6, padY + Math.round(hdrH / 2));
          ctx.fillStyle = '#c4541a';
          ctx.textAlign = 'right';
          ctx.fillText(PACE_DESC[curPace] || '표준 속도', rx + rw - 6, padY + Math.round(hdrH / 2));

          const remH = H - padY * 2 - hdrH - 8;
          const boxH = Math.floor((remH - 6) / 2);
          const barX = rx + 6, barW = rw - 12;

          // Mini-game 1: Rhythm Timing Bar
          const rY = padY + hdrH + 6;
          ctx.fillStyle = '#fffdf7';
          ctx.fillRect(rx, rY, rw, boxH);
          ctx.strokeStyle = '#8aa8a1';
          ctx.strokeRect(rx + 0.5, rY + 0.5, rw - 1, boxH - 1);
          ctx.fillStyle = '#36505c';
          ctx.font = '11px "DungGeunMo", "Galmuri14", monospace';
          ctx.textAlign = 'left';
          ctx.fillText('리듬 타이밍', rx + 6, rY + 10);
          const rBarH = Math.max(8, Math.min(16, boxH - 22));
          const rBarY = rY + boxH - rBarH - 5;
          ctx.fillStyle = '#dce8e2';
          ctx.fillRect(barX, rBarY, barW, rBarH);
          const gMin = Math.round(barW * 0.34), gW = Math.round(barW * 0.32);
          ctx.fillStyle = '#27a36a';
          ctx.fillRect(barX + gMin, rBarY + 1, gW, rBarH - 2);
          const rPos = (paceDemoPhase * 0.55) % 1;
          const inZone = rPos >= 0.34 && rPos <= 0.66;
          ctx.fillStyle = inZone ? '#f26a3d' : '#1f303d';
          ctx.fillRect(barX + Math.round(rPos * (barW - 8)), rBarY - 1, 8, rBarH + 2);
          if (inZone) {
            ctx.fillStyle = '#0f766a';
            ctx.textAlign = 'right';
            ctx.fillText('PERFECT!', rx + rw - 6, rY + 10);
          }

          // Mini-game 2: Dual PSI / Fever Gauge
          const gY = rY + boxH + 6;
          ctx.fillStyle = '#fffdf7';
          ctx.fillRect(rx, gY, rw, boxH);
          ctx.strokeStyle = '#8aa8a1';
          ctx.strokeRect(rx + 0.5, gY + 0.5, rw - 1, boxH - 1);
          ctx.fillStyle = '#36505c';
          ctx.textAlign = 'left';
          ctx.fillText('압력 게이지', rx + 6, gY + 10);
          const gVal1 = 0.5 + Math.sin(paceDemoPhase * 1.4) * 0.32;
          const gVal2 = 0.5 + Math.cos(paceDemoPhase * 1.1) * 0.32;
          const rowH = Math.max(5, Math.min(11, Math.floor((boxH - 22) / 2)));
          [
            { y: gY + boxH - rowH * 2 - 7, v: gVal1, col: '#18a999' },
            { y: gY + boxH - rowH - 4, v: gVal2, col: '#f4b829' },
          ].forEach((row) => {
            ctx.fillStyle = '#dce8e2';
            ctx.fillRect(barX, row.y, barW, rowH);
            ctx.fillStyle = 'rgba(39, 163, 106, 0.28)';
            ctx.fillRect(barX + Math.round(barW * 0.55), row.y, Math.round(barW * 0.28), rowH);
            ctx.fillStyle = row.col;
            ctx.fillRect(barX + 1, row.y + 1, Math.max(4, Math.round((barW - 2) * row.v)), Math.max(3, rowH - 2));
          });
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
    const compact = window.innerWidth <= 960 || window.innerHeight <= 520;
    const p = engine.getState().pace || 'normal';
    const paused = Boolean(engine.getState().paused);
    if ($('hudPaceBtn')) $('hudPaceBtn').textContent = compact ? (PACE_SHORT[p] || '보통') : `속도: ${PACE_LABELS[p] || '보통'}`;
    if ($('bgmBtn')) $('bgmBtn').textContent = compact ? (bgmMutedUi ? '♪꺼짐' : '♪켜짐') : (bgmMutedUi ? '음악 꺼짐' : '음악 켜짐');
    if ($('sfxBtn')) $('sfxBtn').textContent = compact ? (sfxMutedUi ? 'FX꺼짐' : 'FX켜짐') : (sfxMutedUi ? '효과음 꺼짐' : '효과음 켜짐');
    if ($('pauseBtn')) $('pauseBtn').textContent = compact ? (paused ? '▶' : '⏸') : (paused ? '계속하기' : '일시정지');
    if ($('saveBtn')) $('saveBtn').textContent = '저장';
    if ($('accountBtn')) $('accountBtn').textContent = compact ? '계정' : '저장 계정';
    syncCareerHud();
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

  // Career, Gear Shop, Stamp Book & Boss Story Modal
  const openCareerModal = (tab = 'shop') => {
    careerState = loadCareer();
    activeCareerTab = tab;
    syncCareerHud();
    renderCareerModalBody();
    $('careerModal')?.classList.remove('hidden');
  };
  $('careerBtn')?.addEventListener('click', () => openCareerModal('shop'));
  $('rcOpenShopBtn')?.addEventListener('click', () => openCareerModal('shop'));
  $('closeCareerModalBtn')?.addEventListener('click', () => $('careerModal')?.classList.add('hidden'));
  document.querySelectorAll('.ar-career-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCareerTab = btn.dataset.ctab || 'shop';
      renderCareerModalBody();
    });
  });

  // Admin telemetry copy
  $('copyAdminJsonBtn').addEventListener('click', () => {
    if (!lastAdminTelemetry || !navigator.clipboard) return;
    navigator.clipboard.writeText(JSON.stringify(lastAdminTelemetry, null, 2)).then(
      () => showToast('관리자 텔레메트리 JSON을 복사했습니다.'),
      () => showToast('복사에 실패했습니다.')
    );
  });

  syncCareerHud();
  if (engine && engine.setPerkModifiers) engine.setPerkModifiers(getCareerModifiers(careerState));
  refreshAvatar();
}

let careerState = loadCareer();
let activeCareerTab = 'shop';

function syncCareerHud() {
  const rank = getRankInfo(careerState.xp || 0);
  const compact = typeof window !== 'undefined' && (window.innerWidth <= 960 || window.innerHeight <= 520);
  const btn = $('careerBtn');
  if (btn) {
    btn.textContent = compact ? '상점' : `상점·도장첩 Lv.${rank.level} · ${(careerState.wallet || 0).toLocaleString()}원`;
  }
  const line = $('careerRankLine');
  if (line) {
    line.textContent = `Lv.${rank.level} ${rank.title} · 보유 ${(careerState.wallet || 0).toLocaleString()}원`;
  }
}

function renderCareerModalBody() {
  const body = $('careerTabBody');
  if (!body) return;
  syncCareerHud();
  document.querySelectorAll('.ar-career-tab').forEach((b) => {
    const on = b.dataset.ctab === activeCareerTab;
    b.classList.toggle('is-active', on);
    b.setAttribute('aria-selected', String(on));
  });

  if (activeCareerTab === 'shop') {
    const owned = new Set(careerState.ownedPerks || []);
    const grid = document.createElement('div');
    grid.className = 'ar-shop-grid';
    for (const item of GEAR_CATALOG) {
      const isOwned = owned.has(item.id);
      const canBuy = !isOwned && (careerState.wallet || 0) >= item.price;
      const card = document.createElement('div');
      card.className = 'ar-shop-card' + (isOwned ? ' is-owned' : '');
      card.innerHTML = `
        <div class="ar-shop-top">
          <span class="ar-shop-swatch" style="background:${item.color};color:${GEAR_ICON_INK[item.id] || '#fffdf7'};" aria-hidden="true">${shopPixelIcon(item.id)}</span>
          <strong>${item.name}</strong>
        </div>
        <p class="ar-shop-desc">${item.desc}</p>
        <div class="ar-shop-foot">
          <span class="ar-shop-price">${isOwned ? '장착 중' : `${item.price.toLocaleString()}원`}</span>
          <button type="button" class="ar-btn ar-btn-sm ${isOwned ? '' : canBuy ? 'ar-btn-teal' : ''}" data-buy-perk="${item.id}" ${isOwned ? 'disabled' : ''}>${isOwned ? '보유함' : '구매'}</button>
        </div>
      `;
      grid.appendChild(card);
    }
    body.innerHTML = '';
    body.appendChild(grid);
    body.querySelectorAll('[data-buy-perk]').forEach((b) => {
      b.addEventListener('click', () => {
        const res = buyPerk(b.dataset.buyPerk);
        careerState = res.career;
        if (res.ok) {
          if (engine && engine.setPerkModifiers) engine.setPerkModifiers(getCareerModifiers(careerState));
          if (audio && audio.playComboCoin) audio.playComboCoin(5);
          showToast(`${res.item.name} 장착 완료! (${res.item.desc})`);
          renderCareerModalBody();
        } else if (res.reason === 'funds') {
          showToast('보유 정산액이 부족합니다. 시프트를 뛰어 모으세요!');
        }
      });
    });
  } else if (activeCareerTab === 'stamps') {
    const grid = document.createElement('div');
    grid.className = 'ar-shop-grid';
    for (const sid of STORE_IDS) {
      const stMeta = BOSS_STORIES[sid];
      const prog = (careerState.stores && careerState.stores[sid]) || { shifts: 0, bestWage: 0, stars: 0, bestGrade: '-' };
      const card = document.createElement('div');
      card.className = 'ar-shop-card' + (prog.stars > 0 ? ' is-owned' : '');
      card.innerHTML = `
        <div class="ar-shop-top">
          <strong>${stMeta ? stMeta.storeName : sid}</strong>
          <span style="margin-left:auto;color:#d99714;">${'★'.repeat(prog.stars)}${'☆'.repeat(3 - prog.stars)}</span>
        </div>
        <p class="ar-shop-desc">근무 ${prog.shifts}회 · 최고 ${prog.bestWage.toLocaleString()}원 · 등급 ${prog.bestGrade || '-'}</p>
      `;
      grid.appendChild(card);
    }
    const achWrap = document.createElement('div');
    achWrap.className = 'ar-shop-grid';
    const unlocked = new Set(careerState.achievements || []);
    for (const a of ACHIEVEMENTS) {
      const got = unlocked.has(a.id);
      const card = document.createElement('div');
      card.className = 'ar-shop-card' + (got ? ' is-owned' : '');
      card.innerHTML = `
        <div class="ar-shop-top">
          <span class="ar-shop-swatch" style="background:${got ? '#18a999' : '#dce8e2'};color:${got ? '#fffdf7' : '#5b747e'};" aria-hidden="true">${shopPixelIcon(a.id, a.icon)}</span>
          <strong>${a.name}</strong>
        </div>
        <p class="ar-shop-desc">${a.desc}</p>
      `;
      achWrap.appendChild(card);
    }
    body.innerHTML = '';
    body.appendChild(grid);
    body.appendChild(achWrap);
  } else if (activeCareerTab === 'regulars') {
    const bonds = getAllRegularBonds();
    const grid = document.createElement('div');
    grid.className = 'ar-shop-grid';
    for (const reg of REGULAR_CUSTOMERS) {
      const rec = bonds[reg.id] || { visits: 0, bond: 0 };
      const bLvl = Math.min(3, Number(rec.bond) || 0);
      const stMeta = BOSS_STORIES[reg.storeId];
      const card = document.createElement('div');
      card.className = 'ar-shop-card ar-regular-card' + (bLvl > 0 ? ' is-owned' : '');
      card.innerHTML = `
        <div class="ar-shop-top">
          <strong>${reg.name} · ${reg.role}</strong>
          <span style="margin-left:auto;color:#ea4f36;">${'♥'.repeat(bLvl)}${'♡'.repeat(3 - bLvl)}</span>
        </div>
        <p class="ar-shop-desc">${stMeta ? stMeta.storeName : reg.storeId} · 방문 ${rec.visits}회</p>
        <p class="ar-shop-desc" style="color:#1d313a;">"${getRegularGreeting(reg, bLvl)}"</p>
      `;
      grid.appendChild(card);
    }
    body.innerHTML = '';
    body.appendChild(grid);
  } else {
    body.innerHTML = '';
    for (const sid of STORE_IDS) {
      const pack = BOSS_STORIES[sid];
      if (!pack) continue;
      const prog = (careerState.stores && careerState.stores[sid]) || { unlockedEp: 1, shifts: 0 };
      const maxEp = Math.max(1, prog.unlockedEp || 1);
      const card = document.createElement('div');
      card.className = 'ar-story-card';
      card.innerHTML = `
        <div class="ar-story-head">
          <strong>${pack.storeName} · ${pack.bossName}</strong>
          <span>Ep.${maxEp} / 3 해금</span>
        </div>
        ${pack.episodes.map((e) => (
          e.ep <= maxEp
            ? `<div class="ar-story-ep"><strong>Ep.${e.ep} ${e.title}</strong> — ${e.story}</div>`
            : `<div class="ar-story-ep is-locked">Ep.${e.ep} [잠김 · 이 매장에서 시프트 추가 근무 시 해금]</div>`
        )).join('')}
      `;
      body.appendChild(card);
    }
  }
}

// 2026-12-29 첫 방문자 QA: 공용 5종 스탬프 단추(assets/family-stamp.js)의 «1/5»이
// 예시 기본값이 아니라 이 브라우저에 저장된 내 방문 기록임을 짧게 알려 준다.
function decorateStampFab() {
  const fab = $('jcStampFab');
  if (!fab) return false;
  if (fab.dataset.arNote === '1') return true;
  fab.dataset.arNote = '1';
  const cntEl = fab.querySelector('#jcStampCnt');
  const cnt = cntEl ? cntEl.textContent.trim() : '';
  fab.title = `이 브라우저에 저장된 위트 패밀리 5종 스탬프 기록입니다${cnt ? ` (${cnt})` : ''}. 알바러시를 방문하면 1개가 찍혀요.`;
  const label = fab.getAttribute('aria-label') || 'WITW 패밀리 5종 스탬프 열기';
  if (!label.includes('내 기록')) fab.setAttribute('aria-label', `${label} — 이 브라우저에 저장된 내 방문 기록`);
  if (!fab.querySelector('.ar-stamp-own')) {
    const badge = document.createElement('span');
    badge.className = 'ar-stamp-own';
    badge.setAttribute('aria-hidden', 'true');
    badge.textContent = '내 기록';
    fab.appendChild(badge);
  }
  return true;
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
  // 공용 스탬프 단추는 app.js보다 늦게(또는 DOMContentLoaded에) 붙으므로 준비될 때까지 짧게 기다린다.
  if (!decorateStampFab()) {
    let stampTries = 0;
    const stampTimer = setInterval(() => {
      if (decorateStampFab() || ++stampTries > 40) clearInterval(stampTimer);
    }, 100);
  }

  // Offline PWA Service Worker + deferred install prompt hook
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    const isSecureOrigin =
      window.location.protocol === 'https:' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === 'localhost';
    if (isSecureOrigin) {
      navigator.serviceWorker.register('/albarush/sw.js', { scope: '/albarush/' }).catch(() => {});
    }
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    window.__AR_INSTALL_PROMPT = e;
  });
  window.ALBARUSH_INSTALL = async () => {
    const promptEv = window.__AR_INSTALL_PROMPT;
    if (!promptEv) return false;
    promptEv.prompt();
    const res = await promptEv.userChoice.catch(() => null);
    window.__AR_INSTALL_PROMPT = null;
    return Boolean(res && res.outcome === 'accepted');
  };

  // Clean QA hook
  window.ALBARUSH_APP = {
    engine,
    bus,
    audio,
    stores,
    renderer,
    getAdminTelemetry: () => lastAdminTelemetry,
  };
}

init();
