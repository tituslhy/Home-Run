// This phone's own copy, so everything works with no signal. account.js keeps it in step with your login.
import { byId } from './moves.js';

const KEY = 'dadband.v1';
const fresh = () => ({
  gigs: [], progress: {}, prefs: { minutes: 8, place: 'gym' },
  mild: false, voice: true, names: { big: 'Big One', little: 'Little One' },
});

export const clean = (raw) => { // tolerate old, partial or hand-edited saves
  const f = fresh();
  if (!raw || typeof raw !== 'object') return f;
  const gigs = Array.isArray(raw.gigs) ? raw.gigs.filter((g) => g && Number.isFinite(g.seed) && Number.isFinite(g.bpm) && Array.isArray(g.layers) && Array.isArray(g.moves) && !Number.isNaN(Date.parse(g.date))) : [];
  const progress = Object.fromEntries(Object.entries(raw.progress || {}) // numbers for moves we know, nothing else
    .filter(([id, p]) => Object.hasOwn(byId, id) && Number.isFinite(p?.reps) && Number.isFinite(p.kg ?? 0)).map(([id, p]) => [id, { reps: p.reps, kg: p.kg ?? 0 }]));
  return { ...f, ...raw, gigs, progress, prefs: { ...f.prefs, ...raw.prefs }, names: { ...f.names, ...raw.names } };
};
export function load() {
  try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const daysSince = (iso, now = new Date()) => Math.round((midnight(now) - midnight(new Date(iso))) / 864e5);
export function thisWeek(gigs, now = new Date()) { // weeks start on Monday
  const since = (now.getDay() + 6) % 7;
  return gigs.filter((g) => { const d = daysSince(g.date, now); return d >= 0 && d <= since; }).length;
}
