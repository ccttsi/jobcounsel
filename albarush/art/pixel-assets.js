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
 * 6 genuinely distinct store interior architectures, flooring patterns & wall decor.
 */
export function drawStoreInterior(ctx, W, H, store, animTime = 0) {
  const sid = (store && store.id) || 'store-1';
  const wallH = Math.round(H * 0.28);
  const accent = (store && store.accent) || '#d95b2b';

  // Base wall & floor
  ctx.fillStyle = (store && store.wallColor) || '#352e27';
  ctx.fillRect(0, 0, W, wallH);
  ctx.fillStyle = (store && store.floorColor) || '#24201c';
  ctx.fillRect(0, wallH + 4, W, H - wallH - 4);

  if (sid === 'store-1') {
    // 1. 번개 바이크 & 캠핑 기어샵: Garage concrete + yellow/black hazard curb + pegboard tool wall
    // Concrete grid joints
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    for (let x = 0; x < W; x += 48) ctx.fillRect(x, wallH + 4, 2, H);
    for (let y = wallH + 4; y < H; y += 48) ctx.fillRect(0, y, W, 2);
    // Hazard yellow/black curb stripe along wall base
    for (let x = 0; x < W; x += 24) {
      ctx.fillStyle = (x / 24) % 2 === 0 ? '#f0b429' : '#1a1714';
      ctx.fillRect(x, wallH - 6, 24, 10);
    }
    // Left pegboard with hanging wrenches & gear
    ctx.fillStyle = '#25211d';
    ctx.fillRect(114, 14, 62, wallH - 26);
    ctx.fillStyle = '#9aa4b2';
    ctx.fillRect(122, 22, 6, 28); // wrench 1
    ctx.fillRect(136, 20, 6, 32); // wrench 2
    ctx.fillStyle = '#d95b2b';
    ctx.fillRect(152, 24, 16, 16); // helmet
    // Checkered racing flags on right wall
    for (let cx = 0; cx < 6; cx++) {
      for (let cy = 0; cy < 3; cy++) {
        ctx.fillStyle = (cx + cy) % 2 === 0 ? '#f4ecd8' : '#141210';
        ctx.fillRect(W - 140 + cx * 8, 16 + cy * 8, 8, 8);
      }
    }
  } else if (sid === 'store-2') {
    // 2. 심야 보드게임 & 고전 오락 연구실: Arcade star carpet + glowing CRT cabinets on wall
    ctx.fillStyle = 'rgba(45, 125, 154, 0.14)';
    for (let gx = 0; gx < W; gx += 32) ctx.fillRect(gx, wallH + 4, 1, H);
    for (let gy = wallH + 4; gy < H; gy += 32) ctx.fillRect(0, gy, W, 1);
    // Scattered pixel arcade carpet stars
    for (let i = 0; i < 18; i++) {
      const sx = (i * 97 + 23) % (W - 20) + 10;
      const sy = wallH + 18 + ((i * 53) % (H - wallH - 36));
      ctx.fillStyle = i % 3 === 0 ? '#38bdf8' : i % 3 === 1 ? '#f0b429' : '#c084fc';
      ctx.fillRect(sx, sy, 3, 3);
    }
    // 3 glowing CRT arcade cabinets along the wall
    const cabXs = [110, 154, W - 156];
    cabXs.forEach((cx, idx) => {
      ctx.fillStyle = '#141820';
      ctx.fillRect(cx, 12, 34, wallH - 14);
      ctx.fillStyle = idx % 2 === 0 ? '#2d7d9a' : '#c84b6b';
      ctx.fillRect(cx + 2, 14, 30, 8); // marquee
      const flick = Math.floor(animTime * 4 + idx) % 2 === 0;
      ctx.fillStyle = flick ? '#38bdf8' : '#7dd3fc';
      ctx.fillRect(cx + 5, 26, 24, 20); // CRT screen
      ctx.fillStyle = '#f0b429';
      ctx.fillRect(cx + 8, 52, 6, 4); // joystick
    });
  } else if (sid === 'store-3') {
    // 3. 네온 굿즈 & 커스텀 스튜디오: Warm studio planks + paint-dab rug + framed art posters
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let y = wallH + 4; y < H; y += 16) ctx.fillRect(0, y, W, 2);
    // Colorful center studio rug
    ctx.fillStyle = '#332238';
    ctx.fillRect(Math.round(W * 0.28), Math.round(H * 0.45), Math.round(W * 0.44), Math.round(H * 0.36));
    ctx.strokeStyle = '#c84b6b';
    ctx.lineWidth = 3;
    ctx.strokeRect(Math.round(W * 0.28), Math.round(H * 0.45), Math.round(W * 0.44), Math.round(H * 0.36));
    // Wall gallery frames + color swatch strip
    const posterCols = ['#c84b6b', '#f0b429', '#38bdf8', '#4d8b55'];
    posterCols.forEach((col, i) => {
      const px = 112 + i * 24;
      ctx.fillStyle = '#f4ecd8';
      ctx.fillRect(px, 16, 18, 26);
      ctx.fillStyle = col;
      ctx.fillRect(px + 3, 19, 12, 20);
    });
    // Glowing neon star tube on right wall
    const glow = Math.sin(animTime * 5) > 0 ? '#ff8fb1' : '#f0b429';
    ctx.fillStyle = glow;
    ctx.fillRect(W - 120, 26, 22, 4);
    ctx.fillRect(W - 111, 17, 4, 22);
  } else if (sid === 'store-4') {
    // 4. 포근한 동네 북&펫 라운지: Honey hardwood planks + sunny window + plants + bookshelves
    for (let y = wallH + 4; y < H; y += 18) {
      ctx.fillStyle = (y / 18) % 2 === 0 ? '#312921' : '#2a231c';
      ctx.fillRect(0, y, W, 18);
    }
    // Sunny cafe window on left wall + warm light shaft
    ctx.fillStyle = '#fce5a2';
    ctx.fillRect(114, 14, 62, 46);
    ctx.strokeStyle = '#5c432d';
    ctx.lineWidth = 4;
    ctx.strokeRect(114, 14, 62, 46);
    ctx.fillStyle = '#5c432d';
    ctx.fillRect(143, 14, 4, 46);
    ctx.fillRect(114, 35, 62, 4);
    // Warm sunbeam onto floor
    ctx.fillStyle = 'rgba(252, 229, 162, 0.07)';
    ctx.beginPath();
    ctx.moveTo(114, 60); ctx.lineTo(176, 60); ctx.lineTo(220, H); ctx.lineTo(80, H); ctx.closePath(); ctx.fill();
    // Potted green plant beside window
    ctx.fillStyle = '#b4532a';
    ctx.fillRect(184, wallH - 18, 16, 14);
    ctx.fillStyle = '#4d8b55';
    ctx.fillRect(180, wallH - 34, 24, 18);
    ctx.fillStyle = '#79c282';
    ctx.fillRect(184, wallH - 40, 14, 10);
    // Wall bookshelf right
    ctx.fillStyle = '#5c432d';
    ctx.fillRect(W - 154, 14, 44, wallH - 18);
    const bCols = ['#d95b2b', '#4d8b55', '#f0b429', '#3b66b0', '#c84b6b'];
    for (let row = 0; row < 2; row++) {
      for (let b = 0; b < 5; b++) {
        ctx.fillStyle = bCols[(b + row * 2) % bCols.length];
        ctx.fillRect(W - 150 + b * 7, 20 + row * 24, 5, 16);
      }
    }
  } else if (sid === 'store-5') {
    // 5. 한정판 팝업 & 빈티지 경매샵: Dark marble tiles + red carpet runway + sweeping golden spotlights
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let x = 0; x < W; x += 28) {
      for (let y = wallH + 4; y < H; y += 28) {
        if (((x / 28 + y / 28) | 0) % 2 === 0) ctx.fillRect(x, y, 28, 28);
      }
    }
    // Red-carpet VIP runway
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(Math.round(W * 0.41), wallH + 4, Math.round(W * 0.18), H - wallH - 4);
    ctx.fillStyle = '#f0b429';
    ctx.fillRect(Math.round(W * 0.41), wallH + 4, 4, H - wallH - 4);
    ctx.fillRect(Math.round(W * 0.59) - 4, wallH + 4, 4, H - wallH - 4);
    // Sweeping spotlight beams
    const sway = Math.sin(animTime * 1.8) * 34;
    ctx.fillStyle = 'rgba(240, 180, 41, 0.08)';
    ctx.beginPath();
    ctx.moveTo(W * 0.3, 0); ctx.lineTo(W * 0.36, 0);
    ctx.lineTo(W * 0.45 + sway, H); ctx.lineTo(W * 0.2 + sway, H);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W * 0.64, 0); ctx.lineTo(W * 0.7, 0);
    ctx.lineTo(W * 0.8 - sway, H); ctx.lineTo(W * 0.55 - sway, H);
    ctx.closePath(); ctx.fill();
  } else {
    // 6. 24시 만능 편의·문서/복사 창구: Bright crisp linoleum checkerboard + 24H strip banner
    const tile = 24;
    for (let gx = 0; gx < W; gx += tile) {
      for (let gy = wallH + 4; gy < H; gy += tile) {
        ctx.fillStyle = ((gx / tile + gy / tile) | 0) % 2 === 0 ? '#262d38' : '#1f252e';
        ctx.fillRect(gx, gy, tile, tile);
      }
    }
    // 24H color band stripe across upper wall
    ctx.fillStyle = '#3b66b0';
    ctx.fillRect(0, 6, W, 6);
    ctx.fillStyle = '#4d8b55';
    ctx.fillRect(0, 12, W, 4);
    ctx.fillStyle = '#f0b429';
    ctx.fillRect(0, 16, W, 3);
    // Wall clock left
    ctx.fillStyle = '#f4ecd8';
    ctx.fillRect(118, 28, 28, 28);
    ctx.strokeStyle = '#3b66b0';
    ctx.lineWidth = 2;
    ctx.strokeRect(118, 28, 28, 28);
    ctx.fillStyle = '#141210';
    ctx.fillRect(131, 34, 2, 9);
    ctx.fillRect(131, 41, 7, 2);
  }

  // Wall-to-floor crisp divider
  ctx.fillStyle = '#141210';
  ctx.fillRect(0, wallH, W, 4);

  // Store sign banner on center wall
  const sw = Math.round(W * 0.44);
  const sx = Math.round((W - sw) / 2);
  ctx.fillStyle = '#141210';
  ctx.fillRect(sx + 3, 15, sw, 32);
  ctx.fillStyle = '#231f1b';
  ctx.fillRect(sx, 12, sw, 32);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(sx + 1, 13, sw - 2, 30);
  ctx.fillStyle = '#f4ecd8';
  ctx.font = 'bold 14px Pretendard, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(store ? store.shortName : 'ALBARUSH 번화가', Math.round(W * 0.5), 28);
}

/**
 * Draw bespoke pixel furniture/prop inside each store zone pad (24 distinct props!).
 */
export function drawZoneProp(ctx, storeId, zoneId, zx, zy, zw, zh, animTime = 0) {
  const cx = Math.round(zx + zw / 2);
  const py = zy + 8;

  if (storeId === 'store-1') {
    if (zoneId === 'work') {
      // Pixel mountain bike on stand
      ctx.strokeStyle = '#d95b2b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx - 14, py + 18, 7, 0, Math.PI * 2); ctx.arc(cx + 14, py + 18, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 14, py + 10, 28, 3);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(cx - 2, py + 4, 4, 16);
    } else if (zoneId === 'hall') {
      // Triangle camping tent + warm lantern
      ctx.fillStyle = '#d95b2b';
      ctx.beginPath(); ctx.moveTo(cx, py + 2); ctx.lineTo(cx + 20, py + 24); ctx.lineTo(cx - 20, py + 24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1a1714';
      ctx.beginPath(); ctx.moveTo(cx, py + 10); ctx.lineTo(cx + 7, py + 24); ctx.lineTo(cx - 7, py + 24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = Math.sin(animTime * 5) > 0 ? '#f0b429' : '#fff6d6';
      ctx.fillRect(cx + 22, py + 16, 6, 8);
    } else if (zoneId === 'phone') {
      // Metal parts rack
      ctx.fillStyle = '#64748b'; ctx.fillRect(cx - 18, py + 4, 36, 20);
      ctx.fillStyle = '#d95b2b'; ctx.fillRect(cx - 14, py + 7, 10, 6);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx + 2, py + 7, 12, 6);
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(cx - 14, py + 15, 28, 5);
    } else {
      // Rugged steel cash counter
      ctx.fillStyle = '#475569'; ctx.fillRect(cx - 18, py + 10, 36, 14);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 10, py + 4, 14, 8);
    }
  } else if (storeId === 'store-2') {
    if (zoneId === 'work') {
      // Green PCB + oscilloscope screen
      ctx.fillStyle = '#166534'; ctx.fillRect(cx - 20, py + 6, 40, 18);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx - 15, py + 9, 14, 10);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx + 4, py + 10, 10, 4); ctx.fillRect(cx + 4, py + 16, 10, 4);
    } else if (zoneId === 'hall') {
      // Board game table with dice & meeples
      ctx.fillStyle = '#2d7d9a'; ctx.fillRect(cx - 20, py + 6, 40, 18);
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(cx - 14, py + 10, 8, 8);
      ctx.fillStyle = '#d95b2b'; ctx.fillRect(cx + 2, py + 10, 6, 8);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx + 10, py + 12, 6, 6);
    } else if (zoneId === 'phone') {
      // Rulebook library shelf
      const cols = ['#38bdf8', '#f0b429', '#c84b6b', '#4d8b55', '#a78bfa'];
      cols.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(cx - 18 + i * 7, py + 6, 6, 18); });
    } else {
      // Neon rental desk
      ctx.fillStyle = '#1e293b'; ctx.fillRect(cx - 20, py + 10, 40, 14);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx - 20, py + 10, 40, 3);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 6, py + 4, 12, 6);
    }
  } else if (storeId === 'store-3') {
    if (zoneId === 'work') {
      // Heat-press badge printer with blinking LED
      ctx.fillStyle = '#475569'; ctx.fillRect(cx - 16, py + 8, 32, 16);
      ctx.fillStyle = '#c84b6b'; ctx.fillRect(cx - 12, py + 4, 24, 6);
      ctx.fillStyle = Math.floor(animTime * 4) % 2 === 0 ? '#4ade80' : '#f0b429';
      ctx.fillRect(cx + 8, py + 12, 4, 4);
    } else if (zoneId === 'hall') {
      // Glass goods showcase with colorful plushies/pins
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx - 20, py + 5, 40, 19);
      ctx.fillStyle = '#1f1924'; ctx.fillRect(cx - 18, py + 7, 36, 15);
      ctx.fillStyle = '#ff8fb1'; ctx.fillRect(cx - 13, py + 10, 8, 9);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 2, py + 10, 8, 9);
      ctx.fillStyle = '#4ade80'; ctx.fillRect(cx + 9, py + 10, 8, 9);
    } else if (zoneId === 'phone') {
      // Drafting easel + Pantone swatches
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(cx - 12, py + 4, 24, 18);
      ctx.fillStyle = '#c84b6b'; ctx.fillRect(cx - 9, py + 7, 6, 12);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 2, py + 7, 6, 12);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx + 5, py + 7, 6, 12);
    } else {
      // Ribbon gift-wrap counter
      ctx.fillStyle = '#c84b6b'; ctx.fillRect(cx - 14, py + 8, 28, 16);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 2, py + 8, 4, 16); ctx.fillRect(cx - 14, py + 14, 28, 4);
    }
  } else if (storeId === 'store-4') {
    if (zoneId === 'work') {
      // Cat tower + tail-wagging pixel cat + water bowl
      ctx.fillStyle = '#a67c52'; ctx.fillRect(cx - 14, py + 14, 20, 10); ctx.fillRect(cx - 8, py + 5, 8, 10);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 7, py + 2, 10, 8); // cat
      const wag = Math.sin(animTime * 5) > 0 ? 1 : -1;
      ctx.fillRect(cx + 3, py + 4 + wag, 4, 2); // wagging tail
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx + 12, py + 18, 10, 5); // water bowl
    } else if (zoneId === 'hall') {
      // Cozy plush sofa + reading lamp
      ctx.fillStyle = '#4d8b55'; ctx.fillRect(cx - 18, py + 10, 28, 14);
      ctx.fillStyle = '#3a6e41'; ctx.fillRect(cx - 18, py + 7, 28, 5);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx + 14, py + 4, 8, 6);
      ctx.fillStyle = '#a67c52'; ctx.fillRect(cx + 17, py + 10, 2, 14);
    } else if (zoneId === 'phone') {
      // Warm book nook
      ctx.fillStyle = '#785536'; ctx.fillRect(cx - 18, py + 6, 36, 18);
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(cx - 14, py + 9, 8, 12);
      ctx.fillStyle = '#d95b2b'; ctx.fillRect(cx - 4, py + 9, 8, 12);
      ctx.fillStyle = '#4d8b55'; ctx.fillRect(cx + 6, py + 9, 8, 12);
    } else {
      // Espresso machine with rising pixel steam
      ctx.fillStyle = '#94a3b8'; ctx.fillRect(cx - 14, py + 8, 28, 16);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(cx - 10, py + 12, 20, 8);
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(cx - 4, py + 15, 8, 5); // mug
      const stY = Math.round((animTime * 10) % 6);
      ctx.fillStyle = 'rgba(244,236,216,0.7)'; ctx.fillRect(cx - 1, py + 4 - stY, 3, 3);
    }
  } else if (storeId === 'store-5') {
    if (zoneId === 'work') {
      // Ring light + studio mic + camera
      ctx.strokeStyle = '#fff6d6'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(cx - 8, py + 11, 7, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#141210'; ctx.fillRect(cx - 9, py + 18, 2, 7);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx + 6, py + 8, 10, 12);
    } else if (zoneId === 'hall') {
      // Glowing limited trophy pedestal
      ctx.fillStyle = '#334155'; ctx.fillRect(cx - 14, py + 15, 28, 9);
      ctx.fillStyle = Math.sin(animTime * 4) > 0 ? '#f0b429' : '#fff6d6';
      ctx.fillRect(cx - 6, py + 4, 12, 10);
      ctx.fillRect(cx - 9, py + 6, 18, 4);
    } else if (zoneId === 'phone') {
      // Red VIP hotline phone
      ctx.fillStyle = '#dc2626'; ctx.fillRect(cx - 12, py + 10, 24, 14);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(cx - 16, py + 6, 32, 5);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 4, py + 14, 8, 6);
    } else {
      // Gold-trimmed auction gavel podium
      ctx.fillStyle = '#451a03'; ctx.fillRect(cx - 16, py + 10, 32, 14);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx - 16, py + 10, 32, 3);
      ctx.fillRect(cx - 8, py + 4, 14, 5);
    }
  } else {
    // store-6: 24시 만능 편의·문서/복사 창구
    if (zoneId === 'work') {
      // Multifunction copier with blinking green LED & paper tray
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(cx - 16, py + 8, 32, 16);
      ctx.fillStyle = '#334155'; ctx.fillRect(cx - 14, py + 5, 28, 4);
      ctx.fillStyle = Math.floor(animTime * 4) % 2 === 0 ? '#22c55e' : '#166534';
      ctx.fillRect(cx + 9, py + 11, 4, 4);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - 10, py + 16, 16, 5);
    } else if (zoneId === 'hall') {
      // Chilled glass beverage/bento display fridge
      ctx.fillStyle = '#bfdbfe'; ctx.fillRect(cx - 18, py + 4, 36, 20);
      ctx.fillStyle = '#3b66b0'; ctx.fillRect(cx - 15, py + 7, 8, 6);
      ctx.fillStyle = '#4d8b55'; ctx.fillRect(cx - 4, py + 7, 8, 6);
      ctx.fillStyle = '#f0b429'; ctx.fillRect(cx + 7, py + 7, 8, 6);
      ctx.fillStyle = '#d95b2b'; ctx.fillRect(cx - 15, py + 15, 14, 6);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(cx + 2, py + 15, 13, 6);
    } else if (zoneId === 'phone') {
      // Stacked brown parcel boxes
      ctx.fillStyle = '#b47b44'; ctx.fillRect(cx - 16, py + 11, 18, 13);
      ctx.fillStyle = '#c89258'; ctx.fillRect(cx + 2, py + 13, 14, 11);
      ctx.fillStyle = '#d9a86c'; ctx.fillRect(cx - 8, py + 4, 16, 9);
      ctx.fillStyle = '#f4ecd8'; ctx.fillRect(cx - 4, py + 6, 8, 4); // shipping label
    } else {
      // Dual-screen POS checkout
      ctx.fillStyle = '#3b66b0'; ctx.fillRect(cx - 18, py + 12, 36, 12);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(cx - 10, py + 4, 16, 10);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(cx - 8, py + 6, 12, 6);
    }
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
 * Visual-Novel dialogue simulation stage (680x190):
 * Store-specific backdrop + large animated 24x24 talking Boss portrait + Player sprite.
 */
export function drawTutorialScene(ctx, W, H, store, profile, animTime = 0, isTalking = true, drawPlayerFn = null) {
  ctx.imageSmoothingEnabled = false;
  // Store-specific backdrop
  drawStoreInterior(ctx, W, H, store, animTime);

  // Subtle dark vignette floor strip for clear character pop
  ctx.fillStyle = 'rgba(14, 12, 10, 0.42)';
  ctx.fillRect(0, Math.round(H * 0.28) + 4, W, H);

  const frame = Math.floor(animTime * 5);

  // Left: Large animated Boss 24x24 portrait
  const bossSprite = (store && store.boss && store.boss.spriteId) || 'boss_r';
  drawBossPortrait(ctx, 28, 34, 5, bossSprite, frame, isTalking);

  // Emote bubble next to boss
  if (isTalking) {
    const ebY = 26 + Math.round(Math.sin(animTime * 6) * 3);
    ctx.fillStyle = '#f4ecd8';
    ctx.fillRect(154, ebY, 26, 22);
    ctx.strokeStyle = '#141210';
    ctx.lineWidth = 2;
    ctx.strokeRect(154, ebY, 26, 22);
    ctx.fillStyle = (store && store.accent) || '#d95b2b';
    ctx.font = 'bold 14px Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame % 2 === 0 ? '!' : '♪', 167, ebY + 11);
  }

  // Right: Player sprite listening/replying
  if (drawPlayerFn) {
    drawPlayerFn(ctx, W - 126, 72, 5, profile || {}, Math.floor(animTime * 2) % 2);
  }
}
