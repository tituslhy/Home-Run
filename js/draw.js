// The band members, drawn on canvas. Two bones per limb and a lot of affection.
const TAU = Math.PI * 2;
export const C = { ink: '#2a0f38', pink: '#ff6f91', yellow: '#ffd60a', white: '#fff6f8', teal: '#19c2b0', skin: '#f2bd94', hair: '#33202f', blue: '#4f5bd5', plum: '#451a5c' };

const mix = (a, b, k) => a + (b - a) * k;
const lerp = (p, q, k) => (p && q ? [mix(p[0], q[0], k), mix(p[1], q[1], k)] : p);
export const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
export const between = (a, b, k) => {
  const o = { ...a };
  for (const j of ['hip', 'neck', 'head', 'fa', 'fb', 'ha', 'hb', 'ka', 'kb']) if (a[j]) o[j] = lerp(a[j], b[j], k);
  return o;
};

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
  const { roll = [0, 0] } = pose; // shoulders can circle while the body stays put
  const shoulder = go(neck, -5, 0).map((v, i) => v + roll[i]);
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
  const v = parseInt(hex.slice(1), 16);
  return `rgb(${[16, 8, 0].map((s) => Math.round(((v >> s) & 255) * k)).join()})`;
}

// -- gym furniture -------------------------------------------------------------------
const stroke = (g, c, w, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); };
const box = (g, c, x, y, w, h, r = 3) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const bell = (g, [x, y]) => { stroke(g, C.white, 4, [x - 7, y], [x + 7, y]); for (const k of [-13, 6]) { box(g, C.ink, x + k - 1.5, y - 9.5, 10, 19, 3); box(g, C.pink, x + k, y - 8, 7, 16, 2); } };
const BACK = {
  mat: (g) => box(g, C.teal, -66, -1, 132, 6),
  box: (g) => { box(g, '#8f4fb8', -34, -23, 24, 24); box(g, '#b06fdb', -34, -23, 24, 6); },
  bench: (g) => { box(g, '#8f4fb8', 22, -24, 44, 8); stroke(g, '#6b3490', 5, [28, -16], [28, 0]); stroke(g, '#6b3490', 5, [60, -16], [60, 0]); },
  wall: (g) => box(g, '#8f4fb8', 42, -112, 14, 114, 2),
  press: (g, p) => { stroke(g, '#6b3490', 6, [-24, 0], [-24, -104]); stroke(g, '#6b3490', 5, [-24, p.ha[1] - 4], p.ha); box(g, '#8f4fb8', -14, -16, 28, 8); stroke(g, '#6b3490', 6, [0, -8], [0, 0]); stroke(g, '#8f4fb8', 8, [-14, -16], [-17, -50]); },
legs: (g, p) => { box(g, '#8f4fb8', -14, -17, 30, 8); stroke(g, '#8f4fb8', 8, [-14, -16], [-17, -50]); stroke(g, '#6b3490', 6, [0, -9], [0, 0]); stroke(g, '#6b3490', 6, [-24, 0], [22, 0]); stroke(g, '#6b3490', 5, [16, -13], [p.fb[0] - 4, p.fb[1] - 2]); },
  flat: (g) => { box(g, '#8f4fb8', -54, -21, 62, 7); stroke(g, '#6b3490', 5, [-46, -14], [-46, 0]); stroke(g, '#6b3490', 5, [0, -14], [0, 0]); },
  backwall: (g) => box(g, '#8f4fb8', -30, -112, 12, 114, 2),
  dbrow: (g) => { box(g, '#8f4fb8', 16, -25, 44, 7); stroke(g, '#6b3490', 5, [22, -20], [22, 0]); stroke(g, '#6b3490', 5, [54, -20], [54, 0]); },
  pulldown: (g, p) => { box(g, '#8f4fb8', -14, -16, 28, 8); stroke(g, '#6b3490', 6, [0, -8], [0, 0]); stroke(g, '#6b3490', 7, [34, 0], [34, -118], [8, -118]); stroke(g, C.white, 1.5, [9, -116], [p.hb[0], p.hb[1]]); },
  bike: (g, p, beat) => {
    stroke(g, '#6b3490', 6, [-24, -1], [40, -1]); stroke(g, '#8f4fb8', 6, [-8, -2], [-4, -18], [-10, -42]); stroke(g, '#8f4fb8', 6, [-4, -18], [22, -20], [29, -52]);
    stroke(g, C.ink, 5, [-18, -43], [-2, -43]); g.fillStyle = '#6b3490'; g.beginPath(); g.arc(24, -16, 14, 0, TAU); g.fill();
    g.save(); g.translate(24, -16); g.rotate(beat * 1.6); stroke(g, C.yellow, 2, [-10, 0], [10, 0]); stroke(g, C.yellow, 2, [0, -10], [0, 10]); g.restore();
    stroke(g, C.ink, 4, [27, -53], [34, -52]);
  },
};
BACK.goblet = BACK.box;
const FRONT = {
  dumbbells: (g, p) => bell(g, [p.hb[0], p.hb[1] + 3]),
  press: (g, p) => stroke(g, C.white, 5, [p.hb[0] - 6, p.hb[1] - 2], [p.hb[0] + 10, p.hb[1] - 2]),
  legs: (g, p) => { g.fillStyle = C.ink; g.beginPath(); g.arc(p.fb[0] + 2, p.fb[1] - 7, 6, 0, TAU); g.fill(); g.fillStyle = C.pink; g.beginPath(); g.arc(p.fb[0] + 2, p.fb[1] - 7, 4.4, 0, TAU); g.fill(); },
  flat: (g, p) => bell(g, [p.hb[0], p.hb[1] - 3]),
  dbrow: (g, p) => bell(g, [p.hb[0], p.hb[1] + 3]),
  goblet: (g, p) => bell(g, [p.hb[0] + 2, p.hb[1] - 1]),
  pulldown: (g, p) => stroke(g, C.white, 4, [p.hb[0] - 20, p.hb[1] - 1], [p.hb[0] + 20, p.hb[1] - 1]),
};

/** A move at a point in time. beat counts within the rep (0-4). */
export function poseFor(move, beat, total = beat) {
  const st = move.a;
  if (move.loop === 'march' || move.loop === 'walk') {
    const f = total * Math.PI, high = move.loop === 'march' ? 13 : 5, stride = move.loop === 'march' ? 2 : 11, s = Math.sin(f), c = Math.cos(f), bob = -Math.abs(c) * 1.5;
    const swing = move.loop === 'march' ? 11 : 0;
    return { hip: [0, -38 + bob], neck: [1, -68 + bob], head: [3, -82 + bob], fa: [-c * stride + Math.max(0, -s) * 6, -2 - Math.max(0, -s) * high], fb: [c * stride + Math.max(0, s) * 6, -2 - Math.max(0, s) * high],
      ha: swing ? [s * swing + 4, -46] : [-6, -36 + bob], hb: swing ? [-s * swing + 4, -46] : [6, -36 + bob] };
  }
  if (move.loop === 'bike') {
    const a = total * Math.PI, r = 8;
    return { hip: [-9, -45], neck: [7, -71], head: [13, -84], fa: [10 + Math.cos(a) * r, -15 + Math.sin(a) * r], fb: [10 - Math.cos(a) * r, -15 - Math.sin(a) * r], ha: [28, -53], hb: [30, -53] };
  }
  if (move.loop === 'rolls') { // forwards, up, back, down
    const a = total * Math.PI / 2, x = Math.cos(a), y = -Math.sin(a);
    return { ...st, head: [st.head[0] - x * 0.8, st.head[1]], roll: [x * 7, y * 6], ha: [st.ha[0] + x * 4, st.ha[1] - 3 + y * 5], hb: [st.hb[0] + x * 4, st.hb[1] - 3 + y * 5] };
  }
  if (move.loop === 'breathe') {
    const k = breath(total);
    return { hip: [0, -9], neck: [0, -39 - k * 2], head: [1, -53 - k * 3], fa: [-14, -3], fb: [16, -3], ka: [20, -8], kb: [-16, -8], ha: [-14, -13], hb: [16, -13] };
  }
  const k = move.hold ? 0.5 + 0.5 * Math.sin(total * Math.PI / 2) : (beat < 2 ? ease(beat / 1.8) : 1 - ease((beat - 2.2) / 1.7));
  return between(st, move.b, k);
}

/** 0 empty, 1 full. In for six beats, out for ten: the long exhale does the work. */
export const breath = (total) => { const b = ((total % 16) + 16) % 16; return b < 6 ? ease(b / 6) : 1 - ease((b - 6) / 10); };

export function exercise(g, x, y, scale, move, beat, total, opt = {}) {
  const p = poseFor(move, beat, total);
  const furniture = (set) => { const f = set[move.prop]; if (!f) return; g.save(); g.translate(x, y); g.scale(scale, scale); f(g, p, total); g.restore(); };
  if (opt.props !== false) furniture(BACK);
  person(g, x, y, scale, p, opt.who || DAD, opt);
  if (opt.props !== false) furniture(FRONT);
}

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
