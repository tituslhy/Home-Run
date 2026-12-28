import test from 'node:test';
import assert from 'node:assert/strict';
import { canUse, fromRow, gigId, mergeGigs, pickProfile, toProfile, toRow, waiting } from '../js/sync.js';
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
test('which settings win', () => {
  const p = { progress: {} };
  assert.equal(pickProfile({ remote: null, dirty: false, first: true }), 'local');
  assert.equal(pickProfile({ remote: p, dirty: true, first: true }), 'remote');
  assert.equal(pickProfile({ remote: p, dirty: true, first: false }), 'local');
  assert.equal(pickProfile({ remote: p, dirty: false, first: false }), 'remote');
});
test('a phone that belongs to someone else is never mixed up', () => {
  assert.equal(canUse(null, 'a'), true);
  assert.equal(canUse('a', 'a'), true);
  assert.equal(canUse('a', 'b'), false);
});
