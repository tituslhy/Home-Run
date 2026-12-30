// Every exercise the band knows. How each one looks is in poses.js.
//
// knee: the worst knee day the move is still offered on. 0 good days only, 1 grumbly, 2 angry.
// reps: the range to work in. Per side for one-sided moves, bars of music for holds.
// kit: needs setting up, so the app waits for you. later: not in your first few gigs.
// works: the areas it trains, the main one first. Leg moves train only legs, so a day off legs really is one.
// also: places it is played only when you pick what to work on. slot 'extra' is the same idea: whole-body gigs leave it out.
// walk: heavy walking, so not on a day off legs.
// views: how you can look at it, clearest first. watch: the one thing to get right.
export const AREAS = ['legs', 'arms', 'chest', 'shoulders', 'back', 'core'];
export const MOVES = [
  // warm-ups
  { id: 'bike', name: 'Easy bike', slot: 'warm', at: ['gym'], knee: 1, kit: true, prop: 'bike', loop: true, views: ['side', 'front'],
    cue: 'Seat high, resistance low. Your knee should barely notice.', watch: 'Seat high enough that your leg is nearly straight at the bottom.' },
  { id: 'legswings', name: 'Leg swings', slot: 'stretch', at: ['gym', 'home', 'girls'], knee: 1, prop: 'post', loop: true, views: ['side', 'front'],
    cue: 'Hold something steady. Swing one leg forwards and back, and swap legs when he does.', watch: 'Loose and low. The leg swings from the hip, and your back stays still.', kids: 'Clock legs', kidsCue: 'Hold on tight. Tick, tock, tick, tock!' },
  { id: 'hiphinge', name: 'Hip hinges', slot: 'stretch', at: ['gym', 'home', 'girls'], knee: 1, loop: true, views: ['side', 'corner'],
    cue: 'Hands on hips. Push your bum back until the back of your legs says hello, then stand tall.', watch: 'Flat back, soft knees. It is a bow, not a squat.', kids: 'Polite robots', kidsCue: 'Bow very slowly. Thank you. Thank you very much.' },
  { id: 'twists', name: 'Slow twists', slot: 'stretch', at: ['gym', 'home', 'girls'], knee: 2, loop: true, views: ['corner', 'front'],
    cue: 'Arms folded in front. Turn left, turn right, nice and slow.', watch: 'Hips face forwards. Only the ribs turn.', kids: 'Washing machine', kidsCue: 'Swish to the left, swish to the right!' },
  { id: 'reach', name: 'Side reaches', slot: 'stretch', at: ['gym', 'home', 'girls'], knee: 2, loop: true, views: ['front', 'corner'],
    cue: 'One arm up and over, then the other side.', watch: 'Lean sideways, not forwards. Both feet stay flat.', kids: 'Apple picking', kidsCue: 'Reach up high. Got one! Now the other side.' },
  { id: 'swings', name: 'Arm swings', slot: 'stretch', at: ['gym', 'home', 'girls'], knee: 2, loop: true, views: ['side', 'front'],
    cue: 'Swing both arms forwards and back, loose and easy.', watch: 'Keep it gentle, and stay below shoulder height.', kids: 'Monkey arms', kidsCue: 'Swing those long monkey arms!' },
  { id: 'rolls', name: 'Shoulder rolls', slot: 'loosen', at: ['gym', 'home', 'girls'], knee: 2, loop: true, views: ['side', 'front'],
    cue: 'Big slow circles. Unclench the jaw. No, really.', watch: 'Up, back and down, slowly.', kids: 'Sleepy bears', kidsCue: 'Roll those big bear shoulders awake.' },
  { id: 'elephant', name: 'Elephant stomp', slot: 'stretch', at: ['girls'], knee: 1, loop: true, views: ['corner', 'side'],
    cue: 'Big slow stomps. One arm is your trunk.', watch: 'Lift the knees only as high as feels nice.', kids: 'Elephant parade', kidsCue: 'Big slow stomps. Trunks up! What does an elephant say?' },
  // how the girls dance at the end. Never an exercise: nobody here is back in the army
  { id: 'march', name: 'March', slot: 'dance', at: [], knee: 0, loop: true, views: ['front', 'side'] },

  // hips: the kneecap's best friends
  { id: 'bridge', name: 'Glute bridge', slot: 'hip', at: ['home', 'girls'], works: ['legs'], also: ['gym'], knee: 1, reps: [10, 20], prop: 'mat', views: ['side', 'feet'],
    cue: 'Push through your heels and squeeze at the top.', watch: 'Stop when you are straight from knees to shoulders. Don\'t arch your back.', kids: 'The mountain', kidsCue: 'Papa is a mountain! Roll a ball underneath when he goes up.' },
  { id: 'hinge', pair: true, name: 'Dumbbell deadlift', slot: 'hip', at: ['gym'], works: ['legs'], knee: 1, reps: [8, 14], kg: 8, kit: true, prop: 'dumbbells', views: ['side', 'front'],
    cue: 'Soft knees. Push your bum back like you are closing a car door.', watch: 'Flat back, and the weights stay close to your legs.' },
  { id: 'legcurl', name: 'Hamstring curl machine', slot: 'hip', at: ['gym'], works: ['legs'], knee: 0, reps: [8, 14], kg: 15, kit: true, prop: 'machine', views: ['side', 'corner'],
    cue: 'Pull your heels under you, then let go slowly. Start light.', watch: 'Pad behind your lower calf, knee in line with the hinge.' },
  { id: 'clam', name: 'Clamshell', slot: 'hip', at: ['home'], works: ['legs'], also: ['gym', 'girls'], knee: 1, reps: [8, 15], sides: true, prop: 'mat', views: ['lying', 'feet', 'top'],
    cue: 'Lie on your side, knees bent, feet together. Open the top knee like a shell.', watch: 'Hips stacked. Don\'t roll backwards to get higher.', kids: 'Hungry clam', kidsCue: 'Open the shell... and snap it shut!' },
  { id: 'sidelift', name: 'Side leg lift', slot: 'hip', at: ['gym', 'home'], works: ['legs'], also: ['girls'], knee: 2, reps: [8, 15], sides: true, prop: 'mat', views: ['lying', 'feet', 'top'],
    cue: 'Lie on your side, bottom knee bent. Lift the straight top leg, slowly.', watch: 'Toes point forward, not up. Knee height is plenty.', kids: 'Crocodile jaws', kidsCue: 'Open wide, crocodile. Slowly! Now close.' },

  // quads, shallow angles only
  { id: 'legraise', name: 'Straight leg raise', slot: 'quad', at: ['gym', 'home'], works: ['legs'], also: ['girls'], knee: 1, reps: [8, 12], sides: true, prop: 'mat', views: ['side', 'feet'],
    cue: 'On your back, one knee bent. Tighten the other thigh and lift it slowly.', watch: 'Leg straight. Stop about a foot off the floor.', kids: 'The crane', kidsCue: 'The crane goes up... and the crane comes down.' },
  { id: 'boxsquat', name: 'Mini squat', slot: 'quad', at: ['home'], works: ['legs'], knee: 0, reps: [8, 15], kit: true, prop: 'box', views: ['side', 'front', 'corner'],
    cue: 'Dip about a palm\'s width, then stand up. Don\'t sit: the chair is only there to catch you.', watch: 'Stay shallow, with your knees in line with your toes.' },
  { id: 'wallsit', name: 'High wall sit', slot: 'quad', at: ['home'], works: ['legs'], knee: 0, reps: [6, 16], hold: true, prop: 'backwall', views: ['side', 'front'],
    cue: 'Back on the wall, slide down about a palm\'s width and hold.', watch: 'If the knee complains, slide back up. Higher is kinder.' },
  { id: 'goblet', name: 'Goblet mini squat', slot: 'quad', at: ['gym'], works: ['legs'], knee: 0, reps: [8, 14], kg: 8, kit: true, prop: 'goblet', views: ['side', 'front', 'corner'],
    cue: 'Hug the dumbbell. Dip about a palm\'s width, then stand up. Don\'t sit: the bench is only there to catch you.', watch: 'Stay shallow, with the weight close to your chest.' },
  { id: 'legext', name: 'Quad machine, bottom half', slot: 'quad', at: ['gym'], works: ['legs'], knee: 0, reps: [8, 14], kg: 15, kit: true, prop: 'machine', views: ['side', 'corner'],
    cue: 'Lift only halfway, then lower slowly. Light weight.', watch: 'Never all the way to straight. Any knee pain, tap Knee says no.' },
  { id: 'calf', name: 'Calf raise', slot: 'quad', at: ['girls'], works: ['legs'], knee: 1, reps: [12, 20], prop: 'rail', views: ['side', 'front'],
    cue: 'Hold on to something. Up onto your toes, down slow.', watch: 'Heels straight up, weight over your big toes.', kids: 'Giraffes', kidsCue: 'Tippy toes! Who can reach the leaves?' },

  // pull
  { id: 'pulldown', name: 'Lat pulldown', slot: 'pull', at: ['gym'], works: ['back', 'arms'], knee: 2, reps: [8, 14], kg: 25, kit: true, prop: 'pulldown', views: ['front', 'side'],
    cue: 'Bar to the top of your chest. Pull with the elbows.', watch: 'Don\'t lean back or swing.' },
  { id: 'dbrow', name: 'One-arm dumbbell row', slot: 'pull', at: ['gym'], works: ['back', 'arms'], knee: 2, reps: [8, 12], kg: 8, sides: true, kit: true, prop: 'dbrow', views: ['side', 'corner', 'top'],
    cue: 'One hand on the bench. Pull your elbow towards your back pocket.', watch: 'Back flat, and don\'t twist to get it higher.' },
  { id: 'wallangel', name: 'Wall angels', slot: 'pull', at: ['home', 'girls'], works: ['back', 'shoulders'], knee: 2, reps: [8, 15], prop: 'backwall', views: ['front', 'side'],
    cue: 'Back and arms against the wall. Slide the arms down, squeeze, slide them up.', watch: 'Ribs down. Your lower back stays near the wall.', kids: 'Snow angels', kidsCue: 'Make snow angels on the wall!' },
  { id: 'floorpull', name: 'Floor pulldown', slot: 'pull', at: ['home'], works: ['back'], also: ['girls'], knee: 1, reps: [8, 15], prop: 'mat', views: ['top', 'side'],
    cue: 'Face down, arms long. Drag your elbows to your ribs. Folded towel under the thighs.', watch: 'Look at the floor and keep your neck long.', kids: 'Swimming', kidsCue: 'Swim, Papa, swim! Mind the sharks!' },
  { id: 'superman', name: 'Superman', slot: 'pull', at: ['home', 'girls'], works: ['back'], also: ['gym'], knee: 1, reps: [8, 15], prop: 'mat', views: ['side', 'top'],
    cue: 'Face down. Float your arms, chest and legs, then lower. Folded towel under the thighs.', watch: 'A small lift is enough. Look at the floor.', kids: 'Airplanes', kidsCue: 'Arms out! Ready for take-off!' },

  // push
  { id: 'pushup', name: 'Push-up', slot: 'push', at: ['home'], works: ['chest', 'arms'], also: ['gym'], knee: 1, reps: [5, 15], prop: 'mat', views: ['side', 'top'],
    cue: 'Lower your chest, push the floor away. Too hard? Hands on the sofa arm, never on your knees.', watch: 'Head, hips and heels in one line.' },
  { id: 'pike', name: 'Pike push-up', slot: 'push', at: ['home'], works: ['shoulders', 'arms'], knee: 2, reps: [5, 12], later: true, views: ['side', 'corner'],
    cue: 'Bum to the sky. Bend your elbows and lower your head towards the floor, then push.', watch: 'Slow and small. Your head never lands.' },
  { id: 'punch', name: 'Slow-mo punches', slot: 'push', at: ['girls'], works: ['shoulders', 'chest', 'arms'], also: ['home'], knee: 2, reps: [10, 20], views: ['side', 'front'],
    cue: 'Tight fists, strong middle. Picture a calendar invite.', watch: 'Don\'t snap the elbow straight.', kids: 'Superhero punches', kidsCue: 'Pow! Slow-motion superheroes!' },
  { id: 'incline', name: 'Sofa push-up', slot: 'push', at: ['home'], works: ['chest', 'arms'], also: ['girls'], knee: 2, reps: [6, 15], prop: 'sofa', views: ['side', 'top'],
    cue: 'Hands on the sofa, chest down towards it, push away.', watch: 'Push the sofa against a wall first. Legs and body in one line.', kids: 'Sofa monster', kidsCue: 'Push the sofa monster away!' },
  { id: 'press', name: 'Shoulder press machine', slot: 'push', at: ['gym'], works: ['shoulders', 'arms'], knee: 2, reps: [8, 12], kg: 10, kit: true, prop: 'press', views: ['front', 'side'],
    cue: 'Press to the sky, lower slowly.', watch: 'Ribs down. Don\'t lean back like a rock star.' },
  { id: 'benchpress', pair: true, name: 'Dumbbell bench press', slot: 'push', at: ['gym'], works: ['chest', 'shoulders', 'arms'], knee: 2, reps: [8, 14], kg: 8, kit: true, prop: 'flat', views: ['side', 'feet', 'top'],
    cue: 'Feet flat, shoulder blades tucked. Down slow, up strong.', watch: 'Wrists over elbows, and elbows not flared wide.' },
  { id: 'wall', name: 'Wall push-up', slot: 'push', at: ['girls'], works: ['chest', 'arms'], also: ['home'], knee: 2, reps: [10, 20], prop: 'wall', views: ['side', 'back'],
    cue: 'Lean in, push away. The wall is not judging you.', watch: 'Your body moves as one piece.', kids: 'Push the house', kidsCue: 'Everybody push! Did it move?' },

  // core
  { id: 'deadbug', name: 'Dead bug', slot: 'core', at: ['gym', 'home', 'girls'], works: ['core'], knee: 2, reps: [8, 16], prop: 'mat', views: ['side', 'top'],
    cue: 'Reach one arm back and the opposite leg out, then swap. Each reach is one rep.', watch: 'Lower back stays on the floor. Smaller reaches are fine.', kids: 'Upside-down beetle', kidsCue: 'Oh no! A beetle on its back! Wiggle wiggle!' },
  { id: 'plank', name: 'Plank', slot: 'core', at: ['gym', 'home', 'girls'], works: ['core'], knee: 1, reps: [12, 18], hold: true, prop: 'mat', views: ['side', 'top'],
    cue: 'Hold it. Breathe. Swearing counts as breathing.', watch: 'Elbows under shoulders, hips level.', kids: 'The drawbridge', kidsCue: 'Papa is a drawbridge. Drive a toy car underneath!' },
  { id: 'carry', pair: true, name: 'Farmer carry', slot: 'core', at: ['gym'], works: ['core'], walk: true, knee: 1, reps: [10, 18], hold: true, kg: 12, kit: true, prop: 'dumbbells', loop: true, views: ['front', 'side'],
    cue: 'Two heavy things, walk tall. Basically grocery day.', watch: 'Shoulders level, small steps.' },

  // only when you pick what to work on
  { id: 'curl', pair: true, name: 'Dumbbell curl', slot: 'extra', at: ['gym'], works: ['arms'], knee: 2, reps: [8, 14], kg: 5, kit: true, prop: 'dumbbells', views: ['side', 'front'],
    cue: 'Elbows by your ribs. Curl up, then lower twice as slowly.', watch: 'Only the forearms move. No swinging, nobody is filming.' },
  { id: 'skull', pair: true, name: 'Lying triceps extension', slot: 'extra', at: ['gym'], works: ['arms'], knee: 2, reps: [8, 14], kg: 3, kit: true, prop: 'flatin', views: ['side', 'corner'],
    cue: 'On the bench, arms straight up. Bend only the elbows until the weights are beside your forehead, then straighten.', watch: 'Start light and go slowly. That is your face down there.' },
  { id: 'closepush', name: 'Close-hands push-up', slot: 'extra', at: ['gym', 'home'], works: ['arms', 'chest'], knee: 1, reps: [4, 12], prop: 'mat', views: ['side', 'top'],
    cue: 'Hands under your shoulders, elbows brushing your ribs. Too hard? Hands on something higher, never on your knees.', watch: 'Elbows point back, not out.' },
  { id: 'bagcurl', name: 'Backpack curl', slot: 'extra', at: ['home', 'girls'], works: ['arms'], knee: 2, reps: [8, 16], kit: true, prop: 'bag', views: ['side', 'front'],
    cue: 'Put some books in a backpack and hold the top handle with both hands. Curl it up, lower it slowly.', watch: 'Elbows stay by your ribs. Too easy? More books.', kids: 'Treasure lift', kidsCue: 'Fill the bag with treasure! Can Papa lift it?' },
  { id: 'tricepwall', name: 'Close-hands wall push', slot: 'extra', at: ['home', 'girls'], works: ['arms', 'chest'], knee: 2, reps: [8, 16], prop: 'wall', views: ['side', 'back'],
    cue: 'Hands close together on the wall. Elbows point down as you lean in, then push away.', watch: 'Step your feet further back to make it harder.', kids: 'Stuck door', kidsCue: 'The door is stuck! Push with tiny hands!' },
  { id: 'fly', pair: true, name: 'Dumbbell fly', slot: 'extra', at: ['gym'], works: ['chest'], knee: 2, reps: [8, 14], kg: 4, kit: true, prop: 'flatin', views: ['feet', 'side', 'top'],
    cue: 'Arms up, elbows soft. Open wide like a big hug, then close it.', watch: 'Stop when your elbows are level with the bench.' },
  { id: 'squeeze', pair: true, name: 'Squeeze press', slot: 'extra', at: ['gym'], works: ['chest', 'arms'], knee: 2, reps: [8, 14], kg: 6, kit: true, prop: 'flatin', views: ['side', 'feet', 'top'],
    cue: 'Press the two dumbbells together, hard, and keep squeezing all the way up and down.', watch: 'They never come apart. Elbows close to your ribs.' },
  { id: 'latraise', pair: true, name: 'Side raise', slot: 'extra', at: ['gym'], works: ['shoulders'], knee: 2, reps: [8, 14], kg: 3, kit: true, prop: 'raise', views: ['front', 'corner'],
    cue: 'Lift both arms out to the sides, up to shoulder height. Lower slowly.', watch: 'Light weights. Shoulders stay away from your ears.' },
  { id: 'revfly', pair: true, name: 'Bent-over fly', slot: 'extra', at: ['gym'], works: ['shoulders', 'back'], knee: 2, reps: [8, 14], kg: 3, kit: true, prop: 'raise', views: ['corner', 'front', 'side'],
    cue: 'Bow with a flat back, arms hanging. Open them wide like wings and squeeze your shoulder blades.', watch: 'The back stays still. If you have to swing, go lighter.' },
  { id: 'bagpress', name: 'Backpack press', slot: 'extra', at: ['home', 'girls'], works: ['shoulders', 'arms'], knee: 2, reps: [6, 14], kit: true, prop: 'bagup', views: ['side', 'front'],
    cue: 'Hold a backpack with some books flat on your hands, at your chest. Press it to the ceiling.', watch: 'Zip it shut first. Ribs down, no leaning back.', kids: 'Rocket launch', kidsCue: 'Three, two, one, lift-off!' },
  { id: 'circles', name: 'Arm circles', slot: 'extra', at: ['home', 'girls'], works: ['shoulders'], knee: 2, reps: [10, 20], views: ['front', 'side', 'corner'],
    cue: 'Arms straight out to the sides. Slow circles, about the size of a dinner plate.', watch: 'Arms stay at shoulder height. It gets rude around rep eight.', kids: 'Helicopters', kidsCue: 'Start the engines! Everybody spin their arms!' },
  { id: 'bagrow', name: 'Backpack row', slot: 'extra', at: ['home', 'girls'], works: ['back', 'arms'], knee: 2, reps: [8, 15], kit: true, prop: 'bag', views: ['side', 'corner'],
    cue: 'Put some books in a backpack and hold it with both hands. Bow with a flat back, then pull it to your belly.', watch: 'Only the arms move. Squeeze your shoulder blades at the top.', kids: 'Fishing', kidsCue: 'Papa caught a big one! Pull!' },
  { id: 'crunch', name: 'Crunch', slot: 'extra', at: ['gym', 'home', 'girls'], works: ['core'], knee: 2, reps: [8, 16], prop: 'mat', views: ['side', 'corner'],
    cue: 'On your back, knees bent. Slide your hands up your thighs and lift your shoulders off the floor.', watch: 'Small and slow. Your lower back stays down.', kids: 'Peekaboo', kidsCue: 'Papa pops up! Peekaboo!' },
  { id: 'seatwist', name: 'Seated twist', slot: 'extra', at: ['gym', 'home', 'girls'], works: ['core'], knee: 2, reps: [8, 16], prop: 'mat', views: ['corner', 'front', 'side'],
    cue: 'Sit, lean back a little, hands together. Turn to one side, then the other. Each turn is one rep.', watch: 'Heels stay down, chest stays tall. Turn the ribs, not just the arms.', kids: 'Paddle the boat', kidsCue: 'Paddle left! Paddle right! Mind the crocodile!' },

  { id: 'breathe', name: 'Slow breathing', slot: 'cool', at: [], knee: 2, loop: true, prop: 'chair', views: ['front', 'side'],
    cue: 'In through the nose. Out for longer than you went in.' },
];

export const byId = Object.fromEntries(MOVES.map((m) => [m.id, m]));
