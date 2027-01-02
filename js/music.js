// The band. Every sound is synthesised, so it works offline and weighs nothing.
//
// The unit of time is one bar = one rep. The app asks the session what the next bar is,
// and the band plays it. While you rest, the music goes muffled, like standing in the
// corridor outside a club. When you start again, the door opens.
import { rng } from './plan.js';
import { BAND } from './session.js';

const PROGRESSIONS = [[0, 7, 9, 5], [9, 5, 0, 7], [0, 5, 9, 7], [0, 9, 5, 7], [9, 7, 5, 7]]; // semitones above the key
const MINOR = new Set([9, 2, 4]);
const hz = (n) => 440 * 2 ** ((n - 69) / 12);

/** The same seed always writes the same song. */
export function compose(seed) {
  const r = rng(seed * 7919 + 13);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const motif = () => Array.from({ length: 4 }, () => Math.floor(r() * 5));
  return {
    key: 45 + Math.floor(r() * 7),
    chords: pick(PROGRESSIONS),
    kick: pick([[0, 6, 8], [0, 8, 10], [0, 4, 8, 12], [0, 3, 8, 11]]),
    bass: pick([[0, 3, 6, 10], [0, 6, 8, 14], [0, 2, 6, 8, 12], [0, 4, 7, 10, 14]]),
    keys: pick([[4, 12], [2, 6, 10, 14], [0, 6, 12]]),
    riff: pick([[0, 2, 1, 2], [0, 1, 2, 3], [2, 1, 0, 1]]),
    horns: pick([[0, 3], [6, 8], [0, 10, 12], [12, 14]]),
    lead: [motif(), motif()],
    swing: pick([0, 0, 0.12]),
  };
}

export class Band {
  constructor(ctx, out = ctx.destination) {
    this.ctx = ctx;
    const c = ctx.createDynamicsCompressor();
    Object.entries({ threshold: -16, ratio: 5, attack: 0.004, release: 0.18 }).forEach(([k, v]) => { c[k].value = v; });
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    this.door = ctx.createBiquadFilter(); // closed at rest, wide open when you work
    this.door.type = 'lowpass';
    this.door.frequency.value = 18000;
    this.music = ctx.createGain();
    this.fx = ctx.createGain();
    this.music.connect(this.door).connect(c);
    this.fx.connect(c);
    this.voice = ctx.createGain();
    this.voice.gain.value = 1.4;
    this.voice.connect(c); // keep the coach clear even when the music is muffled
    const soft = ctx.createWaveShaper(); // rounds off peaks, so loud never means crackly
    soft.curve = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 2) * 0.93);
    c.connect(this.master).connect(soft).connect(out);
    const room = ctx.createConvolver();
    room.buffer = this.noise(1.3, (k) => (1 - k) ** 3);
    this.send = ctx.createGain();
    this.send.gain.value = 0.22;
    this.send.connect(room).connect(this.music);
    this.hiss = this.noise(1);
    this.level = 1;
  }

  noise(sec, shape = () => 1) {
    const n = Math.floor(sec * this.ctx.sampleRate);
    const b = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * shape(i / n);
    return b;
  }

  // -- voices ------------------------------------------------------------------
  env(t, d, vol, { attack = 0.005, to = this.music, wet = 0 } = {}) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.02, d));
    g.connect(to);
    if (wet) { const w = this.ctx.createGain(); w.gain.value = wet; g.connect(w).connect(this.send); }
    return g;
  }

  osc(type, f, t, d, g, detune = 0) {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = detune;
    o.connect(g);
    o.start(t);
    o.stop(t + d + 0.03);
    return o;
  }

  filter(type, f, q, g) {
    const x = this.ctx.createBiquadFilter();
    x.type = type;
    x.frequency.value = f;
    x.Q.value = q;
    x.connect(g);
    return x;
  }

  puff(t, d, vol, type, f, q = 0.8, opt) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.hiss;
    s.connect(this.filter(type, f, q, this.env(t, d, vol, { attack: 0.002, ...opt })));
    s.start(t, Math.random() * 0.4, d + 0.05);
  }

  kick(t, v = 1) {
    const o = this.osc('sine', 130, t, 0.28, this.env(t, 0.28, 0.95 * v));
    o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
  }
  snare(t, v = 1) {
    this.puff(t, 0.17, 0.5 * v, 'highpass', 1500, 0.7, { wet: 0.3 });
    this.osc('triangle', 190, t, 0.1, this.env(t, 0.1, 0.32 * v));
  }
  hat(t, v = 1, d = 0.045) { this.puff(t, d, 0.16 * v, 'highpass', 8000); }
  clap(t, v = 1) { [0, 0.012, 0.026].forEach((x) => this.puff(t + x, 0.12, 0.3 * v, 'bandpass', 1700, 1.4, { wet: 0.4 })); }
  crash(t) { this.puff(t, 1.6, 0.32, 'highpass', 4500, 0.5, { wet: 0.5 }); }
  bass(n, t, d, v = 1) {
    const f = this.filter('lowpass', 700, 3, this.env(t, d, 0.42 * v));
    f.frequency.setValueAtTime(900, t);
    f.frequency.exponentialRampToValueAtTime(220, t + d);
    this.osc('sawtooth', hz(n), t, d, f);
    this.osc('sine', hz(n), t, d, f);
  }
  keys(n, t, d, v = 1) {
    const g = this.env(t, d, 0.13 * v, { wet: 0.5 });
    this.osc('triangle', hz(n), t, d, g);
    this.osc('sine', hz(n) * 2, t, d * 0.6, g, 4);
  }
  guitar(n, t, d, v = 1) {
    const f = this.filter('lowpass', 3200, 5, this.env(t, d, 0.13 * v, { wet: 0.35 }));
    f.frequency.setValueAtTime(3600, t);
    f.frequency.exponentialRampToValueAtTime(500, t + d);
    this.osc('sawtooth', hz(n), t, d, f, -5);
    this.osc('square', hz(n), t, d, f, 5);
  }
  horns(n, t, d, v = 1) {
    const f = this.filter('lowpass', 900, 1, this.env(t, d, 0.1 * v, { attack: 0.03, wet: 0.4 }));
    f.frequency.setValueAtTime(600, t);
    f.frequency.linearRampToValueAtTime(2600, t + 0.08);
    [-9, 0, 9].forEach((x) => this.osc('sawtooth', hz(n), t, d, f, x));
  }
  choir(n, t, d, v = 1) {
    const f = this.filter('bandpass', 900, 1.1, this.env(t, d, 0.17 * v, { attack: Math.min(0.3, d / 3), wet: 0.8 }));
    [-12, 0, 11].forEach((x) => this.osc('sawtooth', hz(n), t, d, f, x));
  }
  lead(n, t, d, v = 1) {
    const g = this.env(t, d, 0.085 * v, { attack: 0.012, wet: 0.6 });
    const o = this.osc('square', hz(n), t, d, g);
    const lfo = this.ctx.createOscillator();
    const depth = this.ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.value = 7;
    lfo.connect(depth).connect(o.detune);
    lfo.start(t);
    lfo.stop(t + d);
  }

  // -- parts ---------------------------------------------------------------------
  chord(song, bar) {
    const deg = song.chords[((bar % 4) + 4) % 4];
    const root = song.key + deg;
    return [root, root + (MINOR.has(deg) ? 3 : 4), root + 7, root + 12, root + (MINOR.has(deg) ? 15 : 16)];
  }

  part(who, song, bar, t, step, v = 1) {
    const ch = this.chord(song, bar);
    const at = (i) => t + (i + (i % 2 ? song.swing * 2 : 0)) * step;
    if (who === 'drums') {
      song.kick.forEach((i) => this.kick(at(i), v));
      this.snare(at(4), v); this.snare(at(12), v);
      for (let i = 0; i < 16; i += 2) this.hat(at(i), v * (i % 4 ? 1 : 0.6));
      if (bar % 4 === 3) [13, 14, 15].forEach((i) => this.snare(at(i), v * 0.45));
    } else if (who === 'bass') {
      song.bass.forEach((i, k) => this.bass(ch[0] - 12 + (k === song.bass.length - 1 ? 7 : 0), at(i), step * 2.2, v));
    } else if (who === 'keys') {
      song.keys.forEach((i) => ch.slice(0, 3).forEach((n) => this.keys(n + 12, at(i), step * 3.5, v)));
    } else if (who === 'guitar') {
      for (let i = 0; i < 16; i += 2) this.guitar(ch[song.riff[(i / 2) % 4]] + 12, at(i), step * 2.4, v * (i % 4 ? 0.7 : 1));
    } else if (who === 'horns') {
      if (bar % 2) song.horns.forEach((i) => ch.slice(1, 4).forEach((n) => this.horns(n + 12, at(i), step * 2, v)));
    } else if (who === 'choir') {
      ch.slice(0, 3).forEach((n) => this.choir(n + 12, t, step * 15.5, v));
      this.clap(at(4), v * 0.7); this.clap(at(12), v * 0.7);
    } else if (who === 'lead') {
      const scale = [0, 2, 4, 7, 9];
      song.lead[bar % 2].forEach((d, i) => this.lead(song.key + 24 + scale[d], at(i * 4 + (i % 2 ? 2 : 0)), step * 3, v));
    }
  }

  /** You, playing one rep: rise for two beats, hit the top, come back down. */
  rep(who, song, bar, t, step) {
    const ch = this.chord(song, bar);
    const beat = step * 4;
    const v = 1.25;
    if (who === 'drums') {
      this.kick(t, v); this.kick(t + beat * 2, v); this.clap(t + beat, 0.8); this.clap(t + beat * 3, 0.8);
      return;
    }
    const inst = { bass: -12, keys: 12, guitar: 12, horns: 12, choir: 12, lead: 24 }[who];
    [0, 1, 2].forEach((i) => this[who](ch[i] + inst, t + beat * (i * 0.66), beat * 0.6, v * (0.7 + i * 0.1)));
    const top = who === 'bass' ? [3] : [1, 2, 3];
    top.forEach((i) => this[who](ch[i] + inst, t + beat * 2, beat * 1.6, v));
    this.kick(t + beat * 2, 0.9);
  }

  /** Play whatever this bar of the workout is. */
  bar(info, song, n, t, bpm) {
    const step = 60 / bpm / 4;
    const len = step * 16;
    this.door.frequency.cancelScheduledValues(t);
    if (info.type === 'count') { // the door swings open over the count-in
      this.door.frequency.setValueAtTime(Math.max(300, this.door.frequency.value), t);
      this.door.frequency.exponentialRampToValueAtTime(9000, t + len);
      for (let i = 0; i < 4; i++) this.tick(t + i * step * 4, i === 3);
    } else this.door.frequency.setTargetAtTime(info.muffled ? 1000 : 18000, t, info.muffled ? 0.25 : 0.02);

    if (info.type === 'done') return;
    if (info.type === 'ready' && !info.layers.length) this.chord(song, n).slice(0, 3).forEach((x, i) => this.keys(x + 12, t + i * step * 2, step * 10, 1.2)); // tuning up, so you know the sound is on
    if (info.type === 'cool') {
      const left = 1 - info.bar / info.step.bars;
      const ch = this.chord(song, n);
      ch.slice(0, 4).forEach((x, i) => this.keys(x + 12, t + i * step * 2, step * 8, 0.9 * left + 0.2));
      this.choir(ch[0], t, len, 0.6 * left + 0.1);
      return;
    }
    const soft = info.solo ? 0.8 : 1;
    info.layers.forEach((who) => this.part(who, song, n, t, step, soft));
    if (info.type === 'warm') this.part('drums', song, n, t, step, 0.55 + 0.45 * (info.bar / info.step.bars));
    else if (info.solo) this.rep(info.solo, song, n, t, step);
    if (info.joined) this.join(t);
    if (info.type === 'set' && info.bar === 0) this.crash(t);
  }

  tick(t, high) { this.osc('sine', high ? 1760 : 1175, t, 0.09, this.env(t, 0.09, 0.3, { to: this.fx })); }
  join(t) { // a new band member walks on
    this.crash(t);
    [0, 4, 7, 12].forEach((n, i) => this.osc('triangle', hz(81 + n), t + i * 0.07, 0.3, this.env(t + i * 0.07, 0.3, 0.16, { to: this.fx })));
  }
  cheer(t, d = 3.5) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.hiss;
    s.loop = true;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.3, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.connect(this.fx);
    s.connect(this.filter('bandpass', 1100, 0.6, g));
    s.start(t);
    s.stop(t + d);
    for (let i = 0; i < 6; i++) {
      const at = t + 0.2 + Math.random() * d * 0.5;
      const f = 700 + Math.random() * 900;
      this.osc('sine', f, at, 0.35, this.env(at, 0.35, 0.05, { attack: 0.08, to: this.fx })).frequency.linearRampToValueAtTime(f * 1.5, at + 0.3);
    }
  }
  /** Make room for the voice: a gentle dip, and a slow way back. */
  duck(on) { this.music.gain.setTargetAtTime(on ? 0.28 : 1, this.ctx.currentTime, on ? 0.045 : 0.28); }
}

/** The finished single: the band walks on one by one, then everybody goes for it. */
export function arrangement(layers) {
  const bars = [];
  layers.forEach((_, i) => { for (let b = 0; b < 2; b++) bars.push(layers.slice(0, i + 1)); });
  for (let b = 0; b < 8; b++) bars.push(layers);
  return bars.map((l, i) => ({ type: 'play', layers: l, solo: null, joined: i && i % 2 === 0 && l.length > bars[i - 1].length ? l.at(-1) : null, bar: i, step: {} }));
}

export async function renderWav(record) {
  const song = compose(record.seed);
  const bars = arrangement(record.layers);
  const len = 240 / record.bpm;
  const rate = 44100;
  const ctx = new OfflineAudioContext(1, Math.ceil((bars.length * len + 3) * rate), rate);
  const band = new Band(ctx);
  const write = (i) => band.bar(bars[i], song, i, 0.05 + i * len, record.bpm);
  let handed = [];
  if (ctx.suspend) { // hand it one bar at a time: much quicker than queuing thousands of notes up front
    write(0);
    handed = bars.slice(1).map((_, i) => ctx.suspend((i + 1) * len - 0.1).then(() => { write(i + 1); return ctx.resume(); }));
  } else bars.forEach((_, i) => write(i));
  band.crash(0.05 + bars.length * len);
  band.chord(song, 0).forEach((n) => band.keys(n + 12, 0.05 + bars.length * len, 2.5));
  const [sound] = await Promise.all([ctx.startRendering(), ...handed]); // a bar that fails is an error, not a gap in the song
  const data = sound.getChannelData(0);
  const out = new DataView(new ArrayBuffer(44 + data.length * 2));
  const str = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.codePointAt(0)));
  str(0, 'RIFF'); out.setUint32(4, 36 + data.length * 2, true); str(8, 'WAVEfmt ');
  out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
  str(36, 'data'); out.setUint32(40, data.length * 2, true);
  data.forEach((x, i) => out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([out], { type: 'audio/wav' });
}

export { BAND };
