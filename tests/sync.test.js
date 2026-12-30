import test from 'node:test';
import assert from 'node:assert/strict';
import { canUse, fromRow, gigId, mergeGigs, mergeProfile, same, toProfile, toRow, waiting } from '../js/sync.js';
import { clean } from '../js/store.js';

const gig = (n, more = {}) => ({ date: `2026-12-0${n}T08:00:00.000Z`, title: 'Clam Jam', seed: n * 7919, bpm: 96, layers: ['drums'], moves: ['clam'], reps: 24, seconds: 480, place: 'gym', knee: 0, minutes: 8, best: { clam: 12 }, feels: ['good'], ...more });

test('the same gig gets the same id everywhere, and different gigs do not', () => {
  assert.match(gigId(gig(1)), /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  assert.equal(gigId(gig(1)), gigId({ ...gig(1), date: '2026-12-01T08:00:00+00:00', title: 'Renamed' }));
  const many = new Set(Array.from({ length: 5000 }, (_, i) => gigId({ ...gig(1), date: new Date(1.79e12 + i * 6e4).toISOString() })));
  assert.equal(many.size, 5000);
});
test('merging keeps every gig once, oldest first', () => {
  const m = mergeGigs([gig(3), gig(1)], [gig(1), gig(2)]);
  assert.deepEqual(m.map((g) => g.date.slice(8, 10)), ['01', '02', '03']);
});
test('a gig survives the trip to the account and back', () => {
  const back = fromRow(JSON.parse(JSON.stringify(toRow(gig(1)))));
  assert.deepEqual(back, gig(1));
  const sets = [{ id: 'clam', reps: 12, kg: 0 }];
  assert.deepEqual(fromRow(toRow(gig(1, { sets }))).sets, sets);
  assert.equal(clean({ gigs: [fromRow({ ...toRow(gig(1)), played_at: '2026-12-01T08:00:00+00:00' })] }).gigs[0].date, gig(1).date);
});
test('only gigs the account has not got are waiting', () => {
  assert.deepEqual(waiting([gig(1), gig(2)], [gigId(gig(1))]), [gig(2)]);
});
test('the girls\' names never leave the phone', () => {
  const state = clean({ names: { big: 'Zebedina', little: 'Quill)ox' }, gigs: [gig(1, { title: 'Clam Jam (feat. Zebedina)', note: 'Zebedina' }), gig(2, { title: 'Happy As (feat. Quill)ox)' })] });
  const sent = JSON.stringify([state.gigs.map(toRow), toProfile(state)]);
  assert.doesNotMatch(sent, /Zebedina|Quill|names/);
  assert.equal(toRow(state.gigs[0]).details.title, 'Clam Jam');
});
test('settings merge piece by piece, so a tap here cannot undo progress made there', () => {
  const p = (minutes, clam, more = {}) => ({ progress: { clam: { reps: clam, kg: 0 }, ...more }, prefs: { minutes, place: 'gym' }, mild: false, voice: true });
  assert.deepEqual(mergeProfile(p(8, 10), p(15, 10), p(8, 12)), p(15, 12));
  assert.deepEqual(mergeProfile(p(8, 10), p(8, 11), p(25, 10)), p(25, 11));
  assert.deepEqual(mergeProfile(null, p(15, 8, { plank: { reps: 9, kg: 0 } }), p(8, 12)), p(8, 12, { plank: { reps: 9, kg: 0 } }));
  assert.deepEqual(mergeProfile(null, p(15, 8), null), p(15, 8));
  assert.deepEqual(mergeProfile(p(8, 10, { future: { reps: 5, kg: 0 } }), p(8, 10), p(8, 10, { future: { reps: 5, kg: 0 } })).progress.future, { reps: 5, kg: 0 });
});
test('comparing ignores the order the database hands things back in', () => {
  assert.ok(same({ a: 1, b: { c: [1, 2], d: 2 } }, { b: { d: 2, c: [1, 2] }, a: 1 }));
  assert.ok(!same({ a: [1, 2] }, { a: [2, 1] }));
});
test('a phone that belongs to someone else is never mixed up', () => {
  assert.equal(canUse(null, 'a'), true);
  assert.equal(canUse('a', 'a'), true);
  assert.equal(canUse('a', 'b'), false);
});

test('the newest correction wins on every phone, and a guest credit stays on its own', () => {
  const plain = gig(1), mine = { ...plain, title: 'Clam Jam (feat. Zebedina)' }, fixed = { ...plain, reps: 99, edited: '2027-01-02T00:00:00.000Z' };
  assert.equal(mergeGigs([mine], [plain])[0].title, mine.title);
  assert.deepEqual(mergeGigs([mine], [fixed])[0], { ...fixed, title: mine.title });
  assert.equal(mergeGigs([{ ...mine, reps: 50, edited: '2027-01-03T00:00:00.000Z' }], [fixed])[0].reps, 50);
  assert.equal(toRow(fixed).details.edited, fixed.edited);
});
