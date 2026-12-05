/**
 * ALBARUSH (알바러시) — Chunk 2: Crisp 8-bit Procedural Pixel-Art Canvas Renderer
 * Draws customizable 16x16 John/Jane sprites, 6 distinct store bosses, 6 store interiors
 * with 4 clickable zones, object-pooled particles & floating +₩ score popups,
 * screen shake, blackout spotlight, and live 8-bit oscilloscope strip.
 */

const HAIR_COLORS = ['#231b17', '#6c3b20', '#c88c2b', '#4d6590'];
const OUTFIT_COLORS = ['#d95b2b', '#2d7d9a', '#4d8b55', '#9c4c6e'];
const ITEM_COLORS = ['#f0b429', '#70c2b4', '#e87a5d', '#b8ae9c'];

const BOSS_PALETTES = {
  boss_r: { hat: '#595047', accent: '#d95b2b', coat: '#3f4957', visor: '#f0b429' },
  boss_i: { hat: '#2b323b', accent: '#2d7d9a', coat: '#e8e4da', visor: '#89d4e8' },
  boss_a: { hat: '#c84b6b', accent: '#f0b429', coat: '#2b2433', visor: '#f4ecd8' },
  boss_s: { hat: '#5e4332', accent: '#4d8b55', coat: '#d9ccb4', visor: '#4d8b55' },
  boss_e: { hat: '#191919', accent: '#c9851b', coat: '#2c2620', visor: '#f0b429' },
  boss_c: { hat: '#2b3545', accent: '#3b66b0', coat: '#e8edf5', visor: '#3b66b0' },
};

/**
 * Draw a crisp 16x16 customizable pixel avatar (John/Jane) at (x, y) with pixel size `px`.
 */
export function drawPlayerSprite(ctx, x, y, px, profile = {}, frame = 0) {
  const hairCol = HAIR_COLORS[profile.hair || 0] || HAIR_COLORS[0];
  const outfitCol = OUTFIT_COLORS[profile.outfit || 0] || OUTFIT_COLORS[0];
  const itemCol = ITEM_COLORS[profile.commuteItem || 0] || ITEM_COLORS[0];
  const isFemale = profile.gender === 'female';
  const skin = '#f2c79d';
  const outline = '#171412';
  const bob = frame % 2 === 0 ? 0 : -1;

  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x + gx * px), Math.round(y + (gy + bob) * px), Math.round(w * px), Math.round(h * px));
  };

  // Shadow on floor
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(Math.round(x + 3 * px), Math.round(y + 15 * px), Math.round(10 * px), Math.round(2 * px));

  // Hair top & sides
  r(4, 1, 8, 2, hairCol);
  r(3, 2, 10, 3, hairCol);
  if (isFemale) {
    r(3, 5, 2, 4, hairCol);
    r(11, 5, 2, 4, hairCol);
  }

  // Face
  r(5, 4, 6, 4, skin);
  r(6, 5, 1, 1, outline); // left eye
  r(9, 5, 1, 1, outline); // right eye
  r(7, 7, 2, 1, '#c9765b'); // smile

  // Outfit torso + apron strap
  r(4, 8, 8, 5, outfitCol);
  r(6, 9, 4, 4, '#f4ecd8'); // apron front
  r(5, 8, 1, 2, '#f4ecd8');
  r(10, 8, 1, 2, '#f4ecd8');

  // Arms
  r(3, 9, 1, 3, skin);
  r(12, 9, 1, 3, skin);

  // Commute item (right hand): 0=bag, 1=tumbler, 2=headphones, 3=skateboard/badge
  if ((profile.commuteItem || 0) === 0) {
    r(12, 11, 3, 3, itemCol);
    r(13, 10, 1, 1, outline);
  } else if (profile.commuteItem === 1) {
    r(12, 10, 2, 3, itemCol);
    r(12, 9, 2, 1, '#f4ecd8');
  } else if (profile.commuteItem === 2) {
    r(3, 4, 1, 3, itemCol);
    r(12, 4, 1, 3, itemCol);
    r(4, 1, 8, 1, itemCol);
  } else {
    r(1, 12, 2, 3, itemCol);
    r(1, 11, 2, 1, outline);
  }

  // Legs (2-frame step)
  r(5, 13, 2, 2 + (frame % 2), '#2c2724');
  r(9, 13, 2, 2 + ((frame + 1) % 2), '#2c2724');
}

/**
 * Draw a crisp 16x16 store boss sprite.
 */
export function drawBossSprite(ctx, x, y, px, spriteId = 'boss_r', frame = 0) {
  const pal = BOSS_PALETTES[spriteId] || BOSS_PALETTES.boss_r;
  const skin = '#ebb98f';
  const bob = frame % 2 === 0 ? 0 : -1;

  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x + gx * px), Math.round(y + (gy + bob) * px), Math.round(w * px), Math.round(h * px));
  };

  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(Math.round(x + 2 * px), Math.round(y + 15 * px), Math.round(12 * px), Math.round(2 * px));

  // Hat / hair signature
  r(3, 1, 10, 3, pal.hat);
  r(4, 2, 8, 1, pal.accent);
  // Face
  r(4, 4, 8, 4, skin);
  // Signature eyewear / goggles / glasses
  r(5, 5, 2, 1, pal.visor);
  r(9, 5, 2, 1, pal.visor);
  r(7, 5, 2, 1, '#1a1714');
  // Mustache / stern mouth
  r(6, 7, 4, 1, '#2a221d');
  // Coat / workwear
  r(3, 8, 10, 6, pal.coat);
  r(6, 8, 4, 5, pal.accent);
  // Feet
  r(4, 14, 3, 2, '#1a1714');
  r(9, 14, 3, 2, '#1a1714');
}

export function createPixelStageRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const MAX_PARTICLES = 40;
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.7, color: '#f0b429', text: '',
  }));

  let animTime = 0;
  let shakeTime = 0;
  let playerPos = { x: 0.25, y: 0.68 };
  let targetPos = { x: 0.25, y: 0.68 };
  let zoneRects = [];

  function spawnPopup(normX, normY, text, color = '#f0b429') {
    const p = particles.find((it) => !it.active) || particles[0];
    p.active = true;
    p.x = normX;
    p.y = normY;
    p.vx = (Math.random() - 0.5) * 0.04;
    p.vy = -0.14;
    p.life = 0.9;
    p.maxLife = 0.9;
    p.color = color;
    p.text = text;
  }

  function spawnBurst(normX, normY, color = '#f0b429') {
    let spawned = 0;
    for (const p of particles) {
      if (!p.active && spawned < 8) {
        p.active = true;
        p.x = normX;
        p.y = normY;
        const ang = (Math.PI * 2 * spawned) / 8;
        p.vx = Math.cos(ang) * 0.16;
        p.vy = Math.sin(ang) * 0.16;
        p.life = 0.45;
        p.maxLife = 0.45;
        p.color = color;
        p.text = '';
        spawned += 1;
      }
    }
  }

  function triggerShake(sec = 0.35) {
    shakeTime = Math.max(shakeTime, sec);
  }

  function setPlayerZone(zoneObj) {
    if (!zoneObj) return;
    targetPos = { x: zoneObj.x, y: zoneObj.y };
  }

  function hitTestZone(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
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
    animTime += dt;
    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    // Smooth player lerp between store zones
    playerPos.x += (targetPos.x - playerPos.x) * Math.min(1, dt * 8);
    playerPos.y += (targetPos.y - playerPos.y) * Math.min(1, dt * 8);

    const W = canvas.width;
    const H = canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.save();

    if (shakeTime > 0 || gameState.activeModifier === 'shake') {
      const mag = shakeTime > 0 ? 4 : 2;
      ctx.translate(Math.round((Math.random() - 0.5) * mag * 2), Math.round((Math.random() - 0.5) * mag * 2));
    }

    const store = gameState.store;
    const floorCol = (store && store.floorColor) || '#24201c';
    const wallCol = (store && store.wallColor) || '#352e27';
    const accent = (store && store.accent) || '#d95b2b';

    // Wall & checkered pixel floor
    ctx.fillStyle = wallCol;
    ctx.fillRect(0, 0, W, Math.round(H * 0.28));
    ctx.fillStyle = '#141210';
    ctx.fillRect(0, Math.round(H * 0.28), W, 4);

    ctx.fillStyle = floorCol;
    ctx.fillRect(0, Math.round(H * 0.28) + 4, W, H);

    // Subtle pixel tile grid on floor
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    const tile = 24;
    for (let gx = 0; gx < W; gx += tile) {
      for (let gy = Math.round(H * 0.28) + 4; gy < H; gy += tile) {
        if (((gx / tile + gy / tile) | 0) % 2 === 0) {
          ctx.fillRect(gx, gy, tile, tile);
        }
      }
    }

    // Store sign banner on wall
    ctx.fillStyle = '#141210';
    ctx.fillRect(Math.round(W * 0.24) + 3, 13, Math.round(W * 0.52), 34);
    ctx.fillStyle = '#231f1b';
    ctx.fillRect(Math.round(W * 0.24), 10, Math.round(W * 0.52), 34);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.round(W * 0.24) + 1, 11, Math.round(W * 0.52) - 2, 32);

    ctx.fillStyle = '#f4ecd8';
    ctx.font = 'bold 14px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(store ? store.shortName : 'ALBARUSH 번화가', Math.round(W * 0.5), 27);

    // Draw 4 interactive store zones
    zoneRects = [];
    const zones = (store && store.zones) || [];
    const activeQueue = gameState.activeQueue || [];
    const activeEventId = gameState.activeEntry ? gameState.activeEntry.id : null;
    const spatialNextZone =
      gameState.miniState && gameState.miniState.mechanic === 'spatial_move'
        ? gameState.miniState.route[gameState.miniState.step]
        : null;

    for (const z of zones) {
      const zw = 118;
      const zh = 62;
      const minY = Math.round(H * 0.28) + 18;
      const zx = Math.max(12, Math.min(W - zw - 12, Math.round(z.x * W - zw / 2)));
      const zy = Math.max(minY, Math.min(H - zh - 12, Math.round(z.y * H - zh / 2)));
      zoneRects.push({ id: z.id, x: zx, y: zy, w: zw, h: zh });

      const queuedHere = activeQueue.find((q) => q.event.zone === z.id);
      const isFocused = queuedHere && queuedHere.id === activeEventId;
      const isSpatialTarget = spatialNextZone === z.id;

      // Pixel block shadow
      ctx.fillStyle = '#110f0d';
      ctx.fillRect(zx + 3, zy + 3, zw, zh);

      // Zone floor pad
      ctx.fillStyle = isFocused || isSpatialTarget ? '#332b22' : '#25211d';
      ctx.fillRect(zx, zy, zw, zh);

      ctx.strokeStyle = isFocused || isSpatialTarget ? accent : queuedHere ? '#f0b429' : '#574e45';
      ctx.lineWidth = isFocused || isSpatialTarget ? 3 : 2;
      ctx.strokeRect(zx + 1, zy + 1, zw - 2, zh - 2);

      // Label
      ctx.fillStyle = '#f4ecd8';
      ctx.font = 'bold 12px Pretendard, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(z.label, zx + zw / 2, zy + zh - 20);

      // Shrinking deadline progress bar directly inside the zone block
      if (queuedHere) {
        const ratio = Math.max(0, Math.min(1, queuedHere.remainingSec / Math.max(1, queuedHere.maxSec || 22)));
        const barX = zx + 6;
        const barY = zy + zh - 11;
        const barW = zw - 12;
        ctx.fillStyle = '#141210';
        ctx.fillRect(barX, barY, barW, 6);
        ctx.fillStyle = ratio > 0.55 ? '#4d8b55' : ratio > 0.25 ? '#f0b429' : '#d64545';
        ctx.fillRect(barX, barY, Math.round(barW * ratio), 6);
      }

      // Alert indicator if crisis waiting here
      if (queuedHere || isSpatialTarget) {
        const pulse = Math.sin(animTime * 6) > 0;
        ctx.fillStyle = isSpatialTarget ? '#4d8b55' : pulse ? '#f0b429' : accent;
        ctx.fillRect(zx + zw - 24, zy - 10, 20, 20);
        ctx.fillStyle = '#141210';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(isSpatialTarget ? '★' : '!', zx + zw - 14, zy);
      }
    }

    // Draw Boss near top-right wall
    const frame = Math.floor(animTime * 4);
    if (store && store.boss) {
      drawBossSprite(ctx, Math.round(W * 0.82) - 24, Math.round(H * 0.16), 3, store.boss.spriteId, frame);
    }

    // Draw Player Avatar
    drawPlayerSprite(
      ctx,
      Math.round(playerPos.x * W) - 24,
      Math.round(playerPos.y * H) - 36,
      3,
      gameState.profile,
      frame
    );

    // Fever border pulse
    if (gameState.activeModifier === 'fever2x') {
      ctx.strokeStyle = Math.floor(animTime * 8) % 2 === 0 ? '#f0b429' : accent;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
    }

    // Blackout spotlight overlay
    if (gameState.activeModifier === 'blackout') {
      ctx.fillStyle = 'rgba(10, 9, 8, 0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.clearRect(Math.round(playerPos.x * W) - 62, Math.round(playerPos.y * H) - 62, 124, 124);
      ctx.fillStyle = 'rgba(240, 180, 41, 0.12)';
      ctx.fillRect(Math.round(playerPos.x * W) - 62, Math.round(playerPos.y * H) - 62, 124, 124);
    }

    // Update & render pooled particles / floating +₩ popups
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const px = Math.round(p.x * W);
      const py = Math.round(p.y * H);
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
      if (p.text) {
        ctx.font = 'bold 15px monospace';
        ctx.fillStyle = '#141210';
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
      ctx.fillStyle = 'rgba(20, 18, 16, 0.8)';
      ctx.fillRect(10, 10, 88, 24);
      ctx.strokeStyle = '#574e45';
      ctx.lineWidth = 1;
      ctx.strokeRect(10, 10, 88, 24);
      ctx.fillStyle = '#f0b429';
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
    setPlayerZone,
    hitTestZone,
  };
}

export function renderAvatarPreview(canvas, profile) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#25211d';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Subtle pixel grid
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < canvas.width; x += 12) {
    for (let y = 0; y < canvas.height; y += 12) {
      if (((x / 12 + y / 12) | 0) % 2 === 0) ctx.fillRect(x, y, 12, 12);
    }
  }
  const px = Math.floor(Math.min(canvas.width, canvas.height) / 20);
  const ox = Math.round((canvas.width - 16 * px) / 2);
  const oy = Math.round((canvas.height - 16 * px) / 2);
  drawPlayerSprite(ctx, ox, oy, px, profile, 0);
}
