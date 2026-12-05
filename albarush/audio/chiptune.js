/**
 * ALBARUSH (알바러시) — Chunk 5: Pure Web Audio API 8-bit Chiptune Synthesizer
 * Zero external audio assets. 5 distinct BGMs + 8 distinct SFX + live AnalyserNode.
 * Auto suspend/resume on document visibilitychange.
 */

const NOTE_FREQ = {
  C3: 130.81, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, G3: 196.0, Ab3: 207.65, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Ab4: 415.3, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77, C6: 1046.5,
};

const BGM_TRACKS = {
  street: {
    bpm: 88,
    leadWave: 'triangle',
    bassWave: 'triangle',
    lead: ['C5', null, 'E5', null, 'G5', null, 'E5', null, 'F5', null, 'D5', null, 'C5', null, 'G4', null],
    bass: ['C3', null, 'G3', null, 'A3', null, 'E3', null, 'F3', null, 'G3', null, 'C3', null, 'G3', null],
  },
  work: {
    bpm: 98,
    leadWave: 'triangle',
    bassWave: 'triangle',
    lead: ['E5', null, 'G5', 'A5', 'G5', null, 'E5', 'D5', 'C5', null, 'D5', 'E5', 'G5', null, 'E5', null],
    bass: ['C3', null, 'G3', null, 'A3', null, 'F3', 'G3', 'C3', null, 'G3', null, 'F3', 'G3', 'C3', null],
  },
  fever: {
    bpm: 114,
    leadWave: 'square',
    bassWave: 'triangle',
    lead: ['G5', null, 'A5', 'B5', 'C6', null, 'A5', 'G5', 'F5', null, 'G5', 'A5', 'G5', null, 'E5', null],
    bass: ['C3', 'G3', 'C3', 'G3', 'A3', 'E3', 'F3', 'G3', 'D3', 'G3', 'E3', 'A3', 'F3', 'G3', 'C3', 'G3'],
  },
  boss: {
    bpm: 112,
    leadWave: 'square',
    bassWave: 'triangle',
    lead: ['D4', null, 'Eb4', 'D4', 'C4', null, 'F4', 'G4', 'Ab4', null, 'G4', 'F4', 'Eb4', null, 'D4', null],
    bass: ['D3', null, 'Eb3', 'D3', 'C3', null, 'F3', 'G3', 'Ab3', null, 'G3', 'F3', 'Eb3', null, 'A3', null],
  },
  receipt: {
    bpm: 86,
    leadWave: 'triangle',
    bassWave: 'triangle',
    lead: ['C5', null, 'E5', 'G5', null, 'F5', 'A5', 'G5', null, 'E5', 'D5', 'C5', null, 'D5', 'C5', null],
    bass: ['C3', null, 'G3', null, 'F3', null, 'C3', null, 'A3', null, 'F3', null, 'G3', null, 'C3', null],
  },
};

export function createChiptuneSynth() {
  let ctx = null;
  let masterGain = null;
  let bgmGain = null;
  let sfxGain = null;
  let analyser = null;
  let noiseBuffer = null;

  let bgmVol = 0.20;
  let sfxVol = 0.40;
  let tempoScale = 1.0;
  let bgmMuted = false;
  let sfxMuted = false;
  let currentTrack = null;
  let stepIndex = 0;
  let timerId = null;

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
      masterGain.gain.value = 0.85;

      bgmGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);

      const bufLen = ctx.sampleRate * 0.25;
      noiseBuffer = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function playTone(freq, dur, wave, targetGain, startOffset = 0, peak = 0.25, slideTo = null) {
    const c = ensureContext();
    if (!c || !targetGain || !freq) return;
    const now = c.currentTime + startOffset;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = wave || 'square';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(targetGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function playNoise(dur, targetGain, startOffset = 0, peak = 0.16) {
    const c = ensureContext();
    if (!c || !targetGain || !noiseBuffer) return;
    const now = c.currentTime + startOffset;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const g = c.createGain();
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(g);
    g.connect(targetGain);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  function tickBgm() {
    if (!currentTrack || !BGM_TRACKS[currentTrack]) return;
    if (bgmMuted) {
      stepIndex = (stepIndex + 1) % 16;
      return;
    }
    const tr = BGM_TRACKS[currentTrack];
    const effBpm = tr.bpm * tempoScale;
    const stepDur = (60 / effBpm) / 2;
    const leadNote = tr.lead[stepIndex % tr.lead.length];
    const bassNote = tr.bass[stepIndex % tr.bass.length];
    if (leadNote && NOTE_FREQ[leadNote]) {
      playTone(NOTE_FREQ[leadNote], stepDur * 0.82, tr.leadWave, bgmGain, 0, 0.16);
    }
    if (bassNote && NOTE_FREQ[bassNote]) {
      playTone(NOTE_FREQ[bassNote], stepDur * 0.9, tr.bassWave, bgmGain, 0, 0.14);
    }
    if (currentTrack === 'fever' || currentTrack === 'boss') {
      if (stepIndex % 2 === 1) playNoise(0.04, bgmGain, 0, 0.05);
    }
    stepIndex = (stepIndex + 1) % 16;
  }

  function stopBgm() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    currentTrack = null;
  }

  function playBgm(name) {
    if (!BGM_TRACKS[name]) return;
    if (currentTrack === name && timerId !== null) return;
    stopBgm();
    currentTrack = name;
    stepIndex = 0;
    ensureContext();
    const stepMs = Math.round(((60 / (BGM_TRACKS[name].bpm * tempoScale)) / 2) * 1000);
    tickBgm();
    timerId = setInterval(tickBgm, stepMs);
  }

  function setTempoScale(scale) {
    tempoScale = Math.max(0.75, Math.min(1.3, Number(scale) || 1.0));
    if (currentTrack && timerId !== null) {
      const tr = currentTrack;
      stopBgm();
      playBgm(tr);
    }
  }

  function playSfx(name) {
    if (sfxMuted) return;
    const c = ensureContext();
    if (!c) return;
    switch (name) {
      case 'tap':
        playTone(540, 0.05, 'square', sfxGain, 0, 0.2, 680);
        break;
      case 'combo':
        playTone(523.25, 0.06, 'square', sfxGain, 0, 0.22);
        playTone(659.25, 0.06, 'square', sfxGain, 0.055, 0.22);
        playTone(783.99, 0.09, 'square', sfxGain, 0.11, 0.25);
        break;
      case 'coin':
        playTone(987.77, 0.06, 'square', sfxGain, 0, 0.24);
        playTone(1318.5, 0.14, 'square', sfxGain, 0.06, 0.24);
        break;
      case 'alert':
        playTone(880, 0.07, 'sawtooth', sfxGain, 0, 0.22);
        playTone(660, 0.09, 'sawtooth', sfxGain, 0.08, 0.22);
        break;
      case 'bossHit':
        playNoise(0.12, sfxGain, 0, 0.28);
        playTone(220, 0.16, 'sawtooth', sfxGain, 0, 0.26, 95);
        break;
      case 'penalty':
        playTone(293.66, 0.09, 'sawtooth', sfxGain, 0, 0.22, 185);
        playTone(185, 0.14, 'sawtooth', sfxGain, 0.09, 0.22, 120);
        break;
      case 'clear':
        playTone(523.25, 0.08, 'square', sfxGain, 0, 0.24);
        playTone(659.25, 0.08, 'square', sfxGain, 0.08, 0.24);
        playTone(783.99, 0.08, 'square', sfxGain, 0.16, 0.24);
        playTone(1046.5, 0.22, 'square', sfxGain, 0.24, 0.26);
        break;
      case 'easterEgg':
        playTone(587.33, 0.06, 'triangle', sfxGain, 0, 0.26);
        playTone(739.99, 0.06, 'triangle', sfxGain, 0.06, 0.26);
        playTone(880.0, 0.06, 'triangle', sfxGain, 0.12, 0.26);
        playTone(1174.66, 0.22, 'square', sfxGain, 0.18, 0.28);
        break;
      default:
        playTone(440, 0.05, 'square', sfxGain, 0, 0.16);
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

  return {
    playBgm,
    stopBgm,
    playSfx,
    setTempoScale,
    setBgmVol,
    setSfxVol,
    toggleBgmMute,
    toggleSfxMute,
    getAnalyser: () => analyser,
    getState: () => ({ currentTrack, bgmMuted, sfxMuted, bgmVol, sfxVol }),
    suspend,
    resume,
  };
}

export const audio = createChiptuneSynth();

if (typeof window !== 'undefined') {
  window.ALBARUSH_AUDIO = audio;
}
export default audio;
