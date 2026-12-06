/**
 * ALBARUSH (알바러시) — 16-Bit PCM WAV Audio Engine (Powered by 16bits-audio MCP)
 * Loads & caches 5 loopable 4-track 16-bit WAV BGMs + 10 16-bit WAV SFX via Web Audio API.
 * Enforces ±10% pitch randomization on SFX playback to eliminate ear fatigue,
 * feeds live AnalyserNode for oscilloscope, and auto-suspends on tab hide.
 */

const BGM_URLS = {
  street: '/albarush/assets/audio/bgm/bgm_street.wav',
  work: '/albarush/assets/audio/bgm/bgm_work.wav',
  fever: '/albarush/assets/audio/bgm/bgm_fever.wav',
  boss: '/albarush/assets/audio/bgm/bgm_boss.wav',
  receipt: '/albarush/assets/audio/bgm/bgm_receipt.wav',
};

const SFX_URLS = {
  tap: '/albarush/assets/audio/sfx/sfx_tap.wav',
  cancel: '/albarush/assets/audio/sfx/sfx_cancel.wav',
  coin: '/albarush/assets/audio/sfx/sfx_coin.wav',
  combo: '/albarush/assets/audio/sfx/sfx_combo.wav',
  hit: '/albarush/assets/audio/sfx/sfx_hit.wav',
  bossHit: '/albarush/assets/audio/sfx/sfx_hit.wav',
  skill: '/albarush/assets/audio/sfx/sfx_combo.wav',
  penalty: '/albarush/assets/audio/sfx/sfx_penalty.wav',
  alert: '/albarush/assets/audio/sfx/sfx_alert.wav',
  step: '/albarush/assets/audio/sfx/sfx_step.wav',
  clear: '/albarush/assets/audio/sfx/sfx_clear.wav',
  easterEgg: '/albarush/assets/audio/sfx/sfx_easter.wav',
};

const MELODIC_SFX = new Set(['clear', 'easterEgg']);

export function createChiptuneSynth() {
  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let sfxGain = null;
  let analyser = null;

  let bgmVol = 0.28;
  let sfxVol = 0.52;
  let tempoScale = 1.0;
  let bgmMuted = false;
  let sfxMuted = false;
  let currentTrack = null;
  let bgmSource = null;
  let playToken = 0;

  const bufferCache = new Map();
  const inflightLoads = new Map();

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      bgmGain = ctx.createGain();
      sfxGain = ctx.createGain();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      bgmGain.gain.value = bgmMuted ? 0 : bgmVol;
      sfxGain.gain.value = sfxMuted ? 0 : sfxVol;
      masterGain.gain.value = 0.88;

      bgmGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);
      return ctx;
    } catch {
      return null;
    }
  }

  async function loadBuffer(url) {
    if (!url || typeof fetch !== 'function') return null;
    if (bufferCache.has(url)) return bufferCache.get(url);
    if (inflightLoads.has(url)) return inflightLoads.get(url);
    const c = ensureContext();
    if (!c) return null;
    const promise = fetch(url)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((arr) => (arr ? c.decodeAudioData(arr) : null))
      .then((decoded) => {
        if (decoded) bufferCache.set(url, decoded);
        inflightLoads.delete(url);
        return decoded;
      })
      .catch(() => {
        inflightLoads.delete(url);
        return null;
      });
    inflightLoads.set(url, promise);
    return promise;
  }

  function stopBgm() {
    playToken += 1;
    if (bgmSource) {
      try {
        bgmSource.stop();
        bgmSource.disconnect();
      } catch {
        /* ignore */
      }
      bgmSource = null;
    }
    currentTrack = null;
  }

  function playBgm(name) {
    const url = BGM_URLS[name];
    if (!url) return;
    if (currentTrack === name && bgmSource) return;
    stopBgm();
    currentTrack = name;
    const token = ++playToken;
    const c = ensureContext();
    if (!c) return;

    loadBuffer(url).then((buf) => {
      if (!buf || token !== playToken || currentTrack !== name) return;
      try {
        const src = c.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.playbackRate.value = tempoScale;
        src.connect(bgmGain);
        src.start(0);
        bgmSource = src;
      } catch {
        /* ignore */
      }
    });
  }

  function setTempoScale(scale) {
    tempoScale = Math.max(0.82, Math.min(1.22, Number(scale) || 1.0));
    if (bgmSource) {
      try {
        bgmSource.playbackRate.value = tempoScale;
      } catch {
        /* ignore */
      }
    }
  }

  function playSfx(name) {
    if (sfxMuted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    const url = SFX_URLS[name] || SFX_URLS.tap;

    const triggerBuffer = (buf) => {
      if (!buf || sfxMuted) return;
      try {
        const src = c.createBufferSource();
        src.buffer = buf;
        // Mandatory ±10% pitch randomization on standard SFX (GAME_FEEL.md)
        src.playbackRate.value = MELODIC_SFX.has(name)
          ? 0.98 + Math.random() * 0.04
          : 0.90 + Math.random() * 0.20;
        src.connect(sfxGain);
        src.start(0);
      } catch {
        /* ignore */
      }
    };

    if (bufferCache.has(url)) {
      triggerBuffer(bufferCache.get(url));
    } else {
      loadBuffer(url).then(triggerBuffer);
    }
  }

  function setBgmVol(v) {
    bgmVol = Math.max(0, Math.min(1, Number(v) || 0));
    if (bgmGain && !bgmMuted) bgmGain.gain.value = bgmVol;
  }

  function setSfxVol(v) {
    sfxVol = Math.max(0, Math.min(1, Number(v) || 0));
    if (sfxGain && !sfxMuted) sfxGain.gain.value = sfxVol;
  }

  function toggleBgmMute() {
    bgmMuted = !bgmMuted;
    if (bgmGain) bgmGain.gain.value = bgmMuted ? 0 : bgmVol;
    return bgmMuted;
  }

  function toggleSfxMute() {
    sfxMuted = !sfxMuted;
    if (sfxGain) sfxGain.gain.value = sfxMuted ? 0 : sfxVol;
    return sfxMuted;
  }

  function suspend() {
    if (ctx && ctx.state === 'running') {
      ctx.suspend().catch(() => {});
    }
  }

  function resume() {
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
      else resume();
    });
  }

  function playTone(freq, durSec, type = 'triangle', gainAmt = 0.14, delaySec = 0) {
    if (sfxMuted) return;
    const c = ensureContext();
    if (!c || !sfxGain) return;
    try {
      const now = c.currentTime + delaySec;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(gainAmt, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + durSec);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(now);
      osc.stop(now + durSec + 0.02);
    } catch {
      /* ignore */
    }
  }

  function playDoorbell() {
    playTone(1318.5, 0.14, 'triangle', 0.11, 0);
    playTone(1046.5, 0.22, 'triangle', 0.12, 0.11);
  }

  function playComboCoin(combo = 1) {
    const step = Math.min(8, Math.max(0, Number(combo) || 0));
    const base = 587.33 * Math.pow(1.06, step);
    playTone(base, 0.09, 'square', 0.09, 0);
    playTone(base * 1.25, 0.14, 'triangle', 0.12, 0.06);
  }

  function playStampSlam() {
    playTone(120, 0.11, 'sawtooth', 0.18, 0);
    playTone(523.25, 0.16, 'triangle', 0.12, 0.08);
    playTone(659.25, 0.18, 'triangle', 0.12, 0.15);
    playTone(783.99, 0.26, 'triangle', 0.14, 0.22);
  }

  return {
    playBgm,
    stopBgm,
    playSfx,
    playDoorbell,
    playComboCoin,
    playStampSlam,
    setTempoScale,
    setBgmVol,
    setSfxVol,
    toggleBgmMute,
    toggleSfxMute,
    getAnalyser: () => analyser,
    getState: () => ({ currentTrack, bgmMuted, sfxMuted, bgmVol, sfxVol, engine: '16bit-wav' }),
    suspend,
    resume,
  };
}

export const audio = createChiptuneSynth();

if (typeof window !== 'undefined') {
  window.ALBARUSH_AUDIO = audio;
}
export default audio;
