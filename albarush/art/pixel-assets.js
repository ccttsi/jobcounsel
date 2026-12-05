/**
 * ALBARUSH (알바러시) — 100% Original Commercial-Safe Procedural Pixel-Art Asset Library
 * Zero third-party sprites, tiles, or copyrighted assets. Fully owned for commercial use.
 *
 * Includes:
 *  - drawBossPortrait: 24x24 detailed talking boss portraits for all 6 stores
 *  - drawLockerBackdrop: cozy staff dressing-room backdrop for Customize screen
 *  - drawStoreInterior: 6 genuinely distinct store architectures, floors & wall decor
 *  - drawZoneProp: 24 bespoke pixel furniture/props (6 stores x 4 zones)
 *  - drawDowntownStreet: interactive 2x3 twilight pixel-art Downtown Street Map (960x440)
 *  - drawTutorialScene: Visual-Novel dialogue stage with store backdrop + boss & player
 */

function pxRect(ctx, ox, oy, px, gx, gy, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(ox + gx * px), Math.round(oy + gy * px), Math.round(w * px), Math.round(h * px));
}

/**
 * Draw a crisp 24x24 detailed talking boss portrait for dialogue sim & street speech bubble.
 */
export function drawBossPortrait(ctx, x, y, px, spriteId = 'boss_r', frame = 0, talking = false) {
  const r = (gx, gy, w, h, col) => pxRect(ctx, x, y, px, gx, gy, w, h, col);
  const bob = talking && frame % 2 === 1 ? -0.5 : 0;
  const mouthOpen = talking && frame % 2 === 1;
  const blink = !talking && frame % 16 === 0;
  const skin = spriteId === 'boss_s' || spriteId === 'boss_a' ? '#f6d1ae' : '#ebb98f';
  const skinSh = '#d49d72';
  const ink = '#141210';

  // Portrait framing aura
  r(1, 1, 22, 22, '#1d1916');
  r(2, 2, 20, 20, '#2b251f');

  // Neck & shoulders base
  r(9, 15 + bob, 6, 3, skinSh);

  if (spriteId === 'boss_r') {
    // 강철수: Welding goggles on forehead, bandana, rugged work jacket, wrench badge
    r(4, 17 + bob, 16, 6, '#394654');
    r(7, 17 + bob, 10, 6, '#d95b2b');
    r(10, 18 + bob, 4, 5, '#25211d');
    r(15, 19 + bob, 3, 2, '#f0b429'); // wrench pin
    // Head
    r(6, 6 + bob, 12, 10, skin);
    r(6, 13 + bob, 12, 3, '#c89a74'); // stubble chin
    // Hair & bandana
    r(5, 4 + bob, 14, 3, '#2d2622');
    r(5, 5 + bob, 14, 2, '#d95b2b');
    // Welding goggles on forehead
    r(6, 4 + bob, 5, 3, '#595047');
    r(13, 4 + bob, 5, 3, '#595047');
    r(7, 5 + bob, 3, 1, '#f0b429');
    r(14, 5 + bob, 3, 1, '#f0b429');
    r(11, 5 + bob, 2, 1, ink);
    // Eyes & eyebrows
    r(7, 9 + bob, 3, 1, ink);
    r(14, 9 + bob, 3, 1, ink);
    r(8, 10 + bob, 2, blink ? 1 : 2, ink);
    r(14, 10 + bob, 2, blink ? 1 : 2, ink);
    // Mouth
    r(10, 14 + bob, 4, mouthOpen ? 2 : 1, ink);
    if (mouthOpen) r(11, 14 + bob, 2, 1, '#f4ecd8');
  } else if (spriteId === 'boss_i') {
    // 이박사: White lab coat, cyan tie, tousled dark hair, thick round reflective glasses
    r(4, 17 + bob, 16, 6, '#e8e4da');
    r(9, 17 + bob, 6, 6, '#2d7d9a');
    r(11, 17 + bob, 2, 5, '#1b3a4b');
    r(6, 19 + bob, 2, 3, '#d95b2b'); // pocket pen
    // Head
    r(6, 6 + bob, 12, 10, skin);
    // Tousled hair
    r(5, 3 + bob, 14, 4, '#242a34');
    r(4, 5 + bob, 2, 4, '#242a34');
    r(18, 5 + bob, 2, 4, '#242a34');
    r(8, 2 + bob, 3, 2, '#242a34');
    // Thick round pixel glasses with cyan glint
    r(6, 9 + bob, 5, 4, ink);
    r(13, 9 + bob, 5, 4, ink);
    r(11, 10 + bob, 2, 1, ink);
    r(7, 10 + bob, 3, 2, '#89d4e8');
    r(14, 10 + bob, 3, 2, '#89d4e8');
    r(7, 10 + bob, 1, 1, '#ffffff');
    r(14, 10 + bob, 1, 1, '#ffffff');
    // Mouth
    r(10, 14 + bob, 4, mouthOpen ? 2 : 1, '#5e3f32');
  } else if (spriteId === 'boss_a') {
    // 최아람: Tilted magenta artist beret, gold scarf, dark studio smock, bright expressive eyes
    r(4, 17 + bob, 16, 6, '#2b2433');
    r(6, 17 + bob, 12, 2, '#f0b429'); // gold scarf
    r(13, 19 + bob, 3, 4, '#f0b429');
    r(6, 20 + bob, 2, 2, '#c84b6b'); // paint dab
    // Head & bob hair
    r(5, 7 + bob, 14, 9, '#3a2a3d');
    r(6, 7 + bob, 12, 9, skin);
    r(5, 9 + bob, 2, 7, '#3a2a3d');
    r(17, 9 + bob, 2, 7, '#3a2a3d');
    // Tilted beret
    r(4, 3 + bob, 15, 4, '#c84b6b');
    r(6, 2 + bob, 10, 2, '#e86f8c');
    r(10, 1 + bob, 2, 1, '#f0b429');
    // Expressive eyes
    r(8, 10 + bob, 2, blink ? 1 : 2, ink);
    r(14, 10 + bob, 2, blink ? 1 : 2, ink);
    if (!blink) {
      r(8, 10 + bob, 1, 1, '#fffaf2');
      r(14, 10 + bob, 1, 1, '#fffaf2');
    }
    r(7, 12 + bob, 2, 1, '#f29cb0'); // blush
    r(15, 12 + bob, 2, 1, '#f29cb0');
    r(10, 14 + bob, 4, mouthOpen ? 2 : 1, '#b8425e');
  } else if (spriteId === 'boss_s') {
    // 한소라: Warm hair bun, cream cafe apron with green paw badge, gentle smiling eyes
    r(4, 17 + bob, 16, 6, '#4d8b55');
    r(7, 17 + bob, 10, 6, '#f4ecd8'); // apron
    r(10, 19 + bob, 4, 3, '#4d8b55'); // paw badge
    r(11, 20 + bob, 2, 1, '#f4ecd8');
    // Hair bun + warm brown hair
    r(9, 1 + bob, 6, 3, '#5e4332');
    r(5, 4 + bob, 14, 5, '#5e4332');
    r(5, 8 + bob, 2, 7, '#5e4332');
    r(17, 8 + bob, 2, 7, '#5e4332');
    // Head
    r(6, 6 + bob, 12, 10, skin);
    // Warm smiling eyes
    r(8, 10 + bob, 2, blink ? 1 : 2, '#3b291d');
    r(14, 10 + bob, 2, blink ? 1 : 2, '#3b291d');
    r(7, 12 + bob, 2, 1, '#e89d8b');
    r(15, 12 + bob, 2, 1, '#e89d8b');
    // Smile
    r(10, 13 + bob, 4, mouthOpen ? 2 : 1, '#b85c48');
  } else if (spriteId === 'boss_e') {
    // 박대표: Slicked hair, dark gold-rimmed sunglasses with gleam, sharp black blazer + gold lapel
    r(4, 17 + bob, 16, 6, '#1f1c18');
    r(9, 17 + bob, 6, 6, '#f4ecd8');
    r(11, 17 + bob, 2, 6, '#c9851b'); // gold tie
    r(6, 19 + bob, 2, 2, '#f0b429'); // lapel mic
    // Head & slicked hair
    r(6, 6 + bob, 12, 10, skin);
    r(5, 3 + bob, 14, 4, '#181818');
    r(6, 3 + bob, 8, 1, '#4a4540'); // hair sheen
    // Gold-rimmed dark sunglasses
    r(5, 9 + bob, 6, 3, '#f0b429');
    r(13, 9 + bob, 6, 3, '#f0b429');
    r(11, 10 + bob, 2, 1, '#f0b429');
    r(6, 9 + bob, 4, 2, '#141210');
    r(14, 9 + bob, 4, 2, '#141210');
    if (frame % 4 === 0) {
      r(7, 9 + bob, 1, 1, '#fff6d6');
      r(15, 9 + bob, 1, 1, '#fff6d6');
    }
    // Confident grin
    r(9, 14 + bob, 6, mouthOpen ? 2 : 1, ink);
    r(10, 14 + bob, 4, 1, '#fffaf2');
  } else {
    // boss_c 정기준: Neat side-part hair, rectangular glasses, crisp shirt + blue tie + badge
    r(4, 17 + bob, 16, 6, '#e8edf5');
    r(11, 17 + bob, 2, 6, '#3b66b0'); // blue tie
    r(15, 19 + bob, 3, 2, '#3b66b0'); // name badge
    // Head
    r(6, 6 + bob, 12, 10, skin);
    // Neat side-part hair
    r(5, 3 + bob, 14, 4, '#242c38');
    r(9, 4 + bob, 1, 2, '#64748b'); // crisp part
    // Rectangular frames
    r(6, 9 + bob, 5, 3, '#242c38');
    r(13, 9 + bob, 5, 3, '#242c38');
    r(11, 10 + bob, 2, 1, '#242c38');
    r(7, 10 + bob, 3, 1, '#dbeafe');
    r(14, 10 + bob, 3, 1, '#dbeafe');
    r(8, 10 + bob, 1, 1, ink);
    r(15, 10 + bob, 1, 1, ink);
    // Straight composed mouth
    r(10, 14 + bob, 4, mouthOpen ? 2 : 1, '#47362b');
  }

  // Crisp inner pixel border
  ctx.strokeStyle = '#574e45';
  ctx.lineWidth = Math.max(1, Math.round(px * 0.7));
  ctx.strokeRect(Math.round(x + px), Math.round(y + px), Math.round(22 * px), Math.round(22 * px));
}

/**
 * Cozy staff locker room dressing stage for Customize screen (240x240).
 */
export function drawLockerBackdrop(ctx, W, H, animTime = 0) {
  ctx.imageSmoothingEnabled = false;
  // Upper warm wall
  ctx.fillStyle = '#2d2620';
  ctx.fillRect(0, 0, W, Math.round(H * 0.62));
  // Wall dado rail
  ctx.fillStyle = '#473c32';
  ctx.fillRect(0, Math.round(H * 0.58), W, 6);
  ctx.fillStyle = '#141210';
  ctx.fillRect(0, Math.round(H * 0.62), W, 4);

  // Left steel staff locker
  ctx.fillStyle = '#3a4552';
  ctx.fillRect(14, 28, 52, Math.round(H * 0.62) - 28);
  ctx.strokeStyle = '#141210';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 28, 52, Math.round(H * 0.62) - 28);
  // Locker louvers & handle
  ctx.fillStyle = '#232a33';
  for (let i = 0; i < 4; i++) ctx.fillRect(22, 38 + i * 6, 36, 3);
  ctx.fillStyle = '#f0b429';
  ctx.fillRect(54, 78, 5, 14);

  // Right pixel wall clock + notice board
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(W - 56, 22, 34, 34);
  ctx.strokeStyle = '#141210';
  ctx.lineWidth = 2;
  ctx.strokeRect(W - 56, 22, 34, 34);
  const cx = W - 39, cy = 39;
  ctx.fillStyle = '#141210';
  ctx.fillRect(cx - 1, cy - 10, 2, 10);
  const secX = Math.round(Math.cos(animTime * 2.5) * 8);
  const secY = Math.round(Math.sin(animTime * 2.5) * 8);
  ctx.strokeStyle = '#d95b2b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + secX, cy + secY);
  ctx.stroke();

  // Bulletin memo board
  ctx.fillStyle = '#6c4d32';
  ctx.fillRect(W - 64, 68, 48, 36);
  ctx.strokeStyle = '#141210';
  ctx.strokeRect(W - 64, 68, 48, 36);
  ctx.fillStyle = '#f4ecd8';
  ctx.fillRect(W - 58, 74, 14, 14);
  ctx.fillStyle = '#f0b429';
  ctx.fillRect(W - 38, 78, 16, 16);

  // Warm hardwood checkered floor
  const floorY = Math.round(H * 0.62) + 4;
  ctx.fillStyle = '#3c3127';
  ctx.fillRect(0, floorY, W, H - floorY);
  ctx.fillStyle = '#322820';
  const tile = 20;
  for (let gx = 0; gx < W; gx += tile) {
    for (let gy = floorY; gy < H; gy += tile) {
      if (((gx / tile + gy / tile) | 0) % 2 === 0) ctx.fillRect(gx, gy, tile, tile);
    }
  }

  // Warm overhead spotlight cone
  ctx.fillStyle = 'rgba(240, 180, 41, 0.08)';
  ctx.beginPath();
  ctx.moveTo(W * 0.36, 0);
  ctx.lineTo(W * 0.64, 0);
  ctx.lineTo(W * 0.84, H);
  ctx.lineTo(W * 0.16, H);
  ctx.closePath();
  ctx.fill();

  // Floor mat under character
  ctx.fillStyle = '#524334';
  ctx.fillRect(Math.round(W * 0.24), Math.round(H * 0.76), Math.round(W * 0.52), 24);
  ctx.strokeStyle = '#f0b429';
  ctx.lineWidth = 2;
  ctx.strokeRect(Math.round(W * 0.24), Math.round(H * 0.76), Math.round(W * 0.52), 24);
}

/**
 * 6 genuinely distinct store interior architectures (Resurrect 64 palette, 4px integer pixel grid).
 * Zero blurry rgba spotlights, zero anti-aliased arcs. Each store has its own spatial identity.
 */
export function drawStoreInterior(ctx, W, H, store, animTime = 0) {
  ctx.imageSmoothingEnabled = false;
  const sid = (store && store.id) || 'store-1';
  const accent = (store && store.accent) || '#ea4f36';
  const wallH = Math.round(H * 0.27);
  const frame = Math.floor(animTime * 4);
  const fr = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // Base wall & floor
  fr(0, 0, W, wallH, (store && store.wallColor) || '#2e222f');
  fr(0, wallH + 4, W, H - wallH - 4, (store && store.floorColor) || '#3e3546');

  if (sid === 'store-1') {
    // 1. 번개 바이크 & 캠핑 기어샵 — Garage Workshop Bay
    // Concrete slab grid + subtle tire track pixels
    for (let gx = 0; gx < W; gx += 48) fr(gx, wallH + 4, 2, H - wallH, '#2e222f');
    for (let gy = wallH + 4; gy < H; gy += 48) fr(0, gy, W, 2, '#2e222f');
    for (let tx = 40; tx < W - 40; tx += 16) {
      fr(tx, Math.round(H * 0.68), 8, 4, '#2e222f');
      fr(tx + 4, Math.round(H * 0.72), 8, 4, '#2e222f');
    }
    // Left corrugated steel rolling shutter door
    fr(16, 12, 88, wallH - 16, '#625565');
    for (let sy = 16; sy < wallH - 8; sy += 8) fr(18, sy, 84, 3, '#3e3546');
    fr(52, wallH - 14, 16, 4, '#f9c22b'); // shutter handle
    // Center-left red tool pegboard with pixel wrenches & helmet
    fr(116, 14, 68, wallH - 22, '#4d2b32');
    fr(118, 16, 64, wallH - 26, '#2e222f');
    fr(124, 22, 6, 26, '#9babbf'); fr(122, 20, 10, 6, '#c7dcd0'); // wrench 1
    fr(140, 20, 6, 30, '#9babbf'); fr(138, 18, 10, 6, '#c7dcd0'); // wrench 2
    fr(156, 24, 18, 16, '#ea4f36'); fr(160, 28, 10, 6, '#fbff86'); // helmet
    // Right checkered racing banner + hanging workshop cage lamp
    for (let cx = 0; cx < 8; cx++) {
      for (let cy = 0; cy < 3; cy++) {
        fr(W - 144 + cx * 8, 16 + cy * 8, 8, 8, (cx + cy) % 2 === 0 ? '#e7d5b3' : '#2e222f');
      }
    }
    // Yellow-black hazard curb along wall base
    for (let x = 0; x < W; x += 24) {
      fr(x, wallH - 6, 12, 8, '#f9c22b');
      fr(x + 12, wallH - 6, 12, 8, '#2e222f');
    }
    // Green turf mat under right camping bay
    fr(Math.round(W * 0.67), Math.round(H * 0.36), Math.round(W * 0.28), Math.round(H * 0.42), '#165a4c');
    fr(Math.round(W * 0.68), Math.round(H * 0.38), Math.round(W * 0.26), Math.round(H * 0.38), '#239063');
  } else if (sid === 'store-2') {
    // 2. 심야 보드게임 & 고전 오락 연구실 — Midnight Retro Arcade & Board-Game Lab
    // Deep indigo circuit-grid carpet + pixel arcade motifs
    for (let gx = 0; gx < W; gx += 32) fr(gx, wallH + 4, 2, H - wallH, '#484a77');
    for (let gy = wallH + 4; gy < H; gy += 32) fr(0, gy, W, 2, '#484a77');
    const starCols = ['#8fd3ff', '#f9c22b', '#f04f78', '#0eaf9b'];
    for (let i = 0; i < 16; i++) {
      const sx = ((i * 89 + 24) % (W - 40)) + 20;
      const sy = wallH + 20 + ((i * 53) % Math.max(40, H - wallH - 40));
      fr(sx, sy, 4, 4, starCols[i % starCols.length]);
    }
    // 3 Full-size animated CRT Arcade Cabinets along back wall
    const cabXs = [22, 68, W - 118];
    cabXs.forEach((cx, idx) => {
      fr(cx, 12, 38, wallH - 12, '#2e222f');
      fr(cx + 2, 14, 34, 8, idx === 1 ? '#f04f78' : '#0eaf9b'); // neon marquee
      const flick = (frame + idx) % 2 === 0;
      fr(cx + 5, 25, 28, 22, '#323353'); // CRT bezel
      fr(cx + 7, 27, 24, 18, flick ? '#8fd3ff' : '#4d65b4'); // glowing screen
      fr(cx + 11, 31 + (flick ? 0 : 4), 6, 4, '#fbff86'); // tiny pixel sprite
      fr(cx + 19, 35, 6, 4, '#ea4f36');
      fr(cx + 8, 52, 6, 6, '#f9c22b'); // joystick
      fr(cx + 20, 54, 4, 4, '#ea4f36');
      fr(cx + 26, 54, 4, 4, '#91db69');
    });
    // Midnight skyline window right-far
    fr(W - 68, 16, 50, wallH - 26, '#2e222f');
    fr(W - 64, 20, 42, wallH - 34, '#323353');
    fr(W - 58, 24, 4, 4, frame % 4 === 0 ? '#fbff86' : '#f9c22b');
    fr(W - 34, 28, 4, 4, '#8fd3ff');
    fr(W - 60, wallH - 28, 12, 14, '#484a77');
    fr(W - 44, wallH - 34, 16, 20, '#3e3546');
  } else if (sid === 'store-3') {
    // 3. 네온 굿즈 & 커스텀 스튜디오 — Vibrant Neon Pop Atelier
    // Studio floorboards
    for (let y = wallH + 4; y < H; y += 20) fr(0, y, W, 2, '#2e222f');
    // Checkered pastel-pop center atelier rug
    const rx = Math.round(W * 0.24), ry = Math.round(H * 0.36), rw = Math.round(W * 0.52), rh = Math.round(H * 0.52);
    fr(rx - 4, ry - 4, rw + 8, rh + 8, '#f04f78');
    const rt = 16;
    for (let x = rx; x < rx + rw; x += rt) {
      for (let y = ry; y < ry + rh; y += rt) {
        const even = (((x - rx) / rt + (y - ry) / rt) | 0) % 2 === 0;
        fr(x, y, Math.min(rt, rx + rw - x), Math.min(rt, ry + rh - y), even ? '#3e3546' : '#484a77');
      }
    }
    // Wall framed print gallery (left)
    const pCols = ['#f04f78', '#f9c22b', '#8fd3ff', '#91db69'];
    pCols.forEach((col, i) => {
      const px = 22 + i * 32;
      fr(px, 16, 24, 32, '#e7d5b3');
      fr(px + 4, 20, 16, 24, col);
      fr(px + 8, 26, 8, 8, '#ffffff');
    });
    // Pulsing neon pixel star & heart on right wall
    const starCol = frame % 2 === 0 ? '#fbff86' : '#f9c22b';
    const heartCol = frame % 2 === 0 ? '#f04f78' : '#ea4f36';
    const sx = W - 120;
    fr(sx + 8, 16, 4, 24, starCol); fr(sx, 24, 20, 4, starCol); fr(sx + 4, 20, 12, 12, starCol);
    const hx = W - 76;
    fr(hx, 20, 8, 8, heartCol); fr(hx + 12, 20, 8, 8, heartCol);
    fr(hx, 24, 20, 8, heartCol); fr(hx + 4, 32, 12, 4, heartCol); fr(hx + 8, 36, 4, 4, heartCol);
  } else if (sid === 'store-4') {
    // 4. 포근한 동네 북&펫 라운지 — Warm Sunlit Book & Pet Café
    // Warm cedar wood-plank floor
    for (let y = wallH + 4; y < H; y += 16) {
      fr(0, y, W, 16, ((y - wallH) / 16) % 2 === 0 ? '#7a4841' : '#4d2b32');
      fr(0, y, W, 2, '#2e222f');
    }
    // Woven sage-green cozy center reading rug
    const rx = Math.round(W * 0.28), ry = Math.round(H * 0.36), rw = Math.round(W * 0.44), rh = Math.round(H * 0.48);
    fr(rx - 4, ry - 4, rw + 8, rh + 8, '#e7d5b3');
    fr(rx, ry, rw, rh, '#165a4c');
    fr(rx + 8, ry + 8, rw - 16, rh - 16, '#239063');
    // Left large sunlit bay window + 2x2 Bayer pixel dither sunlight patch (NO blurry rgba!)
    fr(20, 12, 84, wallH - 20, '#7a4841');
    fr(24, 16, 76, wallH - 28, '#fbff86');
    fr(60, 16, 4, wallH - 28, '#7a4841');
    fr(24, 16 + Math.round((wallH - 28) / 2), 76, 4, '#7a4841');
    // Crisp 4px dithered sunlight dots on floor
    for (let dx = 24; dx < 120; dx += 12) {
      for (let dy = wallH + 12; dy < wallH + 72; dy += 12) {
        if (((dx + dy) / 12) % 2 === 0) fr(dx, dy, 4, 4, '#f9c22b');
      }
    }
    // Right floor-to-ceiling colorful wooden bookcase
    fr(W - 140, 12, 120, wallH - 14, '#7a4841');
    fr(W - 136, 16, 112, wallH - 22, '#2e222f');
    const bCols = ['#ea4f36', '#f9c22b', '#239063', '#8fd3ff', '#f04f78', '#e7d5b3'];
    for (let row = 0; row < 2; row++) {
      fr(W - 136, 42 + row * 32, 112, 4, '#ad7757');
      for (let b = 0; b < 11; b++) {
        fr(W - 132 + b * 10, 22 + row * 32, 7, 20, bCols[(b + row * 3) % bCols.length]);
      }
    }
    // Potted trailing plant beside window
    fr(114, wallH - 22, 18, 18, '#ad7757');
    fr(110, wallH - 38, 26, 18, '#239063');
    fr(116, wallH - 44, 14, 10, '#91db69');
  } else if (sid === 'store-5') {
    // 5. 한정판 팝업 & 빈티지 경매샵 — VIP Red-Carpet Auction Hall
    // Obsidian checkerboard marble tiles
    const t = 24;
    for (let gx = 0; gx < W; gx += t) {
      for (let gy = wallH + 4; gy < H; gy += t) {
        fr(gx, gy, t, t, (((gx / t + gy / t) | 0) % 2 === 0) ? '#3e3546' : '#2e222f');
      }
    }
    // Grand crimson red carpet runner down the center + gold stanchion posts
    const rpx = Math.round(W * 0.38), rpw = Math.round(W * 0.24);
    fr(rpx - 4, wallH + 4, rpw + 8, H - wallH - 4, '#f9c22b');
    fr(rpx, wallH + 4, rpw, H - wallH - 4, '#b33831');
    fr(rpx + 8, wallH + 4, rpw - 16, H - wallH - 4, '#6e2727');
    // Gold stanchion posts along runway
    for (let py = wallH + 34; py < H - 30; py += 68) {
      fr(rpx - 14, py, 8, 16, '#f9c22b');
      fr(rpx + rpw + 6, py, 8, 16, '#f9c22b');
    }
    // Left & right crimson velvet drapes on wall
    fr(0, 0, 56, wallH, '#6e2727');
    fr(12, 0, 10, wallH, '#b33831');
    fr(34, 0, 10, wallH, '#b33831');
    fr(W - 56, 0, 56, wallH, '#6e2727');
    fr(W - 44, 0, 10, wallH, '#b33831');
    fr(W - 22, 0, 10, wallH, '#b33831');
    // Live blinking golden LED bid-ticker strip on upper wall
    fr(66, wallH - 22, W - 132, 14, '#2e222f');
    const offset = (frame * 8) % 24;
    for (let lx = 74 + offset; lx < W - 78; lx += 24) {
      fr(lx, wallH - 18, 12, 6, '#f9c22b');
    }
  } else {
    // 6. 24시 만능 편의·문서/복사 창구 — Crisp 24H Convenience & Print Hub
    // Clean blue-slate checkerboard convenience tiles
    const t = 24;
    for (let gx = 0; gx < W; gx += t) {
      for (let gy = wallH + 4; gy < H; gy += t) {
        fr(gx, gy, t, t, (((gx / t + gy / t) | 0) % 2 === 0) ? '#484a77' : '#323353');
      }
    }
    // Iconic 24H tri-color fascia band across top wall
    fr(0, 4, W, 8, '#4d65b4');
    fr(0, 12, W, 6, '#239063');
    fr(0, 18, W, 4, '#f9c22b');
    // Left & right glowing glass beverage wall chillers
    const chXs = [18, W - 136];
    chXs.forEach((cx) => {
      fr(cx, 28, 116, wallH - 30, '#2e222f');
      fr(cx + 4, 32, 108, wallH - 38, '#8fd3ff');
      const dCols = ['#ea4f36', '#f9c22b', '#239063', '#4d65b4', '#f04f78', '#e7d5b3'];
      for (let r = 0; r < 2; r++) {
        fr(cx + 4, 52 + r * 24, 108, 4, '#3e3546');
        for (let c = 0; c < 8; c++) {
          fr(cx + 8 + c * 13, 38 + r * 24, 9, 14, dCols[(c + r * 2) % dCols.length]);
        }
      }
    });
    // Crisp 24H wall clock left-center
    fr(146, 32, 28, 28, '#2e222f');
    fr(150, 36, 20, 20, '#e7d5b3');
    fr(159, 40, 2, 8, '#2e222f');
    fr(159, 46, 7, 2, '#ea4f36');
  }

  // Wall-to-floor crisp divider
  fr(0, wallH, W, 4, '#2e222f');

  // Top-center store sign banner (crisp double pixel border, zero overlap)
  const sw = Math.round(W * 0.38);
  const sx = Math.round((W - sw) / 2);
  fr(sx + 4, 16, sw, 30, '#2e222f');
  fr(sx, 12, sw, 30, '#3e3546');
  fr(sx, 12, sw, 3, accent);
  fr(sx, 39, sw, 3, accent);
  fr(sx, 12, 3, 30, accent);
  fr(sx + sw - 3, 12, 3, 30, accent);
  ctx.fillStyle = '#e7d5b3';
  ctx.font = 'bold 13.5px Pretendard, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(store ? store.shortName : 'ALBARUSH', Math.round(W * 0.5), 27, sw - 16);
}

/**
 * Draw bespoke, room-integrated pixel workstations for all 6 stores x 4 zones (24 unique setups).
 * Replaces identical dark boxes with real architectural furniture & animated pixel props!
 */
export function drawZoneStation(ctx, storeId, zoneId, zx, zy, zw, zh, animTime = 0, isFocused = false, isQueued = false) {
  ctx.imageSmoothingEnabled = false;
  const cx = Math.round(zx + zw / 2);
  const topY = zy + 4;
  const frame = Math.floor(animTime * 4);
  const fr = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // Subtle integrated floor mat / base shadow (distinct per store mood, NOT uniform dark box)
  const padBg =
    storeId === 'store-1' ? '#2e222f'
    : storeId === 'store-2' ? '#2e222f'
    : storeId === 'store-3' ? '#3e3546'
    : storeId === 'store-4' ? '#4d2b32'
    : storeId === 'store-5' ? '#3e3546'
    : '#323353';
  fr(zx + 4, zy + 4, zw, zh, '#2e222f'); // crisp drop shadow
  fr(zx, zy, zw, zh, isFocused ? '#484a77' : padBg);
  fr(zx + 2, zy + 2, zw - 4, zh - 28, '#2e222f'); // upper prop stage bay

  if (storeId === 'store-1') {
    if (zoneId === 'work') {
      // Hydraulic yellow lift + detailed pixel mountain bike (pixel wheels, NO arc!)
      fr(cx - 42, topY + 26, 84, 8, '#f9c22b');
      fr(cx - 10, topY + 30, 20, 6, '#625565');
      // Left & right pixel wheels
      [-24, 24].forEach((dx) => {
        fr(cx + dx - 10, topY + 12, 20, 16, '#2e222f');
        fr(cx + dx - 8, topY + 10, 16, 20, '#9babbf');
        fr(cx + dx - 4, topY + 14, 8, 12, '#3e3546');
        fr(cx + dx - 2, topY + 18, 4, 4, '#f9c22b');
      });
      // Orange bike frame & handlebars
      fr(cx - 24, topY + 16, 48, 4, '#ea4f36');
      fr(cx - 8, topY + 6, 4, 14, '#ea4f36');
      fr(cx + 12, topY + 4, 4, 16, '#c7dcd0');
      fr(cx + 8, topY + 4, 12, 4, '#2e222f');
    } else if (zoneId === 'hall') {
      // Pixel A-frame camping tent + blinking lantern
      for (let row = 0; row < 7; row++) {
        const half = 4 + row * 4;
        fr(cx - half, topY + 4 + row * 4, half * 2, 4, row % 2 === 0 ? '#ea4f36' : '#fb6b1d');
      }
      fr(cx - 8, topY + 18, 16, 14, '#2e222f'); // tent door
      fr(cx + 32, topY + 18, 10, 14, '#625565'); // lantern
      fr(cx + 34, topY + 20, 6, 8, frame % 2 === 0 ? '#fbff86' : '#f9c22b');
    } else if (zoneId === 'phone') {
      // Metal bolt & tire parts rack
      fr(cx - 42, topY + 4, 84, 28, '#625565');
      fr(cx - 38, topY + 8, 22, 9, '#ea4f36');
      fr(cx - 12, topY + 8, 24, 9, '#f9c22b');
      fr(cx + 16, topY + 8, 22, 9, '#4d65b4');
      fr(cx - 38, topY + 20, 34, 9, '#9babbf');
      fr(cx + 2, topY + 20, 36, 9, '#ad7757');
    } else {
      // Diamond-plate steel checkout counter + golden rush bell
      fr(cx - 44, topY + 14, 88, 20, '#625565');
      fr(cx - 44, topY + 14, 88, 4, '#9babbf');
      fr(cx - 28, topY + 4, 24, 12, '#323353'); // POS
      fr(cx - 24, topY + 6, 16, 6, '#8fd3ff');
      fr(cx + 16, topY + 10, 12, 4, '#f9c22b'); // bell
    }
  } else if (storeId === 'store-2') {
    if (zoneId === 'work') {
      // Green PCB + live animated cyan oscilloscope workbench
      fr(cx - 44, topY + 6, 88, 28, '#165a4c');
      fr(cx - 38, topY + 10, 34, 20, '#2e222f');
      for (let i = 0; i < 6; i++) {
        const wy = topY + 18 + (((i + frame) % 3) - 1) * 4;
        fr(cx - 34 + i * 5, wy, 4, 4, '#8fd3ff');
      }
      fr(cx + 4, topY + 10, 32, 8, '#239063');
      fr(cx + 8, topY + 12, 6, 4, '#f9c22b');
      fr(cx + 20, topY + 12, 6, 4, '#f9c22b');
      fr(cx + 4, topY + 22, 32, 6, '#0eaf9b');
    } else if (zoneId === 'hall') {
      // Warm wooden board-game table with giant pixel die & colored meeples
      fr(cx - 44, topY + 6, 88, 28, '#7a4841');
      fr(cx - 38, topY + 10, 76, 20, '#239063'); // felt board
      fr(cx - 28, topY + 14, 12, 12, '#e7d5b3'); // die
      fr(cx - 24, topY + 18, 4, 4, '#2e222f');
      fr(cx - 6, topY + 14, 10, 12, '#ea4f36'); // red meeple
      fr(cx + 10, topY + 12, 10, 14, '#f9c22b'); // gold meeple
      fr(cx + 24, topY + 16, 10, 10, '#8fd3ff'); // blue meeple
    } else if (zoneId === 'phone') {
      // Retro cartridge & rulebook shelf
      fr(cx - 42, topY + 4, 84, 30, '#484a77');
      const cols = ['#8fd3ff', '#f9c22b', '#f04f78', '#91db69', '#ea4f36', '#e7d5b3', '#0eaf9b'];
      cols.forEach((c, i) => fr(cx - 38 + i * 11, topY + 8, 8, 22, c));
    } else {
      // Cyan neon rental desk + stacked game boxes
      fr(cx - 44, topY + 12, 88, 22, '#323353');
      fr(cx - 44, topY + 12, 88, 4, '#0eaf9b');
      fr(cx - 30, topY + 4, 22, 8, '#f04f78');
      fr(cx - 2, topY + 4, 22, 8, '#f9c22b');
      fr(cx + 24, topY + 6, 14, 6, '#8fd3ff');
    }
  } else if (storeId === 'store-3') {
    if (zoneId === 'work') {
      // Heat-press badge studio machine with blinking status LED
      fr(cx - 36, topY + 12, 72, 22, '#625565');
      fr(cx - 28, topY + 4, 56, 10, '#f04f78');
      fr(cx - 20, topY + 18, 28, 10, '#e7d5b3'); // tote bag
      fr(cx + 16, topY + 18, 10, 8, frame % 2 === 0 ? '#91db69' : '#f9c22b');
    } else if (zoneId === 'hall') {
      // Illuminated glass merch showcase with plushies & keyrings
      fr(cx - 44, topY + 4, 88, 30, '#8fd3ff');
      fr(cx - 40, topY + 8, 80, 22, '#3e3546');
      fr(cx - 32, topY + 12, 16, 14, '#f04f78');
      fr(cx - 8, topY + 12, 16, 14, '#f9c22b');
      fr(cx + 16, topY + 12, 16, 14, '#91db69');
    } else if (zoneId === 'phone') {
      // Drafting easel + Pantone swatches
      fr(cx - 26, topY + 4, 52, 28, '#e7d5b3');
      fr(cx - 20, topY + 8, 12, 20, '#f04f78');
      fr(cx - 6, topY + 8, 12, 20, '#f9c22b');
      fr(cx + 8, topY + 8, 12, 20, '#8fd3ff');
    } else {
      // Pink & gold ribbon gift-wrap counter
      fr(cx - 44, topY + 10, 88, 24, '#c32454');
      fr(cx - 44, topY + 18, 88, 6, '#f9c22b');
      fr(cx - 4, topY + 10, 8, 24, '#f9c22b');
      fr(cx - 10, topY + 4, 20, 6, '#fbff86');
    }
  } else if (storeId === 'store-4') {
    if (zoneId === 'work') {
      // Multi-tier cat tower with animated tail-wagging ginger cat + puppy cushion
      fr(cx - 36, topY + 20, 32, 14, '#ad7757');
      fr(cx - 26, topY + 8, 12, 14, '#7a4841');
      fr(cx - 30, topY + 4, 18, 10, '#f79617'); // ginger cat
      fr(cx - 28, topY + 2, 4, 4, '#f79617'); fr(cx - 18, topY + 2, 4, 4, '#f79617'); // ears
      fr(cx - 12, topY + (frame % 2 === 0 ? 6 : 8), 8, 4, '#f9c22b'); // wagging tail
      // Puppy cushion right
      fr(cx + 6, topY + 18, 34, 14, '#239063');
      fr(cx + 12, topY + 12, 16, 12, '#e7d5b3'); // puppy
      fr(cx + 15, topY + 16, 3, 3, '#2e222f'); fr(cx + 22, topY + 16, 3, 3, '#2e222f');
      fr(cx + 28, topY + 24, 10, 6, '#8fd3ff'); // water bowl
    } else if (zoneId === 'hall') {
      // Deep forest-green plush sofa + warm standing floor lamp
      fr(cx - 40, topY + 10, 56, 22, '#239063');
      fr(cx - 40, topY + 6, 56, 8, '#165a4c');
      fr(cx - 32, topY + 14, 18, 12, '#91db69'); // cushion
      fr(cx + 24, topY + 4, 16, 10, '#f9c22b'); // lamp shade
      fr(cx + 30, topY + 14, 4, 20, '#ad7757'); // lamp pole
    } else if (zoneId === 'phone') {
      // Picture-book display alcove
      fr(cx - 42, topY + 6, 84, 26, '#7a4841');
      const cols = ['#e7d5b3', '#ea4f36', '#239063', '#f9c22b', '#8fd3ff'];
      cols.forEach((c, i) => fr(cx - 36 + i * 15, topY + 10, 11, 18, c));
    } else {
      // Warm timber espresso bar + animated steaming latte cup
      fr(cx - 42, topY + 12, 84, 22, '#ad7757');
      fr(cx - 34, topY + 6, 28, 18, '#9babbf'); // espresso machine
      fr(cx - 30, topY + 12, 20, 8, '#2e222f');
      fr(cx + 6, topY + 14, 16, 12, '#e7d5b3'); // mug
      fr(cx + 12 + (frame % 2) * 2, topY + 6, 4, 6, '#c7dcd0'); // rising steam
    }
  } else if (storeId === 'store-5') {
    if (zoneId === 'work') {
      // Broadcast booth with pixel ring-light (square pixel ring, NO arc!) + ON AIR LED
      fr(cx - 32, topY + 4, 22, 22, '#fbff86');
      fr(cx - 28, topY + 8, 14, 14, '#2e222f');
      fr(cx - 23, topY + 26, 4, 8, '#9babbf');
      fr(cx + 4, topY + 6, 34, 12, frame % 2 === 0 ? '#ea4f36' : '#6e2727'); // ON AIR
      fr(cx + 8, topY + 22, 26, 10, '#f9c22b'); // mic console
    } else if (zoneId === 'hall') {
      // Velvet-draped glass pedestal with sparkling golden limited sneaker/trophy
      fr(cx - 32, topY + 22, 64, 12, '#6e2727');
      fr(cx - 28, topY + 22, 56, 4, '#f9c22b');
      fr(cx - 14, topY + 6, 28, 16, frame % 2 === 0 ? '#f9c22b' : '#fbff86');
      fr(cx - 20, topY + 10, 40, 6, '#f79617');
      fr(cx - 26, topY + 4, 4, 4, '#ffffff');
      fr(cx + 22, topY + 6, 4, 4, '#ffffff');
    } else if (zoneId === 'phone') {
      // VIP red hotline desk + numbered auction paddles
      fr(cx - 34, topY + 14, 34, 18, '#b33831');
      fr(cx - 38, topY + 8, 42, 6, '#ea4f36');
      fr(cx - 22, topY + 18, 10, 8, '#f9c22b');
      fr(cx + 12, topY + 6, 18, 16, '#e7d5b3'); // paddle
      fr(cx + 19, topY + 22, 4, 10, '#ad7757');
    } else {
      // Mahogany & gold auctioneer gavel podium
      fr(cx - 40, topY + 12, 80, 22, '#4d2b32');
      fr(cx - 40, topY + 12, 80, 4, '#f9c22b');
      fr(cx - 16, topY + 4, 24, 8, '#ad7757'); // gavel head
      fr(cx + 8, topY + 6, 18, 4, '#f9c22b'); // handle
    }
  } else {
    // store-6: 24시 만능 편의·문서/복사 창구
    if (zoneId === 'work') {
      // Multifunction copier + blinking green LED + paper tray
      fr(cx - 38, topY + 10, 76, 24, '#c7dcd0');
      fr(cx - 34, topY + 4, 68, 6, '#484a77');
      fr(cx + 20, topY + 14, 8, 6, frame % 2 === 0 ? '#1ebc73' : '#165a4c');
      fr(cx - 24, topY + 22, 34, 8, '#ffffff');
    } else if (zoneId === 'hall') {
      // Chilled beverage & triangular kimbap showcase
      fr(cx - 44, topY + 4, 88, 30, '#8fd3ff');
      const items = ['#ea4f36', '#239063', '#f9c22b', '#4d65b4', '#e7d5b3'];
      items.forEach((c, i) => fr(cx - 38 + i * 16, topY + 8, 12, 10, c));
      fr(cx - 38, topY + 22, 24, 8, '#2e222f'); // kimbap 1
      fr(cx - 8, topY + 22, 24, 8, '#2e222f'); // kimbap 2
      fr(cx + 22, topY + 22, 18, 8, '#ea4f36'); // bento
    } else if (zoneId === 'phone') {
      // Parcel locker rack + stacked cardboard boxes
      fr(cx - 40, topY + 14, 34, 20, '#ad7757');
      fr(cx - 2, topY + 16, 36, 18, '#c09473');
      fr(cx - 22, topY + 4, 38, 12, '#d7b594');
      fr(cx - 12, topY + 7, 16, 5, '#e7d5b3'); // shipping label
    } else {
      // 24H POS barcode checkout + warm bun steamer
      fr(cx - 44, topY + 14, 88, 20, '#4d65b4');
      fr(cx - 32, topY + 4, 24, 12, '#2e222f');
      fr(cx - 28, topY + 6, 16, 6, '#8fd3ff');
      fr(cx + 12, topY + 4, 24, 14, '#e7d5b3'); // bun steamer
      fr(cx + 16, topY + 8, 16, 8, '#f9c22b');
    }
  }
}

export const drawZoneProp = drawZoneStation;

/**
 * Live animated store interior preview for #secOpening (416x260).
 */
export function drawOpeningPreview(ctx, W, H, store, profile, animTime = 0, drawBossFn = null) {
  ctx.imageSmoothingEnabled = false;
  const frame = Math.floor(animTime * 4);
  drawStoreInterior(ctx, W, H, store, animTime);

  // Draw mini versions of the store's 4 stations in their bespoke floorplan positions
  const zones = (store && store.zones) || [];
  const wallH = Math.round(H * 0.27);
  for (const z of zones) {
    const zw = 92;
    const zh = 50;
    const zx = Math.max(8, Math.min(W - zw - 8, Math.round(z.x * W - zw / 2)));
    const zy = Math.max(wallH + 10, Math.min(H - zh - 10, Math.round(z.y * H - zh / 2)));
    drawZoneStation(ctx, store.id, z.id, zx, zy, zw, zh, animTime, false, false);
    ctx.fillStyle = '#2e222f';
    ctx.fillRect(zx + 4, zy + zh - 16, zw - 8, 13);
    ctx.fillStyle = '#e7d5b3';
    ctx.font = 'bold 10px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(z.label, zx + zw / 2, zy + zh - 9, zw - 12);
  }

  // Boss waving near upper-right wall
  if (drawBossFn && store && store.boss) {
    drawBossFn(ctx, W - 70, wallH - 36, 3, store.boss.spriteId, frame % 2);
  }

  // Blinking OPEN pixel neon badge (top-left)
  ctx.fillStyle = '#2e222f';
  ctx.fillRect(10, 10, 56, 22);
  ctx.strokeStyle = frame % 2 === 0 ? '#91db69' : '#239063';
  ctx.lineWidth = 2;
  ctx.strokeRect(11, 11, 54, 20);
  ctx.fillStyle = frame % 2 === 0 ? '#fbff86' : '#91db69';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OPEN', 38, 21);
}

/**
 * Draw a store-themed 16x16 pixel item icon at (cx, cy) with integer pixel scale `s`.
 * Used inside store-bespoke mini-game arenas so every store feels uniquely alive!
 */
function drawStorePixelItem(ctx, storeId, cx, cy, s = 2, variant = 0, isAnomaly = false) {
  const ox = Math.round(cx - 8 * s);
  const oy = Math.round(cy - 8 * s);
  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(ox + gx * s, oy + gy * s, w * s, h * s);
  };

  if (isAnomaly) {
    // Cracked/defective crimson warning pixel item (clearly distinct from normal items!)
    r(2, 2, 12, 12, '#2e222f');
    r(3, 3, 10, 10, '#b33831');
    r(4, 4, 8, 8, '#ea4f36');
    r(5, 5, 2, 2, '#fbff86');
    r(9, 5, 2, 2, '#fbff86');
    r(7, 7, 2, 2, '#2e222f');
    r(5, 9, 2, 2, '#fbff86');
    r(9, 9, 2, 2, '#fbff86');
    return;
  }

  if (storeId === 'store-1') {
    // Bike wrench / golden gear
    if (variant % 2 === 0) {
      r(3, 3, 10, 10, '#2e222f');
      r(4, 4, 8, 8, '#f9c22b');
      r(6, 1, 4, 14, '#f9c22b');
      r(1, 6, 14, 4, '#f9c22b');
      r(6, 6, 4, 4, '#2e222f');
    } else {
      r(6, 2, 4, 12, '#9babbf');
      r(4, 2, 8, 4, '#c7dcd0');
      r(6, 2, 4, 2, '#2e222f');
      r(5, 11, 6, 3, '#ea4f36');
    }
  } else if (storeId === 'store-2') {
    // Retro game cartridge / arcade coin
    r(2, 2, 12, 12, '#2e222f');
    r(3, 3, 10, 10, '#0eaf9b');
    r(5, 5, 6, 5, '#8fd3ff');
    r(5, 11, 2, 2, '#f9c22b');
    r(9, 11, 2, 2, '#f9c22b');
  } else if (storeId === 'store-3') {
    // Neon heart pin badge
    r(2, 4, 5, 5, '#f04f78');
    r(9, 4, 5, 5, '#f04f78');
    r(2, 6, 12, 4, '#f04f78');
    r(4, 10, 8, 2, '#c32454');
    r(6, 12, 4, 2, '#c32454');
    r(4, 5, 2, 2, '#fbff86');
  } else if (storeId === 'store-4') {
    // Cozy steaming latte mug / book
    r(3, 4, 9, 9, '#2e222f');
    r(4, 5, 7, 7, '#e7d5b3');
    r(11, 6, 2, 5, '#e7d5b3');
    r(5, 6, 5, 2, '#7a4841');
    r(6, 2, 2, 2, '#c7dcd0');
    r(9, 1, 2, 2, '#c7dcd0');
  } else if (storeId === 'store-5') {
    // Golden limited trophy / sneaker badge
    r(3, 2, 10, 7, '#f9c22b');
    r(1, 3, 2, 4, '#f79617');
    r(13, 3, 2, 4, '#f79617');
    r(6, 9, 4, 3, '#f79617');
    r(4, 12, 8, 2, '#e7d5b3');
    r(5, 4, 2, 2, '#fbff86');
  } else {
    // 24H triangular kimbap / parcel box
    r(6, 2, 4, 2, '#2e222f');
    r(4, 4, 8, 3, '#2e222f');
    r(2, 7, 12, 6, '#2e222f');
    r(6, 5, 4, 5, '#e7d5b3');
    r(4, 10, 8, 2, '#ea4f36');
  }
}

/**
 * Store-Bespoke Thematic Pixel Mini-Game Arena Renderer (Resurrect 64, 100% integer pixel blocks, NO ctx.arc!).
 */
export function drawStoreMiniGameArena(ctx, W, H, storeId, ms, tSec = 0) {
  ctx.imageSmoothingEnabled = false;
  const sid = storeId || 'store-1';
  const accentMap = {
    'store-1': '#ea4f36',
    'store-2': '#0eaf9b',
    'store-3': '#f04f78',
    'store-4': '#239063',
    'store-5': '#f79617',
    'store-6': '#4d65b4',
  };
  const acc = accentMap[sid] || '#ea4f36';
  const fr = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // Resurrect 64 backdrop + crisp 16px pixel grid
  fr(0, 0, W, H, '#2e222f');
  for (let gx = 0; gx < W; gx += 16) fr(gx, 0, 2, H, '#3e3546');
  for (let gy = 0; gy < H; gy += 16) fr(0, gy, W, 2, '#3e3546');
  // Top store-colored trim bar
  fr(0, 0, W, 4, acc);

  if (ms.mechanic === 'reaction_catch') {
    const tx = Math.round(ms.targetX * W);
    const ty = Math.round(ms.targetY * H);
    // Vertical pixel drop guide
    for (let dy = 8; dy < ty - 16; dy += 8) fr(tx - 2, dy, 4, 4, '#625565');
    // Catch tray at bottom
    fr(12, H - 18, W - 24, 10, '#3e3546');
    fr(12, H - 18, W - 24, 3, acc);
    // Store-themed falling pixel item (32x32 @ s=2)
    fr(tx - 22, ty - 22, 44, 44, '#3e3546');
    ctx.strokeStyle = '#f9c22b';
    ctx.lineWidth = 2;
    ctx.strokeRect(tx - 22, ty - 22, 44, 44);
    drawStorePixelItem(ctx, sid, tx, ty, 2, ms.hits || 0, false);
    if (ms.burst > 0) {
      const spread = Math.round((1 - ms.burst) * 28);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => {
        fr(tx + dx * (16 + spread) - 3, ty + dy * (16 + spread) - 3, 6, 6, '#fbff86');
      });
    }
  } else if (ms.mechanic === 'rhythm_combo') {
    const cx = Math.round(W / 2);
    const cy = Math.round(H / 2);
    const rad = 64;
    // 24 discrete pixel blocks forming crisp pixel timing ring (NO arc!)
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const frac = i / steps;
      const ang = frac * Math.PI * 2 - Math.PI / 2;
      const bx = Math.round(cx + Math.cos(ang) * rad);
      const by = Math.round(cy + Math.sin(ang) * rad);
      const inHit = frac >= ms.hitMin && frac <= ms.hitMax;
      fr(bx - 5, by - 5, 10, 10, inHit ? '#239063' : '#484a77');
      if (inHit) fr(bx - 3, by - 3, 6, 6, '#91db69');
    }
    // Center store emblem (hits counter rendered crisply in HTML status line below)
    drawStorePixelItem(ctx, sid, cx, cy, 2, 0, false);
    // Orbiting bright gold pixel marker
    const ang = ms.cursor * Math.PI * 2 - Math.PI / 2;
    const ox = Math.round(cx + Math.cos(ang) * rad);
    const oy = Math.round(cy + Math.sin(ang) * rad);
    fr(ox - 8, oy - 8, 16, 16, '#2e222f');
    fr(ox - 6, oy - 6, 12, 12, '#f9c22b');
    fr(ox - 2, oy - 2, 4, 4, '#fbff86');
    if (ms.ripple > 0) {
      const rr = rad + Math.round((1 - ms.ripple) * 24);
      ctx.strokeStyle = '#fbff86';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
  } else if (ms.mechanic === 'physics_balance') {
    const cx = Math.round(W / 2);
    const cy = Math.round(H / 2);
    const safeHalf = Math.round((ms.safeRadius || 0.26) * Math.min(W, H));
    // Pixel tray frame + green safe square zone
    fr(cx - safeHalf - 16, cy - safeHalf - 10, (safeHalf + 16) * 2, (safeHalf + 10) * 2, '#3e3546');
    fr(cx - safeHalf, cy - safeHalf, safeHalf * 2, safeHalf * 2, '#165a4c');
    ctx.strokeStyle = '#91db69';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - safeHalf, cy - safeHalf, safeHalf * 2, safeHalf * 2);
    fr(cx - safeHalf, cy - 1, safeHalf * 2, 2, '#239063');
    fr(cx - 1, cy - safeHalf, 2, safeHalf * 2, '#239063');
    // Hovering store item
    const px = Math.round(ms.pos * W);
    const py = Math.round((ms.posY != null ? ms.posY : 0.5) * H);
    const inside = Math.hypot(ms.pos - 0.5, (ms.posY != null ? ms.posY : 0.5) - 0.5) <= (ms.safeRadius || 0.26);
    fr(px - 18, py - 18, 36, 36, inside ? '#f9c22b' : '#b33831');
    fr(px - 15, py - 15, 30, 30, '#2e222f');
    drawStorePixelItem(ctx, sid, px, py, 2, 0, !inside);
  } else if (ms.mechanic === 'multi_gauge') {
    const colW = 84;
    const colH = H - 28;
    const topY = 14;
    [0, 1].forEach((idx) => {
      const cx = idx === 0 ? Math.round(W * 0.28) : Math.round(W * 0.72);
      const x = cx - Math.round(colW / 2);
      fr(x - 2, topY - 2, colW + 4, colH + 4, '#625565');
      fr(x, topY, colW, colH, '#2e222f');
      // Target safe band
      const bandTop = topY + Math.round((1 - ms.max) * colH);
      const bandH = Math.round((ms.max - ms.min) * colH);
      fr(x + 2, bandTop, colW - 4, bandH, '#165a4c');
      fr(x, bandTop, colW, 2, '#91db69');
      fr(x, bandTop + bandH - 2, colW, 2, '#91db69');
      // Fluid fill
      const v = ms.vals[idx] || 0;
      const fh = Math.round(v * colH);
      const inBand = v >= ms.min && v <= ms.max;
      fr(x + 6, topY + colH - fh, colW - 12, fh, inBand ? '#1ebc73' : '#f9c22b');
      // Pixel scale ticks
      for (let ty = topY + 14; ty < topY + colH; ty += 16) fr(x + 2, ty, 6, 2, '#e7d5b3');
    });
  } else if (ms.mechanic === 'anomaly_spot') {
    const cellW = Math.floor(W / 3);
    const cellH = Math.floor(H / 3);
    for (let i = 0; i < ms.gridSize; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = Math.round(col * cellW + cellW / 2);
      const bob = Math.round(Math.sin(tSec * 4 + i * 0.9) * 4);
      const cy = Math.round(row * cellH + cellH / 2 + bob);
      const isOdd = i === ms.anomalyIndex;
      fr(col * cellW + 8, row * cellH + 6, cellW - 16, cellH - 12, '#3e3546');
      ctx.strokeStyle = '#625565';
      ctx.lineWidth = 2;
      ctx.strokeRect(col * cellW + 8, row * cellH + 6, cellW - 16, cellH - 12);
      drawStorePixelItem(ctx, sid, cx, cy, 2, 0, isOdd);
    }
  } else if (ms.mechanic === 'swipe_sort') {
    // Pure crisp pixel art conveyor belt + centered item showcase + bold pixel directional chevrons
    // (Korean chute & item labels are rendered crisply in HTML above the canvas — zero blur/overflow!)
    const beltY = Math.round(H * 0.70);
    fr(12, beltY, W - 24, 22, '#3e3546');
    fr(12, beltY, W - 24, 3, '#625565');
    const shift = Math.floor(tSec * 40) % 24;
    for (let bx = 16 + shift; bx < W - 24; bx += 24) {
      fr(bx, beltY + 6, 8, 10, '#625565');
    }
    // Left pixel chevron arrow (store accent)
    const ay = Math.round(H * 0.36);
    fr(34, ay - 4, 16, 8, acc);
    fr(28, ay - 8, 6, 16, acc);
    fr(22, ay - 4, 6, 8, acc);
    // Right pixel chevron arrow (gold)
    fr(W - 50, ay - 4, 16, 8, '#f9c22b');
    fr(W - 34, ay - 8, 6, 16, '#f9c22b');
    fr(W - 28, ay - 4, 6, 8, '#f9c22b');
    // Center bobbing pixel item box (48x48 crisp pixel showcase)
    const cx = Math.round(W / 2);
    const bob = Math.round(Math.sin(tSec * 4.5) * 4);
    const cy = Math.round(H * 0.36) + bob;
    fr(cx - 32, cy - 28, 64, 56, '#2e222f');
    fr(cx - 28, cy - 24, 56, 48, '#3e3546');
    ctx.strokeStyle = '#f9c22b';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 31, cy - 27, 62, 54);
    drawStorePixelItem(ctx, sid, cx, cy, 3, ms.index || 0, false);
  }
}

/**
 * Interactive Pixel-Art Downtown Street Map (960x440) with 6 unique storefronts arranged
 * symmetrically in 2 balanced rows x 3 shops. Returns clickable bounding boxes.
 */
export function drawDowntownStreet(ctx, W, H, stores, selectedStoreId, hoveredStoreId, animTime = 0, drawBossFn = null) {
  ctx.imageSmoothingEnabled = false;

  // 1) Twilight pixel sky gradient bands
  const skyBands = ['#141626', '#1c2038', '#262b47', '#323552'];
  skyBands.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(0, i * 16, W, 16);
  });

  // Twinkling pixel stars
  for (let i = 0; i < 28; i++) {
    const sx = (i * 73 + 19) % (W - 16) + 8;
    const sy = 5 + ((i * 17) % 44);
    const bright = Math.sin(animTime * 3 + i * 1.4) > 0.2;
    ctx.fillStyle = bright ? '#fff6d6' : 'rgba(244,236,216,0.35)';
    ctx.fillRect(sx, sy, bright ? 3 : 2, bright ? 3 : 2);
  }

  // Pixel pavement & main boulevard
  ctx.fillStyle = '#252220';
  ctx.fillRect(0, 64, W, H - 64);

  // Upper promenade sidewalk
  ctx.fillStyle = '#342f2a';
  ctx.fillRect(0, 198, W, 24);
  ctx.fillStyle = '#181513';
  ctx.fillRect(0, 222, W, 3);

  // Boulevard road with dashed center lane & crosswalk
  ctx.fillStyle = '#1d1c20';
  ctx.fillRect(0, 225, W, 34);
  ctx.fillStyle = '#f0b429';
  for (let rx = 20; rx < W; rx += 64) {
    ctx.fillRect(rx, 240, 32, 4);
  }
  // Crosswalk stripes in center
  ctx.fillStyle = '#d6cfc2';
  for (let cy = 228; cy < 256; cy += 7) {
    ctx.fillRect(Math.round(W / 2) - 24, cy, 48, 4);
  }

  // Lower main sidewalk
  ctx.fillStyle = '#342f2a';
  ctx.fillRect(0, 259, W, H - 259);
  ctx.fillStyle = '#181513';
  ctx.fillRect(0, 259, W, 3);

  // Glowing pixel streetlamps between buildings
  const lampXs = [322, 638];
  lampXs.forEach((lx) => {
    [194, 412].forEach((ly) => {
      ctx.fillStyle = '#475569';
      ctx.fillRect(lx - 2, ly - 32, 4, 32);
      ctx.fillStyle = '#f0b429';
      ctx.fillRect(lx - 6, ly - 38, 12, 8);
      ctx.fillStyle = 'rgba(240, 180, 41, 0.14)';
      ctx.fillRect(lx - 18, ly - 44, 36, 24);
    });
  });

  // 2) Draw 6 distinct pixel storefronts in 2 balanced rows x 3 columns
  const shopRects = [];
  const colW = 276;
  const shopH = 148;
  const gapX = 28;
  const startX = Math.round((W - (colW * 3 + gapX * 2)) / 2);
  const rowYs = [52, 274];

  const list = (stores || []).slice(0, 6);
  const frame = Math.floor(animTime * 3);

  list.forEach((st, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const sx = startX + col * (colW + gapX);
    const sy = rowYs[row];
    const isSelected = st.id === selectedStoreId;
    const isHovered = st.id === hoveredStoreId;

    shopRects.push({
      storeId: st.id,
      x: sx,
      y: sy,
      w: colW,
      h: shopH,
      anchorX: (sx + colW / 2) / W,
      anchorY: sy / H,
    });

    // Drop shadow
    ctx.fillStyle = '#0e0c0b';
    ctx.fillRect(sx + 6, sy + 6, colW, shopH);

    // Building facade base
    ctx.fillStyle = st.wallColor || '#332d27';
    ctx.fillRect(sx, sy + 18, colW, shopH - 18);

    // Unique storefront roof, awning & window styling per store!
    if (st.id === 'store-1') {
      // Garage corrugated roof + orange/white striped awning + pixel bike icon
      ctx.fillStyle = '#25211d';
      ctx.fillRect(sx - 4, sy + 4, colW + 8, 22);
      for (let ax = 0; ax < colW; ax += 23) {
        ctx.fillStyle = (ax / 23) % 2 === 0 ? '#d95b2b' : '#f4ecd8';
        ctx.fillRect(sx + ax, sy + 50, 23, 14);
      }
      // Garage shutter door left
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx + 16, sy + 72, 110, 68);
      ctx.fillStyle = '#334155';
      for (let gy = 78; gy < 136; gy += 10) ctx.fillRect(sx + 20, sy + gy, 102, 4);
      // Display window right
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx + 142, sy + 74, 116, 48);
      ctx.fillStyle = '#f0b429';
      ctx.fillRect(sx + 166, sy + 88, 28, 20); // tent icon
    } else if (st.id === 'store-2') {
      // Retro arcade marquee + neon cyan tube + glowing CRT window
      ctx.fillStyle = '#111827';
      ctx.fillRect(sx - 4, sy + 4, colW + 8, 24);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.strokeRect(sx + 6, sy + 26, colW - 12, 24);
      // Glowing arcade window
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sx + 16, sy + 66, 130, 56);
      const crtCol = Math.floor(animTime * 4) % 2 === 0 ? '#38bdf8' : '#7dd3fc';
      ctx.fillStyle = crtCol;
      ctx.fillRect(sx + 28, sy + 78, 32, 28);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(sx + 74, sy + 78, 32, 28);
      // Door right
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx + 166, sy + 68, 90, 74);
    } else if (st.id === 'store-3') {
      // Boutique scalloped awning + glowing neon pink/gold studio showcase
      ctx.fillStyle = '#2b2030';
      ctx.fillRect(sx - 4, sy + 6, colW + 8, 20);
      for (let ax = 0; ax < colW; ax += 23) {
        ctx.fillStyle = (ax / 23) % 2 === 0 ? '#c84b6b' : '#f0b429';
        ctx.fillRect(sx + ax, sy + 50, 23, 14);
      }
      // Colorful showcase window
      ctx.fillStyle = '#1f1724';
      ctx.fillRect(sx + 16, sy + 72, 134, 52);
      ctx.fillStyle = '#ff8fb1'; ctx.fillRect(sx + 28, sy + 84, 24, 28);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(sx + 62, sy + 84, 24, 28);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(sx + 96, sy + 84, 24, 28);
      ctx.fillStyle = '#3d2c44';
      ctx.fillRect(sx + 166, sy + 72, 90, 70);
    } else if (st.id === 'store-4') {
      // Warm timber gable roof + green cafe canopy + glowing cozy window
      ctx.fillStyle = '#5c432d';
      ctx.fillRect(sx - 6, sy + 4, colW + 12, 22);
      for (let ax = 0; ax < colW; ax += 23) {
        ctx.fillStyle = (ax / 23) % 2 === 0 ? '#4d8b55' : '#f4ecd8';
        ctx.fillRect(sx + ax, sy + 50, 23, 14);
      }
      // Warm lit window with books & paw sign
      ctx.fillStyle = '#f8dfa0';
      ctx.fillRect(sx + 16, sy + 72, 130, 50);
      ctx.fillStyle = '#5c432d';
      ctx.fillRect(sx + 78, sy + 72, 4, 50);
      ctx.fillStyle = '#4d8b55';
      ctx.fillRect(sx + 30, sy + 96, 18, 20); // potted plant inside
      ctx.fillStyle = '#6c4d32';
      ctx.fillRect(sx + 166, sy + 72, 90, 70);
    } else if (st.id === 'store-5') {
      // Black & gold VIP auction marquee + spotlight beams + red carpet door
      ctx.fillStyle = '#141210';
      ctx.fillRect(sx - 4, sy + 4, colW + 8, 24);
      ctx.fillStyle = '#f0b429';
      ctx.fillRect(sx, sy + 24, colW, 4);
      // Show window with golden trophy
      ctx.fillStyle = '#1b1610';
      ctx.fillRect(sx + 16, sy + 68, 126, 54);
      ctx.fillStyle = '#f0b429';
      ctx.fillRect(sx + 64, sy + 82, 26, 26);
      // Red carpet doorway
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(sx + 164, sy + 68, 92, 76);
      ctx.fillStyle = '#f0b429';
      ctx.fillRect(sx + 164, sy + 68, 4, 76);
      ctx.fillRect(sx + 252, sy + 68, 4, 76);
    } else {
      // 24H bright convenience store tri-color band + glass sliding doors
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx - 4, sy + 4, colW + 8, 22);
      ctx.fillStyle = '#3b66b0'; ctx.fillRect(sx, sy + 48, colW, 7);
      ctx.fillStyle = '#4d8b55'; ctx.fillRect(sx, sy + 55, colW, 5);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(sx, sy + 60, colW, 4);
      // Bright glass display + sliding door
      ctx.fillStyle = '#dbeafe';
      ctx.fillRect(sx + 16, sy + 72, 134, 54);
      ctx.fillStyle = '#3b66b0'; ctx.fillRect(sx + 26, sy + 94, 30, 22);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(sx + 64, sy + 94, 30, 22);
      ctx.fillStyle = '#4d8b55'; ctx.fillRect(sx + 102, sy + 94, 30, 22);
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(sx + 168, sy + 72, 88, 70);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx + 210, sy + 72, 3, 70);
    }

    // Store signboard plate (crisp & legible!)
    ctx.fillStyle = '#141210';
    ctx.fillRect(sx + 12, sy + 20, colW - 24, 26);
    ctx.strokeStyle = st.accent || '#f0b429';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 12, sy + 20, colW - 24, 26);
    ctx.fillStyle = '#fffaf2';
    ctx.font = 'bold 14px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.shortName || st.name, sx + colW / 2, sy + 33);

    // Boss sprite peeking/waving at doorway
    if (drawBossFn && st.boss) {
      drawBossFn(ctx, sx + 188, sy + 88, 3, st.boss.spriteId, (frame + idx) % 2);
    }

    // Crisp building outline + active/hover gold highlight
    ctx.strokeStyle = isSelected ? '#f0b429' : isHovered ? '#fff6d6' : '#141210';
    ctx.lineWidth = isSelected ? 4 : isHovered ? 3 : 2;
    ctx.strokeRect(sx, sy + 18, colW, shopH - 18);

    // Bouncing golden pixel pointer arrow above selected/hovered shop
    if (isSelected || isHovered) {
      const bounce = Math.round(Math.sin(animTime * 7) * 4);
      const ax = Math.round(sx + colW / 2);
      const ay = sy - 6 + bounce;
      ctx.fillStyle = '#f0b429';
      ctx.beginPath();
      ctx.moveTo(ax, ay + 12);
      ctx.lineTo(ax - 10, ay);
      ctx.lineTo(ax + 10, ay);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#141210';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  });

  return shopRects;
}

/**
 * Visual-Novel dialogue simulation stage (400x240, 4px integer pixel grid):
 * Cozy store backdrop + bunting pennants + framed 24x24 talking Boss portrait
 * + Player sprite + foreground pixel wooden counter with 4 cozy props.
 */
export function drawTutorialScene(ctx, W, H, store, profile, animTime = 0, isTalking = true, drawPlayerFn = null) {
  ctx.imageSmoothingEnabled = false;
  const px = 4;
  const frame = Math.floor(animTime * 4);
  const accent = (store && store.accent) || '#ea4f36';
  const fillP = (gx, gy, gw, gh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(gx * px, gy * px, gw * px, gh * px);
  };

  // 1) Cozy Resurrect 64 room backdrop (upper wall + lower wainscot + integer pixel trim)
  fillP(0, 0, 100, 34, '#3e3546');
  // Subtle vertical wallpaper stripes on 4px grid
  for (let gx = 0; gx < 100; gx += 8) {
    fillP(gx, 0, 2, 34, '#323353');
  }
  // Upper wooden molding & lower wainscot
  fillP(0, 34, 100, 2, '#625565');
  fillP(0, 36, 100, 12, '#45293f');
  fillP(0, 46, 100, 2, '#2e222f');

  // 2) Top cozy pennant garland (5 pixel flags)
  fillP(4, 3, 92, 1, '#625565');
  const flagCols = [accent, '#f9c22b', '#e7d5b3', accent, '#f9c22b'];
  for (let i = 0; i < 5; i++) {
    const fx = 10 + i * 19;
    fillP(fx, 4, 6, 2, flagCols[i]);
    fillP(fx + 1, 6, 4, 2, flagCols[i]);
    fillP(fx + 2, 8, 2, 1, flagCols[i]);
  }

  // 3) Top-center mini store signboard (cleanly above portraits, zero overlap)
  fillP(31, 4, 38, 9, '#2e222f');
  fillP(32, 5, 36, 7, '#323353');
  fillP(32, 5, 36, 1, accent);
  fillP(32, 11, 36, 1, accent);
  ctx.fillStyle = '#e7d5b3';
  ctx.font = 'bold 12px Pretendard, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((store && (store.shortName || store.name)) || '알바러시', 50 * px, 8.5 * px);

  // 4) Cozy pixel wall window (right-upper) & tiny wall clock (left-upper)
  // Tiny wall clock
  fillP(6, 11, 8, 8, '#2e222f');
  fillP(7, 12, 6, 6, '#e7d5b3');
  fillP(10, 13, 1, 3, '#2e222f');
  fillP(10, 15, 2, 1, '#b33831');

  // Night window with warm sash & twinkling star pixel
  fillP(78, 11, 16, 14, '#2e222f');
  fillP(79, 12, 14, 12, '#323353');
  fillP(81, 14, 1, 1, frame % 4 === 0 ? '#fbff86' : '#f9c22b');
  fillP(89, 16, 1, 1, frame % 4 === 2 ? '#fbff86' : '#8fd3ff');
  fillP(85, 12, 2, 12, '#7a4841');
  fillP(79, 17, 14, 2, '#7a4841');
  fillP(77, 25, 18, 2, '#ad7757');

  // 5) Left: Framed 24x24 Boss Portrait (96x96px) with pixel frame & corner rivets
  const bossSprite = (store && store.boss && store.boss.spriteId) || 'boss_r';
  fillP(7, 19, 28, 28, '#2e222f');
  fillP(8, 20, 26, 26, '#e7d5b3');
  drawBossPortrait(ctx, 9 * px, 21 * px, px, bossSprite, frame, isTalking);
  // 4 corner pixel rivets
  fillP(8, 20, 1, 1, '#f9c22b');
  fillP(33, 20, 1, 1, '#f9c22b');
  fillP(8, 45, 1, 1, '#f9c22b');
  fillP(33, 45, 1, 1, '#f9c22b');

  // Emote bubble next to boss (snapped to 4px grid)
  if (isTalking) {
    const bounce = frame % 2 === 0 ? 0 : -1;
    fillP(37, 18 + bounce, 8, 7, '#2e222f');
    fillP(38, 19 + bounce, 6, 5, '#e7d5b3');
    fillP(36, 23 + bounce, 2, 2, '#e7d5b3');
    ctx.fillStyle = accent;
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame % 2 === 0 ? '!' : '♪', 41 * px, (21.5 + bounce) * px);
  }

  // 6) Right: Player Sprite (16x16 @ px=4 => 64x64) standing across the counter
  if (drawPlayerFn) {
    drawPlayerFn(ctx, 68 * px, 28 * px, px, profile || {}, Math.floor(animTime * 2) % 2);
  }

  // 7) Foreground Cozy Wooden Counter Desk (fills lower strip warmly)
  fillP(0, 44, 100, 2, '#2e222f');
  fillP(0, 46, 100, 3, '#ad7757'); // counter top highlight
  fillP(0, 49, 100, 2, '#7a4841'); // counter lip
  fillP(0, 51, 100, 9, '#4d2b32'); // counter front panel
  // Decorative pixel wood slats on counter front
  for (let gx = 4; gx < 96; gx += 12) {
    fillP(gx, 52, 8, 6, '#3e3546');
    fillP(gx + 1, 53, 6, 4, '#4d2b32');
  }

  // 8) 4 Cozy Counter Props on 4px grid
  // Prop A: Steaming mug (left-center)
  const steamShift = frame % 2;
  fillP(41, 41, 4, 4, '#e7d5b3');
  fillP(45, 42, 1, 2, '#e7d5b3');
  fillP(42, 42, 2, 2, '#7a4841');
  fillP(42 + steamShift, 38, 1, 2, '#c7dcd0');
  fillP(43 - steamShift, 36, 1, 2, '#9babbf');

  // Prop B: Rush Bell (center)
  fillP(50, 44, 6, 1, '#2e222f');
  fillP(51, 42, 4, 2, '#f9c22b');
  fillP(52, 41, 2, 1, '#fbff86');

  // Prop C: Timecard & red pen (center-right)
  fillP(59, 43, 5, 2, '#e7d5b3');
  fillP(60, 43, 3, 1, '#4d65b4');
  fillP(63, 42, 3, 1, '#ea4f36');

  // Prop D: Tiny potted plant (far-right)
  fillP(88, 41, 5, 4, '#ad7757');
  fillP(87, 40, 7, 1, '#7a4841');
  fillP(89, 37, 3, 3, '#239063');
  fillP(88, 38, 2, 2, '#91db69');
  fillP(91, 36, 2, 2, '#91db69');
}
