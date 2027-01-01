import test from 'node:test';
import { bank, amend } from '../js/progress.js';
import assert from 'node:assert/strict';
import { canUse, fromRow, gigId, mergeGigs, mergeProfile, same, toProfile, toRow, waiting } from '../js/sync.js';
import { clean, restoreBackup } from '../js/store.js';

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
test('preference changes merge independently and saved targets are never imported', () => {
  const prefs = (minutes, place) => ({ prefs: { minutes, place }, voice: true, mild: false });
  const base = prefs(8, 'gym'), local = prefs(15, 'gym'), remote = prefs(8, 'home');
  const stale = { progress: { clam: { reps: 10, kg: 0 } } };
  assert.deepEqual(mergeProfile(base, { ...local, ...stale }, { ...remote, ...stale }), prefs(15, 'home'));
  assert.deepEqual(mergeProfile(null, local, { ...remote, ...stale }), remote);
  assert.deepEqual(mergeProfile(null, { ...local, ...stale }, null), local);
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

test('a best-only save loads, syncs and stays editable alongside new per-move ratings', () => {
  const old = gig(1, { moves: ['hinge', 'plank'], best: { hinge: { reps: 8, kg: 8 }, plank: { reps: 12, kg: 0 } }, feels: ['good', 'easy'], reps: 80 });
  const phone = clean(JSON.parse(JSON.stringify({ v: 2, gigs: [old] })));
  const record = gig(2, { moves: ['hinge', 'bridge'], sets: [{ id: 'hinge', reps: 8, kg: 8 }, { id: 'bridge', reps: 10, kg: 0 }], feels: ['easy'] });
  bank(phone, { record, feels: { bridge: 'easy' } });
  const synced = clean({ v: 2, gigs: JSON.parse(JSON.stringify(phone.gigs.map(toRow))).map(fromRow), progress: phone.progress });
  assert.deepEqual(synced.gigs[0], old);
  assert.deepEqual(synced.gigs[1].feels, ['easy']);
  assert.deepEqual(synced.gigs[1].ratings, { bridge: 'easy' });
  const edited = amend(synced, synced.gigs[1], 'bridge', [{ reps: 11, kg: 0 }]);
  assert.deepEqual(edited.progress.bridge, { reps: 13, kg: 0 });
  assert.equal(edited.progress.hinge.reps, 8);
  const earlier = amend(edited, edited.gigs[0], 'plank', [{ reps: 35, kg: 0 }, { reps: 35, kg: 0 }]);
  assert.deepEqual(earlier.progress.plank, { reps: 16, kg: 0 });
  assert.deepEqual(fromRow(toRow(earlier.gigs[0])).best.hinge, old.best.hinge);
});

test('backup and device each contribute history before choosing a target', () => {
  const older = gig(1, { moves: ['hinge'], best: { hinge: { reps: 8, kg: 8 } }, feels: ['good'] });
  const newer = gig(2, { moves: ['hinge', 'plank'], sets: [{ id: 'hinge', reps: 16, kg: 10, open: true },
    { id: 'plank', reps: 12, kg: 0 }], feels: ['easy', 'good'] });
  const a = { v: 2, gigs: [older], progress: {} }, b = { v: 2, gigs: [newer], progress: { hinge: { reps: 14, kg: 10 } } };
  for (const [local, backup] of [[a, b], [b, a]]) {
    const restored = restoreBackup(local, backup);
    assert.deepEqual(restored.gigs, [older, newer]);
    assert.deepEqual(restored.progress, { hinge: { reps: 9, kg: 8 }, plank: { reps: 13, kg: 0 } });
  }
});
