/* Procedural audio: WebAudio synth music + SFX, speechSynthesis voice lines. */
const SCALE = [0, 1, 4, 5, 7, 8, 10]; // freygish (Ahava Rabbah) — classic klezmer mode
const ROOT = 62; // D4
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
const deg = (d) => { const o = Math.floor(d / 7); const i = ((d % 7) + 7) % 7; return ROOT + SCALE[i] + o * 12; };

// melody phrases: scale degrees per 8th note, null = rest, '-' = hold
const RUN_PHRASES = [
  [0, 1, 2, 3, 4, '-', 3, 2, 1, 2, 3, 2, 1, '-', 0, null],
  [4, 5, 6, 7, 6, 5, 4, '-', 5, 4, 3, 2, 3, '-', null, 2],
  [7, '-', 6, 5, 6, '-', 5, 4, 3, 4, 5, 4, 2, 1, 0, null],
  [0, 0, 2, 2, 4, 4, 5, 4, 3, 2, 1, 2, 0, '-', '-', null],
  [4, 7, 6, 7, 4, 7, 6, 7, 5, 4, 3, 2, 1, '-', 0, null],
];
const MENU_PHRASES = [
  [0, '-', 2, '-', 4, '-', 3, 2, 1, '-', 2, '-', 0, '-', '-', null],
  [4, '-', 5, 4, 3, '-', 2, '-', 1, 2, 3, 2, 1, '-', null, null],
];
const HEB = /[\u0590-\u05FF]/;

export class AudioSys {
  constructor(settings) {
    this.s = settings; this.ctx = null; this.musicOn = false; this.mode = null;
    this.voices = [];
    if ('speechSynthesis' in window) {
      const load = () => { this.voices = speechSynthesis.getVoices(); };
      load(); speechSynthesis.onvoiceschanged = load;
    }
  }
  unlock() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* unsupported */ }
    if (!this.silentEl) {
      // iOS mutes WebAudio under the ringer switch unless an <audio> element is playing
      const sr = 8000, n = sr / 2, buf = new ArrayBuffer(44 + n), dv = new DataView(buf);
      const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
      w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
      dv.setUint32(24, sr, true); dv.setUint32(28, sr, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); w(36, 'data'); dv.setUint32(40, n, true);
      new Uint8Array(buf, 44).fill(128);
      const el = document.createElement('audio'); el.src = URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
      el.loop = true; el.setAttribute('playsinline', ''); el.preload = 'auto'; this.silentEl = el;
    }
    if (this.silentEl.paused) this.silentEl.play().catch(() => {});
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC();
      const c = this.ctx;
      this.master = c.createGain(); this.master.gain.value = 1.0;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
      this.master.connect(comp); comp.connect(c.destination);
      this.musicBus = c.createGain(); this.musicBus.gain.value = this.s.music ? 0.32 : 0; this.musicBus.connect(this.master);
      this.sfxBus = c.createGain(); this.sfxBus.gain.value = this.s.sfx ? 0.8 : 0; this.sfxBus.connect(this.master);
      // echo send (street echo for protest chants, jail clang)
      this.echoIn = c.createGain(); const dl = c.createDelay(1); dl.delayTime.value = 0.27;
      const fb = c.createGain(); fb.gain.value = 0.42; const wet = c.createGain(); wet.gain.value = 0.6;
      const elp = c.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 2600;
      this.echoIn.connect(dl); dl.connect(elp); elp.connect(fb); fb.connect(dl); elp.connect(wet); wet.connect(this.sfxBus);
      // shared noise buffer
      const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate);
      const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      // simple reverb for music
      this.verb = c.createConvolver(); const ir = c.createBuffer(2, c.sampleRate * 1.4, c.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const b = ir.getChannelData(ch); for (let i = 0; i < b.length; i++) b[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / b.length, 3); }
      this.verb.buffer = ir; const vg = c.createGain(); vg.gain.value = 0.22; this.verb.connect(vg); vg.connect(this.musicBus);
      this.startAmbience();
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    this.onEnter();
  }
  apply() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.s.music ? 0.32 : 0, t, 0.1);
    this.sfxBus.gain.setTargetAtTime(this.s.sfx ? 0.8 : 0, t, 0.1);
    if (!this.s.voice && 'speechSynthesis' in window) speechSynthesis.cancel();
  }

  /* ---------- music ---------- */
  startMenuMusic() { this.startMusic('menu'); }
  startRunMusic() { this.startMusic('run'); }
  startMusic(mode) {
    if (!this.ctx) { this.pendingMode = mode; return; }
    if (this.mode === mode && this.musicOn) return;
    this.mode = mode; this.musicOn = true;
    this.bpm = mode === 'run' ? 148 : 100;
    this.step16 = 0; this.nextT = this.ctx.currentTime + 0.1; this.phraseIdx = 0;
    if (!this.timer) this.timer = setInterval(() => this.schedule(), 40);
  }
  stopMusic() { this.musicOn = false; }
  schedule() {
    if (!this.ctx || !this.musicOn) return;
    const c = this.ctx, spb = 60 / this.bpm / 2; // 8th note
    while (this.nextT < c.currentTime + 0.15) {
      const i = this.step16 % 16, bar = Math.floor(this.step16 / 16);
      const run = this.mode === 'run';
      const phrases = run ? RUN_PHRASES : MENU_PHRASES;
      if (i === 0) this.phraseIdx = (bar % 4 === 3) ? 3 % phrases.length : Math.floor(Math.random() * phrases.length);
      const ph = phrases[this.phraseIdx];
      const note = ph[i];
      const chordRoot = [0, 0, 3, 0, 4, 3, 0, 0][(bar * 2 + (i >= 8 ? 1 : 0)) % 8];
      const t = this.nextT;
      // bass oom-pah
      if (i % 4 === 0) this.bass(mtof(deg(chordRoot) - 24), t, spb * 1.6);
      if (i % 4 === 2) this.chord([deg(chordRoot), deg(chordRoot + 2), deg(chordRoot + 4)].map((m) => mtof(m - 12)), t, spb * 0.9);
      // melody
      if (typeof note === 'number') {
        let len = 1; while (ph[i + len] === '-') len++;
        this.lead(mtof(deg(note) + (run ? 0 : -12) + 12), t, spb * len * 0.95);
      }
      // drums
      if (run) {
        if (i % 4 === 0) this.kick(t);
        if (i % 4 === 2) this.snare(t, 0.5);
        this.hat(t, i % 2 ? 0.12 : 0.22);
        if (i === 14 && bar % 2 === 1) this.snare(t + spb / 2, 0.35);
      } else if (i % 8 === 0) this.kick(t, 0.5);
      this.nextT += spb; this.step16++;
    }
  }
  env(g, t, a, peak, dur, rel = 0.08) {
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel);
  }
  lead(f, t, dur) {
    const c = this.ctx; const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = 'square'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.004;
    const vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5.5; vg.gain.value = f * 0.012; vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency);
    // klezmer "krekhts" bend into the note
    o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
    lp.type = 'lowpass'; lp.frequency.value = 2400; lp.Q.value = 2;
    o.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.musicBus); g.connect(this.verb);
    this.env(g, t, 0.02, 0.16, dur);
    for (const x of [o, o2, vib]) { x.start(t); x.stop(t + dur + 0.2); }
  }
  bass(f, t, dur) {
    const c = this.ctx; const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f;
    o.connect(g); g.connect(this.musicBus); this.env(g, t, 0.01, 0.5, dur * 0.6, 0.05); o.start(t); o.stop(t + dur);
  }
  chord(fs, t, dur) {
    const c = this.ctx; const g = c.createGain(); const lp = c.createBiquadFilter(); lp.frequency.value = 1800; lp.connect(g); g.connect(this.musicBus);
    for (const f of fs) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(lp); o.start(t); o.stop(t + dur + 0.1); }
    this.env(g, t, 0.005, 0.07, dur * 0.5, 0.05);
  }
  noiseHit(bus, t, { dur = 0.1, type = 'highpass', freq = 6000, q = 1, peak = 0.2, rate = 1 } = {}) {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = rate;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); s.connect(f); f.connect(g); g.connect(bus);
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, Math.random()); s.stop(t + dur + 0.05);
    return { f, g };
  }
  kick(t, v = 1) {
    const c = this.ctx; const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    o.connect(g); g.connect(this.musicBus); g.gain.setValueAtTime(0.9 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22); o.start(t); o.stop(t + 0.25);
  }
  snare(t, v = 0.5) { this.noiseHit(this.musicBus, t, { dur: 0.14, type: 'bandpass', freq: 2200, q: 0.8, peak: 0.5 * v }); }
  hat(t, v) { this.noiseHit(this.musicBus, t, { dur: 0.04, freq: 8000, peak: v * 0.5 }); }

  /* ---------- ambience ---------- */
  startAmbience() {
    const c = this.ctx; const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420;
    const g = c.createGain(); g.gain.value = 0.05;
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 0.025; lfo.connect(lg); lg.connect(g.gain);
    s.connect(f); f.connect(g); g.connect(this.sfxBus); s.start(); lfo.start();
    this.ambG = g;
  }

  /* ---------- sfx ---------- */
  ok() { return this.ctx && this.s.sfx; }
  click() { if (!this.ok()) return; const c = this.ctx, t = c.currentTime; const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(500, t + 0.06); o.connect(g); g.connect(this.sfxBus); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08); o.start(t); o.stop(t + 0.1); }
  step() { if (!this.ok()) return; this.noiseHit(this.sfxBus, this.ctx.currentTime, { dur: 0.05, type: 'lowpass', freq: 700 + Math.random() * 300, peak: 0.25 }); }
  whoosh(v = 1) {
    if (!this.ok()) return; const t = this.ctx.currentTime;
    const { f } = this.noiseHit(this.sfxBus, t, { dur: 0.18, type: 'bandpass', freq: 800, q: 1.5, peak: 0.28 * v });
    f.frequency.exponentialRampToValueAtTime(2600, t + 0.16);
  }
  jump() {
    if (!this.ok()) return; this.whoosh(1);
    const c = this.ctx, t = c.currentTime; const o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(260, t); o.frequency.exponentialRampToValueAtTime(620, t + 0.15); o.connect(g); g.connect(this.sfxBus);
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.start(t); o.stop(t + 0.2);
  }
  slide() { if (!this.ok()) return; const t = this.ctx.currentTime; const { f } = this.noiseHit(this.sfxBus, t, { dur: 0.45, type: 'bandpass', freq: 1800, q: 0.7, peak: 0.25 }); f.frequency.exponentialRampToValueAtTime(500, t + 0.4); }
  land() { if (!this.ok()) return; this.noiseHit(this.sfxBus, this.ctx.currentTime, { dur: 0.09, type: 'lowpass', freq: 400, peak: 0.5 }); }
  collect(tier = 1) {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime;
    const base = [0, 660, 740, 880, 990, 1175, 1320][Math.min(tier, 6)] || 660;
    const notes = tier >= 5 ? [1, 1.25, 1.5, 2] : [1, 1.5];
    notes.forEach((m, i) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = base * m;
      o.connect(g); g.connect(this.sfxBus); const tt = t + i * 0.055;
      g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.2, tt + 0.01); g.gain.exponentialRampToValueAtTime(0.001, tt + 0.25);
      o.start(tt); o.stop(tt + 0.3);
    });
  }
  thud(v = 1) { if (!this.ok()) return; const t = this.ctx.currentTime; this.kickSfx(t, 90, v); this.noiseHit(this.sfxBus, t, { dur: 0.2, type: 'lowpass', freq: 1400, peak: 0.4 * v }); }
  kickSfx(t, f0, v) { const c = this.ctx; const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.2); o.connect(g); g.connect(this.sfxBus); g.gain.setValueAtTime(0.8 * v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.start(t); o.stop(t + 0.32); }
  stumble() { if (!this.ok()) return; const c = this.ctx, t = c.currentTime; const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(400, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.3); const lp = c.createBiquadFilter(); lp.frequency.value = 1200; o.connect(lp); lp.connect(g); g.connect(this.sfxBus); g.gain.setValueAtTime(0.15, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); o.start(t); o.stop(t + 0.35); }
  crash() { if (!this.ok()) return; const t = this.ctx.currentTime; this.kickSfx(t, 120, 1.2); this.noiseHit(this.sfxBus, t, { dur: 0.6, type: 'lowpass', freq: 2500, peak: 0.6 }); this.noiseHit(this.sfxBus, t + 0.05, { dur: 0.4, type: 'highpass', freq: 4000, peak: 0.25 }); }
  caught() {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime + 0.2;
    [deg(4), deg(3), deg(1), deg(0) - 12].forEach((m, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'square'; o.frequency.value = mtof(m); const lp = c.createBiquadFilter(); lp.frequency.value = 1500; o.connect(lp); lp.connect(g); g.connect(this.sfxBus); const tt = t + i * 0.22; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.12, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.001, tt + (i === 3 ? 0.9 : 0.24)); o.start(tt); o.stop(tt + 1); });
  }
  objective() { this.collect(5); }
  /** Crowd chant "נ-מות ו-לא נת-גיי-יס" synthesized with formants, sent through the echo. */
  chant() {
    if (!this.ok()) return;
    const c = this.ctx, t0 = c.currentTime + 0.05;
    const V = { a: [750, 1200], u: [350, 800], e: [500, 1750], o: [480, 880], i: [300, 2200] };
    const syl = [['a', 0, 0.22], ['u', 0.26, 0.34], ['e', 0.7, 0.18], ['o', 0.9, 0.34], ['i', 1.34, 0.2], ['a', 1.56, 0.22], ['e', 1.8, 0.5]];
    const out = c.createGain(); out.gain.value = 0.5; out.connect(this.sfxBus); out.connect(this.echoIn);
    for (let rep = 0; rep < 2; rep++) {
      const tr = t0 + rep * 2.6;
      for (const [v, at, dur] of syl) {
        const t = tr + at;
        this.noiseHit(out, t, { dur: 0.06, type: 'bandpass', freq: 2500, q: 1, peak: 0.12 });
        for (let k = 0; k < 7; k++) {
          const o = c.createOscillator(); o.type = 'sawtooth';
          const f = 118 * (0.85 + Math.random() * 0.5) * (v === 'e' && at > 1.7 ? 0.9 : 1);
          o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * 0.94, t + dur);
          o.detune.value = (Math.random() - 0.5) * 40;
          const g = c.createGain();
          const st = t + Math.random() * 0.05;
          g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.05, st + 0.04); g.gain.setValueAtTime(0.05, st + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, st + dur + 0.06);
          for (const [fi, fq] of [[V[v][0], 6], [V[v][1], 8]]) { const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = fi; bp.Q.value = fq; o.connect(bp); bp.connect(g); }
          g.connect(out); o.start(st); o.stop(st + dur + 0.1);
        }
      }
    }
  }
  cuffs() {
    if (!this.ok()) return;
    const c = this.ctx, t0 = c.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = t0 + i * 0.2;
      this.noiseHit(this.sfxBus, t, { dur: 0.035, type: 'highpass', freq: 5000, peak: 0.45 });
      for (const f of [2900, 4300]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; o.connect(g); g.connect(this.sfxBus); g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.start(t); o.stop(t + 0.14); }
    }
  }
  gate() {
    if (!this.ok()) return;
    const c = this.ctx, t = c.currentTime;
    const out = c.createGain(); out.gain.value = 1; out.connect(this.sfxBus); out.connect(this.echoIn);
    this.noiseHit(out, t, { dur: 0.25, type: 'lowpass', freq: 1800, peak: 0.5 });
    for (const [f, a] of [[180, 0.16], [427, 0.12], [693, 0.09], [1130, 0.06], [1720, 0.04]]) {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); g.connect(out);
      g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4); o.start(t); o.stop(t + 1.5);
    }
  }
  fanfare() {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime + 0.1;
    [0, 2, 4, 7, 4, 7].forEach((d, i) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(deg(d) + 12); const lp = c.createBiquadFilter(); lp.frequency.value = 2600; o.connect(lp); lp.connect(g); g.connect(this.sfxBus); const tt = t + i * 0.13; const dur = i === 5 ? 0.8 : 0.14; g.gain.setValueAtTime(0.0001, tt); g.gain.exponentialRampToValueAtTime(0.14, tt + 0.02); g.gain.exponentialRampToValueAtTime(0.001, tt + dur); o.start(tt); o.stop(tt + dur + 0.05); });
  }
  horn() {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime; const g = c.createGain(); const lp = c.createBiquadFilter(); lp.frequency.value = 1400; lp.connect(g); g.connect(this.sfxBus);
    const pan = c.createStereoPanner ? c.createStereoPanner() : null; if (pan) { pan.pan.value = Math.random() * 2 - 1; g.disconnect(); g.connect(pan); pan.connect(this.sfxBus); }
    for (const f of [392, 494]) { const o = c.createOscillator(); o.type = 'square'; o.frequency.value = f * (0.9 + Math.random() * 0.2); o.connect(lp); o.start(t); o.stop(t + 0.5); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.02); g.gain.setValueAtTime(0.05, t + (Math.random() < 0.5 ? 0.15 : 0.4)); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.48);
  }
  radioBeep() {
    if (!this.ok()) return; const c = this.ctx, t = c.currentTime;
    this.noiseHit(this.sfxBus, t, { dur: 0.25, type: 'bandpass', freq: 2000, q: 3, peak: 0.18 });
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = 1400; o.connect(g); g.connect(this.sfxBus);
    g.gain.setValueAtTime(0.0001, t + 0.22); g.gain.exponentialRampToValueAtTime(0.08, t + 0.23); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.33); o.start(t + 0.2); o.stop(t + 0.35);
  }
  voice(who, text, radio) {
    if (!text || !this.s.voice || !('speechSynthesis' in window)) return;
    const he = HEB.test(text);
    const lang = he ? 'he' : 'en';
    const v = this.voices.find((x) => x.lang && x.lang.toLowerCase().startsWith(lang === 'he' ? 'he' : 'en-us')) || this.voices.find((x) => x.lang && x.lang.toLowerCase().startsWith(lang));
    if (!v) return;
    if (who === 'soldier') speechSynthesis.cancel(); else if (speechSynthesis.speaking) return;
    const u = new SpeechSynthesisUtterance(text.replace(/[!?.]/g, (m) => m));
    u.voice = v; u.lang = v.lang;
    u.pitch = who === 'soldier' ? 0.7 : who === 'player' ? 1.35 : 0.95; u.rate = who === 'soldier' ? 1.15 : who === 'crowd' ? 1.0 : 1.2; u.volume = this.s.sfx ? 0.9 : 0.6;
    speechSynthesis.speak(u);
  }
  onEnter() { if (this.pendingMode) { const m = this.pendingMode; this.pendingMode = null; this.startMusic(m); } }
}
