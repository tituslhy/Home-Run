import { aboutKcal, calories } from '../../../js/calories.js';
// What the Claude connector says and saves. Nothing in here touches the network or the database, so node --test covers it.
// The server's clock is in UTC, so every day, week and time in here is worked out in the owner's own time zone.
import { byId } from '../../../js/moves.js';
import { targetsFrom } from '../../../js/targets.js';
import { better, heatOf, holdSeconds, itsSets, measure, ratingsOf, room, setsOf } from '../../../js/progress.js';
import { isOuting, makeOuting, problem } from '../../../js/outings.js';
import { clean } from '../../../js/store.js';
import { fromRow } from '../../../js/sync.js';

export const MOST = 50;
const DAY = 864e5, MINUTE = 6e4, MIDDLE_BPM = 94; // a hold is counted in bars, so its seconds depend a little on the song
const TYPES = ['gym', 'home', 'girls', 'walk', 'bike'], KNEE = ['good', 'grumbly', 'angry'];

/** Something Claude can put right. Its message is shown to Claude. */
export class Mistake extends Error {}

/** The key in an Authorization header, or nothing at all. */
export const keyIn = (header) => /^Bearer +(dadband_[0-9a-f]{64})$/.exec(String(header ?? '').trim().replace(/^bearer/i, 'Bearer'))?.[1] ?? null;

/** Some chats send numbers as text. Any other text is still refused, and unknown stays unknown instead of becoming 0. */
export function fromText(value) {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (text === 'null') return null;
  return /^\d+(\.\d+)?$/.test(text) ? Number(text) : value;
}
/** The same request always gives the same seed, which is how a repeat is recognised. */
export async function seedFor(request) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(request));
  return new DataView(hash).getUint32(0);
}

// -- days and times in the owner's time zone ---
const clocks = new Map();
function clock(tz) {
  if (!clocks.has(tz)) clocks.set(tz, new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  return clocks.get(tz);
}
export function zone(tz) { try { clock(tz); return tz; } catch { return 'UTC'; } } // a made-up one must not break everything
export function local(at, tz) {
  const p = Object.fromEntries(clock(tz).formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return { date: `${p.year.padStart(4, '0')}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}
export function instant(date, time, tz) {
  const want = Date.parse(`${date}T${time}Z`);
  let at = want;
  for (let i = 0; i < 2; i++) { const now = local(at, tz); at += want - Date.parse(`${now.date}T${now.time}Z`); } // twice, for the days the clocks change
  return at;
}
const shift = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
const between = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
const monday = (date) => shift(date, -((Date.parse(date) / DAY + 3) % 7)); // 1 January 1970 was a Thursday

/** The account's rows as gigs, leaving out any the app could not read either. */
export const gigsFrom = (rows) => clean({ gigs: rows.flatMap((r) => { try { return [fromRow(r)]; } catch { return []; } }) }).gigs;

const round = (n) => Math.round(n * 10) / 10;
const known = (id) => Object.hasOwn(byId, id) && !!byId[id].reps;
const typeOf = (g) => (isOuting(g) ? g.kind : TYPES.includes(g.place) ? g.place : 'unknown');
const minutes = (g) => round((Number(g.seconds) || 0) / 60);
/** One set, with names that say what was counted. */
const spoken = (m, { reps, kg }) => ({ [m.hold ? 'seconds' : m.sides ? 'reps_per_side' : 'reps']: reps, ...(kg > 0 && { [m.pair ? 'kg_per_hand' : 'kg']: kg }) });

function moveOf(g, id, felt) {
  if (!known(id)) return { name: Object.hasOwn(byId, id) ? byId[id].name : String(id) };
  const real = itsSets(g, id), sets = setsOf(g, id).map((s, i) => ({ ...spoken(byId[id], s), ...(real[i]?.open && { cut_short: true }) }));
  const move = { name: byId[id].name, ...(felt && { felt }) };
  if (!real.length || real[0].bestOnly) move.best_set_only = sets.shift() ?? null;
  if (sets.length) move.sets = sets;
  return move;
}
export function workout(g, tz, weightKg = undefined) {
  const { date, time } = local(g.date, tz), base = { date, time, type: typeOf(g), title: String(g.title ?? '') };
  const estimate = aboutKcal(calories(g, weightKg));
  const extras = { ...(estimate && { estimated_calories: estimate }), ...(g.effort && { effort: g.effort }), ...(g.km > 0 && { km: g.km }), ...(g.family === true && { with_family: true }), ...(g.by === 'claude' && { logged_by_claude: true }) };
  if (isOuting(g)) return { ...base, minutes_actual: minutes(g), ...(g.kind === 'bike' && { areas: ['legs'] }), ...extras };
  const ratings = ratingsOf(g), feels = Array.isArray(g.feels) ? g.feels : [];
  return {
    ...base, minutes_planned: Number(g.minutes) || null, minutes_actual: minutes(g), knee: KNEE[g.knee] ?? null,
    areas: [...new Set(g.moves.filter(known).flatMap((id) => byId[id].works))], total_reps: Number(g.reps) || 0,
    moves: g.moves.map((id) => moveOf(g, id, ratings?.[id])), ...(!ratings && feels.length && { felt_but_not_known_for_which_move: feels }), ...extras,
  };
}

const calorieNote = 'Calorie ranges are estimates based on activity type, body weight and actual time. Only workouts with all three are included.';
const NOTES = [
  [(w) => w.estimated_calories, calorieNote],
  [(w) => w.moves?.some((m) => 'best_set_only' in m), 'best_set_only is the one set an older workout kept. There were probably more sets, and nobody knows how many. Any sets listed separately were added later.'],
  [(w) => w.felt_but_not_known_for_which_move, 'Where felt_but_not_known_for_which_move appears, some moves were not rated, so the ratings cannot be matched to moves.'],
  [(w) => w.moves?.some((m) => m.sets?.some((s) => s.cut_short)), 'cut_short means the workout ended in the middle of that set.'],
];
const inside = (gigs, from, to, tz) => gigs.map((g) => ({ g, day: local(g.date, tz).date })).filter(({ day }) => day >= from && day <= to);

/** @param {{ from?: string, to?: string, skip?: number }} args */
export function getWorkouts(gigs, args, { tz, now, weightKg = undefined }) {
  const { from: first, to: last, skip = 0 } = args;
  const to = last ?? local(now, tz).date, from = first ?? shift(to, -29);
  if (from > to) throw new Mistake('from must not be after to.');
  const all = inside(gigs, from, to, tz).map(({ g }) => g).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const workouts = all.slice(skip, skip + MOST).map((g) => workout(g, tz, weightKg)), left = Math.max(0, all.length - skip - MOST);
  return {
    timezone: tz, from, to, total: all.length, workouts, older_ones_not_shown: left,
    ...(left && { how_to_get_them: `Call get_workouts again with from ${from}, to ${to} and skip ${skip + MOST}.` }),
    notes: NOTES.filter(([when]) => workouts.some(when)).map(([, text]) => text),
  };
}

const roomNow = (gigs) => { const r = room(gigs); return { venue: r.name, degrees: round(r.degrees), sold_out: r.soldOut }; };

function recordMove(moves, id, g, day) {
  const did = measure(id, g);
  if (!did) return;
  const it = { day, did }, m = moves.get(id) ?? { times: 0, first: it, best: it };
  moves.set(id, { times: m.times + 1, first: m.first, best: better(m.best.did, did) ? it : m.best, latest: it });
}

// A summary tells us a best, but cannot tell us the number of sets.
function strengthStats(list) {
  const areas = {}, moves = new Map(), knees = {};
  let incompleteWorkouts = 0;
  for (const { g, day } of [...list].sort((a, b) => Date.parse(a.g.date) - Date.parse(b.g.date))) {
    if (isOuting(g)) continue;
    const ids = g.moves.filter(known);
    let incomplete = false;
    for (const id of ids) {
      const rows = itsSets(g, id);
      if (!rows.length || rows[0].bestOnly) incomplete = true;
      const recorded = rows.filter((s) => !s.bestOnly).length;
      byId[id].works.forEach((a, i) => {
        areas[a] ??= { as_main_area: 0, as_helper: 0 };
        areas[a][i ? 'as_helper' : 'as_main_area'] += recorded;
      });
      recordMove(moves, id, g, day);
    }
    if (incomplete) incompleteWorkouts++;
    if (KNEE[g.knee]) knees[day] = Math.max(knees[day] ?? 0, g.knee);
  }
  const knee = (k) => Object.keys(knees).filter((d) => knees[d] === k);
  const show = (id, { day, did }) => ({ date: day, ...spoken(byId[id], did) });
  return {
    sets_by_area: areas, ...(incompleteWorkouts && { sets_are_a_minimum: `${incompleteWorkouts} older workouts have incomplete logs. sets_by_area counts recorded sets, including later additions, and excludes best-set summaries.` }),
    knee_days: { good: knee(0).length, grumbly: knee(1), angry: knee(2) },
    moves: [...moves].map(([id, m]) => ({ name: byId[id].name, workouts: m.times, first: show(id, m.first), best: show(id, m.best), latest: show(id, m.latest) })),
  };
}

/** @param {{ from?: string, to?: string }} args */
export function getStats(gigs, _profile, args, { tz, now, weightKg = undefined }) {
  const { from: first, to: last } = args;
  const today = local(now, tz).date, to = last && last < today ? last : today, from = first ?? shift(monday(to), -77);
  if (from > to) throw new Mistake(first > today ? 'from is in the future.' : 'from must not be after to.');
  const list = inside(gigs, from, to, tz), past = inside(gigs, '0000-01-01', today, tz).sort((a, b) => Date.parse(a.g.date) - Date.parse(b.g.date));

  const count = (some) => {
    const totals = { workouts: some.length, minutes: round(some.reduce((t, { g }) => t + minutes(g), 0)) };
    const ranges = some.map(({ g }) => calories(g, weightKg)).filter(Boolean);
    if (!ranges.length) return totals;
    const sum = ranges.reduce(([lo, hi], [a, b]) => [lo + a, hi + b], [0, 0]);
    return { ...totals, estimated_calories: aboutKcal(sum), workouts_with_estimates: ranges.length };
  };
  const overall = count(list);
  const types = (some, empty) => Object.fromEntries([...TYPES, 'unknown'].map((t) => [t, count(some.filter(({ g }) => typeOf(g) === t))]).filter(([t, c]) => c.workouts || (empty && t !== 'unknown')));
  const weeks = [], began = past[0]?.day; // no empty weeks from before the very first workout
  if (began) for (let w = monday(from > began ? from : began); w <= to; w = shift(w, 7)) {
    const end = shift(w, 6), some = list.filter(({ day }) => day >= w && day <= end);
    weeks.push({ week_of: w, ...count(some), by_type: types(some), ...((w < from || end > to) && { only_part_of_the_week: true }) });
  }

  const progress = targetsFrom(gigs);
  const ago = (some) => (some.length ? between(some.at(-1).day, today) : null);

  return {
    timezone: tz, today, from, to, ...overall, by_type: types(list, true), weeks,
    ...(overall.estimated_calories && { notes: [calorieNote] }),
    ...strengthStats(list),
    total_reps: list.reduce((t, { g }) => t + (Number(g.reps) || 0), 0),
    right_now: {
      first_workout_ever: began ?? null, days_since_last_workout: ago(past), days_since_last_strength_workout: ago(past.filter(({ g }) => !isOuting(g))), room: roomNow(gigs),
      next_targets: Object.keys(progress).filter(known).map((id) => { const m = byId[id], t = progress[id]; return { name: m.name, ...spoken(m, { ...t, reps: m.hold ? holdSeconds(t.reps, MIDDLE_BPM) : t.reps }) }; }),
    },
  };
}

const WRONG = {
  kind: 'Only walks and gym-bike rides can be logged here.', minutes: 'minutes must be a whole number from 1 to 240.', start: 'That date and time don\'t exist.',
  future: 'That workout would not be over yet. Check the date, the time it started and the minutes.', effort: 'effort must be easy, good or brutal.', km: 'km must be more than 0 and at most 200.',
};
const end = (g) => Date.parse(g.date) + (Number(g.minutes) || 0) * MINUTE;

/** Decides what happens to a new walk or ride. Only a 'saved' one still has to go into the database. */
export function planOuting(args, gigs, seed, { tz, now, weightKg = undefined }) {
  const { kind, minutes: long, date, time, effort, km, family, allow_duplicate: twice } = args;
  // First, and by its seed alone: a retry without a date would otherwise "just end" a minute later and be saved again.
  const before = gigs.find((g) => g.by === 'claude' && g.seed === seed);
  if (before) {
    if (before.kind !== kind || before.minutes !== long) throw new Mistake('That request_id was already used for a different workout. Nothing was saved. Use a new request_id.');
    return { status: 'already_saved', gig: before };
  }
  if (family && kind !== 'walk') throw new Mistake('family is only for walks.');
  let start = Math.floor(+now / MINUTE) * MINUTE - long * MINUTE; // it just ended
  if (time) start = instant(date ?? local(now, tz).date, time, tz);
  else if (date && local(start, tz).date !== date) throw new Mistake('Give the time it started as well, because it didn\'t just end on that date.');
  const wrong = problem({ kind, minutes: long, start, effort, km }, now);
  if (wrong === 'future' && time && !date) throw new Mistake('Give the date as well, because at that time today it would not be over yet.');
  if (wrong) throw new Mistake(WRONG[wrong]);
  const gig = makeOuting({ kind, weightKg, minutes: long, start, seed, effort, km, family, by: 'claude' }, gigs);
  const twin = !twice && gigs.find((g) => g.kind === kind && Date.parse(g.date) < end(gig) && end(g) > Date.parse(gig.date));
  return twin ? { status: 'possible_duplicate', gig: twin } : { status: 'saved', gig };
}
/** The reply for it. `gigs` is everything in the account, the new one included. */
export function outingReply({ status, gig }, gigs, tz) {
  return {
    status, ...(status === 'possible_duplicate' && { nothing_was_saved: 'This one overlaps. Ask the person whether the new one is a different workout. If it is, send it again with allow_duplicate.' }),
    workout: workout(gig, tz), timezone: tz, ...(status === 'saved' && { degrees_added: heatOf(gig) }), room: roomNow(gigs),
  };
}
