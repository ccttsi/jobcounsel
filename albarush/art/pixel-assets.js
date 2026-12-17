import { PALETTE } from './palette.js';
import { isSheetReady, drawSheetTile, isPixelAssetReady, drawPixelAsset } from './sprite-loader.js';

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
 * Shared real-time sky window synced with getSkyPhase(skyMode): dawn / day / sunset / night.
 */
function drawSkyWindow(ctx, x, y, w, h, skyMode = 'auto', frame = 0, sashCol = '#7a4841') {
  const phase = getSkyPhase(skyMode);
  const fr = (rx, ry, rw, rh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(rx), Math.round(ry), Math.round(rw), Math.round(rh));
  };
  fr(x, y, w, h, '#2e222f');
  const ix = x + 3;
  const iy = y + 3;
  const iw = Math.max(4, w - 6);
  const ih = Math.max(4, h - 6);

  if (phase === 'day') {
    fr(ix, iy, iw, ih, '#6ec6ff');
    fr(ix, iy + Math.round(ih * 0.55), iw, Math.round(ih * 0.45), '#9be0ff');
    fr(ix + iw - 12, iy + 4, 8, 8, '#f9c22b');
    fr(ix + iw - 10, iy + 6, 4, 4, '#fbff86');
    const cShift = (frame % 8) < 4 ? 0 : 2;
    fr(ix + 4 + cShift, iy + 8, 12, 4, '#ffffff');
    fr(ix + 6 + cShift, iy + 6, 8, 2, '#ffffff');
  } else if (phase === 'dawn') {
    fr(ix, iy, iw, Math.round(ih * 0.4), '#5e5b99');
    fr(ix, iy + Math.round(ih * 0.4), iw, Math.round(ih * 0.35), '#d97b84');
    fr(ix, iy + Math.round(ih * 0.75), iw, ih - Math.round(ih * 0.75), '#f7c588');
    fr(ix + Math.round(iw * 0.65), iy + ih - 10, 8, 6, '#fbff86');
  } else if (phase === 'sunset') {
    fr(ix, iy, iw, Math.round(ih * 0.38), '#4d3a6e');
    fr(ix, iy + Math.round(ih * 0.38), iw, Math.round(ih * 0.34), '#d95b43');
    fr(ix, iy + Math.round(ih * 0.72), iw, ih - Math.round(ih * 0.72), '#f9a838');
    fr(ix + Math.round(iw * 0.2), iy + ih - 10, 8, 6, '#fbff86');
  } else {
    fr(ix, iy, iw, ih, '#23274d');
    fr(ix + iw - 12, iy + 4, 6, 6, '#fbff86');
    fr(ix + iw - 10, iy + 4, 4, 4, '#23274d');
    fr(ix + 6, iy + 6, 2, 2, frame % 4 === 0 ? '#fbff86' : '#f9c22b');
    fr(ix + Math.round(iw * 0.45), iy + Math.round(ih * 0.3), 2, 2, frame % 4 === 2 ? '#fbff86' : '#8fd3ff');
  }
  fr(ix + Math.round(iw / 2) - 2, iy, 4, ih, sashCol);
  fr(ix, iy + Math.round(ih / 2) - 2, iw, 4, sashCol);
  fr(x - 2, y + h, w + 4, 4, '#ad7757');
}

/**
 * Shared real local-time pixel analog wall clock (reads live Date()).
 */
function drawRealWallClock(ctx, cx, cy, r) {
  const now = new Date();
  const hr = (now.getHours() % 12) + now.getMinutes() / 60;
  const min = now.getMinutes();
  const hrAng = (hr / 12) * Math.PI * 2 - Math.PI / 2;
  const minAng = (min / 60) * Math.PI * 2 - Math.PI / 2;

  ctx.fillStyle = '#2e222f';
  ctx.fillRect(Math.round(cx - r), Math.round(cy - r), Math.round(r * 2), Math.round(r * 2));
  ctx.fillStyle = '#fffdf7';
  ctx.fillRect(Math.round(cx - r + 2), Math.round(cy - r + 2), Math.round(r * 2 - 4), Math.round(r * 2 - 4));

  const drawHand = (ang, len, col) => {
    const steps = Math.max(2, Math.round(len));
    ctx.fillStyle = col;
    for (let i = 0; i <= steps; i++) {
      const px = Math.round(cx + Math.cos(ang) * (len * (i / steps)));
      const py = Math.round(cy + Math.sin(ang) * (len * (i / steps)));
      ctx.fillRect(px - 1, py - 1, 2, 2);
    }
  };
  drawHand(hrAng, Math.max(3, r * 0.45), '#1d313a');
  drawHand(minAng, Math.max(4, r * 0.68), '#ea4f36');
  ctx.fillStyle = '#1d313a';
  ctx.fillRect(Math.round(cx - 1), Math.round(cy - 1), 2, 2);
}

/**
 * Draw a crisp 48x48 ultra-dense semi-realistic Hi-Bit talking boss portrait (Resurrect 64).
 * Total footprint: 48*px x 48*px (use px=2 for 96x96 frames).
 */
export function drawBossPortrait(ctx, x, y, px, spriteId = 'boss_r', frame = 0, talking = false) {
  const r = (gx, gy, w, h, col) => pxRect(ctx, x, y, px, gx, gy, w, h, col);
  const bob = talking && frame % 2 === 1 ? -1 : 0;
  const bgMap = {
    boss_r: ['#ffe8df', '#ffd4c4', '#fff5f0', '#ea4f36'],
    boss_i: ['#dcf5f2', '#bceae5', '#f0fbf9', '#0eaf9b'],
    boss_a: ['#ffe4ee', '#ffc8dc', '#fff5f8', '#f04f78'],
    boss_s: ['#e1f5ea', '#c1ebd5', '#f2fbf6', '#239063'],
    boss_e: ['#fff0d1', '#ffe0a3', '#fffaf0', '#f79617'],
    boss_c: ['#e0ecff', '#c2d8fc', '#f2f7ff', '#4d65b4'],
  };
  const portKey = 'portrait_' + spriteId;
  if (isPixelAssetReady(portKey)) {
    const bg = bgMap[spriteId] || bgMap.boss_r;
    r(0, 0, 48, 48, bg[0]);
    r(2, 2, 44, 44, bg[1]);
    r(4, 4, 40, 40, bg[2]);
    drawPixelAsset(ctx, portKey, x + 2 * px, y + (2 + bob) * px, 44 * px, 44 * px);
    ctx.strokeStyle = bg[3];
    ctx.lineWidth = Math.max(2, px);
    ctx.strokeRect(Math.round(x + px * 0.5), Math.round(y + px * 0.5), Math.round(47 * px), Math.round(47 * px));
    return;
  }

  const mouthOpen = talking && frame % 2 === 1;
  const blink = !talking && frame % 16 === 0;
  const isFemaleBoss = spriteId === 'boss_a' || spriteId === 'boss_s';
  const skin = isFemaleBoss ? '#f7d4b8' : '#e6b892';
  const skinHi = isFemaleBoss ? '#ffebd9' : '#f5d2b0';
  const skinSh = isFemaleBoss ? '#d4a17e' : '#c28e67';
  const skinDeep = '#915f44';
  const ink = '#2d2233';
  const [bgOut, bgMid, bgIn, bgAcc] = bgMap[spriteId] || bgMap.boss_r;
  r(0, 0, 48, 48, ink);
  r(1, 1, 46, 46, bgOut);
  r(3, 3, 42, 42, bgMid);
  r(6, 6, 36, 36, bgIn);
  r(3, 3, 4, 1, bgAcc); r(3, 3, 1, 4, bgAcc);
  r(41, 3, 4, 1, bgAcc); r(44, 3, 1, 4, bgAcc);

  // Back hair for female bosses
  if (spriteId === 'boss_a') {
    r(10, 12 + bob, 28, 20, '#57283c');
    r(11, 13 + bob, 26, 18, '#733852');
  } else if (spriteId === 'boss_s') {
    r(11, 12 + bob, 26, 18, '#6e3f35');
    r(12, 13 + bob, 24, 16, '#8c5346');
  }

  // Sculpted neck
  r(19, 30 + bob, 10, 6, skinSh);
  r(20, 31 + bob, 8, 4, skin);

  // Ears
  r(12, 20 + bob, 3, 5, skinSh);
  r(13, 21 + bob, 1, 3, skin);
  r(33, 20 + bob, 3, 5, skinSh);
  r(34, 21 + bob, 1, 3, skin);

  // Sculpted rounded oval head (stepped corners + selective skinDeep outline)
  r(16, 10 + bob, 16, 1, skinDeep);
  r(14, 11 + bob, 20, 17, skinDeep);
  r(15, 11 + bob, 18, 17, skin);
  r(16, 27 + bob, 16, 3, skinDeep);
  r(17, 27 + bob, 14, 2, skin);
  r(19, 29 + bob, 10, 1, skinSh);
  r(17, 13 + bob, 14, 3, skinHi);
  r(23, 21 + bob, 2, 2, skinSh);

  if (spriteId === 'boss_r') {
    r(7, 35 + bob, 34, 2, ink);
    r(5, 37 + bob, 38, 10, ink);
    r(6, 36 + bob, 36, 11, '#342d3f');
    r(12, 36 + bob, 24, 11, '#ea4f36');
    r(19, 37 + bob, 10, 10, '#2a1f36');
    r(21, 38 + bob, 6, 9, '#59657d');
    r(36, 31 + bob, 5, 16, '#8fa3b3'); r(38, 32 + bob, 2, 14, '#eef7fc'); // chrome wrench on shoulder!
    r(14, 5 + bob, 20, 2, '#221c29');
    r(12, 7 + bob, 24, 6, '#3f384a');
    r(16, 7 + bob, 7, 1, '#6c627d');
    r(12, 11 + bob, 24, 4, '#ea4f36'); r(35, 12 + bob, 4, 3, '#ea4f36');
    r(13, 8 + bob, 9, 5, '#594e5e'); r(26, 8 + bob, 9, 5, '#594e5e');
    r(14, 9 + bob, 7, 3, '#f4b829'); r(27, 9 + bob, 7, 3, '#f4b829');
    r(15, 9 + bob, 3, 1, '#fff3b8'); r(28, 9 + bob, 3, 1, '#fff3b8');
    r(22, 10 + bob, 4, 2, ink);
    r(16, 17 + bob, 5, 2, ink); r(27, 17 + bob, 5, 2, ink);
    r(16, 20 + bob, 4, blink ? 1 : 2, '#fffdf7'); r(28, 20 + bob, 4, blink ? 1 : 2, '#fffdf7');
    r(17, 20 + bob, 2, blink ? 1 : 2, ink); r(29, 20 + bob, 2, blink ? 1 : 2, ink);
    r(19, 26 + bob, 10, mouthOpen ? 3 : 1, ink);
    if (mouthOpen) r(21, 26 + bob, 6, 1, '#fffdf7');
  } else if (spriteId === 'boss_i') {
    r(7, 35 + bob, 34, 2, ink);
    r(5, 37 + bob, 38, 10, ink);
    r(6, 36 + bob, 36, 11, '#dfd3be');
    r(8, 36 + bob, 32, 11, '#fffdf7');
    r(17, 36 + bob, 14, 11, '#2d3352');
    r(22, 40 + bob, 4, 3, '#0eaf9b'); r(23, 41 + bob, 2, 1, '#7ef7c8'); // pixel heart tee
    r(23, 2 + bob, 3, 4, '#36395c'); // ahoge!
    r(14, 5 + bob, 20, 2, '#24253d');
    r(12, 6 + bob, 24, 7, '#36395c');
    r(17, 7 + bob, 6, 1, '#5d68a1'); r(26, 7 + bob, 5, 1, '#5d68a1');
    r(12, 12 + bob, 3, 7, '#36395c'); r(33, 12 + bob, 3, 7, '#36395c');
    r(14, 17 + bob, 9, 6, ink); r(25, 17 + bob, 9, 6, ink); r(23, 19 + bob, 2, 1, ink);
    r(15, 18 + bob, 7, 4, '#b8ecff'); r(26, 18 + bob, 7, 4, '#b8ecff');
    r(16, 18 + bob, 2, 1, '#ffffff'); r(27, 18 + bob, 2, 1, '#ffffff');
    r(18, 19 + bob, 2, blink ? 1 : 2, ink); r(29, 19 + bob, 2, blink ? 1 : 2, ink);
    r(21, 26 + bob, 6, mouthOpen ? 2 : 1, skinDeep);
  } else if (spriteId === 'boss_a') {
    r(8, 35 + bob, 32, 2, ink);
    r(6, 37 + bob, 36, 10, ink);
    r(7, 36 + bob, 34, 11, '#3f344a');
    r(13, 35 + bob, 22, 4, '#f4b829');
    r(26, 38 + bob, 5, 9, '#f4b829'); r(27, 39 + bob, 3, 8, '#ffe694');
    r(9, 4 + bob, 30, 8, '#c42b5c'); r(12, 3 + bob, 22, 4, '#f06285');
    r(31, 6 + bob, 3, 3, '#fff3b8'); // star beret pin
    r(12, 24 + bob, 2, 2, '#f4b829'); r(34, 24 + bob, 2, 2, '#f4b829'); // star earrings
    r(15, 17 + bob, 6, 1, ink); r(27, 17 + bob, 6, 1, ink);
    r(16, 18 + bob, 4, blink ? 1 : 4, '#2b1e3d'); r(28, 18 + bob, 4, blink ? 1 : 4, '#2b1e3d');
    if (!blink) {
      r(16, 18 + bob, 1, 2, '#ffffff'); r(28, 18 + bob, 1, 2, '#ffffff');
      r(17, 21 + bob, 2, 1, '#9b7ec7'); r(29, 21 + bob, 2, 1, '#9b7ec7');
    }
    r(15, 23 + bob, 3, 1, '#f79eb0'); r(30, 23 + bob, 3, 1, '#f79eb0');
    r(21, 26 + bob, 6, mouthOpen ? 2 : 1, '#d65874');
  } else if (spriteId === 'boss_s') {
    r(8, 35 + bob, 32, 2, ink);
    r(6, 37 + bob, 36, 10, ink);
    r(7, 36 + bob, 34, 11, '#2d946b');
    r(15, 36 + bob, 18, 11, '#fffdf7');
    r(21, 40 + bob, 6, 4, '#2d946b'); r(23, 41 + bob, 2, 2, '#98e6a8');
    r(18, 2 + bob, 12, 6, '#6b3b30'); r(20, 3 + bob, 8, 3, '#b87663');
    r(30, 4 + bob, 5, 1, '#f4b829'); // hair-stick
    r(12, 8 + bob, 24, 6, '#8f5243');
    r(17, 9 + bob, 6, 1, '#c48370'); r(26, 9 + bob, 5, 1, '#c48370');
    r(16, 18 + bob, 4, blink ? 1 : 4, '#472a28'); r(28, 18 + bob, 4, blink ? 1 : 4, '#472a28');
    if (!blink) {
      r(16, 18 + bob, 1, 2, '#ffffff'); r(28, 18 + bob, 1, 2, '#ffffff');
      r(17, 21 + bob, 2, 1, '#a67458'); r(29, 21 + bob, 2, 1, '#a67458');
    }
    r(15, 23 + bob, 3, 1, '#f79eb0'); r(30, 23 + bob, 3, 1, '#f79eb0');
    r(20, 26 + bob, 8, mouthOpen ? 2 : 1, '#d65874');
  } else if (spriteId === 'boss_e') {
    r(7, 35 + bob, 34, 2, ink);
    r(5, 37 + bob, 38, 10, ink);
    r(6, 36 + bob, 36, 11, '#292336');
    r(18, 36 + bob, 12, 11, '#fffdf7');
    r(15, 36 + bob, 4, 11, '#4c4669'); r(29, 36 + bob, 4, 11, '#4c4669'); // satin lapels
    r(22, 36 + bob, 4, 11, '#f4b829');
    r(10, 40 + bob, 4, 3, '#ffe694');
    r(14, 5 + bob, 20, 2, ink);
    r(12, 6 + bob, 24, 7, '#292336');
    r(16, 7 + bob, 10, 2, '#a3adc7');
    r(14, 18 + bob, 9, 5, '#f4b829'); r(25, 18 + bob, 9, 5, '#f4b829'); r(23, 19 + bob, 2, 2, '#f4b829');
    r(15, 19 + bob, 7, 3, '#1a1626'); r(26, 19 + bob, 7, 3, '#1a1626');
    if (frame % 4 === 0) {
      r(16, 19 + bob, 3, 1, '#ffe694'); r(27, 19 + bob, 3, 1, '#ffe694');
    }
    r(19, 26 + bob, 10, mouthOpen ? 3 : 1, ink);
    r(20, 26 + bob, 8, 1, '#fffdf7');
  } else {
    r(7, 35 + bob, 34, 2, ink);
    r(5, 37 + bob, 38, 10, ink);
    r(6, 36 + bob, 36, 11, '#eaf5fc');
    r(11, 38 + bob, 26, 9, '#2b3a67'); // tailored navy vest
    r(20, 36 + bob, 8, 6, '#eaf5fc');
    r(22, 36 + bob, 4, 11, '#4664b8'); r(22, 42 + bob, 4, 1, '#e2ebf5'); // silver tie clip
    r(30, 40 + bob, 5, 3, '#fffdf7'); r(31, 41 + bob, 3, 1, '#4664b8');
    r(14, 5 + bob, 20, 2, '#242947');
    r(12, 6 + bob, 24, 7, '#34406b');
    r(18, 8 + bob, 2, 4, '#99d6ff');
    r(14, 18 + bob, 9, 5, '#34406b'); r(25, 18 + bob, 9, 5, '#34406b'); r(23, 19 + bob, 2, 1, '#34406b');
    r(15, 19 + bob, 7, 3, '#cceeff'); r(26, 19 + bob, 7, 3, '#cceeff');
    r(17, 20 + bob, 2, blink ? 1 : 2, ink); r(28, 20 + bob, 2, blink ? 1 : 2, ink);
    r(20, 26 + bob, 8, mouthOpen ? 2 : 1, skinDeep);
  }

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
  if (isPixelAssetReady('locker_bg')) {
    drawPixelAsset(ctx, 'locker_bg', 0, 0, W, H);
    // Subtle warm lamp pulse shimmer
    const pulse = 0.04 + 0.03 * Math.sin(animTime * 2.4);
    ctx.fillStyle = `rgba(255, 240, 180, ${pulse.toFixed(3)})`;
    ctx.fillRect(0, 0, W, Math.round(H * 0.42));
    return;
  }
  const g = Math.max(1, Math.round(W / 180));
  const p = (gx, gy, gw, gh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(gx * g, gy * g, gw * g, gh * g);
  };
  const wallH = 112;

  // 1) Bright sunlit mint-cream studio wall with crisp paneling
  p(0, 0, 180, wallH, '#eef7f2');
  for (let x = 0; x < 180; x += 12) {
    p(x, 0, 1, wallH, '#dcebe3');
    p(x + 1, 0, 1, wallH, '#f8fcf9');
  }
  // Subtle warm sunlit lamp dither glow at top center
  for (let gy = 8; gy < 72; gy += 2) {
    const spread = Math.round(18 + gy * 0.65);
    for (let gx = 90 - spread; gx <= 90 + spread; gx += 4) {
      if (((gx + gy) % 8 === 0) && gy < 56) p(gx, gy, 1, 1, '#fff6d1');
    }
  }
  // Overhead brass-teal pendant lamp
  p(89, 0, 2, 10, '#29404b');
  p(78, 10, 24, 3, '#1d313a');
  p(80, 11, 20, 2, '#45b5aa');
  p(82, 13, 16, 2, '#f9c22b');
  p(84, 15, 12, 1, '#fbff86');

  // Lower warm white-oak wainscoting & baseboard molding
  p(0, 86, 180, 3, '#c9b08e');
  p(0, 89, 180, 21, '#f5e8d3');
  for (let x = 4; x < 180; x += 16) {
    p(x, 91, 12, 16, '#e8d5b7');
    p(x + 1, 92, 10, 1, '#fffaf0');
  }
  p(0, 109, 180, 3, '#a87d4f');

  // 2) Left bright teal-mint staff locker (2px fine detail)
  p(10, 22, 38, 90, '#1d313a');
  p(11, 23, 36, 88, '#21857b');
  p(12, 24, 34, 86, '#38b2a6');
  p(12, 24, 2, 86, '#5cd4c8'); // left bevel highlight
  p(44, 24, 2, 86, '#1f6f67'); // right bevel shadow
  // Recessed louvers
  for (let i = 0; i < 5; i++) {
    p(17, 30 + i * 4, 24, 2, '#1d313a');
    p(17, 32 + i * 4, 24, 1, '#7ef7c8');
  }
  // Nameplate & handle & padlock
  p(21, 54, 16, 5, '#fffdf7');
  p(22, 55, 14, 3, '#1d313a');
  p(24, 56, 10, 1, '#f9c22b');
  p(40, 66, 3, 10, '#1d313a');
  p(41, 67, 2, 8, '#f9c22b');
  // Cap resting on top of locker
  p(16, 17, 16, 5, '#ea4f36');
  p(18, 16, 12, 2, '#fb6b1d');
  p(28, 20, 8, 2, '#b33831');

  // 3) Right analog pixel wall clock + shift bulletin board
  p(138, 16, 26, 26, '#1d313a');
  p(139, 17, 24, 24, '#f4b829');
  p(141, 19, 20, 20, '#fffdf7');
  // 4 cardinal ticks
  p(150, 20, 2, 2, '#1d313a');
  p(150, 36, 2, 2, '#1d313a');
  p(142, 28, 2, 2, '#1d313a');
  p(158, 28, 2, 2, '#1d313a');
  // Real local-time hands
  const now = new Date();
  const hrAng = (((now.getHours() % 12) + now.getMinutes() / 60) / 12) * Math.PI * 2 - Math.PI / 2;
  const minAng = (now.getMinutes() / 60) * Math.PI * 2 - Math.PI / 2;
  for (let i = 0; i <= 4; i++) {
    p(150 + Math.round(Math.cos(hrAng) * i), 28 + Math.round(Math.sin(hrAng) * i), 2, 2, '#1d313a');
  }
  for (let i = 0; i <= 6; i++) {
    p(150 + Math.round(Math.cos(minAng) * i), 28 + Math.round(Math.sin(minAng) * i), 2, 2, '#ea4f36');
  }

  // Warm honey cork shift memo board
  p(132, 48, 38, 30, '#1d313a');
  p(133, 49, 36, 28, '#c98c58');
  p(135, 51, 32, 24, '#e8be8a');
  // Pinned memos with red/blue pins
  p(138, 54, 10, 12, '#fffdf7');
  p(142, 53, 2, 2, '#ea4f36');
  p(139, 57, 7, 1, '#5b747e');
  p(139, 60, 6, 1, '#5b747e');
  p(151, 56, 12, 11, '#fff1a8');
  p(156, 55, 2, 2, '#2d8fd5');
  p(153, 59, 8, 1, '#8d5b3e');
  p(153, 62, 6, 1, '#8d5b3e');

  // 4) Bright sunlit honey-oak hardwood plank floor
  p(0, wallH, 180, 180 - wallH, '#d6ae7b');
  const plankRows = [112, 120, 129, 139, 150, 162, 175];
  const plankTones = ['#e2bc8b', '#d6ae7b', '#ebc798', '#cfa46f'];
  for (let rIdx = 0; rIdx < plankRows.length; rIdx++) {
    const y0 = plankRows[rIdx];
    const y1 = rIdx + 1 < plankRows.length ? plankRows[rIdx + 1] : 180;
    const h = y1 - y0;
    p(0, y0, 180, h, plankTones[rIdx % plankTones.length]);
    p(0, y0, 180, 1, '#a87d4f'); // plank horizontal seam
    const offset = (rIdx % 2) * 22;
    for (let x = offset; x < 180; x += 44) {
      p(x, y0, 1, h, '#a87d4f'); // plank vertical joint
      p(x + 2, y0 + 2, 12, 1, '#f2d6ae'); // warm wood grain highlight
    }
  }
  // Soft wall-to-floor contact strip
  p(0, wallH, 180, 2, '#9e7448');
}

/**
 * 6 genuinely distinct store interior architectures (Resurrect 64 palette, 4px integer pixel grid).
 * Zero blurry rgba spotlights, zero anti-aliased arcs. Each store has its own spatial identity.
 */
export function drawStoreInterior(ctx, W, H, store, animTime = 0, skyMode = 'auto') {
  ctx.imageSmoothingEnabled = false;
  const sid = (store && store.id) || 'store-1';
  const accent = (store && store.accent) || '#ea4f36';
  const interiorKey = 'interior_' + sid.replace('-', '_');
  if (isPixelAssetReady(interiorKey)) {
    drawPixelAsset(ctx, interiorKey, 0, 0, W, H);
    // Subtle warm store atmosphere tint + crisp dark floor vignette for high readability
    const phase = getSkyPhase(skyMode);
    if (phase === 'night') {
      ctx.fillStyle = 'rgba(18, 22, 46, 0.08)';
      ctx.fillRect(0, 0, W, H);
    }
    return;
  }
  const wallH = Math.round(H * 0.27);
  const frame = Math.floor(animTime * 4);
  const fr = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // Base bright sunlit wall & floor (never dark purple-black)
  const defaultWalls = {
    'store-1': '#f7efe0',
    'store-2': '#dff4f3',
    'store-3': '#fff1f5',
    'store-4': '#fdf6e7',
    'store-5': '#fcf5e6',
    'store-6': '#f4f9fc',
  };
  const defaultFloors = {
    'store-1': '#e3e8eb',
    'store-2': '#f2d8a7',
    'store-3': '#f9e8d2',
    'store-4': '#e6bc8a',
    'store-5': '#fffdf7',
    'store-6': '#e6f2fa',
  };
  fr(0, 0, W, wallH, (store && store.wallColor) || defaultWalls[sid] || '#f7efe0');
  fr(0, wallH + 4, W, H - wallH - 4, (store && store.floorColor) || defaultFloors[sid] || '#e3e8eb');

  if (sid === 'store-1') {
    // 1. 번개 바이크 & 캠핑 기어샵 — Principle #9: 70% quiet matte floor, 30% focal detail
    for (let gx = 0; gx < W; gx += 64) fr(gx, wallH + 4, 2, H - wallH, PALETTE.floorGridSubtle);
    for (let gy = wallH + 4; gy < H; gy += 64) fr(0, gy, W, 2, PALETTE.floorGridSubtle);
    // Left bright silver-sky corrugated rolling shutter door
    fr(16, 12, 88, wallH - 16, '#c7d9e3');
    for (let sy = 16; sy < wallH - 8; sy += 8) fr(18, sy, 84, 3, '#9eb6c4');
    fr(52, wallH - 14, 16, 4, '#f9c22b'); // shutter handle
    // Center-left coral-cream tool pegboard with pixel wrenches & helmet
    fr(116, 14, 68, wallH - 22, '#ea4f36');
    fr(119, 17, 62, wallH - 28, '#ffe6dc');
    fr(125, 22, 6, 26, '#6e8494'); fr(123, 20, 10, 6, '#9cb2c2'); // wrench 1
    fr(141, 20, 6, 30, '#6e8494'); fr(139, 18, 10, 6, '#9cb2c2'); // wrench 2
    fr(157, 24, 18, 16, '#ea4f36'); fr(161, 28, 10, 6, '#fbff86'); // helmet
    // Right checkered racing banner
    for (let cx = 0; cx < 8; cx++) {
      for (let cy = 0; cy < 3; cy++) {
        fr(W - 144 + cx * 8, 16 + cy * 8, 8, 8, (cx + cy) % 2 === 0 ? '#fffdf7' : '#29404b');
      }
    }
    // Yellow-charcoal hazard curb along wall base
    for (let x = 0; x < W; x += 24) {
      fr(x, wallH - 6, 12, 8, '#f9c22b');
      fr(x + 12, wallH - 6, 12, 8, '#29404b');
    }
    // Bright lush emerald camping turf mat under right camping bay
    fr(Math.round(W * 0.67), Math.round(H * 0.36), Math.round(W * 0.28), Math.round(H * 0.42), '#2e9960');
    fr(Math.round(W * 0.68), Math.round(H * 0.38), Math.round(W * 0.26), Math.round(H * 0.38), '#5fd18d');
    // Workshop anti-slip center rubber runner connecting entrance to repair bay
    const runX = Math.round(W * 0.41);
    const runW = Math.round(W * 0.18);
    fr(runX, Math.round(H * 0.62), runW, H - Math.round(H * 0.62) - 14, '#c7d3da');
    fr(runX + 4, Math.round(H * 0.62) + 4, runW - 8, H - Math.round(H * 0.62) - 22, '#d5e0e6');
    for (let ry = Math.round(H * 0.65); ry < H - 22; ry += 12) {
      fr(runX + 10, ry, runW - 20, 2, '#b3c3cc');
    }
  } else if (sid === 'store-2') {
    // 2. 심야 보드게임 & 고전 오락 연구실 — Cozy honey-maple floor + grounded retro lounge carpet
    for (let gx = 0; gx < W; gx += 64) fr(gx, wallH + 4, 2, H - wallH, PALETTE.floorGridSubtle);
    for (let gy = wallH + 4; gy < H; gy += 64) fr(0, gy, W, 2, PALETTE.floorGridSubtle);
    // Calm matte seafoam-sage arcade & board-game lounge center carpet
    const rx = Math.round(W * 0.22), ry = Math.round(H * 0.36), rw = Math.round(W * 0.56), rh = Math.round(H * 0.50);
    fr(rx - 4, ry - 4, rw + 8, rh + 8, '#2c6b74');
    fr(rx, ry, rw, rh, '#d6ece5');
    fr(rx + 6, ry + 6, rw - 12, rh - 12, '#e3f3ee');
    fr(rx + 6, ry + 6, 8, 8, '#9ec9be');
    fr(rx + rw - 14, ry + 6, 8, 8, '#9ec9be');
    fr(rx + 6, ry + rh - 14, 8, 8, '#9ec9be');
    fr(rx + rw - 14, ry + rh - 14, 8, 8, '#9ec9be');
    // Entrance pathway runner connecting bottom door to lounge carpet
    const ex = Math.round(W * 0.44), ew = Math.round(W * 0.12);
    fr(ex - 2, ry + rh + 4, ew + 4, H - (ry + rh + 4) - 14, '#2c6b74');
    fr(ex, ry + rh + 4, ew, H - (ry + rh + 4) - 14, '#d6ece5');
    // Soft vertical mint-cream wall paneling
    for (let wx = 0; wx < W; wx += 24) fr(wx, 0, 2, wallH, '#c9eae8');
    // 3 Colorful Retro-Pastel Animated CRT Arcade Cabinets along back wall (cleanly spaced from right window)
    const cabXs = [20, 68, W - 134];
    const cabMarquees = ['#0eaf9b', '#f04f78', '#f79617'];
    cabXs.forEach((cx, idx) => {
      fr(cx, 12, 38, wallH - 12, '#395770');
      fr(cx + 2, 14, 34, 8, cabMarquees[idx % 3]); // vibrant marquee
      const flick = (frame + idx) % 2 === 0;
      fr(cx + 5, 25, 28, 22, '#243a4d'); // CRT bezel
      fr(cx + 7, 27, 24, 18, flick ? '#8fd3ff' : '#7ef7c8'); // bright glowing screen
      fr(cx + 11, 31 + (flick ? 0 : 4), 6, 4, '#fbff86'); // pixel sprite
      fr(cx + 19, 35, 6, 4, '#ea4f36');
      fr(cx + 8, 52, 6, 6, '#f9c22b'); // joystick
      fr(cx + 20, 54, 4, 4, '#ea4f36');
      fr(cx + 26, 54, 4, 4, '#91db69');
    });
    // Real-time synced skyline window right-far (completely unobstructed!)
    drawSkyWindow(ctx, W - 68, 16, 50, wallH - 26, skyMode, frame, '#8d5b3e');
  } else if (sid === 'store-3') {
    // 3. 네온 굿즈 & 커스텀 스튜디오 — Bright Seongsu Pastel Pop Art Atelier
    // Bright warm birch studio floorboards
    for (let y = wallH + 4; y < H; y += 20) fr(0, y, W, 2, '#e6cea8');
    // Playful pastel rose & lavender checkered center atelier rug
    const rx = Math.round(W * 0.24), ry = Math.round(H * 0.36), rw = Math.round(W * 0.52), rh = Math.round(H * 0.52);
    fr(rx - 4, ry - 4, rw + 8, rh + 8, '#f04f78');
    const rt = 16;
    for (let x = rx; x < rx + rw; x += rt) {
      for (let y = ry; y < ry + rh; y += rt) {
        const even = (((x - rx) / rt + (y - ry) / rt) | 0) % 2 === 0;
        fr(x, y, Math.min(rt, rx + rw - x), Math.min(rt, ry + rh - y), even ? '#ffd6e5' : '#e8ddff');
      }
    }
    // Ivory-rose entrance runner connecting bottom door to center atelier rug
    const ex3 = Math.round(W * 0.44), ew3 = Math.round(W * 0.12);
    fr(ex3 - 2, ry + rh + 4, ew3 + 4, H - (ry + rh + 4) - 14, '#f04f78');
    fr(ex3, ry + rh + 4, ew3, H - (ry + rh + 4) - 14, '#fff4f8');
    // Wall framed pop-art print gallery (left)
    const pCols = ['#f04f78', '#f9c22b', '#5ec4ff', '#5fd18d'];
    pCols.forEach((col, i) => {
      const px = 22 + i * 32;
      fr(px, 16, 24, 32, '#1d313a');
      fr(px + 2, 18, 20, 28, '#fffdf7');
      fr(px + 4, 20, 16, 24, col);
      fr(px + 8, 26, 8, 8, '#ffffff');
    });
    // Pulsing bright gold star & coral heart on right wall
    const starCol = frame % 2 === 0 ? '#f9c22b' : '#f79617';
    const heartCol = frame % 2 === 0 ? '#f04f78' : '#ea4f36';
    const sx = W - 120;
    fr(sx + 8, 16, 4, 24, starCol); fr(sx, 24, 20, 4, starCol); fr(sx + 4, 20, 12, 12, starCol);
    const hx = W - 76;
    fr(hx, 20, 8, 8, heartCol); fr(hx + 12, 20, 8, 8, heartCol);
    fr(hx, 24, 20, 8, heartCol); fr(hx + 4, 32, 12, 4, heartCol); fr(hx + 8, 36, 4, 4, heartCol);
  } else if (sid === 'store-4') {
    // 4. 포근한 동네 북&펫 라운지 — Warm Sunlit Botanical Book & Pet Cafe
    // Warm golden-honey wood-plank floor
    for (let y = wallH + 4; y < H; y += 16) {
      fr(0, y, W, 16, ((y - wallH) / 16) % 2 === 0 ? '#e6bc8a' : '#dba972');
      fr(0, y, W, 2, '#c28d57');
    }
    // Lush botanical mint-sage cozy center reading rug
    const rx = Math.round(W * 0.28), ry = Math.round(H * 0.36), rw = Math.round(W * 0.44), rh = Math.round(H * 0.48);
    fr(rx - 4, ry - 4, rw + 8, rh + 8, '#fffdf7');
    fr(rx, ry, rw, rh, '#4fb887');
    fr(rx + 8, ry + 8, rw - 16, rh - 16, '#8de0b6');
    // Warm woven entryway runner from entrance door up to reading rug
    const ex4 = Math.round(W * 0.44), ew4 = Math.round(W * 0.12);
    fr(ex4 - 2, ry + rh + 4, ew4 + 4, H - (ry + rh + 4) - 14, '#fffdf7');
    fr(ex4, ry + rh + 4, ew4, H - (ry + rh + 4) - 14, '#6fc99e');
    // Left large real-time synced bay window + dithered golden sunbeam patch
    drawSkyWindow(ctx, 20, 12, 84, wallH - 20, skyMode, frame, '#a66d46');
    const lightCol = getSkyPhase(skyMode) === 'night' ? '#bae6ff' : '#fff3b0';
    for (let dx = 24; dx < 120; dx += 12) {
      for (let dy = wallH + 12; dy < wallH + 72; dy += 12) {
        if (((dx + dy) / 12) % 2 === 0) fr(dx, dy, 4, 4, lightCol);
      }
    }
    // Right floor-to-ceiling warm honey-oak bookcase
    fr(W - 140, 12, 120, wallH - 14, '#c98c58');
    fr(W - 136, 16, 112, wallH - 22, '#fff6e5');
    const bCols = ['#ea4f36', '#f9c22b', '#239063', '#5ec4ff', '#f04f78', '#9d87d4'];
    for (let row = 0; row < 2; row++) {
      fr(W - 136, 42 + row * 32, 112, 4, '#b57845');
      for (let b = 0; b < 11; b++) {
        fr(W - 132 + b * 10, 22 + row * 32, 7, 20, bCols[(b + row * 3) % bCols.length]);
      }
    }
    // Potted trailing plant beside window
    fr(114, wallH - 22, 18, 18, '#d48252');
    fr(110, wallH - 38, 26, 18, '#239063');
    fr(116, wallH - 44, 14, 10, '#7ef7c8');
  } else if (sid === 'store-5') {
    // 5. 한정판 팝업 & 빈티지 경매샵 — Radiant Champagne-Gold Boutique Pop-Up Hall
    // Bright pearl & alabaster checkerboard terrazzo tiles
    const t = 24;
    for (let gx = 0; gx < W; gx += t) {
      for (let gy = wallH + 4; gy < H; gy += t) {
        fr(gx, gy, t, t, (((gx / t + gy / t) | 0) % 2 === 0) ? '#fffdf7' : '#efe5d3');
      }
    }
    // Vibrant scarlet-coral red carpet runner down the center + gold stanchion posts
    const rpx = Math.round(W * 0.38), rpw = Math.round(W * 0.24);
    fr(rpx - 4, wallH + 4, rpw + 8, H - wallH - 4, '#f9c22b');
    fr(rpx, wallH + 4, rpw, H - wallH - 4, '#e84a4a');
    fr(rpx + 8, wallH + 4, rpw - 16, H - wallH - 4, '#d63636');
    // Gold stanchion posts along runway
    for (let py = wallH + 34; py < H - 30; py += 68) {
      fr(rpx - 14, py, 8, 16, '#f9c22b');
      fr(rpx + rpw + 6, py, 8, 16, '#f9c22b');
    }
    // Left & right lively coral-crimson boutique drapes on wall
    fr(0, 0, 56, wallH, '#d94646');
    fr(12, 0, 10, wallH, '#f26b6b');
    fr(34, 0, 10, wallH, '#f26b6b');
    fr(W - 56, 0, 56, wallH, '#d94646');
    fr(W - 44, 0, 10, wallH, '#f26b6b');
    fr(W - 22, 0, 10, wallH, '#f26b6b');
    // Sleek golden LED bid-ticker strip on upper wall
    fr(66, wallH - 22, W - 132, 14, '#293c47');
    const offset = (frame * 8) % 24;
    for (let lx = 74 + offset; lx < W - 78; lx += 24) {
      fr(lx, wallH - 18, 12, 6, '#fbff86');
    }
  } else {
    // 6. 24시 만능 편의·문서/복사 창구 — Crisp Daylight 24H Convenience & Print Hub
    // Bright sky-mint & white clean checkerboard tiles
    const t = 24;
    for (let gx = 0; gx < W; gx += t) {
      for (let gy = wallH + 4; gy < H; gy += t) {
        fr(gx, gy, t, t, (((gx / t + gy / t) | 0) % 2 === 0) ? '#f7fbfe' : '#e4f0fa');
      }
    }
    // Crisp 24H convenience-store aisle runner guiding from entrance to POS & shelves
    const ax6 = Math.round(W * 0.36), aw6 = Math.round(W * 0.28);
    fr(ax6 - 2, Math.round(H * 0.42), aw6 + 4, H - Math.round(H * 0.42) - 14, '#a8c7de');
    fr(ax6, Math.round(H * 0.42) + 2, aw6, H - Math.round(H * 0.42) - 18, '#d4e9f7');
    fr(ax6 + 8, Math.round(H * 0.42) + 8, aw6 - 16, H - Math.round(H * 0.42) - 30, '#e6f3fc');
    // Iconic vibrant 24H tri-color fascia band across top wall
    fr(0, 4, W, 8, '#4d65b4');
    fr(0, 12, W, 6, '#18a999');
    fr(0, 18, W, 4, '#f9c22b');
    // Left & right bright glass beverage wall chillers
    const chXs = [18, W - 136];
    chXs.forEach((cx) => {
      fr(cx, 28, 116, wallH - 30, '#2c4a6b');
      fr(cx + 4, 32, 108, wallH - 38, '#d2f0ff');
      const dCols = ['#ea4f36', '#f9c22b', '#18a999', '#4d65b4', '#f04f78', '#9d87d4'];
      for (let r = 0; r < 2; r++) {
        fr(cx + 4, 52 + r * 24, 108, 4, '#7d9db8');
        for (let c = 0; c < 8; c++) {
          fr(cx + 8 + c * 13, 38 + r * 24, 9, 14, dCols[(c + r * 2) % dCols.length]);
        }
      }
    });
    // Crisp 24H real-time wall clock left-center
    drawRealWallClock(ctx, 160, 46, 13);
  }

  // Wall-to-floor crisp baseboard + subtle ambient-occlusion shadow strip
  fr(0, wallH, W, 4, '#29404b');
  fr(0, wallH + 4, W, 6, 'rgba(29, 49, 58, 0.10)');

  // Warm diagonal sunlit light beams + gently drifting pixel dust motes (day/dawn/sunset)
  const skyPh = getSkyPhase(skyMode);
  if (skyPh !== 'night') {
    const beamCol = skyPh === 'sunset' ? 'rgba(255, 224, 150, 0.14)' : 'rgba(255, 252, 224, 0.18)';
    ctx.fillStyle = beamCol;
    for (let bi = 0; bi < 3; bi++) {
      const bx0 = Math.round(W * (0.14 + bi * 0.30));
      for (let step = 0; step < 12; step++) {
        fr(bx0 + step * 5, wallH + 6 + step * 10, 26, 10, beamCol);
      }
    }
    // Floating pixel dust motes
    for (let mi = 0; mi < 6; mi++) {
      const mx = Math.round(((mi * 107 + animTime * 10) % (W - 40)) + 20);
      const my = Math.round(wallH + 22 + ((mi * 37 + Math.sin(animTime * 2 + mi) * 8) % Math.max(40, H - wallH - 50)));
      fr(mx, my, 3, 3, 'rgba(255, 255, 240, 0.65)');
    }
  }

  // Storefront entrance threshold mat at bottom-center (where walking NPC customers enter & exit!)
  const dw = 76;
  const dx = Math.round((W - dw) / 2);
  fr(dx - 4, H - 14, dw + 8, 14, '#29404b');
  fr(dx, H - 12, dw, 12, '#fffdf7');
  fr(dx + 4, H - 10, dw - 8, 8, accent);
  fr(dx + 10, H - 8, dw - 20, 4, 'rgba(255, 253, 247, 0.45)');

  // Top-center bright ivory store sign banner (skip on zoomed mobile stage <= 440px)
  if (W > 440) {
    const sw = Math.round(W * 0.38);
    const sx = Math.round((W - sw) / 2);
    fr(sx + 3, 13, sw, 34, 'rgba(29, 49, 58, 0.22)');
    fr(sx, 10, sw, 34, '#fffdf7');
    fr(sx, 10, sw, 3, accent);
    fr(sx, 41, sw, 3, accent);
    fr(sx, 10, 3, 34, accent);
    fr(sx + sw - 3, 10, 3, 34, accent);
    ctx.fillStyle = '#1d313a';
    ctx.font = 'bold 16px "DungGeunMo", "Galmuri14", "Galmuri11", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(store ? store.shortName : 'ALBARUSH', Math.round(W * 0.5), 27, sw - 16);
  }

  // Real CC0 Kenney RPG Urban Pack & Tiny Town perimeter accents (keeps 70% center floor calm!)
  if (isSheetReady('rpg_urban') && isSheetReady('tiny_town')) {
    const doorTile = sid === 'store-4' || sid === 'store-5' ? ['tiny_town', 1, 7] : ['rpg_urban', 15, 10];
    drawSheetTile(ctx, doorTile[0], doorTile[1], doorTile[2], Math.round(W / 2 - 14), H - 26, 28, 24);
    drawSheetTile(ctx, 'tiny_town', 4, 1, 8, wallH + 6, 26, 26);
    drawSheetTile(ctx, 'rpg_urban', 22, 8, W - 34, wallH + 6, 24, 24);
    drawSheetTile(ctx, 'rpg_urban', 22, 9, W - 34, wallH + 20, 24, 18);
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
  const artScale = zw >= 150 ? 1.45 : (zw >= 130 ? 1.25 : 1.12);
  const fr = (x, y, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // Grounded 2.5D architectural floor bay mat + soft contact shadow
  const bayH = Math.max(44, zh - 30);
  fr(zx + 6, zy + 6, zw - 12, bayH, 'rgba(20, 24, 34, 0.22)');
  fr(zx + 4, zy + 4, zw - 8, bayH - 2, 'rgba(255, 251, 242, 0.26)');
  ctx.strokeStyle = isFocused ? 'rgba(244, 184, 41, 0.85)' : 'rgba(255, 253, 247, 0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(Math.round(zx + 5), Math.round(zy + 5), Math.round(zw - 10), Math.round(bayH - 4));

  if (isFocused || isQueued) {
    const pulse = Math.floor(animTime * 6) % 2 === 0;
    const brCol = isFocused ? (pulse ? '#f4b829' : '#ea4f36') : '#18a999';
    const bl = 12;
    // Pulsing floor corner brackets around the 2.5D furniture bay
    fr(zx + 2, zy + 2, bl, 3, brCol); fr(zx + 2, zy + 2, 3, bl, brCol);
    fr(zx + zw - bl - 2, zy + 2, bl, 3, brCol); fr(zx + zw - 5, zy + 2, 3, bl, brCol);
    fr(zx + 2, zy + bayH + 1, bl, 3, brCol); fr(zx + 2, zy + bayH + 4 - bl, 3, bl, brCol);
    fr(zx + zw - bl - 2, zy + bayH + 1, bl, 3, brCol); fr(zx + zw - 5, zy + bayH + 4 - bl, 3, bl, brCol);
  }

  // When Hi-Bit illustrated store interior is loaded, keep the lush interior unobstructed
  if (isPixelAssetReady('interior_' + String(storeId || '').replace('-', '_'))) {
    return;
  }

  // Scale all 24 bespoke 16-bit workstations cleanly (~1.45x on desktop = 2.1x area!)
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, zy + 10);
  ctx.scale(artScale, artScale);
  ctx.translate(-cx, -topY);
  // Crisp grounded furniture shadow inside scaled frame
  fr(cx - 46, topY + 26, 92, 12, 'rgba(24, 38, 48, 0.20)');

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
      // Bright teal-navy rental desk + stacked colorful game boxes
      fr(cx - 44, topY + 12, 88, 22, '#3f6085');
      fr(cx - 44, topY + 12, 88, 4, '#18a999');
      fr(cx - 30, topY + 4, 22, 8, '#f04f78');
      fr(cx - 2, topY + 4, 22, 8, '#f9c22b');
      fr(cx + 24, topY + 6, 14, 6, '#8fd3ff');
    }
  } else if (storeId === 'store-3') {
    if (zoneId === 'work') {
      // Heat-press badge studio machine with blinking status LED
      fr(cx - 36, topY + 12, 72, 22, '#7b8c9e');
      fr(cx - 28, topY + 4, 56, 10, '#f04f78');
      fr(cx - 20, topY + 18, 28, 10, '#fffdf7'); // tote bag
      fr(cx + 16, topY + 18, 10, 8, frame % 2 === 0 ? '#5fd18d' : '#f9c22b');
    } else if (zoneId === 'hall') {
      // Illuminated glass merch showcase with plushies & keyrings
      fr(cx - 44, topY + 4, 88, 30, '#8fd3ff');
      fr(cx - 40, topY + 8, 80, 22, '#fff3f8');
      fr(cx - 32, topY + 12, 16, 14, '#f04f78');
      fr(cx - 8, topY + 12, 16, 14, '#f9c22b');
      fr(cx + 16, topY + 12, 16, 14, '#5fd18d');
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
  ctx.restore();
}

export const drawZoneProp = drawZoneStation;

/**
 * 16-bit Living Pixel NPC Customer Sprite (6 distinct neighborhood regulars) with
 * floating pixel speech bubble (patience dot), happy heart, or grumpy sweat-puff!
 */
export function drawCustomerSprite(ctx, x, y, px = 3, variantIdx = 0, frame = 0, mood = 'waiting', patienceRatio = 1, orderText = '') {
  const idx12 = Math.abs(variantIdx) % 12;
  const u = Math.max(1, px * 0.5);
  const ink = '#2a1f36';
  const impatient = mood === 'waiting' && patienceRatio <= 0.28;
  const bob = impatient
    ? (Math.abs(frame) % 2 === 0 ? -1 : 0)
    : (Math.abs(frame) % 4 === 1 || Math.abs(frame) % 4 === 3 ? -1 : 0);

  // Real CC0 Kenney 16x16 Modern Urban Pedestrians (rpg_urban.png col 24, 6 outfits x 3-frame walk)
  if (isSheetReady('rpg_urban')) {
    const sz = Math.round(18 * u);
    const dx = Math.round(x);
    const dy = Math.round(y + 4 * u + bob * u);
    ctx.fillStyle = 'rgba(28, 34, 48, 0.28)';
    ctx.fillRect(Math.round(x + 2 * u), Math.round(y + 21 * u), Math.round(14 * u), Math.round(3 * u));
    const urbanIdx = idx12 % 6;
    const walkStep = Math.abs(frame) % 3;
    drawSheetTile(ctx, 'rpg_urban', 24, urbanIdx * 3 + walkStep, dx, dy, sz, sz, idx12 >= 6);
    if (mood === 'waiting') {
      if (impatient) {
        const pulse = frame % 2 === 0 ? 1 : 0;
        ctx.fillStyle = '#ea4f36';
        ctx.fillRect(Math.round(x + 15 * u), Math.round(y + (4 - pulse) * u), 5, 2);
        ctx.fillRect(Math.round(x + 16.5 * u), Math.round(y + (2.5 - pulse) * u), 2, 5);
      } else if (patienceRatio <= 0.65) {
        ctx.fillStyle = '#4dc9ff';
        ctx.fillRect(Math.round(x + 15 * u), Math.round(y + (5 + (frame % 3)) * u), 3, 5);
      }
      const hasTxt = Boolean(orderText);
      const bw = hasTxt ? Math.max(50, Math.round(orderText.length * 11 + 14)) : Math.round(18 * u);
      const bh = hasTxt ? 20 : Math.round(11 * u);
      const bx = Math.round(x + 9 * u - bw / 2);
      const by = Math.round(y - bh - 2 + bob * u);
      ctx.fillStyle = ink;
      ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = impatient ? '#ffe2dc' : hasTxt ? '#fff4b8' : '#ffffff';
      ctx.fillRect(bx, by, bw, bh);
      const tx = Math.round(x + 8 * u);
      ctx.fillStyle = ink;
      ctx.fillRect(tx - 1, by + bh + 1, 6, 3);
      ctx.fillStyle = impatient ? '#ffe2dc' : hasTxt ? '#fff4b8' : '#ffffff';
      ctx.fillRect(tx, by + bh, 4, 2);
      const pCol = patienceRatio > 0.55 ? '#0f766e' : patienceRatio > 0.28 ? '#d98200' : '#c43b24';
      const fillW = Math.max(2, Math.round((bw - 4) * Math.max(0, Math.min(1, patienceRatio))));
      ctx.fillStyle = '#dce8e2';
      ctx.fillRect(bx + 2, by + bh - 4, bw - 4, 3);
      ctx.fillStyle = pCol;
      ctx.fillRect(bx + 2, by + bh - 4, fillW, 3);
      if (hasTxt) {
        ctx.fillStyle = '#1d313a';
        ctx.font = '11px "DungGeunMo", "Galmuri14", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(orderText, bx + bw / 2, by + Math.round((bh - 3) / 2), bw - 6);
      } else {
        for (let d = 0; d < 3; d++) {
          ctx.fillStyle = ((frame + d) % 3 === 0) ? pCol : '#4a6470';
          ctx.fillRect(bx + 5 + d * Math.round(4 * u), by + 3, Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
        }
      }
    } else if (mood === 'happy') {
      const hx = Math.round(x + 5 * u);
      const hy = Math.round(y - 6 * u - (frame % 4) + bob * u);
      ctx.fillStyle = '#f04f78';
      ctx.fillRect(hx, hy, 4, 4); ctx.fillRect(hx + 6, hy, 4, 4);
      ctx.fillRect(hx, hy + 2, 10, 4); ctx.fillRect(hx + 2, hy + 6, 6, 2); ctx.fillRect(hx + 4, hy + 8, 2, 2);
    } else if (mood === 'angry') {
      const ax = Math.round(x + 5 * u);
      const ay = Math.round(y - 6 * u + bob * u);
      ctx.fillStyle = '#382a42'; ctx.fillRect(ax + 1, ay + 2, 10, 6); ctx.fillRect(ax + 3, ay, 6, 8);
      ctx.fillStyle = '#ea4f36'; ctx.fillRect(ax + 5, ay + 2, 2, 4);
    }
    return;
  }

  // Fallback procedural customers during initial 15ms sheet preload
  const styles = [
    { hair: '#2a2234', hairHi: '#4a3d5c', shirt: '#ea5238', shirtHi: '#ff8a6b', accent: '#ffd84d', pants: '#27354d', skin: '#f2c6a0', skinHi: '#ffdfbe', hat: 'helmet', acc: 'stripe' },     // 0 배달 라이더
    { hair: '#3b2820', hairHi: '#644637', shirt: '#1da894', shirtHi: '#5ae0cb', accent: '#243a4d', pants: '#2f4566', skin: '#f7d2b2', skinHi: '#ffe8d2', hat: 'fringe', acc: 'strap' },      // 1 캠퍼스 대학생
    { hair: '#9e3a6e', hairHi: '#d46ea2', shirt: '#fffdf7', shirtHi: '#ffffff', accent: '#3d58a8', pants: '#3b4a78', skin: '#fce0c4', skinHi: '#fff1e0', hat: 'beret', acc: 'breton' },      // 2 인디 일러스트레이터
    { hair: '#5a3a2c', hairHi: '#855a46', shirt: '#6f9c68', shirtHi: '#9ecc96', accent: '#f4b829', pants: '#6d4b37', skin: '#f5cba7', skinHi: '#ffe4c8', hat: 'beanie', acc: 'scarf' },      // 3 반려견 산책러
    { hair: '#4a3529', hairHi: '#735644', shirt: '#c99762', shirtHi: '#e6bc8a', accent: '#8f2d43', pants: '#2c3547', skin: '#e8bc96', skinHi: '#f9d7b8', hat: 'side', acc: 'glasses' },       // 4 빈티지 컬렉터
    { hair: '#1e2430', hairHi: '#3d485c', shirt: '#344156', shirtHi: '#536480', accent: '#d93d3d', pants: '#212a38', skin: '#ebc09b', skinHi: '#fbd9bb', hat: 'neat', acc: 'tie' },           // 5 퇴근 직장인
    { hair: '#292238', hairHi: '#4d4166', shirt: '#4d65b4', shirtHi: '#7a94e0', accent: '#fff4d2', pants: '#273042', skin: '#e0ad82', skinHi: '#f4c8a2', hat: 'capback', acc: 'phones' },     // 6 스트릿 댄서
    { hair: '#c9d4dc', hairHi: '#eef4f8', shirt: '#8f4f7e', shirtHi: '#bd7dad', accent: '#ffd2e6', pants: '#3a344a', skin: '#f4ccb0', skinHi: '#ffe4d0', hat: 'bun', acc: 'floral' },        // 7 동네 할머니
    { hair: '#5e3c2c', hairHi: '#8c5e48', shirt: '#fff2e6', shirtHi: '#ffffff', accent: '#f0648c', pants: '#4f5d78', skin: '#fce1c6', skinHi: '#fff2e2', hat: 'long', acc: 'ribbon' },       // 8 카페 인플루언서
    { hair: '#5b4b8a', hairHi: '#8f7cc4', shirt: '#2b3248', shirtHi: '#434d6b', accent: '#4deeea', pants: '#1c2233', skin: '#f5d2b8', skinHi: '#ffe8d6', hat: 'bangs', acc: 'headset' },     // 9 심야 게이머
    { hair: '#24303c', hairHi: '#44586c', shirt: '#2579c4', shirtHi: '#5cb0f5', accent: '#ffe14d', pants: '#222b38', skin: '#e6b890', skinHi: '#f8d4b2', hat: 'aero', acc: 'jersey' },       // 10 자전거 동호인
    { hair: '#221d2b', hairHi: '#423952', shirt: '#25314d', shirtHi: '#3f517a', accent: '#f9c22b', pants: '#182033', skin: '#f0c49e', skinHi: '#ffdebe', hat: 'fedora', acc: 'lapel' },       // 11 미스터리 VIP
  ];
  const st = styles[Math.abs(variantIdx) % styles.length];
  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x + gx * u), Math.round(y + (gy + bob) * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };

  // Ground contact shadow (grounded, no bob)
  ctx.fillStyle = 'rgba(28, 34, 48, 0.28)';
  ctx.fillRect(Math.round(x + 2 * u), Math.round(y + 22 * u), Math.round(14 * u), Math.round(3 * u));
  ctx.fillStyle = 'rgba(28, 34, 48, 0.16)';
  ctx.fillRect(Math.round(x + 1 * u), Math.round(y + 23 * u), Math.round(16 * u), Math.round(1.5 * u));

  // Legs & shoes (4-frame walk cadence)
  const stepL = frame % 4 === 1 ? -1 : 0;
  const stepR = frame % 4 === 3 ? -1 : 0;
  r(5, 17, 3, 5 + stepL, ink);
  r(5, 17, 2, 4 + stepL, st.pants);
  r(5, 20 + stepL, 3, 2, '#3a4256');
  r(10, 17, 3, 5 + stepR, ink);
  r(10, 17, 2, 4 + stepR, st.pants);
  r(10, 20 + stepR, 3, 2, '#3a4256');

  // Layered torso + outfit detail
  r(3, 10, 12, 8, ink);
  r(4, 11, 10, 6, st.shirt);
  r(4, 11, 10, 2, st.shirtHi);
  if (st.acc === 'stripe' || st.acc === 'jersey') {
    r(4, 14, 10, 1.5, st.accent);
  } else if (st.acc === 'strap') {
    r(5, 11, 1.5, 6, st.accent);
    r(11.5, 11, 1.5, 6, st.accent);
  } else if (st.acc === 'breton') {
    r(4, 13, 10, 1, st.accent);
    r(4, 15, 10, 1, st.accent);
  } else if (st.acc === 'scarf') {
    r(4, 10.5, 10, 2, st.accent);
    r(10, 12, 2, 3, st.accent);
  } else if (st.acc === 'tie') {
    r(8, 11, 2, 5, st.accent);
  } else if (st.acc === 'floral') {
    r(6, 13, 1.5, 1.5, st.accent);
    r(10.5, 14, 1.5, 1.5, st.accent);
  } else if (st.acc === 'lapel') {
    r(8, 11, 2, 4, '#fffdf7');
    r(6, 12.5, 1.5, 1.5, st.accent);
  } else if (st.acc === 'phones') {
    r(5, 10.5, 8, 1.5, st.accent);
  }
  // Arms with cuff
  r(2, 11, 2, 4, st.shirt);
  r(2, 14, 2, 2, st.skin);
  r(14, 11, 2, 4, st.shirt);
  r(14, 14, 2, 2, st.skin);

  // Rounded indie chibi head + skin highlight + cheeks
  r(4, 2, 10, 9, ink);
  r(5, 3, 8, 7, st.skin);
  r(5, 3, 8, 2, st.skinHi);
  r(5, 8, 1.5, 1, 'rgba(240, 100, 120, 0.38)');
  r(11.5, 8, 1.5, 1, 'rgba(240, 100, 120, 0.38)');

  // Distinct Hair / Headgear silhouette
  if (st.hat === 'helmet' || st.hat === 'aero') {
    r(3.5, 0.5, 11, 4.5, st.shirt);
    r(4.5, 1, 9, 1.5, st.shirtHi);
    r(4.5, 4, 9, 1.5, st.hat === 'helmet' ? '#2c3d59' : st.accent);
  } else if (st.hat === 'beret') {
    r(3, 0.5, 11, 3.5, '#d9486b');
    r(4, 1, 7, 1.5, '#ff85a2');
    r(4, 3.5, 10, 2, st.hair);
  } else if (st.hat === 'beanie') {
    r(4, 0, 10, 4, st.accent);
    r(5, 0.5, 8, 1.5, '#ffe27a');
    r(4, 3.5, 10, 1.5, st.hair);
  } else if (st.hat === 'fedora') {
    r(2, 3, 14, 1.5, '#1e2438');
    r(4, 0.5, 10, 3, '#25314d');
    r(4, 2.5, 10, 1, st.accent);
  } else if (st.hat === 'capback') {
    r(4, 1, 10, 3, st.shirt);
    r(12, 2.5, 4, 1.5, st.accent);
    r(4, 3.5, 10, 1.5, st.hair);
  } else if (st.hat === 'bun') {
    r(7, -0.5, 4, 2.5, st.hair);
    r(4, 1.5, 10, 3, st.hair);
    r(5, 2, 8, 1, st.hairHi);
  } else if (st.hat === 'long') {
    r(3.5, 1, 11, 3.5, st.hair);
    r(3, 3.5, 2, 7.5, st.hair);
    r(13, 3.5, 2, 7.5, st.hair);
    r(5, 1.5, 7, 1, st.hairHi);
    if (st.acc === 'ribbon') r(11, 1, 2.5, 2, st.accent);
  } else {
    r(3.5, 1, 11, 3.5, st.hair);
    r(4.5, 1.5, 8, 1.2, st.hairHi);
    r(4, 4, 2, 1.5, st.hair);
    r(12, 4, 2, 1.5, st.hair);
    if (st.acc === 'headset') {
      r(3, 5, 1.5, 3, st.accent);
      r(13.5, 5, 1.5, 3, st.accent);
    }
  }

  // Expressive Eyes & Mood-Driven Facial Expressions
  if (mood === 'happy') {
    // Joyful ^ ^ curved smile eyes
    r(6, 6, 2, 1, ink);
    r(10, 6, 2, 1, ink);
    r(8, 8, 2, 1, '#c95252');
  } else if (mood === 'angry' || impatient) {
    // Angled furrowed brows + intense eyes
    r(5.5, 5, 2.5, 1, ink);
    r(10, 5, 2.5, 1, ink);
    r(6, 6.2, 1.8, 1.8, ink);
    r(10.2, 6.2, 1.8, 1.8, ink);
    r(8, 8.5, 2, 1, '#a6362e');
  } else {
    // Luminous 2px indie eyes with white catchlight
    r(6, 5.8, 1.8, 2.2, ink);
    r(10.2, 5.8, 1.8, 2.2, ink);
    r(6, 5.8, 0.9, 0.9, '#ffffff');
    r(10.2, 5.8, 0.9, 0.9, '#ffffff');
  }

  // Round glasses for Vintage Collector
  if (st.acc === 'glasses') {
    r(5.2, 5.5, 3, 2.8, 'rgba(255,255,255,0.28)');
    r(9.8, 5.5, 3, 2.8, 'rgba(255,255,255,0.28)');
    r(8.2, 6.4, 1.6, 0.8, '#2a1f36');
  }

  // Real-time temple emotion badge (sweat drop / anger vein / sparkle)
  if (mood === 'waiting') {
    if (patienceRatio <= 0.28) {
      // Pulsing crimson anime anger vein
      const pulse = frame % 2 === 0 ? 1 : 0;
      r(13.5, 2.5 - pulse * 0.5, 2.5, 1, '#ea4f36');
      r(14.3, 1.7 - pulse * 0.5, 1, 2.5, '#ea4f36');
    } else if (patienceRatio <= 0.65) {
      // Animated cyan sweat drop
      const dropY = 3.5 + (frame % 3) * 0.6;
      r(13.8, dropY, 1.6, 2.4, '#4dc9ff');
      r(14.1, dropY + 0.4, 0.8, 0.8, '#e8fbff');
    } else if (frame % 4 === 0) {
      // Cheerful gold sparkle
      r(13.8, 2, 1.5, 1.5, '#ffe14d');
    }
  }

  // Floating Mood / Speech Bubble above customer head (with pixel downward pointer tail!)
  if (mood === 'waiting') {
    const hasTxt = Boolean(orderText);
    const bw = hasTxt ? Math.max(50, Math.round(orderText.length * 11 + 14)) : Math.round(18 * u);
    const bh = hasTxt ? 20 : Math.round(11 * u);
    const bx = Math.round(x + 9 * u - bw / 2);
    const by = Math.round(y - bh - 5 + bob * u);
    ctx.fillStyle = ink;
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = impatient ? '#ffe2dc' : hasTxt ? '#fff4b8' : '#ffffff';
    ctx.fillRect(bx, by, bw, bh);
    // Crisp downward pixel speech-bubble pointer tail
    const tx = Math.round(x + 8 * u);
    ctx.fillStyle = ink;
    ctx.fillRect(tx - 1, by + bh + 1, 6, 3);
    ctx.fillStyle = impatient ? '#ffe2dc' : hasTxt ? '#fff4b8' : '#ffffff';
    ctx.fillRect(tx, by + bh, 4, 2);

    const pCol = patienceRatio > 0.55 ? '#0f766e' : patienceRatio > 0.28 ? '#d98200' : '#c43b24';
    const fillW = Math.max(2, Math.round((bw - 4) * Math.max(0, Math.min(1, patienceRatio))));
    ctx.fillStyle = '#dce8e2';
    ctx.fillRect(bx + 2, by + bh - 4, bw - 4, 3);
    ctx.fillStyle = pCol;
    ctx.fillRect(bx + 2, by + bh - 4, fillW, 3);

    if (hasTxt) {
      ctx.fillStyle = '#1d313a';
      ctx.font = '11px "DungGeunMo", "Galmuri14", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(orderText, bx + bw / 2, by + Math.round((bh - 3) / 2), bw - 6);
    } else {
      for (let d = 0; d < 3; d++) {
        ctx.fillStyle = ((frame + d) % 3 === 0) ? pCol : '#4a6470';
        ctx.fillRect(bx + 5 + d * Math.round(4 * u), by + 3, Math.max(2, Math.round(2 * u)), Math.max(2, Math.round(2 * u)));
      }
    }
  } else if (mood === 'happy') {
    // Rising pixel coral heart + golden sparkle!
    const floatY = (frame % 4);
    const hx = Math.round(x + 5 * u);
    const hy = Math.round(y - 10 * u - floatY + bob * u);
    ctx.fillStyle = '#f04f78';
    ctx.fillRect(hx, hy, 4, 4);
    ctx.fillRect(hx + 6, hy, 4, 4);
    ctx.fillRect(hx, hy + 2, 10, 4);
    ctx.fillRect(hx + 2, hy + 6, 6, 2);
    ctx.fillRect(hx + 4, hy + 8, 2, 2);
    ctx.fillStyle = '#ffe14d';
    ctx.fillRect(hx - 4, hy - 2, 2, 2);
    ctx.fillRect(hx + 12, hy + 1, 2, 2);
  } else if (mood === 'angry') {
    // Stormy angry puff
    const ax = Math.round(x + 5 * u);
    const ay = Math.round(y - 10 * u + bob * u);
    ctx.fillStyle = '#382a42';
    ctx.fillRect(ax + 1, ay + 2, 10, 6);
    ctx.fillRect(ax + 3, ay, 6, 8);
    ctx.fillStyle = '#ea4f36';
    ctx.fillRect(ax + 5, ay + 2, 2, 4);
    ctx.fillRect(ax + 4, ay + 3, 4, 2);
  }
}

/**
 * Stardew Valley / Terraria-grade store atmosphere & dynamic shift time-of-day lighting.
 * Renders wall-to-floor ambient occlusion, morning sunbeams -> sunset wash -> twilight neon glow,
 * plus store-unique living micro-details at 60fps integer pixels.
 */
export function drawStoreAtmosphere(ctx, W, H, store, animTime = 0, shiftProgress = 0, isFever = false, combo = 0) {
  const sid = (store && store.id) || 'store-1';
  const accent = (store && store.accent) || '#ea4f36';
  const wallH = Math.round(H * 0.27);
  const p = Math.max(0, Math.min(1, Number(shiftProgress) || 0));

  ctx.save();
  // 1) Tactile wall-to-floor baseboard ambient occlusion (3D room grounding)
  ctx.fillStyle = 'rgba(26, 36, 48, 0.16)';
  ctx.fillRect(0, wallH + 4, W, 5);
  ctx.fillStyle = 'rgba(26, 36, 48, 0.07)';
  ctx.fillRect(0, wallH + 9, W, 6);

  // Subtle floor reflection shimmer near entrance
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(Math.round(W * 0.36), H - 22, Math.round(W * 0.28), 6);

  // 2) Dynamic Shift Time-of-Day Lighting (Morning -> Golden Sunset -> Twilight Neon)
  if (p < 0.40) {
    // Crisp morning diagonal sunlight shafts from upper windows
    const sunAlpha = 0.13 * (1 - p / 0.45);
    ctx.fillStyle = `rgba(255, 248, 206, ${sunAlpha.toFixed(3)})`;
    for (let s = 0; s < 3; s++) {
      const sx = Math.round(W * (0.14 + s * 0.31));
      ctx.beginPath();
      ctx.moveTo(sx, wallH + 4);
      ctx.lineTo(sx + Math.round(W * 0.10), wallH + 4);
      ctx.lineTo(sx + Math.round(W * 0.18), H);
      ctx.lineTo(sx + Math.round(W * 0.06), H);
      ctx.closePath();
      ctx.fill();
    }
    // Gentle sunlit floating dust motes
    ctx.fillStyle = 'rgba(255, 252, 224, 0.55)';
    for (let m = 0; m < 6; m++) {
      const mx = Math.round(((m * 113 + animTime * (10 + m * 2)) % (W - 24)) + 12);
      const my = Math.round(wallH + 16 + ((m * 47 + Math.sin(animTime * 1.4 + m) * 10) % Math.max(40, H - wallH - 36)));
      ctx.fillRect(mx, my, 2, 2);
    }
  } else if (p < 0.75) {
    // Rush hour golden sunset wash + soft warm overhead lamp cones
    const t = (p - 0.40) / 0.35;
    const warmAlpha = 0.05 + Math.sin(t * Math.PI) * 0.06;
    ctx.fillStyle = `rgba(255, 162, 68, ${warmAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255, 232, 164, 0.10)';
    for (let l = 0; l < 2; l++) {
      const lx = Math.round(W * (0.28 + l * 0.44));
      ctx.fillRect(lx - 44, wallH + 18, 88, Math.round((H - wallH) * 0.65));
    }
  } else {
    // Closing climax twilight indigo + pulsing store-accent neon glow pools
    const t = (p - 0.75) / 0.25;
    ctx.fillStyle = `rgba(24, 20, 58, ${(0.07 + t * 0.06).toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
    const pulse = 0.08 + Math.sin(animTime * 4.5) * 0.04;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = accent;
    ctx.fillRect(Math.round(W * 0.08), wallH + 14, Math.round(W * 0.32), 26);
    ctx.fillRect(Math.round(W * 0.60), wallH + 14, Math.round(W * 0.32), 26);
    ctx.globalAlpha = 1;
  }

  // 3) Store-unique living ambient micro-details
  if (sid === 'store-1') {
    // Occasional welding / wrench glint near top-right repair bay
    if (Math.floor(animTime * 3) % 5 === 0) {
      const gx = Math.round(W * 0.76);
      const gy = Math.round(H * 0.38);
      ctx.fillStyle = '#fff49c';
      ctx.fillRect(gx - 4, gy, 10, 2);
      ctx.fillRect(gx, gy - 4, 2, 10);
    }
  } else if (sid === 'store-2') {
    // Retro CRT floating cyan/amber data motes
    for (let i = 0; i < 5; i++) {
      const dx = Math.round(((i * 127 + animTime * 16) % (W - 20)) + 10);
      const dy = Math.round(wallH + 12 + ((i * 53 + animTime * 8) % Math.max(30, H - wallH - 30)));
      ctx.fillStyle = i % 2 === 0 ? 'rgba(77, 238, 234, 0.38)' : 'rgba(249, 194, 43, 0.34)';
      ctx.fillRect(dx, dy, 3, 3);
    }
  } else if (sid === 'store-3') {
    // Pastel boutique floating 4-point sparkles
    for (let i = 0; i < 4; i++) {
      const sx = Math.round(W * (0.16 + i * 0.22));
      const sy = Math.round(wallH + 18 + Math.sin(animTime * 2.2 + i * 1.7) * 14);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(240, 100, 140, 0.45)' : 'rgba(255, 218, 92, 0.5)';
      ctx.fillRect(sx - 2, sy, 5, 1);
      ctx.fillRect(sx, sy - 2, 1, 5);
    }
  } else if (sid === 'store-4') {
    // Gently rising warm latte steam wisps
    ctx.fillStyle = 'rgba(255, 252, 240, 0.42)';
    for (let i = 0; i < 3; i++) {
      const prog = ((animTime * 0.7 + i * 0.33) % 1);
      const sx = Math.round(W * 0.19 + Math.sin(prog * 6 + i) * 4);
      const sy = Math.round(wallH + 34 - prog * 22);
      ctx.fillRect(sx, sy, 3, 3);
    }
  } else if (sid === 'store-5') {
    // Subtle sweeping golden auction showcase spotlight
    const sweepX = Math.round(W * (0.5 + Math.sin(animTime * 0.9) * 0.24));
    ctx.fillStyle = 'rgba(255, 224, 128, 0.11)';
    ctx.beginPath();
    ctx.moveTo(Math.round(W * 0.5), 0);
    ctx.lineTo(sweepX - 36, H);
    ctx.lineTo(sweepX + 36, H);
    ctx.closePath();
    ctx.fill();
  } else if (sid === 'store-6') {
    // Crisp mint/gold digital open-sign pulse along top baseboard
    const on = Math.floor(animTime * 2) % 2 === 0;
    ctx.fillStyle = on ? 'rgba(24, 169, 153, 0.16)' : 'rgba(244, 184, 41, 0.12)';
    ctx.fillRect(Math.round(W * 0.32), wallH + 2, Math.round(W * 0.36), 4);
  }

  // 4) Combo / Fever subtle stage border energy
  if (isFever) {
    const pulse = Math.floor(animTime * 10) % 2;
    ctx.fillStyle = pulse === 0 ? 'rgba(249, 194, 43, 0.34)' : 'rgba(242, 106, 61, 0.28)';
    for (let i = 0; i < 5; i++) {
      const sy = Math.round(((i * 78 + animTime * 240) % H));
      ctx.fillRect(4, sy, 14, 3);
      ctx.fillRect(W - 18, (H - sy) % H, 14, 3);
    }
  } else if (combo >= 3) {
    const glow = 0.45 + Math.sin(animTime * 6) * 0.25;
    ctx.fillStyle = `rgba(249, 194, 43, ${glow.toFixed(2)})`;
    // Crisp 4 corner pixel brackets
    ctx.fillRect(4, 4, 12, 3); ctx.fillRect(4, 4, 3, 12);
    ctx.fillRect(W - 16, 4, 12, 3); ctx.fillRect(W - 7, 4, 3, 12);
    ctx.fillRect(4, H - 7, 12, 3); ctx.fillRect(4, H - 16, 3, 12);
    ctx.fillRect(W - 16, H - 7, 12, 3); ctx.fillRect(W - 7, H - 16, 3, 12);
    // Principle #19: Text-Free Environmental Feedback (signboard warm star twinkles at combo >= 4)
    if (combo >= 4) {
      const tw = Math.floor(animTime * 6) % 2;
      ctx.fillStyle = tw === 0 ? PALETTE.gold : PALETTE.goldHi;
      ctx.fillRect(Math.round(W * 0.30), 14, 4, 4);
      ctx.fillRect(Math.round(W * 0.70), 14, 4, 4);
    }
  }
  ctx.restore();
}

/**
 * Live interactive store interior preview for #secOpening (native 640x400 logical grid).
 * Preserves each of the 6 stores' unique (z.x, z.y) spatial architecture & sunlit colors,
 * keeps Boss & OPEN badge unobstructed, and moves Player smoothly on zone click!
 */
export function drawOpeningPreview(
  ctx,
  W,
  H,
  store,
  profile,
  animTime = 0,
  drawBossFn = null,
  drawPlayerFn = null,
  activeZoneIdx = 0,
  playerPos = null,
  skyMode = 'auto'
) {
  ctx.imageSmoothingEnabled = false;
  const frame = Math.floor(animTime * 4);
  const accent = (store && store.accent) || '#ea4f36';
  drawStoreInterior(ctx, W, H, store, animTime, skyMode);

  const zones = (store && store.zones) || [];
  const zw = 162;
  const zh = 98;
  const minY = Math.round(H * 0.27) + 10;
  const rects = [];

  for (let zi = 0; zi < zones.length; zi++) {
    const z = zones[zi];
    const zx = Math.max(10, Math.min(W - zw - 10, Math.round(z.x * W - zw / 2)));
    const zy = Math.max(minY, Math.min(H - zh - 16, Math.round(z.y * H - zh / 2)));
    const isSel = zi === activeZoneIdx;
    rects.push({ id: z.id, idx: zi, x: zx, y: zy, w: zw, h: zh, cx: zx + zw / 2, cy: zy + zh / 2 });

    drawZoneStation(ctx, store.id, z.id, zx, zy, zw, zh, animTime, isSel, isSel);

    // Bold, crisp 16px floating pixel nameplate pill tucked cleanly under the enlarged 2.5D furniture
    const pillH = 26;
    const pillW = Math.min(zw - 4, 148);
    const pillX = Math.round(zx + (zw - pillW) / 2);
    const pillY = zy + zh - pillH;
    ctx.fillStyle = 'rgba(29, 49, 58, 0.24)';
    ctx.fillRect(pillX + 2, pillY + 2, pillW, pillH);
    ctx.fillStyle = isSel ? '#fff1b8' : '#fffdf7';
    ctx.fillRect(pillX, pillY, pillW, pillH);
    ctx.strokeStyle = isSel ? accent : '#29404b';
    ctx.lineWidth = 2;
    ctx.strokeRect(pillX + 1, pillY + 1, pillW - 2, pillH - 2);
    ctx.fillStyle = '#1d313a';
    ctx.font = 'bold 16px "DungGeunMo", "Galmuri14", "Galmuri11", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(z.label, zx + zw / 2, pillY + Math.round(pillH / 2) + 1, pillW - 10);
  }

  // Per-store unobstructed Boss position (store-2 left of right-corner window!)
  if (drawBossFn && store && store.boss) {
    const bossX = store.id === 'store-2' ? Math.round(W * 0.72) - 24 : Math.round(W * 0.84) - 24;
    const bossY = Math.round(H * 0.14);
    drawBossFn(ctx, bossX, bossY, 3, store.boss.spriteId, frame % 2);
  }

  // Player smoothly moves to clicked zone at 1:1 Boss scale (standing above the 16px nameplate!)
  if (drawPlayerFn) {
    const targetRect = rects[activeZoneIdx] || rects[0] || { cx: W / 2, cy: H * 0.62 };
    const pxPos = playerPos ? playerPos.x : targetRect.cx;
    const pyPos = playerPos ? playerPos.y : targetRect.cy;
    drawPlayerFn(ctx, Math.round(pxPos - 24), Math.round(pyPos - 56), 3, profile || {}, Math.floor(animTime * 4) % 4);
  }

  // Bright sunlit OPEN badge neatly placed beside top-center signboard (zero wall overlap!)
  const openX = Math.round(W * 0.5 + W * 0.18 + 8);
  ctx.fillStyle = frame % 2 === 0 ? '#18a999' : '#239063';
  ctx.fillRect(openX, 15, 54, 24);
  ctx.strokeStyle = '#1d313a';
  ctx.lineWidth = 2;
  ctx.strokeRect(openX + 1, 16, 52, 22);
  ctx.fillStyle = '#fffdf7';
  ctx.font = '11px "Silkscreen", "DungGeunMo", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('OPEN', openX + 27, 27);

  return rects;
}

/**
 * Lush, trendy Hi-Bit 2px-grid store counter diorama for Desktop Play Deck bottom bay.
 * Completely diegetic (zero developer-voice hints); clicking triggers secret Easter Egg reactions!
 */
export function drawDeckStoreDiorama(ctx, W, H, store, animTime = 0, reactTimer = 0, reactText = '', skyMode = 'auto') {
  ctx.imageSmoothingEnabled = false;
  const sid = (store && store.id) || 'store-1';
  const frame = Math.floor(animTime * 5);
  const react = reactTimer > 0;
  const bounce = react ? Math.round(Math.sin(reactTimer * 28) * 5) : Math.round(Math.sin(animTime * 3) * 1);
  const fr = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };

  // 1) Trendy cozy-pop sunlit café/studio wall + wainscot + Edison string lights
  fr(0, 0, W, H, '#f4efe6');
  for (let gx = 0; gx < W; gx += 16) {
    fr(gx, 0, 8, H - 28, '#ece5d8');
  }
  // Hanging warm Edison string lights along top
  fr(0, 6, W, 2, '#526b78');
  for (let lx = 20; lx < W - 12; lx += 38) {
    const glow = (frame + lx) % 4 < 2;
    fr(lx, 8, 2, 4, '#526b78');
    fr(lx - 2, 12, 6, 6, glow ? '#fbff86' : '#f4b829');
    fr(lx, 14, 2, 2, '#ffffff');
  }
  // Real-time synced sky window (left) + framed pastel poster (right) + trailing shelf plant
  drawSkyWindow(ctx, 16, 20, 56, 44, skyMode, frame, '#8d5b3e');
  // Framed indie poster on right wall (cleanly separated from corner potted plant)
  fr(W - 96, 22, 44, 34, '#1d313a');
  fr(W - 92, 26, 36, 26, '#fffdf7');
  fr(W - 88, 30, 28, 12, sid === 'store-3' ? '#e58aa8' : sid === 'store-4' ? '#18a999' : '#f26a3d');
  fr(W - 84, 44, 20, 4, '#526b78');
  // Mini potted plant on right desk corner
  fr(W - 42, H - 46, 20, 18, '#c77a52');
  fr(W - 44, H - 48, 24, 4, '#9e5633');
  fr(W - 40, H - 60, 16, 12, '#18a999');
  fr(W - 36, H - 66, 8, 8, '#7ef7c8');

  // 2) Detailed layered wooden counter desk
  fr(0, H - 28, W, 4, '#1d313a');
  fr(0, H - 24, W, 6, '#d9a473');
  fr(0, H - 18, W, 2, '#ad7757');
  fr(0, H - 16, W, 16, '#8d5b3e');
  for (let sx = 12; sx < W - 12; sx += 36) {
    fr(sx, H - 12, 24, 8, '#7a4841');
  }

  const cx = Math.round(W * 0.48);
  const by = H - 28;

  // 3) Lush store-bespoke Hi-Bit props (with layered highlights & shadows!)
  if (sid === 'store-1') {
    const wy = by - 26 + bounce;
    fr(cx - 64, wy - 18, 36, 36, '#1d313a');
    fr(cx - 60, wy - 14, 28, 28, '#f4efe6');
    const spoke = (frame + (react ? frame * 2 : 0)) % 2 === 0;
    fr(cx - 48, wy - 14, 4, 28, spoke ? '#f26a3d' : '#526b78');
    fr(cx - 60, wy - 2, 28, 4, spoke ? '#526b78' : '#f26a3d');
    fr(cx - 50, wy - 4, 8, 8, '#f4b829');
    // Wrench & toolbox
    fr(cx - 12, by - 22 + bounce, 38, 22, '#ea4f36');
    fr(cx - 10, by - 20 + bounce, 34, 4, '#fb6b1d');
    fr(cx + 2, by - 26 + bounce, 10, 4, '#1d313a');
    fr(cx + 4, by - 14 + bounce, 8, 4, '#f4b829');
    // Glowing camp lantern
    fr(cx + 42, by - 32, 22, 32, '#1d313a');
    fr(cx + 46, by - 26, 14, 18, react || frame % 2 === 0 ? '#fbff86' : '#f4b829');
    fr(cx + 50, by - 22, 6, 10, '#ffffff');
  } else if (sid === 'store-2') {
    // Mini retro tabletop arcade + pixel invader + D20 die
    fr(cx - 62, by - 54 + bounce, 40, 54, '#2a444d');
    fr(cx - 58, by - 50 + bounce, 32, 6, '#e58aa8');
    fr(cx - 58, by - 42 + bounce, 32, 20, react ? '#7ef7c8' : '#314882');
    fr(cx - 50, by - 36 + bounce, 12, 6, '#fbff86');
    fr(cx - 56, by - 18 + bounce, 6, 6, '#f26a3d');
    fr(cx - 42, by - 18 + bounce, 6, 6, '#f4b829');
    const iy = by - 38 + (frame % 2 === 0 ? -3 : 3) + bounce;
    fr(cx - 6, iy, 28, 14, '#18a999');
    fr(cx, iy + 4, 4, 4, '#fffdf7');
    fr(cx + 12, iy + 4, 4, 4, '#fffdf7');
    fr(cx + 38, by - 26 + bounce, 24, 24, '#fffdf7');
    ctx.strokeStyle = '#1d313a';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 39, by - 25 + bounce, 22, 22);
    fr(cx + 44, by - 20 + bounce, 4, 4, '#f26a3d');
    fr(cx + 52, by - 12 + bounce, 4, 4, '#f26a3d');
  } else if (sid === 'store-3') {
    // Trendy pastel plushie stand + neon star + polaroid print
    const sy = by - 40 + bounce;
    fr(cx - 54, sy, 8, 30, '#f4b829');
    fr(cx - 65, sy + 11, 30, 8, '#f4b829');
    fr(cx - 58, sy + 7, 16, 16, react ? '#fbff86' : '#e58aa8');
    fr(cx - 12, by - 34 + bounce, 32, 28, '#fffdf7');
    fr(cx - 8, by - 30 + bounce, 24, 18, '#a28cd4');
    fr(cx, by - 24 + bounce, 8, 6, '#fbff86');
    fr(cx + 34, by - 38 + bounce, 24, 38, '#18a999');
    fr(cx + 38, by - 34 + bounce, 16, 16, '#ffb8cf');
    fr(cx + 42, by - 28 + bounce, 3, 3, '#1d313a');
    fr(cx + 49, by - 28 + bounce, 3, 3, '#1d313a');
  } else if (sid === 'store-4') {
    // Cute corgi puppy + napping tabby cat + stacked pastel books + steaming latte
    const dy = by - 26 + bounce;
    fr(cx - 60, dy + 6, 30, 18, '#e0964a');
    fr(cx - 56, dy + 12, 22, 10, '#fffdf7');
    fr(cx - 64, dy - 8, 20, 18, '#e0964a');
    fr(cx - 64, dy - 13, 6, 7, '#b56727');
    fr(cx - 50, dy - 13, 6, 7, '#b56727');
    fr(cx - 60, dy - 2, 3, 3, '#1d313a');
    fr(cx - 51, dy - 2, 3, 3, '#1d313a');
    fr(cx - 56, dy + 2, 4, 2, '#f04f78');
    fr(cx - 30, dy + (frame % 2 === 0 ? 2 : 6), 6, 5, '#fffdf7');
    // Pastel books + latte mug
    fr(cx - 6, by - 12, 46, 12, '#18a999');
    fr(cx - 2, by - 22, 38, 10, '#e58aa8');
    fr(cx + 4, by - 30, 28, 8, '#f4b829');
    fr(cx + 50, by - 20, 18, 20, '#fffdf7');
    fr(cx + 68, by - 16, 4, 10, '#fffdf7');
    fr(cx + 54, by - 28 - (frame % 2) * 3, 4, 6, '#9ab5ae');
  } else if (sid === 'store-5') {
    // Leica-style vintage camera + golden gavel on velvet cushion
    fr(cx - 62, by - 32 + bounce, 46, 32, '#2a444d');
    fr(cx - 62, by - 32 + bounce, 46, 8, '#c7dcd0');
    fr(cx - 46, by - 24 + bounce, 18, 18, '#16242b');
    fr(cx - 42, by - 20 + bounce, 10, 10, react ? '#fbff86' : '#8fd3ff');
    fr(cx - 24, by - 28 + bounce, 6, 4, '#ea4f36');
    // Velvet cushion + gavel
    fr(cx + 6, by - 14, 48, 14, '#b33831');
    fr(cx + 10, by - 16, 40, 4, '#f4b829');
    fr(cx + 12, by - 28 + bounce, 30, 8, '#8d5b3e');
    fr(cx + 36, by - 38 + bounce, 16, 22, '#f4b829');
  } else {
    // Detailed 24H thermal printer + warm steamed bun showcase + iced americano
    fr(cx - 62, by - 30 + bounce, 38, 30, '#2a444d');
    fr(cx - 58, by - 26 + bounce, 30, 4, '#7ef7c8');
    const paperH = react ? 26 : 12 + (frame % 2) * 4;
    fr(cx - 53, by - 30 - paperH + bounce, 20, paperH, '#fffdf7');
    fr(cx - 49, by - 26 - paperH + bounce, 12, 2, '#526b78');
    fr(cx - 49, by - 20 - paperH + bounce, 10, 2, '#526b78');
    // Steamed bun showcase
    fr(cx - 10, by - 40, 48, 40, '#1d313a');
    fr(cx - 6, by - 36, 40, 32, '#fff6db');
    fr(cx - 2, by - 16, 14, 10, '#fffdf7');
    fr(cx + 16, by - 16, 14, 10, '#fffdf7');
    fr(cx + 7, by - 30, 14, 10, '#f4b829');
    // Iced coffee cup beside showcase
    fr(cx + 48, by - 26 + bounce, 16, 26, '#8fd3ff');
    fr(cx + 50, by - 20 + bounce, 12, 18, '#6b3f32');
    fr(cx + 54, by - 34 + bounce, 3, 12, '#18a999');
  }

  // Hidden Easter Egg reaction popups & pixel sparkles when clicked!
  if (react) {
    for (let i = 0; i < 6; i++) {
      const sx = cx - 44 + i * 20;
      const sy = by - 46 - ((frame * 6 + i * 7) % 24);
      fr(sx, sy, 4, 4, i % 2 === 0 ? '#f4b829' : '#e58aa8');
    }
    if (reactText) {
      const py = Math.max(20, 36 - Math.round((0.72 - reactTimer) * 26));
      ctx.fillStyle = '#16242b';
      ctx.fillRect(cx - 76, py - 12, 152, 22);
      ctx.strokeStyle = '#f4b829';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - 75, py - 11, 150, 20);
      ctx.fillStyle = '#fbff86';
      ctx.font = '12px "DungGeunMo", "Galmuri14", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(reactText, cx, py - 1);
    }
  }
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
    // Store-specific witty defective pixel variants (cracked/glitched/spilled/tarnished) + subtle '!' spark
    if (storeId === 'store-1') {
      // Cracked rusty gear missing teeth
      r(3, 3, 10, 10, '#6e2727');
      r(4, 4, 8, 8, '#c94a38');
      r(6, 1, 4, 5, '#c94a38');
      r(1, 6, 5, 4, '#c94a38');
      r(7, 5, 2, 6, '#1d313a'); // crack
      r(5, 8, 6, 2, '#1d313a');
    } else if (storeId === 'store-2') {
      // Glitchy magenta-static cartridge
      r(2, 2, 12, 12, '#1d313a');
      r(3, 3, 10, 10, '#c43b66');
      r(5, 5, 6, 5, '#fbff86');
      r(5, 7, 6, 1, '#1d313a');
      r(4, 11, 8, 2, '#f04f78');
    } else if (storeId === 'store-3') {
      // Cracked faded blue-gray heart badge
      r(2, 4, 5, 5, '#6e7f91');
      r(9, 4, 5, 5, '#6e7f91');
      r(2, 6, 12, 4, '#6e7f91');
      r(4, 10, 8, 2, '#4d5d6e');
      r(7, 5, 2, 7, '#1d313a'); // crack split
    } else if (storeId === 'store-4') {
      // Spilled tilted mug with dark coffee puddle
      r(2, 11, 12, 3, '#6b3f32'); // spill
      r(4, 4, 8, 7, '#d9b99b');
      r(5, 5, 6, 5, '#fffdf7');
      r(7, 6, 2, 5, '#6b3f32');
    } else if (storeId === 'store-5') {
      // Tarnished dented box / cracked relic
      r(3, 3, 10, 10, '#8d5b3e');
      r(4, 4, 8, 8, '#c98c58');
      r(4, 4, 8, 2, '#7a4841');
      r(6, 5, 2, 6, '#1d313a'); // dent crack
      r(8, 7, 3, 2, '#ea4f36');
    } else {
      // Squashed open kimbap with leaking filling
      r(2, 6, 12, 7, '#1d313a');
      r(4, 7, 8, 5, '#ea4f36');
      r(6, 5, 4, 3, '#f9c22b');
      r(3, 11, 10, 2, '#fffdf7');
    }
    // Tiny crisp warning pip in top-right corner
    r(12, 1, 3, 3, '#ea4f36');
    r(13, 2, 1, 1, '#fffdf7');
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

  // Bright sunlit studio-grid arena backdrop (zero gloomy dark purple!)
  fr(0, 0, W, H, '#f6fbf8');
  for (let gx = 0; gx < W; gx += 16) fr(gx, 0, 1, H, '#e1eee8');
  for (let gy = 0; gy < H; gy += 16) fr(0, gy, W, 1, '#e1eee8');
  // Top store-colored trim bar
  fr(0, 0, W, 4, acc);

  const drawPips = (done, total) => {
    const t = Math.max(1, total || 1);
    const gap = 10;
    const startX = W - 12 - t * gap;
    for (let i = 0; i < t; i++) {
      fr(startX + i * gap, 9, 7, 7, '#1d313a');
      fr(startX + i * gap + 1, 10, 5, 5, i < done ? '#18a999' : '#fffdf7');
    }
  };

  if (ms.mechanic === 'reaction_catch') {
    const tx = Math.round(ms.targetX * W);
    const ty = Math.round(ms.targetY * H);
    drawPips(ms.hits || 0, ms.targetHits || 2);
    // Vertical pixel drop guide
    for (let dy = 10; dy < ty - 18; dy += 8) fr(tx - 2, dy, 4, 4, '#a6bfb5');
    // Catch tray at bottom
    fr(12, H - 16, W - 24, 10, '#dceae4');
    fr(12, H - 16, W - 24, 3, acc);
    // Store-themed falling pixel item with crisp crosshair reticle
    fr(tx - 24, ty - 24, 48, 48, '#fffdf7');
    ctx.strokeStyle = acc;
    ctx.lineWidth = 2;
    ctx.strokeRect(tx - 23, ty - 23, 46, 46);
    fr(tx - 28, ty - 1, 6, 2, acc);
    fr(tx + 22, ty - 1, 6, 2, acc);
    drawStorePixelItem(ctx, sid, tx, ty, 2, ms.hits || 0, false);
    if (ms.burst > 0) {
      const spread = Math.round((1 - ms.burst) * 28);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([dx, dy]) => {
        fr(tx + dx * (16 + spread) - 3, ty + dy * (16 + spread) - 3, 6, 6, '#f4b829');
      });
    }
  } else if (ms.mechanic === 'rhythm_combo') {
    const cx = Math.round(W / 2);
    const cy = Math.round(H / 2) + 2;
    const rad = Math.min(58, Math.round(H * 0.36));
    drawPips(ms.hits || 0, ms.targetHits || 2);
    // 24 discrete pixel blocks forming crisp pixel timing ring
    const steps = 24;
    for (let i = 0; i < steps; i++) {
      const frac = i / steps;
      const ang = frac * Math.PI * 2 - Math.PI / 2;
      const bx = Math.round(cx + Math.cos(ang) * rad);
      const by = Math.round(cy + Math.sin(ang) * rad);
      const inHit = frac >= ms.hitMin && frac <= ms.hitMax;
      fr(bx - 5, by - 5, 10, 10, inHit ? '#18a999' : '#c4d8d1');
      if (inHit) fr(bx - 3, by - 3, 6, 6, '#7ef7c8');
    }
    // Center store emblem
    drawStorePixelItem(ctx, sid, cx, cy, 2, ms.hits || 0, false);
    // Orbiting bright gold pixel marker
    const ang = ms.cursor * Math.PI * 2 - Math.PI / 2;
    const ox = Math.round(cx + Math.cos(ang) * rad);
    const oy = Math.round(cy + Math.sin(ang) * rad);
    fr(ox - 8, oy - 8, 16, 16, '#1d313a');
    fr(ox - 6, oy - 6, 12, 12, '#f4b829');
    fr(ox - 2, oy - 2, 4, 4, '#fffdf7');
    if (ms.ripple > 0) {
      const rr = rad + Math.round((1 - ms.ripple) * 20);
      ctx.strokeStyle = '#18a999';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - rr, cy - rr, rr * 2, rr * 2);
    }
  } else if (ms.mechanic === 'physics_balance') {
    // Live hold-progress bar at top of canvas
    const holdRatio = Math.max(0, Math.min(1, (ms.holdSec || 0) / Math.max(0.5, ms.targetHoldSec || 1.8)));
    fr(12, 8, W - 24, 10, '#dceae4');
    fr(12, 8, Math.round((W - 24) * holdRatio), 10, '#18a999');
    ctx.strokeStyle = '#1d313a';
    ctx.lineWidth = 1;
    ctx.strokeRect(12.5, 8.5, W - 25, 9);

    const cx = Math.round(W / 2);
    const cy = Math.round(H / 2) + 8;
    const safeHalf = Math.round((ms.safeRadius || 0.26) * Math.min(W, H - 16));
    // Bright pixel tray frame + mint safe square zone
    fr(cx - safeHalf - 16, cy - safeHalf - 8, (safeHalf + 16) * 2, (safeHalf + 8) * 2, '#e4f0ea');
    fr(cx - safeHalf, cy - safeHalf, safeHalf * 2, safeHalf * 2, '#c2f0dc');
    ctx.strokeStyle = '#18a999';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - safeHalf, cy - safeHalf, safeHalf * 2, safeHalf * 2);
    fr(cx - safeHalf, cy - 1, safeHalf * 2, 2, '#5cc7a3');
    fr(cx - 1, cy - safeHalf, 2, safeHalf * 2, '#5cc7a3');
    // Hovering store item
    const px = Math.round(ms.pos * W);
    const py = Math.round(20 + (ms.posY != null ? ms.posY : 0.5) * (H - 24));
    const inside = Math.hypot(ms.pos - 0.5, (ms.posY != null ? ms.posY : 0.5) - 0.5) <= (ms.safeRadius || 0.26);
    fr(px - 18, py - 18, 36, 36, inside ? '#18a999' : '#ea4f36');
    fr(px - 15, py - 15, 30, 30, '#fffdf7');
    drawStorePixelItem(ctx, sid, px, py, 2, 0, !inside);
  } else if (ms.mechanic === 'multi_gauge') {
    const colW = 76;
    const topY = 26;
    const colH = H - topY - 10;
    const holdRatio = Math.max(0, Math.min(1, (ms.holdSec || 0) / Math.max(0.5, ms.targetHoldSec || 1.0)));

    // Center stability meter between the two cylinders
    const midX = Math.round(W / 2);
    fr(midX - 24, topY + 26, 48, 12, '#dceae4');
    fr(midX - 24, topY + 26, Math.round(48 * holdRatio), 12, '#18a999');
    ctx.strokeStyle = '#1d313a';
    ctx.lineWidth = 1;
    ctx.strokeRect(midX - 23.5, topY + 26.5, 47, 11);
    ctx.fillStyle = '#1d313a';
    ctx.font = '10px "DungGeunMo", "Galmuri14", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('유지', midX, topY + 18);
    ctx.fillText(`${Math.round(holdRatio * 100)}%`, midX, topY + 48);

    [0, 1].forEach((idx) => {
      const cx = idx === 0 ? Math.round(W * 0.25) : Math.round(W * 0.75);
      const x = cx - Math.round(colW / 2);
      const v = ms.vals[idx] || 0;
      const pct = Math.round(v * 100);
      const inBand = v >= ms.min && v <= ms.max;

      // Label + live % directly above each cylinder
      ctx.fillStyle = inBand ? '#0f766e' : '#1d313a';
      ctx.font = '11px "DungGeunMo", "Galmuri14", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${(ms.labels && ms.labels[idx]) || `게이지${idx + 1}`} ${pct}%`, cx, 14);

      fr(x - 2, topY - 2, colW + 4, colH + 4, '#1d313a');
      fr(x, topY, colW, colH, '#e6efe9');
      // Target safe band
      const bandTop = topY + Math.round((1 - ms.max) * colH);
      const bandH = Math.round((ms.max - ms.min) * colH);
      fr(x + 2, bandTop, colW - 4, bandH, '#b5ebd6');
      fr(x, bandTop, colW, 2, '#18a999');
      fr(x, bandTop + bandH - 2, colW, 2, '#18a999');
      // Fluid fill
      const fh = Math.round(v * colH);
      fr(x + 6, topY + colH - fh, colW - 12, fh, inBand ? '#18a999' : '#f4b829');
      // Pixel scale ticks
      for (let ty = topY + 14; ty < topY + colH; ty += 14) fr(x + 2, ty, 6, 2, '#5b747e');
    });
  } else if (ms.mechanic === 'anomaly_spot') {
    const cellW = Math.floor(W / 3);
    const cellH = Math.floor(H / 3);
    for (let i = 0; i < ms.gridSize; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const cx = Math.round(col * cellW + cellW / 2);
      const bob = Math.round(Math.sin(tSec * 4 + i * 0.9) * 3);
      const cy = Math.round(row * cellH + cellH / 2 + bob);
      const isOdd = i === ms.anomalyIndex;
      // Beveled shelf cubby
      fr(col * cellW + 9, row * cellH + 7, cellW - 16, cellH - 12, '#d5e4dd');
      fr(col * cellW + 7, row * cellH + 5, cellW - 16, cellH - 12, '#fffdf7');
      ctx.strokeStyle = '#4a6470';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(col * cellW + 7.5, row * cellH + 5.5, cellW - 17, cellH - 13);
      drawStorePixelItem(ctx, sid, cx, cy, 2, 0, isOdd);
    }
  } else if (ms.mechanic === 'swipe_sort') {
    // Distinct color-coded Left Chute (coral #f26a3d) vs Right Chute (teal #18a999)
    const cur = ms.items && ms.items[ms.index];
    const itemText = (cur && (cur.text || cur.label)) || '';
    const isDefect = /훼손|불량|곰팡이|오타|누락|지워진|펑크|느슨|마모|녹슨/.test(itemText);

    // Left coral chute bay + Right teal chute bay
    fr(6, 10, 52, H - 36, 'rgba(242, 106, 61, 0.14)');
    fr(6, 10, 4, H - 36, '#f26a3d');
    fr(W - 58, 10, 52, H - 36, 'rgba(24, 169, 153, 0.14)');
    fr(W - 10, 10, 4, H - 36, '#18a999');

    // Conveyor belt with moving rollers
    const beltY = Math.round(H * 0.74);
    fr(12, beltY, W - 24, 20, '#d3e0db');
    fr(12, beltY, W - 24, 3, '#5b747e');
    const shift = Math.floor(tSec * 42) % 24;
    for (let bx = 16 + shift; bx < W - 24; bx += 24) {
      fr(bx, beltY + 6, 8, 9, '#8aa49e');
    }
    // Left coral chevron arrow
    const ay = Math.round(H * 0.40);
    fr(30, ay - 4, 16, 8, '#f26a3d');
    fr(24, ay - 8, 6, 16, '#f26a3d');
    fr(18, ay - 4, 6, 8, '#f26a3d');
    // Right teal chevron arrow
    fr(W - 46, ay - 4, 16, 8, '#18a999');
    fr(W - 30, ay - 8, 6, 16, '#18a999');
    fr(W - 24, ay - 4, 6, 8, '#18a999');

    // Center bobbing item showcase (shows defect variant when item is damaged/defective!)
    const cx = Math.round(W / 2);
    const bob = Math.round(Math.sin(tSec * 4.5) * 3);
    const cy = Math.round(H * 0.40) + bob;
    fr(cx - 32, cy - 26, 64, 52, '#1d313a');
    fr(cx - 28, cy - 22, 56, 44, isDefect ? '#fff1ef' : '#fffdf7');
    ctx.strokeStyle = isDefect ? '#ea4f36' : '#f4b829';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 31, cy - 25, 62, 50);
    drawStorePixelItem(ctx, sid, cx, cy, 2.5, ms.index || 0, isDefect);
  } else if (ms.mechanic === 'hold_pour') {
    const cupW = 88;
    const cupH = Math.max(76, H - 24);
    const cupX = Math.round((W - cupW) / 2);
    const cupY = Math.round((H - cupH) / 2) + 2;
    fr(cupX - 4, cupY - 4, cupW + 8, cupH + 8, '#1d313a');
    fr(cupX, cupY, cupW, cupH, '#fffdf7');
    // Sweet spot green band + OK tag
    const topY = cupY + Math.round((1 - ms.max) * cupH);
    const botY = cupY + Math.round((1 - ms.min) * cupH);
    fr(cupX, topY, cupW, Math.max(4, botY - topY), 'rgba(24, 169, 153, 0.28)');
    fr(cupX - 6, topY, cupW + 12, 2, '#18a999');
    fr(cupX - 6, botY, cupW + 12, 2, '#18a999');
    ctx.fillStyle = '#0f766e';
    ctx.font = '10px "Silkscreen", "DungGeunMo", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('OK', cupX + cupW + 10, Math.round((topY + botY) / 2));
    // Liquid fill
    const fillH = Math.round(ms.level * cupH);
    fr(cupX + 2, cupY + cupH - fillH, cupW - 4, fillH, ms.fillColor || '#18a999');
    // Graduation ticks
    for (let gy = cupY + 14; gy < cupY + cupH; gy += 14) fr(cupX + 2, gy, 7, 2, '#7b9991');
    // Live % readout left of beaker
    ctx.fillStyle = '#1d313a';
    ctx.font = '12px "Silkscreen", "DungGeunMo", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round((ms.level || 0) * 100)}%`, cupX - 12, Math.round(H / 2));
    if (ms.holding) {
      fr(Math.round(W / 2) - 3, 4, 6, Math.max(8, cupY + cupH - fillH - 4), ms.fillColor || '#18a999');
    }
  } else if (ms.mechanic === 'scan_bag') {
    drawPips(ms.index || 0, (ms.items && ms.items.length) || 3);
    const beltY = Math.round(H * 0.70);
    fr(12, beltY, W - 24, 18, '#d3e0db');
    fr(12, beltY, W - 24, 3, '#5b747e');
    const zMin = Math.round(12 + ms.zoneMin * (W - 24));
    const zMax = Math.round(12 + ms.zoneMax * (W - 24));
    // Red/green laser scanner beam at center
    fr(zMin, 10, zMax - zMin, beltY - 10, ms.flash > 0 ? 'rgba(24, 169, 153, 0.30)' : 'rgba(234, 79, 54, 0.20)');
    fr(Math.round((zMin + zMax) / 2) - 1, 8, 2, beltY - 6, ms.flash > 0 ? '#18a999' : '#ea4f36');
    // Gliding item box with crisp pixel barcode stripes
    const ix = Math.round(12 + ms.cursor * (W - 24));
    const iy = Math.round(beltY - 26);
    fr(ix - 26, iy - 18, 52, 42, '#fffdf7');
    ctx.strokeStyle = '#1d313a';
    ctx.lineWidth = 2;
    ctx.strokeRect(ix - 25, iy - 17, 50, 40);
    drawStorePixelItem(ctx, sid, ix, iy - 2, 1.5, ms.index || 0, false);
    // Pixel barcode strip at bottom of package
    for (let bx = ix - 16; bx <= ix + 14; bx += 4) {
      fr(bx, iy + 13, (bx % 8 === 0) ? 2 : 1, 7, '#1d313a');
    }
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
export function drawDowntownStreet(ctx, W, H, stores, selectedStoreId, hoveredStoreId, animTime = 0, drawBossFn = null, skyMode = 'auto', careerStores = null) {
  ctx.imageSmoothingEnabled = false;
  const u = 2; // Fine 2px Hi-Bit dot unit (480x240 logical pixel canvas!)
  const GW = Math.floor(W / u);
  const GH = Math.floor(H / u);
  const phase = getSkyPhase(skyMode);
  const isLit = phase === 'night' || phase === 'sunset';
  const frame = Math.floor(animTime * 4);

  // Hi-Bit 480x240 Twilight Shopping Street Diorama fast path
  if (isPixelAssetReady('street_diorama')) {
    drawPixelAsset(ctx, 'street_diorama', 0, 0, W, H);

    // Real-time sky/time-of-day atmospheric glaze
    if (phase === 'day') {
      ctx.fillStyle = 'rgba(255, 248, 224, 0.14)';
      ctx.fillRect(0, 0, W, H);
    } else if (phase === 'dawn') {
      ctx.fillStyle = 'rgba(242, 130, 150, 0.12)';
      ctx.fillRect(0, 0, W, H);
    } else if (phase === 'sunset') {
      ctx.fillStyle = 'rgba(249, 148, 66, 0.12)';
      ctx.fillRect(0, 0, W, H);
    }

    // Twinkling pixel stars in top twilight strip
    if (isLit) {
      const starCoords = [[32, 10], [88, 16], [176, 8], [292, 14], [430, 10], [568, 12], [690, 9], [820, 14], [912, 10]];
      starCoords.forEach(([sx, sy], idx) => {
        const bright = ((frame + idx) % 5) === 0;
        ctx.fillStyle = bright ? '#fff8b8' : 'rgba(255, 240, 180, 0.55)';
        ctx.fillRect(sx, sy, bright ? 4 : 2, bright ? 4 : 2);
      });
    }

    // 6 exact 2x3 clickable storefront hitboxes aligned to street_diorama.png
    const shopList = Array.isArray(stores) ? stores : [];
    const shopRects = [];
    const colW = Math.round(W * 0.30);
    const colXs = [Math.round(W * 0.03), Math.round(W * 0.35), Math.round(W * 0.67)];
    const rowYs = [Math.round(H * 0.08), Math.round(H * 0.57)];
    const rowH = Math.round(H * 0.37);

    shopList.slice(0, 6).forEach((st, i) => {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const rx = colXs[col];
      const ry = rowYs[row];
      const rw = colW;
      const rh = rowH;
      const isSel = st.id === selectedStoreId;
      const isHov = st.id === hoveredStoreId;

      shopRects.push({
        storeId: st.id,
        x: rx,
        y: ry,
        w: rw,
        h: rh,
        anchorX: (rx + rw / 2) / W,
        anchorY: ry / H,
      });

      // Live Hi-Bit Boss standing proudly at storefront entrance
      if (drawBossFn && st.boss) {
        drawBossFn(ctx, rx + rw - 66, ry + rh - 62, 3, st.boss.spriteId, (frame + i) % 2);
      }

      // Crisp Korean pixel signboard pill at top of storefront
      const signW = Math.min(rw - 24, 158);
      const signH = 24;
      const signX = Math.round(rx + (rw - signW) / 2);
      const signY = ry + 6;
      ctx.fillStyle = 'rgba(20, 18, 30, 0.86)';
      ctx.fillRect(signX, signY, signW, signH);
      ctx.strokeStyle = isSel || isHov ? '#f9c22b' : (st.accent || '#f4b829');
      ctx.lineWidth = 2;
      ctx.strokeRect(signX + 1, signY + 1, signW - 2, signH - 2);
      ctx.fillStyle = '#fffdf7';
      ctx.font = 'bold 13px "DungGeunMo", "Galmuri14", "Galmuri11", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(st.shortName || st.name, signX + Math.round(signW / 2), signY + 13, signW - 10);

      // Career stamp badge if cleared
      if (careerStores && careerStores[st.id] && careerStores[st.id].clears > 0) {
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(rx + 8, ry + 8, 22, 20);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px monospace';
        ctx.fillText('★', rx + 19, ry + 19);
      }

      // Crisp golden selection / hover pixel highlight border
      if (isSel || isHov) {
        ctx.strokeStyle = isSel ? '#f9c22b' : '#ffffff';
        ctx.lineWidth = isSel ? 4 : 2;
        ctx.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);
      }
    });

    // Animated Kenney pedestrians strolling along the center crosswalk sidewalk
    if (isSheetReady('rpg_urban')) {
      const roadY = Math.round(H * 0.485);
      for (let pi = 0; pi < 3; pi++) {
        const pxPos = ((animTime * (22 + pi * 7) + pi * 310) % (W + 40)) - 20;
        drawSheetTile(ctx, 'rpg_urban', 24, (pi % 6) * 3 + (frame % 3), pxPos, roadY, 24, 24, false);
      }
    }

    return shopRects;
  }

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
    dawn:   ['#4b538a', '#6d70ad', '#b87ec2', '#f27999', '#faaf5c', '#fce4b8'],
    day:    ['#4fa8f6', '#6ec0ff', '#93d4ff', '#b8e4ff', '#d8f3ff', '#f2fbff'],
    sunset: ['#3b406e', '#6e4569', '#d94862', '#f26a3d', '#f9a838', '#ffe07d'],
    night:  ['#1f2242', '#2c3259', '#384173', '#445087', '#526199', '#4a5580'],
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
  const farCol = phase === 'day' ? '#9bb3c7' : phase === 'sunset' ? '#5c4666' : '#353b61';
  const midCol = phase === 'day' ? '#7d99b3' : '#292e4d';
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
  const sideCol = phase === 'night' ? '#4a526e' : '#dce6e0';
  const sideTile = phase === 'night' ? '#3b425c' : '#c3d3ca';
  const roadCol = phase === 'night' ? '#32384f' : '#677a86';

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

  // Real CC0 Kenney RPG Urban Pack Boulevard, Trees, Streetlamps & Park Benches (smooth asphalt + crisp zebra crosswalk)
  if (isSheetReady('rpg_urban') && isSheetReady('tiny_town')) {
    const tSz = 32;
    for (let rx = 0; rx < W; rx += tSz) {
      drawSheetTile(ctx, 'rpg_urban', 1, 16, rx, 250, tSz, tSz);
      drawSheetTile(ctx, 'rpg_urban', 1, 15, rx, 282, tSz, tSz);
    }
    // Crisp horizontal white zebra crosswalk stripes over smooth Kenney asphalt
    ctx.fillStyle = '#f2ebd9';
    for (let cy = 254; cy < 310; cy += 10) {
      ctx.fillRect(440, cy, 76, 5);
    }
    drawSheetTile(ctx, 'rpg_urban', 21, 8, 306, 174, 32, 32);
    drawSheetTile(ctx, 'rpg_urban', 21, 9, 306, 206, 32, 32);
    drawSheetTile(ctx, 'rpg_urban', 21, 11, 614, 174, 32, 32);
    drawSheetTile(ctx, 'rpg_urban', 21, 12, 614, 206, 32, 32);
    drawSheetTile(ctx, 'rpg_urban', 0, 6, 290, 176, 28, 28);
    drawSheetTile(ctx, 'rpg_urban', 0, 7, 290, 204, 28, 28);
    drawSheetTile(ctx, 'rpg_urban', 2, 6, 646, 176, 28, 28);
    drawSheetTile(ctx, 'rpg_urban', 2, 7, 646, 204, 28, 28);
    drawSheetTile(ctx, 'rpg_urban', 7, 8, 336, 214, 28, 28);
    drawSheetTile(ctx, 'rpg_urban', 6, 8, 608, 214, 28, 28);
  } else {
    p(144, 96, 11, 20, '#2e222f');
    p(145, 97, 9, 18, '#ea4f36');
    p(146, 99, 7, 8, isLit ? '#fbff86' : '#8fd3ff');
    p(147, 101, 2, 2, '#239063'); p(150, 101, 2, 2, '#4d65b4');
    p(146, 110, 7, 3, '#2e222f');
    drawTree(159, 92);
    drawTree(305, 92);
    drawLamp(325, 116);
    p(328, 112, 8, 4, '#9babbf');
  }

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

    p(gx + 3, gy + 4, gw, gh, 'rgba(29, 49, 58, 0.24)');

    if (st.id === 'store-1') {
      p(gx, gy, gw, gh, '#d47c60');
      for (let by = gy + 4; by < gy + gh; by += 4) {
        p(gx, by, gw, 1, '#b55d43');
        for (let bx = gx + ((by % 8) === 0 ? 0 : 4); bx < gx + gw; bx += 8) p(bx, by - 3, 1, 3, '#b55d43');
      }
      p(gx - 2, gy, gw + 4, 4, '#5b7485');
      p(gx - 2, gy + 4, gw + 4, 2, '#ea4f36');
      p(gx + 6, gy + 24, 58, 38, '#eaf2f5');
      for (let sy = 25; sy < 35; sy += 3) p(gx + 8, gy + sy, 54, 1, '#9ab2bf');
      p(gx + 14, gy + 44, 12, 12, '#5b7485'); p(gx + 17, gy + 47, 6, 6, '#fffdf7');
      p(gx + 40, gy + 44, 12, 12, '#5b7485'); p(gx + 43, gy + 47, 6, 6, '#fffdf7');
      p(gx + 20, gy + 46, 26, 3, '#ea4f36'); p(gx + 30, gy + 38, 3, 10, '#f9c22b');
      p(gx + 70, gy + 24, 50, 38, '#5b7485');
      p(gx + 72, gy + 26, 46, 34, isLit ? '#f79617' : '#d2effa');
      p(gx + 74, gy + 28, 42, 30, isLit ? '#ffd880' : '#eef9ff');
      p(gx - 4, gy + 54, 6, 8, '#ea4f36'); p(gx - 3, gy + 57, 4, 2, '#ffffff');
    } else if (st.id === 'store-2') {
      p(gx, gy, gw, gh, '#4f739e');
      for (let tx = gx + 8; tx < gx + gw; tx += 8) p(tx, gy + 6, 1, gh - 6, '#3d5c82');
      p(gx - 2, gy, gw + 4, 5, '#0eaf9b');
      p(gx + gw - 18, gy + 7, 14, 10, '#e1eef2');
      p(gx + gw - 15, gy + 9, 6, 6, frame % 2 === 0 ? '#5b7485' : '#8aa4b3');
      p(gx - 8, gy + 10, 8, 28, '#1d313a');
      p(gx - 7, gy + 11, 6, 26, '#0eaf9b');
      p(gx - 5, gy + 14, 2, 4, '#fbff86'); p(gx - 5, gy + 21, 2, 4, '#fbff86'); p(gx - 5, gy + 28, 2, 4, '#fbff86');
      p(gx + 6, gy + 24, 66, 32, '#29404b');
      p(gx + 8, gy + 26, 62, 28, isLit ? '#293859' : '#dff4f3');
      [12, 32, 52].forEach((cx, i) => {
        p(gx + cx, gy + 32, 14, 20, '#3f6085');
        p(gx + cx + 2, gy + 34, 10, 8, (frame + i) % 2 === 0 ? '#8fd3ff' : '#f04f78');
        p(gx + cx + 4, gy + 44, 6, 3, '#f9c22b');
      });
      p(gx + 76, gy + 24, 42, 40, '#29404b');
      p(gx + 78, gy + 26, 38, 36, '#f2f9fc');
    } else if (st.id === 'store-3') {
      p(gx, gy, gw, gh, '#fff1f5');
      p(gx, gy + 44, gw, 20, '#f04f78');
      for (let fx = gx + 6; fx < gx + gw - 6; fx += 10) {
        p(fx, gy + 2, 3, 3, (fx + frame) % 2 === 0 ? '#f9c22b' : '#f04f78');
      }
      for (let ax = 0; ax < gw; ax += 8) {
        p(gx + ax, gy + 21, 8, 6, (ax / 8) % 2 === 0 ? '#f04f78' : '#fffdf7');
      }
      p(gx + 8, gy + 30, 64, 28, '#1d313a');
      p(gx + 10, gy + 32, 60, 24, '#ffeaf1');
      p(gx + 16, gy + 42, 10, 12, '#f04f78');
      p(gx + 32, gy + 40, 10, 14, '#f9c22b');
      p(gx + 48, gy + 42, 10, 12, '#5ec4ff');
      p(gx + 34, gy + 34, 6, 4, frame % 2 === 0 ? '#f9c22b' : '#f04f78');
      p(gx + 78, gy + 28, 42, 34, '#ffd4e4');
      p(gx + gw + 2, gy + 50, 8, 12, '#d49a6a');
      p(gx + gw + 3, gy + 52, 6, 6, '#fffdf7');
    } else if (st.id === 'store-4') {
      p(gx - 3, gy, gw + 6, 5, '#8d5b3e');
      p(gx - 1, gy + 5, gw + 2, 4, '#b57845');
      p(gx, gy + 9, gw, gh - 9, '#e8be8a');
      for (let wx = gx + 4; wx < gx + gw; wx += 6) p(wx, gy + 9, 1, gh - 9, '#cf9e67');
      for (let ax = 0; ax < gw; ax += 8) {
        p(gx + ax, gy + 22, 8, 6, (ax / 8) % 2 === 0 ? '#239063' : '#fffdf7');
      }
      p(gx + 8, gy + 30, 64, 26, '#8d5b3e');
      p(gx + 10, gy + 32, 60, 22, isLit ? '#ffe680' : '#fff9db');
      p(gx + 14, gy + 36, 5, 14, '#ea4f36'); p(gx + 20, gy + 36, 5, 14, '#239063'); p(gx + 26, gy + 36, 5, 14, '#4d65b4');
      p(gx + 39, gy + 32, 2, 22, '#8d5b3e');
      p(gx + 52, gy + 44, 8, 8, '#c97a3a'); p(gx + 52, gy + 42, 2, 2, '#c97a3a'); p(gx + 58, gy + 42, 2, 2, '#c97a3a');
      p(gx + 78, gy + 30, 42, 32, '#8d5b3e');
      p(gx + 80, gy + 32, 38, 28, '#fdf6e7');
      p(gx - 6, gy + 52, 6, 10, '#239063'); p(gx - 5, gy + 58, 4, 4, '#d48252');
    } else if (st.id === 'store-5') {
      p(gx, gy, gw, gh, '#f7eedc');
      p(gx, gy, gw, 5, '#f9c22b');
      p(gx + 2, gy + 5, 4, gh - 5, '#e8d7b8');
      p(gx + gw - 6, gy + 5, 4, gh - 5, '#e8d7b8');
      p(gx + 10, gy + 24, 62, 34, '#f9c22b');
      p(gx + 12, gy + 26, 58, 30, '#fffaf0');
      p(gx + 28, gy + 46, 26, 8, '#e84a4a');
      p(gx + 35, gy + 34, 12, 10, frame % 2 === 0 ? '#f9c22b' : '#f79617');
      p(gx + 32, gy + 36, 18, 4, '#f79617');
      p(gx + 78, gy + 24, 40, 40, '#d94646');
      p(gx + 80, gy + 26, 36, 38, '#f26b6b');
      p(gx + 76, gy + 56, 3, 8, '#f9c22b');
      p(gx + 117, gy + 56, 3, 8, '#f9c22b');
    } else {
      p(gx, gy, gw, gh, '#f2f9fc');
      p(gx - 2, gy + 2, gw + 4, 6, '#4d65b4');
      p(gx - 2, gy + 8, gw + 4, 4, '#18a999');
      p(gx - 2, gy + 12, gw + 4, 3, '#f9c22b');
      p(gx + 6, gy + 26, 68, 32, '#2c4a6b');
      p(gx + 8, gy + 28, 64, 28, isLit ? '#fff5b8' : '#d2f0ff');
      const dCols = ['#ea4f36', '#18a999', '#f9c22b', '#4d65b4', '#f04f78'];
      for (let r = 0; r < 2; r++) {
        p(gx + 10, gy + 38 + r * 10, 60, 2, '#7d9db8');
        for (let c = 0; c < 6; c++) p(gx + 12 + c * 9, gy + 32 + r * 10, 6, 6, dCols[(c + r) % dCols.length]);
      }
      p(gx + 78, gy + 26, 44, 36, '#d2f0ff');
      p(gx + 99, gy + 26, 2, 36, '#2c4a6b');
      p(gx - 7, gy + 48, 6, 14, '#e84a4a');
      p(gx - 6, gy + 50, 4, 2, '#fffdf7');
    }

    // Crisp Signboard Plate (bright ivory during daytime, warm navy at night)
    const sbX = (gx + 6) * u;
    const sbY = (gy + 7) * u;
    const sbW = (gw - 12) * u;
    const sbH = 24;
    ctx.fillStyle = isLit ? '#1d313a' : '#fffdf7';
    ctx.fillRect(sbX, sbY, sbW, sbH);
    ctx.strokeStyle = st.accent || '#f9c22b';
    ctx.lineWidth = 2;
    ctx.strokeRect(sbX + 1, sbY + 1, sbW - 2, sbH - 2);
    ctx.fillStyle = isLit ? '#fffdf7' : '#1d313a';
    ctx.font = '13px "DungGeunMo", "Galmuri14", "Galmuri11", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.shortName || st.name, sbX + sbW / 2, sbY + sbH / 2, sbW - 12);

    // Hi-Bit Boss sprite welcoming at doorway (48x64 crisp integer px centered in doorway)
    if (drawBossFn && st.boss) {
      drawBossFn(ctx, (gx + 82) * u, (gy + 29) * u, 4, st.boss.spriteId, (frame + idx) % 2);
    }

    // Mastery stars badge if player completed this store
    const cSt = careerStores && careerStores[st.id];
    if (cSt && cSt.stars > 0) {
      const stCount = Math.min(3, cSt.stars);
      const bx = (gx + gw - 34) * u;
      const by = (gy - 7) * u;
      ctx.fillStyle = '#1d313a';
      ctx.fillRect(bx, by, 64, 16);
      ctx.fillStyle = '#fff8dc';
      ctx.fillRect(bx + 2, by + 2, 60, 12);
      ctx.fillStyle = '#e8a317';
      ctx.font = '11px "DungGeunMo", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('★'.repeat(stCount) + '☆'.repeat(3 - stCount), bx + 32, by + 8);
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

  // South alley streetlamps & trees (Kenney CC0 RPG Urban Pack unified with north alleys)
  if (isSheetReady('rpg_urban')) {
    drawSheetTile(ctx, 'rpg_urban', 21, 8, 298, 386, 32, 32);
    drawSheetTile(ctx, 'rpg_urban', 21, 9, 298, 418, 32, 32);
    drawSheetTile(ctx, 'rpg_urban', 0, 6, 332, 390, 28, 28);
    drawSheetTile(ctx, 'rpg_urban', 0, 7, 332, 418, 28, 28);
    drawSheetTile(ctx, 'rpg_urban', 21, 11, 618, 386, 32, 32);
    drawSheetTile(ctx, 'rpg_urban', 21, 12, 618, 418, 32, 32);
    drawSheetTile(ctx, 'rpg_urban', 2, 6, 652, 390, 28, 28);
    drawSheetTile(ctx, 'rpg_urban', 2, 7, 652, 418, 28, 28);
  } else {
    drawTree(152, 198);
    drawLamp(170, 224);
    drawTree(312, 198);
    drawLamp(330, 224);
  }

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
    if (isSheetReady('rpg_urban')) {
      const walkStep = (frame + i) % 3;
      drawSheetTile(ctx, 'rpg_urban', 24, (i % 6) * 3 + walkStep, px * u - 6, pd.y * u - 8, 24, 24, pd.dir < 0);
    } else {
      const step = (frame + i) % 2;
      p(px, pd.y, 4, 3, '#2e222f');
      p(px + 1, pd.y + 3, 2, 2, '#d7b594');
      p(px, pd.y + 5, 4, 4, pd.col);
      p(px + (step ? 0 : 1), pd.y + 9, 1, 2, '#2e222f');
      p(px + (step ? 3 : 2), pd.y + 9, 1, 2, '#2e222f');
    }
  });

  return shopRects;
}

/**
 * Visual-Novel dialogue simulation stage (400x240, 4px integer pixel grid):
 * 1:1 matching human perspective & scale between Boss & Player, real-time sky window,
 * real local wall clock, and proportional tabletop props.
 */
export function drawTutorialScene(
  ctx,
  W,
  H,
  store,
  profile,
  animTime = 0,
  isTalking = true,
  drawPlayerFn = null,
  drawBossFn = null,
  skyMode = 'auto'
) {
  ctx.imageSmoothingEnabled = false;
  const px = 4;
  const frame = Math.floor(animTime * 4);
  const accent = (store && store.accent) || '#ea4f36';
  const fillP = (gx, gy, gw, gh, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(gx * px, gy * px, gw * px, gh * px);
  };

  const sid = (store && store.id) || 'store-1';
  const tutWalls = {
    'store-1': ['#f7efe0', '#ede2cd'],
    'store-2': ['#dff4f3', '#cbeae8'],
    'store-3': ['#fff1f5', '#ffe1ea'],
    'store-4': ['#fdf6e7', '#f5e8ce'],
    'store-5': ['#fcf5e6', '#f2e6cf'],
    'store-6': ['#f4f9fc', '#e4eff7'],
  };
  const [wBase, wStripe] = tutWalls[sid] || tutWalls['store-1'];
  fillP(0, 0, 100, 34, wBase);
  for (let gx = 0; gx < 100; gx += 8) {
    fillP(gx, 0, 2, 34, wStripe);
  }
  fillP(0, 34, 100, 2, '#c9b08e');
  fillP(0, 36, 100, 12, '#f2e2c8');
  fillP(0, 46, 100, 2, '#a87d4f');

  fillP(4, 3, 92, 1, '#7a949e');
  const flagCols = [accent, '#f9c22b', '#7ef7c8', accent, '#f9c22b'];
  for (let i = 0; i < 5; i++) {
    const fx = 10 + i * 19;
    fillP(fx, 4, 6, 2, flagCols[i]);
    fillP(fx + 1, 6, 4, 2, flagCols[i]);
    fillP(fx + 2, 8, 2, 1, flagCols[i]);
  }

  fillP(31, 4, 38, 9, '#1d313a');
  fillP(32, 5, 36, 7, '#fffdf7');
  fillP(32, 5, 36, 1, accent);
  fillP(32, 11, 36, 1, accent);
  ctx.fillStyle = '#1d313a';
  ctx.font = '13px "DungGeunMo", "Galmuri14", "Galmuri11", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((store && (store.shortName || store.name)) || '알바러시', 50 * px, 8.5 * px);

  drawRealWallClock(ctx, 10 * px, 15 * px, 4 * px);
  drawSkyWindow(ctx, 76 * px, 11 * px, 18 * px, 14 * px, skyMode, frame, '#8d5b3e');

  const bossSprite = (store && store.boss && store.boss.spriteId) || 'boss_r';
  if (drawBossFn) {
    drawBossFn(ctx, 17 * px, 27 * px, px, bossSprite, isTalking ? frame % 2 : 0);
  } else {
    drawBossPortrait(ctx, 15 * px, 23 * px, 1.5, bossSprite, frame, isTalking);
  }

  if (isTalking) {
    const bounce = frame % 2 === 0 ? 0 : -1;
    fillP(33, 18 + bounce, 7, 6, '#1d313a');
    fillP(34, 19 + bounce, 5, 4, '#fffdf7');
    fillP(32, 22 + bounce, 2, 2, '#fffdf7');
    ctx.fillStyle = accent;
    ctx.font = '12px "Silkscreen", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(frame % 2 === 0 ? '!' : '♪', 36.5 * px, (21 + bounce) * px);
  }

  // Bright honey-oak front counter desk
  fillP(0, 42, 100, 2, '#8d5b3e');
  fillP(0, 44, 100, 3, '#e6b680');
  fillP(0, 47, 100, 2, '#cf9962');
  fillP(0, 49, 100, 11, '#bd8550');
  for (let gx = 4; gx < 96; gx += 12) {
    fillP(gx, 51, 8, 6, '#a6703f');
    fillP(gx + 1, 52, 6, 4, '#cf9962');
  }

  const steamShift = frame % 2;
  fillP(41, 41, 3, 3, '#fffdf7');
  fillP(42 + steamShift, 38, 1, 2, '#c7dcd0');
  fillP(48, 42, 4, 2, '#f9c22b');
  fillP(49, 41, 2, 1, '#fbff86');
  fillP(56, 42, 4, 2, '#e7d5b3');
  fillP(89, 40, 4, 4, '#ad7757');
  fillP(90, 37, 3, 3, '#239063');
  fillP(89, 38, 2, 2, '#91db69');

  if (drawPlayerFn) {
    drawPlayerFn(ctx, 64 * px, 29 * px, px, profile || {}, Math.floor(animTime * 2) % 2);
  }
}
