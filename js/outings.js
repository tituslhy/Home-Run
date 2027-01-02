import { validWeight } from './calories.js';
// Walks and gym-bike rides: written down afterwards, never played. No DOM, because the Claude connector uses these rules too.
import { OUTINGS } from './copy.js';

export const EFFORTS = ['easy', 'good', 'brutal'];
export const MINUTES = { min: 1, max: 240, whole: true }, KM = { min: 0.01, max: 200 };
const ROUNDING = 5; // "half an hour" said after 28 minutes is fine

export const isOuting = (g) => Object.hasOwn(OUTINGS, g?.kind ?? '');

/** What is wrong with it, in one word, or nothing: 'kind', 'minutes', 'start', 'future', 'effort' or 'km'. */
export function problem({ kind, minutes, start, effort, km }, now = new Date()) {
  const began = start ? +new Date(start) : NaN;
  if (!isOuting({ kind })) return 'kind';
  if (!Number.isInteger(minutes) || minutes < MINUTES.min || minutes > MINUTES.max) return 'minutes';
  if (Number.isNaN(began)) return 'start';
  if (began > +now || began + (minutes - ROUNDING) * 6e4 > +now) return 'future';
  if (effort != null && !EFFORTS.includes(effort)) return 'effort';
  if (km != null && !(Number.isFinite(km) && km > 0 && km <= KM.max)) return 'km';
  return '';
}

/** A gig row with nothing to play, so every older version of the app can keep it. Check it with problem() first. */
export function makeOuting({ kind, weightKg, minutes, start, seed, effort, km, family, by }, gigs = []) {
  const { titles } = OUTINGS[kind], used = new Set(gigs.map((g) => g.title)), fresh = titles.filter((t) => !used.has(t));
  const list = fresh.length ? fresh : titles;
  return {
    date: new Date(start).toISOString(), kind, title: list[seed % list.length], seed, bpm: 96, layers: [], moves: [], reps: 0, minutes, seconds: minutes * 60,
    ...(validWeight(weightKg) && { weightKg }),
    ...(effort && { effort }), ...(km && { km }), ...(family && kind === 'walk' && { family: true }), ...(by && { by }),
  };
}

/** The extras, as the record shelf says them. */
export const spokenOuting = ({ km, effort, family }) => [
  km > 0 && `${Number(km)} km`, EFFORTS.includes(effort) && `felt ${effort}`, family === true && 'with the family',
].filter(Boolean).join(', ');
