// Every sound is synthesised here, so the game ships no audio files.
const Sound = {
  ctx: null, out: null, muted: false, plucks: {}, fizz: null,

  // Must be called from a tap or key press, or browsers keep audio locked.
  unlock() {
    try {
      if (!this.ctx) {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.out = this.ctx.createGain();
        const comp = this.ctx.createDynamicsCompressor();
        this.out.connect(comp).connect(this.ctx.destination);
        this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
        const d = this.noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      this.ctx.resume();
      this.setMuted(this.muted);
    } catch { this.ctx = null; }
  },
  setMuted(m) { this.muted = m; if (this.out) this.out.gain.value = m ? 0 : 0.8; },

  env(vol, at, len, attack = 0.003) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    g.connect(this.out);
    return g;
  },
  tone(f0, f1, vol, at, len, type = 'sine') {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + len * 0.6);
    o.connect(this.env(vol, at, len));
    o.start(at); o.stop(at + len);
  },
  hiss(freq, q, vol, at, len, attack) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noise; s.loop = true;
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    s.connect(f).connect(this.env(vol, at, len, attack));
    s.start(at, Math.random() * 0.5); s.stop(at + len);
  },

  // Karplus-Strong string: a burst of noise in a short averaging loop.
  pluck(freq, vol, at) {
    let b = this.plucks[freq];
    if (!b) {
      const sr = this.ctx.sampleRate, n = Math.round(sr / freq), len = Math.floor(sr * 1.3);
      b = this.plucks[freq] = this.ctx.createBuffer(1, len, sr);
      const d = b.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = i < n ? Math.random() * 2 - 1 : 0.4985 * (d[i - n] + d[i - n + 1 < i ? i - n + 1 : i - 1]);
      for (let i = 0; i < len; i++) d[i] *= 1 - i / len;
    }
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b; g.gain.value = vol;
    s.connect(g).connect(this.out); s.start(at);
  },

  // Keherwa: an eight-stroke tabla cycle, one stroke per half beat.
  tabla(step, at, busy) {
    const s = step % 8;
    if (s === 0 || s === 1 || s === 6) this.tone(s ? 105 : 130, 62, s ? 0.4 : 0.65, at, 0.34);
    if (s % 2 === 0) { this.tone(392, 380, 0.3, at, 0.16, 'triangle'); this.hiss(2600, 1, 0.16, at, 0.04); }
    else if (busy || s === 3) this.hiss(1700, 2, 0.13, at, 0.05);
  },
  // An original tune in the five notes of raga Bhupali (Sa Re Ga Pa Dha).
  tune: [0, , 2, , 4, , 2, 1, 0, , 1, 2, 1, , , , 2, , 4, , 5, , 4, 2, 1, 2, 1, 0, 0, , , ,
    5, , 5, 4, 7, , 5, , 4, 5, 4, 2, 4, , , , 2, 4, 5, 4, 2, , 1, , 0, 1, 2, 1, 0, , , ,],
  freq(i) { return 293.66 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5)); },

  step(n, delay, busy) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const at = this.ctx.currentTime + Math.max(0, delay);
    this.tabla(n, at, busy);
    const note = this.tune[n % 64];
    if (note !== undefined) this.pluck(this.freq(note), 0.3, at);
    if (n % 8 === 0) this.pluck(73.42 * (n % 16 ? 1.5 : 2), 0.2, at);
  },
  play(name) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime;
    if (name === 'thud') { this.tone(210, 90, 0.7, t, 0.14, 'triangle'); this.hiss(900, 1, 0.3, t, 0.06); }
    if (name === 'jar') { this.tone(820, 1250, 0.2, t, 0.1); this.hiss(4200, 1, 0.2, t, 0.12); }
    if (name === 'perfect') { this.tone(1175, 1180, 0.16, t, 0.3); this.tone(1760, 1765, 0.1, t + 0.05, 0.3); }
    if (name === 'miss') this.tone(170, 110, 0.35, t, 0.22, 'sawtooth');
    if (name === 'pour') this.hiss(1500, 2, 0.5, t, 0.35, 0.05);
    if (name === 'spill') this.hiss(2800, 0.6, 0.7, t, 0.9, 0.02);
    if (name === 'done') [0, 2, 4, 5].forEach((n, i) => this.pluck(this.freq(n + 5), 0.3, t + i * 0.09));
  },
  // The boil rumble runs for as long as the player holds.
  simmer(on) {
    if (this.fizz) { const f = this.fizz; f.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05); f.s.stop(this.ctx.currentTime + 0.3); this.fizz = null; }
    if (!on || !this.ctx || this.ctx.state !== 'running') return;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 500;
    f.frequency.linearRampToValueAtTime(2400, this.ctx.currentTime + 2);
    g.gain.value = 0.25; s.connect(f).connect(g).connect(this.out); s.start();
    this.fizz = { s, g };
  },
};
