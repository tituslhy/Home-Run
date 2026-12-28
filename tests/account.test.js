import test from 'node:test';
import assert from 'node:assert/strict';
import { Account } from '../js/account.js';
import { gigId, same, toRow } from '../js/sync.js';
import { clean } from '../js/store.js';

const gig = (n, more = {}) => ({ date: new Date(1.79e12 + n * 36e5).toISOString(), title: 'Clam Jam', seed: n, bpm: 96, layers: ['drums'], moves: ['clam'], reps: 24, seconds: 480, place: 'gym', knee: 0, minutes: 8, best: { clam: 12 }, feels: ['good'], ...more });

const shuffled = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, shuffled(x)])) : v); // jsonb keeps no key order
/** A pretend Supabase that keeps rows per person, like the real rules do. */
function cloud() {
  const c = { gigs: {}, profiles: {}, user: null, down: false, during: null, calls: [], auth: {}, bad: null, sendError: null };
  const net = { message: 'Failed to fetch' };
  const mine = () => (c.gigs[c.user] ??= new Map());
  c.auth.signInWithOtp = async (a) => { c.calls.push(['send', a]); return { error: c.sendError }; };
  c.auth.verifyOtp = async ({ email, token }) => (token === '123456' ? (c.user = email, { data: { session: {}, user: { id: email } }, error: null }) : { data: {}, error: { code: 'otp_expired' } });
  c.auth.getSession = async () => ({ data: { session: c.user && { user: { id: c.user } } }, error: null });
  c.auth.signOut = async (a) => { c.calls.push(['out', a]); c.user = null; return { error: null }; };
  c.rpc = async (name) => { c.calls.push(['rpc', name]); return { error: c.down ? net : null }; };
  c.from = (table) => ({
    select: () => {
      const q = { order: () => q, range: async (a, b) => { await c.during?.(); return c.down ? { data: null, error: net } : { data: [...mine().values()].sort((x, y) => (x.played_at < y.played_at ? -1 : 1)).slice(a, b + 1), error: null }; },
        maybeSingle: async () => (c.down ? { data: null, error: net } : { data: c.profiles[c.user] ? shuffled(c.profiles[c.user]) : null, error: null }) };
      return q;
    },
    upsert: async (rows, opts) => {
      c.calls.push([table, opts]);
      if (c.down) return { error: net };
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
  p.login = async (who = 'a') => { const r = await p.account.enterCode(who, '123456'); await p.account.sync(); return r; };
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
  assert.equal(await p.account.enterCode('b', '123456'), 'other');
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
  const c = cloud(), one = phone(c, { progress: { clam: { reps: 10, kg: 0 } } }), two = phone(c); await one.login(); await two.login();
  one.state = { ...one.state, progress: { clam: { reps: 12, kg: 0 } } }; await one.account.sync();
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
  const p = phone(c, { gigs: [gig(1), gig(2), gig(3)] }); await p.login();
  assert.equal(c.gigs.a.size, 2);
  assert.equal(p.account.status().waiting, 1);
});
test('the code page never says who has an account, but does explain real problems', async () => {
  const c = cloud(), p = phone(c), say = async (error) => { c.sendError = error; p.account.note({ asked: '' }); return p.account.sendCode(' A@b.test '); };
  assert.equal(await say(null), 'sent');
  assert.equal(await say({ code: 'otp_disabled' }), 'sent');
  assert.equal(await say({ code: 'over_email_send_rate_limit' }), 'wait');
  assert.equal(p.account.status().asked, 'a@b.test'); // the last code may still work, so keep the box for it
  assert.equal(await say({ code: 'email_address_not_authorized' }), 'unauthorised');
  assert.equal(await say({ name: 'AuthRetryableFetchError' }), 'offline');
  assert.deepEqual(c.calls[0][1], { email: 'a@b.test', options: { shouldCreateUser: false } });
  assert.equal(await p.account.enterCode('a', '999'), 'wrong');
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
