import test from 'node:test';
import assert from 'node:assert/strict';
import { fromText, getStats, getWorkouts, gigsFrom, instant, keyIn, local, Mistake, outingReply, planOuting, seedFor, zone } from '../supabase/functions/claude/tools.js';
import { fromRow, toRow } from '../js/sync.js';
import { amend, setsOf } from '../js/progress.js';
import { makeOuting } from '../js/outings.js';

const SG = 'Asia/Singapore';
// Saturday 2 January 2027, 7:30 in the morning in Singapore. In UTC it is still Friday.
const NOW = new Date('2027-01-01T23:30:00Z'), when = { tz: SG, now: NOW };
const gig = (date, more = {}) => ({ date: `${date}T12:00:00.000Z`, title: 'Clam Jam', seed: Date.parse(date) / 1e6, bpm: 96, layers: ['drums'], moves: ['bridge'], reps: 30, seconds: 540, minutes: 8, place: 'home', knee: 0, best: { bridge: { reps: 10, kg: 0 } }, sets: [10, 10, 10].map((reps) => ({ id: 'bridge', reps, kg: 0 })), feels: ['good'], ...more });
const outing = (start, more = {}) => makeOuting({ kind: 'walk', minutes: 20, start, seed: 5, ...more });
const says = (re) => (e) => { assert.ok(e instanceof Mistake, e.stack); assert.match(e.message, re); return true; };

test('only a whole key in the right header opens the door', () => {
  const key = `dadband_${'0a'.repeat(32)}`;
  for (const h of [`Bearer ${key}`, `bearer ${key}`, `Bearer  ${key} `]) assert.equal(keyIn(h), key);
  for (const h of [null, undefined, '', key, 'Bearer ', `Basic ${key}`, `Bearer ${key}0`, `Bearer ${key.slice(0, -1)}`, `Bearer ${key.toUpperCase()}`, `Bearer ${key} ${key}`, `Bearer x${key}`]) assert.equal(keyIn(h), null, String(h));
});
test('numbers sent as text count, and unknown never becomes zero', () => {
  assert.deepEqual(['25', ' 1.5 ', 'null', null, '', 'many', '-5', '1e3', 7].map(fromText), [25, 1.5, null, null, '', 'many', '-5', '1e3', 7]);
});
test('times go in and out in the owner\'s time zone', () => {
  assert.deepEqual(local(NOW, SG), { date: '2027-01-02', time: '07:30' });
  assert.equal(new Date(instant('2027-01-02', '07:30', SG)).toISOString(), NOW.toISOString());
  for (const tz of [SG, 'UTC', 'America/New_York', 'Asia/Kathmandu', 'Australia/Lord_Howe']) for (const d of ['2026-03-08', '2026-07-01', '2026-11-01', '2026-10-04']) for (const t of ['00:05', '12:00', '23:55']) {
    assert.deepEqual(local(instant(d, t, tz), tz), { date: d, time: t }, `${tz} ${d} ${t}`);
  }
  assert.ok(Number.isFinite(instant('2026-03-08', '02:30', 'America/New_York'))); // the hour that never was
  assert.deepEqual([zone(SG), zone('Mars/Olympus')], [SG, 'UTC']);
});

test('a workout is told move by move, in plain words', () => {
  const g = gig('2027-01-01', {
    place: 'gym', knee: 1, moves: ['dbrow', 'hinge', 'plank'], feels: ['easy', 'good', 'brutal'], reps: 99,
    sets: [{ id: 'dbrow', reps: 8, kg: 8 }, { id: 'hinge', reps: 10, kg: 12.5 }, { id: 'hinge', reps: 6, kg: 12.5, open: true }, { id: 'plank', reps: 12, kg: 0, seconds: 33 }],
  });
  const { workouts: [w], notes } = getWorkouts([g], {}, when);
  assert.deepEqual(w, {
    date: '2027-01-01', time: '20:00', type: 'gym', title: 'Clam Jam', minutes_planned: 8, minutes_actual: 9, knee: 'grumbly', areas: ['back', 'arms', 'legs', 'core'], total_reps: 99,
    moves: [
      { name: 'One-arm dumbbell row', felt: 'easy', sets: [{ reps_per_side: 8, kg: 8 }] },
      { name: 'Dumbbell deadlift', felt: 'good', sets: [{ reps: 10, kg_per_hand: 12.5 }, { reps: 6, kg_per_hand: 12.5, cut_short: true }] },
      { name: 'Plank', felt: 'brutal', sets: [{ seconds: 33 }] },
    ],
  });
  assert.equal(notes.length, 1);
});
test('an older gig never passes its best set off as all of them', () => {
  const { workouts: [w], notes } = getWorkouts([gig('2026-12-30', { sets: undefined })], {}, when);
  assert.deepEqual(w.moves, [{ name: 'Glute bridge', felt: 'good', best_set_only: { reps: 10 } }]);
  assert.match(notes.join(), /nobody knows how many/);
});
test('ratings are only pinned to moves when every move has one', () => {
  const { workouts: [w], notes } = getWorkouts([gig('2026-12-30', { moves: ['bridge', 'plank'], feels: ['brutal'] })], {}, when);
  assert.ok(w.moves.every((m) => !('felt' in m)));
  assert.deepEqual(w.felt_but_not_known_for_which_move, ['brutal']);
  assert.match(notes.join(), /cannot be matched/);
});
test('odd rows do no harm: unknown stays unknown', () => {
  const rows = [{ played_at: new Date('2026-12-30'), details: { seed: 1, bpm: 90, layers: [], moves: ['constructor', 'future-move'] } }, { played_at: 'never', details: {} }, { played_at: new Date(), details: null }];
  const gigs = gigsFrom(rows), { workouts: [w], total } = getWorkouts(gigs, {}, when);
  assert.equal(total, 1);
  assert.deepEqual([w.type, w.knee, w.minutes_planned, w.moves.map((m) => m.name)], ['unknown', null, null, ['constructor', 'future-move']]);
  assert.ok(getStats(gigs, { progress: { nonsense: 1, bridge: { reps: 'x' } } }, {}, when));
});
test('walks and rides say what is known', () => {
  const gigs = [outing('2026-12-31T12:00:00Z', { km: 1.5, family: true, by: 'claude' }), outing('2026-12-30T12:00:00Z', { kind: 'bike', effort: 'brutal' })];
  const [walk, ride] = getWorkouts(gigs, {}, when).workouts.map(({ title, ...w }) => w);
  assert.deepEqual(walk, { date: '2026-12-31', time: '20:00', type: 'walk', minutes_actual: 20, km: 1.5, with_family: true, logged_by_claude: true });
  assert.deepEqual(ride, { date: '2026-12-30', time: '20:00', type: 'bike', minutes_actual: 20, areas: ['legs'], effort: 'brutal' });
});
test('fifty at a time, and it says how to get the rest', () => {
  const gigs = Array.from({ length: 120 }, (_, i) => ({ ...gig('2026-12-20'), date: new Date(Date.parse('2026-12-20') + i * 6e5).toISOString() }));
  const seen = new Set();
  let skip = 0, page;
  do { page = getWorkouts(gigs, { skip }, when); page.workouts.forEach((w) => seen.add(w.date + w.time)); skip += 50; } while (page.older_ones_not_shown);
  assert.deepEqual([skip, seen.size, page.total, page.how_to_get_them], [150, 120, 120, undefined]);
  const first = getWorkouts(gigs, {}, when);
  assert.deepEqual([first.workouts.length, first.older_ones_not_shown], [50, 70]);
  assert.match(first.how_to_get_them, /skip 50/);
  assert.throws(() => getWorkouts(gigs, { from: '2027-01-01', to: '2026-01-01' }, when), says(/from must not/));
});

test('the sums: types, weeks, areas, knees and days, all on the owner\'s calendar', () => {
  const gigs = [
    gig('2026-12-07'), // a Monday
    gig('2026-12-20', { date: '2026-12-20T16:30:00.000Z', knee: 2 }), // Sunday in UTC, Monday the 21st in Singapore
    gig('2026-12-21', { knee: 1, place: 'gym', moves: ['dbrow'], sets: [{ id: 'dbrow', reps: 9, kg: 10 }], best: { dbrow: { reps: 9, kg: 10 } } }),
    outing('2026-12-31T12:00:00Z'),
  ];
  const s = getStats(gigs, {}, {}, when);
  assert.deepEqual([s.today, s.workouts, s.minutes, s.total_reps], ['2027-01-02', 4, 47, 90]);
  assert.deepEqual(s.by_type, { gym: { workouts: 1, minutes: 9 }, home: { workouts: 2, minutes: 18 }, girls: { workouts: 0, minutes: 0 }, walk: { workouts: 1, minutes: 20 }, bike: { workouts: 0, minutes: 0 } });
  assert.deepEqual(s.weeks.map((w) => [w.week_of, w.workouts]), [['2026-12-07', 1], ['2026-12-14', 0], ['2026-12-21', 2], ['2026-12-28', 1]]);
  assert.deepEqual(s.weeks.map((w) => !!w.only_part_of_the_week), [false, false, false, true]);
  assert.deepEqual(s.sets_by_area, { legs: { as_main_area: 6, as_helper: 0 }, back: { as_main_area: 1, as_helper: 0 }, arms: { as_main_area: 0, as_helper: 1 } });
  assert.deepEqual(s.knee_days, { good: 1, grumbly: [], angry: ['2026-12-21'] }); // the worst of the day
  assert.deepEqual([s.right_now.days_since_last_workout, s.right_now.days_since_last_strength_workout], [2, 12]);
  assert.deepEqual(s.right_now.room, { venue: 'Garage', degrees: 37, sold_out: [] }); // 3 x 4 for the gigs, 5 for the walk
});
test('first, best and latest for each move, and the targets for next time', () => {
  const at = (date, reps, kg) => gig(date, { place: 'gym', moves: ['hinge'], sets: [{ id: 'hinge', reps, kg }], best: { hinge: { reps, kg } } });
  const s = getStats([at('2026-12-20', 12, 10), at('2026-12-01', 10, 8), at('2026-12-10', 8, 14)], { progress: { hinge: { reps: 9, kg: 14 }, plank: { reps: 12, kg: 0 } } }, {}, when);
  assert.deepEqual(s.moves, [{ name: 'Dumbbell deadlift', workouts: 3, first: { date: '2026-12-01', reps: 10, kg_per_hand: 8 }, best: { date: '2026-12-10', reps: 8, kg_per_hand: 14 }, latest: { date: '2026-12-20', reps: 12, kg_per_hand: 10 } }]);
  assert.deepEqual(s.right_now.next_targets, [{ name: 'Dumbbell deadlift', reps: 13, kg_per_hand: 10 }]);
});
test('sets nobody kept are called a minimum, and an empty account is not a crash', () => {
  const s = getStats([gig('2026-12-30', { sets: undefined })], {}, {}, when);
  assert.deepEqual(s.sets_by_area.legs, { as_main_area: 0, as_helper: 0 });
  assert.match(s.sets_are_a_minimum, /^1 older/);
  const none = getStats([], undefined, { from: '2000-01-01' }, when);
  assert.deepEqual([none.workouts, none.weeks, none.right_now.days_since_last_workout, none.right_now.room.degrees], [0, [], null, 20]);
  assert.equal(getStats([gig('2026-12-30')], {}, { from: '2000-01-01', to: '2099-01-01' }, when).weeks.length, 1); // not a century of empty weeks
  assert.throws(() => getStats([], {}, { from: '2099-01-01' }, when), says(/future/));
});

const log = (args, gigs = [], seed = 42, o = when) => planOuting({ kind: 'walk', minutes: 25, ...args }, gigs, seed, o);
test('a walk that just ended, or one with a date and time', () => {
  const { status, gig: w } = log({ km: null });
  assert.deepEqual([status, w.date, w.by, w.seed, w.minutes, 'km' in w], ['saved', '2027-01-01T23:05:00.000Z', 'claude', 42, 25, false]);
  assert.equal(log({ date: '2026-12-31', time: '20:15' }).gig.date, '2026-12-31T12:15:00.000Z');
  assert.equal(log({ date: '2027-01-02' }).gig.date, w.date);
  assert.equal(log({ time: '06:00' }).gig.date, '2027-01-01T22:00:00.000Z');
  assert.deepEqual(toRow(w).details.kind, 'walk');
});
test('what it refuses, and what it says', () => {
  for (const [args, re] of [
    [{ date: '2026-12-31' }, /Give the time/], [{ time: '20:15' }, /Give the date/], [{ date: '2027-01-03', time: '08:00' }, /not be over yet/],
    [{ minutes: 0 }, /1 to 240/], [{ km: 0 }, /more than 0/], [{ kind: 'gym' }, /Only walks/], [{ kind: 'bike', family: true }, /only for walks/],
  ]) assert.throws(() => log(args), says(re), JSON.stringify(args));
  const midnight = { tz: SG, now: new Date('2027-01-01T16:10:00Z') }; // ten past twelve: the walk began yesterday
  assert.throws(() => log({ date: '2027-01-02' }, [], 1, midnight), says(/Give the time/));
  assert.equal(log({}, [], 1, midnight).status, 'saved');
});
test('a retry minutes later is the same walk, even without a date', async () => {
  const seed = await seedFor('request-0001');
  assert.equal(seed, await seedFor('request-0001'));
  assert.notEqual(seed, await seedFor('request-0002'));
  const first = log({}, [], seed).gig, later = { tz: SG, now: new Date(+NOW + 3 * 6e4) };
  assert.deepEqual(log({}, [first], seed, later), { status: 'already_saved', gig: first });
  assert.throws(() => log({ minutes: 40 }, [first], seed, later), says(/different workout/));
  const mine = { ...first, by: undefined }; // the same seed on one from the phone means nothing
  assert.equal(log({ date: '2026-12-31', time: '20:00' }, [mine], seed).status, 'saved');
});
test('an overlap of the same kind is asked about, and touching ends are not an overlap', () => {
  const old = outing('2026-12-31T12:00:00Z', { minutes: 20 }), at = (time, more) => log({ date: '2026-12-31', time, ...more }, [old]).status;
  assert.deepEqual(['20:10', '19:50', '20:20', '19:35'].map((t) => at(t)), ['possible_duplicate', 'possible_duplicate', 'saved', 'saved']);
  assert.equal(at('20:10', { kind: 'bike' }), 'saved');
  assert.equal(at('20:10', { allow_duplicate: true }), 'saved');
  const asked = outingReply(log({ date: '2026-12-31', time: '20:10' }, [old]), [old], SG);
  assert.equal(asked.workout.time, '20:00'); // the one already there
  assert.ok(asked.nothing_was_saved && !('degrees_added' in asked));
  const done = log({}), reply = outingReply(done, [done.gig], SG);
  assert.deepEqual([reply.status, reply.degrees_added, reply.room.degrees], ['saved', 6.25, 26.3]);
});

test('the connector reads sparse ratings by move and keeps the old best of a different move', () => {
  const record = gig('2026-12-30', { moves: ['bridge', 'plank'], feels: ['good'], ratings: { plank: 'good' },
    best: { bridge: { reps: 10, kg: 0 }, plank: { reps: 12, kg: 0 } }, sets: [{ id: 'plank', reps: 12, kg: 0 }] });
  const { workouts: [w] } = getWorkouts([record], {}, when);
  assert.equal(w.moves[1].felt, 'good');
  assert.ok(!('felt' in w.moves[0]));
  assert.ok(!('felt_but_not_known_for_which_move' in w));
  assert.deepEqual(w.moves[0].best_set_only, { reps: 10 });
});

test('editing an old workout distinguishes the one known best from actual added sets', () => {
  const old = gig('2026-12-30', { sets: undefined, reps: 40 });
  const before = { gigs: [old], progress: {} };
  const more = amend(before, old, 'bridge', [...setsOf(old, 'bridge'), { reps: 12, kg: 0 }]);
  const back = amend(more, more.gigs[0], 'bridge', setsOf(old, 'bridge'));
  for (const [state, count] of [[more, 1], [back, 0]]) {
    const saved = fromRow(JSON.parse(JSON.stringify(toRow(state.gigs[0]))));
    const { workouts: [w], notes } = getWorkouts([saved], {}, when);
    const stats = getStats([saved], {}, {}, when);
    assert.deepEqual(w.moves[0].best_set_only, { reps: 10 });
    assert.deepEqual(w.moves[0].sets ?? [], count ? [{ reps: 12 }] : []);
    assert.match(notes.join(), /nobody knows how many/);
    assert.equal(stats.sets_by_area.legs.as_main_area, count);
    assert.match(stats.sets_are_a_minimum, /^1 older/);
    assert.equal(stats.total_reps, count ? 52 : 40);
    assert.equal(stats.moves[0].best.reps, count ? 12 : 10);
  }
});

test('MCP estimates use recorded weight first and add unrounded ranges before rounding totals', () => {
  const saved = gig('2026-12-30', { place: 'gym', weightKg: 70, seconds: 906 });
  const old = gig('2026-12-29', { place: 'gym', seconds: 906 });
  const missing = gig('2026-12-28', { seconds: undefined });
  const history = [saved, old, missing], context = { ...when, weightKg: 60 };
  const { workouts, notes } = getWorkouts(history, {}, context);
  assert.deepEqual(workouts.map((w) => w.estimated_calories), ['about 60 to 90 kcal', 'about 50 to 80 kcal', undefined]);
  assert.match(notes.join(' '), /estimate/);
  assert.ok(!JSON.stringify(workouts).includes('weightKg'));
  const stats = getStats(history, undefined, {}, context);
  assert.equal(stats.estimated_calories, 'about 110 to 160 kcal');
  assert.equal(stats.workouts_with_estimates, 2);
  assert.equal(stats.by_type.gym.estimated_calories, stats.estimated_calories);
  assert.equal(stats.weeks.at(-1).estimated_calories, stats.estimated_calories);
  assert.match(stats.notes.join(' '), /estimate/);
  assert.equal(getStats([old], undefined, {}, when).estimated_calories, undefined);
  assert.equal(getWorkouts([old], {}, when).workouts[0].estimated_calories, undefined);
});

test('MCP snapshots the profile on an outing and keeps it on retries', () => {
  const args = { kind: 'bike', minutes: 30 };
  const { gig: ride } = planOuting(args, [], 123, { ...when, weightKg: 60 });
  const retry = planOuting(args, [ride], 123, { ...when, weightKg: 90 });
  assert.equal(fromRow(toRow(ride)).weightKg, 60);
  assert.equal(retry.gig.weightKg, 60);
  assert.equal(getWorkouts([ride], {}, when).workouts[0].estimated_calories, 'about 120 to 150 kcal');
});
