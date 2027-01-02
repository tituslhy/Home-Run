// The pack starts with one line of JSON. Offsets are relative to the first MP3.
// decodeAudioData takes ownership of its input, so give it only a copy of that clip.
export function readPack(data) {
  const bytes = new Uint8Array(data), start = bytes.indexOf(10) + 1;
  const index = JSON.parse(new TextDecoder().decode(bytes.subarray(0, start - 1)));
  const keys = Object.keys(index);
  for (const key of keys) {
    const [a, b] = index[key];
    if (!/^[\w.]+$/.test(key) || !(a >= 0 && a < b && start + b <= bytes.length)) throw new Error('Invalid coach clip');
  }
  return { keys, clip(key) {
    const [a, b] = index[key];
    return data.slice(start + a, start + b);
  } };
}

let pack;
export function loadVoice() {
  pack ??= fetch(new URL('../voice/coach.bin', import.meta.url))
    .then((r) => { if (!r.ok) throw new Error('Coach unavailable'); return r.arrayBuffer(); })
    .then(readPack)
    .catch(() => { pack = null; return null; });
  return pack;
}

function number(n) {
  if (n >= 100) return [...number(Math.floor(n / 100)), 'hundred', ...(n % 100 ? number(n % 100) : [])];
  if (n > 20 && n % 10) return ['n' + (n - n % 10), 'n' + (n % 10)];
  return ['n' + n];
}

export const moveName = (m, kids) => (kids && m.kids ? 'kids.' : 'name.') + m.id;

// Whole phrases for common loads. Assemble other weights locally, including
// corrections and fractional increments, without sending workout data anywhere.
const weights = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12.5, 13, 14, 15, 17.5, 20, 22.5, 25, 27.5, 30, 32.5, 35, 37.5, 40, 45, 50]);
export function instruction(m, kids, item) {
  const clips = [moveName(m, kids)];
  if (item && !m.hold) {
    const { reps } = item;
    if (m.sides) clips.push('side' + reps);
    else if (reps >= 4) clips.push('reps' + reps);
    else clips.push(...number(reps), 'reps');
  }
  // Progression can add a step to a user-entered decimal (e.g. 8.11 + 1).
  const kg = Math.round((item?.kg ?? 0) * 100) / 100;
  if (m.pair && Number.isInteger(kg) && kg >= 3 && kg <= 12) clips.push('pair' + kg);
  else if (kg > 0 && kg < 1000) {
    if (weights.has(kg)) clips.push('kg' + kg);
    else {
      const [whole, fraction] = String(kg).split('.');
      clips.push(...number(Number(whole)));
      if (fraction) clips.push('point', ...Array.from(fraction, (d) => 'n' + d));
      clips.push('kilos');
    }
    if (m.pair) clips.push('hand');
  }
  clips.push((kids && m.kidsCue ? 'fun.' : 'cue.') + m.id);
  return clips;
}

// Speech and music share a single clock and output. Suspending the context pauses
// both in place, even halfway through a word. Never restart a line on resume.
export class Coach {
  constructor(band, load = loadVoice) {
    this.band = band;
    this.load = load;
    this.on = true;
    this.show = () => {};
  }

  async say(clips, { urgent = false, wait = false, text = '' } = {}) {
    if (!this.on) return;
    if (urgent) this.hush();
    if (this.now) {
      if (wait) this.next = { clips, text }; // only the newest instruction matters
      return;
    }
    const sources = this.now = [];
    const { ctx, voice } = this.band;
    const requested = ctx.currentTime;
    const done = () => {
      if (this.now !== sources) return;
      const next = this.next;
      this.now = this.next = null;
      if (next) return this.say(next.clips, { text: next.text, wait: true });
      this.quiet(false);
    };
    try {
      const audio = await this.load();
      if (this.now !== sources) return;
      if (!audio) throw new Error('No recording');
      const buffers = await Promise.all(clips.map((key) => ctx.decodeAudioData(audio.clip(key))));
      if (this.now !== sources) return;
      // Give the first download time on a slow connection, but never call
      // a stale count or start an instruction for a move already skipped.
      const elapsed = ctx.currentTime - requested;
      if (elapsed > (wait && !this.next ? 5 : 1)) return done();
      this.quiet(true);
      let at = ctx.currentTime + 0.05;
      for (const buffer of buffers) {
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(voice);
        source.start(at);
        sources.push(source);
        at += buffer.duration;
      }
      sources.at(-1).onended = done;
    } catch {
      if (this.now !== sources) return;
      for (const source of sources) source.stop();
      if (text) this.show(text);
      done();
    }
  }

  quiet(on) {
    if (this.low !== on) { this.low = on; this.band.duck(on); }
  }

  hush() {
    const sources = this.now;
    this.now = this.next = null;
    for (const source of sources ?? []) source.stop();
    this.quiet(false);
  }
}
