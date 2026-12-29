import test from 'node:test';
import assert from 'node:assert/strict';
import { Coach } from '../js/coach.js';

globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
/** A pretend voice that says one thing at a time, and can be cut off. */
function room() {
  const said = [], cut = [], ducks = [], queue = [];
  const synth = {
    get speaking() { return queue.length > 0; }, get pending() { return queue.length > 1; },
    speak(u) { queue.push(u); if (queue.length === 1) u.onstart?.(); },
    cancel() { for (const u of queue.splice(0)) { cut.push(u.text); u.onerror?.(); } },
  };
  const finish = () => { const u = queue.shift(); said.push(u.text); u.onend?.(); queue[0]?.onstart?.(); };
  const c = new Coach({ duck: (on) => ducks.push(on) });
  c.synth = synth;
  return { c, said, cut, ducks, finish, queue };
}

test('starting early never cuts the coach off mid-sentence', () => {
  const r = room();
  r.c.say('Roll those big bear shoulders awake.', { wait: true });
  r.c.say('Ready? Steady?');
  assert.deepEqual(r.cut, []);
  r.finish();
  assert.deepEqual(r.said, ['Roll those big bear shoulders awake.']);
  assert.equal(r.queue.length, 0); // small talk that came too late is dropped, not stacked up
});
test('things you need to hear wait their turn, and the newest one wins', () => {
  const r = room();
  r.c.say('Nice.');
  r.c.say('Next: Plank.', { wait: true });
  r.c.say('Switch sides.', { wait: true });
  r.finish(); r.finish();
  assert.deepEqual(r.said, ['Nice.', 'Switch sides.']);
  assert.deepEqual(r.cut, []);
});
test('only a change of plan interrupts', () => {
  const r = room();
  r.c.say('Next: Mini squat.', { wait: true });
  r.c.say('No problem. Wall angels instead.', { urgent: true });
  assert.deepEqual(r.cut, ['Next: Mini squat.']);
  r.finish();
  assert.equal(r.ducks.at(-1), false);
});
test('the music comes back even if the browser forgets to say the voice has finished', async () => {
  const r = room();
  r.c.longest = 20;
  r.c.say('Hello.');
  assert.equal(r.ducks.at(-1), true);
  await new Promise((ok) => setTimeout(ok, 60));
  assert.equal(r.ducks.at(-1), false);
});
test('two sentences in a row do not make the music bounce', () => {
  const r = room();
  r.c.say('Nice.'); r.c.say('Next: Plank.', { wait: true });
  r.finish(); r.finish();
  assert.deepEqual(r.ducks, [true, false]);
});

test('a coach who cuts off the music goes quiet and writes his lines down', () => {
  const r = room(), shown = [];
  r.c.show = (t) => shown.push(t);
  assert.equal(r.c.talking(), false);
  r.c.say('Halfway there.');
  assert.equal(r.c.talking(), true);
  r.c.loseVoice();
  r.c.say('Two more.');
  assert.deepEqual(shown, ['Halfway there.', 'Two more.']);
  assert.equal(r.queue.length, 0);
  assert.equal(r.ducks.at(-1), false);
});
