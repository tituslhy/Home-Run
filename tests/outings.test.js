import test from 'node:test';
import assert from 'node:assert/strict';
import { isOuting, makeOuting, problem, spokenOuting } from '../js/outings.js';
import { nudge, OUTINGS, say } from '../js/copy.js';
import { adapt, makePlan } from '../js/plan.js';
import { byId } from '../js/moves.js';
import { forecast, heatAt, heatOf, journey, lastGig, room, suggest } from '../js/progress.js';
import { clean } from '../js/store.js';
import { fromRow, gigId, mergeGigs, toRow } from '../js/sync.js';

const NOW = new Date(2027, 0, 1, 20), at = (days, h = 9) => new Date(2027, 0, 1 + days, h);
const walk = (start, more = {}) => makeOuting({ kind: 'walk', minutes: 20, start, seed: 7, ...more });
const ride = (start, more = {}) => walk(start, { kind: 'bike', minutes: 30, ...more });
const gig = (d, more = {}) => ({ date: d.toISOString(), title: 'Clam Jam', seed: 1, bpm: 90, layers: ['drums'], moves: ['bridge'], reps: 60, seconds: 480, minutes: 8, place: 'gym', feels: ['easy'], ...more });

test('a walk is an ordinary gig row with a few extras, so an older app still takes it', () => {
  const w = walk(NOW, { km: 1.5, family: true, effort: 'easy', by: 'claude' });
  const { title, ...rest } = w;
  assert.deepEqual(rest, { date: NOW.toISOString(), kind: 'walk', seed: 7, bpm: 96, layers: [], moves: [], reps: 0, minutes: 20, seconds: 1200, effort: 'easy', km: 1.5, family: true, by: 'claude' });
  assert.ok(OUTINGS.walk.titles.includes(title));
  assert.deepEqual(clean({ gigs: [w] }).gigs, [w]);
  assert.deepEqual(fromRow(JSON.parse(JSON.stringify(toRow(w)))), w); // to the account and back
  assert.deepEqual(Object.keys(walk(NOW)).filter((k) => ['km', 'family', 'effort', 'by'].includes(k)), []);
  assert.equal(ride(NOW, { family: true }).family, undefined); // nobody fits on the back of a gym bike
});

test('the rules: a length, a start, and nothing that has not happened yet', () => {
  const ok = { kind: 'walk', minutes: 20, start: at(0) }, p = (more) => problem({ ...ok, ...more }, NOW);
  for (const more of [{}, { minutes: 1 }, { minutes: 240 }, { km: 0.1 }, { km: 200 }, { km: null }, { effort: 'brutal' }, { kind: 'bike' }, { start: at(0).toISOString() }, { start: new Date(NOW - 18 * 6e4) }]) assert.equal(p(more), '', JSON.stringify(more));
  for (const minutes of [0, -5, 241, 2.5, NaN, null, undefined, '20']) assert.equal(p({ minutes }), 'minutes', String(minutes));
  for (const km of [0, -1, 200.1, NaN, '5']) assert.equal(p({ km }), 'km', String(km));
  for (const start of ['', 'nonsense', null, undefined]) assert.equal(p({ start }), 'start', String(start));
  assert.equal(p({ start: at(1) }), 'future');
  assert.equal(p({ start: new Date(NOW - 10 * 6e4) }), 'future'); // started, but not finished
  assert.equal(p({ start: new Date(+NOW + 6e4), minutes: 1 }), 'future');
  for (const kind of ['swim', undefined, 'constructor']) assert.equal(p({ kind }), 'kind');
  assert.equal(p({ effort: 'medium' }), 'effort');
});

test('titles are daft, clean, name nobody, and run out before they repeat', () => {
  for (const [kind, { type, titles }] of Object.entries(OUTINGS)) {
    assert.ok(type && titles.length >= 4);
    for (const t of titles) { assert.equal(say(t), t); assert.doesNotMatch(t, /shit|fuck|bloody|damn|hell\b|\{/i); }
    const gigs = [];
    for (let i = 0; i < titles.length; i++) gigs.push(makeOuting({ kind, minutes: 20, start: at(-i), seed: i * 991 }, gigs));
    assert.equal(new Set(gigs.map((g) => g.title)).size, titles.length);
    assert.ok(titles.includes(makeOuting({ kind, minutes: 20, start: NOW, seed: 5 }, gigs).title));
  }
});

test('only walks and rides are outings', () => {
  assert.ok(isOuting(walk(NOW)) && isOuting(ride(NOW)));
  for (const g of [gig(NOW), { kind: 'toString' }, { kind: null }, {}, undefined]) assert.equal(isOuting(g), false);
});

test('the shelf says what is known, and nothing else', () => {
  assert.equal(spokenOuting(walk(NOW)), '');
  assert.equal(spokenOuting(walk(NOW, { km: 1.5, family: true })), '1.5 km, with the family');
  assert.equal(spokenOuting(ride(NOW, { km: 12, effort: 'brutal' })), '12 km, felt brutal');
  assert.equal(spokenOuting({ ...ride(NOW), km: '<b>', effort: '<i>' }), ''); // a hand-edited backup
});

test('outings warm the room at half speed, and the rewind agrees', () => {
  assert.equal(heatOf(walk(NOW)), 5);
  assert.equal(heatOf(ride(NOW)), 7.5);
  const gigs = [gig(at(-3)), walk(at(-2)), ride(at(-1))];
  assert.equal(room(gigs).degrees, 20 + 4 + 5 + 7.5);
  const j = journey(gigs);
  assert.equal(j.heats.at(-1), 16.5);
  assert.equal(heatAt(j, 1), 16.5);
  assert.deepEqual(j.climbs, []);
});

test('they count as the last gig. A ride was leg day, a walk was not', () => {
  assert.deepEqual(lastGig([gig(at(-3)), ride(at(-1))], NOW), { date: at(-1).toISOString(), days: 1, legs: true, outing: true });
  assert.equal(lastGig([gig(at(-3)), walk(at(-1))], NOW).legs, false);
  assert.doesNotMatch(nudge(lastGig([walk(at(0))], NOW)), /today done/); // a walk leaves room for a gig
});

test('a walk is never a reason to skip the strength work', () => {
  const s = (gigs) => suggest({ gigs, now: NOW, place: 'gym' });
  const walks = Array.from({ length: 5 }, (_, i) => walk(at(-i), { minutes: 60 }));
  assert.deepEqual(s(walks), s([]));
  assert.deepEqual(s([gig(at(-2)), ...walks]), s([gig(at(-2))]));
});

test('the planner does not see them at all', () => {
  const gigs = Array.from({ length: 5 }, (_, i) => gig(at(-20 + i), { moves: i % 2 ? ['bridge', 'pushup'] : ['clam', 'plank'] }));
  const mixed = gigs.flatMap((g, i) => [g, ride(at(-20 + i, 12)), walk(at(-20 + i, 20))]);
  for (let seed = 1; seed < 30; seed++) for (const focus of [[], ['arms']]) {
    const o = { minutes: 15, place: 'home', seed, focus };
    assert.equal(makePlan({ ...o, gigs: mixed }).later, false); // five gigs, not fifteen
    assert.deepEqual(makePlan({ ...o, gigs: mixed }), makePlan({ ...o, gigs }));
  }
});

test('the forecast keeps your gym pace, and adds the heat you already have', () => {
  const look = (gigs) => forecast({ prefs: { minutes: 8, place: 'home' }, gigs, now: NOW, seed: 7 });
  const gigs = Array.from({ length: 6 }, (_, i) => gig(at(-12 + 2 * i)));
  const walks = Array.from({ length: 12 }, (_, i) => walk(at(-11 + i, 20), { minutes: 1 })), mixed = mergeGigs(gigs, walks);
  const a = look(gigs), b = look(mixed);
  assert.equal(b.perWeek, 3);
  assert.deepEqual({ ...b, room: 0 }, { ...a, room: 0 });
  assert.equal(b.room.degrees, a.room.degrees + 3);
  assert.equal(look([walk(at(-90))]).body, look([]).body); // a stroll in October is not three months of training
});

test('a backdated walk lands in its own place on the shelf', () => {
  const gigs = mergeGigs([gig(at(-3)), gig(at(-1))], [walk(at(-2))]);
  assert.deepEqual(gigs.map((g) => g.kind), [undefined, 'walk', undefined]);
  assert.equal(new Set(gigs.map(gigId)).size, 3);
  assert.deepEqual(adapt(byId.bridge, {}, 'good'), { bridge: { reps: 11, kg: 0 } }); // targets are none of their business
});
