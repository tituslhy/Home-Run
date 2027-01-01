import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ADDRESS, Claude, fingerprint, makeKey } from '../js/claude.js';

/** One account with at most one key, and a signal that may be down. */
function setup({ user = 'a', down = false } = {}) {
  const w = { row: null, user, down, sent: [] };
  const reply = async (f) => (w.down ? { data: null, error: { message: 'Failed to fetch' } } : { data: f() ?? null, error: null });
  w.client = {
    auth: { getSession: async () => ({ data: { session: w.user && { user: { id: w.user } } }, error: null }) },
    from: (table) => ({
      select: () => ({ maybeSingle: () => reply(() => w.row) }),
      upsert: (row) => { w.sent.push([table, row]); return reply(() => { w.row = row; }); },
      delete: () => ({ eq: (k, v) => reply(() => { if (w.row?.[k] === v) w.row = null; }) }),
    }),
  };
  w.claude = new Claude({ client: w.client });
  return w;
}

test('a key is long, random, and never the same twice', async () => {
  const keys = new Set(Array.from({ length: 50 }, makeKey));
  assert.equal(keys.size, 50);
  for (const k of keys) assert.match(k, /^dadband_[0-9a-f]{64}$/);
  assert.equal(await fingerprint('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'); // the SHA-256 everyone agrees on
});
test('on, then off: the account only ever sees the fingerprint', async () => {
  const w = setup();
  assert.deepEqual(await w.claude.state(), { on: false });
  const { result, key } = await w.claude.on();
  assert.equal(result, 'ok');
  assert.equal(w.row.fingerprint, await fingerprint(key));
  assert.deepEqual(Object.keys(w.row).sort(), ['fingerprint', 'tz', 'user_id']);
  assert.ok(!JSON.stringify(w.sent).includes(key.slice(8)));
  assert.deepEqual(await w.claude.state(), { on: true }); // and no way to get the key back
  assert.equal(await w.claude.off(), 'ok');
  assert.equal(w.row, null);
});
test('a lost key: off and on again makes a new one, and the old one is dead', async () => {
  const w = setup(), a = await w.claude.on();
  await w.claude.off();
  const b = await w.claude.on();
  assert.notEqual(a.key, b.key);
  assert.equal(w.row.fingerprint, await fingerprint(b.key));
});
test('it never says off while Claude can still get in, and never shows a key that will not work', async () => {
  const w = setup();
  w.down = true;
  assert.deepEqual(await w.claude.on(), { result: 'offline' });
  assert.deepEqual(await w.claude.state(), { on: false, why: 'unsure' });
  w.down = false; await w.claude.on(); w.down = true;
  assert.equal(await w.claude.off(), 'offline');
  assert.ok(w.row);
  const out = setup({ user: null });
  assert.deepEqual(await out.claude.on(), { result: 'signin' });
  assert.equal(await out.claude.off(), 'signin');
  assert.equal((await out.claude.state()).why, 'signin');
  const none = new Claude({ client: undefined });
  assert.deepEqual([await none.state(), await none.on(), await none.off()], [{ on: false, why: 'unsure' }, { result: 'offline' }, 'offline']);
});
test('the key is kept nowhere on the phone', () => {
  const code = readFileSync(new URL('../js/claude.js', import.meta.url), 'utf8');
  assert.doesNotMatch(code, /localStorage|console\./);
  const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');
  for (const line of main.split('\n').filter((l) => /\bkey\b/.test(l) && /claude/i.test(l))) assert.doesNotMatch(line, /save\(|state\.|localStorage|console/, line);
  assert.match(ADDRESS, /^https:\/\/omezwcmiiagkafnuqcjp\.supabase\.co\/functions\/v1\/claude\?forceFunctionRegion=ap-southeast-1$/);
});
test('the BellyAbs key lives in its own table, so it never replaces the Claude one', async () => {
  const tables = [], query = { select: () => query, maybeSingle: async () => ({ data: null }), upsert: async () => ({}), delete: () => query, eq: async () => ({}) };
  const client = { auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) }, from: (t) => { tables.push(t); return query; } };
  for (const door of [new Claude({ client }), new Claude({ client, table: 'reader_keys' })]) { await door.state(); await door.on(); await door.off(); }
  assert.deepEqual(tables, ['claude_keys', 'claude_keys', 'claude_keys', 'reader_keys', 'reader_keys', 'reader_keys']);
});
