// The band on the home poster, drawn on canvas. Exercises are drawn by figure.js. Two bones per limb and a lot of affection.
const TAU = Math.PI * 2;
export const C = { ink: '#2a0f38', pink: '#ff6f91', yellow: '#ffd60a', white: '#fff6f8', teal: '#19c2b0', skin: '#f2bd94', hair: '#33202f', blue: '#4f5bd5', plum: '#451a5c' };

const mix = (a, b, k) => a + (b - a) * k;
const lerp = (p, q, k) => (p && q ? [mix(p[0], q[0], k), mix(p[1], q[1], k)] : p);
export const DAD = { size: 1, shirt: C.white, legs: C.blue, trim: C.pink, head: 10.8, hero: true, sleeve: true, band: true };
export const BIG = { size: 0.64, shirt: C.teal, legs: '#7a4fc9', trim: C.yellow, head: 15.5, dress: true, tails: true };
export const LITTLE = { size: 0.5, shirt: C.pink, legs: C.yellow, trim: C.white, head: 18, dress: true, tails: true };

function fold(a, b, l1, l2, sign) { // where the knee or elbow goes
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const real = Math.hypot(dx, dy) || 0.01;
  const d = Math.min(real, l1 + l2 - 0.01);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const ux = dx / real, uy = dy / real;
  return [a[0] + ux * along + uy * h * sign, a[1] + uy * along - ux * h * sign];
}

/** Draw someone. x, y is the floor under their hips. */
export function person(g, x, y, scale, pose, who = DAD, { flip = false, t = 0, smile = true, sweat = 0 } = {}) {
  const parts = [];
  const line = (c, w, ...p) => parts.push({ c, w, p });
  const dot = (c, r, p) => parts.push({ c, r, p });
  const poly = (c, ...p) => parts.push({ c, p, fill: true });
  const { hip, neck, head } = pose;
  const len = Math.hypot(neck[0] - hip[0], neck[1] - hip[1]) || 1;
  const up = [(neck[0] - hip[0]) / len, (neck[1] - hip[1]) / len];
  const front = [-up[1], up[0]];
  const go = (p, u, f) => [p[0] + up[0] * u + front[0] * f, p[1] + up[1] * u + front[1] * f];
  const shoulder = go(neck, -5, 0);
  const dark = (c) => ({ [C.skin]: '#d99f79', [who.legs]: shade(who.legs, 0.72) }[c] || c);

  const big = who.hero;
  const leg = (foot, c, forced, near) => {
    const knee = forced || fold(hip, [foot[0], foot[1] - 2], 20, 20, 1);
    if (big) line(c, 12.5, hip, lerp(hip, knee, 0.6));
    line(c, big ? 10.5 : 11.5, hip, knee, [foot[0], foot[1] - 2]);
    if (near && who.sleeve) { const m = lerp(knee, hip, 0.25), n = lerp(knee, foot, 0.25); line(C.teal, 12.5, m, knee, n); }
    line(C.white, 7, [foot[0] - 1, foot[1] - 1], [foot[0] + 7, foot[1] - 1]);
  };
  const arm = (hand, near) => {
    const elbow = fold(shoulder, hand, 17, 17, (near ? pose.eb : pose.ea) || pose.elbow || -1);
    const skin = near ? C.skin : dark(C.skin);
    line(skin, 7.5, shoulder, elbow, hand);
    if (big) line(skin, 9.5, lerp(shoulder, elbow, 0.45), lerp(shoulder, elbow, 0.8));
    line(near ? who.shirt : shade(who.shirt, 0.85), big ? 13 : 10.5, shoulder, lerp(shoulder, elbow, big ? 0.5 : 0.65));
    dot(skin, big ? 5.2 : 4.6, hand);
  };

  arm(pose.ha, false);
  leg(pose.fa, dark(who.legs), pose.ka, false);
  leg(pose.fb, who.legs, pose.kb, true);
  if (big) { // broad at the top, narrow at the hips, from the very first day
    line(C.skin, 8.5, go(neck, -3, 0), lerp(neck, head, 0.6));
    poly(who.shirt, go(neck, 0, -6), go(neck, -1, 5), go(neck, -6, 11), go(neck, -14, 12.5), go(hip, 9, 7.5), go(hip, -1, 7.5), go(hip, -1, -7), go(hip, 9, -7), go(neck, -14, -11.5), go(neck, -6, -11));
  } else line(who.shirt, 20, go(hip, 2, 0), go(neck, -5, 0));
  if (who.dress) poly(who.shirt, go(hip, 13, -9), go(hip, 13, 9), go(hip, -9, 16), go(hip, -9, -16));

  // head, tilted along the neck
  const hl = Math.hypot(head[0] - neck[0], head[1] - neck[1]) || 1;
  const fu = [(head[0] - neck[0]) / hl, (head[1] - neck[1]) / hl];
  const ff = [-fu[1], fu[0]];
  const R = who.head;
  const at = (f, u) => [head[0] + (ff[0] * f + fu[0] * u) * R, head[1] + (ff[1] * f + fu[1] * u) * R];
  const arc = (a0, a1, k, n = 12) => Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + (a1 - a0) * i / n) * Math.PI) / 180;
    return at(Math.cos(a) * k, Math.sin(a) * k);
  });
  if (who.tails) dot(C.hair, R * 0.5, at(-1.25, 0.1 - 0.25 * Math.sin(t * 9)));
  dot(C.skin, R, head);
  if (big) poly('#6b4338', ...arc(-20, -125, 1.05), at(-0.35, -0.3), at(0.25, -0.42), at(0.7, -0.2)); // beard
  poly(C.hair, ...arc(38, big ? 232 : 268, 1.07), at(big ? -0.25 : 0.05, 0.3));
  if (who.band) {
    poly(who.trim, at(0.98, 0.32), at(0.9, 0.62), at(-0.98, 0.5), at(-1.08, 0.14));
    if (up[1] < -0.6) line(who.trim, 3, at(-1.02, 0.32), at(-1.6, 0.1 + 0.12 * Math.sin(t * 5)), at(-2.1, 0.25 + 0.2 * Math.sin(t * 5 + 1)));
  }
  if (who.tails) dot(who.trim, R * 0.24, at(-0.95, 0.35));

  g.save();
  g.translate(x, y);
  g.scale(flip ? -scale * who.size : scale * who.size, scale * who.size);
  g.lineCap = g.lineJoin = 'round';
  const o = 1.8 / Math.sqrt(who.size);
  const paint = (q, extra, color) => {
    g.fillStyle = g.strokeStyle = color;
    g.beginPath();
    if (q.r) { g.arc(q.p[0], q.p[1], q.r + extra, 0, TAU); g.fill(); return; }
    q.p.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p)));
    if (q.fill) { g.closePath(); g.fill(); g.lineWidth = extra * 2 + (big ? 3 : 0); if (g.lineWidth && (extra || big)) g.stroke(); return; }
    g.lineWidth = q.w + extra * 2;
    g.stroke();
  };
  parts.forEach((q) => paint(q, o, C.ink));
  parts.forEach((q) => paint(q, 0, q.c));

  // face
  g.fillStyle = C.ink;
  g.beginPath(); g.arc(...at(0.5, 0.02), 1.5, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,90,110,.45)';
  g.beginPath(); g.arc(...at(0.42, -0.42), 2.4, 0, TAU); g.fill();
  if (big) { g.strokeStyle = C.ink; g.lineWidth = 1.7; g.beginPath(); g.moveTo(...at(0.3, 0.27)); g.lineTo(...at(0.72, 0.27)); g.stroke(); }
  g.strokeStyle = big ? C.white : C.ink; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(...at(0.62, -0.42)); g.quadraticCurveTo(...at(0.8, smile ? -0.62 : -0.35), ...at(0.92, -0.32)); g.stroke();
  if (sweat > 0) {
    g.fillStyle = '#8fe3ff';
    for (let i = 0; i < 2; i++) { const k = (t * 0.9 + i * 0.5) % 1; g.globalAlpha = (1 - k) * sweat; g.beginPath(); g.arc(...at(-0.7 - k * 0.6 + i * 1.2, 1.1 + k * 0.7), 1.8, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }

  // near arm goes over everything
  const n = parts.length;
  arm(pose.hb, true);
  const near = parts.slice(n);
  near.forEach((q) => paint(q, o, C.ink));
  near.forEach((q) => paint(q, 0, q.c));
  g.restore();
}

function shade(hex, k) {
  const v = Number.parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.round(((v >> s) & 255) * k)).join()})`;
}

// -- instruments -------------------------------------------------------------------
const stroke = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); };
const box = (g, c, x, y, w, h, r = 3) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
export function guitar(g, x, y, s, a, color = C.pink) {
  g.save(); g.translate(x, y); g.scale(s, s); g.rotate(a);
  stroke(g, C.ink, 9, [8, 0], [48, 0]); stroke(g, '#ffe9b0', 4.5, [8, 0], [46, 0]); box(g, C.ink, 45, -6, 13, 11, 2);
  const body = (e) => { g.beginPath(); g.ellipse(-4, 0, 14 + e, 11 + e, 0, 0, TAU); g.ellipse(10, 0, 9 + e, 8 + e, 0, 0, TAU); g.fill(); };
  g.fillStyle = C.ink; body(2); g.fillStyle = color; body(0);
  box(g, C.white, -8, -5, 14, 10, 4); stroke(g, C.ink, 1, [-6, -1.6], [44, -1.2]); stroke(g, C.ink, 1, [-6, 1.6], [44, 1.2]);
  g.restore();
}

export function drum(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  box(g, C.ink, -19, -29, 38, 31, 6); box(g, C.teal, -17, -25, 34, 25, 4); box(g, C.white, -18, -28, 36, 6, 3); box(g, C.yellow, -17, -6, 34, 4, 1);
  for (let i = -14; i < 15; i += 9) stroke(g, C.white, 1.6, [i, -21], [i + 4, -7]);
  g.restore();
}
