// What is already happening before anyone can see it. No DOM: node --test covers all of it.
import { byId } from './moves.js';
import { isOuting } from './outings.js';
import { adapt, allReps, makePlan, rng, target } from './plan.js';
import { daysSince } from './store.js';

export const START = 20; // room temperature: water never starts at zero
const BOIL = 100, PER_MINUTE = 0.5, FULL_WEEK = 30;
export const VENUES = ['Garage', 'Corner pub', 'Town hall', 'Night market', 'Arena', 'Stadium'];

/** Minutes a gig counts for. A phone left on pause overnight doesn't get you to the stadium. */
const minutesOf = (g) => Math.max(0, Math.min(Number(g.minutes) || 25, (Number(g.seconds) || 0) / 60));
export const heatOf = (g) => minutesOf(g) * (isOuting(g) ? PER_MINUTE / 2 : PER_MINUTE); // a walk warms the room too, at half speed
const played = (gigs) => gigs.filter((g) => !isOuting(g)); // the ones with exercises in them

/** Which room you are playing, and how hot it is. It only ever goes up. */
export const room = (gigs) => roomAt(gigs.reduce((t, g) => t + heatOf(g), 0));
export function roomAt(heat) {
  const span = BOIL - START;
  const venue = Math.min(VENUES.length - 1, Math.floor(heat / span + 1e-9));
  return { venue, name: VENUES[venue], degrees: Math.min(BOIL, START + heat - venue * span), soldOut: VENUES.slice(0, venue) };
}

/** A length worth doing today: about 30 minutes a week, spread over the days that are left. */
export function suggest({ gigs: all, knee = 0, place = 'gym', now = new Date() }) {
  const gigs = played(all); // a walk never replaces the strength work
  const since = (now.getDay() + 6) % 7; // days since Monday
  const ago = gigs.map((g) => daysSince(g.date, now));
  const week = gigs.filter((_, i) => ago[i] >= 0 && ago[i] <= since);
  const left = FULL_WEEK - week.reduce((t, g) => t + minutesOf(g), 0);
  const pick = (minutes, why) => ({ minutes, why });
  if (knee === 2) return pick(8, 'Short and kind today. It still adds heat.');
  if (!gigs.length) return pick(8, 'Eight minutes is a proper first gig.');
  if (left <= 1) return pick(8, 'Full week done. Anything now is an encore.');
  if (gigs.reduce((t, g, i) => t + (ago[i] === 0 ? minutesOf(g) : 0), 0) >= 5) return pick(8, 'Already played today. A short encore is plenty.');
  const each = left / Math.ceil((7 - since) / 2); // every other day is realistic
  const minutes = each <= 8 ? 8 : each <= 15 || place === 'girls' ? 15 : 25;
  return pick(minutes, week.length >= 2 ? `Good week already. ${minutes} makes it a great one.`
    : week.length ? `One gig in the bag. ${minutes} today makes it a good week.`
      : `${minutes} is a good way into this week.`);
}

/** When you last played, how many days ago that was, and whether it worked your legs. Null before the first gig. */
export function lastGig(gigs, now = new Date()) {
  if (!gigs.length) return null;
  const g = gigs.reduce((a, b) => (Date.parse(b.date) > Date.parse(a.date) ? b : a));
  return { date: g.date, days: Math.max(0, daysSince(g.date, now)), legs: g.kind === 'bike' || g.moves.some((id) => byId[id]?.works.includes('legs')), ...(isOuting(g) && { outing: true }) };
}

/** Holds are counted in bars, and a bar is longer in a slow song. */
export const holdSeconds = (bars, bpm) => Math.round((bars * 240) / bpm / 5) * 5;

export const better = (a, b) => b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps);
const growth = (a, b) => (b.kg > a.kg ? 1 + b.kg / a.kg : b.reps / a.reps);
const biggest = (list) => list.filter((x) => better(x.from, x.to)).sort((x, y) => growth(y.from, y.to) - growth(x.from, x.to))[0] || null;

export const measure = (id, g) => { // holds in seconds, because a bar is longer in a slow song
  const b = g.best?.[id];
  if (!Number.isFinite(b?.reps)) return null;
  return { reps: byId[id].hold ? holdSeconds(b.reps, g.bpm) : b.reps, kg: b.kg ?? 0 };
};
/** Everything since day one, for the rewind. It lists only what went up. */
export function journey(gigs) {
  const list = [...gigs].sort((a, b) => Date.parse(a.date) - Date.parse(b.date)), heats = [0];
  for (const g of list) heats.push(heats.at(-1) + heatOf(g));
  const climbs = Object.keys(byId).flatMap((id) => {
    const done = list.map((g) => measure(id, g)).filter(Boolean);
    const from = done[0], to = done.reduce((top, x) => (better(top, x) ? x : top), from);
    return from && better(from, to) ? [{ id, from, to }] : [];
  }).sort((a, b) => growth(b.from, b.to) - growth(a.from, a.to)).slice(0, 3);
  return { gigs: list.length, dates: list.map((g) => g.date), heats, since: list.slice(1).reduce((t, g) => t + (Number(g.reps) || 0), 0), climbs };
}
/** The heat part of the way through that story: 0 is day one, 1 is today. */
export function heatAt({ gigs, heats }, k) {
  const x = Math.min(1, Math.max(0, k)) * gigs, i = Math.min(gigs, Math.floor(x));
  return heats[i] + (x - i) * ((heats[i + 1] ?? heats[i]) - heats[i]);
}

const BODY = [
  'Stronger before it shows. Your nerves learn first.',
  'Muscle may be starting to grow. You might feel it before you see it.',
  'This is when shirts can start fitting differently.',
];

const RUNS = 101;
const middle = (list, order) => list.sort(order)[Math.floor(list.length * 0.4)];

/** Plays the next four weeks many times over with the real planner, at your real pace, and
 *  reports a result just under the middle one, so you beat it more often than you miss it. Changes nothing. */
export function forecast({ prefs, knee = 0, progress = {}, gigs = [], now = new Date(), seed = 1 }) {
  const rand = rng(seed), strength = played(gigs); // your pace, how it felt and how long you've trained. The room counts everything
  const recent = strength.filter((g) => { const d = daysSince(g.date, now); return d >= 0 && d < 14; });
  const perWeek = Math.max(2, Math.min(7, Math.round(recent.length / 2)));
  const said = strength.slice(-10).flatMap((g) => (Array.isArray(g.feels) ? g.feels : []));
  const share = (feel, guess) => (said.filter((f) => f === feel).length + guess * 10) / (said.length + 10); // cautious until it knows you
  const easy = share('easy', 0.3), brutal = share('brutal', 0.1);
  const seen = new Set();
  let ahead;
  const runs = Array.from({ length: RUNS }, () => {
    let later = progress, reps = 0;
    ahead = [...gigs];
    for (let i = 0; i < perWeek * 4; i++) {
      const plan = makePlan({ ...prefs, knee, progress: later, gigs: ahead, seed: Math.floor(rand() * 1e9) });
      for (const it of plan.items) {
        const r = rand();
        reps += allReps(it);
        seen.add(it.id);
        later = adapt(byId[it.id], later, r < easy ? 'easy' : r > 1 - brutal ? 'brutal' : 'good');
      }
      ahead.push({ moves: plan.items.map((it) => it.id), minutes: plan.minutes, seconds: plan.minutes * 60 });
    }
    return { later, reps };
  });
  const reps = middle(runs.map((r) => r.reps), (a, b) => a - b);
  const likely = (id) => middle(runs.map((r) => target(byId[id], r.later)), (a, b) => a.kg - b.kg || a.reps - b.reps);
  const date = new Date(now);
  date.setDate(date.getDate() + 28);
  const first = strength.reduce((most, g) => Math.max(most, daysSince(g.date, now)), 0);
  const weeks = first / 7 + 4;
  return {
    made: now.toISOString(), date: date.toISOString(), room: room(ahead), reps, perWeek,
    best: biggest([...seen].map((id) => ({ id, from: target(byId[id], progress), to: likely(id) }))),
    body: BODY[weeks >= 8 ? 2 : weeks > 4.5 ? 1 : 0],
  };
}

/** The first time you did something against today. Only ever good news, or nothing. */
export function proof(gigs, gig) {
  return biggest(Object.entries(gig.best || {}).flatMap(([id, to]) => {
    const first = byId[id] && gigs.find((g) => g.best?.[id]), from = first?.best[id];
    if (!from || (byId[id].hold && holdSeconds(to.reps, gig.bpm) <= holdSeconds(from.reps, first.bpm))) return [];
    return [{ id, from, to }];
  }));
}

/** Is the saved forecast due, and did you do at least that many reps by then? A miss is reported as nothing at all. */
export function cameTrue(f, gigs, now = new Date()) {
  const made = Date.parse(f?.made), date = Date.parse(f?.date);
  if (!(f?.reps > 0 && made <= now && date > made)) return { due: true, reps: 0 };
  if (now < date) return { due: false, reps: 0 };
  const reps = gigs.filter((g) => Date.parse(g.date) > made && Date.parse(g.date) <= date + 864e5).reduce((t, g) => t + (Number(g.reps) || 0), 0);
  return { due: true, reps: reps >= f.reps ? reps : 0 };
}

/** What you did, for next time: the weight you ended on, and your best set at it. A set the gig ended in the middle of says nothing. */
export function did(sets, id) {
  const list = (Array.isArray(sets) ? sets : []).filter((s) => s?.id === id && !s.open && s.reps > 0 && Number.isFinite(s.reps) && Number.isFinite(s.kg));
  if (!list.length) return null;
  const { kg } = list.at(-1);
  return { reps: Math.max(...list.filter((s) => s.kg === kg).map((s) => s.reps)), kg };
}
const kept = (id, s) => Object.hasOwn(byId, id) && byId[id].reps && Number.isFinite(s?.reps) && s.reps > 0;
const shownReps = (id, s, bpm) => (byId[id].hold ? s.seconds ?? holdSeconds(s.reps, bpm) : s.reps);
export const itsSets = (g, id) => (Array.isArray(g.sets) ? g.sets : []).filter((s) => s?.id === id && kept(id, s));
/** The sets of one move in a saved gig, ready to correct. Holds are in seconds. An older gig only has its best one. */
export function setsOf(g, id) {
  const list = itsSets(g, id), best = g.best?.[id];
  return (list.length ? list : kept(id, best) ? [best] : []).map((s) => ({ reps: shownReps(id, s, g.bpm), kg: Number(s.kg) || 0 }));
}
/** The same state with one move of a saved gig corrected: `list` is setsOf() with other numbers in it. */
export function amend(state, gig, id, list, now = new Date().toISOString()) {
  const m = byId[id], was = setsOf(gig, id), real = itsSets(gig, id), old = real.length ? real : [gig.best[id]];
  if (!list.length) return state;
  const fixed = [];
  for (const [i, { reps, kg, source = i }] of list.entries()) {
    const next = { ...old[source], id, kg };
    if (reps !== was[source]?.reps) {
      if (m.hold) {
        // A new row copies the last hold's bars. Its displayed seconds may have been rounded.
        const last = fixed.at(-1);
        next.reps = !old[source] && last && shownReps(id, last, gig.bpm) === reps ? last.reps : Math.max(1, Math.round((reps * gig.bpm) / 240));
        next.seconds = reps;
      } else next.reps = reps;
    }
    fixed.push(next);
  }
  const top = fixed.reduce((a, b) => (better(a, b) ? b : a));
  const next = { ...gig, best: { ...gig.best, [id]: { reps: top.reps, kg: top.kg } }, edited: now };
  const volume = (sets) => sets.reduce((n, s) => n + (s.total ?? s.reps * (m.sides ? 2 : 1)), 0);
  next.reps = gig.reps + volume(fixed) - volume(old);
  if (real.length) {
    // Replace in place, keeping other moves and skipped sets in their original order.
    let i = 0;
    next.sets = gig.sets.flatMap((s) => {
      if (!real.includes(s)) return [s];
      if (++i === real.length) return fixed.slice(i - 1);
      return i <= fixed.length ? [fixed[i - 1]] : [];
    });
  } else if (fixed.length > 1) {
    // This one known set already contributed to the old total.
    fixed[0].bestOnly = true;
    next.sets = [...(Array.isArray(gig.sets) ? gig.sets : []), ...fixed];
  }
  const out = { ...state, gigs: state.gigs.map((g) => (g === gig ? next : g)) };
  // Next time's numbers move along by as much, so "easy" or "brutal" still counts. A newer gig with this move knows better.
  if (state.gigs.some((g) => {
    if (g === gig || Date.parse(g.date) <= Date.parse(gig.date) || !g.moves.includes(id)) return false;
    // A later partial set alone never set a target. Older records may only have a move name or best.
    return !itsSets(g, id).length || did(g.sets, id);
  })) return out;
  const from = real.length ? did(gig.sets, id) : gig.best[id], to = did(fixed, id);
  if (!from && !to) return out;
  if (!from) {
    // An interrupted set never supplied a target. Keep the prior one for undo.
    fixed[0].priorTarget = state.progress[id] ?? null;
    out.progress = { ...state.progress, [id]: target(m, { [id]: to }) };
    return out;
  }
  if (!to) {
    const prior = fixed[0].priorTarget;
    delete fixed[0].priorTarget;
    out.progress = { ...state.progress };
    delete out.progress[id];
    if (prior) out.progress[id] = prior;
    else if (prior === undefined) { // originally a complete set followed by an interrupted one
      const earlier = state.gigs.filter((g) => Date.parse(g.date) < Date.parse(gig.date) && g.moves.includes(id));
      for (const g of earlier.sort((a, b) => Date.parse(b.date) - Date.parse(a.date))) {
        const set = itsSets(g, id).length ? did(g.sets, id) : g.best?.[id];
        if (!set) continue;
        out.progress[id] = target(m, { [id]: set });
        if (g.feels?.length === g.moves.length) out.progress = adapt(m, out.progress, g.feels[g.moves.indexOf(id)]);
        break;
      }
    }
    return out;
  }
  if (from.reps === to.reps && (from.kg || 0) === to.kg) return out;
  const p = target(m, state.progress), before = target(m, { [id]: from }), after = target(m, { [id]: to });
  // A combined set may have hit the cap and even triggered a weight increase.
  // Unrated moves were left out of the ratings array. With gaps, only replay a
  // rating if it explains a change from the original single-set target.
  const ratings = Array.isArray(gig.feels) ? gig.feels : [];
  const allRated = ratings.length === gig.moves.length;
  const candidates = allRated ? [ratings[gig.moves.indexOf(id)]] : ratings;
  const changed = p.reps !== before.reps || p.kg !== before.kg;
  const feel = (allRated || changed) && candidates.find((f) => {
    const planned = adapt(m, { [id]: from }, f)[id];
    return planned.reps === p.reps && planned.kg === p.kg;
  });
  if (!state.progress[id]) out.progress = { ...state.progress, [id]: after };
  else if (feel) out.progress = adapt(m, { ...state.progress, [id]: to }, feel);
  else {
    const shift = (k) => Math.round((p[k] + after[k] - before[k]) * 100) / 100;
    out.progress = { ...state.progress, [id]: { reps: Math.max(1, shift('reps')), kg: m.kg ? Math.max(0.5, shift('kg')) : 0 } };
  }
  return out;
}

/** What a saved gig was made of, one line per move. Gigs from before 0.1.1 only know the best set of each. */
export function recap(g) {
  const known = (id) => Object.hasOwn(byId, id) && byId[id].reps;
  const line = (id, list) => { // sets of one move at one weight
    const m = byId[id], n = list.map((s) => shownReps(id, s, g.bpm)), kg = Number(list[0].kg) || 0;
    const count = n.length > 1 && n.every((x) => x === n[0]) ? `${n.length} \u00d7 ${n[0]}` : n.join(', ');
    return `${count} ${m.hold ? 'sec' : `reps${m.sides ? ' each side' : ''}`}${kg ? `, ${kg} kg${m.pair ? ' each hand' : ''}` : ''}`;
  };
  const sets = (Array.isArray(g.sets) ? g.sets : []).filter((s) => kept(s?.id, s));
  if (!sets.length) return g.moves.filter(known).map((id) => ({ id, text: kept(id, g.best?.[id]) ? `Best set: ${line(id, [g.best[id]])}` : '' }));
  const ids = sets.some((s) => s.bestOnly) ? g.moves.filter(known) : [...new Set(sets.map((s) => s.id))];
  return ids.map((id) => {
    const rows = sets.filter((s) => s.id === id);
    if (!rows.length) return { id, text: kept(id, g.best?.[id]) ? `Best set: ${line(id, [g.best[id]])}` : '' };
    const first = rows[0].bestOnly ? `Best set: ${line(id, [rows.shift()])}` : '';
    const runs = [];
    for (const s of rows) if (runs.at(-1)?.[0].kg === s.kg) runs.at(-1).push(s); else runs.push([s]);
    return { id, text: [first, ...runs.map((r) => line(id, r))].filter(Boolean).join(', then ') };
  });
}
/** A number somebody typed, or null if it isn't one we can use. */
export function reading(text, { min = 0, max, whole = false }) {
  const t = String(text).trim().replace(',', '.');
  if (!(whole ? /^\d+$/ : /^(\d+(\.\d*)?|\.\d+)$/).test(t)) return null;
  const n = Math.round(Number(t) * 100) / 100;
  return n >= min && n <= max ? n : null;
}

/** Adds a gig to your records. The next targets start from what you did, and how it felt nudges them. */
export function bank(state, { record, feels }) {
  for (const id of record.moves) {
    if (!byId[id]?.reps) continue;
    const real = did(record.sets, id), now = real ? { ...state.progress, [id]: real } : state.progress;
    state.progress = feels[id] ? adapt(byId[id], now, feels[id]) : { ...now, [id]: target(byId[id], now) };
  }
  state.gigs.push(record);
}
