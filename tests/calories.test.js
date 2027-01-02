import test from 'node:test';
import assert from 'node:assert/strict';
import { aboutKcal, calories } from '../js/calories.js';
import { fromRow, toRow, toProfile } from '../js/sync.js';
import { makeOuting } from '../js/outings.js';

const gym = { place: 'gym', minutes: 25, seconds: 906 };

test('15.1 actual minutes in the gym, independent of planned time', () => {
  const range = calories(gym, 70);
  assert.ok(Math.abs(range[0] - 61.6583333333) < 1e-8);
  assert.ok(Math.abs(range[1] - 88.0833333333) < 1e-8);
  assert.equal(aboutKcal(range), 'about 60 to 90 kcal');
});

test('each workout uses its own MET range', () => {
  const hour = { seconds: 3600 };
  assert.deepEqual(calories({ ...hour, place: 'gym' }, 60), [210, 300]);
  assert.deepEqual(calories({ ...hour, place: 'home' }, 60), [180, 300]);
  assert.deepEqual(calories({ ...hour, place: 'girls' }, 60), [180, 210]);
  assert.deepEqual(calories({ ...hour, kind: 'walk' }, 60), [180, 288]);
  assert.deepEqual(calories({ ...hour, kind: 'bike' }, 60), [240, 300]);
  assert.equal(calories({ ...hour, place: 'other' }, 60), null);
});

test('no estimate without a usable weight and recorded time, even with a plan', () => {
  for (const missing of [undefined, null, 0, -1, NaN, Infinity, 'bad']) {
    assert.equal(calories(gym, missing), null);
    assert.equal(calories({ ...gym, seconds: missing }, 60), null);
  }
  assert.equal(aboutKcal(null), '');
});

test('nearest tens, with two distinct endpoints even on short workouts', () => {
  assert.equal(aboutKcal([54.99, 85]), 'about 50 to 90 kcal');
  assert.equal(aboutKcal([55, 84.99]), 'about 60 to 80 kcal');
  assert.equal(aboutKcal([1, 2]), 'about 0 to 10 kcal');
  assert.equal(aboutKcal([28, 30]), 'about 20 to 30 kcal');
});

test('a snapshot survives account sync and changes to the setting, older records stay untouched', () => {
  const old = { ...gym, date: '2027-01-01T08:00:00Z', seed: 123 };
  const prefs = { weightKg: 60 };
  const fresh = fromRow(toRow({ ...old, weightKg: prefs.weightKg }));
  const walk = makeOuting({ kind: 'walk', start: old.date, minutes: 30, seed: 11, weightKg: prefs.weightKg });
  prefs.weightKg = 90;
  assert.equal(toProfile({ prefs }).prefs.weightKg, 90);
  assert.deepEqual(calories(fresh, prefs.weightKg), calories(old, 60));
  assert.deepEqual(calories(walk, prefs.weightKg), [90, 144]);
  assert.deepEqual(calories(old, prefs.weightKg), calories(old, 90));
  assert.ok(!('weightKg' in toRow(old).details));
});
