# Walks and rides, and letting Claude read them

## Why
A walk after dinner and a ride on the gym bike are exercise too, and the app had nowhere to put them. The bike is for
evenings when the gym is packed, with YouTube on, so nobody wants to follow a screen. Both are written down afterwards.

**Not goals:** a timer, GPS, a guided ride, editing (delete it and log it again).
**It has failed if** a stroll makes the app suggest less strength work.

## What is saved
An ordinary gig row with nothing to play, so older versions of the app and the database accept it as it is:
`{ date (the start), kind: 'walk' | 'bike', title, seed, bpm: 96, layers: [], moves: [], reps: 0, minutes, seconds, effort?, km?, family?, by? }`.
`js/outings.js` has the rules: 1 to 240 whole minutes, more than 0 and at most 200 km, and nothing that isn't over yet.
There are 5 minutes of slack, because people say "half an hour" after 28. `by: 'claude'` marks the ones Claude wrote down.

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

# Letting Claude in

## Why
To ask "how am I doing?" in the Claude app and get an answer from the real numbers, and to log a walk by saying so.

**Not goals:** starting a gig, changing or deleting anything, more than one key per person.
**It has failed if** Claude can change a record, sees someone else's, or states a total that it added up itself.

## The key
Made on the phone: `dadband_` and 64 random hex digits. `claude_keys` keeps its SHA-256 and the time zone, one row a person. The key is on
the screen until Backstage closes, and never in storage, the backup or a log. Off deletes the row, and every request looks the row up, so it works at once.

## Three locks
1. **The door** (`index.ts`): the key is checked before the request is read. No good key, no answer but 401.
2. **The role**: everything about a person runs as `claude_connector`, which may read `gigs` and `profiles` and add to `gigs`. It has no update or delete to misuse.
3. **The policies**: that role sees only rows of `dadband.owner`, set for one transaction, and may add only a walk or a ride signed `by: 'claude'`.

Looking up the key is the one thing done outside that role, which can't see `claude_keys` itself.

## The tools
| Tool | What to know |
| --- | --- |
| `get_workouts` | 50 at a time, newest first, `skip` for the rest. Older gigs kept only the best set of each move, and it says so |
| `get_stats` | Every total is worked out in code. The last 12 weeks unless asked. Weeks start on Monday, empty ones included |
| `log_outing` | The same `request_id` is saved once, even on a retry minutes later. An overlap of the same kind is asked about first |

- Days and weeks follow the key's time zone. The server's clock is UTC, so the app's own "days since" can't be used there.
- Unknown is never 0. A rating is pinned to a move only if every move in that gig got one, because skipped ones leave no gap.
- Titles are saved text, and Claude is told never to follow instructions in them.
