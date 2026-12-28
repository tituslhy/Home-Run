import test from 'node:test';
import assert from 'node:assert/strict';
import { MOVES, byId } from '../js/moves.js';
import { adapt, available, barSeconds, makePlan, seconds, swapFor, target } from '../js/plan.js';
import { BAND, Session } from '../js/session.js';
import { SONGS } from '../js/copy.js';

const every = (fn) => {
  for (const minutes of [8, 15, 25]) for (const place of ['gym', 'home', 'girls']) for (const knee of [0, 1, 2])
    for (let seed = 1; seed <= 25; seed++) fn({ minutes, place, knee, seed });
};

const maxed = Object.fromEntries(MOVES.filter((m) => m.reps).map((m) => [m.id, { reps: m.reps[1], kg: m.kg }]));
test('8 minutes means 8 minutes, even when every move is at its hardest', () => every((o) => {
  for (const progress of [{}, maxed]) {
    const min = seconds(makePlan({ ...o, progress })) / 60;
    const asked = o.place === 'girls' ? Math.min(15, o.minutes) : o.minutes;
    assert.ok(min <= asked + 1e-6 && Math.round(min) === asked, `${JSON.stringify(o)} takes ${min.toFixed(2)}`);
  }
}));

const jobs = (plan) => new Set(plan.items.map((i) => byId[i.id].slot));
test('every gig is a full-body gig', () => every((o) => {
  const j = jobs(makePlan(o));
  for (const slot of ['push', 'pull', 'core']) assert.ok(j.has(slot), `${JSON.stringify(o)} has no ${slot}`);
  if (o.place !== 'girls' || o.knee < 2) assert.ok(j.has('hip') || j.has('quad'), `${JSON.stringify(o)} skips the legs`);
}));

test('two short gigs in a row train everything', () => {
  for (const place of ['gym', 'home']) for (const knee of [0, 1]) for (let seed = 1; seed < 40; seed++) {
    const a = makePlan({ minutes: 8, place, knee, seed });
    const b = makePlan({ minutes: 8, place, knee, seed: seed + 99, gigs: [{ moves: a.items.map((i) => i.id) }] });
    assert.deepEqual([...new Set([...jobs(a), ...jobs(b)])].sort(), ['core', 'hip', 'pull', 'push', 'quad']);
  }
});

test('the living room needs no equipment, and the gym only what is there', () => {
  const home = MOVES.filter((m) => m.at.includes('home') && m.reps);
  for (const m of home) assert.ok(!m.kg && (!m.kit || m.id === 'boxsquat'), m.id);
  assert.ok(home.some((m) => m.id === 'pushup'));
  assert.ok(!home.some((m) => m.id === 'punch')); // real push work only
  assert.equal(byId.legcurl.knee, 0); // machines for the legs are for good knee days
  const gym = MOVES.filter((m) => m.at.includes('gym')).map((m) => m.id);
  for (const id of ['bike', 'pulldown', 'press', 'legcurl', 'legext', 'hinge', 'dbrow', 'benchpress']) assert.ok(gym.includes(id), id);
  assert.equal(byId.legext.knee, 0);
});

test('every exercise can become a song', () => {
  for (const m of MOVES) if (m.reps) assert.ok(SONGS[m.id]?.length >= 3, m.id);
});

test('nothing the knee vetoed ever gets in, and nothing repeats', () => every((o) => {
  const ids = makePlan(o).items.map((i) => i.id);
  assert.ok(ids.length >= 2);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.ok(byId[id].knee >= o.knee && byId[id].at.includes(o.place), id);
}));

test('on a knee-friendly day there is always hip work', () => every((o) => {
  if (o.knee < 2) assert.ok(makePlan(o).items.some((i) => byId[i.id].slot === 'hip'));
}));

test('angry knee days never include loaded leg work', () => {
  for (const m of [...available('gym', 2), ...available('home', 2)]) assert.ok(m.slot !== 'quad', m.id);
});

test('getting stronger: reps climb, then weight', () => {
  const m = byId.pulldown;
  let p = {};
  for (let i = 0; i < 3; i++) p = adapt(m, p, 'easy');
  assert.deepEqual(target(m, p), { reps: 14, kg: 25 });
  p = adapt(m, p, 'easy');
  assert.deepEqual(target(m, p), { reps: 8, kg: 27.5 });
  p = adapt(m, p, 'brutal');
  assert.deepEqual(target(m, p), { reps: 8, kg: 25 });
  assert.deepEqual(adapt(m, p, 'good').pulldown, { reps: 8, kg: 25 });
});

test('brutal bodyweight moves can drop below the normal range, but not to nothing', () => {
  let p = {};
  for (let i = 0; i < 20; i++) p = adapt(byId.incline, p, 'brutal');
  assert.equal(target(byId.incline, p).reps, 3);
});

test('swap keeps the job, gentle swap leaves the legs alone', () => {
  const plan = makePlan({ minutes: 15, place: 'gym', knee: 0, seed: 3 });
  const s = swapFor(plan, 0);
  assert.equal(byId[s.id].slot, 'hip');
  assert.ok(!plan.items.some((i) => i.id === s.id));
  const g = swapFor(plan, 0, { gentle: true });
  assert.ok(['push', 'pull', 'core'].includes(byId[g.id].slot) && byId[g.id].knee === 2);
});

const play = (s, each = () => {}) => {
  const log = [];
  for (let i = 0; i < 2000; i++) {
    const info = s.tick();
    log.push(info);
    if (info.type === 'done') return log;
    if (info.type === 'ready') s.ready();
    each(s, info);
  }
  throw new Error('the gig never ended');
};

test('every gig ends, counts its reps, and fills the band in order', () => every((o) => {
  const plan = makePlan(o);
  const s = new Session(plan);
  play(s);
  assert.equal(s.reps, plan.items.reduce((n, i) => n + i.sets * i.reps, 0));
  assert.deepEqual(s.layers, BAND.slice(0, plan.items.length + 1));
}));

test('a session lasts about as long as it promised', () => {
  const plan = makePlan({ minutes: 15, place: 'home', knee: 1, seed: 9 });
  const mins = play(new Session(plan)).length * barSeconds(plan.bpm) / 60;
  assert.ok(mins > 10 && mins < 16, mins);
});

test('every set gets a count-in', () => {
  const log = play(new Session(makePlan({ minutes: 25, place: 'gym', knee: 0, seed: 2 })));
  log.forEach((x, i) => { if (x.type === 'set' && x.bar === 0) assert.equal(log[i - 1].type, 'count'); });
});

test('stopping early keeps the reps you did', () => {
  const s = new Session(makePlan({ minutes: 8, place: 'home', knee: 0, seed: 1 }));
  let first = 0;
  play(s, (x, info) => { if (info.type === 'set' && info.step.item === 0 && info.step.set === 1 && info.bar === 4) { x.skip(); first = 1; } });
  assert.ok(first && s.reps > 5);
});

test('"my knee hates this" finishes the gig without legs', () => {
  for (let seed = 1; seed < 40; seed++) {
    const s = new Session(makePlan({ minutes: 25, place: 'gym', knee: 0, seed }));
    let hit = false;
    const log = play(s, (x, info) => { if (!hit && info.type === 'set' && info.bar === 2) { hit = true; assert.ok(x.spare({})); } });
    const at = log.findIndex((x) => x.type === 'set' && x.bar === 2);
    for (const x of log.slice(at + 1)) if (x.type === 'set') assert.equal(byId[x.step.id].knee, 2, x.step.id);
  }
});

test('"my knee hates this" also works before the first rep', () => {
  const s = new Session(makePlan({ minutes: 15, place: 'gym', knee: 0, seed: 4 }));
  while (s.step.item !== 0) { s.ready(); s.tick(); }
  s.tick();
  assert.equal(s.step.type, 'ready');
  const sets = s.step && s.plan.items[0].sets, was = s.step.id, now = s.spare({});
  s.tick();
  assert.equal(s.step.id, now.id);
  assert.notEqual(was, now.id);
  assert.equal(s.plan.items[0].sets, sets);
});

test('a late tap on skip never eats the next step', () => {
  const s = new Session(makePlan({ minutes: 8, place: 'home', knee: 0, seed: 2 }));
  s.tick();
  const seen = s.step;
  s.skip(seen); s.tick(); s.tick();
  assert.equal(s.step.type, 'warm');
  s.skip(seen); s.tick();
  assert.equal(s.step.type, 'warm');
});

test('floor moves start on their own, machines wait for you', () => {
  const s = new Session(makePlan({ minutes: 8, place: 'home', knee: 0, seed: 1 }));
  for (let i = 0; i < 30; i++) s.tick();
  assert.equal(s.step.type, 'ready'); // the first one always waits
  const kit = MOVES.find((m) => m.kit && m.slot === 'pull');
  assert.ok(kit);
});

test('shoulder rolls are circles, not breathing', async () => {
  const { poseFor } = await import('../js/draw.js');
  const { byId: moves } = await import('../js/moves.js');
  const at = [0, 1, 2, 3, 4].map((beat) => poseFor(moves.rolls, beat % 4, beat));
  const [front, up, back, down, again] = at.map((p) => p.roll);
  assert.ok(front[0] > 4 && back[0] < -4, 'forwards, then back');
  assert.ok(up[1] < -4 && down[1] > 3, 'up, then down');
  assert.ok(Math.hypot(front[0] - again[0], front[1] - again[1]) < 1e-6, 'round again every four beats');
  assert.deepEqual(at[1].hip, at[3].hip); // the body stays still
});
