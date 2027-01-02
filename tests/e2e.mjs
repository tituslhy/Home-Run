// Plays a real gig in a real browser at phone size, then goes offline. Needs playwright and a server:
//   npm start            (in one terminal)
//   node tests/e2e.mjs   (in another; add a folder name to save screenshots)
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const url = process.env.URL || 'http://localhost:8080/';
const shots = process.argv[2];
const browser = await chromium.launch({ args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'] });

async function phone(name, fn, on = browser) {
  const cx = await on.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined });
  await cx.addInitScript(() => localStorage.getItem('dadband.account.v1') || localStorage.setItem('dadband.account.v1', JSON.stringify({ owner: 'e2e', email: 'e2e@example.test' }))); // past the login page, never syncing
  await cx.addInitScript(() => {
    const A = window.AudioContext, decoded = new WeakSet();
    window.said = [];
    window.AudioContext = class extends A {
      constructor(o) { super(o); window.sound = this; }
      async decodeAudioData(bytes) {
        const clip = await super.decodeAudioData(bytes);
        decoded.add(clip);
        return clip;
      }
      createBufferSource() {
        const node = super.createBufferSource();
        node.addEventListener('ended', () => {
          if (decoded.has(node.buffer) && node.context === window.sound) window.said.push(node.context.currentTime);
        });
        return node;
      }
    };
    Object.defineProperty(window, 'speechSynthesis', { get() { throw new Error('A second speech engine can interrupt music'); } });
  });
  const page = await cx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url);
  await page.waitForTimeout(500);
  const snap = (n) => shots && page.screenshot({ path: `${shots}/${name}-${n}.png`, fullPage: n.startsWith('full') });
  await fn(page, snap, cx);
  assert.deepEqual(errors, [], name);
  await cx.close();
  console.log('ok', name);
}
const pick = (page, id) => page.locator(`label:has(#${id})`).click();
const text = (page, id) => page.locator(`#${id}`).innerText();
const until = (page, fn, arg) => page.waitForFunction(fn, arg, { timeout: 25000 });

const open = (page, id) => page.click(`[data-open=${id}]`);
const shut = (page, id) => page.click(`#${id} [data-close]`);

/** Press the big button through a whole gig. */
async function play(page, snap = () => {}) {
  await page.click('#play');
  const seen = new Set();
  let asked = '';
  for (let i = 0; i < 120 && await page.locator('#encore').isHidden(); i++) {
    const label = await page.locator('#next').textContent();
    if (!label) { await page.waitForTimeout(300); continue; }
    if (label === 'Done early') await page.waitForTimeout(2900); // do at least one rep, come on
    assert.ok(await page.evaluate(() => document.getElementById('stage').getBoundingClientRect().bottom <= document.querySelector('.words').getBoundingClientRect().top), 'the dad stays above the words');
    if (!seen.has(label)) { seen.add(label); await page.waitForTimeout(700); await snap(`show-${label.replace(/\W+/g, '-')}`); }
    if (await page.locator('#feel').isVisible()) { if (await page.locator('#asked').innerText() !== asked) { asked = await page.locator('#asked').innerText(); await page.fill('#didreps input', '10'); } await page.click('[data-feel=easy]'); }
    if (await page.locator('#next').textContent() !== label) continue; // it moved on by itself
    await page.click('#next', { timeout: 2000 }).catch(() => {});
    await page.waitForFunction(() => !document.getElementById('next').disabled || document.getElementById('show').hidden, null, { timeout: 15000 });
  }
  await page.waitForSelector('#encore:not([hidden])');
}

const jobs = {
  gym: () => phone('gym', async (page, snap, cx) => {
    await pick(page, 'minutes-8');
    await snap('home');
    await page.click('#peek'); assert.match(await text(page, 'mood'), /gigs a week/); await snap('later'); await page.click('#peek');
    await open(page, 'setlist');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    assert.equal(await page.locator('#list li').count(), 4);
    await shut(page, 'setlist');
    await open(page, 'settings');
    await page.fill('#weight', '63.5');
    await shut(page, 'settings');
    await play(page, snap);
    assert.match(await text(page, 'creditskcal'), /about \d+ to \d+ kcal/);
    await snap('encore');
    const song = await text(page, 'song');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#keep')]);
    assert.match(file.suggestedFilename(), /\.wav$/);
    await page.click('#listen');
    await until(page, () => document.getElementById('listen').textContent === 'Stop');
    await page.click('#home2');
    assert.equal(await page.locator('#records [data-play]').count(), 1);
    assert.equal(await text(page, 'venue'), 'Garage');
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dadband.v1')));
    assert.equal(saved.gigs[0].weightKg, 63.5);
    assert.ok(saved.gigs[0].reps > 0 && saved.gigs[0].layers.length === 5 && saved.gigs[0].minutes === 8 && Object.keys(saved.gigs[0].best).length, JSON.stringify(saved.gigs));
    assert.ok(Object.values(saved.progress).some((p) => p.reps >= 10)); // "easy" made next time harder
    await page.evaluate(() => navigator.serviceWorker.ready);
    await cx.setOffline(true);
    await page.reload();
    await open(page, 'shelf');
    await page.waitForSelector('#records [data-play]');
    assert.ok((await text(page, 'records')).includes(song));
    assert.equal(await page.locator('#records details[open] li').count(), saved.gigs[0].moves.length); // the newest gig says what you did
    assert.match(await page.locator('#records li').first().innerText(), /\d (reps|sec)/);
    assert.ok(await page.evaluate(() => document.fonts.load('20px Bowlby').then((f) => f.length)));
    await snap('full-offline');
    await shut(page, 'shelf');
    await page.click('#play');
    await until(page, () => window.said.length >= 2); // cached voice plays without the network
  }),
  // a walk after dinner and a ride on a packed evening, written down afterwards
  outing: () => phone('outing', async (page, snap) => {
    const fits = async () => assert.ok(await page.evaluate(() => [document.documentElement, document.getElementById('outing')].every((x) => x.scrollWidth <= 390)), 'no sideways scroll');
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('dadband.v1')).gigs);
    const minutes = page.locator('#outminutes input'), kind = (v) => page.click(`#outkind label:has([value=${v}])`);
    await page.click('#log');
    assert.equal(await minutes.inputValue(), '20');
    const ago = () => page.evaluate(() => (Date.now() - new Date(document.getElementById('outstart').value)) / 6e4);
    assert.ok(Math.abs(await ago() - 20.5) <= 0.6, `${await ago()}`);
    await kind('bike');
    assert.equal(await minutes.inputValue(), '30');
    assert.ok(Math.abs(await ago() - 30.5) <= 0.6); // the start follows the minutes until you touch it
    assert.ok(await page.locator('#outfamily').isHidden() && await page.locator('#outeffort').isVisible());
    await fits(); await snap('bike');
    await kind('walk');
    assert.ok(await page.locator('#outfamily').isVisible() && await page.locator('#outeffort').isHidden());
    await page.click('#outminutes [data-by="1"]');
    assert.equal(await minutes.inputValue(), '25');
    await page.fill('#outkm', 'far'); await page.click('#outingform .big');
    assert.match(await text(page, 'outnote'), /distance/);
    await page.fill('#outkm', '1,5'); await page.click('#outfamily');
    await fits(); await snap('walk');
    await page.click('#outingform .big');
    await page.waitForSelector('#outing', { state: 'hidden' });
    assert.match(await text(page, 'rescued'), /on the shelf\. The room is 6\.3\u00b0 warmer/);
    assert.match(await text(page, 'last'), /Last gig: (today|yesterday)/);
    await fits(); await page.locator('#rescued').scrollIntoViewIfNeeded(); await snap('home');

    await page.click('#log');
    assert.equal(await page.locator('#outkm').inputValue(), ''); // a clean sheet every time
    await kind('bike');
    await page.fill('#outstart', '2099-01-01T08:00'); await page.click('#outingform .big');
    assert.match(await text(page, 'outnote'), /isn.t over yet/);
    await page.fill('#outstart', '2026-12-20T19:15');
    await minutes.click(); await page.keyboard.type('45');
    await page.click('#outeffort label:has([value=brutal])');
    await page.click('#outingform .big');
    await page.waitForSelector('#outing', { state: 'hidden' });
    const [ride, walk] = await saved(); // the older one goes first
    assert.deepEqual([ride.kind, ride.minutes, ride.seconds, ride.effort, ride.family, ride.moves, ride.reps], ['bike', 45, 2700, 'brutal', undefined, [], 0]);
    assert.equal(ride.date, await page.evaluate(() => new Date('2026-12-20T19:15').toISOString()));
    assert.deepEqual([walk.kind, walk.minutes, walk.km, walk.family], ['walk', 25, 1.5, true]);

    await open(page, 'shelf');
    const shelf = await text(page, 'records');
    assert.match(shelf, /The Encore: .*25 min\s+1\.5 km, with the family/);
    assert.match(shelf, /On Tour: .*45 min\s+felt brutal/);
    assert.equal(await page.locator('#records [data-play], #records details').count(), 0);
    await fits(); await snap('shelf');
    assert.equal(await page.locator('#records .kcal').count(), 0);
    await page.click('#shelfweight');
    await page.fill('#weight', '60');
    await shut(page, 'settings');
    await open(page, 'shelf');
    assert.deepEqual(await page.locator('#records .kcal').allTextContents(), ['about 80 to 120 kcal', 'about 180 to 230 kcal']);
    assert.ok((await saved()).every((r) => !('weightKg' in r)));
  }),
  // sore legs: pick areas, and whole body never mixes with them
  focus: () => phone('focus', async (page, snap) => {
    const on = () => page.locator('#focus :checked').evaluateAll((l) => l.map((x) => x.value).join());
    assert.equal(await on(), 'body');
    await pick(page, 'focus-arms'); await pick(page, 'focus-core');
    assert.equal(await on(), 'arms,core');
    await pick(page, 'focus-body');
    assert.equal(await on(), 'body');
    await pick(page, 'focus-body'); // there is always something picked
    assert.equal(await on(), 'body');
    await pick(page, 'focus-chest'); await pick(page, 'focus-chest');
    assert.equal(await on(), 'body');
    for (const a of ['arms', 'chest', 'shoulders', 'back', 'core']) await pick(page, `focus-${a}`);
    await snap('home');
    await pick(page, 'focus-legs'); // all six is whole body
    assert.equal(await on(), 'body');
    await pick(page, 'knee-2'); await pick(page, 'focus-legs');
    assert.match(await text(page, 'focusnote'), /topped it up/);
    await pick(page, 'knee-0'); await pick(page, 'focus-legs'); await pick(page, 'focus-arms');
    await pick(page, 'minutes-8');
    await play(page, snap);
    await page.click('#home2');
    const { gigs } = await page.evaluate(() => JSON.parse(localStorage.getItem('dadband.v1')));
    const legs = ['bridge', 'hinge', 'legcurl', 'clam', 'sidelift', 'legraise', 'goblet', 'legext'];
    assert.ok(gigs[0].moves.length && !gigs[0].moves.some((id) => legs.includes(id)), gigs[0].moves.join());
    assert.equal(await on(), 'arms');
  }),
  knee: () => phone('knee', async (page, snap) => {
    await pick(page, 'minutes-15');
    await page.click('#play');
    await page.waitForTimeout(500);
    await page.click('#next'); // ready
    await until(page, () => document.getElementById('next').textContent === 'Skip warm-up');
    await page.click('#next');
    await until(page, () => document.getElementById('next').textContent === 'I\'m ready');
    const first = await text(page, 'what');
    await page.click('#ow');
    await until(page, (was) => document.getElementById('what').textContent !== was, first);
    await snap('swapped');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#paused:not([hidden])');
    const before = await text(page, 'count');
    await page.waitForTimeout(3500);
    assert.equal(await text(page, 'count'), before);
    await page.click('#leave');
    await page.waitForSelector('#home:not([hidden])'); // no reps, no record, no guilt
    assert.equal(await page.locator('#records [data-play]').count(), 0);
  }),
  girls: () => phone('girls', async (page, snap) => {
    await pick(page, 'place-girls'); await pick(page, 'knee-2');
    assert.equal(await page.locator('#minutes-25').count(), 1);
    await snap('home');
    await open(page, 'settings');
    await page.fill('#little', '<b>Bean</b>'); await page.locator('#little').blur();
    await shut(page, 'settings');
    await page.click('#play');
    await page.waitForTimeout(400); await page.click('#next');
    await until(page, () => document.getElementById('next').textContent === 'Skip warm-up');
    await page.waitForTimeout(1200); await snap('show');
    await page.click('#next');
    await until(page, () => document.getElementById('next').textContent === 'I\'m ready');
    await page.click('#next');
    await until(page, () => document.getElementById('next').textContent === 'Done early');
    await page.waitForTimeout(1500); await snap('set');
    await page.click('#pause'); await page.click('#resume'); await page.waitForTimeout(3500);
    await page.click('#pause'); await page.click('#leave');
    await page.waitForSelector('#encore:not([hidden])');
    await page.click('#home2');
    await open(page, 'settings');
    await page.click('#settings summary');
    await page.fill('#backup', 'nonsense'); await page.click('#restore');
    assert.match(await text(page, 'settingsnote'), /doesn.t look like/);
    assert.equal(await page.locator('#records b b').count(), 0);
  }),
  // the home screen at 52 degrees has a line that swears, but never with the girls
  ears: () => phone('ears', async (page) => {
    const gig = { seed: 1, bpm: 90, layers: ['drums'], moves: ['bridge'], reps: 60, seconds: 960, minutes: 25, place: 'gym', title: 'Unhinged' };
    await page.evaluate((g) => localStorage.setItem('dadband.v1', JSON.stringify({ v: 2, gigs: [1, 2, 3, 4].map((d) => ({ ...g, date: `2026-12-0${d}T05:00:00.000Z` })) })), gig);
    await page.reload();
    assert.match(await text(page, 'mood'), /Still bloody hot in here/);
    await pick(page, 'place-girls');
    assert.match(await text(page, 'mood'), /Still really hot in here/);
    await page.reload(); // it remembers who you play with
    assert.match(await text(page, 'mood'), /Still really hot in here/);
    await pick(page, 'place-gym');
    assert.match(await text(page, 'mood'), /Still bloody hot in here/);
  }),
  nudge: () => phone('nudge', async (page, snap) => {
    assert.ok(await page.locator('#last').isHidden()); // nothing to say before the first gig
    await page.clock.install({ time: new Date(2026, 11, 31, 17) });
    await page.evaluate((date) => localStorage.setItem('dadband.v1', JSON.stringify({ v: 2, gigs: [{ date, seed: 1, bpm: 90, layers: ['drums'], moves: ['bridge'], reps: 60, seconds: 480, minutes: 8, title: 'Glutes Don\'t Lie' }] })), new Date(2026, 11, 29, 20).toISOString());
    await page.reload();
    assert.match(await text(page, 'last'), /Last gig: 2 days ago \(.*29.*\)\s+Legs still sore\?/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    const today = await text(page, 'quote');
    assert.ok(today);
    await snap('full-home');
    await page.clock.setSystemTime(new Date(2027, 0, 4, 9)); // left open in a pocket until Monday
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    assert.match(await text(page, 'last'), /6 days ago/);
    assert.notEqual(await text(page, 'quote'), today);
    await page.evaluate(() => document.getElementById('home').classList.add('locked')); // the login page keeps it to itself
    assert.ok(await page.locator('#last').isHidden() && await page.locator('#quote').isHidden());
  }),
  push: async () => { // the small headless browser refuses notifications, so this one uses the full Chromium
    const full = await chromium.launch({ channel: 'chromium', args: ['--mute-audio'] });
    try {
      await phone('push', async (page, snap, cx) => {
        await cx.grantPermissions(['notifications']);
        let row = null; // a pretend account, and a pretend push service
        await cx.route('https://*.supabase.co/**', async (route) => {
          const q = route.request(), json = (body) => route.fulfill({ status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, contentType: 'application/json', body: JSON.stringify(body) });
          if (!q.url().includes('/rest/v1/nudges') || q.method() === 'OPTIONS') return json([]);
          if (q.method() !== 'GET') row = { ...row, ...[q.postDataJSON()].flat()[0] };
          return json(q.method() === 'GET' && row ? [row] : []);
        });
        await cx.addInitScript(() => {
          localStorage.setItem('dadband.session', JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', token_type: 'bearer', expires_in: 9e6, expires_at: Math.floor(Date.now() / 1000) + 9e6, user: { id: 'e2e' } }));
          let sub = null;
          PushManager.prototype.getSubscription = async () => sub;
          PushManager.prototype.subscribe = async () => (sub = { endpoint: 'https://web.push.apple.com/e2e', unsubscribe: async () => { sub = null; } });
        });
        await page.reload();
        await page.evaluate(() => navigator.serviceWorker.ready);
        const note = (re) => until(page, (r) => new RegExp(r).test(document.getElementById('nudgenote').textContent), re);
        const lastNote = () => page.evaluate(async () => { const r = await navigator.serviceWorker.ready; for (let i = 0; i < 40; i++) { const [n] = await r.getNotifications(); if (n) { n.close(); return [n.title, n.body]; } await new Promise((f) => setTimeout(f, 100)); } return []; });
        await open(page, 'settings');
        await note('^Off');
        await page.click('label:has(#nudge)');
        await note('^At most one a week');
        assert.equal(row.hour, 19);
        assert.match((await lastNote())[1], /Nudges are on/);
        await page.selectOption('#nudgehour', '8');
        await page.waitForTimeout(300);
        assert.equal(row.hour, 8);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
        await page.locator('#nudges').scrollIntoViewIfNeeded();
        await snap('settings');

        const cdp = await cx.newCDPSession(page);
        const found = new Promise((done) => { cdp.on('ServiceWorker.workerRegistrationUpdated', ({ registrations: [r] }) => r && done(r.registrationId)); });
        await cdp.send('ServiceWorker.enable');
        await cdp.send('ServiceWorker.deliverPushMessage', { origin: new URL(url).origin, registrationId: await found, data: '' });
        const [title, body] = await lastNote();
        assert.equal(title, 'Dad Band');
        assert.ok(body.length > 10 && !/Nudges are on/.test(body), body);

        await page.click('label:has(#nudge)');
        await note('^Off');
        assert.equal(row.endpoint, null);
        assert.ok(await page.locator('#nudgetime').isHidden());
      }, full);
    } finally { await full.close(); }
  },
  sides: () => phone('sides', async (page, snap) => {
    await page.addInitScript(() => { Math.random = () => 0.1; }); // opens with the side leg lift
    await page.reload();
    await page.click('#play');
    await page.waitForTimeout(800);
    for (const now of ['I\'m ready', 'Skip warm-up', 'I\'m ready']) {
      await until(page, (t) => document.getElementById('next').textContent === t && !document.getElementById('next').disabled, now);
      await page.click('#next');
    }
    await until(page, () => /^8\s*of 8, side one/.test(document.getElementById('count').innerText));
    await until(page, () => /^[1-5]\s*Turn over/.test(document.getElementById('count').innerText)); // counting down, so it never looks stuck
    const before = await page.evaluate(() => window.said.length);
    await snap('turn');
    await until(page, () => /^2\s*of 8, side two/.test(document.getElementById('count').innerText));
    assert.ok(await page.evaluate((n) => window.said.length > n, before));
  }),
  corrections: () => phone('corrections', async (page) => {
    const row = { id: 'hinge', kg: 8, reps: 16 };
    const old = { date: '2026-12-29T05:00:00.000Z', title: 'Song', seed: 5, bpm: 96, layers: ['drums'], moves: ['hinge'],
      reps: 16, seconds: 480, minutes: 8, place: 'gym', best: { hinge: { reps: 16, kg: 8 } }, sets: [row], feels: [] };
    const draft = { ...old, date: '2026-12-30T05:00:00.000Z', seed: 6, reps: 8, sets: [{ ...row, reps: 8, open: true }], best: { hinge: { reps: 8, kg: 8 } } };
    const backup = { v: 2, gigs: [old, draft], progress: { hinge: { reps: 14, kg: 8 } } };
    await page.evaluate((v) => localStorage.setItem('dadband.v1', JSON.stringify(v)), backup);
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('dadband.v1')));
    await page.reload();
    await open(page, 'shelf');
    await page.locator('#records summary').nth(1).click();
    await page.locator('[data-fix=hinge]').last().click();
    await page.locator('#fixsets input').first().fill('8');
    await page.click('#fixadd');
    await page.click('#fixform .big');
    assert.equal((await saved()).progress.hinge.reps, 8);
    await shut(page, 'shelf');
    await open(page, 'settings');
    await page.click('#settings summary');
    await page.fill('#backup', JSON.stringify(backup));
    await page.click('#restore');
    assert.equal((await saved()).progress.hinge.reps, 8);
    await shut(page, 'settings');
    await open(page, 'shelf');
    await page.locator('[data-fix=hinge]').first().click();
    await page.click('#fixadd');
    await page.click('[data-set="0"] [data-remove]');
    await page.click('#fixform .big');
    const { gigs } = await saved();
    assert.deepEqual(gigs[1].sets, [{ id: 'hinge', reps: 8, kg: 8 }]);
  }),
  // a finished gig with a wrong number in it
  fix: () => phone('fix', async (page, snap) => {
    const old = { date: '2026-12-29T05:00:00.000Z', title: 'Car Door Bum Ballad', seed: 5, bpm: 92, layers: ['drums'], moves: ['goblet', 'plank'], reps: 127, seconds: 1740, minutes: 25, place: 'gym', best: { goblet: { reps: 8, kg: 8 }, plank: { reps: 8, kg: 0 } }, feels: [] };
    const sets = [8, 8, 8].map((reps) => ({ id: 'hinge', reps, kg: 10 }));
    const newer = { ...old, date: '2026-12-31T05:00:00.000Z', title: 'Bend and Send', seed: 6, moves: ['hinge'], reps: 24, best: { hinge: { reps: 8, kg: 10 } }, sets };
    await page.evaluate((gigs) => localStorage.setItem('dadband.v1', JSON.stringify({ v: 2, gigs, progress: { goblet: { reps: 8, kg: 8 }, hinge: { reps: 9, kg: 10 } } })), [old, newer]);
    await page.reload();
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('dadband.v1')));
    await open(page, 'shelf');
    await page.locator('#records summary').nth(1).click();
    await page.click('[aria-label="Edit Goblet mini squat"]');
    const box = (set, key) => page.locator(`[data-set="${set}"] [data-key=${key}] input`);
    await box(0, 'kg').click(); await page.keyboard.type('99'); await shut(page, 'fix'); // changed my mind
    assert.equal(await page.locator('#records li').filter({ hasText: 'Goblet' }).locator('span').innerText(), 'Best set: 8 reps, 8 kg');
    await page.click('[aria-label="Edit Goblet mini squat"]');
    assert.equal(await box(0, 'kg').inputValue(), '8');
    await box(0, 'kg').click(); await page.keyboard.type('heavy'); await page.click('#fixform .big');
    assert.match(await text(page, 'fixnote'), /doesn.t look right/);
    await box(0, 'kg').click(); await page.keyboard.type('12,5'); await snap('goblet'); await page.click('#fixform .big');
    await page.waitForSelector('#fix', { state: 'hidden' });
    assert.equal(await page.locator('#records li').filter({ hasText: 'Goblet' }).locator('span').innerText(), 'Best set: 8 reps, 12.5 kg');
    await snap('shelf');
    let s = await saved();
    assert.deepEqual([s.gigs[0].best.goblet, s.gigs[0].reps, s.progress.goblet], [{ reps: 8, kg: 12.5 }, 127, { reps: 8, kg: 12.5 }]);
    await page.click('[aria-label="Edit Dumbbell deadlift"]');
    await box(0, 'reps').fill('999');
    await page.click('[data-set="1"] [data-remove]');
    assert.equal(await box(0, 'reps').inputValue(), '999');
    assert.equal(await box(0, 'reps').getAttribute('aria-invalid'), 'true');
    assert.equal(await page.locator('#fixsets li').count(), 3);
    await page.click('#fixform .big');
    assert.ok(await page.locator('#fix').isVisible());
    await box(0, 'reps').fill('8');
    await box(1, 'kg').click(); await page.keyboard.type('12'); await page.keyboard.press('Tab'); // carries on to set 3, not back to set 1
    assert.deepEqual([await box(0, 'kg').inputValue(), await box(2, 'kg').inputValue()], ['10', '12']);
    await page.click('#fixadd');
    assert.equal(await box(3, 'kg').inputValue(), '12');
    await page.click('[data-set="1"] [data-remove]');
    await page.click('[data-set="2"] [data-key=reps] [data-by="-1"]');
    await snap('sets');
    await page.click('#fixform .big');
    await page.reload();
    s = await saved();
    assert.deepEqual([s.gigs[1].sets.map((x) => [x.reps, x.kg]), s.gigs[1].reps], [[[8, 10], [8, 12], [7, 12]], 23]);
    await open(page, 'shelf');
    assert.match(await text(page, 'records'), /8 reps, 10 kg each hand, then 8, 7 reps, 12 kg each hand/);

    await page.locator('#records summary').nth(1).click();
    await page.click('[aria-label="Edit Plank"]');
    await page.click('#fixadd');
    assert.equal(await box(1, 'reps').inputValue(), '20');
    await box(0, 'reps').fill('25');
    await page.click('#fixform .big');
    await page.reload();
    s = await saved();
    assert.deepEqual(s.gigs[0].sets.map((x) => x.reps), [10, 8]);
    assert.equal(s.gigs[0].reps, 137);
    assert.equal(s.gigs[0].best.goblet.kg, 12.5);
  }),
  // An iPhone keeps the keyboard up when you tap a button, so the box you were typing in never loses focus by itself.
  keyboard: () => phone('keyboard', async (page) => {
    const old = { date: '2026-12-31T05:00:00.000Z', title: 'Bend and Send', seed: 6, bpm: 92, layers: ['drums'], moves: ['hinge'], reps: 16, seconds: 1740, minutes: 25, place: 'gym', best: { hinge: { reps: 16, kg: 20 } }, sets: [{ id: 'hinge', reps: 16, kg: 20 }], feels: [] };
    await page.evaluate((g) => localStorage.setItem('dadband.v1', JSON.stringify({ v: 2, gigs: [g] })), old);
    await page.reload();
    await open(page, 'shelf');
    await page.click('[aria-label="Edit Dumbbell deadlift"]');
    const box = (set) => page.locator(`[data-set="${set}"] [data-key=reps] input`), tap = (q) => page.locator(q).evaluate((b) => b.click()); // a tap that leaves the focus alone
    const reps = () => page.locator('#fixsets [data-key=reps] input').evaluateAll((all) => all.map((x) => x.value));
    await box(0).click(); await page.keyboard.type('8'); await tap('#fixadd');
    assert.deepEqual(await reps(), ['8', '8']);
    await box(0).click(); await page.keyboard.type('11'); await tap('[data-set="1"] [data-key=reps] [data-by="1"]');
    assert.deepEqual(await reps(), ['11', '9']);
    await box(0).click(); await page.keyboard.type('12'); await tap('[data-set="1"] [data-remove]');
    assert.deepEqual(await reps(), ['12']);
    await box(0).click(); await page.keyboard.type('999'); await tap('#fixadd');
    assert.deepEqual(await reps(), ['999']); // a typo stays where you can see it
  }),
  // you did something other than what it said
  honest: () => phone('honest', async (page, snap) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => { Math.random = () => 0.4; }); // opens with the dumbbell deadlift, 8 reps at 8 kg
    await page.reload();
    await page.click('#play');
    await page.waitForTimeout(800);
    for (const now of ['I\'m ready', 'Skip warm-up', 'I\'m ready', 'Done early']) {
      await until(page, (t) => document.getElementById('next').textContent === t && !document.getElementById('next').disabled, now);
      await page.click('#next');
    }
    await until(page, () => document.getElementById('next').textContent === 'Skip rest');
    const reps = page.locator('#didreps input'), kg = page.locator('#didkg input');
    assert.equal(await kg.inputValue(), '8');
    assert.ok(await page.locator('#addset').isHidden());
    const finished = (n) => `Just done: Dumbbell deadlift, set ${n}`;
    assert.equal(await text(page, 'asked'), finished(1));
    await page.click('#didreps [data-by="1"]');
    assert.equal(await reps.inputValue(), '2');
    await kg.click();
    await page.keyboard.type('12,5');
    const left = await page.locator('#count').evaluate((e) => Number.parseInt(e.innerText));
    await page.waitForTimeout(6000); // the break waits for you
    assert.ok(Math.abs(await page.locator('#count').evaluate((e) => Number.parseInt(e.innerText)) - left) <= 3);
    await reps.fill('10');
    await snap('typing');
    await page.click('#next'); // no need to put the keyboard away first
    await until(page, () => document.getElementById('next').textContent === 'Done early');
    await page.click('#next');
    await until(page, () => !document.getElementById('feel').hidden);
    assert.equal(await kg.inputValue(), '12.5'); // the next set already knows
    assert.equal(await text(page, 'asked'), finished(2));
    assert.equal(await text(page, 'upnext'), 'Up next');
    assert.notEqual(await text(page, 'what'), 'Dumbbell deadlift');
    assert.ok(await page.locator('.words #cue').isVisible());
    await snap('ready');
    await reps.fill('8');
    await page.click('#addset');
    assert.deepEqual([await reps.inputValue(), await kg.inputValue()], ['8', '12.5']);
    await page.click('#didreps [data-by="1"]');
    await page.click('#removeset');
    assert.equal(await reps.inputValue(), '8');
    await page.click('#addset');
    const panel = page.getByRole('region', { name: finished(3) });
    for (const control of ['#didreps', '#didkg', '#removeset', '#addset', '[data-feel=easy]', '[data-feel=good]', '[data-feel=brutal]']) {
      assert.ok(await panel.locator(control).isVisible(), control);
    }
    await panel.locator('[data-feel=good]').click();
    for (const height of [844, 667]) {
      await page.setViewportSize({ width: 390, height });
      const ready = page.getByRole('button', { name: "I'm ready" });
      const box = await ready.boundingBox(), card = await panel.boundingBox(), tip = await page.locator('.words').boundingBox();
      assert.ok(tip.y + tip.height <= card.y && card.y + card.height <= box.y);
      assert.ok(box.x >= 0 && box.x + box.width <= 390 && box.y + box.height <= height);
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      await snap(`ready-${height}`);
    }
    await snap('extra');
    await kg.fill('nonsense');
    await reps.click();
    assert.equal(await kg.inputValue(), '12.5');
    await page.click('#pause'); await page.click('#leave');
    await page.waitForSelector('#encore:not([hidden])');
    const { gigs, progress } = await page.evaluate(() => JSON.parse(localStorage.getItem('dadband.v1')));
    assert.deepEqual(gigs[0].sets, [{ id: 'hinge', reps: 10, kg: 12.5 }, { id: 'hinge', reps: 8, kg: 12.5 }, { id: 'hinge', reps: 8, kg: 12.5, extra: true }]);
    assert.equal(gigs[0].reps, 26);
    assert.deepEqual(gigs[0].feels, ['good']);
    assert.deepEqual(gigs[0].ratings, { hinge: 'good' });
    assert.deepEqual(progress.hinge, { reps: 11, kg: 12.5 });
  }),
  // iPhones sometimes cut the sound without telling anyone, and the whole show runs on the sound
  silence: () => phone('silence', async (page) => {
    await page.click('#play');
    await until(page, () => window.said.length === 1); // just heard “Warm up!”
    await page.evaluate(() => window.sound.suspend());
    const cut = await page.evaluate(() => window.sound.currentTime);
    await page.waitForFunction((was) => window.sound.currentTime > was + 1, cut, { timeout: 6000 });
    await until(page, () => window.said.length >= 3); // move and form cue still finish
    assert.ok(await page.locator('#paused').isHidden());
    await page.evaluate(() => { window.sound.resume = () => Promise.reject(new Error('busy')); window.sound.suspend(); });
    await page.waitForSelector('#paused:not([hidden])', { timeout: 25000 }); // it won't come back, so say so
    await page.evaluate(() => { delete window.sound.resume; });
    await page.click('#resume');
    await page.waitForSelector('#paused', { state: 'hidden' });
    await page.click('#pause');
    await page.waitForTimeout(3000);
    assert.equal(await page.evaluate(() => window.sound.state), 'suspended'); // a pause you asked for stays a pause
  }),
  // The shuffle is pinned to open with a two-legged move, because one-sided moves have no halfway line.
  halfway: () => phone('halfway', async (page, snap) => {
    await page.addInitScript(() => { Math.random = () => 0.4; });
    await page.reload();
    await page.click('#play');
    await page.waitForTimeout(800);
    for (const [now, tap] of [['I\'m ready', 1], ['Skip warm-up', 1], ['I\'m ready', 1], ['Done early', 0]]) {
      await until(page, (t) => document.getElementById('next').textContent === t && !document.getElementById('next').disabled, now);
      if (tap) await page.click('#next');
    }
    await until(page, () => /^5\s*of 8/.test(document.getElementById('count').innerText));
    const before = await page.evaluate(() => window.said.length);
    assert.ok(before >= 3);
    await snap('five');
    await until(page, () => /^8/.test(document.getElementById('count').innerText));
    assert.ok(await page.evaluate((n) => window.said.length >= n + 2, before));
    assert.ok(await page.locator('#paused').isHidden());
  }),
};
const only = process.env.ONLY;
try { await Promise.all((only ? [jobs[only]] : Object.values(jobs)).map((j) => j())); } finally { await browser.close(); }
