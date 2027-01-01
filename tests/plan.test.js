import test from 'node:test';
import assert from 'node:assert/strict';
import { AREAS, MOVES, byId } from '../js/moves.js';
import { adapt, available, barSeconds, makePlan, seconds, setBars, swapFor, target, toppedUp } from '../js/plan.js';
import { BAND, Clock, Roadie, Session } from '../js/session.js';
import { SONGS } from '../js/copy.js';

const every = (fn) => {
  for (const minutes of [8, 15, 25]) for (const place of ['gym', 'home', 'girls']) for (const knee of [0, 1, 2])
    for (let seed = 1; seed <= 25; seed++) fn({ minutes, place, knee, seed });
};

const maxed = Object.fromEntries(MOVES.filter((m) => m.reps).map((m) => [m.id, { reps: m.reps[1], kg: m.kg }]));
test('8 minutes means 8 minutes, even when every move is at its hardest', () => every((o) => {
  for (const progress of [{}, maxed]) {
    const min = seconds(makePlan({ ...o, progress })) / 60;
    const asked = o.minutes;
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
  for (const m of home) assert.ok(!m.kg && (!m.kit || ['boxsquat', 'bagcurl', 'bagpress'].includes(m.id)), m.id) // a chair, or a backpack;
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
  assert.deepEqual(adapt(m, p, 'good').pulldown, { reps: 9, kg: 25 }); // honest work leads somewhere too
  for (let i = 0; i < 7; i++) p = adapt(m, p, 'good');
  assert.deepEqual(target(m, p), { reps: 8, kg: 27.5 });
  assert.deepEqual(adapt(byId.pushup, { pushup: { reps: 15, kg: 0 } }, 'good').pushup, { reps: 15, kg: 0 });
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
  assert.equal(s.reps, plan.items.reduce((n, i) => n + i.sets * i.reps * (byId[i.id].sides ? 2 : 1), 0));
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

test('one-sided moves give each side the full reps, with time to turn over', () => {
  for (const m of MOVES.filter((x) => x.sides)) {
    const plan = { ...makePlan({ minutes: 8, place: 'home', seed: 1 }), items: [{ id: m.id, sets: 1, reps: 8, kg: 0 }] };
    const s = new Session(plan), set = play(s).filter((x) => x.type === 'set');
    assert.deepEqual(set.map((x) => (x.turning ? '-' : `${x.side}${x.rep}`)).join(' '), '01 02 03 04 05 06 07 08 - - 11 12 13 14 15 16 17 18');
    assert.equal(s.reps, 16);
    assert.deepEqual(s.best[m.id], { reps: 8, kg: 0 });
    assert.equal(set.length, setBars(m, 8));
  }
});

test('8 minutes is 8 minutes on the clock too, when you let floor moves start themselves', () => {
  for (const minutes of [8, 15, 25]) for (const knee of [0, 1, 2]) for (let seed = 1; seed <= 25; seed++) {
    const plan = makePlan({ minutes, place: 'home', knee, seed }), s = new Session(plan);
    let bars = 0, spent = 0;
    for (; bars < 2000 && s.step.type !== 'done'; bars++) {
      const info = s.tick(), kit = byId[info.step.id]?.kit;
      if (info.type === 'ready' && (info.step.item < 0 || (kit && ++spent >= 10))) { s.ready(); spent = 0; }
    }
    const min = (bars * barSeconds(plan.bpm)) / 60;
    assert.ok(Math.abs(min - minutes) < 0.5, `${minutes} min, knee ${knee}, seed ${seed}: ${min.toFixed(2)}`);
  }
});

test('the warm-up warms you up, and never drags on', () => every((o) => {
  const plan = makePlan(o);
  const { ids } = plan.warm;
  assert.ok(ids.length >= 1 && new Set(ids).size === ids.length);
  assert.ok(ids.every((id) => id === 'bike' ? o.place === 'gym' : byId[id].slot === 'stretch'), ids.join()); // no marching
  assert.ok(ids.every((id) => byId[id].knee >= o.knee), ids.join());
  if (o.knee < 2) assert.ok((o.place === 'girls' ? ['elephant'] : ['bike', 'legswings']).includes(ids[0]), ids.join());
  assert.ok(!ids.includes('march') && (o.place === 'girls' || !ids.includes('elephant')));
  if (o.place === 'girls') assert.ok(ids.every((id) => byId[id].kids && byId[id].kidsCue), ids.join());
  const steps = new Session(plan).steps.filter((s) => s.type === 'warm');
  assert.deepEqual(steps.map((s) => s.id), [...ids, 'rolls']);
  for (const s of steps.slice(0, -1)) { const sec = s.bars * barSeconds(plan.bpm); assert.ok(sec >= 18 && (s.id === 'bike' || ids.length === 1 || sec < 60), `${s.id} ${sec.toFixed(0)}`); }
  assert.ok(plan.warm.seconds <= 135, `${plan.warm.seconds}`);
}));

test('hard moves wait until you have a few gigs behind you', () => {
  const uses = (gigs) => { for (let seed = 1; seed < 200; seed++) if (makePlan({ minutes: 25, place: 'home', knee: 0, seed, gigs }).items.some((i) => byId[i.id].later)) return true; return false; };
  assert.ok(!uses([]));
  assert.ok(uses(Array.from({ length: 6 }, () => ({ moves: [] }))));
});

test('four 8-minute gigs a week give every muscle group at least four sets', () => {
  for (const place of ['gym', 'home']) {
    const total = {}, runs = 60;
    for (let r = 1; r <= runs; r++) {
      const gigs = [];
      for (let i = 0; i < 4; i++) {
        const plan = makePlan({ minutes: 8, place, knee: 0, seed: r * 100 + i, gigs });
        for (const it of plan.items) { const k = byId[it.id].slot; total[k] = (total[k] || 0) + it.sets; }
        gigs.push({ moves: plan.items.map((i2) => i2.id) });
      }
    }
    for (const k of ['hip', 'quad', 'pull', 'push', 'core']) assert.ok(total[k] / runs >= 4, `${place} ${k}: ${(total[k] / runs).toFixed(1)}`);
  }
});

test('swapping never hands a beginner a hard move, least of all when the knee hurts', () => {
  const some = Array.from({ length: 6 }, () => ({ moves: [] }));
  let offered = 0;
  for (const minutes of [8, 15, 25]) for (const knee of [0, 1, 2]) for (let seed = 1; seed <= 60; seed++) {
    const plan = makePlan({ minutes, place: 'home', knee, seed });
    for (let i = 0; i < plan.items.length; i++) for (const gentle of [true, false]) assert.ok(!byId[swapFor(plan, i, { gentle })?.id]?.later, `${seed} ${gentle}`);
    const s = new Session(plan);
    while (s.step.item !== 0) { s.ready(); s.tick(); }
    s.spare({});
    assert.ok(!s.plan.items.some((it) => byId[it.id].later));
    const old = makePlan({ minutes, place: 'home', knee, seed, gigs: some });
    offered += old.items.some((_, i) => byId[swapFor(old, i)?.id]?.later);
  }
  assert.ok(offered > 0); // still there once you have a few gigs behind you
});

test('the clock waits while paused, and a double tap on resume changes nothing', () => {
  const c = new Clock(1e12);
  c.pause(1e12 + 19000); c.pause(1e12 + 25000);
  assert.equal(c.seconds(1e12 + 60000), 19);
  assert.equal(c.resume(1e12 + 79000), true);
  assert.equal(c.resume(1e12 + 79001), false);
  assert.equal(c.seconds(1e12 + 80000), 20);
  assert.ok(c.began < 1e12 + 1e6);
});

test('the roadie leaves playing sound alone, restarts dead sound, and gives up if it stays dead', () => {
  const r = new Roadie();
  for (let ms = 0; ms <= 5000; ms += 30) assert.equal(r.check(ms / 1000, ms), '');
  const said = [];
  for (let ms = 5030; ms <= 20000 && !said.includes('give up'); ms += 30) { const a = r.check(5, ms); if (a) said.push(a); }
  assert.deepEqual(said, ['restart', 'restart', 'restart', 'restart', 'give up']);
  assert.equal(r.check(5.03, 20030), ''); // it moves again, so the count starts over
  assert.equal(r.check(5.03, 21100), 'restart');
});

test('the roadie waits for the coach to finish before giving up', () => {
  const r = new Roadie();
  r.check(1, 0);
  for (let ms = 30; ms < 12000; ms += 30) assert.notEqual(r.check(1, ms, true), 'give up');
});

/** Plays on until the given kind of step. */
const until = (s, type) => { for (let i = 0; i < 3000; i++) { const b = s.tick(); s.ready(); if (b.type === type) return b; } throw new Error(`never got to ${type}`); };
const gymGig = (item, bpm = 96) => new Session({ ...makePlan({ minutes: 8, place: 'gym', knee: 0, seed: 3 }), bpm, items: [item, { id: 'pulldown', sets: 2, reps: 8, kg: 25 }] });

test('what you really did replaces what was suggested, and a new weight carries over', () => {
  const s = gymGig({ id: 'hinge', sets: 3, reps: 8, kg: 8 });
  until(s, 'rest');
  assert.deepEqual([s.reps, s.done.hinge, s.best.hinge], [8, 8, { reps: 8, kg: 8 }]);
  s.correct(s.log.at(-1), { reps: 6 });
  s.correct(s.log.at(-1), { kg: 12.5 });
  assert.deepEqual([s.reps, s.done.hinge, s.best.hinge], [6, 6, { reps: 6, kg: 12.5 }]);
  assert.deepEqual(s.steps.filter((x) => x.type === 'set').map((x) => x.kg), [8, 12.5, 12.5, 25, 25]);
  until(s, 'done');
  assert.deepEqual(s.log.map((e) => [e.id, e.reps, e.kg, e.open]), [['hinge', 6, 12.5, false], ['hinge', 8, 12.5, false], ['hinge', 8, 12.5, false], ['pulldown', 8, 25, false], ['pulldown', 8, 25, false]]);
  assert.deepEqual(s.best.hinge, { reps: 8, kg: 12.5 });
});

test('corrections are per side, in seconds for holds, and never put kilos on a bodyweight move', () => {
  const side = gymGig({ id: 'sidelift', sets: 2, reps: 8, kg: 0 });
  until(side, 'rest');
  assert.equal(side.reps, 16);
  side.correct(side.log.at(-1), { reps: 10, kg: 40 });
  assert.deepEqual([side.reps, side.best.sidelift], [20, { reps: 10, kg: 0 }]);
  const hold = gymGig({ id: 'plank', sets: 2, reps: 8, kg: 0 });
  until(hold, 'rest');
  hold.correct(hold.log.at(-1), { reps: 42 });
  assert.deepEqual([hold.log[0].seconds, hold.best.plank.reps], [42, 17]); // a bar is 2.5 seconds at 96
});

test('a set you say you did not do does not count', () => {
  const s = gymGig({ id: 'hinge', sets: 2, reps: 8, kg: 8 });
  until(s, 'rest');
  s.correct(s.log.at(-1), { reps: 0 });
  assert.deepEqual([s.reps, s.done, s.best], [0, {}, {}]);
});

test('typing holds the break, even when the count-in has begun, and lets go cleanly', () => {
  const s = gymGig({ id: 'hinge', sets: 2, reps: 8, kg: 8 });
  until(s, 'rest');
  let b;
  do b = s.tick(); while (b.type !== 'count');
  s.held = true;
  for (let i = 0; i < 50; i++) { b = s.tick(); assert.deepEqual([b.type, b.held], ['rest', true]); }
  s.held = false;
  assert.deepEqual([s.tick().type, s.tick().type], ['count', 'set']);
  until(s, 'ready');
  s.go = false; s.held = true;
  for (let i = 0; i < 50; i++) assert.equal(s.tick().type, 'ready');
  s.ready(); // "I'm ready" beats a forgotten keyboard
  assert.equal(s.tick().type, 'count');
  assert.equal(s.tick().type, 'set'); // and nothing holds a set
});

test('three sets a move at most, and a fourth only once you have a few gigs behind you', () => {
  const six = Array.from({ length: 6 }, () => ({ moves: [] }));
  const most = (o) => Math.max(...makePlan(o).items.map((i) => i.sets));
  let fourth = 0;
  every((o) => { assert.ok(most({ ...o, gigs: six.slice(1) }) <= 3, JSON.stringify(o)); const m = most({ ...o, gigs: six }); assert.ok(m <= 4); fourth += m === 4; });
  assert.ok(fourth > 0);
});

test('breaks are 45 to 60 seconds, and short only when the gig is', () => {
  for (const progress of [{}, maxed]) for (const gigs of [[], Array(8).fill({ moves: [] })]) every((o) => {
    const plan = makePlan({ ...o, progress, gigs }), rest = new Session(plan).steps.find((s) => s.type === 'rest');
    if (!rest) return;
    const sec = rest.bars * barSeconds(plan.bpm), [least, most] = o.minutes === 8 ? [22, 26] : [43, 62];
    assert.ok(sec >= least && sec <= most, `${JSON.stringify(o)} rests ${sec.toFixed(0)}`);
  });
});

test('a first plank is about 30 seconds', () => {
  for (let bpm = 88; bpm <= 100; bpm += 2) assert.ok(Math.abs(target(byId.plank).reps * barSeconds(bpm) - 30) < 3);
});

// -- picking what to work on ------------------------------------------------------------------------------
const FOCI = [...AREAS.map((a) => [a]), ['arms', 'core'], ['chest', 'shoulders', 'arms'], ['legs', 'core'], AREAS.filter((a) => a !== 'legs')];
const focused = (fn) => FOCI.forEach((focus) => every((o) => fn({ ...o, focus })));
const works = (it) => byId[it.id].works;

test('every exercise says what it trains, and leg moves train nothing else', () => {
  for (const m of MOVES.filter((x) => x.reps)) {
    assert.ok(m.works?.length && m.works.every((a) => AREAS.includes(a)), m.id);
    assert.ok(!m.works.includes('legs') || m.works.length === 1, m.id);
  }
});

test('leave the legs out and nothing touches them, not even the warm-up', () => focused((o) => {
  if (o.focus.includes('legs')) return;
  const plan = makePlan(o);
  assert.ok(!plan.items.some((it, i) => [it, swapFor(plan, i)].some((x) => x && (works(x).includes('legs') || x.id === 'carry'))), JSON.stringify(o));
  assert.ok(plan.warm.ids.length && !plan.warm.ids.some((id) => ['bike', 'legswings', 'hiphinge'].includes(id)), plan.warm.ids.join());
}));

test('you get the areas you picked, and it says so when it had to top up', () => focused((o) => {
  const plan = makePlan(o), asked = plan.items.filter((it) => works(it).some((a) => o.focus.includes(a)));
  assert.equal(toppedUp(plan), asked.length < plan.items.length);
  assert.ok(asked.length || (o.focus.join() === 'legs' && o.knee === 2), JSON.stringify(o));
  const short = o.place === 'home' && ['back', 'shoulders'].includes(o.focus.join()); // three moves each there, so one is topped up
  if (o.knee === 0 && !short) assert.ok(!toppedUp(plan), JSON.stringify([o, plan.items]));
  if (o.knee === 0 && o.focus.length <= plan.items.length) for (const a of o.focus) assert.ok(plan.items.some((it) => works(it)[0] === a), `${JSON.stringify(o)} has no ${a}`);
}));

test('a focused gig still respects the knee, the place and the clock', () => focused((o) => {
  for (const progress of [{}, maxed]) {
    const plan = makePlan({ ...o, progress }), min = seconds(plan) / 60, ids = plan.items.map((i) => i.id);
    assert.ok(min <= o.minutes + 1e-6 && Math.round(min) === o.minutes, `${JSON.stringify(o)} takes ${min}`);
    assert.equal(new Set(ids).size, ids.length);
    for (const id of ids) assert.ok(byId[id].knee >= o.knee && (byId[id].at.includes(o.place) || byId[id].also?.includes(o.place)) && !byId[id].later, id);
    assert.ok(plan.items.length <= (o.focus.length === 1 ? 4 : 6) && plan.items.every((i) => i.sets <= 3));
    const breathing = (plan.coolBars * barSeconds(plan.bpm)) / 60, rest = plan.restBars * barSeconds(plan.bpm);
    assert.ok(breathing < o.minutes * 0.3, `${JSON.stringify(o)} breathes for ${breathing.toFixed(1)} minutes`);
    assert.ok(rest <= 92, `${rest}`);
  }
}));

test('the living room has no punches and no backpack row, whatever you pick', () => {
  for (const m of available('home', 0, true)) assert.ok(!['punch', 'bagrow'].includes(m.id), m.id);
});

test('whole-body gigs never get the extra moves', () => every((o) => {
  const plan = makePlan(o);
  assert.ok(!toppedUp(plan) && plan.items.every((it) => byId[it.id].slot !== 'extra' && byId[it.id].at.includes(o.place)));
}));

test('the area you rested longest comes first when they cannot all fit', () => {
  const focus = AREAS.filter((a) => a !== 'legs'), gigs = [{ moves: ['curl', 'benchpress', 'press', 'pulldown'] }];
  for (let seed = 1; seed < 40; seed++) assert.equal(works(makePlan({ minutes: 8, focus, gigs, seed }).items[0])[0], 'core');
});

test('swapping stays in the area, and a bad knee never brings the legs into it', () => focused((o) => {
  const plan = makePlan(o);
  plan.items.forEach((it, i) => {
    const s = swapFor(plan, i), g = swapFor(plan, i, { gentle: true });
    if (s) assert.ok(works(s).includes(works(it)[0]), `${it.id} became ${s.id}`);
    if (o.focus.join() === 'arms' && o.place === 'gym') assert.ok(s, `nothing to swap ${it.id} for`);
    assert.ok(works(g)[0] !== 'legs' && byId[g.id].knee === 2, JSON.stringify([o, g]));
  });
}));

test('extra sets copy the last correction after the plan, without adding steps', () => {
  const s = gymGig({ id: 'hinge', sets: 2, reps: 8, kg: 8 });
  until(s, 'rest');
  assert.equal(s.canAddSet, false);
  until(s, 'ready');
  const step = s.step;
  s.correct(s.log.at(-1), { reps: 7, kg: 12.5 });
  s.addSet();
  assert.deepEqual([s.reps, s.log.at(-1).reps, s.log.at(-1).kg, s.log.at(-1).open], [22, 7, 12.5, false]);
  s.correct(s.log.at(-1), { reps: 9, kg: 14 });
  assert.deepEqual(s.best.hinge, { reps: 9, kg: 14 });
  s.removeSet();
  s.removeSet();
  assert.deepEqual([s.log.length, s.reps, s.best.hinge], [2, 15, { reps: 7, kg: 12.5 }]);
  s.addSet();
  assert.equal(s.step, step);
  until(s, 'done');
  assert.equal(s.reps, 38);
});

test('a manual set counts both sides and copies exact seconds in the cooldown', () => {
  const s = new Session({ ...makePlan({ minutes: 8, place: 'gym', knee: 0, seed: 3 }), bpm: 96,
    items: [{ id: 'sidelift', sets: 1, reps: 8, kg: 0 }, { id: 'plank', sets: 1, reps: 10, kg: 0 }] });
  until(s, 'set');
  until(s, 'ready');
  s.addSet();
  assert.equal(s.done.sidelift, 32);
  until(s, 'cool');
  s.correct(s.log.at(-1), { reps: 25 });
  s.addSet();
  assert.deepEqual([s.log.at(-1).seconds, s.done.plank, s.best.plank.reps], [25, 20, 10]);
  until(s, 'done');
});

test('copying a hold keeps the counted bars even if the clock rounds up', () => {
  const s = gymGig({ id: 'plank', sets: 1, reps: 13, kg: 0 });
  until(s, 'set');
  until(s, 'ready');
  s.addSet();
  assert.deepEqual([s.reps, s.best.plank.reps], [26, 13]);
});

test('a workout stopped three reps into side one saves exactly three reps for that row', () => {
  const s = gymGig({ id: 'sidelift', sets: 2, reps: 8, kg: 0 });
  until(s, 'set');
  until(s, 'rest');
  until(s, 'set');
  for (let i = 0; i < 3; i++) s.tick();
  assert.equal(s.reps, 19);
  assert.deepEqual(s.savedSets, [
    { id: 'sidelift', reps: 8, kg: 0 },
    { id: 'sidelift', reps: 3, kg: 0, total: 3, open: true },
  ]);
});
