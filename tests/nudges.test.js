import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Nudges } from '../js/nudges.js';
import { makeKeys, matches, send } from '../supabase/functions/nudge/send.js';

/** One account with one row, and a phone whose browser may or may not say yes. */
function setup({ answer = 'granted', user = 'a', down = false } = {}) {
  const w = { row: null, sub: null, shown: 0, down, user };
  const reply = (f) => async () => (w.down ? { data: null, error: { message: 'Failed to fetch' } } : { data: f() ?? null, error: null });
  w.client = {
    auth: { getSession: async () => ({ data: { session: w.user && { user: { id: w.user } } } }) },
    from: () => ({
      select: () => ({ maybeSingle: reply(() => w.row) }),
      upsert: (row) => reply(() => { w.row = { ...w.row, ...row }; })(),
      update: (more) => ({ eq: (k, v) => reply(() => { if (w.row?.[k] === v) Object.assign(w.row, more); })() }),
    }),
  };
  w.phone = (name) => {
    const box = { sub: null };
    const reg = { showNotification: async () => { w.shown++; }, pushManager: {
      getSubscription: async () => box.sub,
      subscribe: async () => (box.sub = { endpoint: `https://web.push.apple.com/${name}`, unsubscribe: async () => { box.sub = null; } }),
    } };
    box.nudges = new Nudges({ client: w.client, browser: { PushManager: 1, Notification: { requestPermission: async () => answer }, navigator: { userAgent: 'iPhone', serviceWorker: { ready: Promise.resolve(reg), getRegistration: async () => reg } } } });
    return box;
  };
  return w;
}

test('on, a new time, then off: the address goes, and nothing else about you is stored', async () => {
  const w = setup(), p = w.phone('one');
  assert.equal(await p.nudges.on(19), 'ok');
  assert.deepEqual(Object.keys(w.row).sort(), ['endpoint', 'hour', 'tz', 'user_id']);
  assert.deepEqual(await p.nudges.state(), { on: true, hour: 19 });
  assert.equal(await p.nudges.setHour(8), 'ok');
  assert.deepEqual(await p.nudges.state(), { on: true, hour: 8 });
  await p.nudges.off();
  assert.equal(w.row.endpoint, null);
  assert.equal(p.sub, null);
});
test('the newest phone gets the nudges, and signing out of the old one leaves it alone', async () => {
  const w = setup(), one = w.phone('one'), two = w.phone('two');
  await one.nudges.on(19); await two.nudges.on(19);
  assert.equal((await one.nudges.state()).on, false);
  await one.nudges.off();
  assert.equal((await two.nudges.state()).on, true);
});
test('it never says on when it is not', async () => {
  const no = setup({ answer: 'denied' });
  assert.equal(await no.phone('one').nudges.on(19), 'denied');
  assert.equal(no.row, null);
  const out = setup({ user: null });
  assert.equal(await out.phone('one').nudges.on(19), 'signin');
  assert.equal((await out.phone('one').nudges.state()).why, 'signin');
  const cellar = setup({ down: true }), p = cellar.phone('one');
  assert.equal(await p.nudges.on(19), 'offline');
  assert.equal(p.sub, null);
  assert.deepEqual(await p.nudges.state(), { on: false, why: 'unsure' });
});
test('off works with no signal', async () => {
  const w = setup(), p = w.phone('one');
  await p.nudges.on(19); w.down = true;
  await p.nudges.off();
  assert.equal(p.sub, null);
});
test('an iPhone browser tab is told about the Home Screen', () => {
  const at = (navigator) => new Nudges({ client: {}, browser: { navigator } }).support();
  assert.equal(at({ userAgent: 'iPhone', serviceWorker: {} }), 'install');
  assert.equal(at({ userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 5 }), 'install'); // an iPad in disguise
  assert.equal(at({ userAgent: 'Windows' }), 'no');
});

test('the push is signed for that push service, says nothing, and is sent once', async () => {
  const keys = await makeKeys(), calls = [];
  assert.equal(await send('https://web.push.apple.com/x', keys, 'https://example.test', async (...a) => { calls.push(a); return { ok: true, status: 201 }; }), 'sent');
  const [[url, { headers, body }]] = calls;
  assert.equal(url, 'https://web.push.apple.com/x');
  assert.equal(body, undefined);
  assert.equal(headers.Topic, undefined); // Apple refuses a topic that isn't whole base64, and one a week never piles up
  const [, head, claims, sig, k] = headers.Authorization.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/);
  const raw = Buffer.from(k, 'base64url');
  assert.equal(raw.length, 65);
  const key = await crypto.subtle.importKey('raw', raw, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(sig, 'base64url'), Buffer.from(`${head}.${claims}`)));
  const { aud, exp, sub } = JSON.parse(Buffer.from(claims, 'base64url'));
  assert.equal(aud, 'https://web.push.apple.com');
  assert.equal(sub, 'https://example.test');
  assert.ok(exp - Date.now() / 1000 < 86400);
});
test('a push service saying no is told apart from a phone that left', async () => {
  const keys = await makeKeys(), says = (status) => send('https://web.push.apple.com/x', keys, 'https://example.test', async () => ({ ok: false, status, text: async () => '{"reason":"Test"}' }));
  assert.equal(await says(410), 'gone');
  assert.equal(await says(404), 'gone');
  assert.equal(await says(403), 'refused');
  assert.equal(await send('https://web.push.apple.com/x', keys, 'https://example.test', async () => { throw new Error('timeout'); }), 'unsure');
});
test('only the hourly job gets in', async () => {
  assert.equal(await matches('abc', 'abc'), true);
  for (const [a, b] of [['abd', 'abc'], [null, 'abc'], ['', ''], [null, undefined]]) assert.equal(await matches(a, b), false);
});
test('the jokes fit a lock screen, never repeat, never swear and never shove', () => {
  const lines = [...readFileSync(new URL('../sw.js', import.meta.url), 'utf8').match(/const NUDGES = \[([^]*?)\n\];/)[1].matchAll(/^ {2}'(.*)',$/gm)].map((m) => m[1].replaceAll("\\'", "'"));
  assert.ok(lines.length >= 12);
  assert.equal(new Set(lines).size, lines.length);
  for (const line of lines) {
    assert.ok(line.length <= 90, line);
    assert.doesNotMatch(line, /shit|fuck|bloody|damn|hell\b|lazy|should|must|excuse/i);
  }
});
