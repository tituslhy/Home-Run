// Decides what you do today. No DOM, no audio: node --test covers all of it.
import { MOVES, byId } from './moves.js';

export function rng(seed) { // mulberry32
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const barSeconds = (bpm) => 240 / bpm; // one rep is one bar
const REST = { 8: [24, 24], 15: [45, 60], 25: [45, 60] }; // seconds between sets: at least, and at most when there is time to spare
const SETS = [3, 4]; // the most you do of one move: at first, and with a few gigs behind you
export const READY_BARS = 7; // floor moves start themselves after this, plus one bar of count-in
export const SWITCH_BARS = 2; // time to turn over between sides
export const COOL_BARS = 16; // four breaths of four bars
const STRETCH_BARS = 8; // the least time worth giving a stretch
export const LOOSEN_BARS = 6; // shoulder rolls to finish the warm-up
const WARM_MOST = 120;
const setup = (m, bar) => (m.kit ? 28 : (READY_BARS + 1) * bar); // seconds to get into position
/** How long a set takes. Reps are per side, so one-sided moves take twice as long, plus the turn. */
export const setBars = (m, reps) => (m.sides ? reps * 2 + SWITCH_BARS : reps);
export const allReps = (it) => it.sets * it.reps * (byId[it.id].sides ? 2 : 1);

const SHAPES = {
  8: ['leg', 'pull', 'push', 'core'],
  15: ['hip', 'pull', 'quad', 'push', 'core'],
  25: ['hip', 'pull', 'quad', 'push', 'hip', 'core'],
};
const WARM = { 8: 40, 15: 80, 25: 120 };

export const available = (place, knee) => MOVES.filter((m) => m.at.includes(place) && m.knee >= knee);

/** Reps (or bars, for holds) you should aim for, given how it went before. */
export function target(move, progress = {}) {
  const p = progress[move.id] || {};
  const clamp = (n) => Math.max(Math.ceil(move.reps[0] / 2), Math.min(move.reps[1], n));
  return { reps: clamp(p.reps ?? move.reps[0]), kg: move.kg ? (p.kg ?? move.kg) : 0 };
}

/** After a set: 'easy', 'good' or 'brutal'. More reps first, then more weight. Good counts too, just more slowly. */
export function adapt(move, progress, feel) {
  const { reps, kg } = target(move, progress);
  const next = { reps, kg };
  if (feel === 'easy' || feel === 'good') {
    if (reps < move.reps[1]) next.reps = Math.min(move.reps[1], reps + (feel === 'easy' ? 2 : 1));
    else if (kg) Object.assign(next, { kg: kg + (kg < 15 ? 1 : 2.5), reps: move.reps[0] });
  } else if (feel === 'brutal') {
    if (reps > move.reps[0]) next.reps = Math.max(move.reps[0], reps - 2);
    else if (kg > 2) next.kg = Math.max(2, kg - (kg < 15 ? 1 : 2.5));
    else next.reps = Math.max(Math.ceil(move.reps[0] / 2), reps - 2);
  }
  return { ...progress, [move.id]: next };
}

export function seconds(plan) {
  const bar = barSeconds(plan.bpm);
  const work = plan.items.reduce((t, it) => t + setup(byId[it.id], bar) + it.sets * setBars(byId[it.id], it.reps) * bar + (it.sets - 1) * plan.restBars * bar, 0);
  return plan.warm.seconds + work + plan.coolBars * bar;
}

export function makePlan({ minutes = 15, place = 'gym', knee = 0, progress = {}, gigs = [], seed = 1 }) {
  const rand = rng(seed);
  const later = gigs.length >= 6; // the hard moves wait until you have a few gigs behind you
  const pool = available(place, knee).filter((m) => !m.later || later);
  const last = new Map(); // how recently each move was played, to keep the setlist fresh
  gigs.forEach((g, i) => (g.moves || []).forEach((id) => last.set(id, i)));
  const used = new Set();
  const choose = (slot) => {
    const order = pool.filter((m) => m.slot === slot && !used.has(m.id))
      .map((m) => ({ m, k: (last.get(m.id) ?? -9) + rand() * 1.5 })).sort((x, y) => x.k - y.k);
    const m = order[0]?.m;
    if (m) used.add(m.id);
    return m;
  };

  // Every gig is full body. On a short day the leg job is whichever one the last gig left out.
  const jobs = [...gigs].reverse().map((g) => (g.moves || []).map((id) => byId[id]?.slot)).find((j) => j.includes('hip') !== j.includes('quad'));
  const slots = SHAPES[minutes].map((s) => (s === 'leg' ? (jobs?.includes('hip') ? 'quad' : 'hip') : s));
  const legs = { hip: 'quad', quad: 'hip' };
  const picks = [];
  for (const slot of slots) {
    for (const s of [slot, legs[slot], 'push', 'pull', 'core', 'hip', 'quad']) { // nothing left for this job? next best
      const m = choose(s);
      if (m) { picks.push(m); break; }
    }
  }

  const bpm = 88 + Math.floor(rand() * 7) * 2, bar = barSeconds(bpm);
  const [short, long] = REST[minutes].map((s) => Math.round(s / bar));
  const plan = {
    seed, minutes, place, knee, later, bpm,
    restBars: short,
    warm: { ids: [], seconds: WARM[minutes] },
    coolBars: COOL_BARS,
    items: picks.map((m) => ({ id: m.id, sets: 1, ...target(m, progress) })),
  };
  // Add sets round-robin while they still fit in the time you said you had.
  for (let added = true; added;) {
    added = false;
    for (const it of plan.items) {
      if (it.sets >= SETS[+later]) continue;
      it.sets++;
      if (seconds(plan) > minutes * 60) it.sets--;
      else added = true;
    }
  }
  // Spare time is longer breaks first, then a longer warm-up, up to a point. After that it is a few more slow breaths.
  const breaks = plan.items.reduce((n, it) => n + it.sets - 1, 0);
  if (breaks) plan.restBars = Math.min(long, short + Math.max(0, Math.floor((minutes * 60 - seconds(plan)) / (breaks * bar))));
  plan.warm.seconds += Math.max(0, minutes * 60 - seconds(plan));
  const breath = 4 * bar, more = Math.max(0, Math.floor((plan.warm.seconds - WARM_MOST) / breath));
  plan.coolBars += more * 4;
  plan.warm.seconds -= more * breath;
  plan.warm.ids = warmUp(plan, pool, rand);
  return plan;
}

/** An easy bike at the gym about half the time. Otherwise a few dynamic stretches, legs first when the knee allows. With the girls, elephants first. */
function warmUp(plan, pool, rand) {
  const bike = pool.find((m) => m.slot === 'warm');
  if (bike && rand() < 0.5) return [bike.id];
  const rest = pool.filter((m) => m.slot === 'stretch').map((m) => ({ id: m.id, k: { elephant: -2, legswings: -1 }[m.id] ?? rand() })).sort((a, b) => a.k - b.k);
  return rest.slice(0, Math.min(4, Math.max(1, Math.floor(warmBars(plan) / STRETCH_BARS)))).map((m) => m.id);
}
/** Bars of warm-up before the shoulder rolls. */
export const warmBars = (plan) => Math.round(plan.warm.seconds / barSeconds(plan.bpm)) - LOOSEN_BARS;

/** Another move for the same job. `gentle` avoids legs entirely: for when the knee says no. */
export function swapFor(plan, index, { progress = {}, gentle = false } = {}) {
  const now = byId[plan.items[index].id];
  const taken = new Set(plan.items.map((i) => i.id));
  const pool = available(plan.place, gentle ? 2 : plan.knee).filter((m) => m.reps && m.id !== now.id && (!m.later || plan.later));
  const armsAndCore = ['push', 'pull', 'core'];
  const list = gentle
    ? pool.filter((m) => armsAndCore.includes(m.slot))
    : pool.filter((m) => m.slot === now.slot);
  // step through the alternatives in order, so repeated taps cycle instead of ping-ponging
  const at = MOVES.indexOf(now);
  list.sort((x, y) => (taken.has(x.id) - taken.has(y.id))
    || ((MOVES.indexOf(x) - at + 99) % 99) - ((MOVES.indexOf(y) - at + 99) % 99));
  const m = list.find((x) => gentle || !taken.has(x.id));
  return m ? { id: m.id, sets: plan.items[index].sets, ...target(m, progress) } : null;
}
