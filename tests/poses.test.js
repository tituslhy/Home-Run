import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, byId } from '../js/moves.js';
import { BONES, kneeBend, POSES, poseFor, size, sub } from '../js/poses.js';

/** Every tenth of a beat, over two reps, so nothing can go wrong between the start and the end. */
const frames = (id) => Array.from({ length: 160 }, (_, i) => poseFor(byId[id] || { id }, (i / 20) % 4, i / 20));
const bends = (id, limb) => frames(id).flatMap((p) => (limb === undefined ? [0, 1] : [limb]).map((i) => kneeBend(p, i)));
const moved = (id, joint, i) => { const f = frames(id); return Math.max(...f.map((p) => size(sub(p[joint][i], f[0][joint][i])))); };

test('every move has a pose', () => { for (const m of MOVES) assert.ok(POSES[m.id], m.id); });

test('bones never stretch', () => {
  for (const id of Object.keys(POSES)) for (const p of frames(id)) for (const i of [0, 1]) {
    for (const [a, b, l] of [[p.sh, p.el, BONES.upper], [p.el, p.ha, BONES.fore], [p.hj, p.kn, BONES.thigh], [p.kn, p.ft, BONES.shin]]) {
      assert.ok(Math.abs(size(sub(a[i], b[i])) - l) < 0.6, `${id}: ${size(sub(a[i], b[i])).toFixed(1)} should be ${l}`);
    }
  }
});

test('nothing goes through the floor', () => {
  for (const id of Object.keys(POSES)) for (const p of frames(id)) {
    for (const j of [...p.sh, ...p.hj, ...p.el, ...p.kn, ...p.ha, ...p.ft]) assert.ok(j[1] >= 2.5, `${id} ${j.map((v) => v.toFixed(1))}`);
    assert.ok(p.head[1] >= 9, `${id} head`);
  }
});

test('the knee is never loaded deeper than the app promises', () => {
  for (const id of ['boxsquat', 'goblet', 'wallsit']) assert.ok(Math.max(...bends(id)) <= 45.5, id);
  assert.ok(Math.max(...bends('hinge')) <= 30);
  assert.ok(Math.min(...bends('legext')) >= 44.5 && Math.max(...bends('legext')) <= 90.5);
  assert.ok(Math.max(...bends('bridge')) <= 100);
  const bike = bends('bike');
  assert.ok(Math.min(...bike) > 20 && Math.min(...bike) < 38, `bike ${Math.min(...bike)}`);
  assert.ok(Math.max(...bends('breathe')) <= 95); // a chair, not cross-legged
});

test('straight legs stay straight for the whole rep', () => {
  for (const id of ['pushup', 'incline', 'wall', 'plank', 'pike', 'superman', 'punch', 'calf', 'swings', 'rolls']) assert.ok(Math.max(...bends(id)) < 12, id);
  for (const id of ['legraise', 'sidelift']) assert.ok(Math.max(...bends(id, 1)) < 12, id);
  for (const id of ['boxsquat', 'goblet', 'hinge']) assert.ok(Math.min(...bends(id)) < 20, `${id} stands up at the top`);
});

test('what is planted stays planted', () => {
  for (const id of ['pushup', 'incline', 'wall', 'pike', 'plank']) for (const i of [0, 1]) assert.ok(moved(id, 'ha', i) < 0.1 && moved(id, 'ft', i) < 1.5, id);
  for (const id of ['bridge', 'hinge', 'boxsquat', 'goblet', 'wallsit', 'dbrow', 'wallangel']) for (const i of [0, 1]) assert.ok(moved(id, 'ft', i) < 0.1, id);
  assert.ok(moved('clam', 'ft', 0) < 0.1 && moved('clam', 'ft', 1) < 0.1);
});

test('reps are real reps', () => {
  const height = (id, j) => { const y = frames(id).map((p) => p[j][1]); return Math.max(...y) - Math.min(...y); };
  for (const id of ['pushup', 'incline', 'pike']) assert.ok(height(id, 'neck') > 6, `${id} barely moves`);
  assert.ok(height('bridge', 'hip') > 6);
  assert.ok(moved('clam', 'kn', 1) > 12 && moved('clam', 'kn', 0) < 0.1);
});

test('side-lying moves are on his side, and dead bugs take turns', () => {
  for (const id of ['clam', 'sidelift']) for (const p of frames(id)) assert.ok(p.front[2] > 0.95 && p.hj[1][1] > p.hj[0][1] + 8, id);
  const early = poseFor(byId.deadbug, 2, 2), late = poseFor(byId.deadbug, 2, 6);
  const straight = (p) => [0, 1].map((i) => kneeBend(p, i) < 30);
  assert.deepEqual(straight(early), straight(late).reverse());
  for (const p of [early, late]) { const leg = straight(p).indexOf(true), arm = p.ha[0][0] < p.ha[1][0] ? 0 : 1; assert.notEqual(leg, arm); }
});

test('planks have their elbows under their shoulders', () => {
  for (const p of frames('plank')) for (const i of [0, 1]) assert.ok(Math.abs(p.el[i][0] - p.sh[i][0]) < 2);
});

test('shoulder rolls are circles, not breathing', () => {
  const at = [0, 1, 2, 3].map((b) => poseFor(byId.rolls, b, b));
  const s = at.map((p) => p.sh[1]);
  assert.ok(s[0][0] > s[2][0] + 8 && s[1][1] > s[3][1] + 8);
  assert.deepEqual(at[1].hip, at[3].hip);
});

test('the stretches do what they say', () => {
  const later = (id) => Array.from({ length: 640 }, (_, i) => poseFor(byId[id], (i / 20) % 4, i / 20)); // long enough to swap legs
  const reachOf = (id, j, i, axis) => { const v = later(id).map((p) => p[j][i][axis]); return Math.max(...v) - Math.min(...v); };
  for (const i of [0, 1]) {
    assert.ok(reachOf('legswings', 'ft', i, 0) > 30, 'both legs get a go');
    assert.ok(reachOf('reach', 'ha', i, 1) > 40, 'both arms go up');
    assert.ok(reachOf('twists', 'sh', i, 0) > 14 && reachOf('twists', 'hj', i, 0) < 0.1, 'the ribs turn and the hips stay');
  }
  for (const id of ['legswings', 'twists', 'reach']) assert.ok(Math.max(...bends(id)) < 12, id);
  assert.ok(Math.max(...bends('hiphinge')) <= 30);
});
