import { aboutKcal, calories, validWeight } from './calories.js';
import { AREAS, byId } from './moves.js';
import { makePlan, swapFor, toppedUp, SWITCH_BARS } from './plan.js';
import { amend, bank, cameTrue, forecast, heatAt, heatOf, holdSeconds, journey, lastGig, proof, reading, recap, room, roomAt, itsSets, setsOf, suggest } from './progress.js';
import { BAND, Clock, Roadie, Session } from './session.js';
import { arrangement, Band, compose, renderWav } from './music.js';
import { BIG, C, DAD, guitar, LITTLE, person } from './draw.js';
import { exercise, fitted, VIEWS } from './figure.js';
import { breath } from './poses.js';
import { Coach, instruction, loadVoice, moveName } from './coach.js';
import { cover } from './cover.js';
import * as copy from './copy.js';
import { restoreBackup, dropDraft, load, save, saveDraft, takeDraft } from './store.js';
import { Account, connect } from './account.js';
import { Nudges } from './nudges.js';
import { ADDRESS, Claude } from './claude.js';
import { isOuting, KM, makeOuting, MINUTES, problem, spokenOuting } from './outings.js';
import { gigId, mergeGigs, same } from './sync.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.codePointAt(0)};`);
const any = (a) => a[Math.floor(Math.random() * a.length)];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const embedded = window.self !== window.top; // a preview frame: no installs or downloads there

let state = load();
let knee = 0; // asked fresh every time: knees change their minds
let focus = []; // the areas to work on, asked fresh like the knee. Empty means whole body
let plan;
copy.configure(state);

// -- audio, created on the first tap because browsers insist ---------------------------------
let ctx, band, coach;
function wake() {
  if (!ctx) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iPhones */ }
    ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    band = new Band(ctx);
    coach = new Coach(band);
    coach.show = (text) => { if (gig?.now?.type === 'set') gig.shout = { text, until: ctx.currentTime + 2 }; }; // between sets the words are on screen already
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
const SKY = ['#2b1a66', '#6a2c8f', '#c93a7c', '#ff6b5e', '#ff9a3d'], RAY = ['#38237c', '#7f38a3', '#dd5090', '#ff8272', '#ffb052'];
const SUN = ['#ff7a59', '#ff8f4f', '#ffae3b', '#ffcb2e', '#ffe45c'], STAGE = ['#432064', '#7b2d70', '#c2496a'];
const rgb = (h) => [1, 3, 5].map((i) => Number.parseInt(h.slice(i, i + 2), 16));
const ramp = (list, k) => { const n = (list.length - 1) * Math.min(0.9999, Math.max(0, k)), i = Math.floor(n), a = rgb(list[i]), b = rgb(list[i + 1]); return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * (n - i)))})`; };
const warmth = (r) => { const k = (r.degrees - 20) / 80; return r.venue ? 0.3 + 0.7 * k : k; }; // a new room never looks cold
let glow = null, aim = 0; // how hot the picture is, and how hot it is heading

function drawPoster(t) {
  const [g, w, h] = fit($('poster'));
  if (!w) return;
  glow = glow === null || still.matches ? aim : glow + (aim - glow) * 0.05;
  const k = glow, panel = $('heat').offsetHeight, fl = h - panel - 42;
  const s = Math.max(0.4, Math.min(w / 222, (fl - 72) / 146, 2.6)), cx = w / 2 - 6 * s, sy = fl - (34 + 52 * k) * s;
  g.fillStyle = ramp(SKY, k); g.fillRect(0, 0, w, h);
  rays(g, cx, sy, Math.hypot(w, h), 16, t * 0.03, ramp(RAY, k));
  const disc = (r, a) => { g.globalAlpha = a; g.fillStyle = ramp(SUN, k); g.beginPath(); g.arc(cx, sy, r * s, 0, 7); g.fill(); g.globalAlpha = 1; };
  disc(74 + 22 * k, 0.28); disc(58 + 20 * k, 1);
  for (let i = 0; i < 6 + 44 * k; i++) { // sparks
    const q = (t * (0.05 + 0.09 * ((i * 0.37) % 1)) + i * 0.29) % 1;
    g.globalAlpha = (1 - q) * 0.9; g.fillStyle = i % 3 ? C.yellow : C.white;
    g.beginPath(); g.arc(((i * 0.618) % 1) * w + Math.sin(t + i) * 6, fl - q * fl * 0.95, 1.4 + (i % 3) * 0.9, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = ramp(STAGE, k); g.fillRect(0, fl - 2, w, h);
  const b = Math.abs(Math.sin(t * Math.PI * 0.9)) * 1.6, m = Math.sin(t * Math.PI * 1.8), D = s * 1.5, X = cx + 2 * s;
  person(g, cx - 66 * s, fl, s * 2.06, { hip: [0, -39], neck: [2, -69], head: [3, -86], fa: [-7, -2], fb: [8, -2], ha: [-12, -46], ea: 1, hb: [17, -101 - m * 3], eb: 1 }, BIG, { t });
  person(g, cx + 68 * s, fl, s * 2.02, { hip: [0, -39], neck: [2, -68], head: [3, -87], fa: [-6, -2], fb: [7, -2], ha: [20, -94 + m * 3], hb: [-16, -95 - m * 3], eb: 1 }, LITTLE, { flip: true, t });
  guitar(g, X + 45 * D, fl - (122 - b) * D, D * 0.9, Math.PI - 0.9 + m * 0.03);
  person(g, X, fl, D, { hip: [0, -39 + b], neck: [1, -70 + b], head: [1.6, -85 + b], fa: [-15, -2], fb: [16, -2], ha: [-14, -44 + b], ea: 1, hb: [23, -95 + b], eb: 1 }, DAD, { t });
  g.fillStyle = g.strokeStyle = '#170720'; g.lineWidth = 5; g.lineCap = 'round';
  for (let i = 0, n = Math.round((5 + k * 46) * Math.max(1, w / 420)); i < n; i++) { // the crowd grows with you
    const x = ((i * 0.618 + 0.07) % 1) * w, z = 8 + (i % 4), y = fl + 24 + ((i * 7) % 14) - Math.abs(Math.sin(t * 2 + i * 1.7)) * 5 * (0.3 + k);
    g.beginPath(); g.arc(x, y, z, 0, 7); g.fill(); g.beginPath(); g.roundRect(x - z * 1.4, y + z * 0.7, z * 2.8, 200, 8); g.fill();
    if (i % 3 !== 1) { g.beginPath(); g.moveTo(x + z, y + z); g.lineTo(x + z + 3 + Math.sin(t * 2 + i) * 3, y - z - 9 - 6 * k); g.stroke(); }
  }
}

// -- home --------------------------------------------------------------------------------------------
const PICKS = {
  minutes: [[8, '8 min'], [15, '15 min'], [25, '25 min']],
  place: [['gym', 'Gym'], ['home', 'Living room'], ['girls', 'With the girls']],
  knee: [[0, 'Good'], [1, 'Grumbly'], [2, 'Angry']],
};
const KNEE_NOTE = ['', 'Keeping it gentle: no squats today.', 'Arms, core and easy hips only. If it\'s swollen, locking or giving way, skip this and get it seen.'];
const label = (m) => (plan.place === 'girls' && m.kids) || m.name;
const amount = (m, it) => (m.hold ? `${holdSeconds(it.reps, plan.bpm)} sec` : `${it.reps} reps${m.sides ? ' each side' : ''}`) + (it.kg ? `, ${it.kg} kg${m.pair ? ' each hand' : ''}` : '');

const shown = (degrees) => Math.floor(degrees + 0.05); // 99.6 is not boiling yet
const span = (r) => `${Math.max(3, (r.degrees - 20) / 0.8)}%`;
const feat = (m, x, bpm) => (m.hold ? `${holdSeconds(x.reps, bpm)} seconds` : `${x.reps} reps${m.sides ? ' each side' : ''}`) + (x.kg ? ` at ${x.kg} kg` : '');

function newPlan() {
  plan = makePlan({ ...state.prefs, knee, focus, progress: state.progress, gigs: state.gigs, seed: Math.floor(Math.random() * 1e6) });
}
function renderPicks() {
  const now = { ...state.prefs, knee };
  const tip = suggest({ gigs: state.gigs, knee, place: state.prefs.place });
  $('why').textContent = tip.why;
  for (const [key, options] of Object.entries(PICKS)) {
    $(key).innerHTML = options.map(([v, text]) => `<label><input type="radio" name="${key}" id="${key}-${v}" value="${v}" ${String(now[key]) === String(v) ? 'checked' : ''}><span>${text}${key === 'minutes' && v === tip.minutes ? '<small class="tag">good pick</small>' : ''}</span></label>`).join('');
  }
  $('focus').innerHTML = [['body', 'Whole body'], ...AREAS.map((a) => [a, a[0].toUpperCase() + a.slice(1)])]
    .map(([v, text]) => `<label><input type="checkbox" name="focus" id="focus-${v}" value="${v}" ${(v === 'body' ? !focus.length : focus.includes(v)) ? 'checked' : ''}><span>${text}</span></label>`).join('');
  $('kneenote').textContent = KNEE_NOTE[knee];
}
/** Whole body stands alone: picking it clears the areas, and picking an area clears it. All six areas is just whole body. */
function pickFocus(value, on) {
  focus = value === 'body' ? [] : AREAS.filter((a) => (a === value ? on : focus.includes(a)));
  if (focus.length === AREAS.length) focus = [];
}
function renderList() {
  $('focusnote').textContent = toppedUp(plan) ? 'Not enough moves for that here today, so I topped it up with something else.' : '';
  $('list').innerHTML = plan.items.map((it, i) => {
    const m = byId[it.id];
    return `<li><canvas data-id="${it.id}"></canvas><span><b>${esc(label(m))}</b><small>${it.sets} &times; ${esc(amount(m, it))}</small></span>${swapFor(plan, i) ? `<button class="quiet" data-swap="${i}" aria-label="Swap ${esc(label(m))}">Swap</button>` : ''}</li>`;
  }).join('');
  drawThumbs(0);
}
function drawThumbs(t) {
  if (!$('setlist').open) return;
  for (const cv of $('list').querySelectorAll('canvas')) {
    const [g, w, h] = fit(cv);
    fitted(g, { x: 1, y: 1, w: w - 2, h: h - 3 }, byId[cv.dataset.id], (t * 1.5) % 4, t * 1.5, { t });
  }
}
const climb = (m, { from, to }) => (to.kg > from.kg ? `${from.kg} \u2192 ${to.kg} kg` : m.hold ? `${feat(m, { reps: from.reps }, 94)} \u2192 ${feat(m, { reps: to.reps }, 94)}` : `${from.reps} \u2192 ${to.reps} reps`);
let view = 'now'; // what the poster shows: today, four weeks from now, or the whole way here
let story = null; // the rewind, while it is running
const lines = (list) => { $('mood').innerHTML = list.filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(''); };
const dayOf = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
function showRoom(r, note = '') {
  aim = warmth(r);
  $('deg').textContent = `${shown(r.degrees)}\u00b0`;
  $('venue').textContent = r.name + note;
  $('gauge').style.width = span(r);
}
function renderHeat() {
  if (view === 'past' && !state.gigs.length) view = 'now';
  if (view !== 'past') story = null;
  $('back').hidden = !state.gigs.length;
  $('back').textContent = view === 'past' ? 'Back to today' : 'How far you\'ve come';
  $('peek').textContent = view === 'future' ? 'Back to today' : 'Four weeks from now';
  $('back').setAttribute('aria-pressed', view === 'past');
  $('peek').setAttribute('aria-pressed', view === 'future');
  $('home').classList.toggle('later', view !== 'now');
  $('home').classList.toggle('rewind', !!story);
  if (story) return; // the rewind is busy telling it
  if (view === 'past') renderPast();
  else if (view === 'future') {
    const f = forecast({ prefs: state.prefs, knee, progress: state.progress, gigs: state.gigs, seed: state.gigs.length + 1 }), m = f.best && byId[f.best.id];
    showRoom(f.room);
    lines([`${dayOf(f.date)}, at ${f.perWeek} gigs a week: about ${(Math.round(f.reps / 50) * 50).toLocaleString()} reps.`, m && `On track for: ${label(m)}, ${climb(m, f.best)}.`, f.body]);
  } else {
    const r = room(state.gigs);
    showRoom(r);
    lines([copy.say(copy.mood(r), mildNow())]);
  }
  if (still.matches) drawPoster(0);
}
function renderPast() {
  const j = journey(state.gigs), now = room(state.gigs), sold = now.soldOut.length;
  showRoom(now, ', today');
  if (j.gigs === 1) { lines([`This is your day one: ${dayOf(j.dates[0])}.`, 'Play one more gig and you can watch it grow.']); return; }
  lines([`${j.gigs} gigs and ${j.since.toLocaleString()} more reps since ${dayOf(j.dates[0])}.`,
    sold && `${now.soldOut.join(', ')}: sold out for good.`,
    ...j.climbs.slice(0, sold ? 1 : 2).map(({ id, from, to }) => { const m = byId[id]; return `${label(m)}: ${to.kg > from.kg ? `${from.kg} \u2192 ${to.kg} kg` : `${from.reps} \u2192 ${to.reps} ${m.hold ? 'seconds' : 'reps'}`}.`; })]);
}
/** Back to a cold, empty room, then through every gig until today. */
function rewind() {
  const j = journey(state.gigs);
  view = 'past';
  story = j.gigs > 1 && !still.matches ? { j, hold: 1.5, run: Math.min(7, 2 + j.gigs * 0.4) } : null;
  if (story) lines([`Day one was ${dayOf(j.dates[0])}. Watch the room.`]);
  renderHeat();
}
function tellStory(t) {
  if (!story) return;
  story.from ??= t;
  const { j, hold, run } = story, k = (t - story.from - hold) / run;
  if (k >= 1) { story = null; renderHeat(); return; }
  showRoom(roomAt(heatAt(j, k)), `, ${k <= 0 ? 'before day one' : dayOf(j.dates[Math.min(j.gigs - 1, Math.floor(k * j.gigs))])}`);
}
$('back').onclick = () => { if (view === 'past') { view = 'now'; renderHeat(); } else rewind(); };
$('peek').onclick = () => { view = view === 'future' ? 'now' : 'future'; renderHeat(); };

const nameIn = (r, id) => (r.place === 'girls' && byId[id].kids) || byId[id].name;
function whatYouDid(r, open) {
  const list = recap(r).map(({ id, text }) => `<li><div><b>${esc(nameIn(r, id))}</b>${text ? `<span>${esc(text)}</span>` : ''}</div>${text ? `<button data-fix="${id}" aria-label="Edit ${esc(nameIn(r, id))}">Edit</button>` : ''}</li>`).join('');
  return list && `<details data-gig="${gigId(r)}"${open ? ' open' : ''}><summary>What you did</summary><ul>${list}</ul></details>`;
}
const shelfDay = (r) => esc(new Date(r.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
/** The sleeve and what is written under it. A walk has no song, so there is nothing to press. */
function sleeve(r) {
  if (!isOuting(r)) return `<button data-play="${r.seed}" aria-label="Play ${esc(r.title)}">${cover(r.seed)}<b>${esc(r.title)}</b><small>${shelfDay(r)}, ${Number(r.reps) || 0} reps</small></button>`;
  const more = spokenOuting(r);
  return `<div class="out">${cover(r.seed)}<b>${esc(r.title)}</b><small>${copy.OUTINGS[r.kind].type}: ${shelfDay(r)}, ${Number(r.minutes) || 0} min</small>${more && `<small>${esc(more)}</small>`}</div>`;
}
/** What changes with the date: the quote, when you last played, and a gentle word about it. */
function renderToday() {
  if (state.voice) void loadVoice();
  $('quote').textContent = copy.quote(new Date(), state.prefs.place === 'girls');
  const last = lastGig(state.gigs);
  $('last').hidden = !last;
  if (!last) return;
  const ago = last.days === 0 ? 'today' : last.days === 1 ? 'yesterday' : `${last.days} days ago`;
  const date = new Date(last.date).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  $('last').innerHTML = `<b>Last gig: ${ago}${last.days ? ` (${esc(date)})` : ''}</b><span>${esc(copy.nudge(last))}</span>`;
}
function recordCalories(r) {
  const text = aboutKcal(calories(r, state.prefs.weightKg));
  return text ? `<small class="kcal">${text}</small>` : '';
}

function showCalories(id, r) {
  const box = $(id), text = aboutKcal(calories(r, state.prefs.weightKg));
  box.querySelector('span').textContent = text;
  box.querySelector('button').hidden = !!text || validWeight(state.prefs.weightKg) || !(r.seconds > 0);
  box.hidden = !text && box.querySelector('button').hidden;
}

function renderShelf() {
  $('shelfweight').hidden = validWeight(state.prefs.weightKg) || !state.gigs.some((g) => g.seconds > 0 && !validWeight(g.weightKg));
  const n = state.gigs.length, { soldOut, name } = room(state.gigs);
  $('shelfbtn').textContent = n ? `Records (${n})` : 'Records';
  $('shelfnote').textContent = !n ? 'Empty, for now. Every workout you finish becomes a record here.'
    : soldOut.length ? `Sold out for good: ${soldOut.join(', ')}. Now playing: ${name}.` : `Now playing: ${name}. It never cools down between gigs.`;
  const seen = [...$('records').querySelectorAll('details')], open = new Set(seen.filter((d) => d.open).map((d) => d.dataset.gig));
  const list = [...state.gigs].reverse(), newest = list.find((r) => !isOuting(r));
  $('records').innerHTML = list.map((r) => `<div>${sleeve(r)}${recordCalories(r)}${whatYouDid(r, open.has(gigId(r)) || (r === newest && !seen.some((d) => d.dataset.gig === gigId(r))))}<button data-drop="${gigId(r)}" aria-label="Delete ${esc(r.title)}">Delete</button></div>`).join('');
  const sum = (k) => state.gigs.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  $('stats').innerHTML = n ? [[n, n === 1 ? 'gig' : 'gigs'], [sum('reps').toLocaleString(), 'reps'], [Math.round(sum('seconds') / 60).toLocaleString(), 'min on stage']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('') : '';
}
function renderSettings() {
  $('weight').value = state.prefs.weightKg ?? '';
  $('voice').checked = state.voice;
  $('mild').checked = state.mild;
  $('big').value = state.names.big;
  $('little').value = state.names.little;
  $('backup').value = JSON.stringify(state);
}
function renderHome() { newPlan(); renderToday(); renderPicks(); renderList(); renderHeat(); renderShelf(); renderSettings(); }
const keep = () => { save(state); copy.configure(state); $('backup').value = JSON.stringify(state); syncSoon(); };

$('weight').onchange = ({ target }) => {
  const value = target.value.trim();
  const kg = value ? reading(value, { min: 0.01, max: 1000 }) : null;
  if (value && kg === null) {
    target.value = state.prefs.weightKg ?? '';
    $('weightnote').textContent = 'Enter a positive weight in kg up to 1,000, or leave it blank.';
    return;
  }
  state.prefs.weightKg = kg;
  target.value = kg ?? '';
  $('weightnote').textContent = 'New workouts save this weight. Older ones use your current weight.';
  keep();
  renderShelf();
  if (record) showCalories('creditskcal', record);
  if (rescued) showCalories('rescuedkcal', rescued);
};
for (const link of document.querySelectorAll('.setweight')) link.onclick = () => {
  if ($('shelf').open) $('shelf').close();
  document.querySelector('[data-open=settings]').click();
  $('weight').focus();
};

$('picks').addEventListener('submit', (e) => e.preventDefault());
$('picks').addEventListener('change', ({ target: { name, value, checked } }) => {
  if (name === 'knee') knee = +value;
  else if (name === 'focus') pickFocus(value, checked);
  else state.prefs[name] = name === 'minutes' ? +value : value;
  keep(); newPlan(); renderPicks(); renderList(); renderHeat(); renderToday();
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
for (const id of ['voice', 'mild']) $(id).onchange = (e) => { state[id] = e.target.checked; keep(); renderHeat(); renderToday(); };
for (const id of ['big', 'little']) $(id).onchange = (e) => { state.names[id] = e.target.value.trim() || { big: 'Big One', little: 'Little One' }[id]; e.target.value = state.names[id]; keep(); };
$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('backup').value); $('settingsnote').textContent = 'Copied.'; } catch { $('backup').select(); $('settingsnote').textContent = 'Couldn\'t copy by itself. The text is selected, copy it by hand.'; }
};
$('restore').onclick = () => {
  let next;
  try { next = JSON.parse($('backup').value); } catch { next = null; }
  if (!next || !Array.isArray(next.gigs)) { $('settingsnote').textContent = 'That doesn\'t look like a Dad Band backup.'; return; }
  state = restoreBackup(state, next); // adds, never replaces: some gigs here may not be uploaded yet
  keep(); renderHome();
  $('settingsnote').textContent = `Restored. ${state.gigs.length} records on the shelf.`;
};

// -- panels: one thing at a time ---
for (const b of document.querySelectorAll('[data-open]')) b.onclick = () => { $('shelfmsg').textContent = ''; $(b.dataset.open).showModal(); $(b.dataset.open).scrollTop = 0; drawThumbs(0); };
for (const d of document.querySelectorAll('dialog')) d.onclick = (e) => { if (e.target === d || e.target.closest('[data-close]')) d.close(); };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('close', () => { if (d.id === 'shelf') stopDeck(); catchUp(); });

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
const DROP = {
  ok: 'Deleted, along with the heat it added.',
  offline: 'No signal, so nothing was deleted. Try again when you\'re back online.',
  signin: 'Log in again first, in Backstage. Nothing was deleted.',
  unsure: 'The signal dropped halfway, so I can\'t tell if that worked. It will sort itself out when you\'re back online.',
};
async function dropRecord(r) {
  const last = state.gigs.length === 1;
  if (!confirm(`Delete "${r.title}" for good? It goes from your account and your other devices too.${last ? ' It\'s your only record, so your exercise targets start fresh as well.' : ''} This cannot be undone.`)) return;
  if (deck?.seed === r.seed) stopDeck();
  $('shelfmsg').textContent = 'Deleting...';
  const result = await account.remove(r);
  $('shelfmsg').textContent = DROP[result] ?? 'That didn\'t work, so nothing was deleted. Try again in a minute.';
  if (result === 'ok') { view = 'now'; keep(); renderHome(); }
  $('shelf').querySelector('[data-close]').focus();
}
$('records').onclick = async (e) => {
  const drop = e.target.closest('[data-drop]'), gone = drop && state.gigs.find((x) => gigId(x) === drop.dataset.drop);
  if (gone) { await dropRecord(gone); return; }
  const edit = e.target.closest('[data-fix]'), wrong = edit && state.gigs.find((x) => gigId(x) === edit.closest('details').dataset.gig);
  if (wrong) { openFix(wrong, edit.dataset.fix); return; }
  const el = e.target.closest('[data-play]');
  const r = el && state.gigs.find((x) => x.seed === +el.dataset.play);
  if (r && await playRecord(r)) el.classList.add('on');
};

// -- putting a saved gig right: nothing changes until you tap Save --------------------------------------
let fix = null;
const FIX = { reps: 'didreps', kg: 'didkg' };
function openFix(r, id) {
  const sets = setsOf(r, id), saved = itsSets(r, id);
  fix = { gig: gigId(r), id, sets: sets.map((s, source) => ({ ...s, source })), bestOnly: !saved.length || saved[0].bestOnly };
  $('fix-title').textContent = nameIn(r, id);
  renderFix();
  $('fix').showModal();
  $('fix').scrollTop = 0;
}
function repUnit(m) {
  if (m.hold) return 'seconds';
  return m.sides ? 'reps a side' : 'reps';
}
function renderFix() {
  const { sets, bestOnly } = fix, m = byId[fix.id];
  const weightNote = m.kg && sets.length > 1 ? 'A new weight carries on to the sets after it.' : '';
  $('fixnote').textContent = bestOnly ? 'This gig only kept your best set.' : weightNote;
  const step = (key, unit) => `<div class="step" data-key="${key}"><button type="button" data-by="-1" aria-label="Less">&minus;</button><label><input inputmode="${key === 'kg' ? 'decimal' : 'numeric'}" autocomplete="off" enterkeyhint="done"><span>${unit}</span></label><button type="button" data-by="1" aria-label="More">+</button></div>`;
  const weightUnit = m.pair ? 'kg a hand' : 'kg';
  const fields = step('reps', repUnit(m)) + (m.kg ? step('kg', weightUnit) : '');
  $('fixsets').innerHTML = sets.map((_, i) => {
    const title = bestOnly && !i ? 'Best set' : `Set ${i + 1}`;
    const remove = sets.length > 1 && (!bestOnly || i) ? `<button type="button" data-remove aria-label="Remove set ${i + 1}">Remove</button>` : '';
    return `<li data-set="${i}"><div class="sethead"><b>${title}</b>${remove}</div><div class="did">${fields}</div></li>`;
  }).join('');
  showFix();
}
const typed = () => { if (document.activeElement.matches('#fixsets input')) document.activeElement.blur(); }; // counts what you were typing: iPhones keep the keyboard up when you tap a button
// Rebuilding the rows must never discard a typo in a set you are keeping.
function checkFix(removing) {
  const bad = [...$('fixsets').querySelectorAll('[aria-invalid=true]')].find((input) => !removing?.contains(input));
  if (!bad) return true;
  $('fixnote').textContent = "That number doesn't look right.";
  bad.focus();
  return false;
}
$('fixadd').onclick = () => {
  typed();
  if (!checkFix()) return;
  const { reps, kg, source, copyOf } = fix.sets.at(-1);
  fix.sets.push({ reps, kg, source: -1, copyOf: copyOf ?? source });
  renderFix();
  $('fixsets').lastElementChild.scrollIntoView({ block: 'nearest' });
};
function showFix() {
  for (const step of $('fixsets').querySelectorAll('.step')) {
    const input = step.querySelector('input'), i = +step.closest('li').dataset.set;
    if (!input.hasAttribute('aria-invalid')) input.value = fix.sets[i][step.dataset.key]; // leave a typo where you can see it
    input.setAttribute('aria-label', `Set ${i + 1}, ${step.querySelector('span').textContent}`);
  }
}
const bounds = (key) => ({ ...spec(FIX[key], byId[fix.id]), ...(key === 'reps' && { min: 1 }) });
function setFix(step, n) {
  const i = +step.closest('li').dataset.set, key = step.dataset.key, was = fix.sets[i][key];
  fix.sets[i][key] = n;
  if (key === 'kg') for (let j = i + 1; fix.sets[j]?.kg === was; j++) fix.sets[j].kg = n;
}
$('fixsets').addEventListener('focusin', (e) => {
  if (!e.target.matches('input')) return;
  if (!e.target.hasAttribute('aria-invalid')) makeRoom(e.target);
});
$('fixsets').addEventListener('focusout', (e) => {
  if (!e.target.matches('input')) return;
  const step = e.target.closest('.step'), n = reading(e.target.value, bounds(step.dataset.key));
  if (n !== null) setFix(step, n);
  if (n === null && e.target.value) e.target.setAttribute('aria-invalid', true);
  else e.target.removeAttribute('aria-invalid');
  showFix();
});
$('fixsets').onclick = (e) => {
  if (e.target.matches('input[aria-invalid=true]')) { e.target.select(); return; }
  if (e.target.matches('button')) typed();
  if (e.target.dataset.remove !== undefined) {
    const row = e.target.closest('li');
    if (!checkFix(row)) return;
    fix.sets.splice(+row.dataset.set, 1);
    renderFix();
    return;
  }
  const by = +e.target.dataset.by, step = e.target.closest('.step');
  if (!by) return;
  const key = step.dataset.key, { min, max } = bounds(key), now = fix.sets[+step.closest('li').dataset.set][key];
  step.querySelector('input').removeAttribute('aria-invalid');
  setFix(step, Math.min(max, Math.max(min, now + by * stepSize(FIX[key], byId[fix.id], now, by))));
  showFix();
};
$('fixform').onsubmit = (e) => {
  e.preventDefault();
  typed();
  if (!checkFix()) return;
  const r = state.gigs.find((g) => gigId(g) === fix.gig), was = r && setsOf(r, fix.id);
  // A replacement may have the same numbers as an interrupted set, but it is complete.
  const changed = fix.sets.some(({ source }, i) => source !== i) || !same(was, fix.sets.map(({ reps, kg }) => ({ reps, kg })));
  if (r && changed) { state = amend(state, r, fix.id, fix.sets); keep(); renderHome(); }
  $('fix').close();
};

// -- a walk or a ride, written down afterwards ----------------------------------------------------------
const USUAL = { walk: 20, bike: 30 }, STEP = 5;
const OUTING = {
  minutes: 'Between 1 and 240 minutes, please.', start: 'When did it start?', km: 'That distance doesn\'t look right.',
  future: 'That one isn\'t over yet. Check when it started, and for how long.',
};
let out = null; // { kind, minutes, touched: you changed the minutes, moved: you changed the start }
const minutesBox = $('outminutes').querySelector('input');
const forInput = (d) => new Date(d - new Date(d).getTimezoneOffset() * 6e4).toISOString().slice(0, 16); // local time, the way a date box wants it
function showOuting() {
  for (const x of $('outkind').querySelectorAll('input')) x.checked = x.value === out.kind;
  if (!minutesBox.hasAttribute('aria-invalid')) minutesBox.value = out.minutes;
  if (!out.moved) $('outstart').value = forInput(Date.now() - out.minutes * 6e4);
  $('outeffort').hidden = out.kind !== 'bike';
  $('outfamily').hidden = out.kind !== 'walk';
}
$('log').addEventListener('click', () => {
  out = { kind: 'walk', minutes: USUAL.walk };
  $('outingform').reset();
  $('outnote').textContent = '';
  minutesBox.removeAttribute('aria-invalid');
  $('outkm').removeAttribute('aria-invalid');
  $('outstart').max = forInput(Date.now());
  showOuting();
});
$('outkind').onchange = (e) => {
  out.kind = e.target.value;
  if (!out.touched) out.minutes = USUAL[out.kind];
  showOuting();
};
$('outstart').oninput = () => { out.moved = true; $('outnote').textContent = ''; };
$('outkm').oninput = (e) => { e.target.removeAttribute('aria-invalid'); $('outnote').textContent = ''; };
$('outminutes').onclick = (e) => {
  const by = +e.target.dataset.by;
  if (!by) return;
  const next = (by > 0 ? Math.floor(out.minutes / STEP) + 1 : Math.ceil(out.minutes / STEP) - 1) * STEP;
  minutesBox.removeAttribute('aria-invalid');
  Object.assign(out, { minutes: Math.min(MINUTES.max, Math.max(MINUTES.min, next)), touched: true });
  showOuting();
};
minutesBox.onfocus = () => makeRoom(minutesBox);
minutesBox.onblur = () => {
  const n = reading(minutesBox.value, MINUTES);
  if (n !== null) Object.assign(out, { minutes: n, touched: true });
  else if (minutesBox.value) minutesBox.setAttribute('aria-invalid', true);
  showOuting();
};
$('outingform').onsubmit = (e) => {
  e.preventDefault();
  if (document.activeElement === minutesBox) minutesBox.blur(); // counts what you were typing
  const typed = $('outkm').value.trim(), walked = out.kind === 'walk';
  const it = {
    kind: out.kind, minutes: minutesBox.hasAttribute('aria-invalid') ? NaN : out.minutes, start: $('outstart').value,
    km: typed ? reading(typed, KM) ?? NaN : undefined,
    effort: walked ? undefined : $('outeffort').querySelector(':checked')?.value, family: walked && $('family').checked,
  };
  const wrong = problem(it);
  $('outkm').setAttribute('aria-invalid', wrong === 'km');
  if (wrong) {
    $('outnote').textContent = OUTING[wrong];
    ({ minutes: minutesBox, km: $('outkm') }[wrong] ?? $('outstart')).focus();
    return;
  }
  const r = makeOuting({ ...it, weightKg: state.prefs.weightKg, seed: Math.floor(Math.random() * 1e6) }, state.gigs), before = room(state.gigs);
  state = { ...state, gigs: mergeGigs(state.gigs, [r]) };
  keep();
  const after = room(state.gigs), degrees = Math.round(heatOf(r) * 10) / 10;
  $('outing').close();
  view = 'now';
  renderHome();
  $('rescued').textContent = `"${r.title}" is on the shelf. The room is ${degrees}\u00b0 warmer.${after.venue > before.venue ? ` ${before.name}: sold out for good!` : ''}${save(state) ? '' : ' (This browser wouldn\'t save it, sorry.)'}`;
  rescued = r;
  showCalories('rescuedkcal', rescued);
};

// -- the show --------------------------------------------------------------------------------------------
let gig = null;
let lock = null;
const screenOn = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* their screen, their rules */ } };
const buzz = (p) => { try { if (!still.matches) navigator.vibrate?.(p); } catch { /* iPhones don't */ } };
const go = (id) => { for (const s of ['home', 'show', 'encore']) $(s).hidden = s !== id; scrollTo(0, 0); catchUp(); };

$('play').onclick = async () => {
  stopDeck();
  const ready = wake();
  go('show');
  $('rescued').textContent = '';
  rescued = null;
  $('rescuedkcal').hidden = true;
  gig = {
    session: new Session(plan), song: compose(plan.seed), queue: [], now: null, n: 0, total: 0,
    next: null, clock: new Clock(), roadie: new Roadie(), hype: 0.2, flash: 0, bits: [], feels: {}, last: null, view: 0,
  };
  $('paused').hidden = true;
  $('feel').hidden = true;
  $('band').innerHTML = '<p>Finish a move, add an instrument</p>' + BAND.slice(0, plan.items.length + 1).map((b) => `<span data-b="${b}">${copy.INSTRUMENT[b]}</span>`).join('');
  void screenOn();
  await ready;
  if (gig) { gig.next = ctx.currentTime + 0.15; gig.timer = setInterval(schedule, 30); schedule(); }
};

/** Runs slightly ahead of the ear: writes the next bar just before it is needed. */
function schedule() {
  if (!gig || gig.clock.paused || gig.over) return;
  const sound = gig.roadie.check(ctx.currentTime);
  if (sound === 'restart') return restart();
  if (sound === 'give up') return pause(); // a tap may do what we can't, and at least the screen says so
  const { bpm } = gig.session.plan, len = 240 / bpm;
  if (gig.next < ctx.currentTime + 0.02) gig.next = ctx.currentTime + 0.08; // running late: start the bar late, never chop the front off it
  while (gig && !gig.over && gig.next < ctx.currentTime + 0.4) {
    const info = gig.session.tick();
    band.bar(info, gig.song, gig.n, gig.next, bpm);
    if (info.type === 'done') { band.cheer(gig.next, 5); gig.over = true; }
    gig.queue.push({ ...info, t: gig.next, n: gig.n++ });
    gig.next += len;
  }
}

const mildNow = () => state.mild || plan.place === 'girls';
const line = (list) => copy.say(any(list), mildNow());
const spoken = (list) => copy.spoken(any(list), mildNow());
function callOut(list) {
  const { key, text } = spoken(list);
  coach.say([key], { text });
}

function onBar(b) { // a new bar has just become audible
  const s = b.step, m = byId[s.id], kids = plan.place === 'girls', wasType = gig.now?.type;
  gig.now = b;
  const cue = (kids && m?.kidsCue) || m?.cue || '';
  $('bar').firstChild.style.width = `${b.progress * 100}%`;
  for (const el of $('band').querySelectorAll('span')) { el.className = el.dataset.b === b.solo ? 'you' : b.layers.includes(el.dataset.b) ? 'joined' : ''; }

  if (b.joined) {
    burst(70);
    gig.flash = gig.hype = 1;
    buzz([40, 60, 120]);
    gig.shout = { text: copy.JOINED[b.joined], until: ctx.currentTime + 3 };
    if (b.joined !== 'drums') band.cheer(b.t, 2.2);
  }
  if (b.type === 'set' || b.type === 'warm') { gig.hype = Math.min(1, gig.hype + 0.08); if (b.type === 'set' && !b.turning) buzz(18); }

  const fresh = b.bar === 0 && b.type !== 'count' && !b.held;
  if (fresh) {
    $('what').textContent = { cool: 'Slow it down', done: '' }[s.type] ?? label(m);
    $('cue').textContent = s.type === 'cool' ? copy.COOL : cue;
    if (gig.showing !== s.id) { gig.showing = s.id; gig.view = 0; } // every move opens on its clearest side
    $('watch').textContent = ['ready', 'warm', 'set'].includes(s.type) && m?.watch ? m.watch : '';
    nameView();
    $('ow').style.visibility = s.item < 0 ? 'hidden' : '';
    $('next').disabled = false;
    $('next').textContent = { ready: 'I\'m ready', warm: 'Skip warm-up', set: 'Done early', rest: 'Skip rest', cool: 'Skip', done: '' }[s.type];
    const resting = gig.last && (s.type === 'rest' || (s.type === 'ready' && s.item > 0) || s.type === 'cool');
    $('upnext').hidden = !resting || s.type === 'cool';
    if (!resting) putDown();
    $('feel').hidden = !resting;
    $('show').classList.toggle('resting', !!resting);
    if (resting) showDid();
  }
  if (b.type === 'ready' && fresh) {
    const clips = [s.item < 0 ? 'warm' : 'next', ...instruction(m, kids, plan2()[s.item])];
    if (gig.last && wasType === 'set') clips.unshift(spoken(copy.SET_DONE).key);
    coach.say(clips, { wait: true });
  }
  if (b.type === 'rest' && fresh) {
    const { key, text } = spoken(kids ? copy.KIDS_REST : copy.REST);
    $('cue').textContent = text;
    // The house joke already opens with its own congratulations.
    coach.say(key?.startsWith('house') ? [key] : [spoken(copy.SET_DONE).key, key].filter(Boolean));
  }
  if (b.type === 'count') coach.say([kids ? 'kidsGo' : 'go']);
  if (b.type === 'warm' && fresh && s.id !== gig.session.plan.warm.ids[0]) coach.say(instruction(m, kids), { wait: true });
  if (b.type === 'set') {
    gig.last = s.id;
    const left = s.bars - b.bar, half = Math.floor(s.reps / 2);
    if (b.turning) {
      if (b.bar === s.reps) coach.say(['switch'], { wait: true, text: copy.SWITCH });
    } else if (left === 1) callOut(copy.LAST);
    else if (left === 2 && !m.hold) coach.say(['two'], { text: 'Two more.' });
    else if (left === 3 && !m.hold) coach.say(['three'], { text: 'Three more.' });
    else if (!m.sides && b.bar === half && s.reps >= 8) callOut(copy.HALFWAY);
  }
  if (gig.session.reps && ['set', 'rest', 'ready', 'cool'].includes(b.type)) saveDraft({ record: recordNow(), feels: gig.feels });
  if (b.type === 'cool' && fresh) coach.say(['cool'], { wait: true });
  if (b.type === 'done') finish();
}
const plan2 = () => gig.session.plan.items;

/** One button, so the screen stays calm: each tap walks round to the next useful side. */
function nameView() {
  const s = gig.now.step, m = byId[s.id], many = m?.views.length > 1 && !['cool', 'done'].includes(s.type);
  $('turn').hidden = !many;
  if (!many) return;
  const name = VIEWS[m.views[gig.view % m.views.length]].name;
  $('turn').querySelector('b').textContent = name;
  $('turn').setAttribute('aria-label', `Turn him round. Showing: ${name}`);
}
$('turn').onclick = () => { if (gig?.now) { gig.view++; nameView(); } };

$('next').onclick = () => { // everything lands on the beat, so show that the tap was heard
  if (!gig?.now) return;
  putDown();
  gig.session.skip(gig.now.step);
  $('next').disabled = true;
  $('next').textContent = 'On the beat...';
};
$('ow').onclick = () => {
  const s = gig?.session.spare(state.progress);
  if (!s) return;
  gig.last = null;
  gig.shout = { text: 'Noted. Legs are off the menu.', until: ctx.currentTime + 4 };
  coach.say(['spare', moveName(byId[s.id], plan.place === 'girls'), 'instead'], { urgent: true });
};
$('feel').onclick = (e) => {
  const f = e.target.dataset.feel;
  if (!f || !gig.last) return;
  gig.feels[gig.last] = f;
  for (const x of $('feel').querySelectorAll('button')) x.classList.toggle('on', x === e.target);
  buzz(12);
};

/** Typing replaces the number: it steps back to a faint placeholder. Selecting it instead is a coin toss on iPhones. */
function makeRoom(input) { input.placeholder = input.value; input.value = ''; input.removeAttribute('aria-invalid'); }
// What you really did in the set that just ended. It starts out as what the app counted.
const spec = (box, m) => (box === 'didkg' ? { min: 0.5, max: 500 } : { min: 0, max: m.hold ? 600 : 200, whole: true });
const stepSize = (box, m, now, by) => (box === 'didkg' ? (now < 15 || (by < 0 && now <= 15) ? 1 : 2.5) : m.hold ? 5 : 1); // the same steps the app takes
const didNow = (box, e, m) => (box === 'didkg' ? e.kg : m.hold ? e.seconds ?? holdSeconds(e.reps, gig.session.plan.bpm) : e.reps);
function showDid() {
  const e = gig.session.log.at(-1), m = byId[e.id];
  const number = gig.session.log.filter((s) => s.item === e.item && s.id === e.id).length;
  $('asked').textContent = `Just done: ${label(m)}, set ${number}`;
  $('extras').hidden = !gig.session.canAddSet;
  $('removeset').hidden = !e.extra;
  for (const [box, unit, less, more] of [
    ['didreps', repUnit(m), 'Less', 'More'],
    ['didkg', m.pair ? 'kg a hand' : 'kg', 'Lighter', 'Heavier'],
  ]) {
    const input = $(box).querySelector('input'), [down, up] = $(box).querySelectorAll('button');
    $(box).hidden = box === 'didkg' && !m.kg;
    $(box).querySelector('span').textContent = unit;
    input.setAttribute('aria-label', `${label(m)}, ${unit}`);
    down.setAttribute('aria-label', less); up.setAttribute('aria-label', more);
    if (input !== document.activeElement) { input.value = didNow(box, e, m); input.removeAttribute('aria-invalid'); }
  }
  for (const x of $('feel').querySelectorAll('[data-feel]')) x.classList.toggle('on', gig.feels[e.id] === x.dataset.feel);
}
const putDown = () => { if ($('feel').contains(document.activeElement)) document.activeElement.blur(); }; // iPhones keep the keyboard up when you tap a button
for (const button of ['addset', 'removeset']) {
  $(button).onclick = () => {
    if (!gig?.session.canAddSet) return;
    putDown();
    if (button === 'addset') gig.session.addSet();
    else gig.session.removeSet();
    showDid();
    saveDraft({ record: recordNow(), feels: gig.feels });
    buzz(12);
  };
}
for (const box of ['didreps', 'didkg']) {
  const input = $(box).querySelector('input'), key = box === 'didkg' ? 'kg' : 'reps';
  const last = () => { const e = gig?.session.log.at(-1); return e && [e, byId[e.id]]; };
  input.onfocus = () => { if (gig) gig.session.held = true; makeRoom(input); };
  input.oninput = () => { // saved as you type, so nothing is lost if the phone interrupts
    const [e, m] = last() || [];
    if (!e) return;
    const n = reading(input.value, spec(box, m));
    input.setAttribute('aria-invalid', n === null && input.value !== '');
    if (n !== null) gig.session.correct(e, { [key]: n });
  };
  input.onblur = () => { if (gig) { gig.session.held = false; showDid(); } scrollTo(0, 0); };
  input.onkeydown = (ev) => { if (ev.key === 'Enter') input.blur(); };
  $(box).onclick = (ev) => {
    const by = +ev.target.dataset.by, [e, m] = last() || [];
    if (!by || !e) return;
    putDown();
    const { min, max } = spec(box, m), now = didNow(box, e, m);
    gig.session.correct(e, { [key]: Math.min(max, Math.max(min, now + by * stepSize(box, m, now, by))) });
    showDid();
    buzz(12);
  };
}
function pause() {
  if (!gig || gig.clock.paused || gig.over) return;
  putDown();
  gig.clock.pause();
  ctx.suspend();
  $('paused').hidden = false;
  $('resume').focus();
}
/** The same as pausing and going back on stage by hand, without the hands. */
function restart() {
  const mine = gig;
  ctx.suspend().catch(() => {});
  setTimeout(() => { if (gig === mine && !gig.clock.paused) ctx.resume().catch(() => {}); }, 150);
}
async function resume() {
  await ctx.resume();
  if (!gig?.clock.resume()) return; // a second tap has nothing left to do
  gig.roadie = new Roadie();
  $('paused').hidden = true;
  void screenOn();
}
$('pause').onclick = $('quit').onclick = pause;
$('resume').onclick = resume;
$('leave').onclick = async () => {
  coach.hush();
  await ctx.resume();
  if (!gig) return;
  gig.clock.resume();
  // whatever is still ringing belongs to a gig that is over
  band.master.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  band = new Band(ctx);
  coach.band = band;
  $('paused').hidden = true;
  if (gig.session.reps) finish();
  else { dropDraft(); endShow(); go('home'); renderHome(); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
addEventListener('keydown', (e) => {
  if ($('show').hidden || e.key !== 'Escape') return;
  if (gig?.clock.paused) void resume(); else pause();
});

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

  const girls = plan.place === 'girls' && b.type !== 'cool';
  const digits = Number.parseFloat(getComputedStyle($('count')).fontSize) * 0.9 + 34; // keep clear of the number
  if (b.type === 'cool') { // the breathing circle is the whole show
    const k = breath(total), R = Math.min(w, h) * (0.12 + 0.2 * k);
    g.fillStyle = C.teal; g.globalAlpha = 0.3; g.beginPath(); g.arc(cx, h * 0.42, R * 1.2, 0, 7); g.fill();
    g.globalAlpha = 1; g.beginPath(); g.arc(cx, h * 0.42, R, 0, 7); g.fill();
  }
  const shown = b.type === 'cool' ? byId.breathe : m;
  if (shown && b.type !== 'done') {
    const live = working || b.type === 'cool' || b.type === 'ready' || b.type === 'rest' || b.type === 'count';
    const q = b.type === 'rest' ? 0 : beat;
    const still2 = b.type === 'rest', now = live && !still2;
    const view = shown.views[gig.view % shown.views.length], flip = b.type === 'set' && b.side === 1;
    if (girls) {
      const hop = working ? Math.abs(Math.sin(total * Math.PI / 2)) * 9 : 0, kid = Math.min(2.6, (h - 40 - digits) / 104);
      exercise(g, w * 0.13, floor - 4 - hop, kid, byId.march, q, total, { t, who: BIG, view: 'front' });
      exercise(g, w * 0.87, floor - 2 - (hop ? 9 - hop : 0), kid, byId.march, q, total + 1, { t, who: LITTLE, view: 'front' });
    }
    const wide = girls ? w * 0.56 : w - 20, r = { x: (w - wide) / 2, y: digits, w: wide, h: floor + 6 - digits };
    fitted(g, r, shown, now ? q : 0, now ? total : 0, { t, view, flip, still: still2, sweat: still2 ? 1 : s.last ? 0.8 : 0, smile: !(b.type === 'set' && s.bars - b.bar <= 2) }, b.type === 'cool' ? 1.6 * Math.min(1, h / 430) : 3.4);
  }
  crowd(g, w, h + 12, t, gig.hype, '#170720', 0.8);
  gig.bits = drawBits(g, w, h, gig.bits, dt);

  // the big number
  let num = '', sub = '';
  if (b.type === 'set') {
    if (m.hold) { num = Math.max(1, Math.ceil((s.bars - b.bar - beat / 4) * spb * 4)); sub = 'seconds'; } else if (b.turning) { num = Math.ceil((s.reps + SWITCH_BARS - b.bar - beat / 4) * spb * 4); sub = 'Turn over. Other side next.'; }
    else { num = b.rep; sub = `of ${s.reps}${m.sides ? (b.side ? ', side two' : ', side one') : ''}`; }
    if (s.sets > 1 && !b.turning) sub += `. Set ${s.set} of ${s.sets}`;
  } else if (b.type === 'count') num = 4 - Math.floor(beat) || 1;
  else if (b.type === 'rest') { num = Math.ceil((s.bars - b.bar - (b.held ? 0 : beat / 4)) * spb * 4); sub = b.held ? 'waiting for you' : 'rest'; }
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
  const sec = Math.floor(gig.clock.seconds());
  $('clock').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

function endShow() {
  putDown();
  $('show').classList.remove('resting');
  clearInterval(gig?.timer);
  gig = null;
  coach.hush();
  lock?.release?.().catch(() => {});
  lock = null;
}

// -- the encore --------------------------------------------------------------------------------------------
let record = null;
let confetti = [];
/** Four weeks later: say so if the forecast came true, then look ahead again. */
function checkForecast() {
  const f = state.forecast, { due, reps } = cameTrue(f, state.gigs);
  if (!due) return '';
  const { made, date, reps: next } = forecast({ prefs: state.prefs, progress: state.progress, gigs: state.gigs });
  state.forecast = { made, date, reps: next };
  return reps ? `Your four-week forecast said ${f.reps.toLocaleString()} reps. You did ${reps.toLocaleString()}.` : '';
}
/** The gig as it stands: what gets saved at the end, and after every rep in case the phone closes the app. */
function recordNow() {
  const s = gig.session, p = s.plan, done = Object.keys(s.done).sort((a, b) => s.done[b] - s.done[a]);
  if (!gig.title || gig.titleFor !== done[0]) {
    const used = new Set(state.gigs.map((g) => g.title)), titles = copy.SONGS[done[0]] || ['Untitled Dad Jam'];
    gig.titleFor = done[0];
    gig.title = copy.say(titles.find((x) => !used.has(x)) || any(titles) + any(copy.REMIX), mildNow());
  }
  return {
    date: new Date(gig.clock.began).toISOString(), title: gig.title, seed: p.seed, bpm: p.bpm, layers: s.layers.length ? [...s.layers] : ['drums'], moves: done, reps: s.reps,
    ...(validWeight(state.prefs.weightKg) && { weightKg: state.prefs.weightKg }),
    seconds: Math.round(gig.clock.seconds()), place: p.place, knee: p.knee,
    minutes: p.minutes, best: { ...s.best }, sets: s.savedSets, feels: done.map((id) => gig.feels[id]).filter(Boolean),
  };
}
function finish() {
  const before = room(state.gigs);
  record = recordNow();
  const { title, layers } = record, better = proof(state.gigs, record);
  bank(state, { record, feels: gig.feels });
  const news = checkForecast();
  keep();
  const kept = save(state);
  if (kept) dropDraft();
  endShow();
  go('encore');
  $('cheers').textContent = line(copy.END);
  $('sleeve').innerHTML = cover(record.seed);
  $('song').textContent = title;
  $('credits').textContent = `${record.reps} reps, ${Math.max(1, Math.round(record.seconds / 60))} min, ${layers.length} instruments. All of them you.${kept ? '' : ' (This browser wouldn\'t save it, sorry.)'}`;
  showCalories('creditskcal', record);
  const after = room(state.gigs), boiled = after.venue > before.venue;
  const [from, to] = [shown(before.degrees), boiled ? 100 : shown(after.degrees)];
  $('heatup').firstElementChild.textContent = from === to ? `${to}\u00b0 and rising` : `${from}\u00b0 \u2192 ${to}\u00b0`;
  const bar = $('heatup').querySelector('i');
  bar.style.width = span(before);
  requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = boiled ? '100%' : span(after); }));
  const m = better && byId[better.id], first = better && state.gigs.find((g) => g.best?.[better.id]);
  const was = m && feat(m, better.from, first.bpm), is = m && feat(m, better.to, record.bpm);
  $('proof').textContent = m && was !== is ? `${label(m)}. First time: ${was}. Today: ${is}.` : '';
  $('promo').textContent = [boiled && `Boiling! ${before.name}: sold out for good. Next stop: ${after.name}.`, news].filter(Boolean).join(' ');
  $('keep').hidden = embedded;
  confetti = [];
  if (!still.matches) for (let i = 0; i < 130; i++) confetti.push({ x: Math.random(), y: -Math.random() * 0.9, vx: 0, vy: 0.12, c: any([C.pink, C.ink, C.teal, C.white]), life: 6, s: 6 + Math.random() * 8 });
  buzz([60, 60, 60, 60, 200]);
  navigator.storage?.persist?.().catch(() => {});
}
const shareable = (r) => r.title.replace(/ \(feat\..*\)$/, ''); // names stay on this phone
$('listen').onclick = async () => { if (await playRecord(record)) $('listen').textContent = 'Stop'; };
$('home2').onclick = () => { stopDeck(); view = 'now'; go('home'); renderHome(); };
$('keep').onclick = async (e) => {
  const b = e.target;
  b.disabled = true;
  b.textContent = 'Mixing it down...';
  try {
    const file = new File([await renderWav(record)], `${shareable(record).replace(/[^\w ]+/g, '')}.wav`, { type: 'audio/wav' });
    if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: shareable(record) });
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
    tellStory(t);
    if (scrollY < $('poster').clientHeight) drawPoster(q);
    if (!still.matches) drawThumbs(t);
  } else if (!$('show').hidden && gig) {
    while (gig?.queue.length && gig.queue[0].t <= ctx.currentTime) onBar(gig.queue.shift());
    if (gig && !gig.clock.paused) drawShow(dt, t);
  } else if (!$('encore').hidden) {
    const [g, w, h] = fit($('party'));
    confetti = drawBits(g, w, h, confetti, dt * 0.35);
  }
}

// -- your account --------------------------------------------------------------------------------------
let stale = false; // a sync brought news, but this is not the moment to redraw
function catchUp() {
  if (!stale || $('home').hidden || document.querySelector('dialog[open]')) return;
  stale = false;
  renderHome();
}
let client;
try { client = embedded ? undefined : connect(); } catch { /* the app still works, it just can't sync */ }
const account = new Account({
  client,
  getState: () => state,
  setState: (next) => {
    const changed = !same(next, state);
    state = next;
    save(state); copy.configure(state);
    if (changed) { stale = true; catchUp(); }
  },
  onChange: () => renderAccount(),
});
let timer;
function syncSoon() { clearTimeout(timer); timer = setTimeout(() => account.sync(), 1500); }
addEventListener('online', () => account.sync());
document.addEventListener('visibilitychange', () => { if (!document.hidden) { renderToday(); account.sync(); } }); // a phone keeps the app open for days

let asking = false; // logging in again on a phone that is already yours
const LOGIN = {
  offline: 'No signal. You need it once to log in, then the app works without.',
  wait: 'Too many tries. Give it a few minutes, then try again.',
  unconfirmed: 'That email isn\'t confirmed yet. Tick it as confirmed in Supabase, then try again.',
  wrong: 'That email and password don\'t match. Have another go.',
  other: 'This phone holds someone else\'s records. They need to sign out first, in Backstage.',
  error: 'Something went wrong on our side. Try again in a minute.',
};
const SYNC = {
  idle: 'Not synced yet.', syncing: 'Syncing...', synced: 'Everything is saved to your account.',
  offline: 'No signal. Your gigs are safe here and will upload later.',
  signin: 'Syncing is paused until you log in again. Nothing is lost.',
  error: 'Couldn\'t sync just now. Your gigs are safe here and it will try again.',
};
function renderAccount() {
  const { owner, email, phase, waiting } = account.status(), locked = !embedded && (!owner || asking);
  $('home').classList.toggle('locked', locked);
  $('login').hidden = !locked;
  $('notnow').hidden = !owner;
  $('account').hidden = embedded;
  $('who').textContent = `Signed in as ${email}`;
  $('synced').textContent = phase === 'synced' && waiting ? `${waiting} ${waiting === 1 ? 'gig' : 'gigs'} still waiting to upload.` : SYNC[phase];
  $('again').hidden = phase !== 'signin';
}
$('login').onsubmit = async (e) => {
  e.preventDefault();
  const button = $('login').querySelector('.big');
  $('loginnote').textContent = 'One second...';
  button.disabled = true;
  const result = await account.signIn($('email').value, $('password').value);
  button.disabled = false;
  $('loginnote').textContent = LOGIN[result] ?? '';
  if (result === 'ok') { asking = false; $('password').value = ''; account.sync(); }
  renderAccount();
  $(result === 'ok' ? 'play' : 'password').focus();
};
$('notnow').onclick = () => { asking = false; renderAccount(); };
$('again').onclick = () => { asking = true; $('email').value = account.status().email; $('settings').close(); renderAccount(); };
$('signout').onclick = async () => {
  const { waiting } = account.status();
  if (!confirm(waiting ? `${waiting} ${waiting === 1 ? 'gig has' : 'gigs have'} not been uploaded and will be lost. Sign out anyway?` : 'Sign out? Your records stay in your account. This phone is cleared, including the girls\' names, which are only kept here.')) return;
  await nudges.off(); // before the login goes, or the row can't be changed
  await account.signOut();
  $('settings').close();
};
$('erase').onclick = async () => {
  if (!confirm('Delete your account and every record in it, for good? This cannot be undone.')) return;
  const result = await account.deleteAccount();
  if (result === 'ok') { await nudges.drop(); $('settings').close(); }
  else $('settingsnote').textContent = result === 'signin' ? 'Log in again first, then delete.' : result === 'offline' ? 'No signal, so nothing was deleted.' : 'That didn\'t work, so nothing was deleted. Try again later.';
};

// -- phone nudges: at most one a week, and only if you ask for them -----------------------------------------
const nudges = new Nudges({ client });
const NUDGE = {
  ok: 'At most one a week, and only after 4 days without a gig.',
  off: 'Off. If you turn it on: at most one a week, and only after 4 days without a gig.',
  install: 'On an iPhone this works once Dad Band is on your Home Screen: tap Share, then Add to Home Screen, and open it from there.',
  no: 'This browser can\'t do notifications.',
  denied: 'Your phone is blocking notifications from Dad Band. Allow them in its settings, then try again.',
  signin: 'Log in again first, then switch this on.',
  offline: 'No signal, so nothing changed. Try again later.',
  error: 'That didn\'t work, so nothing changed. Try again in a minute.',
  unsure: 'I can\'t check this without a signal. Try again later.',
};
$('nudgehour').innerHTML = Array.from({ length: 17 }, (_, i) => i + 6).map((h) => `<option value="${h}">${new Date(2026, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</option>`).join('');
$('nudgehour').value = 19;
function showNudge(on, note) {
  $('nudge').checked = on;
  $('nudgetime').hidden = !on;
  $('nudgenote').textContent = NUDGE[note];
}
async function renderNudges() {
  $('nudges').hidden = embedded;
  $('nudge').disabled = true;
  const { on, hour, why } = await nudges.state();
  $('nudge').disabled = !!why;
  if (hour !== undefined) $('nudgehour').value = hour;
  showNudge(on, why ?? (on ? 'ok' : 'off'));
}
document.querySelector('[data-open=settings]').addEventListener('click', renderNudges);
$('nudge').onchange = async (e) => {
  const want = e.target.checked;
  e.target.disabled = true;
  if (want) { const result = await nudges.on(+$('nudgehour').value); showNudge(result === 'ok', result); }
  else { await nudges.off(); showNudge(false, 'off'); }
  e.target.disabled = false;
};
let hourWas;
$('nudgehour').onfocus = (e) => { hourWas = e.target.value; };
$('nudgehour').onchange = async (e) => {
  const result = await nudges.setHour(+e.target.value);
  if (result === 'ok') hourWas = e.target.value; else e.target.value = hourWas;
  $('nudgenote').textContent = NUDGE[result];
};

// -- letting Claude (or BellyAbs) in: a key that is shown once and kept nowhere ---------------------------------
const words = (who, can) => ({
  ok: `On. ${who} can ${can} It can't change or delete anything.`,
  off: `Off. If you turn it on, ${who} can ${can} It can't change or delete anything.`,
  signin: 'Log in again first, then try this.',
  offline: 'No signal, so I can\'t switch this on. Try again later.',
  error: 'That didn\'t work. Try again in a minute.',
  unsure: 'I can\'t check this without a signal. Try again later.',
  still: `That didn't work, so ${who} can still get in. Try again when you have a signal.`,
  stillin: `${who} can still get in. Log in again first, then switch this off.`,
});
/** One switch in Backstage. `id` names its elements, and `door` makes and removes its key. */
function letIn(id, door, says) {
  const on = $(`${id}on`), box = $(`${id}key`), secret = $(`${id}secret`);
  let asked = 0; // a slow answer must not wipe a key that is on the screen
  const show = (checked, note, key = '') => {
    on.checked = checked;
    $(`${id}note`).textContent = says[note];
    secret.value = key;
    box.hidden = !key;
    for (const b of box.querySelectorAll('[data-copy]')) b.textContent = b.dataset.copy === `${id}url` ? 'Copy address' : 'Copy key';
  };
  document.querySelector('[data-open=settings]').addEventListener('click', async () => {
    const mine = ++asked;
    $(id).hidden = embedded;
    $(`${id}url`).value = ADDRESS;
    on.disabled = true;
    const { on: is, why } = await door.state();
    if (mine !== asked) return;
    on.disabled = !!why;
    show(is, why ?? (is ? 'ok' : 'off'));
  });
  $('settings').addEventListener('close', () => { asked++; secret.value = ''; box.hidden = true; });
  on.onchange = async () => {
    const want = on.checked, mine = ++asked;
    on.disabled = true;
    const { result, key } = want ? await door.on() : { result: await door.off() };
    on.disabled = false;
    if (mine !== asked) return; // Backstage was closed meanwhile, so the key is gone: off and on again makes a new one
    if (want) show(result === 'ok', result, key);
    else show(result !== 'ok', result === 'ok' ? 'off' : result === 'signin' ? 'stillin' : 'still');
  };
  box.onclick = async (e) => {
    const field = $(e.target.dataset.copy ?? '');
    if (!field) return;
    try { await navigator.clipboard.writeText(field.value); e.target.textContent = 'Copied'; } catch { field.select(); e.target.textContent = 'Copy it by hand'; }
  };
}
letIn('claude', new Claude({ client }), words('Claude', 'read your workouts, and add walks and rides.'));
letIn('reader', new Claude({ client, table: 'reader_keys' }), words('BellyAbs', 'see your workouts.'));

let rescued = null;
const cutOff = takeDraft(); // the phone closed the app halfway through a gig
if (cutOff) {
  bank(state, cutOff);
  save(state);
  $('rescued').textContent = `Your last gig got cut off, so I saved it. All ${cutOff.record.reps} reps count.`;
  rescued = cutOff.record;
  showCalories('rescuedkcal', rescued);
}
renderHome();
renderAccount();
account.sync();
requestAnimationFrame(frame);

if ('serviceWorker' in navigator && !embedded) navigator.serviceWorker.register('sw.js').catch(() => { /* still works, just not offline */ });
