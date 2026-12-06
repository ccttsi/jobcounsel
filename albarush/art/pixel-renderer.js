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
  drawCustomerSprite,
  drawDowntownStreet,
  getSkyPhase,
  drawTutorialScene,
  drawOpeningPreview,
  drawStoreMiniGameArena,
  drawDeckStoreDiorama,
} from './pixel-assets.js';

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
export function drawPlayerSprite(ctx, x, y, px, profile = {}, frame = 0) {
  const skin = SKIN_RAMPS[profile.skinTone != null ? profile.skinTone : 1] || SKIN_RAMPS[1];
  const hair = HAIR_RAMPS[profile.hair || 0] || HAIR_RAMPS[0];
  const outfit = OUTFIT_RAMPS[profile.outfit || 0] || OUTFIT_RAMPS[0];
  const bottom = BOTTOM_RAMPS[profile.bottom || 0] || BOTTOM_RAMPS[0];
  const itemCol = ITEM_COLORS[profile.commuteItem || 0] || ITEM_COLORS[0];
  const isFemale = profile.gender === 'female';
  const hairStyle = profile.hairStyle || 0;
  const accessory = profile.accessory || 0;
  const ink = '#1b141d';

  const u = Math.max(1, px * 0.25);
  const f4 = Math.abs(frame) % 4;
  const bob = f4 === 1 || f4 === 3 ? -1 : 0;
  // Center 48x64 cleanly inside the legacy 16*px x 16*px bounding box
  const ox = x + 8 * px - 24 * u;
  const oy = y + 16 * px - 62 * u;

  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(ox + gx * u), Math.round(oy + (gy + bob) * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };

  // 1) Grounded soft oval pixel shadow (no bob, no yellow mat)
  ctx.fillStyle = 'rgba(24, 18, 28, 0.42)';
  ctx.fillRect(Math.round(ox + 13 * u), Math.round(oy + 60 * u), Math.round(22 * u), Math.round(3 * u));
  ctx.fillRect(Math.round(ox + 16 * u), Math.round(oy + 59 * u), Math.round(16 * u), Math.round(5 * u));

  // 2) Female back hair layer (drawn behind shoulders/head)
  if (isFemale) {
    if (hairStyle === 0) {
      // 긴 생머리: long flowing hair down to mid-back
      r(13, 14, 22, 26, hair.out);
      r(14, 15, 20, 24, hair.base);
      r(16, 18, 3, 19, hair.hi);
      r(29, 18, 3, 19, hair.hi);
    } else if (hairStyle === 1) {
      // C컬 단발: chin-length bob with inward curve
      r(13, 13, 22, 16, hair.out);
      r(14, 14, 20, 14, hair.base);
      r(15, 25, 4, 3, hair.hi);
      r(29, 25, 4, 3, hair.hi);
    } else if (hairStyle === 2) {
      // 하이 포니테일: high ponytail behind crown + flowing tail
      r(19, 3, 10, 6, hair.out);
      r(20, 4, 8, 4, hair.base);
      r(21, 5, 6, 2, '#f9c22b'); // hair tie ribbon
      r(28, 7, 8, 22, hair.out);
      r(29, 8, 6, 20, hair.base);
      r(30, 10, 2, 15, hair.hi);
    } else {
      // 웨이브 반묶음: wavy half-up flowing hair
      r(12, 14, 24, 22, hair.out);
      r(13, 15, 22, 20, hair.base);
      r(13, 21, 3, 4, hair.hi);
      r(32, 21, 3, 4, hair.hi);
      r(14, 28, 3, 4, hair.hi);
      r(31, 28, 3, 4, hair.hi);
    }
  }

  // 3) Legs & Footwear (4-frame subtle walk cycle, realistic proportions)
  const stepL = f4 === 1 ? -1 : 0;
  const stepR = f4 === 3 ? -1 : 0;
  const isSkirt = isFemale && profile.bottom === 2;

  if (isSkirt) {
    // Pleated skirt + bare legs + white crew socks + sleek loafers/sneakers
    const skBase = '#34294a';
    const skHi = '#4d3e6b';
    const skSh = '#1e162e';
    r(15, 43, 18, 9, ink);
    r(16, 43, 16, 8, skBase);
    for (let pxS = 18; pxS <= 30; pxS += 4) {
      r(pxS, 44, 1, 7, skSh);
      r(pxS + 1, 44, 1, 6, skHi);
    }
    r(16, 50, 16, 1, '#e7d5b3'); // skirt hem trim
    // Legs
    r(18, 52, 4, 4 + stepL, skin.base);
    r(18, 52, 1, 4 + stepL, skin.sh);
    r(26, 52, 4, 4 + stepR, skin.base);
    r(29, 52, 1, 4 + stepR, skin.sh);
    // White socks
    r(18, 55 + stepL, 4, 3, '#e7d5b3');
    r(26, 55 + stepR, 4, 3, '#e7d5b3');
  } else {
    // Realistic trousers (straight for male, slightly slimmer for female)
    const legW = isFemale ? 5 : 6;
    const lx = isFemale ? 17 : 16;
    const rx = isFemale ? 26 : 26;
    r(lx - 1, 44, legW + 2, 14 + stepL, ink);
    r(lx, 44, legW, 13 + stepL, bottom.base);
    r(lx + 1, 45, 2, 11 + stepL, bottom.hi);
    r(lx + legW - 1, 45, 1, 12 + stepL, bottom.sh);

    r(rx - 1, 44, legW + 2, 14 + stepR, ink);
    r(rx, 44, legW, 13 + stepR, bottom.base);
    r(rx + 1, 45, 2, 11 + stepR, bottom.hi);
    r(rx + legW - 1, 45, 1, 12 + stepR, bottom.sh);

    // Male cargo pocket detail when bottom === 2
    if (!isFemale && profile.bottom === 2) {
      r(lx, 49, 2, 3, bottom.hi);
      r(rx + legW - 2, 49, 2, 3, bottom.hi);
    }
    // Waistband & belt
    r(isFemale ? 16 : 15, 43, isFemale ? 16 : 18, 2, '#2e222f');
    r(22, 43, 4, 2, '#f9c22b');
  }

  // Sculpted sneakers with sole highlight
  const shL = isFemale ? 17 : 15;
  const shR = isFemale ? 25 : 26;
  const shW = isFemale ? 6 : 7;
  r(shL, 57 + stepL, shW, 4, ink);
  r(shL + 1, 58 + stepL, shW - 2, 2, '#3e3546');
  r(shL + 1, 60 + stepL, shW - 2, 1, '#e7d5b3'); // sneaker sole
  r(shR, 57 + stepR, shW, 4, ink);
  r(shR + 1, 58 + stepR, shW - 2, 2, '#3e3546');
  r(shR + 1, 60 + stepR, shW - 2, 1, '#e7d5b3');

  // 4) Torso: Distinct Male (broader shoulders) vs Female (slimmer sloped shoulders + cinched waist)
  const shLeft = isFemale ? 15 : 13;
  const torW = isFemale ? 18 : 22;
  r(shLeft, 28, torW, 16, ink);
  r(shLeft + 1, 29, torW - 2, 14, outfit.base);
  // 3D fabric side shading & top shoulder rim
  r(shLeft + 1, 29, 3, 14, outfit.sh);
  r(shLeft + torW - 4, 29, 3, 14, outfit.sh);
  r(shLeft + 3, 29, torW - 6, 2, outfit.hi);
  if (isFemale) {
    // Subtle waist taper cut-in
    r(15, 38, 1, 5, ink);
    r(32, 38, 1, 5, ink);
  }
  // Crisp inner shirt & collar V
  r(20, 28, 8, 4, '#e7d5b3');
  r(22, 28, 4, 3, skin.sh);
  // Tailored work apron with straps, shading & front pocket
  const apX = isFemale ? 18 : 17;
  const apW = isFemale ? 12 : 14;
  r(apX, 32, apW, 12, '#d9c7a3');
  r(apX + 1, 33, apW - 2, 10, '#f4ecd8');
  r(apX + 1, 29, 2, 4, '#e7d5b3');
  r(apX + apW - 3, 29, 2, 4, '#e7d5b3');
  r(apX + 3, 37, apW - 6, 4, '#c7dcd0'); // pocket
  r(apX + 3, 37, apW - 6, 1, '#9babbf'); // pocket lip

  // 5) Arms & Hands (swinging naturally)
  const armL = f4 === 1 ? -1 : f4 === 3 ? 1 : 0;
  const armLX = isFemale ? 11 : 9;
  const armRX = isFemale ? 33 : 35;
  // Left arm
  r(armLX, 29 + armL, 4, 11, ink);
  r(armLX + 1, 30 + armL, 2, 9, outfit.base);
  r(armLX + 1, 30 + armL, 1, 8, outfit.hi);
  r(armLX + 1, 39 + armL, 2, 3, skin.base);
  // Right arm
  r(armRX, 29 - armL, 4, 11, ink);
  r(armRX + 1, 30 - armL, 2, 9, outfit.base);
  r(armRX + 2, 30 - armL, 1, 8, outfit.sh);
  r(armRX + 1, 39 - armL, 2, 3, skin.base);

  // 6) Commute Item Props (fine detail)
  const cItem = profile.commuteItem || 0;
  if (cItem === 0) {
    // Crossbody messenger bag
    r(armRX + 1, 39 - armL, 7, 8, ink);
    r(armRX + 2, 40 - armL, 5, 6, itemCol);
    r(armRX + 2, 40 - armL, 5, 2, '#fbff86');
    r(armRX + 4, 42 - armL, 1, 2, '#7a4841');
  } else if (cItem === 1) {
    // Insulated steel tumbler
    r(armRX + 2, 36 - armL, 5, 9, ink);
    r(armRX + 3, 37 - armL, 3, 7, itemCol);
    r(armRX + 3, 37 - armL, 1, 6, '#ffffff');
    r(armRX + 2, 35 - armL, 5, 2, '#e7d5b3');
  } else if (cItem === 3) {
    // Skateboard tucked under left arm
    r(armLX - 4, 30, 5, 16, ink);
    r(armLX - 3, 31, 3, 14, itemCol);
    r(armLX - 2, 32, 1, 12, '#fbff86');
    r(armLX - 5, 33, 1, 3, '#f9c22b');
    r(armLX - 5, 41, 1, 3, '#f9c22b');
  }

  // 7) Neck & Sculpted Head (semi-realistic oval face + ears + jaw shading)
  r(21, 25, 6, 4, skin.sh);
  r(22, 25, 4, 3, skin.base);

  // Ears
  r(15, 16, 2, 4, skin.sh);
  r(31, 16, 2, 4, skin.sh);

  // Face silhouette
  r(16, 9, 16, 15, ink);
  r(17, 10, 14, 13, skin.base);
  if (isFemale) {
    // Softer tapered chin for female
    r(18, 23, 12, 2, ink);
    r(19, 22, 10, 2, skin.base);
    r(20, 23, 8, 1, skin.sh);
  } else {
    // Slightly more defined jaw for male
    r(17, 23, 14, 2, ink);
    r(18, 22, 12, 2, skin.base);
    r(18, 23, 12, 1, skin.sh);
  }
  // Forehead highlight & subtle nose bridge shadow
  r(19, 11, 10, 2, skin.hi);
  r(23, 16, 1, 3, skin.sh);
  r(23, 19, 2, 1, skin.deep);

  // 8) Eyes, Eyebrows & Mouth — STRICT Male vs Female differentiation!
  if (isFemale) {
    // Female: soft thin brows, curved eyelashes, expressive eyes WITH white eye glint, soft rosy blush & rose lip
    r(18, 14, 4, 1, hair.out);
    r(26, 14, 4, 1, hair.out);
    // Upper lash + eye
    r(18, 15, 4, 1, ink);
    r(26, 15, 4, 1, ink);
    r(19, 16, 3, 3, ink);
    r(26, 16, 3, 3, ink);
    // Crisp white eye glint (FEMALE ONLY!)
    r(19, 16, 1, 1, '#ffffff');
    r(26, 16, 1, 1, '#ffffff');
    // Soft rosy cheek blush (FEMALE ONLY!)
    r(18, 19, 2, 1, '#f08a9a');
    r(28, 19, 2, 1, '#f08a9a');
    // Soft rose mouth
    r(22, 21, 4, 1, '#c95d6b');
  } else {
    // Male: defined masculine brows, sharp realistic horizontal eyes (ZERO white eye glint, ZERO pink blush!)
    r(18, 14, 4, 1, ink);
    r(26, 14, 4, 1, ink);
    // Realistic horizontal eyes: subtle sclera + dark iris, NO sparkle dot
    r(18, 16, 4, 2, '#f4ecd8');
    r(26, 16, 4, 2, '#f4ecd8');
    r(19, 16, 2, 2, ink);
    r(27, 16, 2, 2, ink);
    // Upper eyelid line
    r(18, 15, 4, 1, skin.deep);
    r(26, 15, 4, 1, skin.deep);
    // Composed masculine mouth (NO blush!)
    r(21, 21, 6, 1, skin.deep);
  }

  // 9) Front Hair & Hairstyles (4 Male / 4 Female)
  if (!isFemale) {
    if (hairStyle === 0) {
      // 투블럭 숏컷 (Two-block clean short cut)
      r(15, 5, 18, 6, hair.out);
      r(16, 6, 16, 5, hair.base);
      r(18, 6, 11, 2, hair.hi);
      r(16, 10, 4, 3, hair.base);
      r(21, 10, 5, 2, hair.base);
      r(27, 10, 5, 3, hair.base);
      r(16, 11, 1, 4, hair.out); // tapered sideburn
      r(31, 11, 1, 4, hair.out);
    } else if (hairStyle === 1) {
      // 쉼표 펌 (Comma bangs with volume)
      r(14, 4, 20, 7, hair.out);
      r(15, 5, 18, 6, hair.base);
      r(17, 5, 12, 2, hair.hi);
      r(16, 10, 6, 4, hair.base);
      r(24, 10, 7, 3, hair.base);
      r(21, 11, 2, 3, hair.out); // comma curve
      r(15, 11, 2, 5, hair.base);
      r(31, 11, 2, 5, hair.base);
    } else if (hairStyle === 2) {
      // 포마드 올백 (Slicked-back pomade)
      r(16, 4, 16, 6, hair.out);
      r(17, 5, 14, 5, hair.base);
      r(19, 5, 10, 2, hair.hi);
      r(20, 7, 8, 1, hair.hi);
      r(16, 9, 1, 5, hair.out);
      r(31, 9, 1, 5, hair.out);
    } else if (hairStyle === 3 || hairStyle === 4) {
      // 볼캡 스트릿 (Street baseball cap + peeking hair)
      r(15, 5, 18, 6, ink);
      r(16, 6, 16, 5, outfit.base);
      r(18, 6, 10, 2, outfit.hi);
      r(14, 10, 22, 2, outfit.sh); // cap brim
      r(16, 12, 2, 3, hair.base);
      r(30, 12, 2, 3, hair.base);
    } else if (hairStyle === 5) {
      // Male knit beanie
      r(15, 3, 18, 8, outfit.base);
      r(17, 4, 14, 2, outfit.hi);
      r(14, 9, 20, 3, outfit.sh);
      r(16, 12, 2, 3, hair.base);
      r(30, 12, 2, 3, hair.base);
    }
  } else {
    // Female front bangs & side framing strands
    r(15, 5, 18, 6, hair.out);
    r(16, 6, 16, 5, hair.base);
    r(18, 6, 12, 2, hair.hi);
    if (hairStyle === 0 || hairStyle === 3) {
      // Soft wispy bangs + long side framing locks
      r(16, 10, 4, 3, hair.base);
      r(21, 10, 4, 2, hair.base);
      r(27, 10, 5, 3, hair.base);
      r(15, 11, 2, 14, hair.base);
      r(31, 11, 2, 14, hair.base);
    } else if (hairStyle === 1) {
      // Chic layered / hime cut side bangs
      r(16, 10, 5, 3, hair.base);
      r(26, 10, 6, 3, hair.base);
      r(15, 11, 3, 13, hair.base);
      r(30, 11, 3, 13, hair.base);
    } else if (hairStyle === 4) {
      // Romantic wave perm
      r(15, 10, 4, 3, hair.base);
      r(28, 10, 5, 3, hair.base);
      r(13, 12, 4, 18, hair.base);
      r(31, 12, 4, 18, hair.base);
      r(14, 15, 2, 12, hair.hi);
      r(32, 15, 2, 12, hair.hi);
    } else if (hairStyle === 5) {
      // Cute double twin buns
      r(10, 4, 6, 6, hair.out);
      r(11, 5, 4, 4, hair.base);
      r(12, 5, 2, 2, hair.hi);
      r(32, 4, 6, 6, hair.out);
      r(33, 5, 4, 4, hair.base);
      r(34, 5, 2, 2, hair.hi);
      r(16, 10, 4, 3, hair.base);
      r(28, 10, 4, 3, hair.base);
    } else {
      // Sleek high ponytail bangs
      r(16, 10, 3, 3, hair.base);
      r(29, 10, 3, 3, hair.base);
      r(15, 11, 2, 6, hair.base);
      r(31, 11, 2, 6, hair.base);
    }
  }

  // 10) Accessories (glasses, sunglasses, piercing/hairpin, pearl/chain, beret/headband) + Headphones if commuteItem === 2
  if (accessory === 1) {
    // Horn-rimmed glasses
    r(17, 15, 6, 4, ink);
    r(25, 15, 6, 4, ink);
    r(23, 16, 2, 1, ink);
    ctx.fillStyle = 'rgba(143, 211, 255, 0.35)';
    ctx.fillRect(Math.round(ox + 18 * u), Math.round(oy + (16 + bob) * u), Math.round(4 * u), Math.round(2 * u));
    ctx.fillRect(Math.round(ox + 26 * u), Math.round(oy + (16 + bob) * u), Math.round(4 * u), Math.round(2 * u));
  } else if (accessory === 2) {
    // Sleek tinted sunglasses
    r(17, 15, 6, 4, '#2e222f');
    r(25, 15, 6, 4, '#2e222f');
    r(23, 16, 2, 1, '#f9c22b');
    r(18, 16, 4, 2, '#181425');
    r(26, 16, 4, 2, '#181425');
    r(18, 16, 2, 1, '#f9c22b');
    r(26, 16, 2, 1, '#f9c22b');
  } else if (accessory === 3) {
    if (isFemale) {
      // Gold & rose ribbon hairpin
      r(27, 9, 5, 2, '#f04f78');
      r(29, 9, 1, 2, '#fbff86');
    } else {
      // Silver ear stud on left ear
      r(15, 19, 2, 2, '#d8e1ed');
    }
  } else if (accessory === 4) {
    if (isFemale) {
      // Pearl drop earrings
      r(14, 19, 2, 3, '#fffdf7');
      r(32, 19, 2, 3, '#fffdf7');
    } else {
      // Silver necklace chain
      r(20, 29, 8, 2, '#d8e1ed');
      r(23, 31, 2, 2, '#fbff86');
    }
  } else if (accessory === 5) {
    if (isFemale) {
      // Chic cream/berry beret
      r(14, 3, 20, 5, '#c43b66');
      r(16, 2, 15, 3, '#e86890');
      r(23, 1, 2, 2, '#7d1e3e');
    } else {
      // Sporty pixel headband
      r(15, 9, 18, 2, '#18a999');
      r(17, 9, 6, 1, '#7ef7c8');
    }
  }
  if (cItem === 2) {
    // Studio headphones over head
    r(13, 14, 3, 6, itemCol);
    r(32, 14, 3, 6, itemCol);
    r(15, 4, 18, 2, itemCol);
    r(17, 4, 14, 1, '#fbff86');
  }
}

/**
 * 2025-2027 Ultra-Dense Semi-Realistic Hi-Bit 48x64 store boss sprite.
 * Bespoke face, hairstyle, eyes, expression & outfit for all 6 bosses matching drawBossPortrait!
 */
export function drawBossSprite(ctx, x, y, px, spriteId = 'boss_r', frame = 0) {
  const pal = BOSS_PALETTES[spriteId] || BOSS_PALETTES.boss_r;
  const skin = pal.female ? '#f5cba7' : '#e0ab82';
  const skinHi = pal.female ? '#fde4c8' : '#f0c59e';
  const skinSh = pal.female ? '#cf9a76' : '#ba825c';
  const skinDeep = '#8f5d42';
  const ink = '#1b141d';
  const u = Math.max(1, px * 0.25);
  const bob = Math.abs(frame) % 2 === 0 ? 0 : -1;
  const ox = x + 8 * px - 24 * u;
  const oy = y + 16 * px - 62 * u;

  const r = (gx, gy, w, h, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(ox + gx * u), Math.round(oy + (gy + bob) * u), Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * u)));
  };

  // Ground contact shadow
  ctx.fillStyle = 'rgba(24, 18, 28, 0.42)';
  ctx.fillRect(Math.round(ox + 13 * u), Math.round(oy + 60 * u), Math.round(22 * u), Math.round(3 * u));

  // Back hair for female bosses
  if (spriteId === 'boss_a') {
    r(12, 13, 24, 18, '#4d2b32');
    r(13, 14, 22, 16, '#6b3e75');
  } else if (spriteId === 'boss_s') {
    r(13, 13, 22, 16, '#7a4841');
  }

  // Legs & boots
  const legW = pal.female ? 5 : 6;
  const lx = pal.female ? 17 : 16;
  r(lx, 47, legW, 11, '#2e222f');
  r(26, 47, legW, 11, '#2e222f');
  r(lx - 1, 57, legW + 1, 4, ink);
  r(26, 57, legW + 1, 4, ink);
  r(lx, 59, legW - 1, 1, '#625565');
  r(27, 59, legW - 1, 1, '#625565');

  // Bespoke Outfit / Torso (gy=28..47)
  const shL = pal.female ? 14 : 12;
  const torW = pal.female ? 20 : 24;
  r(shL, 28, torW, 20, ink);
  if (spriteId === 'boss_r') {
    // 강철수: Charcoal mechanic jacket + orange inner vest + wrench pin
    r(13, 29, 22, 18, '#3e3546');
    r(14, 29, 20, 2, '#625565');
    r(18, 29, 12, 18, '#ea4f36');
    r(22, 30, 4, 17, '#2e222f');
    r(30, 34, 4, 2, '#f9c22b');
  } else if (spriteId === 'boss_i') {
    // 이박사: Crisp white lab coat + cyan tie + pocket pens
    r(13, 29, 22, 18, '#ffffff');
    r(13, 29, 2, 18, '#e7d5b3');
    r(33, 29, 2, 18, '#e7d5b3');
    r(20, 29, 8, 18, '#4d9be6');
    r(23, 29, 2, 18, '#323353');
    r(16, 35, 2, 4, '#ea4f36');
  } else if (spriteId === 'boss_a') {
    // 최아람: Dark artist smock + golden scarf + paint dab
    r(15, 29, 18, 18, '#3e3546');
    r(17, 29, 14, 4, '#f9c22b');
    r(26, 32, 4, 10, '#f9c22b');
    r(27, 33, 2, 8, '#fbff86');
    r(17, 38, 3, 2, '#f68181');
  } else if (spriteId === 'boss_s') {
    // 한소라: Forest sweater + cream cafe apron + green paw badge
    r(15, 29, 18, 18, '#239063');
    r(18, 29, 12, 18, '#e7d5b3');
    r(19, 30, 10, 16, '#ffffff');
    r(22, 35, 4, 3, '#239063');
    r(23, 36, 2, 1, '#91db69');
  } else if (spriteId === 'boss_e') {
    // 박대표: Luxury black blazer + white shirt + gold tie + lapel pin
    r(13, 29, 22, 18, '#2e222f');
    r(14, 29, 20, 2, '#484a77');
    r(20, 29, 8, 18, '#ffffff');
    r(23, 29, 2, 18, '#f9c22b');
    r(16, 34, 3, 2, '#f9c22b');
  } else {
    // 정기준: Crisp white dress shirt + royal blue tie + staff badge
    r(13, 29, 22, 18, '#ffffff');
    r(13, 29, 2, 18, '#c7dcd0');
    r(33, 29, 2, 18, '#c7dcd0');
    r(23, 29, 2, 18, '#4d65b4');
    r(29, 34, 4, 2, '#4d65b4');
    r(30, 34, 2, 1, '#8fd3ff');
  }

  // Arms & hands
  r(shL - 3, 29, 3, 12, ink);
  r(shL - 2, 30, 2, 9, pal.coat);
  r(shL - 2, 39, 2, 2, skin);
  r(shL + torW, 29, 3, 12, ink);
  r(shL + torW, 30, 2, 9, pal.coat);
  r(shL + torW, 39, 2, 2, skin);

  // Neck, Ears & Clear Sculpted Face (18u x 16u: gx=15..32, gy=10..25)
  r(21, 25, 6, 4, skinSh);
  r(13, 16, 2, 4, skinSh);
  r(33, 16, 2, 4, skinSh);
  r(14, 9, 20, 17, ink);
  r(15, 10, 18, 15, skin);
  r(17, 11, 14, 2, skinHi);
  r(15, 23, 18, 2, skinSh);
  // Subtle nose bridge shadow
  r(23, 17, 2, 3, skinSh);

  // Bespoke Face, Eyes, Expression & Hair/Headwear for each of the 6 Bosses!
  if (spriteId === 'boss_r') {
    // 강철수: Spiked hair + orange bandana + welding goggles pushed UP on forehead + visible rugged face!
    r(13, 4, 22, 7, ink);
    r(14, 5, 20, 5, '#3e3546');
    r(14, 9, 20, 3, '#ea4f36'); // bandana
    r(15, 6, 7, 4, '#625565'); // left goggle on forehead
    r(26, 6, 7, 4, '#625565'); // right goggle on forehead
    r(16, 7, 5, 2, '#f9c22b');
    r(27, 7, 5, 2, '#f9c22b');
    r(17, 7, 2, 1, '#fbff86');
    r(28, 7, 2, 1, '#fbff86');
    // Stubble jaw
    r(15, 21, 18, 4, '#b8825c');
    // Thick brows & sharp male eyes (NO blush, NO anime glint)
    r(16, 14, 5, 1, ink);
    r(27, 14, 5, 1, ink);
    r(16, 16, 5, 2, '#ffffff');
    r(27, 16, 5, 2, '#ffffff');
    r(18, 16, 2, 2, ink);
    r(28, 16, 2, 2, ink);
    // Confident grin
    r(20, 21, 8, 2, ink);
    r(21, 21, 6, 1, '#ffffff');
  } else if (spriteId === 'boss_i') {
    // 이박사: Tousled dark hair + round cyan glasses with visible eyes inside
    r(13, 4, 22, 7, ink);
    r(14, 5, 20, 6, '#323353');
    r(19, 3, 6, 2, '#323353');
    r(22, 5, 6, 2, '#4d65b4');
    r(14, 10, 2, 6, '#323353');
    r(32, 10, 2, 6, '#323353');
    // Round cyan glasses + visible pupils
    r(15, 14, 8, 6, ink);
    r(25, 14, 8, 6, ink);
    r(23, 16, 2, 1, ink);
    r(16, 15, 6, 4, '#8fd3ff');
    r(26, 15, 6, 4, '#8fd3ff');
    r(17, 15, 2, 1, '#ffffff');
    r(27, 15, 2, 1, '#ffffff');
    r(18, 16, 2, 2, ink);
    r(28, 16, 2, 2, ink);
    // Composed mouth
    r(21, 22, 6, 1, skinDeep);
  } else if (spriteId === 'boss_a') {
    // 최아람 (Female): Tilted magenta artist beret + dark bob framing cheeks + female eyes w/ glint & blush!
    r(12, 3, 24, 7, '#b33831');
    r(15, 2, 18, 4, '#f68181');
    r(22, 1, 3, 2, '#f9c22b');
    r(14, 9, 20, 3, '#4d2b32');
    r(14, 11, 2, 13, '#4d2b32');
    r(32, 11, 2, 13, '#4d2b32');
    // Expressive female eyes + lashes + white eye glint + soft blush
    r(16, 14, 5, 1, ink);
    r(27, 14, 5, 1, ink);
    r(17, 15, 4, 4, ink);
    r(27, 15, 4, 4, ink);
    r(17, 15, 1, 1, '#ffffff');
    r(27, 15, 1, 1, '#ffffff');
    r(15, 19, 3, 1, '#f68181');
    r(30, 19, 3, 1, '#f68181');
    r(21, 22, 6, 1, '#b33831');
  } else if (spriteId === 'boss_s') {
    // 한소라 (Female): Warm brown hair bun + soft framing hair + gentle female eyes w/ glint & blush!
    r(19, 1, 10, 5, '#7a4841');
    r(21, 2, 6, 2, '#ad7757');
    r(13, 5, 22, 6, '#7a4841');
    r(14, 10, 2, 12, '#7a4841');
    r(32, 10, 2, 12, '#7a4841');
    // Gentle smiling female eyes + glint + blush
    r(17, 15, 4, 3, '#4d2b32');
    r(27, 15, 4, 3, '#4d2b32');
    r(17, 15, 1, 1, '#ffffff');
    r(27, 15, 1, 1, '#ffffff');
    r(15, 19, 3, 1, '#f68181');
    r(30, 19, 3, 1, '#f68181');
    r(21, 22, 6, 1, '#b33831');
  } else if (spriteId === 'boss_e') {
    // 박대표 (Male): Slicked black hair w/ sheen + gold-rimmed dark shades + confident white-toothed grin!
    r(13, 4, 22, 7, ink);
    r(16, 5, 14, 2, '#625565');
    // Gold-rimmed dark sunglasses
    r(15, 14, 8, 5, '#f9c22b');
    r(25, 14, 8, 5, '#f9c22b');
    r(23, 15, 2, 2, '#f9c22b');
    r(16, 15, 6, 3, ink);
    r(26, 15, 6, 3, ink);
    r(17, 15, 2, 1, '#fbff86');
    r(27, 15, 2, 1, '#fbff86');
    // Wide dealer grin
    r(19, 21, 10, 2, ink);
    r(20, 21, 8, 1, '#ffffff');
  } else {
    // boss_c 정기준 (Male): Neat side-part navy hair + crisp rectangular glasses w/ visible pupils!
    r(13, 4, 22, 7, '#323353');
    r(19, 6, 2, 4, '#8fd3ff');
    // Rectangular glasses + visible dark pupils
    r(15, 14, 8, 5, '#323353');
    r(25, 14, 8, 5, '#323353');
    r(23, 15, 2, 1, '#323353');
    r(16, 15, 6, 3, '#8fd3ff');
    r(26, 15, 6, 3, '#8fd3ff');
    r(18, 15, 2, 2, ink);
    r(28, 15, 2, 2, ink);
    // Composed straight mouth
    r(21, 22, 6, 1, skinDeep);
  }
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
  let npcCustomers = [];
  let nextCustVariant = 0;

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
    }

    const isMobileStage = canvas.clientWidth > 0 && canvas.clientWidth <= 520;
    curW = isMobileStage ? 400 : LOGICAL_W;
    curH = isMobileStage ? 240 : LOGICAL_H;
    const W = curW;
    const H = curH;
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.scale(canvas.width / W, canvas.height / H);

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

    // Store-specific bespoke pixel interior (Resurrect 64, 6 unique architectures, synced real-time sky/clock)
    drawStoreInterior(ctx, W, H, store, animTime, skyMode);

    // Draw 4 room-integrated store workstations
    zoneRects = [];
    const zones = (store && store.zones) || [];
    const activeQueue = gameState.activeQueue || [];
    const activeEventId = gameState.activeEntry ? gameState.activeEntry.id : null;
    const spatialNextZone =
      gameState.miniState && gameState.miniState.mechanic === 'spatial_move'
        ? gameState.miniState.route[gameState.miniState.step]
        : null;

    const mobileSlots = [
      { x: 14, y: 58 },
      { x: W - 172 - 14, y: 58 },
      { x: 14, y: 150 },
      { x: W - 172 - 14, y: 150 },
    ];
    let focusedMobileCenter = null;

    for (let zi = 0; zi < zones.length; zi++) {
      const z = zones[zi];
      const zw = isMobileStage ? 172 : 128;
      const zh = isMobileStage ? 78 : 68;
      const minY = Math.round(H * 0.27) + 14;
      const zx = isMobileStage
        ? mobileSlots[zi % 4].x
        : Math.max(12, Math.min(W - zw - 12, Math.round(z.x * W - zw / 2)));
      const zy = isMobileStage
        ? mobileSlots[zi % 4].y
        : Math.max(minY, Math.min(H - zh - 10, Math.round(z.y * H - zh / 2)));
      zoneRects.push({ id: z.id, x: zx, y: zy, w: zw, h: zh });

      const queuedHere = activeQueue.find((q) => q.event.zone === z.id);
      const isFocused = queuedHere && queuedHere.id === activeEventId;
      const isSpatialTarget = spatialNextZone === z.id;
      if (isMobileStage && (isFocused || (!focusedMobileCenter && zi === 0))) {
        focusedMobileCenter = { x: zx + Math.round(zw / 2), y: zy + Math.round(zh / 2) };
      }

      // Bespoke store-specific integrated 2.5D pixel workstation (NO rectangular card box!)
      if (store && store.id) {
        drawZoneStation(ctx, store.id, z.id, zx, zy, zw, zh, animTime, isFocused || isSpatialTarget, Boolean(queuedHere));
      }

      // Compact floating pixel nameplate pill tucked cleanly under the 2.5D furniture
      const pillH = isMobileStage ? 21 : 17;
      const pillW = isMobileStage ? zw - 12 : Math.min(zw - 8, 104);
      const pillX = Math.round(zx + (zw - pillW) / 2);
      const pillY = zy + zh - (isMobileStage ? 30 : 25);
      ctx.fillStyle = 'rgba(29, 49, 58, 0.20)';
      ctx.fillRect(pillX + 2, pillY + 2, pillW, pillH);
      ctx.fillStyle = isFocused ? '#fff1b8' : '#fffdf7';
      ctx.fillRect(pillX, pillY, pillW, pillH);
      ctx.strokeStyle = isFocused ? accent : queuedHere ? '#18a999' : '#29404b';
      ctx.lineWidth = isFocused ? 2 : 1.5;
      ctx.strokeRect(pillX + 0.5, pillY + 0.5, pillW - 1, pillH - 1);
      ctx.fillStyle = '#1d313a';
      ctx.font = isMobileStage ? '14px "DungGeunMo", "Galmuri14", "Galmuri11", monospace' : '12.5px "DungGeunMo", "Galmuri14", "Galmuri11", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(z.label, zx + zw / 2, pillY + Math.round(pillH / 2), pillW - 8);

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
        const ay = zy - 8 + (pulse ? -2 : 0);
        ctx.fillStyle = isSpatialTarget ? '#18a999' : pulse ? '#f9c22b' : accent;
        ctx.fillRect(zx + zw - 24, ay, 20, 20);
        ctx.strokeStyle = '#1d313a';
        ctx.lineWidth = 2;
        ctx.strokeRect(zx + zw - 24, ay, 20, 20);
        ctx.fillStyle = '#1d313a';
        ctx.font = 'bold 13px monospace';
        ctx.fillText(isSpatialTarget ? '★' : '!', zx + zw - 14, ay + 10);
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
        const tx = zr ? (zr.x + zr.w * 0.72) / W : 0.5;
        const ty = zr ? Math.min(0.90, (zr.y + zr.h * 0.55) / H) : 0.6;
        npcCustomers.push({
          qid: q.id,
          variant: nextCustVariant++,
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
      const bossY = isMobileStage ? 6 : Math.round(H * 0.14);
      drawables.push({
        y: bossY + 48,
        draw: () => drawBossSprite(ctx, isMobileStage ? W - 64 : desktopBossX, bossY, 3, store.boss.spriteId, frame),
      });
    }

    for (const c of npcCustomers) {
      const cx = Math.round(c.x * W) - 14;
      const cy = Math.round(c.y * H) - 34;
      const walking = Math.hypot(c.tx - c.x, c.ty - c.y) > 0.02;
      drawables.push({
        y: cy + 36,
        draw: () => drawCustomerSprite(ctx, cx, cy, isMobileStage ? 2.6 : 3, c.variant, walking ? frame : (frame % 2), c.mood, c.patience),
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
