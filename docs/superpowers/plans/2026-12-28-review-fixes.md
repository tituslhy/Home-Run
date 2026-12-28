# Review fixes and the Turn button

**Goal:** fix all 12 "must fix" points from the first review, and let every move be turned to another view.
**Asked for by the owner:** review everything, fix (including the view button), repeat until the reviewer approves.

1. **Poses** (`js/poses.js`): every joint in 3D, bones never change length. Tests sample the whole rep:
   knee limits, straight legs, planted hands and feet, nothing under the floor.
2. **Drawing** (`js/draw.js`): body and props share one camera. `dev/moves.html` shows every move in every view.
3. **Turn button:** one button, opens on the clearest view for each move, plus one "watch out for" line.
4. **Plan and session:** reps per side with time to turn over, one shared setup time, a real warm-up, "Good" leads somewhere.
5. **Records:** taps during a sync survive, and an interrupted gig is kept.
6. Same reviewer again, until it approves.

**Knee rule:** squats and the wall sit stay at or above 45 degrees of bend. The seat is only there to catch you.
