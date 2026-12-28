// What is already happening before anyone can see it. No DOM: node --test covers all of it.
import { byId } from './moves.js';
import { adapt, allReps, makePlan, rng, target } from './plan.js';
import { daysSince } from './store.js';

export const START = 20; // room temperature: water never starts at zero
const BOIL = 100, PER_MINUTE = 0.5, FULL_WEEK = 30;
export const VENUES = ['Garage', 'Corner pub', 'Town hall', 'Night market', 'Arena', 'Stadium'];

/** Minutes a gig counts for. A phone left on pause overnight doesn't get you to the stadium. */
const minutesOf = (g) => Math.max(0, Math.min(Number(g.minutes) || 25, (Number(g.seconds) || 0) / 60));
export const heatOf = (g) => minutesOf(g) * PER_MINUTE;

/** Which room you are playing, and how hot it is. It only ever goes up. */
export function room(gigs) {
  const heat = gigs.reduce((t, g) => t + heatOf(g), 0), span = BOIL - START;
  const venue = Math.min(VENUES.length - 1, Math.floor(heat / span + 1e-9));
  return { venue, name: VENUES[venue], degrees: Math.min(BOIL, START + heat - venue * span), soldOut: VENUES.slice(0, venue) };
}

/** A length worth doing today: about 30 minutes a week, spread over the days that are left. */
export function suggest({ gigs, knee = 0, place = 'gym', now = new Date() }) {
  const since = (now.getDay() + 6) % 7; // days since Monday
  const ago = gigs.map((g) => daysSince(g.date, now));
  const week = gigs.filter((_, i) => ago[i] >= 0 && ago[i] <= since);
  const left = FULL_WEEK - week.reduce((t, g) => t + minutesOf(g), 0);
  const pick = (minutes, why) => ({ minutes, why });
  if (knee === 2) return pick(8, 'Short and kind today. It still adds heat.');
  if (!gigs.length) return pick(8, 'Eight minutes is a proper first gig.');
  if (left <= 1) return pick(8, 'Full week done. Anything now is an encore.');
  if (ago.includes(0)) return pick(8, 'Already played today. A short encore is plenty.');
  const each = left / Math.ceil((7 - since) / 2); // every other day is realistic
  const minutes = each <= 8 ? 8 : each <= 15 || place === 'girls' ? 15 : 25;
  return pick(minutes, week.length >= 2 ? `Good week already. ${minutes} makes it a great one.`
    : week.length ? `One gig in the bag. ${minutes} today makes it a good week.`
      : `${minutes} is a good way into this week.`);
}

/** Holds are counted in bars, and a bar is longer in a slow song. */
export const holdSeconds = (bars, bpm) => Math.round((bars * 240) / bpm / 5) * 5;

const better = (a, b) => b.kg > a.kg || (b.kg === a.kg && b.reps > a.reps);
const growth = (a, b) => (b.kg > a.kg ? 1 + b.kg / a.kg : b.reps / a.reps);
const biggest = (list) => list.filter((x) => better(x.from, x.to)).sort((x, y) => growth(y.from, y.to) - growth(x.from, x.to))[0] || null;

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
  const rand = rng(seed);
  const recent = gigs.filter((g) => { const d = daysSince(g.date, now); return d >= 0 && d < 14; });
  const perWeek = Math.max(2, Math.min(7, Math.round(recent.length / 2)));
  const said = gigs.slice(-10).flatMap((g) => (Array.isArray(g.feels) ? g.feels : []));
  const share = (feel, guess) => (said.filter((f) => f === feel).length + guess * 10) / (said.length + 10); // cautious until it knows you
  const easy = share('easy', 0.3), brutal = share('brutal', 0.1);
  const seen = new Set();
  let played;
  const runs = Array.from({ length: RUNS }, () => {
    let then = progress, reps = 0;
    played = [...gigs];
    for (let i = 0; i < perWeek * 4; i++) {
      const plan = makePlan({ ...prefs, knee, progress: then, gigs: played, seed: Math.floor(rand() * 1e9) });
      for (const it of plan.items) {
        const r = rand();
        reps += allReps(it);
        seen.add(it.id);
        then = adapt(byId[it.id], then, r < easy ? 'easy' : r > 1 - brutal ? 'brutal' : 'good');
      }
      played.push({ moves: plan.items.map((it) => it.id), minutes: plan.minutes, seconds: plan.minutes * 60 });
    }
    return { then, reps };
  });
  const reps = middle(runs.map((r) => r.reps), (a, b) => a - b);
  const likely = (id) => middle(runs.map((r) => target(byId[id], r.then)), (a, b) => a.kg - b.kg || a.reps - b.reps);
  const date = new Date(now);
  date.setDate(date.getDate() + 28);
  const first = gigs.reduce((most, g) => Math.max(most, daysSince(g.date, now)), 0);
  const weeks = first / 7 + 4;
  return {
    made: now.toISOString(), date: date.toISOString(), room: room(played), reps, perWeek,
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

/** Adds a gig to your records, and lets how it felt set the next targets. */
export function bank(state, { record, feels }) {
  for (const id of record.moves) if (byId[id]?.reps) state.progress = feels[id] ? adapt(byId[id], state.progress, feels[id]) : { ...state.progress, [id]: state.progress[id] || target(byId[id], state.progress) };
  state.gigs.push(record);
}
