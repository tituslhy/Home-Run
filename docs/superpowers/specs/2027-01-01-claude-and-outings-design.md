# Walks and rides

## Why
A walk after dinner and a ride on the gym bike are exercise too, and the app had nowhere to put them. The bike is for
evenings when the gym is packed, with YouTube on, so nobody wants to follow a screen. Both are written down afterwards.

**Not goals:** a timer, GPS, a guided ride, editing (delete it and log it again).
**It has failed if** a stroll makes the app suggest less strength work.

## What is saved
An ordinary gig row with nothing to play, so older versions of the app and the database accept it as it is:
`{ date (the start), kind: 'walk' | 'bike', title, seed, bpm: 96, layers: [], moves: [], reps: 0, minutes, seconds, effort?, km?, family?, by? }`.
`js/outings.js` has the rules: 1 to 240 whole minutes, more than 0 and at most 200 km, and nothing that isn't over yet.
There are 5 minutes of slack, because people say "half an hour" after 28. `by` is for the Claude connector, which comes next.

## What counts
| | Walk | Ride |
| --- | --- | --- |
| Heat | a quarter degree a minute | the same |
| "Last gig", and so the phone nudge | yes | yes, as leg work |
| The week's 30 strength minutes, "already played today" | no | no |
| The planner: six-gig rule, which moves are fresh | no | no |
| Forecast | only the heat you already have | the same |

Older versions of the app don't know the word `kind`, so they count a walk as a full-heat gig until they update.

## Screens
- One quiet button on home opens a small dialog. The start follows the minutes until you change it.
- On the shelf: sleeve, title, type, date, minutes and the extras. No play button, because there is no song.
- A backdated one goes to its own place on the shelf, not to the front.
