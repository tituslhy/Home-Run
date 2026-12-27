import { byId } from './moves.js';
import { adapt, makePlan, seconds, swapFor, target } from './plan.js';
import { BAND, Session } from './session.js';
import { arrangement, Band, compose, renderWav } from './music.js';
import { BIG, breath, C, DAD, drum, ease, exercise, guitar, LITTLE, person, poseFor } from './draw.js';
import { Coach } from './coach.js';
import { cover } from './cover.js';
import * as copy from './copy.js';
import { clean, daysSince, load, save, thisWeek } from './store.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const any = (a) => a[Math.floor(Math.random() * a.length)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const embedded = window.self !== window.top; // a preview frame: no installs or downloads there

let state = load();
let knee = 0; // asked fresh every time: knees change their minds
let plan;
copy.configure(state);

// -- audio, created on the first tap because browsers insist ---------------------------------
let ctx, band, coach;
function wake() {
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iPhones */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    band = new Band(ctx);
    coach = new Coach(band);
  }
  coach.on = state.voice;
  return ctx.resume();
}

// -- canvas helpers -----------------------------------------------------------------------------
function fit(cv) {
  const r = Math.min(3, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); }
  const g = cv.getContext('2d');
  g.setTransform(r, 0, 0, r, 0, 0);
  g.clearRect(0, 0, w, h);
  return [g, w, h];
}
const rays = (g, x, y, R, n, turn, color) => {
  g.fillStyle = color;
  for (let i = 0; i < n; i++) { const a = turn + (i / n) * Math.PI * 2, w = Math.PI / n / 1.05; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, a - w / 2, a + w / 2); g.fill(); }
};
function crowd(g, w, h, t, hype, color, size = 1) {
  g.fillStyle = color;
  const step = 34 * size;
  for (let i = -1; i < w / step + 1; i++) {
    const s = Math.sin(i * 12.9) * 0.5 + 0.5;
    const y = h - 15 * size - s * 12 * size - Math.abs(Math.sin(t * Math.PI + i * 1.7)) * 7 * hype * size, x = i * step + s * 14;
    g.beginPath(); g.arc(x, y, (10 + s * 3) * size, 0, 7); g.fill();
    g.beginPath(); g.roundRect(x - 15 * size, y + 8 * size, 30 * size, 60, 12); g.fill();
    if (s > 0.42) { g.strokeStyle = color; g.lineWidth = 6 * size; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 10 * size, y + 14 * size); g.lineTo(x + (15 + Math.sin(t * 3 + i) * 4) * size, y - 21 * size * (0.6 + hype * 0.4)); g.stroke(); }
  }
}

// -- the poster ------------------------------------------------------------------------------------
const rock = (t) => {
  const b = Math.abs(Math.sin(t * Math.PI)) * 2, s = Math.sin(t * Math.PI * 2) * 3;
  return { hip: [0, -39 + b], neck: [-3, -69 + b], head: [-3, -83 + b], fa: [-13, -2], fb: [15, -2], ha: [31, -56 + b], hb: [11 + s * 0.4, -44 + b + s] };
};
function drawPoster(t) {
  const [g, w, h] = fit($('poster'));
  const s = Math.min(h / 214, w / 215), x = w / 2 - 4 * s, y = h - 27 * s;
  rays(g, w / 2, h * 0.66, Math.hypot(w, h), 16, t * 0.02, '#ff89a5');
  g.fillStyle = C.yellow; g.beginPath(); g.arc(w / 2, h * 0.68, h * 0.35, 0, 7); g.fill();
  const hop = Math.abs(Math.sin(t * Math.PI)) * 4;
  const k = Math.sin(t * Math.PI * 2);
  person(g, x - 62 * s, y - hop * s, s * 1.35, { hip: [0, -39], neck: [1, -69], head: [3, -86], fa: [-6, -2], fb: [8, -2], ha: [20, -86 + k * 4], hb: [-22, -88 - k * 4] }, BIG, { t });
  drum(g, x + 70 * s, y, s * 0.8);
  person(g, x + 88 * s, y + 1, s * 1.35, { hip: [0, -39], neck: [2, -68], head: [4, -87], fa: [-6, -2], fb: [6, -2], ha: [26, -52 - Math.max(0, k) * 22], hb: [28, -52 - Math.max(0, -k) * 22] }, LITTLE, { flip: true, t });
  const p = rock(t);
  person(g, x, y, s * 1.42, p, DAD, { t });
  guitar(g, x + 9 * s, y - 60 * s + Math.abs(Math.sin(t * Math.PI)) * 2.8 * s, s * 1.3, -0.42);
  g.strokeStyle = C.ink; g.lineWidth = 13; g.lineCap = 'round';
  crowd(g, w, h, t, 1, C.ink);
}

// -- home --------------------------------------------------------------------------------------------
const PICKS = {
  minutes: [[8, '8 min'], [15, '15 min'], [25, '25 min']],
  place: [['gym', 'Gym'], ['home', 'Living room'], ['girls', 'With the girls']],
  knee: [[0, 'Good'], [1, 'Grumbly'], [2, 'Angry']],
};
const KNEE_NOTE = ['', 'Keeping it gentle: no squats today.', 'Arms, core and easy hips only. If it\'s swollen, locking or giving way, skip this and get it seen.'];
const label = (m) => (plan.place === 'girls' && m.kids) || m.name;
const amount = (m, it) => (m.hold ? `${Math.round((it.reps * 240) / plan.bpm / 5) * 5} sec` : `${it.reps} reps`) + (it.kg ? `, ${it.kg} kg` : '');

function newPlan() {
  plan = makePlan({ ...state.prefs, knee, progress: state.progress, gigs: state.gigs, seed: Math.floor(Math.random() * 1e6) });
}
function renderPicks() {
  const now = { ...state.prefs, knee };
  for (const [key, options] of Object.entries(PICKS)) {
    const shown = options.filter(([v]) => !(key === 'minutes' && v === 25 && state.prefs.place === 'girls'));
    $(key).innerHTML = shown.map(([v, text]) => `<label><input type="radio" name="${key}" id="${key}-${v}" value="${v}" ${String(now[key]) === String(v) ? 'checked' : ''}>${text}</label>`).join('');
  }
  $('kneenote').textContent = KNEE_NOTE[knee];
}
function renderList() {
  $('list').innerHTML = plan.items.map((it, i) => {
    const m = byId[it.id];
    return `<li><canvas data-id="${it.id}"></canvas><span><b>${esc(label(m))}</b><small>${it.sets} &times; ${amount(m, it)}</small></span>${swapFor(plan, i) ? `<button class="quiet" data-swap="${i}" aria-label="Swap ${esc(label(m))}">Swap</button>` : ''}</li>`;
  }).join('');
  $('play').textContent = `Start the gig (${Math.round(seconds(plan) / 60)} min)`;
  drawThumbs(0);
}
function drawThumbs(t) {
  for (const cv of $('list').querySelectorAll('canvas')) {
    const [g, w, h] = fit(cv);
    exercise(g, w / 2, h - 5, 0.48, byId[cv.dataset.id], (t * 1.5) % 4, t * 1.5, { t, props: false });
  }
}
function renderShelf() {
  const n = state.gigs.length, next = copy.nextFame(n);
  $('fame').textContent = copy.fame(n)[1];
  $('welcome').textContent = copy.say(copy.welcome(n, n ? daysSince(state.gigs.at(-1).date) : 0, thisWeek(state.gigs)));
  $('shelfnote').textContent = !n ? 'Empty, for now. Every workout you finish becomes a record here.'
    : `${copy.fame(n)[2]}${next ? ` ${next[0] - n} more ${next[0] - n === 1 ? 'gig' : 'gigs'} to "${next[1]}".` : ''}`;
  $('records').innerHTML = [...state.gigs].reverse().map((r) => `<button data-play="${r.seed}" aria-label="Play ${esc(r.title)}">${cover(r.seed)}<b>${esc(r.title)}</b><small>${esc(new Date(r.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))}, ${Number(r.reps) || 0} reps</small></button>`).join('');
  const sum = (k) => state.gigs.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  $('stats').innerHTML = n ? [[n, n === 1 ? 'gig' : 'gigs'], [sum('reps').toLocaleString(), 'reps'], [Math.round(sum('seconds') / 60).toLocaleString(), 'min on stage']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('') : '';
}
function renderSettings() {
  $('voice').checked = state.voice;
  $('mild').checked = state.mild;
  $('big').value = state.names.big;
  $('little').value = state.names.little;
  $('backup').value = JSON.stringify(state);
}
function renderHome() { newPlan(); renderPicks(); renderList(); renderShelf(); renderSettings(); }
const keep = () => { save(state); copy.configure(state); $('backup').value = JSON.stringify(state); };

$('picks').addEventListener('submit', (e) => e.preventDefault());
$('picks').addEventListener('change', ({ target: { name, value } }) => {
  if (name === 'knee') knee = +value;
  else state.prefs[name] = name === 'minutes' ? +value : value;
  if (state.prefs.place === 'girls' && state.prefs.minutes > 15) state.prefs.minutes = 15;
  keep(); newPlan(); renderPicks(); renderList();
  $(`${name}-${value}`)?.focus();
});
$('shuffle').onclick = () => { newPlan(); renderList(); };
$('list').onclick = (e) => {
  const i = e.target.dataset.swap;
  if (i === undefined) return;
  const s = swapFor(plan, +i, { progress: state.progress });
  if (s) plan.items[i] = s;
  renderList();
  $('list').querySelector(`[data-swap="${i}"]`)?.focus();
};
for (const id of ['voice', 'mild']) $(id).onchange = (e) => { state[id] = e.target.checked; keep(); renderShelf(); };
for (const id of ['big', 'little']) $(id).onchange = (e) => { state.names[id] = e.target.value.trim() || { big: 'Big One', little: 'Little One' }[id]; e.target.value = state.names[id]; keep(); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('backup').value); $('settingsnote').textContent = 'Copied.'; } catch { $('backup').select(); $('settingsnote').textContent = 'Couldn\'t copy by itself. The text is selected, copy it by hand.'; }
};
$('restore').onclick = () => {
  let next;
  try { next = JSON.parse($('backup').value); } catch { next = null; }
  if (!next || !Array.isArray(next.gigs)) { $('settingsnote').textContent = 'That doesn\'t look like a Dad Band backup.'; return; }
  state = clean(next);
  keep(); renderHome();
  $('settingsnote').textContent = `Restored. ${state.gigs.length} records on the shelf.`;
};

// -- playing a record ----------------------------------------------------------------------------------
let deck = null;
function stopDeck() {
  if (!deck) return;
  const { band: b, timer } = deck;
  clearInterval(timer);
  b.master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  setTimeout(() => b.master.disconnect(), 400);
  deck = null;
  document.querySelectorAll('#records .on').forEach((x) => x.classList.remove('on'));
  $('listen').textContent = 'Play my song';
}
async function playRecord(r) {
  const same = deck?.seed === r.seed;
  await wake();
  stopDeck();
  if (same) return false;
  const b = new Band(ctx), song = compose(r.seed), bars = arrangement(r.layers), len = 240 / r.bpm, t0 = ctx.currentTime + 0.1;
  let i = 0;
  const timer = setInterval(() => {
    while (i < bars.length && t0 + i * len < ctx.currentTime + 0.3) { b.bar(bars[i], song, i, t0 + i * len, r.bpm); i++; }
    if (i === bars.length) { i++; b.crash(t0 + bars.length * len); b.chord(song, 0).forEach((n) => b.keys(n + 12, t0 + bars.length * len, 2.5)); }
    if (ctx.currentTime > t0 + bars.length * len + 2.5) stopDeck();
  }, 60);
  deck = { seed: r.seed, band: b, timer };
  return true;
}
$('records').onclick = async (e) => {
  const el = e.target.closest('[data-play]');
  const r = el && state.gigs.find((x) => x.seed === +el.dataset.play);
  if (r && await playRecord(r)) el.classList.add('on');
};

// -- the show --------------------------------------------------------------------------------------------
let gig = null;
let lock = null;
const screenOn = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* their screen, their rules */ } };
const buzz = (p) => { try { if (!still.matches) navigator.vibrate?.(p); } catch { /* iPhones don't */ } };
const go = (id) => { for (const s of ['home', 'show', 'encore']) $(s).hidden = s !== id; scrollTo(0, 0); };

$('play').onclick = async () => {
  stopDeck();
  const ready = wake();
  coach.unlock();
  go('show');
  gig = {
    session: new Session(plan), song: compose(plan.seed), queue: [], now: null, n: 0, total: 0,
    next: null, began: Date.now(), hype: 0.2, flash: 0, bits: [], feels: {}, last: null, paused: false,
  };
  $('paused').hidden = true;
  $('feel').hidden = true;
  $('band').innerHTML = BAND.slice(0, plan.items.length + 1).map((b) => `<span data-b="${b}">${copy.INSTRUMENT[b]}</span>`).join('');
  screenOn();
  await ready;
  if (gig) { gig.next = ctx.currentTime + 0.15; gig.timer = setInterval(schedule, 30); schedule(); }
};

/** Runs slightly ahead of the ear: writes the next bar just before it is needed. */
function schedule() {
  if (!gig || gig.paused || gig.over) return;
  const { bpm } = gig.session.plan, len = 240 / bpm;
  if (gig.next < ctx.currentTime - len) gig.next = ctx.currentTime + 0.1; // the phone dozed off
  while (gig && !gig.over && gig.next < ctx.currentTime + 0.18) {
    const info = gig.session.tick();
    band.bar(info, gig.song, gig.n, gig.next, bpm);
    if (info.type === 'done') { band.cheer(gig.next, 5); gig.over = true; }
    gig.queue.push({ ...info, t: gig.next, n: gig.n++ });
    gig.next += len;
  }
}

const mildNow = () => state.mild || plan.place === 'girls';
const line = (list) => copy.say(any(list), mildNow());
const NUMBERS = { 2: 'Two', 3: 'Three' };

function onBar(b) { // a new bar has just become audible
  const s = b.step, m = byId[s.id], kids = plan.place === 'girls', wasType = gig.now?.type;
  gig.now = b;
  const cue = (kids && m?.kidsCue) || m?.cue || '';
  $('bar').firstChild.style.width = `${b.progress * 100}%`;
  for (const el of $('band').children) { el.className = el.dataset.b === b.solo ? 'you' : b.layers.includes(el.dataset.b) ? 'in' : ''; }

  if (b.joined) {
    burst(70);
    gig.flash = gig.hype = 1;
    buzz([40, 60, 120]);
    gig.shout = { text: copy.JOINED[b.joined], until: ctx.currentTime + 3 };
    if (b.joined !== 'drums') band.cheer(b.t, 2.2);
  }
  if (b.type === 'set' || b.type === 'warm') { gig.hype = Math.min(1, gig.hype + 0.08); if (b.type === 'set') buzz(18); }

  const fresh = b.bar === 0 && b.type !== 'count';
  if (fresh) {
    $('what').textContent = { cool: 'Slow it down', done: '' }[s.type] ?? label(m);
    $('cue').textContent = s.type === 'cool' ? copy.COOL : cue;
    $('ow').style.visibility = s.item < 0 ? 'hidden' : '';
    $('next').disabled = false;
    $('next').textContent = { ready: 'I\'m ready', warm: 'Skip warm-up', set: 'Done early', rest: 'Skip rest', cool: 'Skip', done: '' }[s.type];
    const resting = s.type === 'rest' || (s.type === 'ready' && s.item > 0 && gig.last);
    $('feel').hidden = !resting;
    if (resting) for (const x of $('feel').querySelectorAll('button')) x.classList.toggle('on', gig.feels[gig.last] === x.dataset.feel);
  }
  if (b.type === 'ready' && fresh) {
    const it = plan2()[s.item];
    if (gig.last && wasType === 'set') coach.say(line(copy.SET_DONE));
    coach.say(`${s.item < 0 ? 'Warm up' : 'Next'}: ${label(m)}. ${it ? `${m.hold ? '' : `${it.reps} reps${it.kg ? `, ${it.kg} kilos` : ''}. `}` : ''}${cue}`);
  }
  if (b.type === 'rest' && fresh) {
    const l = line(kids ? copy.KIDS_REST : copy.REST);
    $('cue').textContent = l;
    coach.say(`${line(copy.SET_DONE)} ${l}`);
  }
  if (b.type === 'count') coach.say(kids ? 'Ready? Steady?' : 'Here we go.', { urgent: true });
  if (b.type === 'set') {
    gig.last = s.id;
    const left = s.reps - b.bar, half = Math.floor(s.reps / 2);
    if (m.sides && b.bar === half) { coach.say(copy.SWITCH, { urgent: true }); $('cue').textContent = copy.SWITCH; } else if (left === 1) coach.say(line(copy.LAST));
    else if (NUMBERS[left] && !m.hold) coach.say(`${NUMBERS[left]} more.`);
    else if (b.bar === half && s.reps >= 8) coach.say(line(copy.HALFWAY));
  }
  if (b.type === 'cool' && fresh) coach.say(copy.COOL);
  if (b.type === 'done') finish();
}
const plan2 = () => gig.session.plan.items;

$('next').onclick = () => { // everything lands on the beat, so show that the tap was heard
  if (!gig?.now) return;
  gig.session.skip(gig.now.step);
  $('next').disabled = true;
  $('next').textContent = 'On the beat...';
};
$('ow').onclick = () => {
  const s = gig?.session.spare(state.progress);
  if (!s) return;
  gig.last = null;
  gig.shout = { text: 'Noted. Legs are off the menu.', until: ctx.currentTime + 4 };
  coach.say(`No problem. Legs are done for today. ${byId[s.id].name} instead.`, { urgent: true });
};
$('feel').onclick = (e) => {
  const f = e.target.dataset.feel;
  if (!f || !gig.last) return;
  gig.feels[gig.last] = f;
  for (const x of $('feel').querySelectorAll('button')) x.classList.toggle('on', x === e.target);
  buzz(12);
};
function pause() {
  if (!gig || gig.paused || gig.over) return;
  gig.paused = true;
  coach.hush();
  ctx.suspend();
  $('paused').hidden = false;
  $('resume').focus();
}
async function resume() {
  await ctx.resume();
  if (!gig) return;
  gig.paused = false;
  $('paused').hidden = true;
  screenOn();
}
$('pause').onclick = $('quit').onclick = pause;
$('resume').onclick = resume;
$('leave').onclick = async () => {
  await ctx.resume();
  // whatever is still ringing belongs to a gig that is over
  band.master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  band = new Band(ctx);
  coach.band = band;
  $('paused').hidden = true;
  if (gig.session.reps) finish();
  else { endShow(); go('home'); renderHome(); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('keydown', (e) => { if (!$('show').hidden && e.key === 'Escape') (gig?.paused ? resume() : pause()); });

function burst(n) {
  if (still.matches) return;
  for (let i = 0; i < n; i++) gig.bits.push({ x: 0.5, y: 0.45, vx: (Math.random() - 0.5) * 1.3, vy: -Math.random() * 1.1, c: any([C.pink, C.yellow, C.teal, C.white]), life: 1.6, s: 4 + Math.random() * 6 });
}
function drawBits(g, w, h, bits, dt) {
  for (const b of bits) { b.life -= dt; b.vy += 1.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.fillStyle = b.c; g.save(); g.translate(b.x * w, b.y * h); g.rotate(b.life * 7); g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); g.restore(); }
  return bits.filter((b) => b.life > 0);
}

function drawShow(dt, t) {
  const [g, w, h] = fit($('stage'));
  const b = gig.now;
  if (!b) return;
  const spb = 60 / gig.session.plan.bpm;
  const beat = Math.max(0, Math.min(3.999, (ctx.currentTime - (ctx.outputLatency || 0) - b.t) / spb));
  const s = b.step, m = byId[s.id], total = b.bar * 4 + beat, working = b.type === 'set' || b.type === 'warm';
  gig.hype = Math.max(working ? 0.35 : 0.12, gig.hype - dt * 0.15);
  gig.flash = Math.max(0, gig.flash - dt * 1.6);

  // lights
  const floor = h - 40, cx = w / 2, pulse = working ? Math.max(0, 1 - (beat % 1) * 2.2) : 0;
  const beams = b.layers.length + (working ? 1 : 0);
  for (let i = 0; i < beams; i++) {
    const a = Math.sin(t * 0.5 + i * 2.1) * 0.28, x0 = ((i + 0.5) / beams) * w;
    g.globalAlpha = b.muffled ? 0.08 : 0.15 + pulse * 0.1;
    g.fillStyle = [C.pink, C.yellow, C.teal, '#8a7bff', '#ff9d5c', C.white, C.pink][i];
    g.beginPath(); g.moveTo(x0 - 5, -10); g.lineTo(x0 + 5, -10); g.lineTo(x0 + a * h + 62, floor); g.lineTo(x0 + a * h - 62, floor); g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = C.plum; g.fillRect(0, floor - 8, w, h);
  g.fillStyle = gig.flash > 0 ? C.yellow : working ? C.pink : '#6b3490';
  g.beginPath(); g.ellipse(cx, floor + 4, Math.min(w * 0.42, 210) * (1 + pulse * 0.03), 19, 0, 0, 7); g.fill();

  const digits = parseFloat(getComputedStyle($('count')).fontSize) * 0.9 + 30; // keep clear of the number
  const scale = Math.max(0.9, Math.min((h - 40 - digits) / (m?.prop === 'pulldown' ? 122 : 100), w / 172, 3.4));
  if (b.type === 'cool') { // the breathing circle is the whole show
    const k = breath(total), R = Math.min(w, h) * (0.12 + 0.2 * k);
    g.fillStyle = C.teal; g.globalAlpha = 0.3; g.beginPath(); g.arc(cx, h * 0.42, R * 1.2, 0, 7); g.fill();
    g.globalAlpha = 1; g.beginPath(); g.arc(cx, h * 0.42, R, 0, 7); g.fill();
  }
  const shown = b.type === 'cool' ? byId.breathe : m;
  if (shown && b.type !== 'done') {
    const live = working || b.type === 'cool' || b.type === 'ready' || b.type === 'rest' || b.type === 'count';
    const q = b.type === 'rest' ? 0 : beat;
    const move = b.type === 'rest' ? { ...shown, loop: shown.loop && 'breathe' } : shown;
    if (plan.place === 'girls' && b.type !== 'cool') {
      const o = { t, props: false }, hop = working ? Math.abs(Math.sin(total * Math.PI / 2)) * 9 : 0;
      exercise(g, cx - w * 0.31, floor - 4 - hop, scale * 1.0, byId.march, q, total, { ...o, who: BIG });
      exercise(g, cx + w * 0.33, floor - 2 - (hop ? 9 - hop : 0), scale * 1.0, byId.march, q, total + 1, { ...o, who: LITTLE, flip: true });
    }
    exercise(g, cx + (shown.prop === 'mat' && b.type !== 'cool' ? 6 * scale : 0), floor, b.type === 'cool' ? Math.min(scale, 1.5) : scale * (plan.place === 'girls' ? 0.8 : 1), move, live ? q : 0, live && b.type !== 'rest' ? total : t, { t, sweat: b.type === 'rest' ? 1 : s.last ? 0.8 : 0, smile: !(b.type === 'set' && s.reps - b.bar <= 2) });
  }
  crowd(g, w, h + 12, t, gig.hype, '#170720', 0.8);
  gig.bits = drawBits(g, w, h, gig.bits, dt);

  // the big number
  let num = '', sub = '';
  if (b.type === 'set') {
    if (m.hold) { num = Math.max(1, Math.ceil((s.reps - b.bar - beat / 4) * spb * 4)); sub = 'seconds'; } else { num = b.bar + 1; sub = `of ${s.reps}${m.sides ? (b.bar < Math.floor(s.reps / 2) ? ', side one' : ', side two') : ''}`; }
    if (s.sets > 1) sub += `. Set ${s.set} of ${s.sets}`;
  } else if (b.type === 'count') num = 4 - Math.floor(beat) || 1;
  else if (b.type === 'rest') { num = Math.ceil((s.bars - b.bar - beat / 4) * spb * 4); sub = 'rest'; }
  else if (b.type === 'warm') { num = Math.ceil((s.bars - b.bar - beat / 4) * spb * 4); sub = 'warm-up'; }
  else if (b.type === 'ready' && s.item >= 0 && !m.kit) sub = 'Starting in a moment';
  if (gig.shout && ctx.currentTime < gig.shout.until) sub = gig.shout.text;
  if (b.type === 'cool') {
    const now = total % 16 < 6 ? 'Breathe in' : 'Breathe out';
    if ($('what').textContent !== now) $('what').textContent = now;
  }
  const html = `${num}<small>${esc(sub)}</small>`;
  if (html !== gig.html) { gig.html = html; $('count').innerHTML = html; }
  $('count').style.transform = still.matches || !working || b.type === 'warm' ? '' : `scale(${1 + 0.09 * Math.max(0, 1 - beat * 3)})`;
  const sec = Math.floor((Date.now() - gig.began) / 1000);
  $('clock').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function endShow() {
  clearInterval(gig?.timer);
  gig = null;
  coach.hush();
  lock?.release?.().catch(() => {});
  lock = null;
}

// -- the encore --------------------------------------------------------------------------------------------
let record = null;
let confetti = [];
function finish() {
  const s = gig.session, done = Object.keys(s.done);
  const layers = s.layers.length ? s.layers : ['drums'];
  for (const id of done) if (gig.feels[id]) state.progress = adapt(byId[id], state.progress, gig.feels[id]);
    else if (!state.progress[id]) state.progress[id] = target(byId[id], state.progress);
  const best = done.sort((a, b) => s.done[b] - s.done[a])[0];
  const used = new Set(state.gigs.map((g) => g.title));
  const titles = copy.SONGS[best] || ['Untitled Dad Jam'];
  const title = copy.say(titles.find((x) => !used.has(x)) || any(titles) + any(copy.REMIX), mildNow());
  const before = copy.fame(state.gigs.length)[1];
  record = {
    date: new Date().toISOString(), title, seed: plan.seed, bpm: plan.bpm, layers, moves: done, reps: s.reps,
    seconds: Math.round((Date.now() - gig.began) / 1000), place: plan.place, knee: plan.knee,
  };
  state.gigs.push(record);
  keep();
  const kept = save(state);
  endShow();
  go('encore');
  $('cheers').textContent = line(copy.END);
  $('sleeve').innerHTML = cover(record.seed);
  $('song').textContent = title;
  $('credits').textContent = `${record.reps} reps, ${Math.max(1, Math.round(record.seconds / 60))} min, ${layers.length} instruments. All of them you.${kept ? '' : ' (This browser wouldn\'t save it, sorry.)'}`;
  const now = copy.fame(state.gigs.length);
  $('promo').textContent = now[1] !== before ? `New status: ${now[1]}. ${now[2]}` : '';
  $('keep').hidden = embedded;
  confetti = [];
  if (!still.matches) for (let i = 0; i < 130; i++) confetti.push({ x: Math.random(), y: -Math.random() * 0.9, vx: 0, vy: 0.12, c: any([C.pink, C.ink, C.teal, C.white]), life: 6, s: 6 + Math.random() * 8 });
  buzz([60, 60, 60, 60, 200]);
  navigator.storage?.persist?.().catch(() => {});
}
$('listen').onclick = async () => { if (await playRecord(record)) $('listen').textContent = 'Stop'; };
$('home2').onclick = () => { stopDeck(); go('home'); renderHome(); };
$('keep').onclick = async (e) => {
  const b = e.target;
  b.disabled = true;
  b.textContent = 'Mixing it down...';
  try {
    const file = new File([await renderWav(record)], `${record.title.replace(/[^\w ]+/g, '')}.wav`, { type: 'audio/wav' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: record.title });
    else {
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 9000);
    }
  } catch (err) { if (err.name !== 'AbortError') $('credits').textContent = 'Couldn\'t export the audio on this browser.'; }
  b.disabled = false;
  b.textContent = 'Save as audio';
};

// -- one loop to draw them all ----------------------------------------------------------------------------
let lastT = 0;
function frame(ms) {
  requestAnimationFrame(frame);
  const t = ms / 1000, dt = Math.min(0.05, t - lastT);
  lastT = t;
  if (!$('home').hidden) {
    const q = still.matches ? 0 : t;
    if (scrollY < $('poster').clientHeight) drawPoster(q);
    if (!still.matches) drawThumbs(t);
  } else if (!$('show').hidden && gig) {
    while (gig?.queue.length && gig.queue[0].t <= ctx.currentTime) onBar(gig.queue.shift());
    if (gig && !gig.paused) drawShow(dt, t);
  } else if (!$('encore').hidden) {
    const [g, w, h] = fit($('party'));
    confetti = drawBits(g, w, h, confetti, dt * 0.35);
  }
}
renderHome();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && !embedded) navigator.serviceWorker.register('sw.js').catch(() => { /* still works, just not offline */ });
