/**
 * ALBARUSH (알바러시) — 16-Bit Adaptive Audio, Character Voice Blips & Haptic Engine
 * Loads & caches 11 loopable 4-track 16-bit WAV BGMs (6 store-unique leitmotifs + 5 phase tracks)
 * + 10 16-bit WAV SFX via Web Audio API.
 * Features:
 * - Smooth 0.45s crossfade between BGM tracks (zero abrupt cuts)
 * - Studio Warmth Mastering Chain (lowpass + -9dB @ 2.9kHz harshness cut + warm shelf + compressor)
 * - Adaptive shift intensity (hurry-up tempo/filter lift, combo warmth, fever/boss cues)
 * - Undertale-inspired gentle character voice blips during dialogue typing
 * - Guarded tactile haptic feedback for mobile devices
 */

const BGM_URLS = {
  street: '/albarush/assets/audio/bgm/bgm_street.wav',
  work: '/albarush/assets/audio/bgm/bgm_work.wav',
  'store-1': '/albarush/assets/audio/bgm/bgm_store_1.wav',
  'store-2': '/albarush/assets/audio/bgm/bgm_store_2.wav',
  'store-3': '/albarush/assets/audio/bgm/bgm_store_3.wav',
  'store-4': '/albarush/assets/audio/bgm/bgm_store_4.wav',
  'store-5': '/albarush/assets/audio/bgm/bgm_store_5.wav',
  'store-6': '/albarush/assets/audio/bgm/bgm_store_6.wav',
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

const VOICE_PROFILES = {
  'store-1': { freq: 215, type: 'triangle' }, // 강철수 — warm garage bass
  'store-2': { freq: 370, type: 'square' },   // 이박사 — crisp retro lab blip
  'store-3': { freq: 520, type: 'triangle' }, // 최아람 — bright pastel chime
  'store-4': { freq: 410, type: 'sine' },     // 한소라 — cozy gentle hum
  'store-5': { freq: 275, type: 'triangle' }, // 박대표 — smooth auction baritone
  'store-6': { freq: 335, type: 'triangle' }, // 정기준 — clean city tick
  default:   { freq: 310, type: 'triangle' },
};

const HAPTIC_PATTERNS = {
  tap: 8,
  perfect: [14, 22, 20],
  combo: [12, 16, 16, 16, 22],
  fever: [22, 18, 22, 18, 42],
  penalty: [36, 22, 36],
  stamp: [32, 18, 50],
};

const MELODIC_SFX = new Set(['clear', 'easterEgg']);

export function createChiptuneSynth() {
  let ctx = null;
  let masterGain = null;
  let bgmInput = null;
  let bgmGain = null;
  let bgmLowpass = null;
  let sfxGain = null;
  let sfxLowpass = null;
  let analyser = null;

  let bgmVol = 0.14;
  let sfxVol = 0.34;
  let baseTempoScale = 1.0;
  let effectiveTempo = 1.0;
  let currentLowpassHz = 1750;
  let intensityState = { combo: 0, fever: false, hurry: false, boss: false };
  let bgmMuted = false;
  let sfxMuted = false;
  let currentTrack = null;
  let bgmSource = null;
  let bgmFadeGain = null;
  let playToken = 0;
  let lastBlipMs = 0;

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
      bgmInput = ctx.createGain();
      bgmGain = ctx.createGain();
      sfxGain = ctx.createGain();
      analyser = ctx.createAnalyser();
      analyser.fftSize = 128;

      // Studio Warmth Mastering Chain for BGM (removes harsh 2.5-4kHz square-wave screech)
      const bgmHighpass = ctx.createBiquadFilter();
      bgmHighpass.type = 'highpass';
      bgmHighpass.frequency.value = 75;
      bgmHighpass.Q.value = 0.7;

      const bgmHarshCut = ctx.createBiquadFilter();
      bgmHarshCut.type = 'peaking';
      bgmHarshCut.frequency.value = 2900;
      bgmHarshCut.Q.value = 1.1;
      bgmHarshCut.gain.value = -9;

      bgmLowpass = ctx.createBiquadFilter();
      bgmLowpass.type = 'lowpass';
      bgmLowpass.frequency.value = currentLowpassHz;
      bgmLowpass.Q.value = 0.6;

      const bgmWarmShelf = ctx.createBiquadFilter();
      bgmWarmShelf.type = 'lowshelf';
      bgmWarmShelf.frequency.value = 240;
      bgmWarmShelf.gain.value = 2.5;

      const bgmComp = ctx.createDynamicsCompressor();
      bgmComp.threshold.value = -18;
      bgmComp.knee.value = 14;
      bgmComp.ratio.value = 4;
      bgmComp.attack.value = 0.01;
      bgmComp.release.value = 0.18;

      sfxLowpass = ctx.createBiquadFilter();
      sfxLowpass.type = 'lowpass';
      sfxLowpass.frequency.value = 3200;
      sfxLowpass.Q.value = 0.7;

      bgmInput.gain.value = 1.0;
      bgmGain.gain.value = bgmMuted ? 0 : bgmVol;
      sfxGain.gain.value = sfxMuted ? 0 : sfxVol;
      masterGain.gain.value = 0.78;

      bgmInput.connect(bgmHighpass);
      bgmHighpass.connect(bgmHarshCut);
      bgmHarshCut.connect(bgmLowpass);
      bgmLowpass.connect(bgmWarmShelf);
      bgmWarmShelf.connect(bgmComp);
      bgmComp.connect(bgmGain);
      bgmGain.connect(masterGain);

      sfxGain.connect(sfxLowpass);
      sfxLowpass.connect(masterGain);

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

  function applyAdaptiveParams() {
    const { combo, fever, hurry, boss } = intensityState;
    const adaptiveBoost = (hurry ? 0.06 : 0) + (fever ? 0.04 : 0) + (combo >= 5 ? 0.02 : 0);
    effectiveTempo = Math.max(0.88, Math.min(1.14, baseTempoScale + adaptiveBoost));
    currentLowpassHz = Math.min(
      2600,
      1750 + (combo >= 3 ? 250 : 0) + (fever ? 350 : 0) + (hurry ? 450 : 0) + (boss ? 300 : 0)
    );
    if (!ctx) return;
    const now = ctx.currentTime;
    if (bgmSource && bgmSource.playbackRate) {
      try {
        bgmSource.playbackRate.setTargetAtTime(effectiveTempo, now, 0.25);
      } catch {
        bgmSource.playbackRate.value = effectiveTempo;
      }
    }
    if (bgmLowpass && bgmLowpass.frequency) {
      try {
        bgmLowpass.frequency.setTargetAtTime(currentLowpassHz, now, 0.25);
      } catch {
        bgmLowpass.frequency.value = currentLowpassHz;
      }
    }
  }

  function fadeOutCurrentBgm() {
    const oldSrc = bgmSource;
    const oldFade = bgmFadeGain;
    bgmSource = null;
    bgmFadeGain = null;
    if (!oldSrc) return;
    if (ctx && oldFade) {
      try {
        const now = ctx.currentTime;
        oldFade.gain.cancelScheduledValues(now);
        oldFade.gain.setValueAtTime(Math.max(0.001, oldFade.gain.value || 1.0), now);
        oldFade.gain.linearRampToValueAtTime(0.0001, now + 0.38);
        oldSrc.stop(now + 0.4);
      } catch {
        try { oldSrc.stop(); } catch { /* ignore */ }
      }
      setTimeout(() => {
        try { oldSrc.disconnect(); } catch { /* ignore */ }
        try { oldFade.disconnect(); } catch { /* ignore */ }
      }, 450);
    } else {
      try { oldSrc.stop(); } catch { /* ignore */ }
      try { oldSrc.disconnect(); } catch { /* ignore */ }
      if (oldFade) {
        try { oldFade.disconnect(); } catch { /* ignore */ }
      }
    }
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
    if (bgmFadeGain) {
      try { bgmFadeGain.disconnect(); } catch { /* ignore */ }
      bgmFadeGain = null;
    }
    currentTrack = null;
  }

  function playBgm(name) {
    const resolvedName = BGM_URLS[name] ? name : 'work';
    const url = BGM_URLS[resolvedName];
    if (!url) return;
    if (currentTrack === resolvedName && bgmSource) return;

    const token = ++playToken;
    currentTrack = resolvedName;
    const c = ensureContext();
    if (!c) return;

    fadeOutCurrentBgm();

    loadBuffer(url).then((buf) => {
      if (!buf || token !== playToken || currentTrack !== resolvedName) return;
      try {
        const src = c.createBufferSource();
        const fade = c.createGain();
        const now = c.currentTime;
        src.buffer = buf;
        src.loop = true;
        src.playbackRate.value = effectiveTempo;
        fade.gain.setValueAtTime(0.001, now);
        fade.gain.linearRampToValueAtTime(1.0, now + 0.45);
        src.connect(fade);
        fade.connect(bgmInput || bgmGain);
        src.start(0);
        bgmSource = src;
        bgmFadeGain = fade;
        applyAdaptiveParams();
      } catch {
        /* ignore */
      }
    });
  }

  function setTempoScale(scale) {
    baseTempoScale = Math.max(0.88, Math.min(1.08, Number(scale) || 1.0));
    applyAdaptiveParams();
  }

  function setShiftIntensity(next = {}) {
    intensityState = {
      combo: Math.max(0, Number(next.combo) || 0),
      fever: Boolean(next.fever),
      hurry: Boolean(next.hurry),
      boss: Boolean(next.boss),
    };
    applyAdaptiveParams();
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
      g.gain.linearRampToValueAtTime(gainAmt, now + 0.012);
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
    playTone(880, 0.14, 'triangle', 0.09, 0);
    playTone(659.25, 0.22, 'triangle', 0.09, 0.11);
  }

  function playComboCoin(combo = 1) {
    const step = Math.min(6, Math.max(0, Number(combo) || 0));
    const base = 523.25 * Math.pow(1.05, step);
    playTone(base, 0.09, 'triangle', 0.08, 0);
    playTone(base * 1.25, 0.14, 'triangle', 0.09, 0.06);
  }

  function playStampSlam() {
    playTone(110, 0.11, 'triangle', 0.13, 0);
    playTone(440, 0.16, 'triangle', 0.09, 0.08);
    playTone(554.37, 0.18, 'triangle', 0.09, 0.15);
    playTone(659.25, 0.24, 'triangle', 0.10, 0.22);
  }

  function playFeverFanfare() {
    playTone(523.25, 0.11, 'triangle', 0.09, 0);
    playTone(659.25, 0.11, 'triangle', 0.09, 0.07);
    playTone(783.99, 0.12, 'triangle', 0.09, 0.14);
    playTone(1046.5, 0.22, 'triangle', 0.10, 0.21);
  }

  function playHurryCue() {
    playTone(784.0, 0.09, 'triangle', 0.08, 0);
    playTone(880.0, 0.09, 'triangle', 0.08, 0.09);
    playTone(1046.5, 0.16, 'triangle', 0.09, 0.18);
  }

  function playBossIntro() {
    playTone(146.83, 0.26, 'triangle', 0.11, 0);
    playTone(220.0, 0.24, 'triangle', 0.10, 0.06);
    playTone(293.66, 0.30, 'triangle', 0.11, 0.14);
  }

  function playVoiceBlip(voiceId = 'default') {
    if (sfxMuted) return;
    const nowMs = Date.now();
    if (nowMs - lastBlipMs < 65) return;
    lastBlipMs = nowMs;
    const prof = VOICE_PROFILES[voiceId] || VOICE_PROFILES.default;
    const jitter = 0.96 + Math.random() * 0.08;
    const gainAmt = prof.type === 'square' ? 0.028 : 0.042;
    playTone(prof.freq * jitter, 0.045, prof.type, gainAmt, 0);
  }

  function haptic(kind = 'tap') {
    if (sfxMuted) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    try {
      const pattern = HAPTIC_PATTERNS[kind] || HAPTIC_PATTERNS.tap;
      navigator.vibrate(pattern);
    } catch {
      /* ignore */
    }
  }

  return {
    playBgm,
    stopBgm,
    playSfx,
    playDoorbell,
    playComboCoin,
    playStampSlam,
    playFeverFanfare,
    playHurryCue,
    playBossIntro,
    playVoiceBlip,
    haptic,
    setTempoScale,
    setShiftIntensity,
    setBgmVol,
    setSfxVol,
    toggleBgmMute,
    toggleSfxMute,
    getAnalyser: () => analyser,
    getState: () => ({
      currentTrack,
      bgmMuted,
      sfxMuted,
      bgmVol,
      sfxVol,
      baseTempoScale,
      effectiveTempo,
      currentLowpassHz,
      bgmLowpassHz: currentLowpassHz,
      bgmHarshCutDb: -9,
      intensityState: { ...intensityState },
      engine: '16bit-wav-adaptive',
    }),
    suspend,
    resume,
  };
}

export const audio = createChiptuneSynth();

if (typeof window !== 'undefined') {
  window.ALBARUSH_AUDIO = audio;
}
export default audio;
