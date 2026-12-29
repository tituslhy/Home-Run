// A workout as a list of steps, advanced one bar of music at a time.
// Everything starts on a barline, which is why your reps always land on the beat.
import { byId } from './moves.js';
import { barSeconds, COOL_BARS, LOOSEN_BARS, READY_BARS, REST, setBars, swapFor, SWITCH_BARS } from './plan.js';

export const BAND = ['drums', 'bass', 'keys', 'guitar', 'horns', 'choir', 'lead'];

/** Which rep a bar of a set is: { side, rep, turning }. Reps are per side. */
export function repAt(step, bar) {
  if (!byId[step.id].sides) return { side: 0, rep: bar + 1, turning: false };
  const second = bar - step.reps - SWITCH_BARS;
  return bar < step.reps ? { side: 0, rep: bar + 1, turning: false } : { side: 1, rep: Math.max(0, second + 1), turning: second < 0 };
}

export class Session {
  constructor(plan) {
    this.plan = { ...plan, items: plan.items.map((i) => ({ ...i })) };
    const bar = barSeconds(plan.bpm);
    this.restBars = Math.max(4, Math.round(REST / bar));
    this.steps = [
      { type: 'ready', id: plan.warm.id, item: -1 },
      { type: 'warm', id: plan.warm.id, item: -1, bars: Math.round(plan.warm.seconds / bar) - LOOSEN_BARS },
      { type: 'warm', id: 'rolls', item: -1, bars: LOOSEN_BARS },
    ];
    this.plan.items.forEach((it, i) => this.steps.push(...this.stepsFor(it, i, it.sets)));
    this.steps.push({ type: 'cool', id: 'breathe', item: -1, bars: plan.coolBars ?? COOL_BARS }, { type: 'done', bars: Infinity });
    this.at = 0;
    this.bar = -1; // bar within the current step
    this.layers = [];
    this.reps = 0;
    this.done = {}; // id -> reps completed
    this.best = {}; // id -> the best single set
    this.go = false;
    this.cut = false;
  }

  stepsFor(it, i, sets) {
    const out = [{ type: 'ready', id: it.id, item: i }];
    for (let s = 1; s <= sets; s++) {
      if (s > 1) out.push({ type: 'rest', id: it.id, item: i, bars: this.restBars, next: s });
      out.push({ type: 'set', id: it.id, item: i, bars: setBars(byId[it.id], it.reps), set: s, sets, reps: it.reps, kg: it.kg, last: s === sets });
    }
    return out;
  }

  get step() { return this.steps[this.at]; }
  get instrument() { return BAND[Math.min(BAND.length - 1, this.step.item + 1)]; }

  ready() { if (this.step.type === 'ready') this.go = true; }
  /** Finish this step at the next barline. Reps already done still count.
   *  Pass the step on screen, so a late tap can't skip the one after it. */
  skip(seen = this.step) { if (seen !== this.step) return; this.step.type === 'ready' ? this.ready() : (this.cut = true); }

  /** Knee says no: finish the exercise with something that leaves the legs alone. */
  spare(progress) {
    const i = this.step.item;
    if (i < 0) return null;
    const swap = swapFor(this.plan, i, { progress, gentle: true });
    if (!swap) return null;
    let end = this.at;
    let left = 0;
    while (this.steps[end]?.item === i) { left += this.steps[end].type === 'set'; end++; }
    this.plan.items[i] = { ...swap, sets: Math.max(1, left) };
    this.steps.splice(this.at + 1, end - this.at - 1, ...this.stepsFor(swap, i, Math.max(1, left)));
    this.cut = true;
    this.plan.knee = 2; // and stay gentle for the rest of the gig
    for (let j = i + 1; j < this.plan.items.length; j++) {
      if (byId[this.plan.items[j].id].knee >= 2) continue;
      const other = swapFor(this.plan, j, { progress, gentle: true });
      if (!other) continue;
      const from = this.steps.findIndex((s) => s.item === j);
      const count = this.steps.filter((s) => s.item === j).length;
      this.plan.items[j] = other;
      this.steps.splice(from, count, ...this.stepsFor(other, j, other.sets));
    }
    return swap;
  }

  /** Called once per bar. Returns what this bar is, for the music and the screen. */
  tick() {
    const before = this.step;
    this.bar++;
    if (before.type === 'set' && this.bar > 0) { // the bar that just ended was a rep
      const { rep, turning } = repAt(before, this.bar - 1);
      if (!turning) {
        this.reps++;
        this.done[before.id] = (this.done[before.id] || 0) + 1;
        if (rep > (this.best[before.id]?.reps || 0)) this.best[before.id] = { reps: rep, kg: before.kg || 0 };
      }
    }
    let joined = null;
    const auto = !byId[before.id]?.kit && before.item >= 0 && this.bar >= READY_BARS; // floor moves start themselves
    const over = this.cut || (before.type === 'ready' ? (this.go || auto) : this.bar >= before.bars);
    if (over && before.type !== 'done') {
      if (before.type === 'ready' && !before.counted && !this.cut) { // one bar of count-in, then go
        before.counted = true;
        this.go = true;
        this.bar = 0;
        return this.info('count');
      }
      if ((before.type === 'set' && before.set === 1) || before.type === 'warm') {
        const who = this.instrument;
        if (!this.layers.includes(who)) { this.layers.push(who); joined = who; }
      }
      do this.at++; while (this.cut && before.type === 'warm' && this.step.type === 'warm'); // skipping the warm-up skips all of it
      this.bar = 0;
      this.go = this.cut = false;
    }
    const s = this.step;
    const counting = s.type === 'rest' && this.bar === s.bars - 1;
    return { ...this.info(counting ? 'count' : s.type), joined };
  }

  info(type) {
    const s = this.step;
    return {
      type, step: s, bar: this.bar, ...(type === 'set' ? repAt(s, this.bar) : {}), layers: [...this.layers],
      solo: type === 'set' || type === 'warm' ? this.instrument : null,
      muffled: type === 'rest' || type === 'ready',
      progress: (this.at + Math.min(1, (this.bar + 1) / (s.bars || 9))) / this.steps.length,
    };
  }
}

/** How long you have been playing. Pauses don't count, and pausing or resuming twice is harmless. */
export class Clock {
  constructor(now = Date.now()) { this.began = now; this.paused = 0; }
  pause(now = Date.now()) { this.paused ||= now; }
  resume(now = Date.now()) {
    if (!this.paused) return false;
    this.began += now - this.paused;
    this.paused = 0;
    return true;
  }
  seconds(now = Date.now()) { return ((this.paused || now) - this.began) / 1000; }
}

/**
 * Listens for the sound dying. iPhones can cut it without a word, and everything on stage follows the sound,
 * so the show would freeze. Says when to restart it, and when to stop trying.
 */
export class Roadie {
  constructor() { this.heard = -1; this.since = 0; this.tries = 0; }
  check(time, now = Date.now(), talking = false) {
    if (time !== this.heard) { this.heard = time; this.since = now; this.tries = 0; return ''; }
    if (now - this.since < 1000) return '';
    this.since = now;
    if (this.tries >= 4 && !talking) return 'give up'; // the phone may hold the sound back until the coach is done
    this.tries++;
    return 'restart';
  }
}
