// Draws a move from any side. The body and the equipment go through the same camera, then are painted far to near.
import { C, DAD } from './draw.js';
import { add, dot, poseFor, unit } from './poses.js';

const rad = (d) => (d * Math.PI) / 180;
/** yaw turns around him, pitch looks down on him. `name` is what the Turn button says. */
export const VIEWS = {
  side: { name: 'Side', yaw: 10, pitch: 0 },
  front: { name: 'Front', yaw: 90, pitch: 5 },
  back: { name: 'Back', yaw: 270, pitch: 5 },
  top: { name: 'Above', yaw: 0, pitch: 80 },
  lying: { name: 'Front', yaw: -14, pitch: 30 }, // he is on his side, facing you
  feet: { name: 'Feet end', yaw: 68, pitch: 26 },
  corner: { name: 'Corner', yaw: 42, pitch: 14 },
};
const cameras = Object.fromEntries(Object.entries(VIEWS).map(([id, v]) => {
  const y = rad(v.yaw), p = rad(v.pitch), flat = [Math.sin(y), 0, Math.cos(y)];
  return [id, { right: [Math.cos(y), 0, -Math.sin(y)], up: add([0, Math.cos(p), 0], flat, -Math.sin(p)), to: add(flat.map((v2) => v2 * Math.cos(p)), [0, Math.sin(p), 0]) }];
}));

const shade = (hex, k) => { const v = Number.parseInt(hex.slice(1), 16); return `rgb(${[16, 8, 0].map((s) => Math.round(((v >> s) & 255) * k)).join()})`; };
const PURPLE = '#8f4fb8', DARK = '#6b3490', LIGHT = '#b06fdb';

// -- equipment, in the same units and the same space as the body ---------------------------------------
const bar = (a, b, w, c, more) => ({ line: [a, b], w, c, ...more });
const box = (x0, x1, y0, y1, z0, z1, c = PURPLE, more) => ({ box: [x0, x1, y0, y1, z0, z1], c, ...more });
const along = (p, axis, k) => add(p, axis, k);
const bell = (at, axis) => [bar(along(at, axis, -7), along(at, axis, 7), 4, C.white, { lift: 1 }),
  bar(along(at, axis, -8.5), along(at, axis, -7), 11, C.pink, { lift: 2 }), bar(along(at, axis, 7), along(at, axis, 8.5), 11, C.pink, { lift: 2 })];
const legsOf = (x, y, z) => [bar([x, 2, -z], [x, y, -z], 4, DARK), bar([x, 2, z], [x, y, z], 4, DARK)];
const seat = [box(-12, 13, 13, 18, -13, 13), ...legsOf(-9, 13, 10), ...legsOf(10, 13, 10)];
const seatBack = box(-21, -16, 20, 56, -12, 12);
const mat = (x0 = -62, x1 = 48) => [box(x0, x1, 0, 1, -24, 24, '#f0a04b', { floor: true })];
const pad = (p) => { // the roller sits in front of the shin to push, behind the calf to pull
  const side = p.pull ? -1 : 1, at = p.kn.map((k) => add(add(k, p.shin, 15), p.shinFront, side * 9)), mid = [(at[0][0] + at[1][0]) / 2, (at[0][1] + at[1][1]) / 2, 0];
  return [bar([22, 24, 17], [mid[0], mid[1], 17], 4, DARK), bar([mid[0], mid[1], -12], [mid[0], mid[1], 17], 9, C.pink, { lift: 3 })];
};
const bench = [box(-52, 8, 18, 23, -10, 10), ...legsOf(-46, 18, 8), ...legsOf(2, 18, 8)];
const rucksack = (p, y) => { const [x, h] = p.ha[0]; return [box(x - 5, x + 8, h + y, h + y + 19, -10, 10, C.teal), bar([x + 8.5, h + y + 5, -5], [x + 8.5, h + y + 5, 5], 5, C.yellow, { lift: 1 })]; };
const PROPS = {
  bag: (p) => rucksack(p, -20), // hanging from the handle
  bagup: (p) => rucksack(p, 3), // lying on his hands
  raise: (p) => p.ha.flatMap((h) => bell(h, [1, 0, 0])),
  flatin: (p) => [...bench, ...p.ha.flatMap((h) => bell(h, [1, 0, 0]))],
  mat: (p) => (p.neck[0] > 0 ? mat(-48, 64) : mat()),
  box: () => [box(-36, -12, 0, 22, -14, 14)],
  goblet: (p) => [box(-36, -12, 0, 22, -14, 14), ...bell(add(p.ha[0], add(p.ha[1], p.ha[0], -1), 0.5), [0, 1, 0])],
  sofa: () => [box(28, 60, 0, 23, -30, 30, PURPLE, { veil: true }), box(52, 62, 23, 40, -30, 30, LIGHT, { veil: true })],
  wall: () => [box(41, 50, 0, 98, -40, 40, PURPLE, { veil: true })],
  backwall: () => [box(-21, -12, 0, 104, -42, 42, PURPLE, { far: true })],
  post: () => [box(-5, 5, 0, 57, -36, -30, PURPLE, { veil: true })],
  rail: () => [box(33, 45, 0, 57, -18, 18, PURPLE, { veil: true })],
  dumbbells: (p) => p.ha.flatMap((h) => bell(h, p.ha[0][1] < 36 && p.neck[0] < 6 ? [1, 0, 0] : [0, 0, 1])),
  flat: (p) => [...bench, ...p.ha.flatMap((h) => bell(h, [0, 0, 1]))],
  dbrow: (p) => [box(18, 66, 18, 23.5, -24, -3), bar([24, 2, -13], [24, 18, -13], 4, DARK), bar([60, 2, -13], [60, 18, -13], 4, DARK), ...bell(p.ha[1], [1, 0, 0])],
  press: (p) => [...seat, seatBack, ...p.ha.map((h) => bar([-19, h[1], h[2]], [h[0] - 3, h[1], h[2]], 4, DARK)), bar([-19, 2, 0], [-19, 104, 0], 6, DARK, { far: true }),
    bar([-19, p.ha[0][1], p.ha[0][2]], [-19, p.ha[1][1], p.ha[1][2]], 4, DARK, { far: true }), ...p.ha.map((h) => bar([h[0], h[1], h[2] - 5], [h[0], h[1], h[2] + 5], 4, C.white, { lift: 1 }))],
  pulldown: (p) => { const x = p.ha[0][0], y = p.ha[0][1] + 1; return [...seat, bar([36, 2, 0], [36, 116, 0], 6, DARK, { veil: true }), bar([36, 116, 0], [x, 116, 0], 6, DARK, { veil: true }),
    bar([x, 115, 0], [x, y, 0], 1.5, C.white), bar([x, y, -34], [x, y, 34], 4, C.white, { lift: 1 })]; },
  machine: (p) => [...seat, box(-20, -15, 20, 54, -12, 12), ...pad(p)],
  chair: () => [...seat, box(-18, -14, 18, 52, -12, 12)],
  bike: () => [bar([-24, 1, 0], [36, 1, 0], 5, DARK), bar([6, 22, 0], [-9, 40, 0], 6, PURPLE), bar([6, 22, 0], [26, 20, 0], 6, PURPLE), bar([24, 20, 0], [30, 55, 0], 5, PURPLE),
    bar([-17, 41, 0], [-2, 41, 0], 6, C.ink), bar([30, 56, -13], [30, 56, 13], 4, C.ink), { disc: [25, 17, 0], r: 14, c: DARK }, bar([6, 2, 0], [6, 22, 0], 5, DARK)],
};

// -- the body --------------------------------------------------------------------------------------------
function hull(points) {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(s), ...half(s.reverse())];
}

/** Everything to paint, as groups that each know how near they are. */
function body(p, who, cam, { t, smile, sweat, sleeve }) {
  const P = (v) => [dot(v, cam.right), -dot(v, cam.up)], near = (v) => dot(v, cam.to);
  const between = (a, b, k) => add(a, add(b, a, -1), k);
  const out = [];
  const big = who.hero;
  [0, 1].forEach((i) => {
    const far = near(p.sh[i]) < near(p.sh[1 - i]) - 4, skin = far ? '#d99f79' : C.skin, cloth = far ? shade(who.legs, 0.74) : who.legs;
    const { sh, el, ha, hj, kn, ft, toe } = p;
    out.push({ z: (near(sh[i]) + near(el[i]) + near(ha[i])) / 3 + 1, parts: [
      { c: skin, w: 7.5, p: [sh[i], el[i], ha[i]] }, big && { c: skin, w: 9.5, p: [between(sh[i], el[i], 0.45), between(sh[i], el[i], 0.8)] },
      { c: far ? shade(who.shirt, 0.86) : who.shirt, w: big ? 13 : 10.5, p: [sh[i], between(sh[i], el[i], big ? 0.5 : 0.62)] }, { c: skin, r: 5, p: [ha[i]] }] });
    out.push({ z: (near(hj[i]) + near(kn[i]) + near(ft[i])) / 3, parts: [
      { c: C.white, w: 7, p: [ft[i], toe[i]] }, big && { c: cloth, w: 12.5, p: [hj[i], between(hj[i], kn[i], 0.6)] }, { c: cloth, w: big ? 10.5 : 11, p: [hj[i], kn[i], ft[i]] },
      who.sleeve && i === sleeve && { c: C.teal, w: 12.5, p: [between(kn[i], hj[i], 0.25), kn[i], between(kn[i], ft[i], 0.25)] }] });
  });
  // broad at the top, narrow at the hips
  const at = (o, f, s, u) => add(add(add(o, p.front, f), p.side, s), p.up, u);
  const mid = add(between(p.sh[0], p.sh[1], 0.5), p.front, 0);
  const chest = big ? [at(mid, 0, -8, 0), at(mid, 0, 8, 0), at(mid, 4.5, 5, -5), at(mid, 4.5, -5, -5), at(mid, -3, 6, -3), at(mid, -3, -6, -3), at(p.hip, 0, 3.5, 1), at(p.hip, 0, -3.5, 1)]
    : [at(mid, 0, -5, 0), at(mid, 0, 5, 0), at(p.hip, 0, 4, 2), at(p.hip, 0, -4, 2)];
  out.push({ z: near(p.head) - 1, parts: [{ c: C.skin, w: 9, p: [at(mid, 0, 0, 3), between(p.neck, p.head, 0.5)] }] });
  const parts = [{ c: who.shirt, w: big ? 13 : 12, hull: chest }];
  if (who.dress) parts.push({ c: who.shirt, w: 4, hull: [at(p.hip, 0, 5, 14), at(p.hip, 0, -5, 14), at(p.hip, 13, 0, -9), at(p.hip, -13, 0, -9), at(p.hip, 0, 13, -9), at(p.hip, 0, -13, -9)] });
  out.push({ z: (near(p.neck) + near(p.hip)) / 2, parts });

  // The head is a ball: hair, beard and face sit on it and turn with it.
  const R = who.head, H = p.head, fr = p.headFront, up = p.headUp, sd = unit([fr[1] * up[2] - fr[2] * up[1], fr[2] * up[0] - fr[0] * up[2], fr[0] * up[1] - fr[1] * up[0]]);
  const dir = (f, u, s) => add(add(fr.map((v) => v * f), up, u), sd, s);
  const on = (f, u, s, k = 1) => add(H, unit(dir(f, u, s)), R * k), seen = (f, u, s, edge = 0.05) => near(unit(dir(f, u, s))) > edge;
  const cap = (f, u, angle, k) => { // a patch of the ball, folded over the edge where it goes round the back
    const axis = unit(dir(f, u, 0)), e1 = sd, e2 = unit([axis[1] * e1[2] - axis[2] * e1[1], axis[2] * e1[0] - axis[0] * e1[2], axis[0] * e1[1] - axis[1] * e1[0]]);
    const c = P(H), flat = (d, n = 1) => { const q = P(d); return [c[0] + (q[0] / n) * R * k, c[1] + (q[1] / n) * R * k]; };
    const turn = (i) => (i / 40) * Math.PI * 2, steps = Array.from({ length: 40 }, (_, i) => turn(i));
    const run = (list, ok) => { // the longest stretch that passes, in order, starting where it begins
      const from = list.findIndex((d, i) => ok(d) && !ok(list.at(i - 1)));
      return from < 0 ? (ok(list[0]) ? list : []) : [...list.slice(from), ...list.slice(0, from)].filter((d) => ok(d));
    };
    const edge = steps.map((a) => add(add(axis.map((v) => v * Math.cos(angle)), e1, Math.sin(angle) * Math.cos(a)), e2, Math.sin(angle) * Math.sin(a)));
    const rim = steps.map((a) => add(cam.right.map((v) => v * Math.cos(a)), cam.up, Math.sin(a)));
    const front = run(edge, (d) => near(d) > 0).map((d) => flat(d)), round = run(rim, (d) => dot(d, axis) > Math.cos(angle)).map((d) => flat(d));
    if (!front.length) return near(axis) > 0 ? round : null;
    const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (round.length && gap(front.at(-1), round[0]) > gap(front.at(-1), round.at(-1))) round.reverse();
    return front.length === 40 ? front : [...front, ...round];
  };
  const head = [];
  if (who.tails) for (const s of [-1, 1]) head.push({ c: C.hair, r: R * 0.42, p: [add(on(-0.75, 0.15, s * 0.8, 1.25), p.up, Math.sin(t * 9 + s) * 1.2)] });
  head.push({ c: C.skin, r: R, p: [H] });
  const beard = big && cap(0.62, -0.78, 0.8, 1.05), hair = cap(big ? -0.42 : -0.5, 0.88, big ? 1.26 : 1.34, 1.06);
  if (beard) head.push({ c: '#6b4338', flat: beard });
  const nape = cap(-1, 0.05, 0.95, 1.05);
  for (const flat of [hair, nape]) if (flat) head.push({ c: C.hair, flat });
  if (who.band) {
    const ring = Array.from({ length: 49 }, (_, i) => { const a = (i / 48) * Math.PI * 2; return [Math.cos(a), 0.5 - Math.cos(a) * 0.04, Math.sin(a)]; });
    let run = [];
    for (const [f, u, s] of [...ring, ...ring]) { if (seen(f, u, s, -0.02)) run.push(on(f, u, s, 1.04)); else { if (run.length > 1) head.push({ c: who.trim, w: 3.6, p: run }); run = []; } }
    if (run.length > 1) head.push({ c: who.trim, w: 3.6, p: run.slice(0, 49) });
  }
  const face = [];
  for (const s of [-1, 1]) {
    if (seen(0.9, 0.02, s * 0.42, 0.12)) face.push({ c: C.ink, r: 1.7, p: [on(0.9, 0.02, s * 0.42)] });
    if (big && seen(0.9, 0.24, s * 0.42, 0.12)) face.push({ c: C.ink, w: 1.7, p: [on(0.9, 0.24, s * 0.24), on(0.85, 0.24, s * 0.58)] });
    if (seen(0.75, -0.25, s * 0.65)) face.push({ c: 'rgba(255,90,110,.45)', r: 2.2, p: [on(0.75, -0.25, s * 0.65)] });
  }
  if (seen(1, -0.4, 0, 0.02)) face.push({ c: big ? C.white : C.ink, w: 1.7, p: [-0.34, -0.17, 0, 0.17, 0.34].filter((s) => seen(1, -0.4, s, 0)).map((s) => on(0.95, -0.46 + (smile ? 1 : -1) * s * s * 1.1, s)) });
  if (sweat > 0) for (const i of [0, 1]) { const k = (t * 0.9 + i * 0.5) % 1; face.push({ c: '#8fe3ff', r: 1.8, a: (1 - k) * sweat, p: [add(add(H, cam.right, (i ? 1 : -1) * R * (0.9 + k * 0.5)), cam.up, R * (0.9 + k * 0.6))] }); }
  out.push({ z: near(H) + (big ? 2 : 4), parts: head, face });
  return out.map((o) => ({ ...o, parts: o.parts.filter(Boolean) }));
}

function props(list, cam) {
  const near = (v) => dot(v, cam.to);
  return list.map((q) => {
    const alpha = q.veil && cam.to[0] > 0.55 ? (q.line ? 0 : 0.22) : 1, extra = q.far ? -60 : q.lift || 0;
    if (q.floor) return { z: -999, prop: q, alpha };
    if (q.box) { const [a, b, c, d, e, f] = q.box; return { z: near([(a + b) / 2, (c + d) / 2, (e + f) / 2]) - 3 + extra, prop: q, alpha }; }
    if (q.disc) return { z: near(q.disc) - 2, prop: q, alpha };
    return { z: (near(q.line[0]) + near(q.line[1])) / 2 + extra * 2, prop: q, alpha };
  });
}
const corners = ([a, b, c, d, e, f]) => [a, b].flatMap((x) => [c, d].flatMap((y) => [e, f].map((z) => [x, y, z])));

function paintProp(g, q, cam) {
  const P = (v) => [dot(v, cam.right), -dot(v, cam.up)];
  const path = (list) => { g.beginPath(); list.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); };
  if (q.line) { for (const [c, w] of [[C.ink, q.w + (q.lift ? 3 : 0)], [q.c, q.w]]) { g.strokeStyle = c; g.lineWidth = w; const [a, b] = q.line.map(P); path([a, [b[0] + 0.02, b[1]]]); g.stroke(); } return; }
  if (q.disc) { const n = Math.abs(cam.to[2]); g.fillStyle = q.c; g.beginPath(); g.ellipse(...P(q.disc), Math.max(3, q.r * (n > 0.5 ? 1 : 0.25)), q.r * Math.max(0.25, cam.up[1]), 0, 0, 7); g.fill(); return; }
  const all = corners(q.box), top = all.filter((v) => v[1] === q.box[3]);
  g.lineWidth = 2; g.fillStyle = g.strokeStyle = q.c; path(hull(all.map(P))); g.closePath(); g.fill(); g.stroke();
  if (cam.to[1] > 0.04 && !q.floor) { g.fillStyle = LIGHT; path(hull(top.map(P))); g.closePath(); g.fill(); }
}

function paintBody(g, group, cam, o) {
  const P = (v) => [dot(v, cam.right), -dot(v, cam.up)];
  const paint = (q, extra, color) => {
    g.fillStyle = g.strokeStyle = color; g.globalAlpha = q.a ?? 1; g.beginPath();
    if (q.r) { g.arc(...P(q.p[0]), q.r + extra, 0, 7); g.fill(); return; }
    const pts = q.flat || (q.hull ? hull(q.hull.map(P)) : q.p.map(P));
    pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    if (pts.length === 1) g.lineTo(pts[0][0] + 0.01, pts[0][1]);
    if (q.flat || q.hull) { g.closePath(); g.fill(); }
    g.lineWidth = (q.flat ? 0 : q.w) + extra * 2;
    if (g.lineWidth && (extra || !q.flat)) g.stroke();
  };
  for (const q of group.parts) paint(q, o, C.ink);
  for (const q of group.parts) paint(q, 0, q.c);
  for (const q of group.face || []) paint(q, 0, q.c);
  g.globalAlpha = 1;
}

const viewOf = (m, view) => (VIEWS[view] ? view : m.views?.[0] || 'side');
const sizes = new Map();
/** The space a move takes up over a whole rep, so it can be centred and never cut off. Floor is y = 0. */
export function space(m, view, withProps = true, still = false) {
  view = viewOf(m, view);
  const key = `${m.id} ${view} ${withProps} ${still}`;
  if (!sizes.has(key)) {
    const cam = cameras[view], xs = [], ys = [];
    const take = (v, r) => { const x = dot(v, cam.right), y = -dot(v, cam.up); xs.push(x - r, x + r); ys.push(y - r, y + r); };
    for (let t = 0; t < (still ? 0.25 : 8); t += 0.25) {
      const p = poseFor(m, t % 4, t);
      take(p.head, 13);
      for (const j of [...p.sh, ...p.el, ...p.ha, ...p.hj, ...p.kn, ...p.ft, ...p.toe]) take(j, 5);
      if (withProps) for (const q of PROPS[m.prop]?.(p) || []) { if (q.veil && cam.to[0] > 0.55) continue; (q.box ? corners(q.box) : q.line || [q.disc]).forEach((v) => take(v, q.w / 2 || q.r || 0)); }
    }
    sizes.set(key, { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
  }
  return sizes.get(key);
}

/** Draws a move with its ground point at x, y. flip: the other side of the body is working. */
export function exercise(g, x, y, scale, m, beat, total, { view, who = DAD, flip = false, t = 0, smile = true, sweat = 0, props: withProps = true } = {}) {
  const cam = cameras[viewOf(m, view)], p = poseFor(m, beat, total);
  const items = [...(withProps ? props(PROPS[m.prop]?.(p) || [], cam) : []), ...body(p, who, cam, { t, smile, sweat, sleeve: flip ? 0 : 1 })].sort((a, b) => a.z - b.z);
  g.save();
  g.translate(x, y);
  g.scale((flip ? -1 : 1) * scale * who.size, scale * who.size);
  g.lineCap = g.lineJoin = 'round';
  for (const it of items) { if (it.prop) { g.globalAlpha = it.alpha; paintProp(g, it.prop, cam); g.globalAlpha = 1; } else paintBody(g, it, cam, 1.8 / Math.sqrt(who.size)); }
  g.restore();
}
/** Fits a move into a rectangle, standing on its bottom edge. */
export function fitted(g, r, m, beat, total, opt = {}, most = 3.4) {
  const s = space(m, opt.view, opt.props !== false), k = Math.min(most, r.w / (s.x1 - s.x0), r.h / (s.y1 - s.y0)), at = opt.still ? space(m, opt.view, opt.props !== false, true) : s, mid = ((at.x0 + at.x1) / 2) * (opt.flip ? -1 : 1); // same size either way, but centred on the pose he is holding
  exercise(g, r.x + r.w / 2 - mid * k, r.y + r.h - s.y1 * k, k, m, beat, total, opt);
  return k;
}
