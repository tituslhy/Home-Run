# Dad Band

**Turn up the heat.** A workout app where one rep is one bar of music, and every minute warms the room.

![Home on day one, four weeks from now, a set, and the finish](docs/screens.png)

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
On a static host, upload `index.html`, `sw.js`, `manifest.webmanifest` and the `css`, `js`, `fonts`, `icons`, `vendor` and `voice` folders. Never upload a `.env` file. Then open the address and

- iPhone: Safari, Share, **Add to Home Screen**
- Android: Chrome, menu, **Install app**

After the first visit it works with no signal, which is handy in a basement gym.

## How it works

- **Four questions:** how long (8, 15 or 25 minutes), where (gym, living room, with the girls), how the knee is today, and what to work on.
- **Water heats long before it boils.** You start at 20 degrees and every minute adds half a degree. It never cools down.
  At 100 the venue is sold out for good and you move to a bigger one. Tap "Four weeks from now" to see where four weeks takes you.
- **Pick what to work on.** Whole body, or any mix of legs, arms, chest, shoulders, back and core. Leave the legs out and they get a real
  day off, warm-up included. One area alone is four moves at most, with breaks up to 90 seconds. At home, arms and shoulders use a backpack with some books in it.
- **Whole body is the default.** Every whole-body gig has legs, pull, push and core. There, the living room is bodyweight only. The gym uses free
  weights, a bike and one machine for pulldowns, shoulders, hamstrings and quads.
- **A good length for today.** About 30 minutes a week is a full one: four 8s, two 15s or any mix.
- **The knee gets a vote.** Grumbly drops the squats. Angry leaves arms, core and easy hips. During a gig, *Knee says no* swaps the leg work out and keeps it out.
- **No looking at the phone.** The coach calls the moves, weights and last reps. The band plays more quietly while he speaks. Both pause together. The recordings say “Big One” and “Little One” so your own names can stay on your phone.
- **Three sets a move at most.** A fourth joins after six gigs. Breaks are 45 to 60 seconds, or 24 when you only have 8 minutes.
- **A warm-up with some dignity.** Leg swings, hip hinges, twists and side reaches, or an easy bike at the gym. No marching, unless you are an elephant: with the girls it's elephants, clock legs and washing machines.
- **Every record remembers.** Open one to see each exercise, set by set, and tap Edit if a number is wrong.
- **It adapts.** Tap Easy, Good or Brutal while you rest and it adjusts next time: reps first, then weight.
- **What you really did.** Did 10 instead of 8, or grabbed a heavier dumbbell? Fix it on the break screen. Next time starts from there.
- **Look how far you've come.** The poster rewinds to day one and replays every gig until today.
- **A nudge, not a shove.** Home says when your last gig was, with a kind word that fits the gap. Sore, tired or busy is a fine answer.
- **A line a day.** Something cheeky and encouraging above the big button. Add your own to `QUOTES` in `js/copy.js`.
- **A tap on the shoulder, if you want one.** Switch it on in *Backstage*, pick a time, and your phone gets a nudge at most once a week, only after 4 days without a gig. On an iPhone the app has to be on your Home Screen.
- **Walks and rides count too.** Tap *Log a walk or a ride* afterwards and say how long. They warm the room at half speed and get a sleeve on your shelf. They never stand in for the strength work, so the suggested length, the planner and your four-week pace look past them.
- **Optional calorie estimates.** Enter your body weight in kg in *Backstage* to see a range based on recorded time. The setting syncs with your account. Each new workout saves the weight used, and records without a saved weight use your current setting. The connector returns estimates and keeps the weight private.
- **Ask Claude how it's going.** Switch on *Let Claude see my workouts* in *Backstage* and the Claude app can read every gig, do the sums and write down a walk or a ride for you. See below.
- **No streaks to lose.** Two gigs is a good week. The heat only goes up.
- **With the girls:** exercises become giraffes, bears and drawbridges, and the coach stops swearing.

You log in with an email and password. Records are saved on the phone first, so gigs work with no signal, then synced to your account in Supabase, where the database only lets each person read their own. The girls' names never leave the phone. No tracking. If you switch phone nudges on, your account also keeps your phone's push address, the hour you picked and your time zone. The nudge itself travels empty and the phone picks the words. If you let Claude in, your account also keeps the key's fingerprint (never the key) and your time zone, and whatever Claude looks up goes to the Claude app. Letting BellyAbs in works the same way. *Backstage* has sign out, delete my account, and a backup you can copy. The database setup is in `supabase/migrations`, and ideas for later are in `docs/drawer`.

## Let Claude read it

1. In *Backstage*, switch on **Let Claude see my workouts**. It shows an address and a key. The key is shown only then, so copy it straight away.
2. In Claude, add a custom connector with that address. For sign-in choose API key, and send it as `Authorization: Bearer`.
3. Ask away: "how has my back been doing since November?", or "we walked 25 minutes after dinner".

Claude can read your workouts and add walks and rides. It can't change or delete anything, and the database enforces that, not just the connector.
Gym and home gigs are still played in the app. Anyone with the key can do what Claude can, so treat it like a password. Lost it? Switch off and on
again for a new one. Switching off cuts Claude off at once. Signing out doesn't, so switch it off first if you mean to.

**Let BellyAbs see my workouts** makes a second key of its own, for [BellyAbs](https://github.com/tituslhy/BellyAbs). It can only look: the connector offers it no way to add, and reads with it in a read-only transaction.

To set it up on your own Supabase: run the migrations (Postgres 16 or newer), put your own address in `js/claude.js`, then `supabase functions deploy claude`.

## About the knee

The mix leans on hip and thigh strength ([AAFP summary](https://www.aafp.org/pubs/afp/issues/2020/1001/p442.html))
with the quad machine kept between 90 and 45 degrees ([guideline](https://pmc.ncbi.nlm.nih.gov/articles/PMC5095937))
and squats at shallow knee angles ([review](https://pmc.ncbi.nlm.nih.gov/articles/PMC6693858/)), which is the general
guidance for pain around the kneecap. It is not a physio. Sharp pain means stop. Swelling, locking or
giving way means go and see someone.

## Where things live

| File | What it does |
| --- | --- |
| `js/moves.js` | The exercises: poses, cues, knee rating. Add your own here |
| `js/plan.js` | Picks a workout, and makes it harder or easier over time |
| `js/progress.js` | Heat, venues, the suggested length, the forecast and "first time / today" |
| `js/calories.js` | MET ranges, actual time and calorie estimates for the app and connector |
| `js/outings.js` | The rules for walks and gym-bike rides |
| `js/session.js` | Runs the workout one bar at a time, so reps always land on the beat |
| `js/music.js` | Synthesises the band and mixes the coach into the live workout |
| `js/coach.js`, `voice/coach.bin` | Plays prerecorded phrases offline on the band's audio clock. Use `dev/pack-voice.mjs` to unpack and replace individual MP3s |
| `js/draw.js` | Dad, the girls and the gym equipment |
| `js/copy.js` | All the jokes. `[spicy\|mild]` picks by the swearing setting |
| `js/nudges.js` | Switches phone nudges on and off. The sender is `supabase/functions/nudge`, woken by an hourly job in the database |
| `js/claude.js` | Makes and removes the key that lets Claude in |
| `supabase/functions/claude` | What Claude talks to. `tools.js` has the logic and borrows the rules from `js/`, `index.ts` is the door and the database |
| `js/main.js` | Screens and buttons |
| `sw.js` | Offline support. Bump the version here, in `index.html` and in `package.json` when you change any file |

```bash
npm test               # the logic
node tests/e2e.mjs     # a full gig in a real browser, then offline (needs Playwright and npm start)
```

Fonts: Bowlby One and Figtree, both under the SIL Open Font License (see `fonts/`).
