/**
 * ALBARUSH (알바러시) — 100% Original Commercial-Safe Procedural Pixel-Art Asset Library
 * Zero third-party sprites, tiles, or copyrighted assets. Fully owned for commercial use.
 *
 * Includes:
 *  - drawBossPortrait: 48x48 ultra-dense semi-realistic Hi-Bit boss portraits for all 6 stores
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
 * Draw a crisp 48x48 ultra-dense semi-realistic Hi-Bit talking boss portrait (Resurrect 64).
 * Total footprint: 48*px x 48*px (use px=2 for 96x96 frames).
 */
export function drawBossPortrait(ctx, x, y, px, spriteId = 'boss_r', frame = 0, talking = false) {
  const r = (gx, gy, w, h, col) => pxRect(ctx, x, y, px, gx, gy, w, h, col);
  const bob = talking && frame % 2 === 1 ? -1 : 0;
  const mouthOpen = talking && frame % 2 === 1;
  const blink = !talking && frame % 16 === 0;
  const isFemaleBoss = spriteId === 'boss_a' || spriteId === 'boss_s';
  const skin = isFemaleBoss ? '#f5cba7' : '#e0ab82';
  const skinHi = isFemaleBoss ? '#fde4c8' : '#f0c59e';
  const skinSh = isFemaleBoss ? '#cf9a76' : '#ba825c';
  const skinDeep = '#8f5d42';
  const ink = '#2e222f';

  // Store-specific portrait backdrop & fine Bayer border
  const bgMap = {
    boss_r: ['#2e222f', '#3e3546', '#4d2b32', '#ea4f36'],
    boss_i: ['#181425', '#262b44', '#323353', '#8fd3ff'],
    boss_a: ['#2e222f', '#3e3546', '#6b3e75', '#f68181'],
    boss_s: ['#2e222f', '#263b38', '#1e6f50', '#91db69'],
    boss_e: ['#181425', '#2e222f', '#4d2b32', '#f9c22b'],
    boss_c: ['#181425', '#262b44', '#3a4466', '#8fd3ff'],
  };
  const [bgOut, bgMid, bgIn, bgAcc] = bgMap[spriteId] || bgMap.boss_r;
  r(0, 0, 48, 48, ink);
  r(1, 1, 46, 46, bgOut);
  r(3, 3, 42, 42, bgMid);
  r(6, 6, 36, 36, bgIn);
  // Corner accent ticks
  r(3, 3, 4, 1, bgAcc); r(3, 3, 1, 4, bgAcc);
  r(41, 3, 4, 1, bgAcc); r(44, 3, 1, 4, bgAcc);

  // Sculpted neck & collarbone
  r(18, 30 + bob, 12, 6, skinDeep);
  r(19, 30 + bob, 10, 5, skinSh);
  r(20, 31 + bob, 8, 4, skin);

  // Ears with inner shadow
  r(11, 20 + bob, 3, 6, skinSh);
  r(12, 21 + bob, 1, 4, skinDeep);
  r(34, 20 + bob, 3, 6, skinSh);
  r(35, 21 + bob, 1, 4, skinDeep);

  // Sculpted semi-realistic head & tapered jawline
  r(13, 11 + bob, 22, 18, ink);
  r(14, 12 + bob, 20, 16, skin);
  r(16, 28 + bob, 16, 3, ink);
  r(17, 27 + bob, 14, 3, skin);
  r(19, 29 + bob, 10, 2, skinSh);
  // Forehead highlight & cheekbone shading
  r(16, 13 + bob, 16, 3, skinHi);
  r(14, 24 + bob, 2, 4, skinSh);
  r(32, 24 + bob, 2, 4, skinSh);
  // Subtle sculpted nose bridge & tip shadow
  r(23, 20 + bob, 1, 4, skinSh);
  r(23, 24 + bob, 2, 1, skinDeep);
  r(24, 19 + bob, 1, 4, skinHi);

  if (spriteId === 'boss_r') {
    // 강철수: Rugged mechanic jacket, orange bandana, brass welding goggles, stubble, NO eye glint/blush
    r(5, 35 + bob, 38, 12, ink);
    r(6, 36 + bob, 36, 11, '#3e3546');
    r(8, 36 + bob, 32, 2, '#625565');
    r(13, 36 + bob, 22, 11, '#ea4f36');
    r(19, 37 + bob, 10, 10, '#2e222f');
    r(21, 38 + bob, 6, 9, '#484a77');
    r(31, 40 + bob, 6, 3, '#f9c22b'); // wrench pin
    r(32, 41 + bob, 4, 1, '#fbff86');
    // Stubble jaw
    r(15, 25 + bob, 18, 4, '#b8825c');
    r(17, 28 + bob, 14, 2, '#9e6b4a');
    // Spiked dark hair + bandana
    r(11, 6 + bob, 26, 7, ink);
    r(12, 7 + bob, 24, 6, '#3e3546');
    r(16, 6 + bob, 14, 2, '#625565');
    r(11, 11 + bob, 26, 4, '#ea4f36');
    r(13, 11 + bob, 22, 1, '#fb6b1d');
    // Brass welding goggles
    r(12, 8 + bob, 10, 5, '#625565');
    r(26, 8 + bob, 10, 5, '#625565');
    r(13, 9 + bob, 8, 3, '#f9c22b');
    r(27, 9 + bob, 8, 3, '#f9c22b');
    r(14, 9 + bob, 3, 1, '#fbff86');
    r(28, 9 + bob, 3, 1, '#fbff86');
    r(22, 10 + bob, 4, 2, ink);
    // Sharp masculine brows & eyes (no anime glint, no blush)
    r(15, 17 + bob, 6, 2, ink);
    r(27, 17 + bob, 6, 2, ink);
    r(16, 20 + bob, 4, blink ? 1 : 2, '#ffffff');
    r(28, 20 + bob, 4, blink ? 1 : 2, '#ffffff');
    r(17, 20 + bob, 2, blink ? 1 : 2, ink);
    r(29, 20 + bob, 2, blink ? 1 : 2, ink);
    // Confident smirk
    r(19, 26 + bob, 10, mouthOpen ? 3 : 1, ink);
    if (mouthOpen) r(21, 26 + bob, 6, 1, '#ffffff');
  } else if (spriteId === 'boss_i') {
    // 이박사: Lab coat, cyan tie, tousled dark hair, reflective round glasses (no blush)
    r(5, 35 + bob, 38, 12, ink);
    r(6, 36 + bob, 36, 11, '#e7d5b3');
    r(8, 36 + bob, 32, 11, '#ffffff');
    r(18, 36 + bob, 12, 11, '#4d9be6');
    r(23, 36 + bob, 2, 11, '#323353');
    r(11, 40 + bob, 3, 5, '#ea4f36'); // pocket pens
    r(15, 41 + bob, 2, 4, '#f9c22b');
    // Tousled scientist hair
    r(11, 5 + bob, 26, 8, ink);
    r(12, 6 + bob, 24, 7, '#323353');
    r(17, 4 + bob, 6, 3, '#323353');
    r(22, 6 + bob, 8, 2, '#4d65b4');
    r(11, 12 + bob, 3, 9, '#323353');
    r(34, 12 + bob, 3, 9, '#323353');
    // Thick round reflective glasses
    r(14, 17 + bob, 9, 7, ink);
    r(25, 17 + bob, 9, 7, ink);
    r(23, 19 + bob, 2, 1, ink);
    r(15, 18 + bob, 7, 5, '#8fd3ff');
    r(26, 18 + bob, 7, 5, '#8fd3ff');
    r(16, 19 + bob, 2, 1, '#ffffff');
    r(27, 19 + bob, 2, 1, '#ffffff');
    r(18, 20 + bob, 2, blink ? 1 : 2, ink);
    r(29, 20 + bob, 2, blink ? 1 : 2, ink);
    // Composed analytical mouth
    r(21, 26 + bob, 6, mouthOpen ? 2 : 1, skinDeep);
  } else if (spriteId === 'boss_a') {
    // 최아람 (Female): Tilted magenta beret, gold scarf, expressive eyes w/ lashes+glint & soft blush
    r(6, 35 + bob, 36, 12, ink);
    r(7, 36 + bob, 34, 11, '#3e3546');
    r(12, 35 + bob, 24, 4, '#f9c22b');
    r(26, 38 + bob, 6, 9, '#f9c22b');
    r(27, 39 + bob, 3, 8, '#fbff86');
    r(11, 41 + bob, 5, 3, '#f68181');
    // Stylish bob hair
    r(10, 12 + bob, 28, 18, '#4d2b32');
    r(14, 12 + bob, 20, 16, skin);
    r(10, 15 + bob, 4, 16, '#6b3e75');
    r(34, 15 + bob, 4, 16, '#6b3e75');
    // Tilted beret
    r(9, 5 + bob, 30, 8, '#b33831');
    r(12, 4 + bob, 22, 4, '#f68181');
    r(21, 2 + bob, 4, 2, '#f9c22b');
    // Feminine lashes, eye glint & rosy blush
    r(15, 18 + bob, 6, 1, ink);
    r(27, 18 + bob, 6, 1, ink);
    r(16, 19 + bob, 4, blink ? 1 : 4, ink);
    r(28, 19 + bob, 4, blink ? 1 : 4, ink);
    if (!blink) {
      r(16, 19 + bob, 1, 1, '#ffffff');
      r(28, 19 + bob, 1, 1, '#ffffff');
      r(19, 22 + bob, 1, 1, '#8fd3ff');
      r(31, 22 + bob, 1, 1, '#8fd3ff');
    }
    r(14, 23 + bob, 3, 1, '#f68181');
    r(31, 23 + bob, 3, 1, '#f68181');
    r(21, 26 + bob, 6, mouthOpen ? 2 : 1, '#b33831');
  } else if (spriteId === 'boss_s') {
    // 한소라 (Female): Warm hair bun, cream cafe apron, gentle eyes w/ glint & blush
    r(6, 35 + bob, 36, 12, ink);
    r(7, 36 + bob, 34, 11, '#239063');
    r(13, 36 + bob, 22, 11, '#e7d5b3');
    r(15, 36 + bob, 18, 11, '#ffffff');
    r(21, 40 + bob, 6, 4, '#239063');
    r(23, 41 + bob, 2, 2, '#91db69');
    // Hair bun + soft brown hair
    r(18, 3 + bob, 12, 6, '#7a4841');
    r(20, 4 + bob, 8, 3, '#ad7757');
    r(11, 8 + bob, 26, 7, '#7a4841');
    r(11, 14 + bob, 3, 15, '#7a4841');
    r(34, 14 + bob, 3, 15, '#7a4841');
    r(14, 13 + bob, 20, 15, skin);
    r(14, 12 + bob, 20, 3, '#7a4841');
    // Gentle eyes + glint + warm blush
    r(16, 19 + bob, 4, blink ? 1 : 3, '#4d2b32');
    r(28, 19 + bob, 4, blink ? 1 : 3, '#4d2b32');
    if (!blink) {
      r(16, 19 + bob, 1, 1, '#ffffff');
      r(28, 19 + bob, 1, 1, '#ffffff');
    }
    r(14, 23 + bob, 3, 1, '#f68181');
    r(31, 23 + bob, 3, 1, '#f68181');
    r(20, 26 + bob, 8, mouthOpen ? 2 : 1, '#b33831');
  } else if (spriteId === 'boss_e') {
    // 박대표 (Male): Slicked hair w/ silver sheen, gold-rimmed sunglasses, luxury blazer & gold tie
    r(5, 35 + bob, 38, 12, ink);
    r(6, 36 + bob, 36, 11, '#2e222f');
    r(18, 36 + bob, 12, 11, '#ffffff');
    r(22, 36 + bob, 4, 11, '#f9c22b');
    r(11, 40 + bob, 4, 3, '#f9c22b');
    // Slicked hair
    r(11, 6 + bob, 26, 7, ink);
    r(14, 7 + bob, 16, 2, '#625565');
    // Gold-rimmed dark sunglasses
    r(13, 18 + bob, 10, 5, '#f9c22b');
    r(25, 18 + bob, 10, 5, '#f9c22b');
    r(23, 19 + bob, 2, 2, '#f9c22b');
    r(14, 19 + bob, 8, 3, ink);
    r(26, 19 + bob, 8, 3, ink);
    if (frame % 4 === 0) {
      r(15, 19 + bob, 3, 1, '#fbff86');
      r(27, 19 + bob, 3, 1, '#fbff86');
    }
    // Sharp dealer grin
    r(19, 26 + bob, 10, mouthOpen ? 3 : 1, ink);
    r(20, 26 + bob, 8, 1, '#ffffff');
  } else {
    // boss_c 정기준 (Male): Side-part hair, rectangular glasses, crisp shirt + blue tie (no blush)
    r(5, 35 + bob, 38, 12, ink);
    r(6, 36 + bob, 36, 11, '#ffffff');
    r(22, 36 + bob, 4, 11, '#4d65b4');
    r(30, 40 + bob, 6, 3, '#4d65b4');
    r(31, 41 + bob, 4, 1, '#8fd3ff');
    // Neat side-part hair
    r(11, 6 + bob, 26, 7, '#323353');
    r(18, 8 + bob, 2, 4, '#8fd3ff');
    // Rectangular glasses + sharp eyes
    r(14, 18 + bob, 9, 5, '#323353');
    r(25, 18 + bob, 9, 5, '#323353');
    r(23, 19 + bob, 2, 1, '#323353');
    r(15, 19 + bob, 7, 3, '#8fd3ff');
    r(26, 19 + bob, 7, 3, '#8fd3ff');
    r(17, 20 + bob, 2, blink ? 1 : 2, ink);
    r(28, 20 + bob, 2, blink ? 1 : 2, ink);
    // Composed straight mouth
    r(20, 26 + bob, 8, mouthOpen ? 2 : 1, skinDeep);
  }

  // Crisp inner pixel frame
  r(1, 1, 46, 1, '#625565');
  r(1, 46, 46, 1, '#625565');
  r(1, 1, 1, 46, '#625565');
  r(46, 1, 1, 46, '#625565');
}

/**
 * Ultra-dense 2px Hi-Bit staff locker room backdrop for Customize screen (360x360 = 180x180 art grid).
 * NO yellow floor rectangle — clean perspective wood planks so character stands naturally!
 */
export function drawLockerBackdrop(ctx, W, H, animTime = 0) {
  ctx.imageSmoothingEnabled = false;
  const g = Math.max(1, Math.round(W / 180));
  const p = (gx, gy, gw, gh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(gx * g, gy * g, gw * g, gh * g);
  };
  const wallH = 112;

  // 1) Textured warm plaster upper wall with subtle vertical paneling
  p(0, 0, 180, wallH, '#362d38');
  for (let x = 0; x < 180; x += 12) {
    p(x, 0, 1, wallH, '#2e222f');
    p(x + 1, 0, 1, wallH, '#3e3546');
  }
  // Subtle Bayer warm lamp glow at top center (crisp pixel dither, zero blurry polygon!)
  for (let gy = 8; gy < 72; gy += 2) {
    const spread = Math.round(18 + gy * 0.65);
    for (let gx = 90 - spread; gx <= 90 + spread; gx += 4) {
      if (((gx + gy) % 8 === 0) && gy < 56) p(gx, gy, 1, 1, '#4d3b42');
    }
  }
  // Overhead industrial pendant lamp
  p(89, 0, 2, 10, '#2e222f');
  p(78, 10, 24, 3, '#2e222f');
  p(80, 11, 20, 2, '#625565');
  p(82, 13, 16, 2, '#f9c22b');
  p(84, 15, 12, 1, '#fbff86');

  // Lower wainscoting & baseboard molding
  p(0, 86, 180, 3, '#625565');
  p(0, 89, 180, 21, '#2e222f');
  for (let x = 4; x < 180; x += 16) {
    p(x, 91, 12, 16, '#3e3546');
    p(x + 1, 92, 10, 1, '#484a77');
  }
  p(0, 109, 180, 3, '#181425');

  // 2) Left detailed industrial steel staff locker (2px fine detail)
  p(10, 22, 38, 90, '#181425');
  p(11, 23, 36, 88, '#3a4466');
  p(12, 24, 34, 86, '#484a77');
  p(12, 24, 2, 86, '#625565'); // left bevel highlight
  p(44, 24, 2, 86, '#262b44'); // right bevel shadow
  // Recessed louvers
  for (let i = 0; i < 5; i++) {
    p(17, 30 + i * 4, 24, 2, '#181425');
    p(17, 32 + i * 4, 24, 1, '#625565');
  }
  // Nameplate & handle & padlock
  p(21, 54, 16, 5, '#e7d5b3');
  p(22, 55, 14, 3, '#2e222f');
  p(24, 56, 10, 1, '#f9c22b');
  p(40, 66, 3, 10, '#181425');
  p(41, 67, 2, 8, '#f9c22b');
  // Cap resting on top of locker
  p(16, 17, 16, 5, '#ea4f36');
  p(18, 16, 12, 2, '#fb6b1d');
  p(28, 20, 8, 2, '#b33831');

  // 3) Right analog pixel wall clock + shift bulletin board
  p(138, 16, 26, 26, '#181425');
  p(139, 17, 24, 24, '#625565');
  p(141, 19, 20, 20, '#e7d5b3');
  // 4 cardinal ticks
  p(150, 20, 2, 2, '#2e222f');
  p(150, 36, 2, 2, '#2e222f');
  p(142, 28, 2, 2, '#2e222f');
  p(158, 28, 2, 2, '#2e222f');
  // Hands
  p(150, 23, 2, 6, '#2e222f');
  p(151, 28, 5, 2, '#2e222f');
  const secX = Math.round(Math.cos(animTime * 2.5) * 6);
  const secY = Math.round(Math.sin(animTime * 2.5) * 6);
  p(150 + Math.round(secX * 0.5), 28 + Math.round(secY * 0.5), 2, 2, '#ea4f36');
  p(150 + secX, 28 + secY, 2, 2, '#ea4f36');

  // Cork shift memo board
  p(132, 48, 38, 30, '#181425');
  p(133, 49, 36, 28, '#7a4841');
  p(135, 51, 32, 24, '#ad7757');
  // Pinned memos with red/blue pins
  p(138, 54, 10, 12, '#e7d5b3');
  p(142, 53, 2, 2, '#ea4f36');
  p(139, 57, 7, 1, '#625565');
  p(139, 60, 6, 1, '#625565');
  p(151, 56, 12, 11, '#f9c22b');
  p(156, 55, 2, 2, '#4d9be6');
  p(153, 59, 8, 1, '#7a4841');
  p(153, 62, 6, 1, '#7a4841');

  // 4) Clean perspective hardwood plank floor (NO yellow rectangle!)
  p(0, wallH, 180, 180 - wallH, '#3b2d26');
  const plankRows = [112, 120, 129, 139, 150, 162, 175];
  const plankTones = ['#44342c', '#3d2e27', '#4a382f', '#392b24'];
  for (let rIdx = 0; rIdx < plankRows.length; rIdx++) {
    const y0 = plankRows[rIdx];
    const y1 = rIdx + 1 < plankRows.length ? plankRows[rIdx + 1] : 180;
    const h = y1 - y0;
    p(0, y0, 180, h, plankTones[rIdx % plankTones.length]);
    p(0, y0, 180, 1, '#261c18'); // plank horizontal seam
    const offset = (rIdx % 2) * 22;
    for (let x = offset; x < 180; x += 44) {
      p(x, y0, 1, h, '#261c18'); // plank vertical joint
      p(x + 2, y0 + 2, 12, 1, '#523f35'); // subtle wood grain highlight
    }
  }
  // Soft wall-to-floor ambient occlusion shadow strip
  p(0, wallH, 180, 3, '#261c18');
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

  // Top-center store sign banner (skip on zoomed mobile stage <= 440px to avoid overlapping large mobile signboard)
  if (W > 440) {
    const sw = Math.round(W * 0.38);
    const sx = Math.round((W - sw) / 2);
    fr(sx + 4, 16, sw, 30, '#2e222f');
    fr(sx, 12, sw, 30, '#3e3546');
    fr(sx, 12, sw, 3, accent);
    fr(sx, 39, sw, 3, accent);
    fr(sx, 12, 3, 30, accent);
    fr(sx + sw - 3, 12, 3, 30, accent);
    ctx.fillStyle = '#e7d5b3';
    ctx.font = 'bold 13.5px "Galmuri11", "DungGeunMo", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(store ? store.shortName : 'ALBARUSH', Math.round(W * 0.5), 27, sw - 16);
  }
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
    ctx.font = 'bold 10px "Galmuri11", "DungGeunMo", monospace';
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
 * Resolve current real-time sky phase (dawn / day / sunset / night) from local clock or preview override.
 */
export function getSkyPhase(skyMode = 'auto') {
  if (skyMode === 'dawn' || skyMode === 'day' || skyMode === 'sunset' || skyMode === 'night') {
    return skyMode;
  }
  const h = new Date().getHours();
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'sunset';
  return 'night';
}

/**
 * 2025-2027 Commercial Hi-Bit Panoramic Korean Downtown Street Map (960x480 @ 2px fine dot grid = 480x240 art pixels).
 * Features: real-time clock-synced 4-phase Bayer-dithered sky, Seoul skyline & N-tower, utility poles & wires,
 * staggered realistic 6 Korean storefronts separated by cozy alleys/trees/vending machine/bike rack,
 * animated passing scooters/cars & strolling pedestrians, crosswalk signal, and dusk/night neon asphalt reflections!
 */
export function drawDowntownStreet(ctx, W, H, stores, selectedStoreId, hoveredStoreId, animTime = 0, drawBossFn = null, skyMode = 'auto') {
  ctx.imageSmoothingEnabled = false;
  const u = 2; // Fine 2px Hi-Bit dot unit (480x240 logical pixel canvas!)
  const GW = Math.floor(W / u);
  const GH = Math.floor(H / u);
  const phase = getSkyPhase(skyMode);
  const isLit = phase === 'night' || phase === 'sunset';
  const frame = Math.floor(animTime * 4);

  const p = (gx, gy, gw, gh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(gx) * u, Math.round(gy) * u, Math.round(gw) * u, Math.round(gh) * u);
  };

  // Bayer 2x2 dithered horizontal band blend
  const ditherBand = (gy, colTop, colBot) => {
    for (let x = 0; x < GW; x += 2) {
      p(x, gy, 1, 1, colTop);
      p(x + 1, gy, 1, 1, colBot);
      p(x, gy + 1, 1, 1, colBot);
      p(x + 1, gy + 1, 1, 1, colTop);
    }
  };

  // 1) REAL-TIME 4-PHASE HI-BIT SKY (gy: 0..60)
  const SKY_PALETTES = {
    dawn:   ['#323353', '#484a77', '#905ea9', '#f04f78', '#f79617', '#e7d5b3'],
    day:    ['#4d65b4', '#4d65b4', '#8fd3ff', '#8fd3ff', '#c7dcd0', '#e7d5b3'],
    sunset: ['#323353', '#45293f', '#c32454', '#ea4f36', '#f79617', '#f9c22b'],
    night:  ['#1b1626', '#2e222f', '#323353', '#323353', '#484a77', '#3e3546'],
  };
  const bands = SKY_PALETTES[phase] || SKY_PALETTES.day;
  const bandH = 10;
  bands.forEach((col, i) => {
    p(0, i * bandH, GW, bandH, col);
    if (i < bands.length - 1) ditherBand((i + 1) * bandH - 2, col, bands[i + 1]);
  });

  // Celestial body (Sun / Setting Sun / Crescent Moon & Twinkling Stars)
  if (phase === 'night' || phase === 'dawn') {
    const starCount = phase === 'night' ? 32 : 10;
    for (let i = 0; i < starCount; i++) {
      const sx = (i * 59 + 13) % (GW - 8) + 4;
      const sy = 3 + ((i * 19) % 34);
      const tw = (frame + i) % 5 === 0;
      p(sx, sy, tw ? 2 : 1, tw ? 2 : 1, tw ? '#fbff86' : '#c7dcd0');
    }
    if (phase === 'night') {
      p(418, 10, 10, 10, '#fbff86');
      p(416, 12, 14, 6, '#fbff86');
      p(421, 9, 9, 9, bands[1]);
    } else {
      p(228, 38, 24, 12, '#fbff86');
      p(232, 34, 16, 4, '#f9c22b');
    }
  } else if (phase === 'sunset') {
    p(222, 34, 36, 16, '#fbff86');
    p(226, 30, 28, 4, '#f9c22b');
    p(218, 42, 44, 8, '#f9c22b');
  } else {
    p(412, 9, 14, 14, '#fbff86');
    p(414, 7, 10, 18, '#fbff86');
    p(410, 11, 18, 10, '#fbff86');
    p(415, 12, 8, 8, '#ffffff');
  }

  // Drifting multi-tone pixel clouds
  const cloudBase = phase === 'night' ? '#3e3546' : phase === 'sunset' ? '#ea4f36' : phase === 'dawn' ? '#f04f78' : '#ffffff';
  const cloudHi = phase === 'night' ? '#484a77' : phase === 'sunset' ? '#fbff86' : phase === 'dawn' ? '#e7d5b3' : '#ffffff';
  const cloudSh = phase === 'night' ? '#2e222f' : phase === 'sunset' ? '#6e2727' : phase === 'dawn' ? '#625565' : '#c7dcd0';
  const clouds = [
    { x0: 36, y: 12, w: 46, sp: 1.8 },
    { x0: 170, y: 8, w: 54, sp: 1.3 },
    { x0: 310, y: 16, w: 40, sp: 2.1 },
  ];
  clouds.forEach((c) => {
    const cx = Math.floor((c.x0 + animTime * c.sp) % (GW + 60)) - 30;
    p(cx + 6, c.y, c.w - 12, 3, cloudHi);
    p(cx + 2, c.y + 3, c.w - 4, 4, cloudBase);
    p(cx, c.y + 7, c.w, 3, cloudSh);
  });

  // 2) FAR SEOUL CITY SKYLINE & N-TOWER SILHOUETTE (gy: 28..60)
  const farCol = phase === 'day' ? '#625565' : phase === 'sunset' ? '#45293f' : '#2e222f';
  const midCol = phase === 'day' ? '#484a77' : '#2e222f';
  const skyline = [
    [0, 36, 28], [26, 30, 34], [58, 40, 26], [82, 26, 30], [110, 34, 38],
    [146, 38, 28], [174, 28, 34], [268, 32, 30], [296, 24, 36], [330, 36, 30],
    [358, 28, 34], [390, 34, 36], [424, 26, 30], [452, 38, 30],
  ];
  skyline.forEach(([bx, by, bw], idx) => {
    p(bx, by, bw, 60 - by, idx % 2 === 0 ? farCol : midCol);
    if (isLit) {
      for (let wy = by + 4; wy < 54; wy += 6) {
        for (let wx = bx + 4; wx < bx + bw - 5; wx += 6) {
          if ((wx * 7 + wy * 3 + idx) % 5 < 2) {
            p(wx, wy, 3, 3, (wx + wy) % 3 === 0 ? '#8fd3ff' : '#f9c22b');
          }
        }
      }
    }
  });
  // Iconic N-Seoul Tower silhouette at center-horizon (gx=238)
  p(238, 14, 2, 46, midCol);
  p(233, 24, 12, 5, midCol);
  p(235, 22, 8, 2, farCol);
  p(238, 12, 2, 2, frame % 4 === 0 ? '#ea4f36' : '#f9c22b');

  // 3) OVERHEAD KOREAN UTILITY POLES & SAGGING POWER LINES
  [156, 318].forEach((px) => {
    p(px, 34, 3, 88, '#625565');
    p(px + 2, 34, 1, 88, '#3e3546');
    p(px - 6, 40, 15, 2, '#3e3546');
    p(px - 4, 46, 11, 2, '#3e3546');
  });
  for (let wx = 0; wx < GW; wx += 4) {
    const sag = Math.round(Math.sin(((wx % 162) / 162) * Math.PI) * 5);
    p(wx, 41 + sag, 4, 1, '#2e222f');
  }

  // 4) GROUND, SIDEWALKS & LIVING CENTRAL AVENUE (gy: 58..240)
  const sideCol = phase === 'night' ? '#3e3546' : '#625565';
  const sideTile = phase === 'night' ? '#323353' : '#484a77';
  const roadCol = phase === 'night' ? '#2e222f' : '#3e3546';

  p(0, 58, GW, 66, sideCol);
  for (let tx = 0; tx < GW; tx += 12) p(tx, 114, 1, 10, sideTile);
  p(0, 120, GW, 2, '#f9c22b'); // Tactile Braille strip
  p(0, 122, GW, 2, '#2e222f');

  // Central Asphalt Boulevard (gy: 124..160)
  p(0, 124, GW, 36, roadCol);
  for (let rx = 6; rx < GW; rx += 18) {
    p(rx, 130 + (rx % 7), 2, 1, '#2e222f');
    p(rx + 8, 148 + (rx % 5), 2, 1, '#2e222f');
  }
  for (let rx = 8; rx < GW; rx += 26) {
    if (rx > 210 && rx < 268) continue;
    p(rx, 141, 14, 2, '#f9c22b');
  }
  // White Zebra Crosswalk + Animated Pedestrian Traffic Light
  for (let cy = 126; cy < 158; cy += 5) {
    p(220, cy, 40, 3, '#e7d5b3');
  }
  const walkGreen = Math.floor(animTime / 4) % 2 === 0;
  p(212, 108, 3, 16, '#3e3546');
  p(210, 103, 7, 10, '#2e222f');
  p(212, 105, 3, 3, walkGreen ? '#4d2b32' : '#ea4f36');
  p(212, 109, 3, 3, walkGreen ? '#1ebc73' : '#165a4c');

  // Lower sidewalk backdrop for South shops (gy: 160..240)
  p(0, 160, GW, 2, '#2e222f');
  p(0, 162, GW, GH - 162, sideCol);
  p(0, 163, GW, 2, '#f9c22b');
  for (let tx = 0; tx < GW; tx += 12) p(tx, 165, 1, 10, sideTile);

  // Night/Sunset Neon Asphalt Puddle Reflections
  if (isLit) {
    const refls = [
      { x: 56, col: '#ea4f36' }, { x: 224, col: '#0eaf9b' }, { x: 386, col: '#f04f78' },
      { x: 66, col: '#91db69' }, { x: 230, col: '#f9c22b' }, { x: 392, col: '#8fd3ff' },
    ];
    refls.forEach((rf, i) => {
      const shimmer = ((frame + i) % 3) * 2;
      const ry = i < 3 ? 127 : 151;
      p(rf.x + shimmer, ry, 28, 2, rf.col);
      p(rf.x + 6 - shimmer, ry + 3, 18, 1, rf.col);
    });
  }

  const drawTree = (tx, ty) => {
    const sway = Math.floor(animTime * 2 + tx) % 2;
    p(tx + 5, ty + 14, 4, 12, '#7a4841');
    p(tx + 6, ty + 14, 1, 12, '#ad7757');
    p(tx + 2, ty + 24, 10, 3, '#3e3546');
    p(tx + sway, ty + 4, 14, 10, '#165a4c');
    p(tx + 2 + sway, ty + 2, 10, 10, '#239063');
    p(tx + 4 + sway, ty, 6, 6, '#91db69');
  };

  const drawLamp = (lx, ly) => {
    p(lx, ly - 22, 2, 22, '#3e3546');
    p(lx - 2, ly - 24, 6, 3, '#2e222f');
    p(lx - 1, ly - 22, 4, 2, isLit ? '#fbff86' : '#c7dcd0');
    if (isLit) {
      for (let dx = -8; dx <= 8; dx += 4) {
        for (let dy = 0; dy < 12; dy += 4) {
          if ((dx + dy) % 8 === 0) p(lx + dx, ly - 18 + dy, 2, 2, '#f9c22b');
        }
      }
    }
  };

  // North Alley Props: Korean Drink Vending Machine, Swaying Trees, Bike Rack & Streetlamp
  p(144, 96, 11, 20, '#2e222f');
  p(145, 97, 9, 18, '#ea4f36');
  p(146, 99, 7, 8, isLit ? '#fbff86' : '#8fd3ff');
  p(147, 101, 2, 2, '#239063'); p(150, 101, 2, 2, '#4d65b4');
  p(146, 110, 7, 3, '#2e222f');
  drawTree(159, 92);

  drawTree(305, 92);
  drawLamp(325, 116);
  p(328, 112, 8, 4, '#9babbf');

  // 5) REALISTIC 6 KOREAN STOREFRONTS (Staggered with breathing alley space)
  const layout = [
    { gx: 12,  gy: 54, gw: 126, gh: 64 },
    { gx: 176, gy: 52, gw: 124, gh: 66 },
    { gx: 338, gy: 54, gw: 128, gh: 64 },
    { gx: 14,  gy: 168, gw: 128, gh: 64 },
    { gx: 178, gy: 166, gw: 126, gh: 66 },
    { gx: 338, gy: 168, gw: 128, gh: 64 },
  ];

  const shopRects = [];
  const list = (stores || []).slice(0, 6);

  list.forEach((st, idx) => {
    const box = layout[idx];
    if (!box) return;
    const { gx, gy, gw, gh } = box;
    const isSelected = st.id === selectedStoreId;
    const isHovered = st.id === hoveredStoreId;

    shopRects.push({
      storeId: st.id,
      x: gx * u,
      y: gy * u,
      w: gw * u,
      h: gh * u,
      anchorX: ((gx + gw / 2) * u) / W,
      anchorY: (gy * u) / H,
    });

    p(gx + 3, gy + 4, gw, gh, '#2e222f');

    if (st.id === 'store-1') {
      p(gx, gy, gw, gh, '#7a4841');
      for (let by = gy + 4; by < gy + gh; by += 4) {
        p(gx, by, gw, 1, '#4d2b32');
        for (let bx = gx + ((by % 8) === 0 ? 0 : 4); bx < gx + gw; bx += 8) p(bx, by - 3, 1, 3, '#4d2b32');
      }
      p(gx - 2, gy, gw + 4, 4, '#3e3546');
      p(gx - 2, gy + 4, gw + 4, 2, '#ea4f36');
      p(gx + 6, gy + 24, 58, 38, '#2e222f');
      for (let sy = 25; sy < 35; sy += 3) p(gx + 8, gy + sy, 54, 1, '#625565');
      p(gx + 14, gy + 44, 12, 12, '#9babbf'); p(gx + 17, gy + 47, 6, 6, '#2e222f');
      p(gx + 40, gy + 44, 12, 12, '#9babbf'); p(gx + 43, gy + 47, 6, 6, '#2e222f');
      p(gx + 20, gy + 46, 26, 3, '#ea4f36'); p(gx + 30, gy + 38, 3, 10, '#f9c22b');
      p(gx + 70, gy + 24, 50, 38, isLit ? '#484a77' : '#323353');
      p(gx + 72, gy + 26, 46, 34, isLit ? '#f79617' : '#3e3546');
      p(gx + 74, gy + 28, 42, 30, '#323353');
      p(gx - 4, gy + 54, 6, 8, '#ea4f36'); p(gx - 3, gy + 57, 4, 2, '#ffffff');
    } else if (st.id === 'store-2') {
      p(gx, gy, gw, gh, '#323353');
      for (let tx = gx + 8; tx < gx + gw; tx += 8) p(tx, gy + 6, 1, gh - 6, '#2e222f');
      p(gx - 2, gy, gw + 4, 5, '#484a77');
      p(gx + gw - 18, gy + 7, 14, 10, '#9babbf');
      p(gx + gw - 15, gy + 9, 6, 6, frame % 2 === 0 ? '#3e3546' : '#625565');
      p(gx - 8, gy + 10, 8, 28, '#2e222f');
      p(gx - 7, gy + 11, 6, 26, '#0eaf9b');
      p(gx - 5, gy + 14, 2, 4, '#fbff86'); p(gx - 5, gy + 21, 2, 4, '#fbff86'); p(gx - 5, gy + 28, 2, 4, '#fbff86');
      p(gx + 6, gy + 24, 66, 32, '#2e222f');
      p(gx + 8, gy + 26, 62, 28, '#1b1626');
      [12, 32, 52].forEach((cx, i) => {
        p(gx + cx, gy + 32, 14, 20, '#3e3546');
        p(gx + cx + 2, gy + 34, 10, 8, (frame + i) % 2 === 0 ? '#8fd3ff' : '#f04f78');
        p(gx + cx + 4, gy + 44, 6, 3, '#f9c22b');
      });
      p(gx + 76, gy + 24, 42, 40, '#2e222f');
      p(gx + 78, gy + 26, 38, 36, '#3e3546');
    } else if (st.id === 'store-3') {
      p(gx, gy, gw, gh, '#e7d5b3');
      p(gx, gy + 44, gw, 20, '#c32454');
      for (let fx = gx + 6; fx < gx + gw - 6; fx += 10) {
        p(fx, gy + 2, 3, 3, (fx + frame) % 2 === 0 ? '#fbff86' : '#f04f78');
      }
      for (let ax = 0; ax < gw; ax += 8) {
        p(gx + ax, gy + 21, 8, 6, (ax / 8) % 2 === 0 ? '#f04f78' : '#e7d5b3');
      }
      p(gx + 8, gy + 30, 64, 28, '#2e222f');
      p(gx + 10, gy + 32, 60, 24, '#3e3546');
      p(gx + 16, gy + 42, 10, 12, '#f04f78');
      p(gx + 32, gy + 40, 10, 14, '#f9c22b');
      p(gx + 48, gy + 42, 10, 12, '#8fd3ff');
      p(gx + 34, gy + 34, 6, 4, frame % 2 === 0 ? '#fbff86' : '#f04f78');
      p(gx + 78, gy + 28, 42, 34, '#45293f');
      p(gx + gw + 2, gy + 50, 8, 12, '#ad7757');
      p(gx + gw + 3, gy + 52, 6, 6, '#2e222f');
    } else if (st.id === 'store-4') {
      p(gx - 3, gy, gw + 6, 5, '#4d2b32');
      p(gx - 1, gy + 5, gw + 2, 4, '#7a4841');
      p(gx, gy + 9, gw, gh - 9, '#ad7757');
      for (let wx = gx + 4; wx < gx + gw; wx += 6) p(wx, gy + 9, 1, gh - 9, '#7a4841');
      for (let ax = 0; ax < gw; ax += 8) {
        p(gx + ax, gy + 22, 8, 6, (ax / 8) % 2 === 0 ? '#239063' : '#e7d5b3');
      }
      p(gx + 8, gy + 30, 64, 26, '#4d2b32');
      p(gx + 10, gy + 32, 60, 22, isLit ? '#f9c22b' : '#fbff86');
      p(gx + 14, gy + 36, 5, 14, '#ea4f36'); p(gx + 20, gy + 36, 5, 14, '#239063'); p(gx + 26, gy + 36, 5, 14, '#4d65b4');
      p(gx + 39, gy + 32, 2, 22, '#4d2b32');
      p(gx + 52, gy + 44, 8, 8, '#2e222f'); p(gx + 52, gy + 42, 2, 2, '#2e222f'); p(gx + 58, gy + 42, 2, 2, '#2e222f');
      p(gx + 78, gy + 30, 42, 32, '#4d2b32');
      p(gx + 80, gy + 32, 38, 28, '#7a4841');
      p(gx - 6, gy + 52, 6, 10, '#239063'); p(gx - 5, gy + 58, 4, 4, '#ad7757');
    } else if (st.id === 'store-5') {
      p(gx, gy, gw, gh, '#2e222f');
      p(gx, gy, gw, 5, '#f9c22b');
      p(gx + 2, gy + 5, 4, gh - 5, '#3e3546');
      p(gx + gw - 6, gy + 5, 4, gh - 5, '#3e3546');
      p(gx + 10, gy + 24, 62, 34, '#f9c22b');
      p(gx + 12, gy + 26, 58, 30, '#1b1626');
      p(gx + 28, gy + 46, 26, 8, '#b33831');
      p(gx + 35, gy + 34, 12, 10, frame % 2 === 0 ? '#f9c22b' : '#fbff86');
      p(gx + 32, gy + 36, 18, 4, '#f79617');
      p(gx + 78, gy + 24, 40, 40, '#6e2727');
      p(gx + 80, gy + 26, 36, 38, '#b33831');
      p(gx + 76, gy + 56, 3, 8, '#f9c22b');
      p(gx + 117, gy + 56, 3, 8, '#f9c22b');
    } else {
      p(gx, gy, gw, gh, '#c7dcd0');
      p(gx - 2, gy + 2, gw + 4, 6, '#4d65b4');
      p(gx - 2, gy + 8, gw + 4, 4, '#239063');
      p(gx - 2, gy + 12, gw + 4, 3, '#f9c22b');
      p(gx + 6, gy + 26, 68, 32, '#323353');
      p(gx + 8, gy + 28, 64, 28, isLit ? '#fbff86' : '#8fd3ff');
      const dCols = ['#ea4f36', '#239063', '#f9c22b', '#4d65b4', '#f04f78'];
      for (let r = 0; r < 2; r++) {
        p(gx + 10, gy + 38 + r * 10, 60, 2, '#3e3546');
        for (let c = 0; c < 6; c++) p(gx + 12 + c * 9, gy + 32 + r * 10, 6, 6, dCols[(c + r) % dCols.length]);
      }
      p(gx + 78, gy + 26, 44, 36, '#8fd3ff');
      p(gx + 99, gy + 26, 2, 36, '#323353');
      p(gx - 7, gy + 48, 6, 14, '#b33831');
      p(gx - 6, gy + 50, 4, 2, '#e7d5b3');
    }

    // Crisp Signboard Plate (maxWidth clamped)
    const sbX = (gx + 6) * u;
    const sbY = (gy + 7) * u;
    const sbW = (gw - 12) * u;
    const sbH = 24;
    ctx.fillStyle = '#2e222f';
    ctx.fillRect(sbX, sbY, sbW, sbH);
    ctx.strokeStyle = st.accent || '#f9c22b';
    ctx.lineWidth = 2;
    ctx.strokeRect(sbX + 1, sbY + 1, sbW - 2, sbH - 2);
    ctx.fillStyle = '#e7d5b3';
    ctx.font = 'bold 13px "Galmuri11", "DungGeunMo", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.shortName || st.name, sbX + sbW / 2, sbY + sbH / 2, sbW - 12);

    // Hi-Bit Boss sprite welcoming at doorway (48x64 crisp integer px centered in doorway)
    if (drawBossFn && st.boss) {
      drawBossFn(ctx, (gx + 82) * u, (gy + 29) * u, 4, st.boss.spriteId, (frame + idx) % 2);
    }

    // Refined Golden Corner Reticle on Hover / Selection
    if (isSelected || isHovered) {
      const col = isSelected ? '#f9c22b' : '#fbff86';
      const pad = 2;
      const len = 10;
      p(gx - pad, gy - pad, len, 2, col); p(gx - pad, gy - pad, 2, len, col);
      p(gx + gw + pad - len, gy - pad, len, 2, col); p(gx + gw + pad - 2, gy - pad, 2, len, col);
      p(gx - pad, gy + gh + pad - 2, len, 2, col); p(gx - pad, gy + gh + pad - len, 2, len, col);
      p(gx + gw + pad - len, gy + gh + pad - 2, len, 2, col); p(gx + gw + pad - 2, gy + gh + pad - len, 2, len, col);
    }
  });

  // South alley streetlamps & trees
  drawTree(152, 198);
  drawLamp(170, 224);
  drawTree(312, 198);
  drawLamp(330, 224);

  // 6) LIVING ANIMATED TRAFFIC & STROLLING PEDESTRIANS ON AVENUE
  const scX = Math.floor((animTime * 46) % (GW + 80)) - 40;
  const scY = 146;
  p(scX + 2, scY + 7, 4, 4, '#2e222f');
  p(scX + 14, scY + 7, 4, 4, '#2e222f');
  p(scX, scY + 1, 8, 6, '#ea4f36');
  p(scX + 8, scY + 4, 10, 4, '#e7d5b3');
  p(scX + 14, scY, 4, 5, '#0eaf9b');
  p(scX + 18, scY + 4, 2, 2, '#fbff86');
  if (isLit) {
    for (let hx = 20; hx < 38; hx += 4) p(scX + hx, scY + 3, 2, 4, '#fbff86');
  }

  const carX = GW - (Math.floor((animTime * 34 + 140) % (GW + 100)) - 50);
  const carY = 128;
  p(carX, carY + 3, 28, 8, '#f79617');
  p(carX + 5, carY, 16, 4, '#f9c22b');
  p(carX + 7, carY + 1, 5, 3, '#8fd3ff');
  p(carX + 14, carY + 1, 5, 3, '#8fd3ff');
  p(carX + 11, carY - 2, 4, 2, '#fbff86');
  p(carX + 4, carY + 9, 5, 4, '#2e222f');
  p(carX + 19, carY + 9, 5, 4, '#2e222f');
  p(carX - 2, carY + 5, 2, 2, '#fbff86');
  p(carX + 28, carY + 5, 2, 2, '#ea4f36');
  if (isLit) {
    for (let hx = -18; hx < -2; hx += 4) p(carX + hx, carY + 4, 2, 4, '#fbff86');
  }

  const peds = [
    { base: 40,  dir: 1,  y: 112, sp: 9,  col: '#f04f78' },
    { base: 290, dir: -1, y: 112, sp: 11, col: '#8fd3ff' },
    { base: 140, dir: 1,  y: 158, sp: 8,  col: '#91db69' },
    { base: 410, dir: -1, y: 158, sp: 10, col: '#f9c22b' },
  ];
  peds.forEach((pd, i) => {
    const px = pd.dir > 0
      ? Math.floor((pd.base + animTime * pd.sp) % GW)
      : GW - Math.floor((pd.base + animTime * pd.sp) % GW);
    const step = (frame + i) % 2;
    p(px, pd.y, 4, 3, '#2e222f');
    p(px + 1, pd.y + 3, 2, 2, '#d7b594');
    p(px, pd.y + 5, 4, 4, pd.col);
    p(px + (step ? 0 : 1), pd.y + 9, 1, 2, '#2e222f');
    p(px + (step ? 3 : 2), pd.y + 9, 1, 2, '#2e222f');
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
  ctx.font = 'bold 12px "Galmuri11", "DungGeunMo", monospace';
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

  // 5) Left: Framed 48x48 Ultra-Dense Boss Portrait (96x96px @ 2px) with pixel frame & corner rivets
  const bossSprite = (store && store.boss && store.boss.spriteId) || 'boss_r';
  fillP(7, 19, 28, 28, '#2e222f');
  fillP(8, 20, 26, 26, '#e7d5b3');
  drawBossPortrait(ctx, 9 * px, 21 * px, 2, bossSprite, frame, isTalking);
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
