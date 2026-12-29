# What You Did Implementation Plan

**Goal:** log the real reps and kilos of every set, and start next time's suggestion from them.
**Architecture:** `Session` keeps a log with one entry per set, and works out reps, done and best from it. The break
screen edits the newest entry. `bank` reads the saved sets to set the next target.
**Tech stack:** plain JavaScript, `node --test`, Playwright. No new dependencies.
**Spec:** `docs/superpowers/specs/2026-12-29-what-you-did-design.md`

## Global constraints
- Bump `VERSION` in `sw.js`. Inputs are at least 16px, or iPhones zoom in. Tap targets are at least 44px.
- Gigs saved before this have no `sets`, and must keep working.

## Review focus
- "12,5", "", "abc", "-3" and "9999" typed as a number: a comma works, the rest changes nothing.
- Typing when the count-in has already begun: back to resting, then a fresh count-in.
- iPhones keep the keyboard open when you tap a button: tapping Skip rest must release the hold.
- Everything corrected down to 0 reps: that move doesn't count as done.
- A small phone (375x667): the dad is still visible.

### Task 1: the log (`js/session.js`, `tests/plan.test.js`)
- [ ] Produces `session.log` of `{ id, item, reps, kg, total, open, seconds? }`, `session.correct(entry, { reps, kg })`
      (reps are seconds for holds), `session.held`, and `held: true` on bars where the break is waiting.
- [ ] Tests: a correction changes reps, done and best; weight carries to later sets of that move only; a held break
      never ends, including from its count-in; zero reps removes the move.

### Task 2: saving it (`js/progress.js`, `js/sync.js`, `js/main.js` `recordNow`)
- [ ] Produces `did(sets, id)` returning `{ reps, kg }` or null, and `reading(text, { min, max, whole })` returning a number or null.
- [ ] Tests: 6 of 8 starts next time from 6, then the feeling nudges it; last weight, best set at it; an open set is ignored;
      old gigs bank as before; sets survive the trip to the account.

### Task 3: the row (`index.html`, `css/app.css`, `js/main.js`, `sw.js`, `tests/e2e.mjs`, `README.md`)
- [ ] The row in `#feel`, shown on rest, ready and cool. Focus holds, blur releases.
- [ ] Browser test: correct, type while the clock runs, and check the saved gig and the next target.
- [ ] Look at rest, next move and cool-down at 393x852 and 375x667, in WebKit too.
