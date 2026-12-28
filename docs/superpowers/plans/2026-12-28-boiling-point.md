# Boiling Point Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A calm, inspiring home screen where heat shows progress, with full-body gigs that fit the place and last as long as promised.

**Architecture:** Exercises stay data in `moves.js` and planning stays in `plan.js`. All progress sums (heat, venue, week, forecast, proof) go in a new pure file, `js/progress.js`. `draw.js` gets the hero and `main.js` wires the page.

**Tech Stack:** Plain JavaScript modules, Canvas 2D, `node --test`. No dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-boiling-point-design.md`

## Global Constraints
- No runtime dependencies and no build step. Old saves (`dadband.v1`) must load.
- Never say "behind", never show a decline, no belly or "dad bod" jokes.
- Heat: starts at 20, +0.5 per minute, venue sold out at 100, never cools.
- Living room is bodyweight only. No kneeling exercises.
- Bump `VERSION` in `sw.js` to `dad-band-2` and list every new file. Never stage `.claude/`.

## Review Focus
1. A gig left paused overnight must not add hours of heat: cap at the minutes chosen (25 for old gigs). Task 2.
2. Gigs saved before this change have no `best` or `minutes`: heat still counts, proof stays quiet. Task 2.
3. A forecast must not change saved progress. Task 2.
4. Changing the clock or a gig dated in the future must not break the week or forecast. Task 2.
5. Maxed-out reps must still fit 8 minutes with all four jobs. Task 1.

### Task 1: Full-body plans of honest length
**Files:** Modify `js/moves.js`, `js/plan.js`, `js/copy.js` (song titles); Test `tests/plan.test.js`
**Interfaces:** Produces `makePlan(o)` unchanged in shape; item ids listed in the spec.
- [ ] Tests: every plan has `Math.round(seconds/60) === asked` and never exceeds it; knee 0 and 1 plans contain push, pull, core and a leg job; two 8s in a row cover all five jobs; no `home` move has `kit` other than `boxsquat`; `legext` has `knee: 0`; maxed progress fits; every move with reps has song titles. Run `npm test`: new ones fail.
- [ ] Add the moves; `SHAPES[8]` = leg, pull, push, core, choosing the leg job the latest gig with one did not use; missing leg job falls back to the other leg job first; leftover time goes to the warm-up.
- [ ] `npm test` passes. Commit.

### Task 2: Progress sums
**Files:** Create `js/progress.js`, `tests/progress.test.js`; Modify `js/session.js`
**Interfaces:** Produces
`heatOf(gig) -> number`, `room(gigs) -> {venue, name, degrees, soldOut}`,
`suggest({gigs, knee, place, now}) -> {minutes, why}`,
`forecast({prefs, knee, progress, gigs, now, seed}) -> {date, made, room, reps, perWeek, best, body}`,
`proof(gigs, gig) -> {id, from, to} | null`, `Session.best: {[id]: {reps, kg}}`.
- [ ] Tests: twenty 8-minute gigs sell out venue 0; suggestions for fresh Monday (8), Thursday (15), full week (8, encore), angry knee (8), played today (8); the five Review Focus cases; same seed gives the same forecast; proof ignores declines. They fail.
- [ ] Implement. `npm test` passes. Commit.

### Task 3: The hero
**Files:** Modify `js/draw.js`; new props and poses for Task 1 moves
- [ ] `DAD.hero` draws a tapered torso, thicker arms and a beard; remove `belly`; `pose.ea`/`pose.eb` set elbow direction; add furniture for the machine and bench.
- [ ] Look at a contact sheet of every move at both ends of the rep in the browser. Fix what looks wrong. Commit.

### Task 4: Home, panels, forecast and finish
**Files:** Modify `index.html`, `css/app.css`, `js/main.js`, `js/copy.js`, `tests/e2e.mjs`, `sw.js`
- [ ] Poster from the approved mockup, driven by `room()`. Heat is a button that plays `forecast()`.
- [ ] Setlist, Records and Backstage become `<dialog>`s. The suggested length gets a tag.
- [ ] Gigs save `minutes`, `best` and `feels`. Finish shows heat before and after, `proof()`, and a met forecast.
- [ ] Replace the copy the spec lists. Update the browser test. Check phone, small phone and desktop sizes and play a gig in the browser. Commit.

### Task 5: Wrap up
**Files:** Modify `README.md`, `manifest.webmanifest`, `icons/`, `docs/screens.png`
- [ ] New tagline, exercise list and heat explanation; redraw icons with the hero; drop or replace the old screenshot.
- [ ] Full tests, one fresh look at the whole diff, commit, push `claude/workout-app`.
