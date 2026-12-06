/**
 * ALBARUSH (알바러시) — CC0 Kenney 16x16 Sprite Sheet Loader
 * Loads lean verified CC0 sprite sheets (rpg_urban, tiny_town — 22KB total)
 * with strict integer-pixel nearest-neighbor drawing (imageSmoothingEnabled = false).
 */

const SHEET_DEFS = {
  rpg_urban: { url: '/albarush/assets/kenney/rpg_urban.png', tileSize: 16, spacing: 0 },
  tiny_town: { url: '/albarush/assets/kenney/tiny_town.png', tileSize: 16, spacing: 0 },
};

const sheets = {};
const tintCache = new Map();
const loadListeners = [];
let loadedCount = 0;
const totalSheets = Object.keys(SHEET_DEFS).length;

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
}

export function isSheetReady(name) {
  const s = sheets[name];
  return Boolean(s && s.img && s.img.complete && s.img.naturalWidth > 0);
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

/**
 * Draws a color-tinted 16x16 tile (ideal for white hair templates in roguelike_chars).
 * Caches tinted 16x16 offscreen canvases for 0 per-frame allocation at 60fps.
 */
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
  return out;
}

if (typeof window !== 'undefined') {
  window.ALBARUSH_SPRITES = { isSheetReady, getLoadedSheetsStatus };
}
