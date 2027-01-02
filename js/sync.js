// The rules for keeping a phone and an account in step. No network in here, so it is easy to test.
const iso = (d) => new Date(d).toISOString();

/** The same gig always gets the same id, on any phone, so an old backup can never create duplicates. */
export function gigId(gig) {
  const text = `${iso(gig.date)}|${gig.seed}`;
  const hex = [1, 2, 3, 4].map((salt) => {
    let h = Math.imul(salt, 0x9e3779b1) ^ 0x811c9dc5;
    for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.codePointAt(i), 0x01000193 + salt * 2);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0).toString(16).padStart(8, '0');
  }).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

const FIELDS = ['title', 'seed', 'bpm', 'layers', 'moves', 'reps', 'seconds', 'weightKg', 'place', 'knee', 'minutes', 'best', 'sets', 'feels', 'ratings', 'edited', 'kind', 'effort', 'km', 'family', 'by'];
/** What the account stores for a gig: listed fields only, and never a daughter's guest credit. */
export function toRow(gig) {
  const details = Object.fromEntries(FIELDS.filter((k) => gig[k] !== undefined).map((k) => [k, gig[k]]));
  if (details.title !== undefined) details.title = String(details.title).replace(/ \(feat\. .*$/s, '');
  return { id: gigId(gig), played_at: iso(gig.date), details };
}
export const fromRow = (row) => ({ ...row.details, date: iso(row.played_at) });

const newer = (a, b) => (Date.parse(a?.edited) || 0) > (Date.parse(b?.edited) || 0);
/** Every gig once, oldest first. The newest correction wins, and otherwise this phone's copy. Either way it keeps its own title, with the guest credits. */
export function mergeGigs(local, remote) {
  const all = new Map(remote.map((g) => [gigId(g), g]));
  for (const g of local) { const id = gigId(g), r = all.get(id); all.set(id, r && newer(r, g) ? { ...r, title: g.title } : g); }
  return [...all.values()].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}
/** Gigs the account doesn't have yet, or has without your latest correction. `edits` is the correction it does have, by id. */
export function waiting(gigs, sent, edits = {}) {
  const there = new Set(sent);
  return gigs.filter((g) => { const id = gigId(g); return !there.has(id) || newer(g, { edited: edits[id] }); });
}

export const toProfile = ({ prefs, mild, voice, forecast }) => ({ prefs, mild, voice, ...(forecast && { forecast }) });
const byName = (a, b) => (a < b ? -1 : 1); // keys never repeat
function sorted(v) {
  if (Array.isArray(v)) return v.map((x) => sorted(x));
  if (!v || typeof v !== 'object') return v;
  return Object.fromEntries(Object.keys(v).sort(byName).map((k) => [k, sorted(v[k])]));
}
/** Equal, whatever order the keys come in: the database does not keep it. */
export const same = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));

/** Piece by piece: what changed here since the last sync stays, and everything else follows the account. */
export function mergeProfile(base, local, remote) {
  // Targets are written for old clients but never merged as preferences.
  if (!remote) return toProfile(local);
  const pick = (b, l, r) => (r === undefined && b !== undefined && same(l, b) ? undefined // removed on another device
    : l === undefined || (r !== undefined && (!base || same(l, b))) ? r : l);
  const each = (b = {}, l = {}, r = {}) => Object.fromEntries([...new Set([...Object.keys(r), ...Object.keys(l)])].map((k) => [k, pick(b[k], l[k], r[k])]).filter(([, v]) => v !== undefined));
  const { prefs, progress: _local, ...rest } = local;
  const { prefs: rp, progress: _remote, ...rr } = remote;
  const { prefs: bp, progress: _base, ...br } = base ?? {};
  return { ...each(br, rest, rr), prefs: each(bp, prefs, rp) };
}
/** A different person has to sign out first. Nothing is switched or wiped by itself. */
export const canUse = (owner, userId) => !owner || owner === userId;
