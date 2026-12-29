// All sound is synthesised here: no audio files needed.
const OPEN = [40, 45, 50, 55, 59, 64]; // E A D G B E
const CHORDS = {
  G: [3, 2, 0, 0, 0, 3], D: [2, 0, 0, 2, 3, 2], Em: [0, 2, 2, 0, 0, 0], C: [3, 3, 2, 0, 1, 0],
  Am: [0, 0, 2, 2, 1, 0], F: [1, 3, 3, 2, 1, 1], A: [0, 0, 2, 2, 2, 0], E: [0, 2, 2, 1, 0, 0], "F#m": [2, 4, 4, 2, 2, 2]
};
const ROOTS = { G: 31, D: 38, Em: 28, C: 36, Am: 33, F: 29, A: 33, E: 28, "F#m": 30 };
const hz = m => 440 * Math.pow(2, (m - 69) / 12);

const Sound = {
  ctx: null, muted: false, cache: {},
  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    c.resume();
    this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : .8;
    const comp = c.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(c.destination);

    const len = c.sampleRate * 1.8 | 0, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    }
    const verb = c.createConvolver(); verb.buffer = ir;
    const wet = c.createGain(); wet.gain.value = .22;
    verb.connect(wet); wet.connect(this.master);

    this.clean = c.createGain(); this.clean.gain.value = .85;
    this.clean.connect(this.master); this.clean.connect(verb);

    // overdrive, used when he hits the redline
    const shaper = c.createWaveShaper(), curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) curve[i] = Math.tanh((i / 512 - 1) * 9);
    shaper.curve = curve; shaper.oversample = "2x";
    this.drive = c.createGain(); this.drive.gain.value = .8;
    const cab = c.createBiquadFilter(); cab.type = "lowpass"; cab.frequency.value = 3200;
    const out = c.createGain(); out.gain.value = .3;
    this.drive.connect(shaper); shaper.connect(cab); cab.connect(out);
    out.connect(this.master); out.connect(verb);

    const nb = this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  },
  setMuted(m) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : .8, this.ctx.currentTime, .03);
  },
  // Karplus-Strong plucked string
  string(midi) {
    if (this.cache[midi]) return this.cache[midi];
    const sr = this.ctx.sampleRate, f = hz(midi), N = Math.floor(sr / f), len = sr * 2.4 | 0;
    const buf = this.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < N; i++) { prev = prev * .45 + (Math.random() * 2 - 1) * .55; d[i] = prev; }
    const damp = midi < 50 ? .9965 : .9975;
    for (let i = N; i < len; i++) d[i] = damp * .5 * (d[i - N] + (i - N - 1 >= 0 ? d[i - N - 1] : 0));
    let mean = 0, peak = 0;
    for (let i = 0; i < len; i++) mean += d[i];
    mean /= len;
    for (let i = 0; i < len; i++) { d[i] -= mean; peak = Math.max(peak, Math.abs(d[i])); }
    const fade = sr * .3 | 0;
    for (let i = 0; i < len; i++) d[i] = d[i] / peak * Math.min(1, (len - i) / fade);
    return this.cache[midi] = { buf, rate: f / (sr / (N + .5)) };
  },
  pluck(chord, s, opts = {}) {
    if (!this.ctx) return;
    const c = this.ctx, st = this.string(OPEN[s] + CHORDS[chord][s]);
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = st.buf; src.playbackRate.value = st.rate;
    g.gain.value = opts.vol || .55;
    src.connect(g); g.connect(opts.drive ? this.drive : this.clean);
    src.start(opts.when || c.currentTime);
  },
  strum(chord, up, drive) {
    for (let i = 0; i < 6; i++) this.pluck(chord, up ? 5 - i : i, { when: this.ctx.currentTime + i * .022, vol: .38, drive });
  },
  tone(type, f0, f1, when, dur, vol) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, when);
    o.frequency.exponentialRampToValueAtTime(f1, when + dur);
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(.001, when + dur);
    o.connect(g); g.connect(this.master); o.start(when); o.stop(when + dur);
  },
  hiss(when, dur, vol, freq, type = "highpass") {
    const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, when); g.gain.exponentialRampToValueAtTime(.001, when + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(when, Math.random() * .5, dur);
  },
  // one eighth note of backing band
  band(e, chord, when) {
    const b = e % 8;
    if (b === 0 || b === 4 || b === 5) this.tone("sine", 130, 42, when, .2, .55);
    if (b === 2 || b === 6) { this.hiss(when, .15, .2, 1500); this.tone("triangle", 210, 120, when, .1, .18); }
    this.hiss(when, .04, b % 2 ? .035 : .06, 7000);
    if (b !== 3 && b !== 6) { const f = hz(ROOTS[chord] + (b === 7 ? 12 : 0)); this.tone("triangle", f, f * .995, when, .3, .3); }
    const arp = hz(OPEN[2 + b % 4] + CHORDS[chord][2 + b % 4] + 12); // 16-bit sparkle on top
    this.tone("square", arp, arp, when, .1, .022);
  },
  pad(chord, when, dur, vol) {
    const c = this.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; f.frequency.value = 900;
    g.gain.setValueAtTime(.0001, when); g.gain.linearRampToValueAtTime(vol, when + dur * .35); g.gain.linearRampToValueAtTime(.0001, when + dur);
    f.connect(g); g.connect(this.clean);
    for (const s of [1, 2, 3, 4]) { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = hz(OPEN[s] + CHORDS[chord][s]) * (s % 2 ? 1.003 : .997); o.connect(f); o.start(when); o.stop(when + dur); }
  },
  bell(m, when, vol) { for (const k of [1, 1.504]) this.tone("square", hz(m) * k, hz(m) * k * .997, when, .16, vol); },
  // level 1: heavy drift beat with a cowbell hook
  drift(e, chord, when) {
    const b = e % 8, bar = e >> 3, r = ROOTS[chord];
    if (b === 0 || b === 3 || b === 6) { this.tone("sine", 150, 40, when, .24, .6); const f = hz(r < 33 ? r + 12 : r); this.tone("sawtooth", f, f * .97, when, .34, .13); this.tone("sine", f / 2 * 2, f * .98, when, .4, .3); }
    if (b === 2 || b === 6) { this.hiss(when, .16, .24, 1400); this.hiss(when + .012, .1, .12, 2600); }
    this.hiss(when, .03, b % 2 ? .05 : .03, 8000); if (b === 7) this.hiss(when + .12, .03, .04, 8000);
    const hook = [[12, , 12, 19, , 14, 12, ], [12, , 19, , 14, , 12, 7]][bar % 2][b];
    if (hook !== undefined) this.bell(r % 12 + 48 + hook, when, .035);
  },
  // level 2: warm, slow build
  soft(e, chord, when) {
    const b = e % 8, bar = e >> 3;
    if (b === 0) this.pad(chord, when, 2.6, bar < 8 ? .04 : .06);
    if (b === 0 || b === 5) this.tone("sine", 110, 45, when, .22, bar < 4 ? .22 : .4);
    if (bar > 3 && b === 4) this.hiss(when, .14, .12, 1800);
    if (bar > 7) this.hiss(when, .04, b % 2 ? .02 : .035, 7000);
    if (b === 0 || b === 4) { const f = hz(ROOTS[chord] + 12); this.tone("triangle", f, f * .998, when, .8, .22); }
    if (b % 2) this.pluck(chord, [3, 4, 5, 4][b >> 1], { when, vol: .12 });
  },
  rev() {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = "sawtooth"; f.type = "lowpass"; f.frequency.value = 1500;
    [[0, 90], [.25, 330], [.45, 160], [.95, 620], [1.7, 180]].forEach(([d, v], i) => i ? o.frequency.linearRampToValueAtTime(v, t + d) : o.frequency.setValueAtTime(v, t));
    g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.16, t + .1);
    g.gain.setValueAtTime(.16, t + .95); g.gain.linearRampToValueAtTime(.001, t + 1.8);
    o.connect(f); f.connect(g); g.connect(this.master); o.start(t); o.stop(t + 1.85);
  },
  beep(go) { const t = this.ctx.currentTime, f = go ? 880 : 440; this.tone("square", f, f, t, go ? .5 : .18, .1); },
  zap(chord, s) { const t = this.ctx.currentTime, f = hz(OPEN[s] + CHORDS[chord][s] + 12); this.tone("sawtooth", f * 1.5, f, t, .09, .035); },
  thud() { const t = this.ctx.currentTime; this.tone("triangle", 160, 60, t, .09, .16); this.hiss(t, .04, .06, 1800); },
  root: 0, // pitch class of the current song
  chug(s, when) { // tight palm-muted guitar hit on the song's root note
    const c = this.ctx, t = c.currentTime, m = this.root + (s < 3 ? 36 : 48), g = c.createGain(), f = c.createBiquadFilter();
    f.type = "lowpass"; f.frequency.setValueAtTime(1900, t); f.frequency.exponentialRampToValueAtTime(300, t + .16);
    g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .2);
    for (const n of [m, m + 12]) { const st = this.string(n), o = c.createBufferSource(); o.buffer = st.buf; o.playbackRate.value = st.rate; o.connect(f); o.start(t); o.stop(t + .22); }
    f.connect(g); g.connect(this.master);
  },
  pew() { const t = this.ctx.currentTime; this.hiss(t, .05, .05, 3500); },
  smash() { const t = this.ctx.currentTime; this.hiss(t, .18, .2, 2200); [60, 67, 72].map(m => m + this.root).forEach((m, i) => this.tone("triangle", hz(m), hz(m), t + i * .05, .22, .12)); },
  siren(up) { const t = this.ctx.currentTime, f = hz(this.root + (up ? 67 : 60)); this.tone("square", f, f * .985, t, .6, .07); this.tone("triangle", f / 2, f / 2, t, .6, .16); },
  blip() { const t = this.ctx.currentTime; this.tone("square", 620 + Math.random() * 120, 600, t, .045, .025); },
  horn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.tone("square", 392, 390, t, .35, .09); this.tone("square", 494, 492, t, .35, .09);
  },
  crash() { const t = this.ctx.currentTime; this.hiss(t, .2, .35, 700, "lowpass"); this.tone("square", 110, 50, t, .18, .16); },
  sparkle() { const t = this.ctx.currentTime; [60, 67, 72, 79].map(m => m + this.root).forEach((m, i) => this.tone("sine", hz(m), hz(m), t + i * .07, .4, .16)); }
};
