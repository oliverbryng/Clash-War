// Procedural audio engine: every sound effect and music track is synthesized with WebAudio.
// No audio files, no external services.

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxVol = 0.8;
    this.musicVol = 0.55;
    this.last = new Map();
    this.voices = 0;
    this.music = null;
    this.loops = {};
  }

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createDynamicsCompressor();
    this.master.threshold.value = -14; this.master.knee.value = 10; this.master.ratio.value = 6;
    this.master.attack.value = 0.003; this.master.release.value = 0.2;
    this.master.connect(ctx.destination);
    this.sfxBus = ctx.createGain(); this.sfxBus.gain.value = this.sfxVol; this.sfxBus.connect(this.master);
    this.musicBus = ctx.createGain(); this.musicBus.gain.value = this.musicVol * 0.5; this.musicBus.connect(this.master);
    // reverb send
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this.impulse(2.2, 2.5);
    this.revGain = ctx.createGain(); this.revGain.gain.value = 0.28;
    this.reverb.connect(this.revGain); this.revGain.connect(this.master);
    // noise buffers
    this.noise = this.makeNoise(2, 'white');
    this.brown = this.makeNoise(2, 'brown');
  }

  setVolumes(sfx, music) {
    this.sfxVol = sfx; this.musicVol = music;
    if (!this.ctx) return;
    this.sfxBus.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.05);
    this.musicBus.gain.setTargetAtTime(music * 0.5, this.ctx.currentTime, 0.05);
  }

  makeNoise(sec, type) {
    const ctx = this.ctx, len = ctx.sampleRate * sec;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }

  impulse(sec, decay) {
    const ctx = this.ctx, len = ctx.sampleRate * sec;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  // --- building blocks ---
  env(gain, t, a, peak, d, sustain = 0.0001) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + d);
  }

  noiseHit(t, { dur = 0.2, vol = 0.5, type = 'bandpass', freq = 1000, q = 1, freqEnd = null, brown = false, send = 0.2, attack = 0.002, out = null }) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = brown ? this.brown : this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    this.env(g, t, attack, vol, dur);
    src.connect(f); f.connect(g);
    g.connect(out || this.sfxBus);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(this.reverb); }
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }

  tone(t, { freq = 440, freqEnd = null, dur = 0.2, vol = 0.3, type = 'sine', attack = 0.005, send = 0.1, out = null, detune = 0 }) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain();
    this.env(g, t, attack, vol, dur);
    o.connect(g); g.connect(out || this.sfxBus);
    if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(this.reverb); }
    o.start(t); o.stop(t + attack + dur + 0.05);
  }

  // --- public API ---
  play(name, { vol = 1, pitch = 1, throttle = 0.025 } = {}) {
    if (!this.ctx || this.sfxVol <= 0) return;
    const now = this.ctx.currentTime;
    const last = this.last.get(name) || 0;
    if (now - last < throttle) return;
    this.last.set(name, now);
    const fn = SOUNDS[name];
    if (fn) fn(this, now, vol, pitch);
  }

  // Continuous loops (e.g. helicopter rotors) with a target intensity.
  setLoop(name, level) {
    if (!this.ctx) return;
    let L = this.loops[name];
    if (!L && level <= 0) return;
    if (!L) {
      const ctx = this.ctx;
      const src = ctx.createBufferSource(); src.buffer = this.brown; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = name === 'rotor' ? 420 : 300;
      const am = ctx.createGain(); am.gain.value = 0.5;
      const lfo = ctx.createOscillator(); lfo.frequency.value = name === 'rotor' ? 17 : 0.2;
      const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.45;
      lfo.connect(lfoGain); lfoGain.connect(am.gain);
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f); f.connect(am); am.connect(g); g.connect(this.sfxBus);
      src.start(); lfo.start();
      L = this.loops[name] = { g, src, lfo };
    }
    L.g.gain.setTargetAtTime(level, this.ctx.currentTime, 0.3);
  }

  stopLoops() { for (const k of Object.keys(this.loops)) this.setLoop(k, 0); }

  // --- music ---
  playMusic(track) {
    if (!this.ctx) return;
    if (this.music && this.music.track === track) return;
    this.stopMusic();
    const m = (this.music = { track, step: 0, next: this.ctx.currentTime + 0.1, intensity: 0, out: this.ctx.createGain() });
    m.out.gain.value = 0.0001;
    m.out.gain.exponentialRampToValueAtTime(1, this.ctx.currentTime + 1.5);
    m.out.connect(this.musicBus);
    m.timer = setInterval(() => this.scheduleMusic(), 40);
  }

  stopMusic() {
    if (!this.music) return;
    const m = this.music;
    clearInterval(m.timer);
    try { m.out.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.3); setTimeout(() => m.out.disconnect(), 1500); } catch (e) { /* ignore */ }
    this.music = null;
  }

  setIntensity(v) { if (this.music) this.music.intensity = v; }

  scheduleMusic() {
    const m = this.music;
    if (!m) return;
    const tr = TRACKS[m.track];
    const spb = 60 / (tr.bpm + m.intensity * 12) / 4; // seconds per 16th
    while (m.next < this.ctx.currentTime + 0.15) {
      tr.step(this, m, m.next, m.step, spb);
      m.step++;
      m.next += spb;
    }
  }

  // One-shot jingles
  jingle(kind) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.05;
    const out = this.musicBus;
    const brass = (time, f, d, v = 0.12) => {
      for (const det of [-7, 0, 7]) this.tone(time, { freq: f, dur: d, vol: v, type: 'sawtooth', attack: 0.03, send: 0.35, out: this.lowpass(out, 1800), detune: det });
    };
    if (kind === 'victory') {
      const notes = [[0, 392], [0.18, 523], [0.36, 659], [0.54, 784], [0.9, 659], [1.08, 784]];
      notes.forEach(([dt, f]) => brass(t + dt, f, 0.3));
      brass(t + 1.3, 1046, 1.4, 0.14); brass(t + 1.3, 523, 1.4, 0.1); brass(t + 1.3, 659, 1.4, 0.08);
      for (let i = 0; i < 8; i++) this.noiseHit(t + i * 0.18, { dur: 0.12, vol: 0.18, freq: 2500, q: 0.8, out });
      this.noiseHit(t + 1.3, { dur: 1.5, vol: 0.2, type: 'highpass', freq: 5000, out });
    } else if (kind === 'defeat') {
      [[0, 392], [0.4, 349], [0.8, 311], [1.3, 262]].forEach(([dt, f]) => brass(t + dt, f, 0.5, 0.1));
      this.tone(t + 1.3, { freq: 65, dur: 2, vol: 0.25, type: 'sine', out });
    } else if (kind === 'draw') {
      [[0, 392], [0.3, 392], [0.6, 440]].forEach(([dt, f]) => brass(t + dt, f, 0.4, 0.1));
    }
  }

  lowpass(out, freq) {
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq; f.connect(out); return f;
  }
}

// ---------------- sound effects ----------------
const SOUNDS = {
  rifle: (a, t, v, p) => {
    a.noiseHit(t, { dur: 0.09, vol: 0.55 * v, freq: 1800 * p, q: 0.7, send: 0.15 });
    a.noiseHit(t, { dur: 0.16, vol: 0.35 * v, type: 'lowpass', freq: 700 * p, brown: true, send: 0.2 });
    a.tone(t, { freq: 160 * p, freqEnd: 60, dur: 0.06, vol: 0.25 * v, type: 'triangle', send: 0 });
  },
  smg: (a, t, v, p) => { a.noiseHit(t, { dur: 0.06, vol: 0.45 * v, freq: 2200 * p, q: 0.8, send: 0.1 }); a.tone(t, { freq: 200 * p, freqEnd: 80, dur: 0.04, vol: 0.18 * v, type: 'triangle', send: 0 }); },
  pistol: (a, t, v, p) => { a.noiseHit(t, { dur: 0.07, vol: 0.4 * v, freq: 2600 * p, q: 1, send: 0.2 }); },
  mg: (a, t, v, p) => {
    a.noiseHit(t, { dur: 0.07, vol: 0.5 * v, freq: 1300 * p, q: 0.7, send: 0.12 });
    a.tone(t, { freq: 120 * p, freqEnd: 50, dur: 0.06, vol: 0.3 * v, type: 'square', send: 0 });
  },
  sniper: (a, t, v, p) => {
    a.noiseHit(t, { dur: 0.05, vol: 0.8 * v, type: 'highpass', freq: 3000, send: 0.5 });
    a.noiseHit(t, { dur: 0.5, vol: 0.45 * v, type: 'lowpass', freq: 900 * p, freqEnd: 200, brown: true, send: 0.6 });
    a.tone(t, { freq: 220, freqEnd: 50, dur: 0.12, vol: 0.4 * v, type: 'triangle', send: 0.2 });
  },
  cannon: (a, t, v, p) => {
    a.tone(t, { freq: 120 * p, freqEnd: 35, dur: 0.35, vol: 0.7 * v, type: 'sine', send: 0.3 });
    a.noiseHit(t, { dur: 0.35, vol: 0.55 * v, type: 'lowpass', freq: 1400, freqEnd: 200, brown: true, send: 0.4 });
    a.noiseHit(t, { dur: 0.06, vol: 0.4 * v, freq: 2000, q: 0.5, send: 0.1 });
  },
  bigCannon: (a, t, v, p) => {
    a.tone(t, { freq: 90 * p, freqEnd: 25, dur: 0.6, vol: 0.9 * v, type: 'sine', send: 0.4 });
    a.noiseHit(t, { dur: 0.6, vol: 0.7 * v, type: 'lowpass', freq: 1100, freqEnd: 120, brown: true, send: 0.5 });
    a.noiseHit(t, { dur: 0.08, vol: 0.5 * v, freq: 1500, q: 0.5, send: 0.1 });
  },
  towerCannon: (a, t, v, p) => { SOUNDS.cannon(a, t, v * 0.9, p * 0.9); },
  kingGun: (a, t, v, p) => { SOUNDS.cannon(a, t, v, p * 1.15); SOUNDS.mg(a, t + 0.05, v * 0.6, p); },
  artillery: (a, t, v, p) => { SOUNDS.bigCannon(a, t, v * 1.1, p * 0.8); a.noiseHit(t + 0.1, { dur: 0.8, vol: 0.2 * v, type: 'bandpass', freq: 600, freqEnd: 2400, q: 2, send: 0.4 }); },
  rocketLaunch: (a, t, v, p) => {
    a.noiseHit(t, { dur: 0.45, vol: 0.5 * v, type: 'bandpass', freq: 500 * p, freqEnd: 2600, q: 1.2, send: 0.3 });
    a.tone(t, { freq: 90, freqEnd: 40, dur: 0.15, vol: 0.4 * v, type: 'sine', send: 0.1 });
  },
  missileLaunch: (a, t, v, p) => {
    a.noiseHit(t, { dur: 1.1, vol: 0.55 * v, type: 'bandpass', freq: 300 * p, freqEnd: 3000, q: 1.5, send: 0.5, attack: 0.05 });
    a.tone(t, { freq: 70, freqEnd: 30, dur: 0.4, vol: 0.5 * v, type: 'sine' });
  },
  flame: (a, t, v, p) => { a.noiseHit(t, { dur: 0.35, vol: 0.35 * v, type: 'lowpass', freq: 800 * p, brown: true, send: 0.1, attack: 0.03 }); a.noiseHit(t, { dur: 0.3, vol: 0.12 * v, type: 'highpass', freq: 3000, send: 0 }); },
  impact: (a, t, v, p) => { a.noiseHit(t, { dur: 0.25, vol: 0.5 * v, type: 'lowpass', freq: 1200 * p, freqEnd: 150, brown: true, send: 0.3 }); a.tone(t, { freq: 100 * p, freqEnd: 40, dur: 0.2, vol: 0.4 * v }); },
  explosionSmall: (a, t, v, p) => {
    a.noiseHit(t, { dur: 0.45, vol: 0.7 * v, type: 'lowpass', freq: 1800 * p, freqEnd: 120, brown: true, send: 0.4 });
    a.tone(t, { freq: 110 * p, freqEnd: 30, dur: 0.3, vol: 0.5 * v });
  },
  explosion: (a, t, v, p) => {
    a.noiseHit(t, { dur: 0.9, vol: 0.9 * v, type: 'lowpass', freq: 2000 * p, freqEnd: 90, brown: true, send: 0.5 });
    a.noiseHit(t, { dur: 0.15, vol: 0.5 * v, freq: 2500, q: 0.4, send: 0.2 });
    a.tone(t, { freq: 80 * p, freqEnd: 22, dur: 0.7, vol: 0.8 * v });
  },
  bigExplosion: (a, t, v, p) => {
    a.noiseHit(t, { dur: 1.8, vol: 1.0 * v, type: 'lowpass', freq: 1600 * p, freqEnd: 60, brown: true, send: 0.7 });
    a.noiseHit(t, { dur: 0.25, vol: 0.6 * v, freq: 2000, q: 0.3, send: 0.3 });
    a.tone(t, { freq: 65 * p, freqEnd: 18, dur: 1.2, vol: 1.0 * v });
    a.noiseHit(t + 0.15, { dur: 1.2, vol: 0.25 * v, type: 'highpass', freq: 3000, send: 0.4, attack: 0.1 }); // debris rain
  },
  towerCollapse: (a, t, v) => {
    SOUNDS.bigExplosion(a, t, v, 0.8);
    for (let i = 0; i < 6; i++) a.noiseHit(t + 0.3 + i * 0.12, { dur: 0.3, vol: 0.35 * v, type: 'lowpass', freq: 500 + Math.random() * 400, brown: true, send: 0.5 });
  },
  death: (a, t, v, p) => { a.tone(t, { freq: 300 * p, freqEnd: 160, dur: 0.25, vol: 0.12 * v, type: 'sawtooth', send: 0.2 }); a.noiseHit(t + 0.1, { dur: 0.15, vol: 0.25 * v, type: 'lowpass', freq: 400, brown: true, send: 0.1 }); },
  deploy: (a, t, v) => {
    a.noiseHit(t, { dur: 0.25, vol: 0.4 * v, type: 'lowpass', freq: 600, brown: true, send: 0.2 });
    a.tone(t, { freq: 220, freqEnd: 110, dur: 0.12, vol: 0.3 * v, type: 'triangle' });
    a.tone(t + 0.05, { freq: 660, dur: 0.08, vol: 0.12 * v, type: 'square', send: 0.2 });
  },
  radio: (a, t, v) => {
    a.noiseHit(t, { dur: 0.12, vol: 0.3 * v, freq: 2500, q: 3, send: 0 });
    for (let i = 0; i < 5; i++) a.tone(t + 0.12 + i * 0.07, { freq: 700 + Math.random() * 500, dur: 0.05, vol: 0.06 * v, type: 'square', send: 0 });
    a.noiseHit(t + 0.5, { dur: 0.08, vol: 0.25 * v, freq: 2500, q: 3, send: 0 });
    a.tone(t + 0.58, { freq: 1400, dur: 0.06, vol: 0.08 * v, type: 'sine', send: 0 });
  },
  heal: (a, t, v) => { a.tone(t, { freq: 660, freqEnd: 990, dur: 0.25, vol: 0.12 * v, type: 'sine', send: 0.5 }); },
  door: (a, t, v) => { a.noiseHit(t, { dur: 0.2, vol: 0.4 * v, freq: 400, q: 2, send: 0.2 }); a.tone(t + 0.1, { freq: 90, dur: 0.15, vol: 0.4 * v, type: 'square' }); },
  alarm: (a, t, v) => { for (let i = 0; i < 4; i++) a.tone(t + i * 0.28, { freq: 880, freqEnd: 620, dur: 0.24, vol: 0.14 * v, type: 'square', send: 0.3 }); },
  empCharge: (a, t, v) => { a.tone(t, { freq: 200, freqEnd: 2400, dur: 0.18, vol: 0.2 * v, type: 'sawtooth', send: 0.3 }); },
  emp: (a, t, v) => {
    a.tone(t, { freq: 1800, freqEnd: 60, dur: 0.5, vol: 0.4 * v, type: 'sawtooth', send: 0.5 });
    a.noiseHit(t, { dur: 0.5, vol: 0.4 * v, type: 'highpass', freq: 2000, send: 0.5 });
  },
  jetFlyby: (a, t, v) => {
    a.noiseHit(t, { dur: 2.2, vol: 0.55 * v, type: 'bandpass', freq: 3000, freqEnd: 400, q: 0.8, send: 0.5, attack: 0.6 });
    a.noiseHit(t, { dur: 2.2, vol: 0.4 * v, type: 'lowpass', freq: 600, freqEnd: 150, brown: true, send: 0.3, attack: 0.5 });
  },
  click: (a, t, v) => { a.tone(t, { freq: 1200, freqEnd: 800, dur: 0.05, vol: 0.18 * v, type: 'square', send: 0.05 }); a.noiseHit(t, { dur: 0.04, vol: 0.15 * v, freq: 3000, send: 0 }); },
  cardSelect: (a, t, v) => { a.noiseHit(t, { dur: 0.08, vol: 0.25 * v, freq: 4000, q: 1, send: 0.05 }); a.tone(t, { freq: 520, freqEnd: 780, dur: 0.07, vol: 0.12 * v, type: 'triangle' }); },
  error: (a, t, v) => { a.tone(t, { freq: 180, dur: 0.12, vol: 0.2 * v, type: 'square' }); a.tone(t + 0.13, { freq: 140, dur: 0.16, vol: 0.2 * v, type: 'square' }); },
  beep: (a, t, v) => { a.tone(t, { freq: 880, dur: 0.15, vol: 0.2 * v, type: 'square', send: 0.2 }); },
  horn: (a, t, v) => {
    for (const f of [220, 277, 330]) a.tone(t, { freq: f, dur: 0.9, vol: 0.1 * v, type: 'sawtooth', attack: 0.04, send: 0.4, out: a.lowpass(a.sfxBus, 1500) });
    a.tone(t, { freq: 55, dur: 1, vol: 0.4 * v, type: 'sine' });
  },
  coin: (a, t, v) => { a.tone(t, { freq: 1320, dur: 0.08, vol: 0.12 * v, type: 'square', send: 0.2 }); a.tone(t + 0.08, { freq: 1760, dur: 0.18, vol: 0.12 * v, type: 'square', send: 0.3 }); },
  whoosh: (a, t, v) => { a.noiseHit(t, { dur: 0.3, vol: 0.25 * v, type: 'bandpass', freq: 600, freqEnd: 2500, q: 1, send: 0.2, attack: 0.08 }); },
  star: (a, t, v, p) => { a.tone(t, { freq: 784 * p, dur: 0.3, vol: 0.15 * v, type: 'triangle', send: 0.5 }); a.tone(t + 0.06, { freq: 1175 * p, dur: 0.4, vol: 0.12 * v, type: 'triangle', send: 0.5 }); },
};

// ---------------- music tracks ----------------
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const TRACKS = {
  menu: {
    bpm: 92,
    step(a, m, t, s, spb) {
      const out = m.out;
      const bar = Math.floor(s / 16) % 8, i = s % 16;
      const prog = [45, 41, 43, 40, 45, 41, 38, 40]; // A minor heroic progression roots
      const root = prog[bar];
      if (i === 0) {
        for (const iv of [0, 7, 12, 15]) a.tone(t, { freq: midi(root + iv + (iv === 15 && bar % 2 ? -1 : 0)), dur: spb * 15, vol: 0.035, type: 'sawtooth', attack: 0.4, send: 0.6, out: a.lowpass(out, 900) });
        a.tone(t, { freq: midi(root - 12), dur: spb * 14, vol: 0.12, type: 'triangle', attack: 0.05, send: 0.2, out });
      }
      // snare march
      if (i === 4 || i === 12) a.noiseHit(t, { dur: 0.12, vol: 0.12, freq: 2200, q: 0.7, send: 0.3, out });
      if (i === 14 || i === 15) a.noiseHit(t, { dur: 0.05, vol: 0.05, freq: 2600, q: 0.7, send: 0.2, out });
      if (i === 0 || i === 8) a.tone(t, { freq: 60, freqEnd: 40, dur: 0.25, vol: 0.25, out });
      // melody (horn)
      const mel = [[0, 12], [6, 15], [8, 19], [12, 17]];
      for (const [st, iv] of mel) if (i === st && bar % 2 === 0) a.tone(t, { freq: midi(root + iv + 12), dur: spb * 5, vol: 0.05, type: 'sawtooth', attack: 0.06, send: 0.6, out: a.lowpass(out, 1600) });
    },
  },
  battle: {
    bpm: 128,
    step(a, m, t, s, spb) {
      const out = m.out;
      const bar = Math.floor(s / 16) % 4, i = s % 16;
      const roots = [38, 38, 41, 36];
      const root = roots[bar];
      // driving bass ostinato
      if (i % 2 === 0) a.tone(t, { freq: midi(root - 12 + (i % 8 === 6 ? 7 : 0)), dur: spb * 1.6, vol: 0.13, type: 'sawtooth', attack: 0.005, send: 0.05, out: a.lowpass(out, 380 + m.intensity * 300) });
      // kick + snare
      if (i % 4 === 0) a.tone(t, { freq: 75, freqEnd: 38, dur: 0.18, vol: 0.32, out });
      if (i === 4 || i === 12) a.noiseHit(t, { dur: 0.14, vol: 0.14, freq: 2000, q: 0.6, send: 0.25, out });
      if (m.intensity > 0 && i % 2 === 1) a.noiseHit(t, { dur: 0.03, vol: 0.05, type: 'highpass', freq: 7000, send: 0, out });
      if (i === 15 || (i === 14 && bar === 3)) a.noiseHit(t, { dur: 0.06, vol: 0.08, freq: 2400, q: 0.7, send: 0.2, out });
      // pads
      if (i === 0) for (const iv of [0, 3, 7]) a.tone(t, { freq: midi(root + iv), dur: spb * 15, vol: 0.025 + m.intensity * 0.01, type: 'sawtooth', attack: 0.2, send: 0.5, out: a.lowpass(out, 1100) });
      // brass stabs
      if ((i === 0 || i === 3 || i === 6) && bar === 3) for (const iv of [12, 15, 19]) a.tone(t, { freq: midi(root + iv), dur: spb * 1.5, vol: 0.035, type: 'sawtooth', attack: 0.01, send: 0.4, out: a.lowpass(out, 2000) });
    },
  },
};

export const audio = new AudioEngine();
