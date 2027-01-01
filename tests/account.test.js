import { amend } from '../js/progress.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Account } from '../js/account.js';
import { gigId, same, toRow } from '../js/sync.js';
import { clean, load, restoreBackup, DRAFT } from '../js/store.js';

const gig = (n, more = {}) => ({ date: new Date(1.79e12 + n * 36e5).toISOString(), title: 'Clam Jam', seed: n, bpm: 96, layers: ['drums'], moves: ['clam'], reps: 24, seconds: 480, place: 'gym', knee: 0, minutes: 8, best: { clam: 12 }, feels: ['good'], ...more });

const shuffled = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, shuffled(x)])) : v); // jsonb keeps no key order
/** A pretend Supabase that keeps rows per person, like the real rules do. */
function cloud() {
  const c = { gigs: {}, profiles: {}, user: null, down: false, during: null, calls: [], auth: {}, bad: null, sendError: null };
  const net = { message: 'Failed to fetch' };
  const mine = () => (c.gigs[c.user] ??= new Map());
  c.auth.signInWithPassword = async ({ email, password }) => {
    c.calls.push(['login', email]);
    if (c.sendError) return { data: {}, error: c.sendError };
    return password === 'right' ? (c.user = email, { data: { session: {}, user: { id: email } }, error: null }) : { data: {}, error: { code: 'invalid_credentials' } };
  };
  c.auth.getSession = async () => ({ data: { session: c.user && { user: { id: c.user } } }, error: null });
  c.auth.signOut = async (a) => { c.calls.push(['out', a]); c.user = null; return { error: null }; };
  c.rpc = async (name) => { c.calls.push(['rpc', name]); return { error: c.down ? net : null }; };
  c.from = (table) => ({
    delete: () => ({ eq: async (_, id) => { c.calls.push(['delete', id]); if (c.down) return { error: net }; mine().delete(id); if (c.lost) { c.down = true; return { error: net }; } return { error: null }; } }),
    select: () => {
      let after = '';
      const q = { order: () => q, gt: (_, id) => { after = id; return q; }, limit: async (n) => { await c.during?.(); return c.down ? { data: null, error: net } : { data: structuredClone([...mine().values()].filter((r) => r.id > after).sort((x, y) => (x.id < y.id ? -1 : 1)).slice(0, n)), error: null }; },
        maybeSingle: async () => (c.down ? { data: null, error: net } : { data: c.profiles[c.user] ? shuffled(c.profiles[c.user]) : null, error: null }) };
      return q;
    },
    update: (more) => ({ eq: async (_, id) => { c.calls.push(['update', id]); c.duringUpdate?.(); if (c.down) return { error: net }; if (c.locked) return { error: { code: '42501', message: 'permission denied' } }; if (mine().has(id)) Object.assign(mine().get(id), structuredClone(more)); return { error: null }; } }),
    upsert: async (rows, opts) => {
      c.calls.push([table, opts]);
      if (c.down) return { error: net };
      if (table === 'profiles' && c.noProfile) return { error: net };
      if (table === 'profiles') { c.profiles[c.user] = structuredClone(rows); return { error: null }; }
      if (rows.some((r) => r.id === c.bad)) return { error: { code: '23514', message: 'check' } };
      for (const r of rows) if (!mine().has(r.id)) mine().set(r.id, structuredClone(r));
      return { error: null };
    },
  });
  return c;
}
function phone(client, start = {}) {
  const box = {};
  const storage = { getItem: (k) => box[k] ?? null, setItem: (k, v) => { box[k] = v; }, removeItem: (k) => { delete box[k]; } };
  const p = { state: clean(start), storage };
  p.account = new Account({ client, storage, getState: () => p.state, setState: (s) => { p.state = s; } });
  p.login = async (who = 'a') => { const r = await p.account.signIn(who, 'right'); await p.account.sync(); return r; };
  return p;
}

test('first login adds what is on the phone, once', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1), gig(2)] });
  assert.equal(await p.login(), 'ok');
  await p.account.sync();
  assert.equal(c.gigs.a.size, 2);
  assert.equal(p.account.status().waiting, 0);
  assert.deepEqual(c.calls.find(([t]) => t === 'gigs')[1], { onConflict: 'user_id,id', ignoreDuplicates: true });
});
test('two phones with the same old backup end up with the same gigs', async () => {
  const c = cloud(), one = phone(c, { gigs: [gig(1), gig(2)] }), two = phone(c, { gigs: [gig(2), gig(3)] });
  await one.login(); await two.login(); await one.account.sync();
  assert.deepEqual(one.state.gigs.map((g) => g.seed), [1, 2, 3]);
  assert.deepEqual(two.state.gigs.map((g) => g.seed), [1, 2, 3]);
});
test('more than a thousand gigs all arrive', async () => {
  const c = cloud();
  c.gigs.a = new Map(Array.from({ length: 2300 }, (_, i) => [gigId(gig(i)), toRow(gig(i))]));
  const p = phone(c); await p.login();
  assert.equal(p.state.gigs.length, 2300);
});
test('no signal: nothing is lost, and it goes up later', async () => {
  const c = cloud(), p = phone(c); await p.login();
  c.down = true; p.state.gigs.push(gig(1));
  assert.equal(await p.account.sync(), 'offline');
  assert.equal(p.account.status().waiting, 1);
  c.down = false;
  assert.equal(await p.account.sync(), 'synced');
  assert.equal(c.gigs.a.size, 1);
});
test('a gig finished during a sync is kept and goes up next time', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)] }); await p.login();
  c.during = () => { c.during = null; p.state = { ...p.state, gigs: [...p.state.gigs] }; queueMicrotask(() => p.state.gigs.push(gig(2))); };
  await p.account.sync(); await p.account.sync();
  assert.deepEqual(p.state.gigs.map((g) => g.seed), [1, 2]);
  assert.equal(c.gigs.a.size, 2);
});
test('an expired login pauses syncing and wipes nothing', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)] }); await p.login();
  c.user = null; p.state.gigs.push(gig(2));
  assert.equal(await p.account.sync(), 'signin');
  assert.equal(p.state.gigs.length, 2);
  assert.equal(p.account.status().owner, 'a');
});
test('someone else cannot log in over your records', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)] }); await p.login('a');
  assert.equal(await p.account.signIn('b', 'right'), 'other');
  await p.account.sync();
  assert.equal(c.gigs.b, undefined);
  assert.equal(p.state.gigs.length, 1);
});
test('settings: the account wins at first, then the last change wins, and names stay put', async () => {
  const c = cloud(), one = phone(c, { mild: true, names: { big: 'Zebedina' } }); await one.login();
  const two = phone(c, { mild: false, names: { big: 'Other' } }); await two.login();
  assert.equal(two.state.mild, true);
  assert.equal(two.state.names.big, 'Other');
  two.state = { ...two.state, mild: false }; await two.account.sync(); await one.account.sync();
  assert.equal(one.state.mild, false);
  assert.equal(one.state.names.big, 'Zebedina');
  assert.doesNotMatch(JSON.stringify(c.profiles), /Zebedina|Other/);
});
test('a tap on the laptop during a sync does not undo the phone\'s progress', async () => {
  const c = cloud(), one = phone(c, { gigs: [gig(1, { best: { clam: { reps: 9, kg: 0 } } })] }), two = phone(c); await one.login(); await two.login();
  one.state = amend(one.state, one.state.gigs[0], 'clam', [{ reps: 11, kg: 0 }]); await one.account.sync();
  c.during = () => { c.during = null; two.state = { ...two.state, prefs: { ...two.state.prefs, minutes: 15 } }; };
  await two.account.sync(); await two.account.sync(); await one.account.sync();
  for (const p of [one, two]) { assert.equal(p.state.progress.clam.reps, 12); assert.equal(p.state.prefs.minutes, 15); }
});
test('a sync with no news uploads nothing and looks like no change', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)], progress: { clam: { reps: 10, kg: 0 }, plank: { reps: 9, kg: 0 } } }); await p.login();
  const before = structuredClone(p.state), calls = c.calls.length;
  await p.account.sync();
  assert.ok(same(before, p.state));
  assert.equal(c.calls.length, calls);
});
test('one bad gig does not block the others', async () => {
  const c = cloud(); c.bad = gigId(gig(2));
  const offline = gig(2, { moves: ['hinge'], best: { hinge: { reps: 9, kg: 8 } }, feels: [] });
  const p = phone(c, { gigs: [gig(1), offline, gig(3)] }); await p.login();
  assert.deepEqual(p.state.progress.hinge, { reps: 9, kg: 8 });
  assert.equal(c.profiles.a.details.progress.hinge, undefined);
  assert.equal(c.gigs.a.size, 2);
  assert.equal(p.account.status().waiting, 1);
});
test('logging in explains what went wrong, and never keeps the password', async () => {
  const c = cloud(), p = phone(c), say = async (error) => { c.sendError = error; return p.account.signIn('a', 'right'); };
  assert.equal(await p.account.signIn('a', 'nope'), 'wrong');
  assert.equal(await say({ code: 'over_request_rate_limit' }), 'wait');
  assert.equal(await say({ code: 'email_not_confirmed' }), 'unconfirmed');
  assert.equal(await say({ name: 'AuthRetryableFetchError' }), 'offline');
  assert.equal(p.account.status().owner, null);
  c.sendError = null;
  assert.equal(await p.account.signIn(' A ', 'right'), 'ok');
  assert.equal(c.calls.at(-1)[1], 'a');
  assert.doesNotMatch(p.storage.getItem('dadband.account.v1'), /right/);
});
test('signing out and deleting clear only when they should', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)] }); await p.login();
  c.down = true;
  assert.equal(await p.account.deleteAccount(), 'offline');
  assert.equal(p.state.gigs.length, 1);
  c.down = false;
  await p.account.signOut();
  assert.deepEqual(c.calls.at(-1), ['out', { scope: 'local' }]);
  assert.equal(p.state.gigs.length, 0);
  assert.equal(p.account.status().owner, null);
});

test('a choice made while a sync is running is kept, even when it changes the same object', async () => {
  const c = cloud(), p = phone(c, { prefs: { minutes: 8, place: 'gym' } });
  await p.login();
  p.state.prefs.minutes = 15; // something to upload
  const from = c.from;
  c.from = (table) => { const t = from(table); return { ...t, upsert: async (...a) => { p.state.prefs.place = 'home'; return t.upsert(...a); } }; };
  await p.account.sync();
  assert.equal(p.state.prefs.place, 'home');
  c.from = from;
  await p.account.sync();
  assert.equal(c.profiles.a.details.prefs.place, 'home');
});
test('an interrupted gig does not outlive a sign-out', async () => {
  const p = phone(cloud());
  await p.login();
  p.storage.setItem(DRAFT, '{}');
  await p.account.signOut();
  assert.equal(p.storage.getItem(DRAFT), null);
});

test('a deleted record goes from the account and from every other device, and stays gone', async () => {
  const c = cloud(), one = phone(c, { gigs: [gig(1), gig(2)] }), two = phone(c);
  await one.login(); await two.login();
  assert.equal(await one.account.remove(one.state.gigs[0]), 'ok');
  assert.deepEqual(one.state.gigs.map((g) => g.seed), [2]);
  await two.account.sync(); await one.account.sync();
  for (const p of [one, two]) assert.deepEqual(p.state.gigs.map((g) => g.seed), [2]);
  assert.equal(c.gigs.a.size, 1);
});
test('no signal or an expired login: nothing is deleted anywhere', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)] }); await p.login();
  c.down = true;
  assert.equal(await p.account.remove(p.state.gigs[0]), 'offline');
  c.down = false; c.user = null;
  assert.equal(await p.account.remove(p.state.gigs[0]), 'signin');
  assert.equal(p.state.gigs.length, 1);
  assert.equal(c.gigs.a.size, 1);
});
test('deleting during a sync waits for it, so the record cannot come back', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1), gig(2)] }); await p.login();
  const syncing = p.account.sync();
  assert.equal(await p.account.remove(p.state.gigs[0]), 'ok');
  await syncing; await p.account.sync();
  assert.deepEqual(p.state.gigs.map((g) => g.seed), [2]);
  assert.equal(c.gigs.a.size, 1);
});
test('deleting the only record also resets the targets, on every device', async () => {
  const start = { gigs: [gig(1, { best: { clam: { reps: 13, kg: 0 } } })], progress: { clam: { reps: 14, kg: 0 } }, forecast: { made: 'x', date: 'y', reps: 5 }, mild: true };
  const c = cloud(), one = phone(c, start), two = phone(c); await one.login(); await two.login();
  assert.equal(two.state.progress.clam.reps, 14);
  await one.account.remove(one.state.gigs[0]);
  await two.account.sync(); await one.account.sync();
  for (const p of [one, two]) { assert.deepEqual(p.state.progress, {}); assert.equal(p.state.forecast, undefined); assert.equal(p.state.mild, true); }
});
test('deleting on a phone that is out of date never touches newer gigs, targets or settings', async () => {
  const c = cloud(), a = phone(c, { gigs: [gig(1)], progress: { clam: { reps: 10, kg: 0 } } }), b = phone(c); await a.login(); await b.login();
  b.state = { ...b.state, gigs: [...b.state.gigs, gig(2, { best: { clam: { reps: 14, kg: 0 } } })], progress: { clam: { reps: 15, kg: 0 } }, prefs: { ...b.state.prefs, minutes: 25 } };
  await b.account.sync();
  assert.equal(await a.account.remove(a.state.gigs[0]), 'ok');
  await b.account.sync();
  for (const p of [a, b]) { assert.deepEqual(p.state.gigs.map((g) => g.seed), [2]); assert.equal(p.state.progress.clam.reps, 15); assert.equal(p.state.prefs.minutes, 25); }
});
test('a gig that went up before the settings failed can still be deleted elsewhere', async () => {
  const c = cloud(), a = phone(c), b = phone(c); await a.login(); await b.login();
  a.state = { ...a.state, gigs: [gig(1)], mild: true };
  c.noProfile = true; await a.account.sync(); c.noProfile = false;
  await b.account.sync(); assert.equal(await b.account.remove(b.state.gigs[0]), 'ok');
  await a.account.sync();
  assert.equal(a.state.gigs.length, 0);
  assert.equal(c.gigs.a.size, 0);
});
test('signal lost at the worst moment: it says so, and sorts itself out later', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)], progress: { clam: { reps: 14, kg: 0 } } }); await p.login();
  c.lost = true;
  assert.equal(await p.account.remove(p.state.gigs[0]), 'unsure');
  assert.equal(p.state.gigs.length, 1);
  c.lost = c.down = false; await p.account.sync();
  assert.equal(p.state.gigs.length, 0);
  assert.deepEqual(p.state.progress, {});
});
test('an expired login during a delete shows the way back in', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)] }); await p.login();
  c.user = null;
  assert.equal(await p.account.remove(p.state.gigs[0]), 'signin');
  assert.equal(p.account.status().phase, 'signin');
});
test('a server hiccup during a delete is not reported as "nothing was deleted"', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)] }); await p.login();
  const from = c.from;
  c.from = (table) => ({ ...from(table), delete: () => ({ eq: async () => ({ error: { message: '<html>502 Bad Gateway</html>' } }) }) });
  assert.equal(await p.account.remove(p.state.gigs[0]), 'unsure');
  c.from = (table) => ({ ...from(table), delete: () => ({ eq: async () => ({ error: { code: '42501', message: 'permission denied' } }) }) });
  assert.equal(await p.account.remove(p.state.gigs[0]), 'error');
  assert.equal(p.state.gigs.length, 1);
});

test('a corrected gig reaches the account and the other phone, once', async () => {
  const c = cloud(), one = phone(c, { gigs: [gig(1), gig(2)] }), two = phone(c); await one.login(); await two.login();
  one.state = { ...one.state, gigs: one.state.gigs.map((g) => (g.seed === 1 ? { ...g, reps: 99, edited: '2027-01-01T00:00:00.000Z' } : g)) };
  assert.equal(one.account.status().waiting, 1);
  assert.equal(await one.account.sync(), 'synced');
  assert.equal(one.account.status().waiting, 0);
  await two.account.sync(); await two.account.sync(); await one.account.sync();
  assert.deepEqual([one, two].map((p) => p.state.gigs.map((g) => g.reps)), [[99, 24], [99, 24]]);
  assert.equal(two.account.status().waiting, 0);
  assert.equal(c.calls.filter(([t]) => t === 'update').length, 1);
});
test('a correction the account refuses stays on the phone and tries again', async () => {
  const c = cloud(), p = phone(c, { gigs: [gig(1)] }); await p.login();
  c.locked = true;
  p.state = { ...p.state, gigs: [{ ...p.state.gigs[0], reps: 99, edited: '2027-01-01T00:00:00.000Z' }] };
  assert.equal(await p.account.sync(), 'synced');
  assert.deepEqual([p.state.gigs[0].reps, p.account.status().waiting], [99, 1]);
  c.locked = false; await p.account.sync();
  assert.deepEqual([[...c.gigs.a.values()][0].details.reps, p.account.status().waiting], [99, 0]);
});

test('two offline corrections sync the target of the winning record to both phones and the profile', async () => {
  const row = { id: 'hinge', reps: 16, kg: 8 };
  const g = gig(1, { moves: ['hinge'], feels: [], reps: 16, sets: [row], best: { hinge: { reps: 16, kg: 8 } } });
  const c = cloud(), one = phone(c, { gigs: [g], progress: { hinge: { reps: 14, kg: 8 } } }), two = phone(c);
  await one.login();
  await two.login();
  one.state = amend(one.state, one.state.gigs[0], 'hinge', [{ reps: 8, kg: 8 }, { reps: 8, kg: 8 }], '2027-01-03T00:00:00Z');
  two.state = amend(two.state, two.state.gigs[0], 'hinge', [{ reps: 11, kg: 8 }], '2027-01-02T00:00:00Z');
  await one.account.sync();
  await two.account.sync();
  assert.equal(two.state.progress.hinge.reps, 8);
  assert.equal(c.profiles.a.details.progress.hinge.reps, 8);
  await one.account.sync();
  assert.deepEqual(one.state.progress, two.state.progress);
  assert.deepEqual(two.state.gigs[0].sets.map((s) => s.reps), [8, 8]);
});

test('sync clears a stale target when a correction leaves only interrupted sets', async () => {
  const row = { id: 'hinge', kg: 8, reps: 8 };
  const g = gig(1, { moves: ['hinge'], feels: ['easy'], reps: 16, sets: [{ ...row, open: true }, row], best: { hinge: { reps: 8, kg: 8 } } });
  const c = cloud(), one = phone(c, { gigs: [g], progress: { hinge: { reps: 10, kg: 8 } } }), two = phone(c);
  await one.login();
  await two.login();
  one.state = amend(one.state, one.state.gigs[0], 'hinge', [{ reps: 8, kg: 8 }]);
  await one.account.sync();
  two.state.progress.hinge = { reps: 11, kg: 8 }; // stale profile from another device
  await two.account.sync();
  assert.equal(two.state.gigs[0].sets[0].open, true);
  assert.equal(two.state.progress.hinge, undefined);
  assert.equal(c.profiles.a.details.progress.hinge, undefined);
});

function orders(steps) {
  if (!steps.length) return [[]];
  return steps.flatMap((step) => orders(steps.filter((s) => s !== step)).map((rest) => [step, ...rest]));
}

for (const order of orders(['load', 'edit', 'restore', 'sync'])) {
  test(`same workouts, same targets: ${order.join(' → ')}`, async (t) => {
    const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => null } });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
      else delete globalThis.localStorage;
    });
    const row = { id: 'hinge', reps: 16, kg: 8 };
    const original = gig(1, { moves: ['hinge', 'plank'], best: { hinge: { reps: 16, kg: 8 }, plank: { reps: 13, kg: 0 } },
      sets: [row, { id: 'plank', reps: 13, kg: 0 }], feels: ['easy'] });
    const partial = gig(2, { moves: ['hinge'], sets: [{ ...row, open: true }], best: { hinge: { reps: 16, kg: 8 } }, feels: ['easy'] });
    const legacy = gig(3, { moves: ['bridge'], best: { bridge: { reps: 10, kg: 0 } }, feels: ['good'] });
    const stale = { hinge: { reps: 14, kg: 15 }, plank: { reps: 15, kg: 0 }, clam: { reps: 14, kg: 0 } };
    const backup = { v: 2, gigs: [legacy, partial, original], progress: stale };
    const c = cloud(), p = phone(c, structuredClone(backup));
    await p.login();
    let split = false;
    for (const step of order) {
      p.state.progress = structuredClone(stale);
      if (step === 'load') {
        const save = JSON.stringify(p.state);
        t.mock.method(globalThis.localStorage, 'getItem', () => save);
        p.state = load();
      }
      if (step === 'restore') p.state = restoreBackup(p.state, backup);
      if (step === 'sync') {
        c.profiles.a.details.progress = structuredClone(stale);
        assert.equal(await p.account.sync(), 'synced');
        assert.deepEqual(c.profiles.a.details.progress, p.state.progress);
      }
      if (step === 'edit') {
        const g = p.state.gigs.find((g) => g.seed === 1);
        p.state = amend(p.state, g, 'hinge', [{ reps: 8, kg: 8 }, { reps: 8, kg: 8 }]);
        split = true;
      }
      assert.deepEqual(p.state.progress, { hinge: { reps: split ? 8 : 14, kg: 8 }, plank: { reps: 13, kg: 0 }, bridge: { reps: 11, kg: 0 } }, step);
      assert.deepEqual(p.state.gigs.find((g) => g.seed === 2), partial);
      assert.deepEqual(p.state.gigs.find((g) => g.seed === 3), legacy);
    }
  });
}

test('an edit during upload stays pending and the profile matches the uploaded revision', async () => {
  const row = { id: 'hinge', reps: 8, kg: 8 };
  const record = gig(1, { moves: ['hinge'], feels: [], reps: 8, sets: [row], best: { hinge: { reps: 8, kg: 8 } } });
  const c = cloud(), p = phone(c, { gigs: [record] });
  await p.login();
  const correct = (n) => {
    p.state = amend(p.state, p.state.gigs[0], 'hinge', [{ reps: n, kg: 8 }], `2027-01-01T00:00:${n}Z`);
  };
  correct(10);
  c.duringUpdate = () => { c.duringUpdate = null; correct(12); };
  await p.account.sync();
  const remote = () => [c.gigs.a.get(gigId(record)).details.sets[0].reps, c.profiles.a.details.progress.hinge.reps];
  assert.deepEqual(remote(), [10, 10]);
  assert.deepEqual([p.state.gigs[0].sets[0].reps, p.state.progress.hinge.reps, p.account.status().waiting], [12, 12, 1]);
  await p.account.sync();
  assert.deepEqual(remote(), [12, 12]);
  assert.equal(p.account.status().waiting, 0);
});
