import test from 'node:test';
import assert from 'node:assert/strict';
import { byId } from '../js/moves.js';
import { adapt, makePlan, rng, target } from '../js/plan.js';
import { amend, bank, did, reading, recap, setsOf, cameTrue, forecast, heatOf, proof, room, suggest, heatAt, journey, lastGig, roomAt } from '../js/progress.js';
import { clean, DRAFT, saveDraft, takeDraft } from '../js/store.js';
import { nudge, quote, QUOTES } from '../js/copy.js';
import { Session } from '../js/session.js';

const MON = new Date(2026, 11, 28, 9), day = (n, h = 9) => new Date(2026, 11, 28 + n, h);
const gig = (d, minutes = 8, more = {}) => ({ date: d.toISOString(), seed: 1, bpm: 90, layers: [], moves: ['bridge'], reps: 60, seconds: minutes * 60, minutes, ...more });

test('water starts warm, twenty short gigs boil it, and the next room opens', () => {
  assert.equal(room([]).degrees, 20);
  assert.equal(room([gig(MON)]).degrees, 24);
  const nearly = room(Array(19).fill(gig(MON))), done = room(Array(20).fill(gig(MON)));
  assert.equal(nearly.venue, 0);
  assert.equal(nearly.degrees, 96);
  assert.deepEqual([done.venue, done.degrees, done.soldOut], [1, 20, [nearly.name]]);
});

test('the last venue never runs out', () => {
  const r = room(Array(2000).fill(gig(MON, 25)));
  assert.ok(r.name && r.degrees >= 20 && r.degrees <= 100);
});

test('a gig paused overnight adds only the minutes you chose', () => {
  assert.equal(heatOf(gig(MON, 8, { seconds: 30000 })), 4);
  assert.equal(heatOf({ seconds: 30000 }), 12.5); // saved before minutes were kept
  assert.equal(heatOf({}), 0);
  assert.equal(heatOf({ seconds: 'x', minutes: 8 }), 0);
});

test('a good length for today', () => {
  const s = (gigs, now, o = {}) => suggest({ gigs, now, knee: 0, place: 'gym', ...o });
  assert.equal(s([], MON).minutes, 8);
  assert.equal(s([gig(day(-9))], day(3)).minutes, 15); // a fresh Thursday
  assert.equal(s([gig(day(0)), gig(day(1)), gig(day(2)), gig(day(3))], day(5)).minutes, 8);
  assert.match(s([gig(day(0), 15), gig(day(1), 15)], day(5)).why, /encore/i);
  assert.equal(s([gig(day(-9))], day(3), { knee: 2 }).minutes, 8);
  assert.equal(s([gig(day(3, 7))], day(3, 20)).minutes, 8);
  assert.equal(s([gig(day(-9))], day(6)).minutes, 25);
  assert.equal(s([gig(day(-9))], day(6), { place: 'girls' }).minutes, 15);
  assert.equal(s([], day(6)).minutes, 8); // the very first one is always short
});

test('nothing it says is a telling-off, and future dates do no harm', () => {
  for (let d = 0; d < 7; d++) for (const gigs of [[], [gig(day(-40))], [gig(day(0))], [gig(day(400))], [gig(day(0)), gig(day(d))]]) for (const knee of [0, 1, 2]) {
    const r = suggest({ gigs, knee, place: 'home', now: day(d, 22) });
    assert.ok([8, 15, 25].includes(r.minutes));
    assert.ok(r.why && !/behind|miss|only|should|fail/i.test(r.why), r.why);
  }
});

const look = (o = {}) => forecast({ prefs: { minutes: 8, place: 'home' }, knee: 0, progress: {}, gigs: [], now: MON, seed: 7, ...o });
test('the forecast is repeatable, four weeks out, and leaves your progress alone', () => {
  const progress = { bridge: { reps: 12, kg: 0 } }, gigs = [gig(day(-1))];
  const before = JSON.stringify([progress, gigs]);
  const a = look({ progress, gigs });
  assert.deepEqual(a, look({ progress, gigs }));
  assert.equal(JSON.stringify([progress, gigs]), before);
  assert.equal(new Date(a.date) - MON, 28 * 864e5);
  assert.ok(a.reps > 100);
  assert.ok(a.best.to.reps > a.best.from.reps || a.best.to.kg > a.best.from.kg);
});

test('the forecast follows your own pace, from two gigs a week up', () => {
  assert.equal(look().perWeek, 2);
  assert.equal(look().room.degrees, 52);
  const busy = look({ gigs: Array.from({ length: 8 }, (_, i) => gig(day(-i))) });
  assert.equal(busy.perWeek, 4);
  assert.equal(look({ gigs: [gig(day(400))] }).perWeek, 2);
});

test('the forecast never promises a body', () => {
  for (const ago of [0, 20, 40, 90]) for (const place of ['gym', 'home', 'girls']) for (const knee of [0, 2]) {
    const f = look({ gigs: ago ? [gig(day(-ago))] : [], prefs: { minutes: 25, place }, knee });
    assert.ok(!/shoulder|belly|weight|you will/i.test(f.body), f.body);
  }
  assert.notEqual(look().body, look({ gigs: [gig(day(-90))] }).body);
});

test('proof is the first time against today, and never bad news', () => {
  const then = gig(day(-20), 8, { best: { bridge: { reps: 8, kg: 0 }, press: { reps: 12, kg: 10 } } });
  const up = gig(MON, 8, { best: { bridge: { reps: 12, kg: 0 } } });
  assert.deepEqual(proof([then], up), { id: 'bridge', from: { reps: 8, kg: 0 }, to: { reps: 12, kg: 0 } });
  assert.equal(proof([then], gig(MON, 8, { best: { press: { reps: 8, kg: 12.5 } } })).id, 'press');
  assert.equal(proof([then], gig(MON, 8, { best: { bridge: { reps: 6, kg: 0 } } })), null);
  assert.equal(proof([gig(day(-20))], up), null); // an old save without the detail
  assert.equal(proof([then], gig(MON)), null);
});

test('a session remembers the best set of each move', () => {
  const s = new Session(makePlan({ minutes: 8, place: 'gym', knee: 0, seed: 3 }));
  for (let i = 0; i < 2000 && s.step.type !== 'done'; i++) { s.tick(); s.ready(); }
  for (const it of s.plan.items) assert.deepEqual(s.best[it.id], { reps: it.reps, kg: it.kg });
  assert.ok(byId[s.plan.items[0].id]);
});

test('everything the app loads is packed for offline', async () => {
  const { readFileSync, readdirSync, existsSync } = await import('node:fs');
  const root = new URL('../', import.meta.url);
  const files = [...readFileSync(new URL('sw.js', root), 'utf8').split('const FILES')[1].matchAll(/'([\w./-]+\.\w+)'/g)].map((m) => m[1]);
  for (const f of files) assert.ok(existsSync(new URL(f, root)), f);
  for (const f of readdirSync(new URL('js/', root))) assert.ok(files.includes(`js/${f}`), f);
});

test('a forecast speaks up when it came true, waits its turn, and otherwise says nothing', () => {
  const f = { made: day(-28).toISOString(), date: MON.toISOString(), reps: 100 };
  const two = [gig(day(-20)), gig(MON)]; // 120 reps
  assert.deepEqual(cameTrue(f, two, MON), { due: true, reps: 120 });
  assert.deepEqual(cameTrue(f, two, day(-1)), { due: false, reps: 0 });
  assert.deepEqual(cameTrue({ ...f, reps: 500 }, two, MON), { due: true, reps: 0 });
  assert.deepEqual(cameTrue(f, [gig(day(-20)), gig(day(30))], day(30)), { due: true, reps: 0 }); // late reps don't count
  for (const bad of [undefined, null, 'x', {}, { ...f, made: 'x' }, { ...f, date: 'x' }, { ...f, made: day(9).toISOString() }]) assert.deepEqual(cameTrue(bad, two, MON), { due: true, reps: 0 });
});

test('the forecast shows what is likely, not the luckiest run', () => {
  for (const place of ['gym', 'home']) for (const minutes of [8, 15]) for (const pace of [0, 8]) {
    const prefs = { minutes, place }, gigs = Array.from({ length: pace }, (_, i) => gig(day(-i)));
    const f = look({ prefs, gigs });
    if (!f.best) continue;
    let hit = 0;
    for (let s = 1; s <= 200; s++) {
      const end = target(byId[f.best.id], play4(prefs, gigs, f.perWeek, s * 7919));
      hit += end.kg > f.best.to.kg || (end.kg === f.best.to.kg && end.reps >= f.best.to.reps);
    }
    assert.ok(hit >= 90, `${place} ${minutes} ${pace}: ${f.best.id} ${f.best.from.reps} to ${f.best.to.reps} happens ${hit / 2}% of the time`);
  }
});
function play4(prefs, gigs, perWeek, seed) { // an independent four weeks at the cautious default
  const r = rng(seed), played = [...gigs];
  let p = {};
  for (let i = 0; i < perWeek * 4; i++) {
    const plan = makePlan({ ...prefs, progress: p, gigs: played, seed: Math.floor(r() * 1e9) });
    for (const it of plan.items) { const x = r(); p = adapt(byId[it.id], p, x < 0.3 ? 'easy' : x > 0.9 ? 'brutal' : 'good'); }
    played.push({ moves: plan.items.map((it) => it.id) });
  }
  return p;
}

test('proof for a hold compares seconds, because every song has its own tempo', () => {
  const at = (bpm, reps) => gig(MON, 8, { bpm, best: { plank: { reps, kg: 0 } } });
  assert.equal(proof([at(88, 12)], at(100, 13)), null);
  assert.equal(proof([at(100, 8)], at(88, 12)).id, 'plank');
});

test('a tampered backup cannot smuggle anything in through your progress', async () => {
  const evil = '<img src=x onerror=alert(1)>';
  const { progress } = clean({ gigs: [], progress: { bridge: { reps: evil, kg: 0 }, press: { reps: 10, kg: evil }, plank: null, [evil]: { reps: 9, kg: 0 }, pulldown: { reps: 12, kg: 27.5, x: evil } } });
  assert.deepEqual(progress, {}); // even valid cached numbers have no workout behind them
  assert.deepEqual(clean({ progress: 'x' }).progress, {});
});

test('a gig is banked the same way whether it finished or got cut off', () => {
  const state = { gigs: [], progress: {} }, g = gig(MON, 8, { moves: ['bridge', 'plank'], reps: 20,
    sets: [{ id: 'bridge', reps: 10, kg: 0 }, { id: 'plank', reps: 12, kg: 0 }] });
  bank(state, { record: g, feels: { bridge: 'good' } });
  assert.deepEqual(state.gigs, [g]);
  assert.equal(state.progress.bridge.reps, byId.bridge.reps[0] + 1);
  assert.equal(state.progress.plank.reps, byId.plank.reps[0]);
});
test('a draft survives a crash, comes back once, and rubbish is ignored', () => {
  const box = {}, storage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; }, removeItem: (k) => { delete box[k]; } };
  const draft = { record: { ...gig(MON, 3), seed: 4, bpm: 96, layers: ['drums'], moves: ['bridge'], reps: 9 }, feels: {} };
  saveDraft(draft, storage);
  assert.deepEqual(takeDraft(storage), draft);
  assert.equal(takeDraft(storage), null);
  for (const bad of ['{', 'null', '{}', '{"record":{"reps":0}}', '{"record":{"reps":5,"moves":"x"}}']) { box[DRAFT] = bad; assert.equal(takeDraft(storage), null, bad); }
});

test('how far you have come: from day one, and only what went up', () => {
  const j = journey([
    gig(day(2), 8, { reps: 50, bpm: 120, best: { bridge: { reps: 14, kg: 0 }, plank: { reps: 10, kg: 0 }, clam: { reps: 6, kg: 0 } } }),
    gig(day(0), 8, { reps: 40, bpm: 96, best: { bridge: { reps: 8, kg: 0 }, plank: { reps: 8, kg: 0 }, clam: { reps: 12, kg: 0 } } }),
  ]);
  assert.equal(j.gigs, 2);
  assert.equal(j.dates[0], day(0).toISOString()); // sorted, whatever order they arrive in
  assert.deepEqual(j.heats, [0, 4, 8]);
  assert.equal(j.since, 50);
  assert.deepEqual(j.climbs, [{ id: 'bridge', from: { reps: 8, kg: 0 }, to: { reps: 14, kg: 0 } }]); // 10 fast bars of plank are no longer than 8 slow ones
  assert.deepEqual(journey([]), { gigs: 0, dates: [], heats: [0], since: 0, climbs: [] });
  assert.equal(journey([gig(MON, 8, { best: { clam: 12 } })]).climbs.length, 0);
});
test('the rewind passes through every gig and ends exactly at today', () => {
  const j = journey([gig(day(0), 8), gig(day(1), 15)]);
  assert.deepEqual([heatAt(j, 0), heatAt(j, 0.25), heatAt(j, 0.5), heatAt(j, 1)], [0, 2, 4, 11.5]);
  assert.deepEqual(roomAt(heatAt(j, 1)), room([gig(day(0), 8), gig(day(1), 15)]));
});
test('two minutes of trying it out does not count as having played today', () => {
  const s = (sec) => suggest({ gigs: [gig(day(3, 7), 8, { seconds: sec })], now: day(3, 20) }).why;
  assert.doesNotMatch(s(110), /Already played/);
  assert.match(s(300), /Already played/);
});

test('next time starts from what you did, then how it felt nudges it', () => {
  const next = (sets, feels = {}) => { const state = { gigs: [], progress: { hinge: { reps: 8, kg: 10 } } }; bank(state, { record: gig(MON, 8, { moves: ['hinge'], sets: sets.map(([reps, kg, open]) => ({ id: 'hinge', reps, kg, ...(open && { open }) })) }), feels }); return state.progress.hinge; };
  assert.deepEqual(next([[6, 10]]), { reps: 6, kg: 10 });
  assert.deepEqual(next([[6, 10]], { hinge: 'easy' }), { reps: 8, kg: 10 });
  assert.deepEqual(next([[8, 10], [10, 12.5], [6, 12.5]]), { reps: 10, kg: 12.5 }); // one tired set doesn't drag you down
  assert.deepEqual(next([[3, 20], [9, 12]]), { reps: 9, kg: 12 }); // too heavy, so you went lighter
  assert.deepEqual(next([[30, 10]]), { reps: 14, kg: 10 });
  assert.deepEqual(next([[8, 10], [2, 10, true]]), { reps: 8, kg: 10 });
  assert.equal(next([[2, 10, true]]), undefined); // the gig ended mid-set: that says nothing about you
  assert.equal(did(undefined, 'hinge'), null);
  assert.equal(did([{ id: 'hinge', reps: '<img>', kg: 1 }, null], 'hinge'), null);
});

test('typed numbers: a comma is fine, nonsense changes nothing', () => {
  const kg = { min: 0.5, max: 500 }, reps = { min: 0, max: 200, whole: true };
  assert.deepEqual(['12.5', '12,5', ' 8 ', '', 'abc', '-3', '9999', '0', '1e2'].map((t) => reading(t, kg)), [12.5, 12.5, 8, null, null, null, null, null, null]);
  assert.deepEqual(['0', '12', '8.5', ''].map((t) => reading(t, reps)), [0, 12, null, null]);
});

test('the version on the home screen is the version phones download', async () => {
  const { readFileSync } = await import('node:fs');
  const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  const { version } = JSON.parse(read('package.json'));
  assert.equal(read('index.html').match(/id="version">v([^<]+)</)[1], version);
  assert.equal(read('sw.js').match(/VERSION = 'dad-band-([^']+)'/)[1], version);
});

test('old and current backups use the saved plank set, even with a different cached target', () => {
  const g = gig(MON, 8, { moves: ['plank'], best: { plank: { reps: 8, kg: 0 } } });
  for (const v of [1, 2]) {
    const now = clean({ v, gigs: [g], progress: { plank: { reps: 17, kg: 0 } } });
    assert.equal(now.progress.plank.reps, 8);
    assert.deepEqual(clean(JSON.parse(JSON.stringify(now))).progress, now.progress);
    assert.deepEqual(clean({ v, progress: now.progress }).progress, {});
  }
});

test('a record says what you did, in the order you did it', () => {
  const sets = [['hinge', 10, 12], ['hinge', 10, 12], ['sidelift', 8, 0], ['sidelift', 6, 0], ['hinge', 0, 12], ['press', 8, 10], ['press', 8, 12.5], ['plank', 12, 0], ['plank', 17, 0, 42], ['toString', 5, 0]]
    .map(([id, reps, kg, seconds]) => ({ id, reps, kg, ...(seconds && { seconds }) }));
  assert.deepEqual(recap(gig(MON, 25, { bpm: 96, sets, moves: ['plank'] })), [
    { id: 'hinge', text: '2 \u00d7 10 reps, 12 kg each hand' },
    { id: 'sidelift', text: '8, 6 reps each side' },
    { id: 'press', text: '8 reps, 10 kg, then 8 reps, 12.5 kg' },
    { id: 'plank', text: '30, 42 sec' },
  ]);
});

test('records from before every set was saved show the best one, and older ones just the names', () => {
  const old = gig(MON, 25, { bpm: 92, moves: ['plank', 'hinge', 'clam', 'gone'], best: { plank: { reps: 8, kg: 0 }, hinge: { reps: 8, kg: 10 } } });
  assert.deepEqual(recap(old), [{ id: 'plank', text: 'Best set: 20 sec' }, { id: 'hinge', text: 'Best set: 8 reps, 10 kg each hand' }, { id: 'clam', text: '' }]);
  for (const sets of ['x', [null], [{ id: 'hinge', reps: '<b>', kg: 1 }]]) assert.deepEqual(recap(gig(MON, 8, { sets, moves: ['bridge'] })), [{ id: 'bridge', text: '' }]);
});

test('fixing a record changes the sets, the best, the total and what comes next', () => {
  const g = gig(MON, 15, { reps: 60, moves: ['goblet', 'sidelift'], feels: ['easy', 'good'], sets: [{ id: 'goblet', reps: 8, kg: 8 }, { id: 'sidelift', reps: 8, kg: 0 }, { id: 'goblet', reps: 8, kg: 8 }], best: { goblet: { reps: 8, kg: 8 }, sidelift: { reps: 8, kg: 0 } } });
  const state = { gigs: [g], progress: { goblet: { reps: 10, kg: 8 } } }, before = structuredClone(state);
  const next = amend(state, g, 'goblet', [{ reps: 8, kg: 12.5 }, { reps: 6, kg: 12.5 }], '2026-12-30T00:00:00.000Z');
  assert.deepEqual(state, before); // a sync may be reading the original
  assert.deepEqual(next.gigs[0].sets, [{ id: 'goblet', reps: 8, kg: 12.5 }, { id: 'sidelift', reps: 8, kg: 0 }, { id: 'goblet', reps: 6, kg: 12.5 }]);
  assert.deepEqual([next.gigs[0].best.goblet, next.gigs[0].reps, next.gigs[0].edited], [{ reps: 8, kg: 12.5 }, 58, '2026-12-30T00:00:00.000Z']);
  assert.deepEqual(next.progress.goblet, { reps: 10, kg: 12.5 }); // the "easy" still counts
  assert.equal(amend(state, g, 'sidelift', [{ reps: 10, kg: 0 }]).gigs[0].reps, 64); // two sides
});

test('a gig that only kept its best set can be fixed too, and an old gig leaves the next one alone', () => {
  const old = gig(MON, 25, { reps: 127, moves: ['goblet'], feels: ['brutal'], best: { goblet: { reps: 8, kg: 8 } } }), state = { gigs: [old], progress: { goblet: { reps: 8, kg: 7 } } };
  assert.deepEqual(setsOf(old, 'goblet'), [{ reps: 8, kg: 8 }]);
  const next = amend(state, old, 'goblet', [{ reps: 8, kg: 12.5 }]);
  assert.deepEqual([next.gigs[0].best.goblet, next.gigs[0].reps, next.gigs[0].sets, next.progress.goblet], [{ reps: 8, kg: 12.5 }, 127, undefined, { reps: 8, kg: 11.5 }]);
  const later = { ...state, gigs: [old, gig(day(2), 8, { moves: ['goblet'], best: { goblet: { reps: 8, kg: 7 } } })] };
  assert.deepEqual(amend(later, old, 'goblet', [{ reps: 8, kg: 12.5 }]).progress, state.progress);
  assert.deepEqual(setsOf(gig(MON), 'bridge'), []); // nothing was kept, so nothing to fix
});

test('holds are fixed in seconds', () => {
  const g = gig(MON, 8, { bpm: 96, reps: 20, moves: ['plank'], sets: [{ id: 'plank', reps: 12, kg: 0 }], best: { plank: { reps: 12, kg: 0 } } });
  assert.deepEqual(setsOf(g, 'plank'), [{ reps: 30, kg: 0 }]);
  const next = amend({ gigs: [g], progress: {} }, g, 'plank', [{ reps: 40, kg: 0 }]).gigs[0];
  assert.deepEqual([next.sets, next.best.plank.reps, next.reps], [[{ id: 'plank', reps: 16, kg: 0, seconds: 40 }], 16, 24]);
});

test('the last gig is the newest one, counted in calendar days', () => {
  assert.equal(lastGig([], MON), null);
  const late = gig(day(1, 23)), early = gig(day(0));
  assert.deepEqual(lastGig([late, early], day(2, 1)), { date: late.date, days: 1, legs: true }); // two hours later, but it was yesterday
  assert.equal(lastGig([early, late], day(3)).days, 2);
  assert.equal(lastGig([late], day(0)).days, 0); // a phone with its clock wrong never says "-1 days"
  assert.equal(lastGig([gig(day(0), 8, { moves: ['bagcurl', 'gone'] })], day(1)).legs, false);
});

test('the nudge never shoves, and only asks about sore legs after leg work', () => {
  for (let days = 0; days < 60; days++) for (const legs of [true, false]) {
    const line = nudge({ days, legs });
    assert.ok(line);
    assert.doesNotMatch(line, /lazy|should|must|missed|excuse|\[|\{/i);
    assert.equal(/sore/.test(line), legs && days >= 1 && days <= 3, `${days} ${legs}`);
  }
});

test('one quote all day, a new one tomorrow, and no swearing near small ears', () => {
  assert.equal(quote(day(0, 0)), quote(day(0, 23)));
  assert.equal(new Set(QUOTES.map((_, i) => quote(day(i)))).size, QUOTES.length);
  for (let i = 0; i < QUOTES.length; i++) assert.doesNotMatch(quote(day(i), true), /shit|bloody|fuck|[[\]{|]/i);
});

test('an extra set counts toward volume but never doubles the target, and can be undone', () => {
  const row = { id: 'dbrow', reps: 8, kg: 12.5 };
  const g = gig(MON, 8, { moves: ['dbrow', 'bridge'], feels: ['good', 'easy'], reps: 40, sets: [row, { ...row }, { id: 'bridge', reps: 8, kg: 0 }] });
  const state = { gigs: [g], progress: { dbrow: { reps: 9, kg: 12.5 } } };
  const next = amend(state, g, 'dbrow', [...setsOf(g, 'dbrow'), { reps: 8, kg: 12.5 }]);
  assert.deepEqual(next.gigs[0].sets.map((s) => s.id), ['dbrow', 'dbrow', 'dbrow', 'bridge']);
  assert.deepEqual([next.gigs[0].reps, next.gigs[0].best.dbrow, next.progress.dbrow], [56, { reps: 8, kg: 12.5 }, { reps: 9, kg: 12.5 }]);
  const back = amend(next, next.gigs[0], 'dbrow', setsOf(g, 'dbrow'));
  assert.deepEqual([back.gigs[0].reps, back.gigs[0].sets], [40, g.sets]);
});

test('two 25 second carries stay separate for the next workout', () => {
  const g = gig(MON, 8, { bpm: 96, reps: 10, moves: ['carry'], sets: [{ id: 'carry', reps: 10, kg: 10, seconds: 25 }] });
  const next = amend({ gigs: [g], progress: { carry: { reps: 10, kg: 10 } } }, g, 'carry', [{ reps: 25, kg: 10 }, { reps: 25, kg: 10 }]);
  assert.deepEqual([next.gigs[0].reps, next.gigs[0].best.carry.reps, next.progress.carry.reps], [20, 10, 10]);
  assert.equal(recap(next.gigs[0])[0].text, '2 × 25 sec, 10 kg each hand');
});

test('adding to an old best keeps the unknown volume and every other move', () => {
  const g = gig(MON, 25, { reps: 127, moves: ['hinge', 'plank', 'bridge'], best: { hinge: { reps: 8, kg: 8 }, plank: { reps: 12, kg: 0 } } });
  const next = amend({ gigs: [g], progress: {} }, g, 'hinge', [{ reps: 8, kg: 8 }, { reps: 9, kg: 8 }]);
  assert.equal(next.gigs[0].reps, 136);
  assert.deepEqual(recap(next.gigs[0]).map((r) => r.id), g.moves);
  assert.deepEqual(setsOf(next.gigs[0], 'plank'), [{ reps: 30, kg: 0 }]);
  assert.equal(next.progress.hinge.reps, 9);
});

test('splitting a doubled set corrects a capped target, including a weight increase for effort', () => {
  const g = gig(MON, 8, { moves: ['dbrow'], reps: 48, sets: [8, 16].map((reps) => ({ id: 'dbrow', reps, kg: 8 })) });
  for (const [feels, expected] of [[[], 8], [['good'], 9], [['easy'], 10]]) {
    const state = { gigs: [], progress: {} }, record = { ...g, feels };
    bank(state, { record, feels: { dbrow: feels[0] } });
    const corrected = amend(state, record, 'dbrow', [8, 8, 8].map((reps) => ({ reps, kg: 8 })));
    assert.deepEqual(corrected.progress.dbrow, { reps: expected, kg: 8 });
    assert.equal(corrected.gigs[0].reps, 48);
  }
});

test('adding the displayed 35 seconds to a 13-bar hold keeps both sets at 13 bars', () => {
  const g = gig(MON, 8, { bpm: 96, reps: 13, moves: ['plank'], sets: [{ id: 'plank', reps: 13, kg: 0 }] });
  const state = { gigs: [g], progress: { plank: { reps: 13, kg: 0 } } };
  const next = amend(state, g, 'plank', [...setsOf(g, 'plank'), { reps: 35, kg: 0 }]);
  assert.deepEqual([next.gigs[0].reps, next.gigs[0].best.plank.reps, next.progress.plank.reps], [26, 13, 13]);
});

test('a capped bodyweight move does not inherit the next move’s easy rating', () => {
  const g = gig(MON, 8, { moves: ['bridge', 'plank'], feels: ['easy'], reps: 24, sets: [{ id: 'bridge', reps: 24, kg: 0 }] });
  const state = { gigs: [g], progress: { bridge: { reps: 20, kg: 0 } } };
  const next = amend(state, g, 'bridge', [{ reps: 12, kg: 0 }, { reps: 12, kg: 0 }]);
  assert.deepEqual(next.progress.bridge, { reps: 12, kg: 0 });
});

test('adding and removing the only complete set of an interrupted move restores the prior target', () => {
  const partial = { id: 'hinge', reps: 3, kg: 8, open: true };
  const g = gig(MON, 8, { moves: ['hinge'], reps: 3, sets: [partial], best: { hinge: { reps: 3, kg: 8 } } });
  const prior = gig(day(-1), 8, { moves: ['hinge'], best: { hinge: { reps: 9, kg: 8 } } });
  const state = { gigs: [g, prior], progress: { hinge: { reps: 9, kg: 8 } } };
  const next = amend(state, g, 'hinge', [...setsOf(g, 'hinge'), { reps: 11, kg: 10 }]);
  assert.deepEqual(next.progress.hinge, { reps: 11, kg: 10 });
  assert.equal(next.gigs[0].sets[0].open, true);
  const back = amend(next, next.gigs[0], 'hinge', setsOf(g, 'hinge'));
  assert.deepEqual([back.progress, back.gigs[0].sets, back.gigs[0].reps], [state.progress, [partial], 3]);
});

test('removing the only finished set before a cutoff falls back to the previous workout', () => {
  const sets = [{ id: 'hinge', reps: 9, kg: 8 }];
  const first = gig(MON, 8, { moves: ['hinge'], sets, feels: ['good'] });
  const g = gig(day(1), 8, { moves: ['hinge'], reps: 15, sets: [{ id: 'hinge', reps: 12, kg: 12 }, { id: 'hinge', reps: 3, kg: 12, open: true }] });
  const state = { gigs: [first, g], progress: { hinge: { reps: 12, kg: 12 } } };
  const next = amend(state, g, 'hinge', [{ reps: 3, kg: 12, source: 1 }]);
  assert.deepEqual(next.progress.hinge, { reps: 10, kg: 8 });
  assert.deepEqual(next.gigs[1].sets, [g.sets[1]]);
});

test('a later interrupted set leaves the last completed workout in charge of the target', () => {
  const row = { id: 'hinge', reps: 16, kg: 8 };
  const g = gig(MON, 8, { moves: ['hinge'], reps: 16, sets: [row] });
  const cut = gig(day(1), 8, { moves: ['hinge'], sets: [{ ...row, reps: 3, open: true }], best: { hinge: { reps: 3, kg: 8 } } });
  const state = { gigs: [g, cut], progress: { hinge: { reps: 14, kg: 8 } } };
  const split = [{ reps: 8, kg: 8 }, { reps: 8, kg: 8 }];
  const next = amend(state, g, 'hinge', split);
  assert.deepEqual(next.progress.hinge, { reps: 8, kg: 8 });
  assert.equal(next.gigs[1], cut);
  const completed = { ...cut, sets: [...cut.sets, { ...row, reps: 10 }] };
  const legacy = { ...cut, sets: undefined, best: { hinge: { reps: 10, kg: 8 } } };
  for (const later of [completed, legacy]) {
    const saved = { gigs: [g, later], progress: { hinge: { reps: 10, kg: 8 } } };
    assert.deepEqual(amend(saved, g, 'hinge', split).progress, saved.progress);
  }
});

for (const id of ['hinge', 'dbrow', 'plank', 'carry']) {
  const m = byId[id], kg = m.kg || 0;
  for (const [edit, before, after] of [
    ['split', [16], [8, 8]],
    ['add', [8], [8, 11]],
    ['remove', [8, 11], [8]],
    ['change', [10, 8], [7, 8]],
  ]) for (const later of ['completed', 'interrupted', 'none']) {
    test(`${id}: ${edit} gives the same target as logging it correctly with ${later} later`, () => {
      const row = (reps) => ({ id, kg, reps, ...(m.hold && { seconds: reps * 2.5 }) });
      function log(first) {
        const state = { gigs: [], progress: {} };
        const record = gig(MON, 8, { bpm: 96, moves: [id], sets: first.map(row), feels: ['good'] });
        bank(state, { record, feels: { [id]: 'good' } });
        if (later !== 'none') {
          const set = later === 'completed' ? row(11) : { ...row(3), open: true };
          bank(state, { record: gig(day(1), 8, { bpm: 96, moves: [id], sets: [set], feels: ['easy'] }), feels: { [id]: 'easy' } });
        }
        return state;
      }
      const state = log(before), expected = log(after);
      const edits = after.map((n) => ({ reps: m.hold ? n * 2.5 : n, kg }));
      const corrected = amend(state, state.gigs[0], id, edits);
      assert.deepEqual(corrected.progress[id], expected.progress[id]);
      assert.deepEqual(corrected.progress[id], { reps: Math.min(m.reps[1], later === 'completed' ? 13 : Math.max(...after) + 1), kg });
    });
  }
}

test('removing a later extra uses the corrected earlier set even after reload', () => {
  const set = { id: 'hinge', kg: 8, reps: 16 };
  const g = gig(MON, 8, { moves: ['hinge'], sets: [set], reps: 16 });
  const cut = gig(day(1), 8, { moves: ['hinge'], sets: [{ ...set, reps: 3, open: true }], reps: 3 });
  const state = { gigs: [g, cut], progress: { hinge: { reps: 14, kg: 8 } } };
  const extra = amend(state, cut, 'hinge', [...setsOf(cut, 'hinge'), { reps: 10, kg: 8 }]);
  const split = amend(extra, g, 'hinge', [{ reps: 8, kg: 8 }, { reps: 8, kg: 8 }]);
  assert.equal(split.progress.hinge.reps, 10);
  const saved = JSON.parse(JSON.stringify(split));
  const back = amend(saved, saved.gigs[1], 'hinge', setsOf(cut, 'hinge'));
  assert.deepEqual(back.progress.hinge, { reps: 8, kg: 8 });
});

test('old ratings with gaps are never guessed from the previous target', () => {
  const g = gig(MON, 8, { moves: ['bridge', 'hinge', 'plank'], sets: [{ id: 'hinge', reps: 16, kg: 8 }], feels: ['good', 'easy'] });
  const state = { gigs: [g], progress: { hinge: { reps: 8, kg: 9 } } };
  const corrected = amend(state, g, 'hinge', [{ reps: 8, kg: 8 }, { reps: 8, kg: 8 }]);
  assert.deepEqual(corrected.progress.hinge, { reps: 8, kg: 8 });
});

test('a rating on a partial set cannot change the target even on the first workout', () => {
  const state = { gigs: [], progress: {} };
  const record = gig(MON, 8, { moves: ['hinge'], sets: [{ id: 'hinge', reps: 3, kg: 10, open: true }] });
  bank(state, { record, feels: { hinge: 'easy' } });
  assert.deepEqual(state.progress, {});
});

test('correcting history with no completed sets left clears the obsolete target', () => {
  const g = gig(MON, 8, { moves: ['hinge'], sets: [{ id: 'hinge', reps: 11, kg: 10 }, { id: 'hinge', reps: 3, kg: 10, open: true }] });
  const state = { gigs: [g], progress: { hinge: { reps: 11, kg: 10 } } };
  const corrected = amend(state, g, 'hinge', [{ reps: 3, kg: 10, source: 1 }]);
  assert.deepEqual(corrected.progress, {});
});

test('an untouched copy keeps the actual duration when the original carry is shortened', () => {
  const g = gig(MON, 8, { bpm: 96, reps: 13, moves: ['carry'], sets: [{ id: 'carry', reps: 13, kg: 10 }] });
  const next = amend({ gigs: [g], progress: {} }, g, 'carry', [{ reps: 25, kg: 10 }, { reps: 35, kg: 10, source: -1, copyOf: 0 }]);
  assert.deepEqual(next.gigs[0].sets.map((s) => s.reps), [10, 13]);
  assert.deepEqual([next.gigs[0].reps, next.gigs[0].best.carry.reps, next.progress.carry.reps], [23, 13, 13]);
});

test('old unedited interrupted workouts never supply a rating or a best for next time', () => {
  const prior = gig(MON, 8, { moves: ['hinge'], best: { hinge: { reps: 8, kg: 8 } }, feels: ['good'] });
  const cut = gig(day(1), 8, { moves: ['hinge'], sets: [{ id: 'hinge', reps: 16, kg: 12, open: true }], best: { hinge: { reps: 16, kg: 12 } }, feels: ['easy'] });
  const raw = { v: 2, gigs: [cut, prior], progress: { hinge: { reps: 14, kg: 30 } } };
  const before = structuredClone(raw);
  assert.deepEqual(clean(raw).progress, { hinge: { reps: 9, kg: 8 } });
  assert.deepEqual(raw, before);
  assert.deepEqual(clean({ ...raw, gigs: [cut] }).progress, {});
});

test('the workout order on disk cannot decide the winner for simultaneous moves', () => {
  const a = gig(MON, 8, { seed: 123, moves: ['bridge'], best: { bridge: { reps: 15, kg: 0 } } });
  const b = gig(MON, 8, { seed: 234, moves: ['bridge'], best: { bridge: { reps: 10, kg: 0 } } });
  const first = clean({ gigs: [a, b] }).progress, second = clean({ gigs: [b, a] }).progress;
  assert.deepEqual(first, second);
  assert.ok([10, 15].includes(first.bridge.reps));
});

test('removing an interrupted set subtracts only the side actually done, even in older saves', () => {
  const full = { id: 'sidelift', reps: 8, kg: 0 };
  for (const partial of [{ reps: 3, total: 3 }, { reps: 3 }, { reps: 8, total: 11 }, { reps: 8 }]) {
    const cut = { ...full, ...partial, open: true };
    const g = gig(MON, 8, { moves: ['sidelift'], sets: [full, cut], reps: partial.reps === 3 ? 19 : 27 });
    const state = { gigs: [g], progress: {} };
    const completed = amend(state, g, 'sidelift', [{ reps: 8, kg: 0 }]);
    assert.equal(completed.gigs[0].reps, 16);
    const extra = amend(state, g, 'sidelift', [...setsOf(g, 'sidelift'), { reps: 8, kg: 0 }]);
    assert.equal(extra.gigs[0].reps, g.reps + 16);
    const changed = amend(extra, extra.gigs[0], 'sidelift', [{ reps: 8, kg: 0 }, { reps: 5, kg: 0 }, { reps: 8, kg: 0 }]);
    assert.equal(changed.gigs[0].reps, 42);
    assert.equal(changed.progress.sidelift.reps, 8);
  }
});

test('a lighter extra set never lowers the weight for next time', () => {
  const set = (reps, kg, extra) => ({ id: 'hinge', reps, kg, ...(extra && { extra }) });
  const planned = [set(10, 20), set(10, 20)];
  assert.deepEqual(did([...planned, set(12, 10, true)], 'hinge'), { reps: 10, kg: 20 });
  assert.deepEqual(did([...planned, set(9, 25, true), set(12, 10, true)], 'hinge'), { reps: 9, kg: 25 }); // only the lighter one is ignored
  assert.deepEqual(did([...planned, set(12, 20, true)], 'hinge'), { reps: 12, kg: 20 }); // as heavy: more reps count
  assert.deepEqual(did([...planned, set(9, 25, true)], 'hinge'), { reps: 9, kg: 25 }); // heavier counts as well
  assert.deepEqual(did([...planned, set(12, 10)], 'hinge'), { reps: 12, kg: 10 }); // a planned set you went lighter on still does
  assert.deepEqual(did([{ ...set(10, 20), open: true }, set(12, 10, true)], 'hinge'), { reps: 12, kg: 10 }); // all there is to go on
});

test('a set added to a saved gig is extra, but one that replaces a set is not', () => {
  const sets = [{ id: 'hinge', reps: 10, kg: 20 }, { id: 'hinge', reps: 10, kg: 20 }];
  const g = gig(MON, 8, { moves: ['hinge'], reps: 20, best: { hinge: { reps: 10, kg: 20 } }, sets, feels: [] });
  const state = { gigs: [g], progress: {} }, now = { reps: 10, kg: 20 }, light = { reps: 12, kg: 10, source: -1, copyOf: 1 };
  const added = amend(state, g, 'hinge', [now, now, light]);
  assert.deepEqual(added.gigs[0].sets.map((s) => !!s.extra), [false, false, true]);
  assert.deepEqual(added.progress.hinge, { reps: 10, kg: 20 });
  const again = amend(added, added.gigs[0], 'hinge', [now, now, { reps: 13, kg: 10 }]); // edited later, still extra
  assert.deepEqual(again.progress.hinge, { reps: 10, kg: 20 });
  const swapped = amend(state, g, 'hinge', [{ ...now, source: 0 }, light]);
  assert.deepEqual(swapped.progress.hinge, { reps: 12, kg: 10 });
});

test('an extra set from the gig is saved as one', () => {
  const s = new Session(makePlan({ minutes: 8, seed: 3 }));
  s.log.push({ id: 'hinge', item: 0, reps: 10, kg: 20, total: 10, open: false });
  s.at = s.steps.findIndex((x) => x.type === 'cool');
  s.addSet();
  assert.deepEqual(s.savedSets, [{ id: 'hinge', reps: 10, kg: 20 }, { id: 'hinge', reps: 10, kg: 20, extra: true }]);
});
