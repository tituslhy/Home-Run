// The rules for keeping a phone and an account in step. No network in here, so it is easy to test.
const iso = (d) => new Date(d).toISOString();

/** The same gig always gets the same id, on any phone, so an old backup can never create duplicates. */
export function gigId(gig) {
  const text = `${iso(gig.date)}|${gig.seed}`;
  const hex = [1, 2, 3, 4].map((salt) => {
    let h = Math.imul(salt, 0x9e3779b1) ^ 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193 + salt * 2);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, '0');
  }).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

const FIELDS = ['title', 'seed', 'bpm', 'layers', 'moves', 'reps', 'seconds', 'place', 'knee', 'minutes', 'best', 'feels'];
/** What the account stores for a gig: listed fields only, and never a daughter's guest credit. */
export function toRow(gig) {
  const details = Object.fromEntries(FIELDS.filter((k) => gig[k] !== undefined).map((k) => [k, gig[k]]));
  if (details.title !== undefined) details.title = String(details.title).replace(/ \(feat\. .*$/s, '');
  return { id: gigId(gig), played_at: iso(gig.date), details };
}
export const fromRow = (row) => ({ ...row.details, date: iso(row.played_at) });

/** Every gig once, oldest first. This phone's copy wins, because it still has the guest credits. */
export function mergeGigs(local, remote) {
  const all = new Map([...remote, ...local].map((g) => [gigId(g), g]));
  return [...all.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}
export function waiting(gigs, sent) {
  const there = new Set(sent);
  return gigs.filter((g) => !there.has(gigId(g)));
}

export const toProfile = ({ progress, prefs, mild, voice, forecast }) => ({ progress, prefs, mild, voice, ...(forecast && { forecast }) });
/** First login: the account wins if it has anything. After that, this phone wins only if something changed here. */
export const pickProfile = ({ remote, dirty, first }) => (!remote || (dirty && !first) ? 'local' : 'remote');
/** A different person has to sign out first. Nothing is switched or wiped by itself. */
export const canUse = (owner, userId) => !owner || owner === userId;
