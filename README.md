# Dad Band

**Turn the dad bod into a dad band.** A workout app where one rep is one bar of music.

![Home, a set, the cool-down and the record you walk out with](docs/screens.png)

You start with silence. The warm-up brings in the drums. Each exercise after that is an instrument
that only plays when you do. Finish the first set and it joins the band. By the end you have a full
song that nobody else has, with a daft title and a sleeve, on your shelf for good.

(The baseball game, Home Run, lives on the branch `claude/ecstatic-ramanujan-vmf22z`.)

## Try it

```bash
npm start        # then open http://localhost:8080
```

There is nothing to build and nothing to install. It's plain JavaScript.

**On your phone** it needs a real `https://` address, because phones only install web apps from one.
Any static host will do: upload the folder as it is. Then open the address and

- iPhone: Safari, Share, **Add to Home Screen**
- Android: Chrome, menu, **Install app**

After the first visit it works with no signal, which is handy in a basement gym.

## How it works

- **Three questions:** how long (8, 15 or 25 minutes), where (gym, living room, with the girls), and how the knee is today.
- **The knee gets a vote.** Grumbly drops the squats. Angry leaves arms, core and easy hips. During a gig, *Knee says no* swaps the leg work out and keeps it out.
- **No looking at the phone.** A coach calls the moves and the last reps, and the rep number is readable from the floor.
- **It adapts.** Tap Easy, Good or Brutal while you rest and it adjusts next time: reps first, then weight.
- **No streaks to lose.** The goal is two gigs a week. The band's fame only goes up.
- **With the girls:** exercises become giraffes, bears and drawbridges, and the coach stops swearing.

Everything is stored on the phone. No account, no server, no tracking. *Backstage* has a backup you can copy to another phone.

## About the knee

The mix leans on hip and thigh strength ([AAFP summary](https://www.aafp.org/pubs/afp/issues/2020/1001/p442.html))
at shallow knee angles ([review](https://pmc.ncbi.nlm.nih.gov/articles/PMC6693858/)), which is the general
guidance for pain around the kneecap. It is not a physio. Sharp pain means stop. Swelling, locking or
giving way means go and see someone.

## Where things live

| File | What it does |
| --- | --- |
| `js/moves.js` | The exercises: poses, cues, knee rating. Add your own here |
| `js/plan.js` | Picks a workout, and makes it harder or easier over time |
| `js/session.js` | Runs the workout one bar at a time, so reps always land on the beat |
| `js/music.js` | The band. Every sound is synthesised, no audio files |
| `js/draw.js` | Dad, the girls and the gym equipment |
| `js/copy.js` | All the jokes. `[spicy\|mild]` picks by the swearing setting |
| `js/main.js` | Screens and buttons |
| `sw.js` | Offline support. Bump `VERSION` when you change any file |

```bash
npm test               # the logic
node tests/e2e.mjs     # a full gig in a real browser, then offline (needs Playwright and npm start)
```

Fonts: Bowlby One and Figtree, both under the SIL Open Font License (see `fonts/`).
