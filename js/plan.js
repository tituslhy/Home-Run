// Decides what you do today. No DOM, no audio: node --test covers all of it.
import { MOVES, byId } from './moves.js';
import { isOuting } from './outings.js';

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

const EASED = 90; // seconds: breaks may grow to this when one area does all the work
const FOCUSED = 4; // moves in a gig for a single area. More than that is how you end up walking down stairs backwards

export const available = (place, knee, focused = false) => MOVES.filter((m) => (m.at.includes(place) || (focused && m.also?.includes(place))) && m.knee >= knee);

const dayOff = (focus) => focus.length > 0 && !focus.includes('legs'); // sore legs get a real one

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

/** Whole body: a leg job, a pull, a push and some core. On a short day the leg job is whichever one the last gig left out. */
function pickBody({ minutes, pool, fresh, gigs }) {
  const jobs = [...gigs].reverse().map((g) => (g.moves || []).map((id) => byId[id]?.slot)).find((j) => j.includes('hip') !== j.includes('quad'));
  const slots = SHAPES[minutes].map((s) => (s === 'leg' ? (jobs?.includes('hip') ? 'quad' : 'hip') : s));
  const legs = { hip: 'quad', quad: 'hip' };
  const picks = [];
  for (const slot of slots) {
    for (const s of [slot, legs[slot], 'push', 'pull', 'core', 'hip', 'quad']) { // nothing left for this job? next best
      const [m] = fresh(pool.filter((x) => x.slot === s && !picks.includes(x)));
      if (m) { picks.push(m); break; }
    }
  }
  return picks;
}

/** Only the areas you asked for, taking turns, the longest rested first. If they can't fill the time, the rest is topped up, but never with legs. */
function pickAreas({ focus, minutes, pool, fresh, last, rand }) {
  const most = focus.length === 1 ? FOCUSED : SHAPES[minutes].length;
  const picks = [], moves = pool.filter((m) => m.works);
  const pick = (ok) => {
    const free = fresh(moves.filter((m) => !picks.includes(m) && ok(m)));
    const twice = (m) => picks.filter((x) => x.slot === m.slot).length; // hips and quads share leg day
    const m = free[0]?.works[0] === 'legs' ? free.sort((a, b) => twice(a) - twice(b))[0] : free[0];
    if (m) picks.push(m);
    return !!m;
  };
  const played = (area) => Math.max(-9, ...moves.filter((m) => m.works[0] === area).map((m) => last.get(m.id) ?? -9));
  const turns = focus.map((area) => ({ area, k: played(area) + rand() })).sort((a, b) => a.k - b.k).map((x) => x.area);
  const round = (areas, ok) => { for (let more = true; more && picks.length < most;) { more = false; for (const a of areas) if (picks.length < most && ok(a)) more = true; } };
  round(turns, (a) => pick((m) => m.works[0] === a) || pick((m) => m.works.includes(a)));
  round(['core', 'back', 'chest', 'shoulders', 'arms'], (a) => pick((m) => m.works[0] === a));
  return picks;
}
/** Is there something in here you didn't ask for, because the areas you picked couldn't fill the time? */
export const toppedUp = (plan) => plan.focus.length > 0 && plan.items.some((it) => !byId[it.id].works.some((a) => plan.focus.includes(a)));

export function makePlan({ minutes = 15, place = 'gym', knee = 0, progress = {}, gigs = [], seed = 1, focus = [] }) {
  gigs = gigs.filter((g) => !isOuting(g)); // a walk teaches the planner nothing
  const focused = focus.length > 0; // no areas picked means whole body
  const rand = rng(seed);
  const later = gigs.length >= 6; // the hard moves wait until you have a few gigs behind you
  const pool = available(place, knee, focused).filter((m) => (!m.later || later) && !(m.walk && dayOff(focus)));
  const last = new Map(); // how recently each move was played, to keep the setlist fresh
  gigs.forEach((g, i) => (g.moves || []).forEach((id) => last.set(id, i)));
  const fresh = (list) => list.map((m) => ({ m, k: (last.get(m.id) ?? -9) + rand() * 1.5 })).sort((x, y) => x.k - y.k).map((x) => x.m);
  const picks = focused ? pickAreas({ focus, minutes, pool, fresh, last, rand }) : pickBody({ minutes, pool, fresh, gigs });

  const bpm = 88 + Math.floor(rand() * 7) * 2, bar = barSeconds(bpm);
  const [least, most] = REST[minutes];
  const [short, long] = [least, focused && minutes > 8 ? EASED : most].map((s) => Math.round(s / bar));
  const plan = {
    seed, minutes, place, knee, later, bpm, focus: [...focus],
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
  if (dayOff(plan.focus)) pool = pool.filter((m) => m.knee === 2 || m.id === 'elephant'); // elephants are not negotiable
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
  const focus = plan.focus ?? [], wanted = (m) => m.works.some((a) => focus.includes(a));
  const pool = available(plan.place, gentle ? 2 : plan.knee, focus.length > 0).filter((m) => m.reps && m.id !== now.id && (!m.later || plan.later) && !(m.walk && dayOff(focus)));
  const armsAndCore = ['push', 'pull', 'core'];
  const list = focus.length ? pool.filter((m) => (gentle ? m.works[0] !== 'legs' : m.works.includes(now.works[0])))
    : gentle ? pool.filter((m) => armsAndCore.includes(m.slot))
      : pool.filter((m) => m.slot === now.slot);
  // step through the alternatives in order, so repeated taps cycle instead of ping-ponging
  const at = MOVES.indexOf(now);
  list.sort((x, y) => (taken.has(x.id) - taken.has(y.id)) || (wanted(y) - wanted(x)) || (focus.length ? (y.works[0] === now.works[0]) - (x.works[0] === now.works[0]) : 0)
    || ((MOVES.indexOf(x) - at + 99) % 99) - ((MOVES.indexOf(y) - at + 99) % 99));
  const m = list.find((x) => gentle || !taken.has(x.id));
  return m ? { id: m.id, sets: plan.items[index].sets, ...target(m, progress) } : null;
}
