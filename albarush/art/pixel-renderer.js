/**
 * ALBARUSH (알바러시) — Chunk 2: Crisp 8-bit Procedural Pixel-Art Canvas Renderer
 * Draws customizable 16x16 John/Jane sprites, 6 distinct store bosses, 6 store interiors
 * with 4 clickable zones, object-pooled particles & floating +₩ score popups,
 * screen shake, blackout spotlight, and live 8-bit oscilloscope strip.
 */

import {
  drawBossPortrait,
  drawLockerBackdrop,
  drawStoreInterior,
  drawZoneStation,
  drawDowntownStreet,
  getSkyPhase,
  drawTutorialScene,
  drawOpeningPreview,
  drawStoreMiniGameArena,
} from './pixel-assets.js';

export {
  drawBossPortrait,
  drawDowntownStreet,
  getSkyPhase,
  drawTutorialScene,
  drawOpeningPreview,
  drawStoreMiniGameArena,
};

const HAIR_RAMPS = [
  { base: '#2e222f', hi: '#625565', out: '#1b141d' },
  { base: '#7a4841', hi: '#ad7757', out: '#4d2b32' },
  { base: '#f79617', hi: '#fbff86', out: '#7a4841' },
  { base: '#4d65b4', hi: '#8fd3ff', out: '#323353' },
];
const OUTFIT_RAMPS = [
  { base: '#ea4f36', sh: '#b33831', hi: '#fb6b1d' },
  { base: '#0eaf9b', sh: '#165a4c', hi: '#8fd3ff' },
  { base: '#239063', sh: '#165a4c', hi: '#91db69' },
  { base: '#c32454', sh: '#45293f', hi: '#f04f78' },
];
const ITEM_COLORS = ['#f9c22b', '#8fd3ff', '#f04f78', '#c7dcd0'];

const BOSS_PALETTES = {
  boss_r: { hat: '#4d2b32', hatHi: '#7a4841', accent: '#ea4f36', coat: '#3e3546', coatHi: '#625565', visor: '#f9c22b' },
  boss_i: { hat: '#323353', hatHi: '#484a77', accent: '#0eaf9b', coat: '#e7d5b3', coatHi: '#ffffff', visor: '#8fd3ff' },
  boss_a: { hat: '#c32454', hatHi: '#f04f78', accent: '#f9c22b', coat: '#45293f', coatHi: '#625565', visor: '#e7d5b3' },
  boss_s: { hat: '#7a4841', hatHi: '#ad7757', accent: '#239063', coat: '#e7d5b3', coatHi: '#ffffff', visor: '#239063' },
  boss_e: { hat: '#2e222f', hatHi: '#625565', accent: '#f79617', coat: '#2e222f', coatHi: '#484a77', visor: '#f9c22b' },
  boss_c: { hat: '#323353', hatHi: '#4d65b4', accent: '#4d65b4', coat: '#c7dcd0', coatHi: '#ffffff', visor: '#8fd3ff' },
};

/**
 * 2025-2027 Hi-Bit 24x32 customizable character sprite (John/Jane) with sel-out outlines,
 * layered hair highlights, eye glints, shaded apron & detailed commute props.
 * Keeps the exact (x, y, px) footprint compatible with all callers by using sub-unit u = px * 0.5!
 */
export function drawPlayerSprite(ctx, x, y, px, profile = {}, frame = 0) {
  const hair = HAIR_RAMPS[profile.hair || 0] || HAIR_RAMPS[0];
  const outfit = OUTFIT_RAMPS[profile.outfit || 0] || OUTFIT_RAMPS[0];
  const itemCol = ITEM_COLORS[profile.commuteItem || 0] || ITEM_COLORS[0];
  const isFemale = profile.gender === 'female';
  const skin = '#d7b594';
  const skinSh = '#c09473';
  const skinHi = '#e7d5b3';
  const ink = '#2e222f';

  // High-density sub-pixel unit (2x finer resolution inside same visual footprint!)
  const u = Math.max(1, px * 0.5);
  const f4 = Math.abs(frame) % 4;
  const bob = f4 === 1 || f4 === 3 ? -1 : 0;
  const ox = x - 2 * u; // center 24x32 nicely inside 16x16*px box
  const oy = y - 1 * u;

  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(ox + gx * u), Math.round(oy + (gy + bob) * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };

  // Ground contact shadow (no bob)
  ctx.fillStyle = 'rgba(46, 34, 47, 0.45)';
  ctx.fillRect(Math.round(ox + 6 * u), Math.round(oy + 30 * u), Math.round(18 * u), Math.round(3 * u));
  ctx.fillRect(Math.round(ox + 8 * u), Math.round(oy + 29 * u), Math.round(14 * u), Math.round(1 * u));

  // Back hair for female
  if (isFemale) {
    r(7, 9, 16, 10, hair.out);
    r(8, 10, 14, 8, hair.base);
  }

  // Head silhouette & layered hair crown
  r(9, 2, 12, 2, hair.out);
  r(8, 3, 14, 6, hair.base);
  r(7, 5, 16, 5, hair.base);
  r(10, 4, 9, 2, hair.hi); // hair shine band
  r(12, 3, 5, 1, hair.hi);

  // Face with cheek blush, brow shadow & expressive glinting eyes
  r(9, 8, 12, 8, skin);
  r(9, 8, 12, 1, skinSh); // bang cast shadow
  r(9, 15, 12, 1, skinSh); // chin shadow
  r(10, 9, 10, 1, skinHi); // forehead highlight
  // Bangs fringe
  r(9, 7, 3, 2, hair.base);
  r(13, 7, 4, 2, hair.base);
  r(18, 7, 3, 2, hair.base);
  // Sideburns / long side hair
  r(8, 9, 1, isFemale ? 9 : 4, hair.out);
  r(21, 9, 1, isFemale ? 9 : 4, hair.out);
  if (isFemale) {
    r(7, 10, 2, 7, hair.base);
    r(21, 10, 2, 7, hair.base);
  }
  // Eyes (2x3 with white sparkle)
  r(11, 10, 2, 3, ink);
  r(17, 10, 2, 3, ink);
  r(11, 10, 1, 1, '#ffffff');
  r(17, 10, 1, 1, '#ffffff');
  // Soft blush & cheerful mouth
  r(10, 13, 2, 1, '#f04f78');
  r(18, 13, 2, 1, '#f04f78');
  r(14, 14, 2, 1, '#7a4841');

  // Neck
  r(13, 16, 4, 2, skinSh);

  // Torso jacket / shirt with shaded sides & collar
  r(8, 17, 14, 9, ink);
  r(9, 18, 12, 7, outfit.base);
  r(9, 18, 2, 7, outfit.sh); // left shade
  r(19, 18, 2, 7, outfit.sh); // right shade
  r(11, 18, 8, 1, outfit.hi); // shoulder rim
  // Crisp white collar
  r(12, 17, 2, 2, '#e7d5b3');
  r(16, 17, 2, 2, '#e7d5b3');
  // Work apron + straps + front pocket
  r(11, 19, 8, 7, '#e7d5b3');
  r(12, 20, 6, 5, '#ffffff');
  r(11, 17, 1, 3, '#e7d5b3');
  r(18, 17, 1, 3, '#e7d5b3');
  r(13, 22, 4, 2, '#c7dcd0'); // apron pocket

  // Arms & hands (subtle swing)
  const armL = f4 === 1 ? -1 : f4 === 3 ? 1 : 0;
  r(6, 18 + armL, 3, 5, outfit.sh);
  r(7, 18 + armL, 2, 4, outfit.base);
  r(7, 22 + armL, 2, 2, skin);
  r(21, 18 - armL, 3, 5, outfit.sh);
  r(21, 18 - armL, 2, 4, outfit.base);
  r(21, 22 - armL, 2, 2, skin);

  // Detailed commute item
  const cItem = profile.commuteItem || 0;
  if (cItem === 0) {
    // Messenger bag
    r(22, 22 - armL, 6, 6, ink);
    r(23, 23 - armL, 4, 4, itemCol);
    r(23, 23 - armL, 4, 2, '#fbff86');
    r(24, 21 - armL, 2, 2, '#7a4841');
  } else if (cItem === 1) {
    // Insulated tumbler
    r(22, 20 - armL, 4, 6, ink);
    r(23, 21 - armL, 2, 4, itemCol);
    r(22, 19 - armL, 4, 2, '#e7d5b3');
  } else if (cItem === 2) {
    // Studio headphones
    r(6, 8, 2, 5, itemCol);
    r(22, 8, 2, 5, itemCol);
    r(8, 2, 14, 2, itemCol);
    r(9, 2, 12, 1, '#fbff86');
  } else {
    // Skateboard tucked under left arm
    r(3, 20, 4, 9, ink);
    r(4, 21, 2, 7, itemCol);
    r(2, 22, 1, 2, '#f9c22b');
    r(2, 26, 1, 2, '#f9c22b');
  }

  // Legs & shaded sneakers (4-frame step)
  const stepL = f4 === 1 ? 1 : 0;
  const stepR = f4 === 3 ? 1 : 0;
  r(10, 26, 4, 3 + stepL, '#323353');
  r(16, 26, 4, 3 + stepR, '#323353');
  r(9, 29 + stepL, 5, 2, ink);
  r(10, 29 + stepL, 3, 1, '#e7d5b3');
  r(16, 29 + stepR, 5, 2, ink);
  r(17, 29 + stepR, 3, 1, '#e7d5b3');
}

/**
 * 2025-2027 Hi-Bit 24x32 store boss sprite with distinctive outfits, eyewear & shading.
 */
export function drawBossSprite(ctx, x, y, px, spriteId = 'boss_r', frame = 0) {
  const pal = BOSS_PALETTES[spriteId] || BOSS_PALETTES.boss_r;
  const skin = '#d7b594';
  const skinSh = '#c09473';
  const ink = '#2e222f';
  const u = Math.max(1, px * 0.5);
  const bob = Math.abs(frame) % 2 === 0 ? 0 : -1;
  const ox = x - 2 * u;
  const oy = y - 1 * u;

  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(ox + gx * u), Math.round(oy + (gy + bob) * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };

  ctx.fillStyle = 'rgba(46, 34, 47, 0.45)';
  ctx.fillRect(Math.round(ox + 6 * u), Math.round(oy + 30 * u), Math.round(18 * u), Math.round(3 * u));

  // Signature headwear / hair
  r(8, 2, 14, 6, ink);
  r(9, 3, 12, 4, pal.hat);
  r(10, 3, 8, 2, pal.hatHi);
  r(9, 6, 12, 2, pal.accent);

  // Face + shaded jaw
  r(9, 8, 12, 8, skin);
  r(9, 14, 12, 2, skinSh);
  // Signature eyewear / goggles / glasses
  r(10, 10, 4, 3, ink);
  r(16, 10, 4, 3, ink);
  r(14, 11, 2, 1, ink);
  r(11, 11, 2, 1, pal.visor);
  r(17, 11, 2, 1, pal.visor);
  // Confident mouth / mustache
  r(12, 14, 6, 1, '#4d2b32');

  // Work coat / blazer + accent tie/apron + lapel detail
  r(7, 17, 16, 10, ink);
  r(8, 18, 14, 8, pal.coat);
  r(9, 18, 12, 2, pal.coatHi);
  r(13, 18, 4, 8, pal.accent);
  r(18, 20, 3, 2, '#f9c22b'); // badge/pin

  // Boots
  r(9, 27, 5, 3, ink);
  r(16, 27, 5, 3, ink);
  r(10, 27, 3, 1, '#625565');
  r(17, 27, 3, 1, '#625565');
}

export function createPixelStageRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const MAX_PARTICLES = 40;
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.7, color: '#f0b429', text: '',
  }));

  let animTime = 0;
  let trauma = 0;
  let hitstopTimer = 0;
  let flashTimer = 0;
  let playerPos = { x: 0.25, y: 0.68 };
  let startPos = { x: 0.25, y: 0.68 };
  let targetPos = { x: 0.25, y: 0.68 };
  let moveT = 1;
  let zoneRects = [];

  function spawnPopup(normX, normY, text, color = '#f9c22b') {
    const p = particles.find((it) => !it.active) || particles[0];
    p.active = true;
    p.x = normX;
    p.y = normY;
    p.vx = (Math.random() - 0.5) * 0.05;
    p.vy = -0.20;
    p.life = 0.85;
    p.maxLife = 0.85;
    p.color = color;
    p.text = text;
  }

  function spawnBurst(normX, normY, color = '#f9c22b') {
    let spawned = 0;
    for (const p of particles) {
      if (!p.active && spawned < 8) {
        p.active = true;
        p.x = normX;
        p.y = normY;
        const ang = (Math.PI * 2 * spawned) / 8;
        p.vx = Math.cos(ang) * 0.18;
        p.vy = Math.sin(ang) * 0.18 - 0.12;
        p.life = 0.48;
        p.maxLife = 0.48;
        p.color = color;
        p.text = '';
        spawned += 1;
      }
    }
  }

  function addTrauma(amount = 0.45) {
    trauma = Math.min(1, trauma + Math.max(0, Number(amount) || 0));
  }

  function triggerShake(sec = 0.35) {
    addTrauma(Math.min(1, Math.max(0.35, sec * 1.4)));
  }

  function triggerHitstop(sec = 0.06) {
    hitstopTimer = Math.max(hitstopTimer, sec);
  }

  function triggerFlash(sec = 0.08) {
    flashTimer = Math.max(flashTimer, sec);
  }

  function setPlayerZone(zoneObj) {
    if (!zoneObj) return;
    if (Math.abs(targetPos.x - zoneObj.x) < 0.005 && Math.abs(targetPos.y - zoneObj.y) < 0.005) return;
    startPos = { x: playerPos.x, y: playerPos.y };
    targetPos = { x: zoneObj.x, y: zoneObj.y };
    moveT = 0;
  }

  const LOGICAL_W = 640;
  const LOGICAL_H = 400;

  function hitTestZone(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = LOGICAL_W / Math.max(1, rect.width);
    const scaleY = LOGICAL_H / Math.max(1, rect.height);
    const cx = (clientX - rect.left) * scaleX;
    const cy = (clientY - rect.top) * scaleY;
    for (const zr of zoneRects) {
      if (cx >= zr.x && cx <= zr.x + zr.w && cy >= zr.y && cy <= zr.y + zr.h) {
        return zr.id;
      }
    }
    return null;
  }

  function render(gameState, dt = 0.016, analyser = null) {
    if (!ctx) return;

    // Hitstop (0.06s): pause world motion while keeping shake & white hit-flash active
    let simDt = dt;
    if (hitstopTimer > 0) {
      hitstopTimer = Math.max(0, hitstopTimer - dt);
      simDt = 0;
    }
    if (flashTimer > 0) flashTimer = Math.max(0, flashTimer - dt);
    if (trauma > 0) trauma = Math.max(0, trauma - 2.8 * dt);

    animTime += simDt;

    // Non-linear easeOutCubic player movement between store stations
    let scaleX = 1;
    let scaleY = 1;
    if (moveT < 1 && simDt > 0) {
      moveT = Math.min(1, moveT + simDt / 0.28);
      const ease = 1 - Math.pow(1 - moveT, 3);
      playerPos.x = startPos.x + (targetPos.x - startPos.x) * ease;
      playerPos.y = startPos.y + (targetPos.y - startPos.y) * ease;
      if (moveT < 0.25) {
        scaleX = 1.14;
        scaleY = 0.86;
      } else if (moveT > 0.78 && moveT < 1) {
        scaleX = 1.16;
        scaleY = 0.84;
      }
    }

    const W = LOGICAL_W;
    const H = LOGICAL_H;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.scale(canvas.width / LOGICAL_W, canvas.height / LOGICAL_H);

    // Trauma-based integer pixel screen shake
    const shakeMag = trauma > 0 ? trauma * trauma * 7 : gameState.activeModifier === 'shake' ? 2 : 0;
    if (shakeMag > 0) {
      ctx.translate(
        Math.round((Math.random() - 0.5) * shakeMag * 2),
        Math.round((Math.random() - 0.5) * shakeMag * 2)
      );
    }

    const store = gameState.store;
    const accent = (store && store.accent) || '#ea4f36';

    // Store-specific bespoke pixel interior (Resurrect 64, 6 unique architectures)
    drawStoreInterior(ctx, W, H, store, animTime);

    // Draw 4 room-integrated store workstations
    zoneRects = [];
    const zones = (store && store.zones) || [];
    const activeQueue = gameState.activeQueue || [];
    const activeEventId = gameState.activeEntry ? gameState.activeEntry.id : null;
    const spatialNextZone =
      gameState.miniState && gameState.miniState.mechanic === 'spatial_move'
        ? gameState.miniState.route[gameState.miniState.step]
        : null;

    for (const z of zones) {
      const zw = 128;
      const zh = 68;
      const minY = Math.round(H * 0.27) + 14;
      const zx = Math.max(12, Math.min(W - zw - 12, Math.round(z.x * W - zw / 2)));
      const zy = Math.max(minY, Math.min(H - zh - 10, Math.round(z.y * H - zh / 2)));
      zoneRects.push({ id: z.id, x: zx, y: zy, w: zw, h: zh });

      const queuedHere = activeQueue.find((q) => q.event.zone === z.id);
      const isFocused = queuedHere && queuedHere.id === activeEventId;
      const isSpatialTarget = spatialNextZone === z.id;

      // Bespoke store-specific integrated pixel workstation
      if (store && store.id) {
        drawZoneStation(ctx, store.id, z.id, zx, zy, zw, zh, animTime, isFocused || isSpatialTarget, Boolean(queuedHere));
      }

      // Crisp focus / queued border frame
      ctx.strokeStyle = isFocused || isSpatialTarget ? '#f9c22b' : queuedHere ? accent : '#625565';
      ctx.lineWidth = isFocused || isSpatialTarget ? 3 : 2;
      ctx.strokeRect(zx + 1, zy + 1, zw - 2, zh - 2);

      // Compact label pill at bottom of station
      ctx.fillStyle = '#2e222f';
      ctx.fillRect(zx + 4, zy + zh - 24, zw - 8, 13);
      ctx.fillStyle = '#e7d5b3';
      ctx.font = 'bold 11px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.label, zx + zw / 2, zy + zh - 17, zw - 12);

      // Shrinking deadline progress bar directly inside the zone block
      if (queuedHere) {
        const ratio = Math.max(0, Math.min(1, queuedHere.remainingSec / Math.max(1, queuedHere.maxSec || 22)));
        const barX = zx + 4;
        const barY = zy + zh - 9;
        const barW = zw - 8;
        ctx.fillStyle = '#2e222f';
        ctx.fillRect(barX, barY, barW, 5);
        ctx.fillStyle = ratio > 0.55 ? '#239063' : ratio > 0.25 ? '#f9c22b' : '#b33831';
        ctx.fillRect(barX, barY, Math.round(barW * ratio), 5);
      }

      // Alert indicator if crisis waiting here
      if (queuedHere || isSpatialTarget) {
        const pulse = Math.floor(animTime * 6) % 2 === 0;
        const ay = zy - 10 + (pulse ? -2 : 0);
        ctx.fillStyle = isSpatialTarget ? '#239063' : pulse ? '#f9c22b' : accent;
        ctx.fillRect(zx + zw - 24, ay, 20, 20);
        ctx.strokeStyle = '#2e222f';
        ctx.lineWidth = 2;
        ctx.strokeRect(zx + zw - 24, ay, 20, 20);
        ctx.fillStyle = '#2e222f';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(isSpatialTarget ? '★' : '!', zx + zw - 14, ay + 10);
      }
    }

    // Draw Boss near top-right wall
    const frame = Math.floor(animTime * 4);
    if (store && store.boss) {
      drawBossSprite(ctx, Math.round(W * 0.84) - 24, Math.round(H * 0.14), 3, store.boss.spriteId, frame);
    }

    // Draw Player Avatar with Squash & Stretch + 0.08s Pure White Hit-Flash
    const pDrawX = Math.round(playerPos.x * W);
    const pDrawY = Math.round(playerPos.y * H);
    ctx.save();
    ctx.translate(pDrawX, pDrawY + 12);
    ctx.scale(scaleX, scaleY);
    drawPlayerSprite(ctx, -24, -48, 3, gameState.profile, frame);
    if (flashTimer > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.globalAlpha = 0.78;
      ctx.fillRect(-18, -44, 36, 42);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Fever border pulse
    if (gameState.activeModifier === 'fever2x') {
      ctx.strokeStyle = Math.floor(animTime * 8) % 2 === 0 ? '#f9c22b' : accent;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
    }

    // Blackout spotlight overlay (darken 4 outer rects so spotlight interior stays 100% bright!)
    if (gameState.activeModifier === 'blackout') {
      const lx = Math.max(0, pDrawX - 72);
      const ly = Math.max(0, pDrawY - 72);
      const rx = Math.min(W, pDrawX + 72);
      const ry = Math.min(H, pDrawY + 72);
      ctx.fillStyle = 'rgba(46, 34, 47, 0.72)';
      ctx.fillRect(0, 0, W, ly); // top
      ctx.fillRect(0, ry, W, H - ry); // bottom
      ctx.fillRect(0, ly, lx, ry - ly); // left
      ctx.fillRect(rx, ly, W - rx, ry - ly); // right
      ctx.strokeStyle = '#f9c22b';
      ctx.lineWidth = 2;
      ctx.strokeRect(lx, ly, rx - lx, ry - ly);
    }

    // Update & render pooled particles / floating +₩ popups with parabolic gravity & drag
    for (const p of particles) {
      if (!p.active) continue;
      if (simDt > 0) {
        p.life -= simDt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.vy += (p.text ? 0.18 : 0.55) * simDt;
        p.vx *= 0.94;
        p.x += p.vx * simDt;
        p.y += p.vy * simDt;
      }
      const px = Math.round(p.x * W);
      const py = Math.round(p.y * H);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      if (p.text) {
        ctx.font = 'bold 15px monospace';
        ctx.fillStyle = '#2e222f';
        ctx.fillText(p.text, px + 2, py + 2);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, px, py);
      } else {
        ctx.fillStyle = p.color;
        ctx.fillRect(px, py, 6, 6);
      }
      ctx.globalAlpha = 1;
    }

    // Live 8-bit oscilloscope strip in top-left corner when analyser available
    if (analyser) {
      const bins = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteTimeDomainData(bins);
      ctx.fillStyle = '#2e222f';
      ctx.fillRect(10, 10, 88, 24);
      ctx.strokeStyle = '#625565';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, 88, 24);
      ctx.fillStyle = '#f9c22b';
      for (let i = 0; i < 20; i++) {
        const val = bins[Math.floor((i / 20) * bins.length)] / 255;
        const barY = Math.round(12 + val * 18);
        ctx.fillRect(14 + i * 4, barY, 3, 3);
      }
    }

    ctx.restore();
  }

  return {
    render,
    spawnPopup,
    spawnBurst,
    triggerShake,
    addTrauma,
    triggerHitstop,
    triggerFlash,
    setPlayerZone,
    hitTestZone,
  };
}

export function renderAvatarPreview(canvas, profile, animTime = 0, jumpOffset = 0, sparkles = []) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  drawLockerBackdrop(ctx, W, H, animTime);

  const px = Math.floor(Math.min(W, H) / 24);
  const ox = Math.round((W - 16 * px) / 2);
  const oy = Math.round(H * 0.76 - 14 * px - jumpOffset);
  const frame = Math.floor(animTime * 2.5) % 2;
  drawPlayerSprite(ctx, ox, oy, px, profile, frame);

  // Pixel sparkles on outfit toggle or tap jump
  for (const sp of sparkles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, sp.life));
    ctx.fillStyle = sp.color || '#f0b429';
    ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 6, 6);
    ctx.fillStyle = '#fffaf2';
    ctx.fillRect(Math.round(sp.x + 2), Math.round(sp.y + 2), 2, 2);
  }
  ctx.globalAlpha = 1;
}
