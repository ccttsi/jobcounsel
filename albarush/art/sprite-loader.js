/**
 * ALBARUSH (알바러시) — Hi-Bit Pixel Art Asset & CC0 Kenney Sprite Sheet Loader
 * Loads 22 original 16-bit/32-bit Hi-Bit pixel PNGs (/albarush/assets/pixel/)
 * + lean CC0 Kenney 16x16 sprite sheets (rpg_urban, tiny_town)
 * with strict integer-pixel nearest-neighbor drawing (imageSmoothingEnabled = false).
 */

const SHEET_DEFS = {
  rpg_urban: { url: '/albarush/assets/kenney/rpg_urban.png', tileSize: 16, spacing: 0 },
  tiny_town: { url: '/albarush/assets/kenney/tiny_town.png', tileSize: 16, spacing: 0 },
};

const PIXEL_ASSET_URLS = {
  player_male: '/albarush/assets/pixel/player_male.png',
  player_female: '/albarush/assets/pixel/player_female.png',
  boss_r: '/albarush/assets/pixel/boss_r.png',
  boss_i: '/albarush/assets/pixel/boss_i.png',
  boss_a: '/albarush/assets/pixel/boss_a.png',
  boss_s: '/albarush/assets/pixel/boss_s.png',
  boss_e: '/albarush/assets/pixel/boss_e.png',
  boss_c: '/albarush/assets/pixel/boss_c.png',
  portrait_boss_r: '/albarush/assets/pixel/portrait_boss_r.png',
  portrait_boss_i: '/albarush/assets/pixel/portrait_boss_i.png',
  portrait_boss_a: '/albarush/assets/pixel/portrait_boss_a.png',
  portrait_boss_s: '/albarush/assets/pixel/portrait_boss_s.png',
  portrait_boss_e: '/albarush/assets/pixel/portrait_boss_e.png',
  portrait_boss_c: '/albarush/assets/pixel/portrait_boss_c.png',
  locker_bg: '/albarush/assets/pixel/locker_bg.png',
  street_diorama: '/albarush/assets/pixel/street_diorama.png',
  interior_store_1: '/albarush/assets/pixel/interior_store_1.png',
  interior_store_2: '/albarush/assets/pixel/interior_store_2.png',
  interior_store_3: '/albarush/assets/pixel/interior_store_3.png',
  interior_store_4: '/albarush/assets/pixel/interior_store_4.png',
  interior_store_5: '/albarush/assets/pixel/interior_store_5.png',
  interior_store_6: '/albarush/assets/pixel/interior_store_6.png',
};

const sheets = {};
const pixelAssets = {};
const tintCache = new Map();
const playerRecolorCache = new Map();
const loadListeners = [];
let loadedCount = 0;
const totalSheets = Object.keys(SHEET_DEFS).length + Object.keys(PIXEL_ASSET_URLS).length;

function notifyIfAllLoaded() {
  loadedCount += 1;
  if (loadedCount >= totalSheets) {
    while (loadListeners.length > 0) {
      const fn = loadListeners.shift();
      try { fn(); } catch { /* ignore */ }
    }
  }
}

if (typeof Image !== 'undefined') {
  for (const [key, def] of Object.entries(SHEET_DEFS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = notifyIfAllLoaded;
    img.onerror = notifyIfAllLoaded;
    img.src = def.url;
    sheets[key] = { img, ...def };
  }
  for (const [key, url] of Object.entries(PIXEL_ASSET_URLS)) {
    const img = new Image();
    img.decoding = 'async';
    img.onload = notifyIfAllLoaded;
    img.onerror = notifyIfAllLoaded;
    img.src = url;
    pixelAssets[key] = img;
  }
}

export function isSheetReady(name) {
  const s = sheets[name];
  return Boolean(s && s.img && s.img.complete && s.img.naturalWidth > 0);
}

export function isPixelAssetReady(key) {
  const img = pixelAssets[key];
  return Boolean(img && img.complete && img.naturalWidth > 0);
}

export function drawPixelAsset(ctx, key, dx, dy, dw, dh, flipX = false) {
  const img = pixelAssets[key];
  if (!img || !img.complete || img.naturalWidth <= 0) return false;
  const rx = Math.round(dx);
  const ry = Math.round(dy);
  const rw = Math.round(dw);
  const rh = Math.round(dh);
  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.save();
    ctx.translate(rx + rw, ry);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, 0, 0, rw, rh);
    ctx.restore();
  } else {
    ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight, rx, ry, rw, rh);
  }
  return true;
}

function hexToRgb(hex) {
  const h = String(hex || '#888888').replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16) || 128,
    parseInt(h.slice(2, 4), 16) || 128,
    parseInt(h.slice(4, 6), 16) || 128,
  ];
}

/**
 * Returns a cached 48x64 recolored Hi-Bit player canvas preserving sel-out outlines,
 * facial details, and 4-tone shading while tinting hair / outfit / bottom when customized.
 */
export function getRecoloredPlayerCanvas(gender, profile = {}, hairHex, outfitHex, bottomHex) {
  const key = gender === 'female' ? 'player_female' : 'player_male';
  const img = pixelAssets[key];
  if (!img || !img.complete || img.naturalWidth <= 0 || typeof document === 'undefined') return null;

  const hIdx = profile.hair || 0;
  const oIdx = profile.outfit || 0;
  const bIdx = profile.bottom || 0;
  const cacheKey = `${key}:${hIdx}:${oIdx}:${bIdx}`;
  if (playerRecolorCache.has(cacheKey)) return playerRecolorCache.get(cacheKey);

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const octx = off.getContext('2d');
  octx.imageSmoothingEnabled = false;
  octx.drawImage(img, 0, 0);

  // Only recolor when user picked a non-default color so default flagship artwork stays 100% pure
  const recolorHair = hIdx !== 0 && hairHex;
  const recolorOutfit = (gender === 'female' ? oIdx !== 1 : oIdx !== 0) && outfitHex;
  const recolorBottom = bIdx !== 0 && bottomHex;

  if (recolorHair || recolorOutfit || recolorBottom) {
    const id = octx.getImageData(0, 0, w, h);
    const d = id.data;
    const hr = recolorHair ? hexToRgb(hairHex) : null;
    const or = recolorOutfit ? hexToRgb(outfitHex) : null;
    const br = recolorBottom ? hexToRgb(bottomHex) : null;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const a = d[i + 3];
        if (a < 128) continue;
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        // Preserve dark sel-out outlines (<0.18 lum) and bright white highlights/eyes (>0.92)
        if (lum < 0.18 || lum > 0.93) continue;

        let target = null;
        // Hair region (upper head, avoiding peach skin tones)
        const isSkin = r > 175 && g > 125 && b > 95 && r > g && g > b && (r - b) > 25 && (r - b) < 95;
        if (recolorHair && y < Math.round(h * 0.42) && !isSkin) {
          target = hr;
        } else if (recolorOutfit && y >= Math.round(h * 0.38) && y < Math.round(h * 0.72) && !isSkin) {
          // Recolor main jacket/apron colored pixels (skip neutral white undershirt)
          const sat = Math.max(r, g, b) - Math.min(r, g, b);
          if (sat > 26) target = or;
        } else if (recolorBottom && y >= Math.round(h * 0.66) && y < Math.round(h * 0.88) && !isSkin) {
          target = br;
        }

        if (target) {
          const factor = 0.55 + lum * 0.85;
          d[i] = Math.min(255, Math.round(target[0] * factor));
          d[i + 1] = Math.min(255, Math.round(target[1] * factor));
          d[i + 2] = Math.min(255, Math.round(target[2] * factor));
        }
      }
    }
    octx.putImageData(id, 0, 0);
  }

  playerRecolorCache.set(cacheKey, off);
  return off;
}

export function onSheetsLoaded(cb) {
  if (typeof cb !== 'function') return;
  if (loadedCount >= totalSheets) {
    cb();
  } else {
    loadListeners.push(cb);
  }
}

export function drawSheetTile(ctx, name, col, row, dx, dy, dw, dh, flipX = false) {
  const s = sheets[name];
  if (!s || !s.img || !s.img.complete || s.img.naturalWidth <= 0) return false;
  const stride = s.tileSize + s.spacing;
  const sx = col * stride;
  const sy = row * stride;
  const rx = Math.round(dx);
  const ry = Math.round(dy);
  const rw = Math.round(dw);
  const rh = Math.round(dh);
  ctx.imageSmoothingEnabled = false;
  if (flipX) {
    ctx.save();
    ctx.translate(rx + rw, ry);
    ctx.scale(-1, 1);
    ctx.drawImage(s.img, sx, sy, s.tileSize, s.tileSize, 0, 0, rw, rh);
    ctx.restore();
  } else {
    ctx.drawImage(s.img, sx, sy, s.tileSize, s.tileSize, rx, ry, rw, rh);
  }
  return true;
}

export function drawTintedTile(ctx, name, col, row, dx, dy, dw, dh, tintHex = '#2a2234') {
  const s = sheets[name];
  if (!s || !s.img || !s.img.complete || s.img.naturalWidth <= 0) return false;
  if (typeof document === 'undefined') {
    return drawSheetTile(ctx, name, col, row, dx, dy, dw, dh);
  }
  const cacheKey = `${name}:${col}:${row}:${tintHex}`;
  let off = tintCache.get(cacheKey);
  if (!off) {
    off = document.createElement('canvas');
    off.width = s.tileSize;
    off.height = s.tileSize;
    const octx = off.getContext('2d');
    octx.imageSmoothingEnabled = false;
    const stride = s.tileSize + s.spacing;
    octx.drawImage(s.img, col * stride, row * stride, s.tileSize, s.tileSize, 0, 0, s.tileSize, s.tileSize);
    octx.globalCompositeOperation = 'multiply';
    octx.fillStyle = tintHex;
    octx.fillRect(0, 0, s.tileSize, s.tileSize);
    octx.globalCompositeOperation = 'destination-in';
    octx.drawImage(s.img, col * stride, row * stride, s.tileSize, s.tileSize, 0, 0, s.tileSize, s.tileSize);
    octx.globalCompositeOperation = 'source-over';
    tintCache.set(cacheKey, off);
  }
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(off, 0, 0, s.tileSize, s.tileSize, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
  return true;
}

export function getLoadedSheetsStatus() {
  const out = {};
  for (const key of Object.keys(SHEET_DEFS)) {
    const s = sheets[key];
    out[key] = Boolean(s && s.img && s.img.complete && s.img.naturalWidth > 0);
  }
  for (const key of Object.keys(PIXEL_ASSET_URLS)) {
    out[key] = isPixelAssetReady(key);
  }
  return out;
}

if (typeof window !== 'undefined') {
  window.ALBARUSH_SPRITES = { isSheetReady, isPixelAssetReady, getLoadedSheetsStatus };
}
