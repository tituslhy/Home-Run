import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Coach, instruction, readPack } from '../js/coach.js';
import { MOVES, byId } from '../js/moves.js';
import * as copy from '../js/copy.js';

const pack = readPack(Uint8Array.from(readFileSync(new URL('../voice/coach.bin', import.meta.url))).buffer);
function check(keys) {
  for (const key of keys) assert.ok(pack.keys.includes(key), 'Missing recording for ' + key);
}

test('every move, cue, target and kids version has a recording offline', () => {
  check(['warm', 'next', 'go', 'kidsGo', 'three', 'two', 'switch', 'spare', 'instead', 'cool']);
  for (const m of MOVES.filter((m) => m.at.length)) {
    for (const kids of [false, true]) {
      if (!m.reps) check(instruction(m, kids));
      else for (let reps = Math.ceil(m.reps[0] / 2); reps <= m.reps[1]; reps++) {
        check(instruction(m, kids, { reps, kg: m.kg }));
      }
    }
  }
  for (let i = 1; i <= 1000; i++) check(instruction(byId.hinge, false, { reps: 10, kg: i / 2 }));
  for (const key of pack.keys) {
    const bytes = pack.clip(key);
    assert.equal(String.fromCharCode(...new Uint8Array(bytes, 0, 3)), 'ID3', key);
    assert.ok(bytes.byteLength > 500, key);
  }
  assert.match(readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /voice\/coach\.bin/);
});

test('the spoken target distinguishes a pair, each side, fractional loads, holds and warm-ups', () => {
  const say = (id, reps, kg) => instruction(byId[id], false, { reps, kg });
  assert.deepEqual(say('hinge', 10, 8), ['name.hinge', 'reps10', 'pair8', 'cue.hinge']);
  assert.deepEqual(say('dbrow', 8, 12.5), ['name.dbrow', 'side8', 'kg12.5', 'cue.dbrow']);
  assert.deepEqual(say('curl', 12, 23.75), ['name.curl', 'reps12', 'n20', 'n3', 'point', 'n7', 'n5', 'kilos', 'hand', 'cue.curl']);
  assert.deepEqual(say('closepush', 2, 0), ['name.closepush', 'n2', 'reps', 'cue.closepush']);
  assert.deepEqual(say('carry', 10, 12), ['name.carry', 'pair12', 'cue.carry']);
  assert.deepEqual(say('press', 8, 15.1 + 2.5), ['name.press', 'reps8', 'n17', 'point', 'n6', 'kilos', 'cue.press']);
  assert.deepEqual(instruction(byId.rolls, true), ['kids.rolls', 'fun.rolls']);
});

test('small ears and girls both choose clean recordings and clean captions', () => {
  const lists = [copy.REST, copy.KIDS_REST, copy.SET_DONE, copy.LAST, copy.HALFWAY];
  for (const mild of [true, false]) {
    copy.configure({ mild });
    for (const kids of [true, false]) for (const entry of lists.flat()) {
      const { key, text } = copy.spoken(entry, kids);
      if (key) check([key]);
      if (mild || kids) {
        assert.doesNotMatch(text, /damn|bloody|hell|shit|fuck/i);
        if (entry[1].includes('[')) assert.equal(key, entry[0] + 'Clean');
      } else assert.equal(key, entry[0]);
    }
  }
  const rest = copy.REST.map((e) => copy.spoken(e).text);
  assert.ok(rest.includes('That meeting could have been an email. This could not.'));
  assert.ok(rest.includes('Little One thinks you can lift a house. Close enough.'));
  assert.ok(rest.includes('That meeting could have been an email. Not your workout.'));
  assert.ok(rest.includes('Damn, you just nailed it! Little One thinks you can lift a house. Sounds about right.'));
});

test('home, song titles and the encore stay clean with the girls even when swearing is on', () => {
  const swears = /damn|bloody|\bhell\b|shit|fuck/i;
  const moods = Array.from({ length: 81 }, (_, i) => copy.mood({ degrees: 20 + i, venue: 0, soldOut: [] }));
  const lines = [...moods, ...copy.QUOTES, ...copy.END, ...Object.values(copy.SONGS).flat()];
  copy.configure({ mild: false });
  assert.match(copy.say(copy.mood({ degrees: 52, venue: 0, soldOut: [] })), /Still bloody hot/); // his own gigs keep the swearing
  assert.match(copy.say(copy.mood({ degrees: 52, venue: 0, soldOut: [] }), true), /Still really hot/);
  for (const words of lines) assert.doesNotMatch(copy.say(words, true), swears);

  // main.js needs a browser, so check its source: whatever picks the words must also ask who is listening.
  const calls = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8').split('\n').filter((l) => /copy\.(say|spoken)\(/.test(l));
  assert.ok(calls.length >= 4);
  for (const call of calls) assert.match(call, /, mildNow\(\)\)/, call.trim());
});

function room() {
  const ducks = [], starts = [], stopped = [], shown = [], voice = {};
  const ctx = {
    currentTime: 10,
    async decodeAudioData(key) { return { key, duration: 1.5 }; },
    createBufferSource() {
      return {
        connect(out) { this.out = out; },
        start(at) { starts.push({ node: this, key: this.buffer.key, at }); },
        stop() { stopped.push(this.buffer.key); },
      };
    },
  };
  const c = new Coach({ ctx, voice, duck: (on) => ducks.push(on) }, async () => ({ clip: (key) => key }));
  c.show = (t) => shown.push(t);
  return { c, ctx, voice, starts, stopped, shown, ducks, finish: () => starts.at(-1).node.onended() };
}

test('all parts of a sentence are scheduled up front on the band clock with one dip', async () => {
  const r = room();
  await r.c.say(['warm', 'name.bike', 'cue.bike']);
  assert.deepEqual(r.starts.map((s) => s.at), [10.05, 11.55, 13.05]);
  assert.ok(r.starts.every((s) => s.node.out === r.voice));
  await r.c.say(['go']);
  await r.c.say(['next'], { wait: true });
  await r.c.say(['switch'], { wait: true });
  await r.finish();
  assert.deepEqual(r.ducks, [true]);
  assert.deepEqual(r.starts.map((s) => s.key), ['warm', 'name.bike', 'cue.bike', 'switch']);
  await r.finish();
  assert.deepEqual(r.ducks, [true, false]);
  assert.deepEqual(r.stopped, []);
});

test('an urgent swap cancels scheduled clips and ignores late end events', async () => {
  const r = room();
  await r.c.say(['next', 'name.hinge']);
  const late = r.starts.at(-1).node.onended;
  await r.c.say(['switch'], { wait: true });
  await r.c.say(['spare'], { urgent: true });
  late();
  assert.deepEqual(r.stopped, ['next', 'name.hinge']);
  assert.equal(r.ducks.at(-1), true);
  r.finish();
  assert.equal(r.ducks.at(-1), false);
  assert.equal(r.starts.length, 3);
});

test('silence is respected, even when leaving during a decode', async () => {
  const r = room();
  r.c.on = false;
  await r.c.say(['warm']);
  r.c.on = true;
  let resolve;
  r.ctx.decodeAudioData = () => new Promise((ok) => { resolve = ok; });
  const pending = r.c.say(['warm']);
  await Promise.resolve();
  r.c.hush();
  resolve({ duration: 2 });
  await pending;
  assert.deepEqual(r.starts, []);
  assert.ok(!r.ducks.includes(true));
});

test('stale countdowns are dropped and an unavailable clip never silences later cues', async () => {
  const r = room();
  const request = r.c.say(['three']);
  r.ctx.currentTime += 2;
  await request;
  assert.deepEqual(r.starts, []);
  const decode = r.ctx.decodeAudioData;
  r.ctx.decodeAudioData = async () => { throw new Error('invalid clip'); };
  await r.c.say(['two'], { text: 'Two more.' });
  assert.deepEqual(r.shown, ['Two more.']);
  r.ctx.decodeAudioData = decode;
  await r.c.say(['last']);
  assert.deepEqual(r.starts.map((s) => s.key), ['last']);
  r.finish();
  assert.equal(r.ducks.at(-1), false);
});

test('a slower first download can still introduce the warm-up', async () => {
  const r = room();
  const request = r.c.say(['warm', 'name.bike'], { wait: true });
  r.ctx.currentTime += 2;
  await request;
  assert.deepEqual(r.starts.map((s) => s.key), ['warm', 'name.bike']);
});
