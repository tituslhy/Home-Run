import { byId } from './moves.js';
import { adapt, target } from './plan.js';

/** What you did, for next time: the weight you ended on, and your best set at it. A set the gig ended in the middle of says nothing,
 * and neither does an extra set lighter than the planned ones: a cool-down is not a demotion. */
export function did(sets, id) {
  const all = (Array.isArray(sets) ? sets : []).filter((s) => s?.id === id && !s.open && s.reps > 0 && Number.isFinite(s.reps) && Number.isFinite(s.kg));
  const planned = all.findLast((s) => !s.extra), list = planned ? all.filter((s) => !s.extra || s.kg >= planned.kg) : all;
  if (!list.length) return null;
  const { kg } = list.at(-1);
  return { reps: Math.max(...list.filter((s) => s.kg === kg).map((s) => s.reps)), kg };
}

/** Older records omit unrated moves from feels. Only a full list has reliable positions. */
export function ratingsOf(g) {
  if (g.ratings && typeof g.ratings === 'object' && !Array.isArray(g.ratings)) return g.ratings;
  if (!Array.isArray(g.feels) || g.feels.length !== g.moves.length) return null;
  return Object.fromEntries(g.moves.map((id, i) => [id, g.feels[i]]));
}

// The summary may include a partial set. Use it only for moves with no set log.
function completedSet(g, id) {
  const logged = Array.isArray(g.sets) && g.sets.some((s) => s?.id === id);
  const set = logged ? did(g.sets, id) : g.best?.[id];
  if (!Number.isFinite(set?.reps) || set.reps <= 0 || set.open || !Number.isFinite(set.kg ?? 0)) return null;
  return set;
}

/** The latest completed work for each move supplies its whole target, including effort.
 * The seed breaks ties when two workouts have exactly the same start time. */
export function targetsFrom(gigs) {
  const result = {};
  const history = [...gigs].sort((a, b) => Date.parse(b.date) - Date.parse(a.date) || b.seed - a.seed);
  for (const g of history) {
    const ratings = ratingsOf(g);
    for (const id of g.moves) {
      if (Object.hasOwn(result, id) || !Object.hasOwn(byId, id) || !byId[id].reps) continue;
      const move = byId[id], set = completedSet(g, id);
      if (!set) continue;
      const effort = ratings?.[id], progress = { [id]: set };
      result[id] = effort ? adapt(move, progress, effort)[id] : target(move, progress);
    }
  }
  return result;
}
