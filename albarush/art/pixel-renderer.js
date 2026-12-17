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
  drawStoreAtmosphere,
  drawZoneStation,
  drawCustomerSprite,
  drawDowntownStreet,
  getSkyPhase,
  drawTutorialScene,
  drawOpeningPreview,
  drawStoreMiniGameArena,
  drawDeckStoreDiorama,
} from './pixel-assets.js';
import { isPixelAssetReady, drawPixelAsset, getRecoloredPlayerCanvas } from './sprite-loader.js';

export {
  drawBossPortrait,
  drawDowntownStreet,
  getSkyPhase,
  drawTutorialScene,
  drawOpeningPreview,
  drawStoreMiniGameArena,
  drawDeckStoreDiorama,
};

const SKIN_RAMPS = [
  { base: '#f6d5b8', hi: '#ffebd8', sh: '#d9ad8b', deep: '#b38162' },
  { base: '#e6ba91', hi: '#f5d2ae', sh: '#c4936c', deep: '#996a4a' },
  { base: '#cf9668', hi: '#e3b084', sh: '#a8724a', deep: '#7a4e32' },
  { base: '#a66b47', hi: '#bf835d', sh: '#804d30', deep: '#59331e' },
];
const HAIR_RAMPS = [
  { base: '#25212b', hi: '#4b4459', out: '#15121a' }, // 0 먹색
  { base: '#6b3f32', hi: '#99614a', out: '#3f221c' }, // 1 코코아
  { base: '#d6b287', hi: '#f2d9b8', out: '#8c6943' }, // 2 밀크티
  { base: '#546c9e', hi: '#84a2d9', out: '#2a3759' }, // 3 애쉬블루
  { base: '#e58aa8', hi: '#ffb8cf', out: '#994362' }, // 4 로즈핑크
  { base: '#a28cd4', hi: '#cabaf2', out: '#5a458c' }, // 5 라벤더
  { base: '#a4bcc4', hi: '#d6e8ed', out: '#526870' }, // 6 민트실버
  { base: '#8f2848', hi: '#c94d72', out: '#4a1528' }, // 7 체리와인
];
const OUTFIT_RAMPS = [
  { base: '#ea4f36', sh: '#b33831', hi: '#fb6b1d' }, // 0 코랄워크
  { base: '#18a999', sh: '#0f6e64', hi: '#4fd1c2' }, // 1 민트앞치마
  { base: '#3e8c67', sh: '#245940', hi: '#66b891' }, // 2 세이지자켓
  { base: '#c43b66', sh: '#7d1e3e', hi: '#e86890' }, // 3 체리니트
  { base: '#444152', sh: '#292633', hi: '#6d6880' }, // 4 차콜셋업
  { base: '#314882', sh: '#1e2c54', hi: '#5b77bd' }, // 5 네이비셔츠
  { base: '#f2e6cf', sh: '#c7b597', hi: '#fffdf7' }, // 6 크림가디건
  { base: '#9d87d4', sh: '#68529e', hi: '#c7b8f0' }, // 7 라벤더후드
];
const BOTTOM_RAMPS = [
  { base: '#2c3859', hi: '#465885', sh: '#1b2238' },
  { base: '#b89c74', hi: '#d4ba92', sh: '#876e4d' },
  { base: '#3c5442', hi: '#57785f', sh: '#243629' },
  { base: '#34323d', hi: '#504d5c', sh: '#1f1d26' },
];
const ITEM_COLORS = ['#f9c22b', '#8fd3ff', '#f04f78', '#c7dcd0'];

const BOSS_PALETTES = {
  boss_r: { hat: '#4d2b32', hatHi: '#7a4841', accent: '#ea4f36', coat: '#3e3546', coatHi: '#625565', visor: '#f9c22b', female: false },
  boss_i: { hat: '#323353', hatHi: '#484a77', accent: '#0eaf9b', coat: '#e7d5b3', coatHi: '#ffffff', visor: '#8fd3ff', female: false },
  boss_a: { hat: '#c32454', hatHi: '#f04f78', accent: '#f9c22b', coat: '#45293f', coatHi: '#625565', visor: '#e7d5b3', female: true },
  boss_s: { hat: '#7a4841', hatHi: '#ad7757', accent: '#239063', coat: '#e7d5b3', coatHi: '#ffffff', visor: '#239063', female: true },
  boss_e: { hat: '#2e222f', hatHi: '#625565', accent: '#f79617', coat: '#2e222f', coatHi: '#484a77', visor: '#f9c22b', female: false },
  boss_c: { hat: '#323353', hatHi: '#4d65b4', accent: '#4d65b4', coat: '#c7dcd0', coatHi: '#ffffff', visor: '#8fd3ff', female: false },
};

/**
 * 2025-2027 Ultra-Dense Semi-Realistic Hi-Bit 48x64 customizable character sprite (John/Jane).
 * Uses fine sub-pixel unit u = px * 0.25 (4x denser than 24x32!).
 * Strict Male vs Female differentiation:
 *  - Male: broader shoulders, sculpted jaw, sharp brows & realistic eyes (NO eye glint, NO blush), 4 male hairstyles.
 *  - Female: narrower shoulders, softer chin, cinched waist, eyelashes + eye glint + soft blush, 4 female hairstyles + optional pleated skirt.
 */
export function drawPlayerSprite(ctx, x, y, px, profile = {}, frame = 0, flipX = false) {
  const skin = SKIN_RAMPS[profile.skinTone != null ? profile.skinTone : 1] || SKIN_RAMPS[1];
  const hair = HAIR_RAMPS[profile.hair || 0] || HAIR_RAMPS[0];
  const outfit = OUTFIT_RAMPS[profile.outfit || 0] || OUTFIT_RAMPS[0];
  const bottom = BOTTOM_RAMPS[profile.bottom || 0] || BOTTOM_RAMPS[0];
  const itemCol = ITEM_COLORS[profile.commuteItem || 0] || ITEM_COLORS[0];
  const isFemale = profile.gender === 'female';
  const hairStyle = profile.hairStyle || 0;
  const outfitIdx = profile.outfit || 0;
  const accessory = profile.accessory || 0;

  const u = Math.max(1, px * 0.25);
  const f4 = Math.abs(frame) % 4;
  const bob = f4 === 1 || f4 === 3 ? -1 : 0;
  const ox = x + 8 * px - 24 * u;
  const oy = y + 16 * px - 62 * u;

  // Hi-Bit 48x64 JRPG Pixel-Art Sprite fast path
  const pKey = isFemale ? 'player_female' : 'player_male';
  if (isPixelAssetReady(pKey)) {
    const sw = Math.round(48 * u);
    const sh = Math.round(64 * u);
    const sx = Math.round(ox);
    const sy = Math.round(oy + bob * u);
    // Grounded soft contact shadow
    ctx.fillStyle = 'rgba(28, 22, 42, 0.28)';
    ctx.fillRect(Math.round(ox + 12 * u), Math.round(oy + 59 * u), Math.round(24 * u), Math.round(4 * u));
    ctx.fillRect(Math.round(ox + 15 * u), Math.round(oy + 58 * u), Math.round(18 * u), Math.round(6 * u));

    const rec = getRecoloredPlayerCanvas(isFemale ? 'female' : 'male', profile, hair.base, outfit.base, bottom.base);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flipX) {
      ctx.translate(sx + sw, sy);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(sx, sy);
    }
    if (rec) {
      ctx.drawImage(rec, 0, 0, rec.width, rec.height, 0, 0, sw, sh);
    } else {
      drawPixelAsset(ctx, pKey, 0, 0, sw, sh);
    }

    // Crisp pixel accessory overlays (glasses / sunglasses / headphones)
    const ar = (gx, gy, gw, gh, col) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(gx * u), Math.round(gy * u), Math.max(1, Math.round(gw * u)), Math.max(1, Math.round(gh * u)));
    };
    if (accessory === 1) {
      ar(16, 17, 7, 5, '#1d1626'); ar(25, 17, 7, 5, '#1d1626'); ar(23, 19, 2, 1, '#1d1626');
      ar(17, 18, 5, 3, 'rgba(220,245,255,0.45)'); ar(26, 18, 5, 3, 'rgba(220,245,255,0.45)');
    } else if (accessory === 2) {
      ar(15, 17, 8, 5, '#14121d'); ar(25, 17, 8, 5, '#14121d'); ar(23, 18, 2, 2, '#14121d');
      ar(17, 18, 2, 1, '#8fd3ff'); ar(27, 18, 2, 1, '#8fd3ff');
    } else if (profile.commuteItem === 2) {
      ar(12, 14, 3, 7, '#24182b'); ar(33, 14, 3, 7, '#24182b');
      ar(13, 15, 2, 5, '#ea4f36'); ar(33, 15, 2, 5, '#ea4f36');
    }
    ctx.restore();
    return;
  }

  const ink = '#2a1f36';
  const faceOut = skin.deep;
  const sway = f4 === 1 ? -1 : f4 === 3 ? 1 : 0;

  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(ox + gx * u), Math.round(oy + (gy + bob) * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };

  // 1) Soft layered oval ground contact shadow (grounded, no bob)
  ctx.fillStyle = 'rgba(42, 31, 54, 0.24)';
  ctx.fillRect(Math.round(ox + 13 * u), Math.round(oy + 60 * u), Math.round(22 * u), Math.round(3 * u));
  ctx.fillRect(Math.round(ox + 16 * u), Math.round(oy + 59 * u), Math.round(16 * u), Math.round(5 * u));

  // 2) Female back hair silhouette (lush organic tapered locks with subtle walk sway)
  if (isFemale) {
    if (hairStyle === 0) {
      // 0 긴생머리: silky waist-length straight hair tapering cleanly
      r(11, 12, 26, 20, hair.out);
      r(12, 13, 24, 19, hair.base);
      r(12 + sway, 31, 24, 10, hair.out);
      r(13 + sway, 31, 22, 9, hair.base);
      r(14 + sway, 40, 20, 4, hair.out);
      r(15 + sway, 40, 18, 3, hair.base);
      r(14, 18, 2, 20, hair.hi);
      r(32, 18, 2, 20, hair.hi);
    } else if (hairStyle === 1) {
      // 1 레이어드: trendy Seongsu layered wolf-bob with outward-flicked ends
      r(11, 12, 26, 17, hair.out);
      r(12, 13, 24, 15, hair.base);
      r(9, 25, 5, 5, hair.out); r(10, 25, 4, 4, hair.base);
      r(34, 25, 5, 5, hair.out); r(34, 25, 4, 4, hair.base);
      r(13, 24, 3, 2, hair.hi); r(32, 24, 3, 2, hair.hi);
    } else if (hairStyle === 2) {
      // 2 포니테일: lively side-swept high ponytail + flowing satin ribbon tails
      r(28, 5, 10, 6, hair.out);
      r(29, 6, 8, 4, hair.base);
      r(31 + sway, 10, 9, 18, hair.out);
      r(32 + sway, 10, 7, 17, hair.base);
      r(33 + sway, 27, 6, 5, hair.out);
      r(34 + sway, 27, 4, 4, hair.base);
      r(33 + sway, 12, 2, 14, hair.hi);
      // Twin satin ribbon bow & dangling tails
      r(26, 4, 6, 3, '#f04f78');
      r(27, 5, 4, 1, '#ffd1df');
      r(28, 7, 2, 6, '#f04f78');
      r(31, 7, 2, 5, '#c43b66');
    } else if (hairStyle === 3) {
      // 3 반묶음: elegant half-up pearl bow + soft cascading back waves
      r(11, 13, 26, 22, hair.out);
      r(12, 14, 24, 20, hair.base);
      r(13 + sway, 34, 22, 5, hair.out);
      r(14 + sway, 34, 20, 4, hair.base);
      r(14, 19, 2, 14, hair.hi); r(32, 19, 2, 14, hair.hi);
      r(18, 3, 12, 3, '#f06285');
      r(23, 3, 2, 3, '#fffdf7'); // pearl center
    } else if (hairStyle === 4) {
      // 4 웨이브펌: romantic scalloped S-curl waves cascading past shoulders
      r(10, 13, 28, 25, hair.out);
      r(11, 14, 26, 23, hair.base);
      r(9, 18, 3, 6, hair.out); r(10, 19, 2, 5, hair.base);
      r(36, 18, 3, 6, hair.out); r(36, 19, 2, 5, hair.base);
      r(10 + sway, 28, 4, 7, hair.out); r(11 + sway, 29, 3, 6, hair.base);
      r(34 + sway, 28, 4, 7, hair.out); r(34 + sway, 29, 3, 6, hair.base);
      r(12, 21, 2, 4, hair.hi); r(34, 21, 2, 4, hair.hi);
      r(13 + sway, 31, 2, 4, hair.hi); r(33 + sway, 31, 2, 4, hair.hi);
    } else {
      // 5 양갈래번: adorable high space-buns with dangling satin ribbons
      r(8, 3, 8, 8, hair.out); r(9, 4, 6, 6, hair.base); r(10, 4, 3, 2, hair.hi);
      r(32, 3, 8, 8, hair.out); r(33, 4, 6, 6, hair.base); r(35, 4, 3, 2, hair.hi);
      r(12, 10, 4, 2, '#f06285'); r(11, 12, 2, 4, '#f06285');
      r(32, 10, 4, 2, '#f06285'); r(35, 12, 2, 4, '#f06285');
    }
  }

  // 3) Legs & Stylized Footwear (dynamic stance + walk cycle)
  const stepL = f4 === 1 ? -1 : 0;
  const stepR = f4 === 3 ? -1 : 0;
  const isSkirt = isFemale && profile.bottom === 2;

  if (isSkirt) {
    // Pleated tartan mini-skirt + crisp crew socks + Mary-Jane loafers
    const skBase = '#3b2e58';
    const skHi = '#5a4882';
    const skSh = '#221936';
    r(15, 44, 18, 8, skSh);
    r(14, 46, 20, 6, skSh);
    r(15, 45, 18, 6, skBase);
    for (let pxS = 17; pxS <= 31; pxS += 4) {
      r(pxS, 45, 1, 6, skSh);
      r(pxS + 1, 45, 1, 5, skHi);
    }
    r(15, 49, 18, 1, '#f4b829'); // tartan accent stripe
    r(18, 52, 4, 4 + stepL, skin.base); r(18, 52, 1, 4 + stepL, skin.sh);
    r(26, 52, 4, 4 + stepR, skin.base); r(29, 52, 1, 4 + stepR, skin.sh);
    r(18, 55 + stepL, 4, 3, '#fffdf7'); r(18, 55 + stepL, 4, 1, '#e36b88');
    r(26, 55 + stepR, 4, 3, '#fffdf7'); r(26, 55 + stepR, 4, 1, '#e36b88');
  } else {
    const legW = isFemale ? 5 : 6;
    const lx = isFemale ? 17 : 16;
    const rx = 26;
    r(lx - 1, 45, legW + 2, 13 + stepL, bottom.sh);
    r(lx, 45, legW, 12 + stepL, bottom.base);
    r(lx + 1, 46, 2, 10 + stepL, bottom.hi);
    r(lx, 55 + stepL, legW, 2, bottom.hi); // selvedge cuff
    r(rx - 1, 45, legW + 2, 13 + stepR, bottom.sh);
    r(rx, 45, legW, 12 + stepR, bottom.base);
    r(rx + 1, 46, 2, 10 + stepR, bottom.hi);
    r(rx, 55 + stepR, legW, 2, bottom.hi);
    if (!isFemale && profile.bottom === 2) {
      r(lx, 49, 2, 3, bottom.hi);
      r(rx + legW - 2, 49, 2, 3, bottom.hi);
    }
    r(isFemale ? 16 : 15, 44, isFemale ? 16 : 18, 2, ink);
    r(22, 44, 4, 2, '#f4b829');
  }

  // Chunky retro sneakers / loafers with crisp midsole & accent stripe
  const shL = isFemale ? 17 : 15;
  const shR = isFemale ? 25 : 26;
  const shW = isFemale ? 6 : 7;
  const shoeMain = isSkirt ? '#4f263c' : '#353e54';
  const shoeStripe = isSkirt ? '#f4b829' : outfit.hi;
  r(shL, 57 + stepL, shW, 4, ink);
  r(shL + 1, 58 + stepL, shW - 2, 2, shoeMain);
  r(shL + 2, 58 + stepL, 2, 1, shoeStripe);
  r(shL + 1, 60 + stepL, shW - 2, 1, '#fffdf7');
  r(shR, 57 + stepR, shW, 4, ink);
  r(shR + 1, 58 + stepR, shW - 2, 2, shoeMain);
  r(shR + 2, 58 + stepR, 2, 1, shoeStripe);
  r(shR + 1, 60 + stepR, shW - 2, 1, '#fffdf7');

  // 4) 8 COMPLETELY DISTINCT FASHION OUTFITS (gy = 29..45, ZERO generic apron covering everything!)
  const shLeft = isFemale ? 16 : 14;
  const torW = isFemale ? 16 : 20;
  const armL = f4 === 1 ? -1 : f4 === 3 ? 1 : 0;
  const armLX = isFemale ? 12 : 10;
  const armRX = isFemale ? 32 : 34;

  // Base sculpted torso silhouette with sloped shoulders
  r(shLeft + 1, 29, torW - 2, 2, outfit.sh);
  r(shLeft, 31, torW, 14, outfit.sh);
  r(shLeft + 1, 30, torW - 2, 14, outfit.base);
  r(shLeft + 2, 30, torW - 4, 2, outfit.hi);

  // Bespoke fashion details per outfit index (0..7)
  let sleeveBase = outfit.base;
  let sleeveHi = outfit.hi;
  let sleeveSh = outfit.sh;

  if (outfitIdx === 0) {
    // 0 코랄워크: Cropped utility workwear jacket + dark collar + silver zip + chest flap pockets
    r(18, 29, 12, 3, '#2d2233');
    r(21, 30, 6, 14, '#fffdf7'); // inner white tee
    r(20, 30, 1, 14, '#cbd5e1'); // silver zip left
    r(27, 30, 1, 14, '#cbd5e1'); // silver zip right
    r(shLeft + 2, 35, 4, 4, outfit.sh); r(shLeft + 2, 35, 4, 1, '#f4b829'); // left flap pocket
    r(shLeft + torW - 6, 35, 4, 4, outfit.sh); r(shLeft + torW - 6, 35, 4, 1, '#f4b829');
  } else if (outfitIdx === 1) {
    // 1 민트앞치마: Crisp white rolled-sleeve café shirt + coral bandana + Seongsu mint waist-apron
    r(shLeft + 1, 30, torW - 2, 14, '#fffdf7');
    r(shLeft + 1, 30, 2, 14, '#dce8e4');
    r(shLeft + torW - 3, 30, 2, 14, '#dce8e4');
    sleeveBase = '#fffdf7'; sleeveHi = '#ffffff'; sleeveSh = '#c9dbd5';
    r(20, 30, 8, 3, '#ea4f36'); r(22, 33, 4, 2, '#f4b829'); // stylish neck bandana
    r(shLeft + 2, 35, torW - 4, 10, '#0f766e');
    r(shLeft + 3, 36, torW - 6, 9, '#18a999');
    r(shLeft + 3, 35, 2, 1, '#f4b829'); r(shLeft + torW - 5, 35, 2, 1, '#f4b829'); // brass rings
    r(21, 39, 6, 4, '#0f766e'); r(22, 40, 4, 2, '#7ef7c8');
  } else if (outfitIdx === 2) {
    // 2 세이지자켓: Oversized varsity bomber jacket with cream contrast sleeves & striped knit trim!
    sleeveBase = '#f7efe0'; sleeveHi = '#fffdf7'; sleeveSh = '#c9bca3';
    r(19, 29, 10, 3, '#1d313a'); r(20, 30, 8, 1, '#fffdf7'); // varsity rib collar
    r(23, 31, 2, 13, '#fffdf7'); // snap placket
    r(23, 33, 2, 1, '#f4b829'); r(23, 37, 2, 1, '#f4b829'); r(23, 41, 2, 1, '#f4b829');
    r(shLeft + 2, 34, 4, 4, '#f4b829'); r(shLeft + 3, 35, 2, 2, '#1d313a'); // varsity letter patch
    r(shLeft + 1, 42, torW - 2, 2, '#1d313a'); r(shLeft + 1, 43, torW - 2, 1, '#fffdf7');
  } else if (outfitIdx === 3) {
    // 3 체리니트: Cozy berry cable-knit cardigan + crisp white Peter-Pan collar + pearl buttons
    r(18, 29, 12, 3, '#fffdf7'); r(19, 31, 4, 2, '#fffdf7'); r(25, 31, 4, 2, '#fffdf7');
    r(23, 32, 2, 12, outfit.sh);
    r(23, 34, 2, 1, '#fffdf7'); r(23, 38, 2, 1, '#fffdf7'); r(23, 42, 2, 1, '#fffdf7'); // pearls
    r(shLeft + 3, 34, 1, 8, outfit.hi); r(shLeft + torW - 4, 34, 1, 8, outfit.hi); // knit cables
  } else if (outfitIdx === 4) {
    // 4 차콜셋업: Chic tailored cropped blazer + cream turtleneck + gold lapel pin
    r(20, 29, 8, 15, '#fff8eb'); // cream turtleneck
    r(21, 29, 6, 3, '#f0e2c8');
    r(18, 30, 3, 8, '#5b566e'); r(27, 30, 3, 8, '#5b566e'); // notched lapels
    r(shLeft + 3, 34, 2, 2, '#f4b829'); // gold lapel pin
    r(22, 40, 4, 2, '#2d2233'); // blazer button closure
  } else if (outfitIdx === 5) {
    // 5 네이비셔츠: Crisp navy Oxford overshirt worn open over white graphic tee
    r(20, 29, 8, 15, '#fffdf7');
    r(22, 35, 4, 4, '#ea4f36'); r(23, 36, 2, 2, '#f4b829'); // cute chest tee print
    r(18, 29, 3, 4, outfit.hi); r(27, 29, 3, 4, outfit.hi); // open shirt collar
    r(shLeft + 2, 34, 3, 4, outfit.hi); // breast pocket
  } else if (outfitIdx === 6) {
    // 6 크림가디건: Preppy butter-cream V-neck cardigan with navy/gold stripe trim & ribbon tie
    r(20, 29, 8, 5, '#fffdf7');
    r(22, 30, 4, 4, '#ea4f6d'); r(23, 31, 2, 2, '#f4b829'); // preppy ribbon/tie
    r(19, 30, 2, 14, '#2c3d6e'); r(27, 30, 2, 14, '#2c3d6e'); // navy V-trim
    r(shLeft + 1, 42, torW - 2, 2, '#2c3d6e');
    r(shLeft + 1, 43, torW - 2, 1, '#f4b829');
  } else {
    // 7 라벤더후드: Oversized pastel-lavender streetwear hoodie + white drawstrings + kangaroo pocket
    r(18, 29, 12, 4, outfit.hi); // cozy hood collar
    r(21, 31, 1, 6, '#fffdf7'); r(26, 31, 1, 6, '#fffdf7'); // hood drawstrings
    r(19, 38, 10, 5, outfit.sh); r(20, 39, 8, 3, outfit.hi); // kangaroo pocket
    r(shLeft + 1, 43, torW - 2, 2, outfit.sh);
  }
  if (isFemale) {
    r(16, 39, 1, 5, outfit.sh);
    r(31, 39, 1, 5, outfit.sh);
  }

  // 5) Lively Relaxed Arms (slight hip-resting / energetic swing posture)
  r(armLX + 1, 30 + armL, 3, 2, sleeveSh);
  r(armLX, 31 + armL, 4, 9, sleeveSh);
  r(armLX + 1, 31 + armL, 2, 8, sleeveBase);
  r(armLX + 1, 31 + armL, 1, 7, sleeveHi);
  r(armLX + 1, 39 + armL, 2, 3, skin.base);
  r(armLX + 1, 41 + armL, 2, 1, skin.sh);

  r(armRX, 30 - armL, 3, 2, sleeveSh);
  r(armRX, 31 - armL, 4, 9, sleeveSh);
  r(armRX + 1, 31 - armL, 2, 8, sleeveBase);
  r(armRX + 2, 31 - armL, 1, 7, sleeveSh);
  r(armRX + 1, 39 - armL, 2, 3, skin.base);
  r(armRX + 1, 41 - armL, 2, 1, skin.sh);

  // 6) Commute Item Props (crossbody strap / insulated tumbler / headphones)
  const cItem = profile.commuteItem || 0;
  if (cItem === 0) {
    // Diagonal crossbody strap + trendy messenger bag
    r(19, 31, 2, 2, '#2d2233'); r(21, 33, 2, 2, '#2d2233'); r(24, 36, 2, 2, '#2d2233'); r(27, 39, 2, 2, '#2d2233');
    r(armRX + 1, 39 - armL, 7, 8, ink);
    r(armRX + 2, 40 - armL, 5, 6, itemCol);
    r(armRX + 2, 40 - armL, 5, 2, '#fff3b8');
    r(armRX + 4, 42 - armL, 1, 2, '#7a4841');
  } else if (cItem === 1) {
    r(armRX + 2, 36 - armL, 5, 9, ink);
    r(armRX + 3, 37 - armL, 3, 7, itemCol);
    r(armRX + 3, 37 - armL, 1, 6, '#ffffff');
    r(armRX + 2, 35 - armL, 5, 2, '#fffdf7');
  } else if (cItem === 3) {
    r(armLX - 4, 31, 5, 16, ink);
    r(armLX - 3, 32, 3, 14, itemCol);
    r(armLX - 2, 33, 1, 12, '#fff3b8');
    r(armLX - 5, 34, 1, 3, '#f4b829'); r(armLX - 5, 42, 1, 3, '#f4b829');
  }

  // 7) Neck & Expressive Larger Sculpted Head (gy = 6..28, true stepped pixel curves!)
  r(21, 26, 6, 4, skin.sh);
  r(22, 26, 4, 3, skin.base);
  // Ears
  r(13, 17, 2, 4, skin.sh); r(14, 18, 1, 2, skin.base);
  r(33, 17, 2, 4, skin.sh); r(33, 18, 1, 2, skin.base);

  // Curved oval head contour (wider expressive indie chibi proportions)
  r(17, 7, 14, 1, faceOut);
  r(15, 8, 18, 1, faceOut);
  r(14, 9, 20, 15, faceOut);
  r(15, 8, 18, 16, skin.base);
  if (isFemale) {
    r(15, 23, 18, 2, faceOut);
    r(17, 25, 14, 2, faceOut);
    r(20, 27, 8, 1, faceOut);
    r(16, 23, 16, 2, skin.base);
    r(18, 25, 12, 1, skin.base);
    r(20, 26, 8, 1, skin.sh);
  } else {
    r(15, 23, 18, 2, faceOut);
    r(17, 25, 14, 2, faceOut);
    r(19, 27, 10, 1, faceOut);
    r(16, 23, 16, 2, skin.base);
    r(18, 25, 12, 1, skin.base);
    r(19, 26, 10, 1, skin.sh);
  }
  // Soft forehead & cheekbone glow
  r(18, 10, 12, 2, skin.hi);
  r(16, 20, 2, 2, skin.hi);
  r(30, 20, 2, 2, skin.hi);
  r(23, 20, 2, 1, skin.sh);

  // 8) High-Charm Expressive Indie Eyes & Expressions
  if (isFemale) {
    // Delicate arched brows
    r(17, 14, 4, 1, hair.out); r(27, 14, 4, 1, hair.out);
    // Winged dark-plum upper lash line
    r(16, 16, 6, 1, ink); r(26, 16, 6, 1, ink);
    r(16, 17, 1, 1, ink); r(31, 17, 1, 1, ink); // outer wing flick
    // Large luminous 3-tone indie eyes (4x4)
    r(17, 17, 4, 4, '#2b1e3d'); r(27, 17, 4, 4, '#2b1e3d');
    r(17, 19, 4, 2, '#5c4785'); r(27, 19, 4, 2, '#5c4785');
    r(18, 20, 2, 1, '#9b85c9'); r(28, 20, 2, 1, '#9b85c9');
    // Crisp 2-pixel sparkle catchlights
    r(17, 17, 1, 2, '#ffffff'); r(27, 17, 1, 2, '#ffffff');
    r(20, 20, 1, 1, '#ffe6f2'); r(30, 20, 1, 1, '#ffe6f2');
    // Soft peach-rose cheek blush
    r(15, 21, 3, 1, '#f79eb0'); r(30, 21, 3, 1, '#f79eb0');
    // Sweet warm smile
    r(22, 23, 4, 1, '#d66678');
    r(23, 24, 2, 1, '#f294a2');
  } else {
    // Confident crisp brows
    r(16, 14, 5, 1, hair.out); r(27, 14, 5, 1, hair.out);
    // Handsome expressive cool eyes (4x3 with subtle glint so he looks ALIVE!)
    r(16, 16, 5, 1, ink); r(27, 16, 5, 1, ink);
    r(16, 17, 5, 3, '#fffdf7'); r(27, 17, 5, 3, '#fffdf7');
    r(17, 17, 3, 3, '#222038'); r(28, 17, 3, 3, '#222038');
    r(17, 19, 3, 1, '#4d6091'); r(28, 19, 3, 1, '#4d6091');
    r(17, 17, 1, 1, '#e6f2ff'); r(28, 17, 1, 1, '#e6f2ff'); // subtle living glint
    // Relaxed charismatic smirk
    r(21, 23, 5, 1, skin.deep);
    r(26, 22, 1, 1, skin.sh);
  }

  // 9) Sculpted Organic Hairstyles (All 6 Male / All 6 Female with Curved Sheen Arcs!)
  if (!isFemale) {
    if (hairStyle === 0) {
      // 0 투블럭: layered feathered bangs + stray crown tuft + clean faded sides
      r(22, 2, 3, 2, hair.out); r(23, 3, 2, 2, hair.base); // lively crown tuft
      r(16, 3, 16, 2, hair.out);
      r(13, 5, 22, 7, hair.out);
      r(14, 4, 20, 7, hair.base);
      r(17, 5, 5, 1, hair.hi); r(25, 5, 5, 1, hair.hi); r(20, 6, 3, 1, hair.hi);
      // Feathered jagged bangs
      r(15, 10, 3, 4, hair.base); r(19, 10, 4, 3, hair.base);
      r(24, 10, 3, 4, hair.base); r(28, 10, 5, 3, hair.base);
      r(13, 11, 2, 6, hair.out); r(33, 11, 2, 6, hair.out);
    } else if (hairStyle === 1) {
      // 1 쉼표펌: fluffy crown + iconic curved comma bang sweeping over forehead
      r(15, 2, 18, 2, hair.out);
      r(12, 4, 24, 8, hair.out);
      r(13, 3, 22, 8, hair.base);
      r(16, 5, 6, 1, hair.hi); r(25, 5, 6, 1, hair.hi);
      r(14, 10, 6, 4, hair.base);
      r(19, 12, 3, 3, hair.base); r(21, 13, 2, 2, hair.out); // comma hook!
      r(26, 10, 7, 4, hair.base);
      r(13, 11, 2, 6, hair.base); r(33, 11, 2, 6, hair.base);
    } else if (hairStyle === 2) {
      // 2 애즈펌: airy center-parted curtain bangs with clean forehead V-arch
      r(15, 2, 18, 2, hair.out);
      r(12, 4, 24, 7, hair.out);
      r(13, 3, 22, 7, hair.base);
      r(16, 5, 5, 1, hair.hi); r(27, 5, 5, 1, hair.hi);
      r(13, 9, 9, 5, hair.base); r(14, 13, 5, 2, hair.out);
      r(26, 9, 9, 5, hair.base); r(29, 13, 5, 2, hair.out);
      r(13, 11, 2, 6, hair.base); r(33, 11, 2, 6, hair.base);
    } else if (hairStyle === 3) {
      // 3 올백: sharp swept-back pomade with sheen + charismatic stray strand
      r(16, 2, 16, 2, hair.out);
      r(14, 4, 20, 6, hair.out);
      r(15, 3, 18, 6, hair.base);
      r(18, 4, 6, 1, hair.hi); r(26, 4, 4, 1, hair.hi);
      r(19, 6, 10, 1, hair.hi);
      r(16, 9, 2, 4, hair.base); // charismatic stray lock
      r(14, 9, 1, 6, hair.out); r(33, 9, 1, 6, hair.out);
    } else if (hairStyle === 4) {
      // 4 볼캡: cool street baseball cap with contrast panel & pixel patch + peeking hair
      r(16, 3, 16, 1, ink);
      r(13, 4, 22, 7, ink);
      r(14, 4, 20, 6, outfit.base);
      r(17, 5, 14, 1, outfit.hi);
      r(21, 6, 6, 3, '#fffdf7'); r(22, 7, 4, 1, '#ea4f36'); // cap emblem
      r(12, 10, 25, 2, outfit.sh); r(13, 11, 23, 1, ink); // curved visor
      r(14, 12, 3, 4, hair.base); r(31, 12, 3, 4, hair.base);
    } else {
      // 5 비니: slouchy ribbed knit beanie with woven tag + peeking bangs
      r(16, 1, 16, 2, outfit.sh);
      r(13, 3, 22, 7, outfit.base);
      r(16, 3, 2, 6, outfit.hi); r(23, 3, 2, 6, outfit.hi); r(30, 3, 2, 6, outfit.hi);
      r(12, 9, 24, 3, outfit.sh); r(13, 10, 22, 1, outfit.hi);
      r(29, 9, 4, 3, '#fffdf7'); // woven beanie label
      r(15, 12, 4, 3, hair.base); r(29, 12, 4, 3, hair.base);
    }
  } else {
    // Female sculpted crown + curved sheen halo + delicate face-framing locks
    r(16, 3, 16, 1, hair.out);
    r(13, 4, 22, 7, hair.out);
    r(14, 4, 20, 6, hair.base);
    r(17, 5, 5, 1, hair.hi); r(25, 5, 6, 1, hair.hi); r(22, 6, 3, 1, hair.hi);
    if (hairStyle === 0 || hairStyle === 3) {
      r(14, 10, 5, 3, hair.base); r(22, 10, 4, 2, hair.base); r(29, 10, 5, 3, hair.base);
      r(13, 11, 2, 16, hair.base); r(33, 11, 2, 16, hair.base);
    } else if (hairStyle === 1) {
      r(14, 10, 6, 4, hair.base); r(28, 10, 6, 4, hair.base);
      r(13, 12, 3, 13, hair.base); r(32, 12, 3, 13, hair.base);
    } else if (hairStyle === 4) {
      r(14, 10, 5, 3, hair.base); r(29, 10, 5, 3, hair.base);
      r(12, 12, 3, 15, hair.base); r(33, 12, 3, 15, hair.base);
    } else if (hairStyle === 5) {
      r(15, 10, 4, 3, hair.base); r(22, 10, 4, 2, hair.base); r(29, 10, 4, 3, hair.base);
      r(13, 11, 2, 8, hair.base); r(33, 11, 2, 8, hair.base);
    } else {
      r(14, 10, 4, 3, hair.base); r(30, 10, 4, 3, hair.base);
      r(13, 11, 2, 8, hair.base); r(33, 11, 2, 8, hair.base);
    }
  }

  // 10) Accessories aligned flush with sculpted head + Studio Headphones
  if (accessory === 1) {
    r(15, 16, 7, 5, ink); r(26, 16, 7, 5, ink); r(22, 17, 4, 1, ink);
    ctx.fillStyle = 'rgba(170, 228, 255, 0.34)';
    ctx.fillRect(Math.round(ox + 16 * u), Math.round(oy + (17 + bob) * u), Math.round(5 * u), Math.round(3 * u));
    ctx.fillRect(Math.round(ox + 27 * u), Math.round(oy + (17 + bob) * u), Math.round(5 * u), Math.round(3 * u));
  } else if (accessory === 2) {
    r(15, 16, 7, 5, ink); r(26, 16, 7, 5, ink); r(22, 17, 4, 1, '#f4b829');
    r(16, 17, 5, 3, '#1e182e'); r(27, 17, 5, 3, '#1e182e');
    r(17, 17, 2, 1, '#ffe694'); r(28, 17, 2, 1, '#ffe694');
  } else if (accessory === 3) {
    if (isFemale) {
      r(28, 9, 6, 3, '#f04f78'); r(30, 9, 2, 3, '#fff3b8');
    } else {
      r(13, 20, 2, 2, '#e2ebf5');
    }
  } else if (accessory === 4) {
    if (isFemale) {
      r(13, 20, 2, 3, '#fffdf7'); r(33, 20, 2, 3, '#fffdf7');
    } else {
      r(20, 30, 8, 2, '#e2ebf5'); r(23, 32, 2, 2, '#fff3b8');
    }
  } else if (accessory === 5) {
    if (isFemale) {
      r(13, 1, 22, 5, '#c43b66'); r(16, 0, 15, 3, '#f06e96'); r(23, 0, 2, 2, '#fff3b8');
    } else {
      r(13, 9, 22, 2, '#18a999'); r(16, 9, 6, 1, '#8ef5d4');
    }
  }
  if (cItem === 2) {
    r(11, 15, 3, 6, itemCol); r(34, 15, 3, 6, itemCol);
    r(14, 3, 20, 2, itemCol); r(17, 3, 14, 1, '#fff3b8');
  }
}

/**
 * Iconic Commercial-Grade 48x64 Store Boss Sprites (all 6 bosses).
 * Distinct silhouettes, expressive faces, bespoke layered clothing & held signature props!
 */
export function drawBossSprite(ctx, x, y, px, spriteId = 'boss_r', frame = 0) {
  const u = Math.max(1, px * 0.25);
  const bob = Math.abs(frame) % 2 === 0 ? 0 : -1;
  const ox = x + 8 * px - 24 * u;
  const oy = y + 16 * px - 62 * u;

  if (isPixelAssetReady(spriteId)) {
    ctx.fillStyle = 'rgba(28, 22, 42, 0.28)';
    ctx.fillRect(Math.round(ox + 12 * u), Math.round(oy + 59 * u), Math.round(24 * u), Math.round(4 * u));
    drawPixelAsset(ctx, spriteId, ox, oy + bob * u, 48 * u, 64 * u);
    return;
  }

  const pal = BOSS_PALETTES[spriteId] || BOSS_PALETTES.boss_r;
  const skin = pal.female ? '#f7d4b8' : '#e6b892';
  const skinHi = pal.female ? '#ffebd9' : '#f5d2b0';
  const skinSh = pal.female ? '#d4a17e' : '#c28e67';
  const skinDeep = '#915f44';
  const ink = '#2a1f36';

  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(ox + gx * u), Math.round(oy + (gy + bob) * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };

  // Soft oval contact shadow
  ctx.fillStyle = 'rgba(42, 31, 54, 0.24)';
  ctx.fillRect(Math.round(ox + 13 * u), Math.round(oy + 60 * u), Math.round(22 * u), Math.round(3 * u));

  // Back hair for female bosses
  if (spriteId === 'boss_a') {
    r(11, 12, 26, 18, '#4d2034');
    r(12, 13, 24, 16, '#7a3352');
    r(13, 18, 2, 10, '#f06285'); // pink inner highlight!
    r(33, 18, 2, 10, '#f06285');
  } else if (spriteId === 'boss_s') {
    r(11, 12, 26, 17, '#6b3b30');
    r(12, 13, 24, 15, '#8f5243');
    r(13, 16, 2, 10, '#b87663');
    r(33, 16, 2, 10, '#b87663');
  }

  // Legs & bespoke footwear
  const legW = pal.female ? 5 : 6;
  const lx = pal.female ? 17 : 16;
  r(lx, 47, legW, 11, '#2f293d');
  r(26, 47, legW, 11, '#2f293d');
  r(lx + 1, 48, 2, 9, '#49415c');
  r(27, 48, 2, 9, '#49415c');
  r(lx - 1, 57, legW + 1, 4, ink);
  r(26, 57, legW + 1, 4, ink);
  r(lx, 59, legW - 1, 1, '#fffdf7');
  r(27, 59, legW - 1, 1, '#fffdf7');

  // Bespoke Boss Outfits & Silhouettes (gy = 29..47)
  const shL = pal.female ? 15 : 13;
  const torW = pal.female ? 18 : 22;
  r(shL + 1, 29, torW - 2, 2, ink);
  r(shL, 31, torW, 17, ink);

  if (spriteId === 'boss_r') {
    // 강철수: Broad quilted coral-orange utility vest over dark rolled-sleeve henley
    r(14, 30, 20, 17, '#342d3f');
    r(16, 30, 16, 17, '#ea4f36');
    r(17, 34, 14, 1, '#c43b24'); r(17, 39, 14, 1, '#c43b24'); // quilted seams
    r(22, 30, 4, 17, '#2a1f36'); r(23, 31, 2, 15, '#59657d');
    r(29, 34, 4, 2, '#f4b829');
    // Arms (rolled sleeves showing forearms) + GLEAMING CHROME WRENCH held on right!
    r(10, 31, 4, 10, ink); r(11, 31, 2, 5, '#342d3f'); r(11, 36, 2, 5, skin);
    r(34, 31, 4, 10, ink); r(35, 31, 2, 5, '#342d3f'); r(35, 36, 2, 5, skin);
    r(38, 26, 3, 16, '#8fa3b3'); r(39, 27, 1, 14, '#eef7fc'); // chrome wrench handle
    r(36, 23, 7, 4, '#8fa3b3'); r(38, 23, 3, 2, '#eef7fc'); // wrench jaw
  } else if (spriteId === 'boss_i') {
    // 이박사: Flowing open ivory lab-coat over dark pixel-heart tee + cyan lanyard + RETRO HANDHELD CONSOLE!
    r(14, 30, 20, 17, '#fffdf7');
    r(14, 30, 2, 17, '#dfd3be'); r(32, 30, 2, 17, '#dfd3be');
    r(19, 30, 10, 17, '#2d3352'); // dark pixel tee
    r(22, 35, 4, 3, '#0eaf9b'); r(23, 36, 2, 1, '#7ef7c8'); // pixel heart emblem
    r(21, 30, 1, 9, '#f4b829'); r(26, 30, 1, 9, '#f4b829'); // lanyard
    r(10, 31, 4, 10, ink); r(11, 31, 2, 8, '#fffdf7'); r(11, 39, 2, 2, skin);
    r(34, 31, 4, 10, ink); r(35, 31, 2, 8, '#fffdf7'); r(35, 39, 2, 2, skin);
    // Glowing retro handheld console in right hand
    r(36, 34, 7, 9, ink); r(37, 35, 5, 7, '#0eaf9b');
    r(38, 36, 3, 3, '#fbff86'); r(38, 40, 1, 1, '#ea4f36'); r(40, 40, 1, 1, '#ffffff');
  } else if (spriteId === 'boss_a') {
    // 최아람: Chic cropped charcoal jacket + cream turtleneck + flowing golden scarf + PANTONE SWATCH FAN!
    r(16, 30, 16, 17, '#3f344a');
    r(20, 30, 8, 8, '#fff8eb');
    r(17, 30, 14, 4, '#f4b829'); // golden scarf
    r(26, 33, 4, 12, '#f4b829'); r(27, 34, 2, 10, '#ffe694');
    r(12, 31, 4, 10, ink); r(13, 31, 2, 8, '#3f344a'); r(13, 39, 2, 2, skin);
    r(32, 31, 4, 10, ink); r(33, 31, 2, 8, '#3f344a'); r(33, 39, 2, 2, skin);
    // Colorful Pantone swatch fan in right hand
    r(35, 35, 3, 7, '#f04f78'); r(37, 34, 3, 7, '#f4b829'); r(39, 36, 3, 6, '#5ec4ff');
  } else if (spriteId === 'boss_s') {
    // 한소라: Cozy sage-green chunky cardigan over cream linen café dress + STEAMING LATTE MUG!
    r(16, 30, 16, 17, '#2d946b');
    r(19, 30, 10, 17, '#fffdf7');
    r(19, 30, 1, 17, '#e6d8be'); r(28, 30, 1, 17, '#e6d8be');
    r(22, 36, 4, 3, '#2d946b'); r(23, 37, 2, 1, '#98e6a8'); // embroidered leaf/paw
    r(12, 31, 4, 10, ink); r(13, 31, 2, 8, '#2d946b'); r(13, 39, 2, 2, skin);
    r(32, 31, 4, 10, ink); r(33, 31, 2, 8, '#2d946b'); r(33, 39, 2, 2, skin);
    // Steaming latte mug in right hand
    r(36, 36, 6, 6, ink); r(37, 37, 4, 4, '#fffdf7'); r(37, 37, 4, 1, '#a66b47');
    r(38, 33 - (frame % 2), 1, 2, '#d8ebe4'); r(40, 32 - (frame % 2), 1, 2, '#d8ebe4');
  } else if (spriteId === 'boss_e') {
    // 박대표: Double-breasted charcoal tuxedo blazer + satin lapels + champagne-gold tie + GOLDEN AUCTION GAVEL!
    r(14, 30, 20, 17, '#292336');
    r(15, 30, 18, 2, '#4c4669');
    r(19, 30, 10, 17, '#fffdf7');
    r(17, 31, 3, 9, '#4c4669'); r(28, 31, 3, 9, '#4c4669'); // satin peak lapels
    r(23, 30, 2, 17, '#f4b829'); r(16, 35, 3, 2, '#ffe694'); // tie & pocket square
    r(10, 31, 4, 10, ink); r(11, 31, 2, 8, '#292336'); r(11, 39, 2, 2, skin);
    r(34, 31, 4, 10, ink); r(35, 31, 2, 8, '#292336'); r(35, 39, 2, 2, skin);
    // Gleaming golden auction gavel!
    r(37, 30, 2, 12, '#8d5b3e');
    r(34, 27, 8, 4, '#f4b829'); r(35, 28, 6, 1, '#fff3b8');
  } else {
    // 정기준: Pale-sky shirt + tailored dark-navy sweater vest + royal-blue tie + CLIPBOARD!
    r(14, 30, 20, 17, '#eaf5fc');
    r(16, 32, 16, 15, '#2b3a67'); // navy sweater vest
    r(21, 30, 6, 5, '#eaf5fc');
    r(23, 30, 2, 14, '#4664b8'); r(23, 36, 2, 1, '#e2ebf5'); // tie + silver clip
    r(28, 35, 4, 3, '#fffdf7'); r(29, 36, 2, 1, '#4664b8'); // staff badge
    r(10, 31, 4, 10, ink); r(11, 31, 2, 8, '#eaf5fc'); r(11, 39, 2, 2, skin);
    r(34, 31, 4, 10, ink); r(35, 31, 2, 8, '#eaf5fc'); r(35, 39, 2, 2, skin);
    // Clipboard in right hand
    r(36, 33, 7, 10, '#7a4841'); r(37, 35, 5, 7, '#fffdf7'); r(38, 33, 3, 2, '#9babbf');
    r(38, 37, 3, 1, '#4664b8'); r(38, 39, 3, 1, '#4664b8');
  }

  // Sculpted Larger Rounded Head (gy = 7..28)
  r(21, 26, 6, 4, skinSh);
  r(13, 17, 2, 4, skinSh); r(33, 17, 2, 4, skinSh);
  r(17, 7, 14, 1, skinDeep);
  r(15, 8, 18, 1, skinDeep);
  r(14, 9, 20, 15, skinDeep);
  r(15, 8, 18, 16, skin);
  r(16, 23, 16, 3, skinDeep);
  r(17, 23, 14, 2, skin);
  r(19, 25, 10, 1, skinSh);
  r(18, 10, 12, 2, skinHi);
  r(23, 20, 2, 1, skinSh);

  if (spriteId === 'boss_r') {
    r(15, 2, 18, 2, '#221c29');
    r(13, 4, 22, 6, '#3f384a');
    r(17, 4, 6, 1, '#6c627d'); r(25, 4, 5, 1, '#6c627d');
    r(13, 9, 22, 3, '#ea4f36'); r(34, 10, 4, 3, '#ea4f36'); // fluttering bandana knot!
    r(14, 5, 8, 4, '#594e5e'); r(26, 5, 8, 4, '#594e5e');
    r(15, 6, 6, 2, '#f4b829'); r(27, 6, 6, 2, '#f4b829');
    r(16, 6, 2, 1, '#fff3b8'); r(28, 6, 2, 1, '#fff3b8');
    r(16, 15, 5, 1, ink); r(27, 15, 5, 1, ink);
    r(16, 17, 5, 2, '#fffdf7'); r(27, 17, 5, 2, '#fffdf7');
    r(18, 17, 2, 2, ink); r(28, 17, 2, 2, ink);
    r(20, 22, 8, 2, ink); r(21, 22, 6, 1, '#fffdf7');
  } else if (spriteId === 'boss_i') {
    r(23, 1, 3, 3, '#36395c'); // bouncing ahoge!
    r(15, 3, 18, 2, '#24253d');
    r(13, 5, 22, 6, '#36395c');
    r(17, 5, 5, 1, '#5d68a1'); r(26, 5, 5, 1, '#5d68a1');
    r(14, 10, 2, 6, '#36395c'); r(32, 10, 2, 6, '#36395c');
    r(15, 15, 8, 6, ink); r(25, 15, 8, 6, ink); r(23, 17, 2, 1, ink);
    r(16, 16, 6, 4, '#b8ecff'); r(26, 16, 6, 4, '#b8ecff');
    r(17, 16, 2, 1, '#ffffff'); r(27, 16, 2, 1, '#ffffff');
    r(18, 17, 2, 2, ink); r(28, 17, 2, 2, ink);
    r(21, 23, 6, 1, skinDeep);
  } else if (spriteId === 'boss_a') {
    r(11, 1, 26, 6, '#c42b5c'); r(14, 0, 18, 4, '#f06285');
    r(29, 3, 3, 3, '#fff3b8'); // golden star beret pin!
    r(14, 8, 20, 3, '#572238');
    r(14, 10, 2, 13, '#7a3352'); r(32, 10, 2, 13, '#7a3352');
    r(13, 21, 2, 2, '#f4b829'); r(33, 21, 2, 2, '#f4b829'); // star earrings
    r(16, 15, 6, 1, ink); r(26, 15, 6, 1, ink);
    r(17, 16, 4, 4, '#2b1e3d'); r(27, 16, 4, 4, '#2b1e3d');
    r(17, 16, 1, 2, '#ffffff'); r(27, 16, 1, 2, '#ffffff');
    r(18, 19, 2, 1, '#9b7ec7'); r(28, 19, 2, 1, '#9b7ec7');
    r(15, 20, 3, 1, '#f79eb0'); r(30, 20, 3, 1, '#f79eb0');
    r(22, 23, 4, 1, '#d65874');
  } else if (spriteId === 'boss_s') {
    r(18, 0, 12, 6, '#6b3b30'); r(20, 1, 8, 3, '#b87663');
    r(29, 2, 5, 1, '#f4b829'); // hair-stick!
    r(14, 5, 20, 6, '#8f5243');
    r(17, 6, 5, 1, '#c48370'); r(26, 6, 5, 1, '#c48370');
    r(14, 10, 2, 12, '#8f5243'); r(32, 10, 2, 12, '#8f5243');
    r(17, 16, 4, 4, '#472a28'); r(27, 16, 4, 4, '#472a28');
    r(17, 16, 1, 2, '#ffffff'); r(27, 16, 1, 2, '#ffffff');
    r(18, 19, 2, 1, '#a67458'); r(28, 19, 2, 1, '#a67458');
    r(15, 20, 3, 1, '#f79eb0'); r(30, 20, 3, 1, '#f79eb0');
    r(21, 23, 6, 1, '#d65874');
  } else if (spriteId === 'boss_e') {
    r(15, 2, 18, 2, ink);
    r(13, 4, 22, 7, '#292336');
    r(16, 5, 7, 1, '#a3adc7'); r(26, 6, 5, 1, '#7a829e'); // silver streaks
    r(15, 15, 8, 5, '#f4b829'); r(25, 15, 8, 5, '#f4b829'); r(23, 16, 2, 2, '#f4b829');
    r(16, 16, 6, 3, '#1a1626'); r(26, 16, 6, 3, '#1a1626');
    r(17, 16, 2, 1, '#ffe694'); r(27, 16, 2, 1, '#ffe694');
    r(19, 22, 10, 2, ink); r(20, 22, 8, 1, '#fffdf7');
  } else {
    r(15, 2, 18, 2, '#242947');
    r(13, 4, 22, 7, '#34406b');
    r(18, 5, 2, 5, '#99d6ff'); // crisp 7:3 side part
    r(15, 15, 8, 4, '#34406b'); r(25, 15, 8, 4, '#34406b'); r(23, 16, 2, 1, '#34406b');
    r(16, 16, 6, 2, '#cceeff'); r(26, 16, 6, 2, '#cceeff');
    r(18, 16, 2, 2, ink); r(28, 16, 2, 2, ink);
    r(21, 23, 6, 1, skinDeep);
  }
}

export function createPixelStageRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const MAX_PARTICLES = 64;
  const particles = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.7, color: '#f0b429', text: '', tier: 'normal',
  }));
  const MAX_COINS = 28;
  const coins = Array.from({ length: MAX_COINS }, () => ({
    active: false, sx: 0.5, sy: 0.5, cx: 0.5, cy: 0.25, tx: 0.5, ty: 0.04, t: 0, dur: 0.6, spinOffset: 0,
  }));
  // Principle #18: Footstep dust puffs on dash launch & landing
  const dust = Array.from({ length: 12 }, () => ({
    active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.32,
  }));
  const reducedMotionQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  let prefersReducedMotion = Boolean(reducedMotionQuery && reducedMotionQuery.matches);
  if (reducedMotionQuery && typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', (ev) => {
      prefersReducedMotion = Boolean(ev.matches);
    });
  }
  let bossRect = null;
  let landedDustFired = true;

  function spawnFootstepDust(nx, ny) {
    let n = 0;
    for (const d of dust) {
      if (!d.active && n < 3) {
        d.active = true;
        d.x = nx + (Math.random() - 0.5) * 0.03;
        d.y = ny + 0.03;
        d.vx = (Math.random() - 0.5) * 0.06;
        d.vy = -0.05 - Math.random() * 0.04;
        d.life = 0.28 + Math.random() * 0.1;
        d.maxLife = d.life;
        n += 1;
      }
    }
  }
  const cutIn = {
    active: false,
    timer: 0,
    duration: 1.55,
    spriteId: 'boss_r',
    bossName: '',
    text: '',
    accent: '#f4b829',
    kind: 'fever',
  };

  let animTime = 0;
  let trauma = 0;
  let hitstopTimer = 0;
  let flashTimer = 0;
  let playerPos = { x: 0.25, y: 0.68 };
  let startPos = { x: 0.25, y: 0.68 };
  let targetPos = { x: 0.25, y: 0.68 };
  let moveT = 1;
  let zoneRects = [];
  let npcCustomers = [];
  let nextCustVariant = 0;

  function spawnPopup(normX = null, normY = null, text = '', color = '#f9c22b', tier = 'normal') {
    const p = particles.find((it) => !it.active) || particles[0];
    p.active = true;
    p.x = normX != null ? normX : playerPos.x;
    p.y = normY != null ? normY : Math.max(0.18, playerPos.y - 0.14);
    p.vx = (Math.random() - 0.5) * 0.04;
    p.vy = tier === 'combo' ? -0.26 : -0.20;
    p.life = tier === 'combo' ? 0.95 : 0.85;
    p.maxLife = p.life;
    p.color = color;
    p.text = text;
    p.tier = tier;
  }

  function spawnBurst(normX = null, normY = null, color = '#f9c22b') {
    const bx = normX != null ? normX : playerPos.x;
    const by = normY != null ? normY : Math.max(0.18, playerPos.y - 0.08);
    let spawned = 0;
    for (const p of particles) {
      if (!p.active && spawned < 10) {
        p.active = true;
        p.x = bx;
        p.y = by;
        const ang = (Math.PI * 2 * spawned) / 10;
        p.vx = Math.cos(ang) * 0.20;
        p.vy = Math.sin(ang) * 0.20 - 0.12;
        p.life = 0.48;
        p.maxLife = 0.48;
        p.color = color;
        p.text = '';
        p.tier = 'spark';
        spawned += 1;
      }
    }
  }

  function spawnCoinFlight(normX = null, normY = null, count = 5) {
    const ox = normX != null ? normX : playerPos.x;
    const oy = normY != null ? normY : Math.max(0.20, playerPos.y - 0.08);
    const n = Math.max(1, Math.min(12, Math.round(count) || 5));
    let spawned = 0;
    for (const c of coins) {
      if (!c.active && spawned < n) {
        c.active = true;
        c.sx = ox + (Math.random() - 0.5) * 0.06;
        c.sy = oy + (Math.random() - 0.5) * 0.04;
        // Parabolic control point arcing high & outward before snapping into top HUD
        c.cx = (c.sx + 0.5) * 0.5 + (Math.random() - 0.5) * 0.28;
        c.cy = Math.max(0.06, Math.min(c.sy, 0.35) - 0.14 - Math.random() * 0.12);
        c.tx = 0.48 + (Math.random() - 0.5) * 0.08;
        c.ty = 0.04;
        c.t = -spawned * 0.035;
        c.dur = 0.52 + Math.random() * 0.18;
        c.spinOffset = Math.floor(Math.random() * 4);
        spawned += 1;
      }
    }
  }

  function triggerBossCutIn(store, text, kind = 'fever') {
    if (!store || !text) return;
    cutIn.active = true;
    cutIn.timer = 0;
    cutIn.duration = 1.55;
    cutIn.spriteId = (store.boss && store.boss.spriteId) || 'boss_r';
    cutIn.bossName = (store.boss && store.boss.name) || store.shortName || '사장님';
    cutIn.text = String(text);
    cutIn.accent = kind === 'fever' ? '#f4b829' : (store.accent || '#18a999');
    cutIn.kind = kind;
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
    spawnFootstepDust(playerPos.x, playerPos.y);
    startPos = { x: playerPos.x, y: playerPos.y };
    targetPos = { x: zoneObj.x, y: zoneObj.y };
    moveT = 0;
    landedDustFired = false;
  }

  const LOGICAL_W = 640;
  const LOGICAL_H = 400;
  let curW = LOGICAL_W;
  let curH = LOGICAL_H;

  function hitTestZone(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = curW / Math.max(1, rect.width);
    const scaleY = curH / Math.max(1, rect.height);
    const cx = (clientX - rect.left) * scaleX;
    const cy = (clientY - rect.top) * scaleY;
    for (const zr of zoneRects) {
      if (cx >= zr.x && cx <= zr.x + zr.w && cy >= zr.y && cy <= zr.y + zr.h) {
        return zr.id;
      }
    }
    return null;
  }

  function hitTestBoss(clientX, clientY) {
    if (!bossRect) return false;
    const rect = canvas.getBoundingClientRect();
    const scaleX = curW / Math.max(1, rect.width);
    const scaleY = curH / Math.max(1, rect.height);
    const cx = (clientX - rect.left) * scaleX;
    const cy = (clientY - rect.top) * scaleY;
    return cx >= bossRect.x && cx <= bossRect.x + bossRect.w && cy >= bossRect.y && cy <= bossRect.y + bossRect.h;
  }

  function render(gameState, dt = 0.016, analyser = null, skyMode = 'auto') {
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
      if (moveT >= 0.96 && !landedDustFired) {
        landedDustFired = true;
        spawnFootstepDust(targetPos.x, targetPos.y);
      }
    }

    const isMobileStage = canvas.clientWidth > 0 && canvas.clientWidth <= 520;
    curW = isMobileStage ? 400 : LOGICAL_W;
    curH = isMobileStage ? 240 : LOGICAL_H;
    const W = curW;
    const H = curH;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.scale(canvas.width / W, canvas.height / H);

    // Trauma-based integer pixel screen shake (respects prefers-reduced-motion: reduce)
    const shakeMag = prefersReducedMotion
      ? 0
      : (trauma > 0 ? trauma * trauma * 7 : gameState.activeModifier === 'shake' ? 2 : 0);
    if (shakeMag > 0) {
      ctx.translate(
        Math.round((Math.random() - 0.5) * shakeMag * 2),
        Math.round((Math.random() - 0.5) * shakeMag * 2)
      );
    }

    const store = gameState.store;
    const accent = (store && store.accent) || '#ea4f36';

    // Store-specific bespoke pixel interior + Stardew/Terraria dynamic shift lighting & atmosphere
    drawStoreInterior(ctx, W, H, store, animTime, skyMode);
    const shiftProgress = Math.max(0, Math.min(1, (gameState.elapsedSec || 0) / 105));
    drawStoreAtmosphere(
      ctx,
      W,
      H,
      store,
      animTime,
      shiftProgress,
      gameState.activeModifier === 'fever2x',
      gameState.combo || 0
    );
    // Subtle diagonal silver-blue rain streaks when Rainstorm forecast is active
    if (gameState.forecast && gameState.forecast.mods && gameState.forecast.mods.weather === 'rain') {
      ctx.save();
      ctx.fillStyle = 'rgba(130, 198, 245, 0.42)';
      for (let i = 0; i < 14; i++) {
        const rx = Math.round(((i * 53 + animTime * 120) % (W + 20)) - 10);
        const ry = Math.round(((i * 37 + animTime * 220) % (Math.round(H * 0.32))));
        ctx.fillRect(rx, ry, 2, 8);
      }
      ctx.restore();
    }

    // Draw 4 room-integrated store workstations
    zoneRects = [];
    const zones = (store && store.zones) || [];
    const activeQueue = gameState.activeQueue || [];
    const activeEventId = gameState.activeEntry ? gameState.activeEntry.id : null;
    const spatialRemaining =
      gameState.miniState && gameState.miniState.mechanic === 'spatial_move' && Array.isArray(gameState.miniState.route)
        ? new Set(gameState.miniState.route.slice(gameState.miniState.step || 0))
        : null;

    const mobileSlots = [
      { x: 10, y: 44 },
      { x: W - 176 - 10, y: 44 },
      { x: 10, y: 142 },
      { x: W - 176 - 10, y: 142 },
    ];
    let focusedMobileCenter = null;

    for (let zi = 0; zi < zones.length; zi++) {
      const z = zones[zi];
      const zw = isMobileStage ? 176 : 162;
      const zh = isMobileStage ? 84 : 98;
      const minY = Math.round(H * 0.27) + 10;
      const zx = isMobileStage
        ? mobileSlots[zi % 4].x
        : Math.max(10, Math.min(W - zw - 10, Math.round(z.x * W - zw / 2)));
      const zy = isMobileStage
        ? mobileSlots[zi % 4].y
        : Math.max(minY, Math.min(H - zh - 16, Math.round(z.y * H - zh / 2)));
      zoneRects.push({ id: z.id, x: zx, y: zy, w: zw, h: zh });

      const queuedHere = activeQueue.find((q) => q.event.zone === z.id);
      const isFocused = queuedHere && queuedHere.id === activeEventId;
      const isSpatialTarget = Boolean(spatialRemaining && spatialRemaining.has(z.id));
      if (isMobileStage && (isFocused || (!focusedMobileCenter && zi === 0))) {
        focusedMobileCenter = { x: zx + Math.round(zw / 2), y: zy + Math.round(zh / 2) };
      }

      // Bespoke store-specific integrated 2.5D pixel workstation (scaled ~1.45x on desktop!)
      if (store && store.id) {
        drawZoneStation(ctx, store.id, z.id, zx, zy, zw, zh, animTime, isFocused || isSpatialTarget, Boolean(queuedHere));
      }

      // Bold, crisp 16px floating pixel nameplate pill tucked cleanly under the enlarged 2.5D furniture
      const pillH = isMobileStage ? 23 : 25;
      const pillW = isMobileStage ? zw - 8 : Math.min(zw - 4, 148);
      const pillX = Math.round(zx + (zw - pillW) / 2);
      const pillY = zy + zh - 28;
      ctx.fillStyle = 'rgba(29, 49, 58, 0.24)';
      ctx.fillRect(pillX + 2, pillY + 2, pillW, pillH);
      ctx.fillStyle = isFocused ? '#fff1b8' : '#fffdf7';
      ctx.fillRect(pillX, pillY, pillW, pillH);
      ctx.strokeStyle = isFocused ? accent : (queuedHere || isSpatialTarget) ? '#18a999' : '#29404b';
      ctx.lineWidth = 2;
      ctx.strokeRect(pillX + 1, pillY + 1, pillW - 2, pillH - 2);
      ctx.fillStyle = '#1d313a';
      ctx.font = isMobileStage ? 'bold 15px "DungGeunMo", "Galmuri14", "Galmuri11", monospace' : 'bold 16px "DungGeunMo", "Galmuri14", "Galmuri11", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.label, zx + zw / 2, pillY + Math.round(pillH / 2) + 1, pillW - 8);

      // Shrinking deadline progress bar directly beneath the nameplate
      if (queuedHere) {
        const ratio = Math.max(0, Math.min(1, queuedHere.remainingSec / Math.max(1, queuedHere.maxSec || 22)));
        const barX = pillX;
        const barY = pillY + pillH + 2;
        const barW = pillW;
        ctx.fillStyle = '#dce8e2';
        ctx.fillRect(barX, barY, barW, 5);
        ctx.fillStyle = ratio > 0.55 ? '#18a999' : ratio > 0.25 ? '#f4b829' : '#ea4f36';
        ctx.fillRect(barX, barY, Math.round(barW * ratio), 5);
        ctx.strokeStyle = '#1d313a';
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barW, 5);
      }

      // Alert indicator if crisis waiting here
      if (queuedHere || isSpatialTarget) {
        const pulse = Math.floor(animTime * 6) % 2 === 0;
        const ay = Math.max(Math.round(H * 0.27) + 4, zy - 6) + (pulse ? -2 : 0);
        ctx.fillStyle = isSpatialTarget ? '#18a999' : pulse ? '#f9c22b' : accent;
        ctx.fillRect(zx + zw - 24, ay, 20, 20);
        ctx.strokeStyle = '#1d313a';
        ctx.lineWidth = 2;
        ctx.strokeRect(zx + zw - 24, ay, 20, 20);
        ctx.fillStyle = isSpatialTarget ? '#fffdf7' : '#1d313a';
        ctx.font = 'bold 13px monospace';
        ctx.fillText('!', zx + zw - 14, ay + 10);
      }
    }

    // Large legible bright store signboard on mobile zoomed stage
    if (isMobileStage && store) {
      ctx.fillStyle = '#fffdf7';
      ctx.fillRect(108, 8, 184, 24);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(109, 9, 182, 22);
      ctx.fillStyle = '#1d313a';
      ctx.font = '14px "DungGeunMo", "Galmuri14", "Galmuri11", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(store.shortName || store.name, 200, 20, 172);
    }

    // Sync living walking NPC customers with activeQueue
    const qMap = new Map(activeQueue.map((q) => [q.id, q]));
    for (const q of activeQueue) {
      if (!npcCustomers.some((c) => c.qid === q.id)) {
        const zr = zoneRects.find((r) => r.id === q.event.zone) || zoneRects[0];
        const tx = zr ? (zr.x + zr.w * 0.80) / W : 0.5;
        const ty = zr ? Math.min(0.88, (zr.y + zr.h * 0.44) / H) : 0.6;
        npcCustomers.push({
          qid: q.id,
          variant: (q.regular && q.regular.variant != null) ? q.regular.variant : nextCustVariant++,
          x: 0.50,
          y: 0.94,
          tx,
          ty,
          mood: 'waiting',
          leaving: false,
          patience: 1,
        });
      }
    }
    for (const c of npcCustomers) {
      const q = qMap.get(c.qid);
      if (q) {
        c.patience = Math.max(0, Math.min(1, q.remainingSec / Math.max(1, q.maxSec || 22)));
      } else if (!c.leaving) {
        c.leaving = true;
        c.mood = c.patience > 0.05 ? 'happy' : 'angry';
        c.tx = 0.50;
        c.ty = 1.04;
      }
      if (simDt > 0) {
        const speed = c.leaving ? 3.2 : 4.0;
        c.x += (c.tx - c.x) * Math.min(1, simDt * speed);
        c.y += (c.ty - c.y) * Math.min(1, simDt * speed);
      }
    }
    npcCustomers = npcCustomers.filter((c) => !(c.leaving && c.y > 0.99));

    // Y-Depth Sorted Characters (Boss + Walking NPC Customers + Player)
    const frame = Math.floor(animTime * 4);
    const pDrawX = isMobileStage && focusedMobileCenter ? focusedMobileCenter.x : Math.round(playerPos.x * W);
    const pDrawY = isMobileStage && focusedMobileCenter ? focusedMobileCenter.y - 6 : Math.round(playerPos.y * H);
    const drawables = [];

    if (store && store.boss) {
      const desktopBossX = store.id === 'store-2' ? Math.round(W * 0.72) - 24 : Math.round(W * 0.84) - 24;
      const bossX = isMobileStage ? W - 64 : desktopBossX;
      const bossY = isMobileStage ? 6 : Math.round(H * 0.14);
      bossRect = { x: bossX, y: bossY, w: 48, h: 52 };
      drawables.push({
        y: bossY + 48,
        draw: () => drawBossSprite(ctx, bossX, bossY, 3, store.boss.spriteId, frame),
      });
    } else {
      bossRect = null;
    }

    const rawServe =
      gameState.miniState && gameState.miniState.mechanic === 'rush_serve' && Array.isArray(gameState.miniState.customers)
        ? gameState.miniState.customers[gameState.miniState.served]
        : null;
    const activeServeOrder = rawServe
      ? (typeof rawServe === 'object' ? String(rawServe.short || rawServe.clue || '').slice(0, 10) : String(rawServe))
      : '';

    for (const c of npcCustomers) {
      const cx = Math.round(c.x * W) - 14;
      const cy = Math.round(c.y * H) - 34;
      const walking = Math.hypot(c.tx - c.x, c.ty - c.y) > 0.02;
      const isFocusedCust = c.qid === activeEventId;
      drawables.push({
        y: cy + 36,
        draw: () => drawCustomerSprite(
          ctx,
          cx,
          cy,
          isMobileStage ? 2.6 : 3,
          c.variant,
          walking ? frame : (frame % 2),
          c.mood,
          c.patience,
          isFocusedCust ? activeServeOrder : ''
        ),
      });
    }

    drawables.push({
      y: pDrawY + 14,
      draw: () => {
        ctx.save();
        ctx.translate(pDrawX, pDrawY + 12);
        ctx.scale(scaleX, scaleY);
        drawPlayerSprite(ctx, -24, -48, isMobileStage ? 3.4 : 3, gameState.profile, frame);
        if (flashTimer > 0) {
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = 0.78;
          ctx.fillRect(-18, -44, 36, 42);
          ctx.globalAlpha = 1;
        }
        ctx.restore();
      },
    });

    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    // Live Arcade COMBO / FEVER Banner on Stage
    if ((gameState.combo >= 3 || gameState.activeModifier === 'fever2x') && W > 440) {
      const isFev = gameState.activeModifier === 'fever2x';
      const label = isFev ? `FEVER ×2 · ${gameState.combo} COMBO!` : `${gameState.combo} COMBO!`;
      const bw = isFev ? 168 : 114;
      const bx = W - bw - 12;
      const by = Math.round(H * 0.27) + 10;
      ctx.fillStyle = '#1d313a';
      ctx.fillRect(bx + 2, by + 2, bw, 22);
      ctx.fillStyle = isFev ? '#ea4f36' : '#f4b829';
      ctx.fillRect(bx, by, bw, 22);
      ctx.strokeStyle = '#1d313a';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx + 1, by + 1, bw - 2, 20);
      ctx.fillStyle = isFev ? '#fffdf7' : '#1d313a';
      ctx.font = '12px "Silkscreen", "DungGeunMo", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, bx + bw / 2, by + 11);
    }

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

    // Principle #18: Crisp 3x3 pixel footstep dust puffs
    for (const d of dust) {
      if (!d.active) continue;
      if (simDt > 0) {
        d.life -= simDt;
        if (d.life <= 0) { d.active = false; continue; }
        d.x += d.vx * simDt;
        d.y += d.vy * simDt;
      }
      ctx.globalAlpha = Math.max(0, Math.min(0.75, d.life / d.maxLife));
      ctx.fillStyle = '#d8d2c5';
      ctx.fillRect(Math.round(d.x * W), Math.round(d.y * H), 4, 4);
      ctx.globalAlpha = 1;
    }

    // Update & render parabolic flying 16-bit gold coins toward top-center HUD
    for (const c of coins) {
      if (!c.active) continue;
      if (simDt > 0) c.t += simDt;
      if (c.t < 0) continue;
      const uT = Math.min(1, c.t / c.dur);
      const inv = 1 - uT;
      const cx = (inv * inv * c.sx + 2 * inv * uT * c.cx + uT * uT * c.tx) * W;
      const cy = (inv * inv * c.sy + 2 * inv * uT * c.cy + uT * uT * c.ty) * H;
      const spinFrame = (Math.floor(animTime * 16) + c.spinOffset) % 4;
      const cw = spinFrame === 0 ? 8 : spinFrame === 2 ? 3 : 6;
      const ch = 8;
      const rx = Math.round(cx - cw / 2);
      const ry = Math.round(cy - ch / 2);
      // Golden trail spark
      ctx.fillStyle = 'rgba(255, 232, 118, 0.55)';
      ctx.fillRect(rx - 2, ry + 5, 3, 3);
      // Crisp outlined spinning pixel gold coin
      ctx.fillStyle = '#1d313a';
      ctx.fillRect(rx - 1, ry - 1, cw + 2, ch + 2);
      ctx.fillStyle = '#f4b829';
      ctx.fillRect(rx, ry, cw, ch);
      ctx.fillStyle = '#fff7b2';
      ctx.fillRect(rx + 1, ry + 1, Math.max(1, cw - 3), Math.max(2, ch - 4));
      if (uT >= 1) {
        c.active = false;
        spawnBurst(c.tx, c.ty + 0.02, '#ffe14d');
      }
    }

    // Update & render pooled particles / outlined floating +₩ popups with pop-bounce scale
    for (const p of particles) {
      if (!p.active) continue;
      if (simDt > 0) {
        p.life -= simDt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        p.vy += (p.text ? 0.16 : 0.55) * simDt;
        p.vx *= 0.94;
        p.x += p.vx * simDt;
        p.y += p.vy * simDt;
      }
      const px = Math.round(p.x * W);
      const py = Math.round(p.y * H);
      const age = p.maxLife - p.life;
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.45)));
      if (p.text) {
        const popScale = age < 0.12 ? 1.26 - (age / 0.12) * 0.26 : 1.0;
        const baseSz = p.tier === 'combo' || p.tier === 'perfect' ? (isMobileStage ? 15 : 18) : (isMobileStage ? 13 : 15);
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(popScale, popScale);
        ctx.font = `${baseSz}px "DungGeunMo", "Galmuri14", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        // Crisp 4-way 2px pixel outline
        ctx.fillStyle = '#1d313a';
        ctx.fillText(p.text, -2, 0);
        ctx.fillText(p.text, 2, 0);
        ctx.fillText(p.text, 0, -2);
        ctx.fillText(p.text, 0, 2);
        ctx.fillText(p.text, 2, 2);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, 0, 0);
        ctx.restore();
      } else {
        ctx.fillStyle = '#1d313a';
        ctx.fillRect(px - 1, py - 1, 7, 7);
        ctx.fillStyle = p.color;
        ctx.fillRect(px, py, 5, 5);
      }
      ctx.globalAlpha = 1;
    }

    // Arcade Boss Portrait Cut-In Banner (Fever / Rush Skill — 0px DOM layout shift!)
    if (cutIn.active) {
      cutIn.timer += dt;
      if (cutIn.timer >= cutIn.duration) {
        cutIn.active = false;
      } else {
        const t = cutIn.timer;
        const inT = Math.min(1, t / 0.18);
        const outT = t > cutIn.duration - 0.25 ? Math.max(0, (cutIn.duration - t) / 0.25) : 1;
        const easeBack = 1 + 1.4 * Math.pow(inT - 1, 3) + 0.4 * Math.pow(inT - 1, 2);
        const slideProgress = t < 0.18 ? easeBack : outT;
        const bh = isMobileStage ? 46 : 60;
        const bw = isMobileStage ? W - 16 : Math.min(460, W - 40);
        const bx = Math.round((W - bw) / 2 - (1 - slideProgress) * (W * 0.55));
        const by = Math.round(H * 0.16);

        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, outT));
        // Dark outer frame + drop shadow
        ctx.fillStyle = 'rgba(22, 30, 42, 0.55)';
        ctx.fillRect(bx + 4, by + 4, bw, bh);
        ctx.fillStyle = '#1d313a';
        ctx.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
        ctx.fillStyle = '#fffdf7';
        ctx.fillRect(bx, by, bw, bh);
        // Slanted arcade accent stripe
        ctx.fillStyle = cutIn.accent;
        ctx.fillRect(bx, by, bh + 8, bh);
        ctx.fillStyle = '#1d313a';
        ctx.fillRect(bx + bh + 8, by, 3, bh);
        // Animated talking Boss Portrait cleanly fitted inside left square frame (48-unit native)
        const pSize = bh - 6;
        const pPx = pSize / 48;
        const pxOff = bx + Math.round((bh + 8 - pSize) / 2);
        const pyOff = by + Math.round((bh - pSize) / 2);
        drawBossPortrait(ctx, pxOff, pyOff, pPx, cutIn.spriteId, Math.floor(animTime * 8), true);
        // Tag pill + hype cry
        const textX = bx + bh + 18;
        const tagLabel = cutIn.kind === 'fever' ? `🔥 FEVER · ${cutIn.bossName}` : `⚡ SKILL · ${cutIn.bossName}`;
        ctx.fillStyle = '#1d313a';
        ctx.fillRect(textX, by + 6, Math.min(180, bw - bh - 26), isMobileStage ? 14 : 18);
        ctx.fillStyle = cutIn.kind === 'fever' ? '#ffe14d' : '#7ef7c8';
        ctx.font = `${isMobileStage ? 10 : 12}px "DungGeunMo", "Galmuri14", monospace`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(tagLabel, textX + 6, by + (isMobileStage ? 13 : 15), bw - bh - 34);
        ctx.fillStyle = '#1d313a';
        ctx.font = `${isMobileStage ? 12 : 15}px "DungGeunMo", "Galmuri14", monospace`;
        ctx.fillText(cutIn.text, textX, by + (isMobileStage ? 33 : 42), bw - bh - 26);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  return {
    render,
    spawnPopup,
    spawnBurst,
    spawnCoinFlight,
    triggerBossCutIn,
    triggerShake,
    addTrauma,
    triggerHitstop,
    triggerFlash,
    setPlayerZone,
    hitTestZone,
    hitTestBoss,
    isReducedMotion: () => prefersReducedMotion,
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

  // Ultra-dense 48x64 sprite at u = 3px (px = 12) -> 144x192px crisp figure grounded on wood planks!
  const px = Math.max(8, Math.round(W / 30));
  const ox = Math.round((W - 16 * px) / 2);
  const oy = Math.round(H * 0.84 - 16 * px - jumpOffset * (W / 240));
  const frame = Math.floor(animTime * 2.5) % 2;
  drawPlayerSprite(ctx, ox, oy, px, profile, frame);

  // Pixel sparkles on outfit toggle or tap jump
  for (const sp of sparkles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, sp.life));
    ctx.fillStyle = sp.color || '#f9c22b';
    ctx.fillRect(Math.round(sp.x), Math.round(sp.y), 6, 6);
    ctx.fillStyle = '#fbff86';
    ctx.fillRect(Math.round(sp.x + 2), Math.round(sp.y + 2), 2, 2);
  }
  ctx.globalAlpha = 1;
}
