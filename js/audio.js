'use strict';
/* ============================================================
   SEKIRO 2 — звук: синтезированные SFX и музыка (WebAudio)
   ============================================================ */
const SFX = {
  ctx: null, master: null, musicGain: null, muted: false,
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain(); this.musicGain.gain.value = 0.32;
      this.musicGain.connect(this.master);
    } catch (e) { /* без звука */ }
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  now() { return this.ctx ? this.ctx.currentTime : 0; },

  env(g, t0, a, d, peak) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d);
  },
  osc(type, f0, f1, dur, vol, dest) {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    this.env(g, t, 0.005, dur, vol);
    o.connect(g); g.connect(dest || this.master);
    o.start(t); o.stop(t + dur + 0.05);
  },
  noise(dur, vol, filterFreq, type, dest) {
    if (!this.ctx || this.muted) return;
    const t = this.now();
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = filterFreq; f.Q.value = 0.8;
    const g = this.ctx.createGain(); this.env(g, t, 0.004, dur, vol);
    src.connect(f); f.connect(g); g.connect(dest || this.master);
    src.start(t);
  },

  // --- эффекты ---
  swing()   { this.noise(0.12, 0.10, 2400, 'bandpass'); },
  hitFlesh(){ this.noise(0.10, 0.22, 700, 'lowpass'); this.osc('triangle', 160, 60, 0.10, 0.20); },
  parry()   { this.osc('square', 3200, 2400, 0.09, 0.16); this.osc('square', 4800, 3600, 0.06, 0.10); this.noise(0.06, 0.14, 5200, 'highpass'); },
  block()   { this.osc('square', 900, 500, 0.07, 0.12); this.noise(0.05, 0.08, 1800, 'bandpass'); },
  hurt()    { this.osc('sawtooth', 220, 90, 0.16, 0.20); this.noise(0.12, 0.16, 500, 'lowpass'); },
  jump()    { this.noise(0.08, 0.05, 900, 'bandpass'); },
  dodge()   { this.noise(0.14, 0.07, 1400, 'bandpass'); },
  deathblow(){ this.osc('sawtooth', 1400, 200, 0.28, 0.28); this.noise(0.25, 0.3, 3000, 'bandpass'); this.osc('sine', 90, 40, 0.4, 0.3); },
  breakPosture(){ this.osc('square', 700, 180, 0.3, 0.22); this.noise(0.2, 0.2, 1200, 'bandpass'); },
  shoot()   { this.noise(0.08, 0.20, 1600, 'lowpass'); this.osc('square', 300, 80, 0.08, 0.14); },
  shuriken(){ this.noise(0.10, 0.10, 3600, 'highpass'); },
  fire()    { this.noise(0.5, 0.16, 500, 'lowpass'); },
  cracker() { this.noise(0.15, 0.30, 2500, 'highpass'); this.osc('square', 1800, 300, 0.12, 0.2); },
  drink()   { this.osc('sine', 500, 900, 0.18, 0.12); this.noise(0.15, 0.06, 800, 'bandpass'); },
  pickup()  { this.osc('sine', 880, 1320, 0.10, 0.10); },
  chest()   { this.osc('triangle', 523, 523, 0.12, 0.14); setTimeout(() => this.osc('triangle', 784, 784, 0.18, 0.14), 90); },
  idol()    { this.osc('sine', 392, 392, 0.5, 0.14); setTimeout(() => this.osc('sine', 587, 587, 0.6, 0.12), 150); },
  roar()    { this.osc('sawtooth', 110, 55, 0.8, 0.3); this.noise(0.8, 0.2, 400, 'lowpass'); },
  uiMove()  { this.osc('sine', 660, 660, 0.04, 0.06); },
  uiOk()    { this.osc('sine', 880, 880, 0.08, 0.10); },
  uiBack()  { this.osc('sine', 440, 330, 0.08, 0.08); },
  buy()     { this.osc('sine', 1046, 1046, 0.09, 0.12); setTimeout(() => this.osc('sine', 1568, 1568, 0.14, 0.10), 70); },
  denied()  { this.osc('square', 220, 180, 0.12, 0.10); },
  die()     { this.osc('sawtooth', 300, 50, 0.9, 0.25); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.osc('triangle', f, f, 0.4, 0.14), i * 140)); },
  transform(){ this.osc('sawtooth', 60, 400, 1.2, 0.25); this.noise(1.2, 0.25, 600, 'lowpass'); },
  thunder() { this.noise(0.7, 0.3, 300, 'lowpass'); this.osc('sine', 70, 35, 0.7, 0.3); },

  // --- музыка: пентатоника, спокойная и боевая ---
  music: { mode: 'calm', timer: null, step: 0, next: 0 },
  startMusic(mode) {
    if (!this.ctx) return;
    if (this.music.mode === mode && this.music.timer) return;
    this.music.mode = mode;
    if (this.music.timer) { clearInterval(this.music.timer); this.music.timer = null; }
    const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25]; // A-пентатоника
    const bass = [110, 98, 87.31, 98];
    this.music.next = this.now() + 0.1;
    this.music.timer = setInterval(() => {
      if (!this.ctx || this.muted) return;
      const t = this.now();
      if (t < this.music.next - 0.15) return;
      const s = this.music.step++;
      const calm = this.music.mode === 'calm';
      const beat = calm ? 0.55 : 0.34;
      this.music.next = t + beat;
      // бас
      if (s % 4 === 0) this.osc('sine', bass[Math.floor(s / 4) % 4], bass[Math.floor(s / 4) % 4], beat * 3.4, 0.20, this.musicGain);
      // мелодия
      const mel = calm ? [0, -1, 2, -1, 4, -1, 3, 2, 0, -1, 1, -1, 2, -1, -1, -1]
                       : [0, 2, 1, 3, 2, 4, 3, 5, 4, 3, 2, 1, 0, 1, 2, 3];
      const n = mel[s % mel.length];
      if (n >= 0) {
        const f = scale[n % scale.length] * (n >= scale.length ? 2 : 1);
        this.osc('triangle', f, f * 0.995, beat * 1.8, calm ? 0.10 : 0.13, this.musicGain);
      }
      // барабаны в бою
      if (!calm && s % 2 === 0) this.noise(0.09, 0.10, 300, 'lowpass', this.musicGain);
      if (!calm && s % 8 === 4) this.noise(0.16, 0.14, 250, 'lowpass', this.musicGain);
    }, 90);
  },
  stopMusic() {
    if (this.music.timer) { clearInterval(this.music.timer); this.music.timer = null; }
  },
};
