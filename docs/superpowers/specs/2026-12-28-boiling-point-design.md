# Boiling point: a home screen that makes you want to start

## Why
The home screen showed four things at once, offered 7 minutes when asked for 8, and drew the
player with a belly. It should make a tired parent feel good, start quickly, and show that
something is happening before it can be seen. Water is heating long before it boils.

**Not goals:** tracking weight or looks, streaks, charts, accounts.
**It has failed if** it ever makes someone feel behind, guilty or like a "before" photo.

## Approaches
1. **The room heats up (chosen).** The hero is strong from day one; the world changes.
2. The character gets fitter. Rejected: shows a "before" photo in the hardest weeks and promises
   a body change the app cannot measure.
3. A stats page. Rejected: another dashboard.

## Design
**Home.** Poster, three questions, one button ("Turn up the heat"). Setlist, Records and
Backstage are small links that open panels. Same on phone and desktop. The first venue is the Garage.

**Hero.** Broad shoulders, no belly, guitar up, two girls cheering. Applies to every exercise
drawing and the icons, not only the poster. Belly, couch and "dad bod" jokes go, including the
taglines. Swearing stays, aimed at calendars and Slack.

**Heat.** Starts at 20 degrees. Each minute of a gig adds half a degree. It never cools. Colour, sun
and crowd follow it. At 100 the venue is sold out for good and the next, bigger one opens.
This replaces the fame ladder. Heat is worked out from saved gigs, so existing ones count.

**Honest length.** Spare time becomes a longer warm-up; 25-minute gigs may add a set. Every plan
must round to the minutes chosen.

**The week.** An 8-minute gig used to skip quads completely. With full-body gigs, simulated sets per
week (gym, good knee):

| Week | Minutes | Hip | Quad | Push | Pull | Core |
| --- | --- | --- | --- | --- | --- | --- |
| 8+8+8+8 | 32 | 4.5 | 4.5 | 8.0 | 8.1 | 8.0 |
| 15+15 | 30 | 8.0 | 6.0 | 6.0 | 7.2 | 6.0 |

- Every gig is full body: legs, pull, push and core, even at 8 minutes. On 8s the leg job switches
  between hip/hamstring and quad. 15 and 25 do both. An angry knee still swaps leg work.
- Two gigs is a good week. About 30 minutes is a full one: four 8s, two 15s, or a mix.
- The app suggests one length for today from the minutes done and days left since Monday. It is a
  small "good pick" tag on that button plus one short line under it, which replaces the welcome text.
- It never changes the choice, never says "behind", and after a full week says the rest is encore.
- An angry knee or a gig already done today always suggests 8.

**Exercises by place.**
- Living room: bodyweight only, no punches. Push-up, sofa push-up, pike push-up, bridge, clamshell, side leg
  lift, box squat, shallow wall sit, straight leg raise, superman, floor pulldown, wall angel, dead
  bug, plank. The backpack row goes. The easier push-up is hands raised, never kneeling.
- Gym: free weights (deadlift, one-arm row, bench press, goblet box squat, carry), the bike, and one
  machine for lat pulldown, shoulder press, hamstring curl and quad extension. The cable row goes.
- Quad extension and hamstring curl only on good knee days. Extension stays between 90 and 45 degrees of bend. Squats stay above 45.
  https://pmc.ncbi.nlm.nih.gov/articles/PMC5095937

**Finish.** Shows the heat added and one true "first time / today" line per best improvement.
Needs reps and weight saved per move from now on; older gigs load without them. No improvement
to show means the line is about reps banked, never a decline.

**Four weeks from now.** Tapping the temperature on the home poster plays the next four weeks:
the room heats up and the crowd grows, with up to three short lines. Tap again to return.
No new button or panel. Without a tap, home looks the same.
- The app runs its own planner and rep rules forward from today's saved progress, using the chosen
  length, place and knee at the pace of the last two weeks (at least two gigs a week).
- It shows the date, the heat, total reps, and one move "now / then". Sets are assumed to feel
  "good" or "easy" in the mix the player has reported; a new player gets a cautious default.
  Wording is "on track for", never "you will".
- Body lines are general and hedged, and separate from the simulated numbers:
  - weeks 1-4: "Stronger before it shows. Your nerves learn first."
  - weeks 4-8: "Muscle may be starting to grow. You might feel it before you see it."
  - week 8 on: "This is when shirts can start fitting differently." Our wording, not a study result.
- No promise about a named body part, weight or belly, and no drawing of a changed body.
- When the date arrives, the finish screen compares the forecast with what happened, only if it was met
  or beaten. Otherwise the forecast quietly moves on.

## Checks
Unit tests: plan length, heat, venue change, every gig is full body, two 8s cover all five jobs,
suggestions for each case, old saves load, the forecast
is repeatable and never changes saved progress. Then full gigs in a browser on phone and desktop sizes.

## Evidence
- WHO: strengthen all major muscle groups on 2+ days a week. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7719906/
- About 4 weekly sets per muscle group; weekly volume matters more than frequency. https://pmc.ncbi.nlm.nih.gov/articles/PMC8449772
- 30 minutes is this app's own target, derived from the table above. It is not a medical figure,
  and it does not cover WHO's separate 150 minutes of aerobic activity.
- Muscle growth in beginners: studies first measure it at roughly 3-6 weeks, with mixed results, and
  none found measured shoulders.
  https://www.researchgate.net/publication/50401359_An_examination_of_the_time_course_of_training-induced_skeletal_muscle_hypertrophy
- The forecast plays four weeks 101 times and shows a result just under the middle one, never a lucky run.
  A test replays 200 independent futures to check it comes true about half the time or more.
