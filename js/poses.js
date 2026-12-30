// Where every joint is, in three dimensions, at any moment of a move.
// Points are [forward, height, side]. He faces +forward, the floor is height 0, and side + is the limb nearest you.
// Bones never change length: a move says where hands and feet go, and the elbows and knees follow.
export const BONES = { torso: 30, thigh: 20, shin: 20, upper: 17, fore: 17, shoulder: 13, hip: 5.5 };
const { torso: T, thigh, shin, upper, fore } = BONES;
const LEG = 39.9, ANKLE = 3; // a straight leg stops just short of locked

export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => add(a, b, -1);
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const size = (a) => Math.hypot(...a);
export const unit = (a) => { const n = size(a) || 1; return a.map((v) => v / n); };
const mix = (a, b, k) => a + (b - a) * k;
const move = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
const rad = (d) => (d * Math.PI) / 180;
const slope = (d) => [Math.cos(rad(d)), Math.sin(rad(d)), 0]; // 0 is forward, 90 is up
const pair = (f) => [f(-1, 0), f(1, 1)]; // far limb, near limb

/** The middle joint of a limb, bent towards `pole`. */
function bend(root, end, l1, l2, pole) {
  const line = sub(end, root), d = Math.min(size(line), l1 + l2 - 0.02), u = unit(line);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return add(add(root, u, along), unit(sub(pole, u.map((v) => v * dot(pole, u)))), out);
}

/** A trunk. lean: 0 upright, 90 face down, -90 on his back. onSide: lying on his side, facing you. */
function trunk(hip, lean, { onSide = false, tilt = 0, up: given } = {}) {
  const up = given || (onSide ? [-1, 0, 0] : [Math.sin(rad(lean)), Math.cos(rad(lean)), 0]);
  const front = onSide ? [0, 0, 1] : [up[1], -up[0], 0], side = onSide ? [0, 1, 0] : [0, 0, 1];
  const neck = add(hip, up, T), t = rad(tilt); // tilt: looking up a little
  const headUp = add(up.map((v) => v * Math.cos(t)), front, -Math.sin(t)), headFront = add(front.map((v) => v * Math.cos(t)), up, Math.sin(t));
  return {
    hip, neck, up, front, side, headUp, headFront, head: add(neck, headUp, 14.5),
    sh: pair((s) => add(add(neck, up, -5), side, s * BONES.shoulder)), hj: pair((s) => add(hip, side, s * BONES.hip)),
  };
}
const arms = (p, hands, poles) => { p.ha = hands; p.el = pair((s, i) => bend(p.sh[i], hands[i], upper, fore, poles[i])); return p; };
const legs = (p, feet, poles, toes = [[1, 0, 0], [1, 0, 0]]) => {
  p.ft = feet; p.kn = pair((s, i) => bend(p.hj[i], feet[i], thigh, shin, poles[i])); p.toe = pair((s, i) => add(feet[i], toes[i], 8)); return p;
};
const both = (v) => pair((s) => [v[0], v[1], v[2] * s]);
/** Upper arms held still and only the elbows working: curls and their opposite. */
const hinged = (p, uppers, fores) => { p.el = p.sh.map((s, i) => add(s, unit(uppers[i]), upper)); p.ha = p.el.map((e, i) => add(e, unit(fores[i]), fore)); return p; };
/** Hands out to both sides, `angle` above level. */
const wide = (p, angle, reach) => p.sh.map((s) => add(s, [0.5, Math.sin(rad(angle)) * reach, Math.sign(s[2]) * Math.cos(rad(angle)) * reach]));
const FWD = both([1, 0, 0]), HANG = both([-1, 0, 0.15]);

// -- shared positions ---------------------------------------------------------------------------------
const feetAt = (x, z = 6) => both([x, ANKLE, z]);
const upright = (hip = [0, 42.9, 0], lean = 0, foot = 0) => legs(trunk(hip, lean), feetAt(foot), FWD);
const seated = (lean = -4) => legs(trunk([0, 25, 0], lean), feetAt(20, 7), FWD);
const onBack = (hipHeight = 8) => { const p = trunk([0, hipHeight, 0], -90); p.head = add(p.head, [0, 2, 0]); return p; };
const onBench = () => legs(trunk([0, 30, 0], -90), feetAt(17, 11), both([0.4, 1, 0]));
const flatArms = (p) => arms(p, both([7, ANKLE, 17]), both([0, 1, 1]));
/** One straight line from heels to head, turning about the feet. */
function board(angle, ankle, hands, elbows = both([-1, 0, 0.8])) {
  const line = slope(angle), p = trunk(add(ankle, line, LEG), 0, { up: line, tilt: 12 });
  legs(p, both([ankle[0], ankle[1], 5.5]), FWD.map(() => [0, -1, 0]), both(ankle[1] > 5 ? [0.35, -0.6, 0] : [1, 0, 0]));
  return arms(p, hands, elbows);
}
function squat(k, hands) { // 45 degrees of knee bend at the very bottom, and no more
  const p = upright([mix(0, -10, k), mix(42.9, 38.7, k), 0], mix(0, 24, k));
  return arms(p, hands(p), both([0, -1, 0.6]));
}
function sideLying() {
  const p = trunk([0, 9, 0], 0, { onSide: true });
  p.neck = add(p.neck, [0, 6, 0]); p.sh = p.sh.map((s) => add(s, [0, 8, 0])); p.head = add(p.head, [0, 7, 0]);
  return arms(p, [[-49, 5, 5], [-16, ANKLE, 15]], [[0, 0.8, 1], [0.3, 1, 0.4]]);
}
const machineLeg = (bent) => { // knee stays at the hinge, only the shin swings
  const p = seated(-10), swing = [Math.cos(rad(bent)), -Math.sin(rad(bent)), 0], toe = [Math.sin(rad(bent)), Math.cos(rad(bent)), 0];
  p.kn = p.hj.map((h) => add(h, [thigh, 0, 0])); p.ft = p.kn.map((n) => add(n, swing, shin)); p.toe = p.ft.map((f) => add(f, toe, 7));
  p.shin = swing; p.shinFront = toe;
  return arms(p, both([7, 24, 14]), HANG);
};

/** k runs 0 to 1 and back in each rep. total counts beats, so left and right can take turns. */
export const POSES = {
  // warm-ups
  bike: (k, total) => {
    const a = (-total * Math.PI) / 2, p = trunk([-9, 48.8, 0], 30);
    legs(p, pair((s) => [6 + s * 8 * Math.cos(a), 22 + s * 8 * Math.sin(a), s * 6]), FWD);
    return arms(p, both([29, 56, 11]), both([0, -1, 0.4]));
  },
  march: (k, total) => {
    const w = (total * Math.PI) / 2, p = trunk([0, 42.9, 0], 0);
    const lift = pair((s) => Math.max(0, s * Math.sin(w)));
    legs(p, pair((s, i) => [lift[i] * 7, ANKLE + lift[i] * 13, s * 6]), FWD);
    return arms(p, pair((s, i) => [4 + (lift[1 - i] - lift[i]) * 13, 43 + lift[1 - i] * 5, s * 15]), HANG);
  },
  legswings: (k, total) => { // four swings, then the other leg
    const leg = 1 - (Math.floor(total / 16) % 2), a = 5 + 29 * Math.sin((total * Math.PI) / 2), p = upright();
    const feet = p.ft.map((f, i) => (i === leg ? add(p.hj[i], slope(a - 90), LEG) : f));
    return arms(legs(p, feet, FWD), [[2, 59, -30], [1, 45, 17]], [[0, -1, -0.4], [-1, 0, 0.8]]);
  },
  hiphinge: (k) => {
    const p = upright([mix(0, -9, k), mix(42.6, 41, k), 0], mix(0, 58, k));
    return arms(p, pair((s) => add(add(p.hip, p.up, 5), [0, 0, 1], s * 12)), both([-1, 0.2, 1]));
  },
  twists: (k, total) => { // the ribs turn, the hips don't
    const a = rad(40 * Math.sin((total * Math.PI) / 4)), p = upright();
    const turn = (v, by = 1) => [v[0] * Math.cos(a * by) - v[2] * Math.sin(a * by), v[1], v[0] * Math.sin(a * by) + v[2] * Math.cos(a * by)];
    Object.assign(p, { sh: p.sh.map((v) => turn(v)), front: turn(p.front), side: turn(p.side), headFront: turn(p.headFront) });
    return arms(p, [turn([13, 57, 7]), turn([15, 60, -7])], [turn([0.3, -0.3, -1]), turn([0.3, -0.3, 1])]);
  },
  reach: (k, total) => { // one arm goes up and over, and the next bar is the other one
    const i = 1 - (Math.floor(total / 4) % 2), to = i ? -1 : 1, a = rad(20 * k) * to, p = upright();
    const up = [0, Math.cos(a), Math.sin(a)], side = [0, -Math.sin(a), Math.cos(a)];
    Object.assign(p, { up, side, neck: add(p.hip, up, T), headUp: up });
    p.head = add(p.neck, up, 14.5); p.sh = pair((s) => add(add(p.neck, up, -5), side, s * BONES.shoulder));
    const hand = pair((s, j) => { const turn = rad(j === i ? mix(-84, 112, k) : -84); return add(p.sh[j], [0.08, Math.sin(turn), s * Math.cos(turn)], 32); }); // out wide, then over
    return arms(p, hand, pair((s, j) => (j === i ? [-1 + k, 0, s * k] : [-1, 0, 0.15 * s])));
  },
  elephant: (k, total) => { // the near arm is a trunk, swaying up and down
    const p = POSES.march(k, total), sway = Math.sin((total * Math.PI) / 4);
    return arms(p, [p.ha[0], add(add(p.sh[1], slope(-6 + sway * 27), 32), [0, 0, -8])], [HANG[0], [0.2, -1, 0.5]]);
  },
  rolls: (k, total) => { // forwards, up, back, down
    const a = (total * Math.PI) / 2, off = [Math.cos(a) * 6, Math.sin(a) * 5, 0], p = upright();
    p.sh = p.sh.map((s) => add(s, off));
    return arms(p, both([3 + off[0] * 0.6, 38 + off[1] * 0.8, 16]), HANG);
  },
  swings: (k, total) => { // both arms, forwards and back
    const a = -90 + 48 * Math.sin((total * Math.PI) / 2), p = upright();
    return arms(p, p.sh.map((s) => add(add(s, slope(a), 33), [0, 0, Math.sign(s[2]) * 3])), HANG);
  },
  // hips
  bridge: (k) => { // shoulders and feet stay down, the hips do the work
    const neck = [-29, 8, 0], rise = slope(mix(0, 17, k)), hip = add(neck, rise, T);
    const p = trunk(hip, 0, { up: rise.map((v) => -v) });
    Object.assign(p, { headUp: [-1, 0, 0], headFront: [0, 1, 0], head: [-43, 10, 0] });
    return flatArms(legs(p, feetAt(27, 7), both([0.3, 1, 0])));
  },
  hinge: (k) => {
    const p = upright([mix(0, -9, k), mix(42.6, 41, k), 0], mix(0, 64, k));
    return arms(p, both([mix(8, 8, k), mix(37, 21, k), 14]), HANG);
  },
  legcurl: (k) => Object.assign(machineLeg(mix(15, 92, k)), { pull: true }),
  clam: (k) => { // the top knee opens, the feet stay together, nothing else moves
    const p = sideLying(), a = rad(mix(0, 52, k));
    return legs(p, [[27, ANKLE, 0], [27, 9, 0]], [[0, 0, 1], [0, Math.sin(a), Math.cos(a)]], [[0.4, 0, 1], [0.4, 0, 1]].map(unit));
  },
  sidelift: (k) => { // top leg long, bottom leg bent for balance
    const p = sideLying();
    return legs(p, [[27, ANKLE, -8], add(p.hj[1], slope(mix(-7, 33, k)), LEG)], [[0, 0, 1], [0, 0, 1]], [[0, 0, 1], [0, 0, 1]]);
  },
  // quads
  legraise: (k) => {
    const p = onBack();
    return flatArms(legs(p, [[27, ANKLE, -6], add(p.hj[1], slope(mix(-6, 22, k)), LEG)], both([0, 1, 0]), [[1, 0, 0], [0.2, 1, 0]].map(unit)));
  },
  boxsquat: (k) => squat(k, (p) => both([p.sh[0][0] + 30, p.sh[0][1] - 2, 9])),
  goblet: (k) => squat(k, (p) => both([...add(add(p.neck, p.up, -12), p.front, 15).slice(0, 2), 4])),
  wallsit: (k) => { const p = legs(trunk([0, 37.2 + k * 0.4, 0], 0), feetAt(14, 7), FWD); return arms(p, both([12, 38, 9]), both([-1, 0, 0.5])); },
  legext: (k) => machineLeg(mix(90, 45, k)),
  calf: (k) => { // up on the toes, legs long
    const p = legs(trunk([0, 42.9 + k * 7, 0], 0), both([k * 1.5, ANKLE + k * 7, 6]), FWD, both(unit([1, -k * 0.9, 0])));
    return arms(p, both([30, 60, 11]), both([0, -1, 0.4]));
  },
  // pull
  pulldown: (k) => arms(seated(-9), both([mix(5, 8, k), mix(80, 54, k), mix(24, 25, k)]), both([-0.4, -1, 0.7])),
  dbrow: (k) => {
    const p = legs(trunk([-12, 41.3, 0], 62), [[-3, ANKLE, -7], [-15, ANKLE, 7]], FWD);
    return arms(p, [[27, 27, -13], [mix(9, -3, k), mix(19, 40, k), mix(14, 15, k)]], [[-0.3, -1, -0.3], [-1, 0.6, 0.15]]);
  },
  wallangel: (k) => { // arms slide on the wall, from high to a W
    const p = legs(trunk([0, 42.4, 0], 0), feetAt(5, 7), FWD);
    return arms(p, both([-6, mix(95, 73, k), mix(24, 28, k)]), both([-0.1, -1, 0.9]));
  },
  floorpull: (k) => {
    const p = legs(trunk([0, 9, 0], 86, { tilt: 10 }), both([-39, 4, 6]), both([0, -1, 0]), both([-1, 0, 0]));
    return arms(p, both([mix(56, 27, k), 11, mix(19, 24, k)]), both([-1, 0, 1]));
  },
  superman: (k) => {
    const p = trunk([0, 9, 0], mix(88, 78, k), { tilt: 8 });
    legs(p, p.hj.map((h) => add(h, slope(mix(187, 172, k)), LEG)), both([0, -1, 0]), both([-1, 0, 0]));
    return arms(p, p.sh.map((s) => add(add(s, slope(mix(-6, 16, k)), 33), [0, 0, Math.sign(s[2]) * 5])), both([0, 1, 0.5]));
  },
  // push
  pushup: (k) => board(mix(26, 6, k), [-36, 8, 0], both([26, ANKLE, 17])),
  incline: (k) => board(mix(42, 26, k), [-36, 8, 0], both([34, 27, 16])),
  wall: (k) => board(mix(75, 62, k), [-14, ANKLE, 0], both([36, 62, 16])),
  pike: (k) => {
    const ankle = [-26, 8, 0], hip = add(ankle, slope(mix(60, 52, k)), LEG), p = trunk(hip, mix(118, 128, k));
    legs(p, both([-26, 8, 5.5]), FWD, both([0.35, -0.6, 0]));
    return arms(p, both([34, ANKLE, 16]), both([-0.6, 0.2, 0.9]));
  },
  punch: (k, total) => {
    const near = Math.floor(total / 4) % 2, p = upright();
    return arms(p, pair((s, i) => (i === near ? [mix(13, 32, k), mix(61, 66, k), s * mix(9, 5, k)] : [13, 61, s * 9])), both([-0.3, -1, 0.4]));
  },
  press: (k) => arms(seated(-4), both([mix(5, 1, k), mix(55, 81, k), mix(23, 18, k)]), both([0.1, -1, 0.6])),
  benchpress: (k) => {
    const p = onBench();
    return arms(p, both([mix(-18, -23, k), mix(39, 61, k), mix(24, 17, k)]), both([0.5, -1, 1]));
  },
  // only when you pick what to work on
  curl: (k) => hinged(upright(), both([0.06, -1, 0.05]), both([...slope(mix(-78, 58, k)).slice(0, 2), 0.05])),
  bagcurl: (k) => hinged(upright(), both([0.1, -1, -0.05]), both([...slope(mix(-78, 40, k)).slice(0, 2), -0.35])),
  skull: (k) => hinged(onBench(), both([-0.12, 1, -0.1]), both([...slope(mix(94, 178, k)).slice(0, 2), -0.05])),
  fly: (k) => { const p = onBench(); return arms(p, wide(p, mix(97, 8, k), 31.5), both([0, -1, 1])); },
  squeeze: (k) => arms(onBench(), both([mix(-18, -23, k), mix(41, 62, k), 6]), both([0.8, -1, 0.5])),
  latraise: (k) => { const p = upright(); return arms(p, wide(p, mix(-80, 0, k), 32.5), HANG); },
  revfly: (k) => { const p = upright([-9, 41, 0], 62); return arms(p, wide(p, mix(-88, -4, k), 31.5), both([-1, 0.6, 0.5])); },
  circles: (k, total) => {
    const a = (total * Math.PI) / 2, p = upright();
    return arms(p, p.sh.map((s) => add(s, [Math.cos(a) * 7, Math.sin(a) * 7, Math.sign(s[2]) * 32])), HANG);
  },
  bagpress: (k) => arms(upright(), both([mix(18, 4, k), mix(58, 97, k), 9]), both([0.2, -1, 0.5])),
  bagrow: (k) => arms(upright([-9, 41, 0], 60), both([mix(14, 7, k), mix(23, 38, k), 7]), both([-1, 0.6, 0.4])),
  closepush: (k) => board(mix(26, 7, k), [-36, 8, 0], both([24, ANKLE, 11]), both([-1, 0.3, 0.1])),
  tricepwall: (k) => board(mix(73, 62, k), [-14, ANKLE, 0], both([36, 56, 7]), both([-0.3, -1, 0.1])),
  crunch: (k) => { // only the shoulders leave the floor
    const p = legs(trunk([0, 8, 0], mix(-90, -66, k)), feetAt(27, 7), both([0.3, 1, 0]));
    p.head = add(p.head, [0, 2, 0]);
    return arms(p, both([mix(-1, 9, k), mix(15, 25, k), 9]), both([-0.3, -1, 0.8]));
  },
  seatwist: (k, total) => { // the ribs turn with the hands, and the next rep is the other side
    const a = rad(48 * k) * (Math.floor(total / 4) % 2 ? -1 : 1), p = legs(trunk([0, 8, 0], -28), feetAt(28, 7), both([0.3, 1, 0]));
    const mid = add(p.neck, p.up, -5), front = add(p.front.map((v) => v * Math.cos(a)), p.side, Math.sin(a)), side = add(p.side.map((v) => v * Math.cos(a)), p.front, -Math.sin(a));
    Object.assign(p, { front, side, headFront: front, sh: pair((s) => add(mid, side, s * BONES.shoulder)) });
    return arms(p, pair((s) => add(add(add(mid, front, 23), p.up, -8), side, s * 3)), pair((s) => add([0, -1, 0], side, s)));
  },
  // core
  deadbug: (k, total) => { // opposite arm and leg, and the next rep is the other pair
    const near = Math.floor(total / 4) % 2, p = onBack();
    const far = pair((s, i) => (i === near ? k : 0));
    p.kn = p.hj.map((h, i) => add(h, slope(mix(90, 16, far[i])), thigh));
    p.ft = p.kn.map((n, i) => add(n, slope(mix(0, 8, far[i])), shin));
    p.toe = p.ft.map((f, i) => add(f, slope(mix(90, 70, far[i])), 7));
    return arms(p, p.sh.map((s, i) => add(s, slope(mix(90, 165, far[1 - i])), 33.5)), both([1, 0, 0.3]));
  },
  plank: (k) => {
    const p = board(10.6 + k * 0.5, [-38, 8, 0], both([42.8, ANKLE, 13]));
    p.el = p.sh.map((s) => [s[0], ANKLE, s[2]]); p.ha = p.el.map((e) => add(e, [fore, 0, 0]));
    return p;
  },
  carry: (k, total) => {
    const w = (total * Math.PI) / 2, p = trunk([0, 41.6 + Math.abs(Math.cos(w)) * 0.8, 0], 0);
    legs(p, pair((s) => [s * Math.cos(w) * 9, ANKLE + Math.max(0, -s * Math.sin(w)) * 4, s * 6]), FWD);
    return arms(p, both([1, 34.5, 17]), HANG);
  },
  breathe: (k, total) => {
    const p = seated(-2 + breath(total) * -2), rise = breath(total) * 1.5;
    p.sh = p.sh.map((s) => add(s, [0, rise, 0])); p.head = add(p.head, [0, rise * 0.7, 0]);
    return arms(p, both([14, 32, 8]), both([-1, 0, 0.6]));
  },
};

export const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
/** 0 empty, 1 full. In for six beats, out for ten: the long exhale does the work. */
export const breath = (total) => { const b = ((total % 16) + 16) % 16; return b < 6 ? ease(b / 6) : 1 - ease((b - 6) / 10); };

/** A move at a point in time. beat counts within the rep (0-4). */
export function poseFor(m, beat, total = beat) {
  const k = m.hold ? 0.5 + 0.5 * Math.sin((total * Math.PI) / 2) : beat < 2 ? ease(beat / 1.8) : 1 - ease((beat - 2.2) / 1.7);
  return POSES[m.id](k, total);
}
/** How far a knee is bent. 0 is straight. */
export const kneeBend = (p, i) => (Math.acos(Math.max(-1, Math.min(1, dot(unit(sub(p.kn[i], p.hj[i])), unit(sub(p.ft[i], p.kn[i])))))) * 180) / Math.PI;
