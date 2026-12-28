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
export const REST = 24; // seconds between sets
const setup = (m) => (m.kit ? 28 : 14); // seconds to get into position, for the estimate

const SHAPES = {
  8: ['leg', 'pull', 'push', 'core'],
  15: ['hip', 'pull', 'quad', 'push', 'core'],
  25: ['hip', 'pull', 'quad', 'push', 'hip', 'core'],
};
const WARM = { 8: 40, 15: 80, 25: 150 };
const COOL = 42;

export const available = (place, knee) => MOVES.filter((m) => m.at.includes(place) && m.knee >= knee);

/** Reps (or bars, for holds) you should aim for, given how it went before. */
export function target(move, progress = {}) {
  const p = progress[move.id] || {};
  const clamp = (n) => Math.max(Math.ceil(move.reps[0] / 2), Math.min(move.reps[1], n));
  return { reps: clamp(p.reps ?? move.reps[0]), kg: move.kg ? (p.kg ?? move.kg) : 0 };
}

/** After a set: 'easy', 'good' or 'brutal'. More reps first, then more weight. */
export function adapt(move, progress, feel) {
  const { reps, kg } = target(move, progress);
  const next = { reps, kg };
  if (feel === 'easy') {
    if (reps < move.reps[1]) next.reps = Math.min(move.reps[1], reps + 2);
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
  const work = plan.items.reduce((t, it) => t + setup(byId[it.id]) + it.sets * it.reps * bar + (it.sets - 1) * REST, 0);
  return plan.warm.seconds + work + COOL;
}

export function makePlan({ minutes = 15, place = 'gym', knee = 0, progress = {}, gigs = [], seed = 1 }) {
  const rand = rng(seed);
  if (place === 'girls') minutes = Math.min(15, minutes); // let's be realistic
  const pool = available(place, knee);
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

  const plan = {
    seed, minutes, place, knee,
    bpm: 88 + Math.floor(rand() * 7) * 2,
    warm: { id: (choose('warm') || byId.rolls).id, seconds: WARM[minutes] },
    items: picks.map((m) => ({ id: m.id, sets: 1, ...target(m, progress) })),
  };
  // Add sets round-robin while they still fit in the time you said you had.
  for (let added = true; added;) {
    added = false;
    for (const it of plan.items) {
      if (it.sets >= 6) continue;
      it.sets++;
      if (seconds(plan) > minutes * 60) it.sets--;
      else added = true;
    }
  }
  plan.warm.seconds += Math.max(0, minutes * 60 - seconds(plan)); // spare time is a longer warm-up
  return plan;
}

/** Another move for the same job. `gentle` avoids legs entirely: for when the knee says no. */
export function swapFor(plan, index, { progress = {}, gentle = false } = {}) {
  const now = byId[plan.items[index].id];
  const taken = new Set(plan.items.map((i) => i.id));
  const pool = available(plan.place, gentle ? 2 : plan.knee).filter((m) => m.reps && m.id !== now.id);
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
