/* ALBARUSH (알바러시) — Scoped Offline PWA Service Worker (Checkpoint 22) */
const SHELL_CACHE = 'albarush-shell-v22';
const AUDIO_CACHE = 'albarush-audio-v17';

const PRECACHE_URLS = [
  '/albarush/',
  '/albarush/index.html',
  '/albarush/albarush.css',
  '/albarush/app.js',
  '/albarush/launch.js',
  '/albarush/manifest.webmanifest',
  '/albarush/logo-mark.svg',
  '/albarush/audio/chiptune.js',
  '/albarush/art/palette.js',
  '/albarush/art/sprite-loader.js',
  '/albarush/assets/kenney/rpg_urban.png',
  '/albarush/assets/kenney/tiny_town.png',
  '/albarush/art/pixel-assets.js',
  '/albarush/art/pixel-renderer.js',
  '/albarush/core/contracts.js',
  '/albarush/core/engine.js',
  '/albarush/core/career.js',
  '/albarush/core/profiler.js',
  '/albarush/core/minigame-factory.js',
  '/albarush/core/shift-systems.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  const keep = new Set([SHELL_CACHE, AUDIO_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('albarush-') && !keep.has(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (!url.pathname.startsWith('/albarush/')) return;

  // Cache-First for immutable 16-bit WAV audio assets
  if (url.pathname.startsWith('/albarush/assets/audio/')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
        })
      )
    );
    return;
  }

  // Stale-While-Revalidate for app shell & store JSON data
  event.respondWith(
    caches.open(SHELL_CACHE).then((cache) =>
      cache.match(req).then((cached) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || net;
      })
    )
  );
});
