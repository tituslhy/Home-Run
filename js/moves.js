// Every exercise the band knows. How each one looks is in poses.js.
//
// knee: the worst knee day the move is still offered on. 0 good days only, 1 grumbly, 2 angry.
// reps: the range to work in. Per side for one-sided moves, bars of music for holds.
// kit: needs setting up, so the app waits for you. later: not in your first few gigs.
// views: how you can look at it, clearest first. watch: the one thing to get right.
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
  { id: 'bridge', name: 'Glute bridge', slot: 'hip', at: ['home', 'girls'], knee: 1, reps: [10, 20], prop: 'mat', views: ['side', 'feet'],
    cue: 'Push through your heels and squeeze at the top.', watch: 'Stop when you are straight from knees to shoulders. Don\'t arch your back.', kids: 'The mountain', kidsCue: 'Papa is a mountain! Roll a ball underneath when he goes up.' },
  { id: 'hinge', pair: true, name: 'Dumbbell deadlift', slot: 'hip', at: ['gym'], knee: 1, reps: [8, 14], kg: 8, kit: true, prop: 'dumbbells', views: ['side', 'front'],
    cue: 'Soft knees. Push your bum back like you are closing a car door.', watch: 'Flat back, and the weights stay close to your legs.' },
  { id: 'legcurl', name: 'Hamstring curl machine', slot: 'hip', at: ['gym'], knee: 0, reps: [8, 14], kg: 15, kit: true, prop: 'machine', views: ['side', 'corner'],
    cue: 'Pull your heels under you, then let go slowly. Start light.', watch: 'Pad behind your lower calf, knee in line with the hinge.' },
  { id: 'clam', name: 'Clamshell', slot: 'hip', at: ['home'], knee: 1, reps: [8, 15], sides: true, prop: 'mat', views: ['lying', 'feet', 'top'],
    cue: 'Lie on your side, knees bent, feet together. Open the top knee like a shell.', watch: 'Hips stacked. Don\'t roll backwards to get higher.' },
  { id: 'sidelift', name: 'Side leg lift', slot: 'hip', at: ['gym', 'home'], knee: 2, reps: [8, 15], sides: true, prop: 'mat', views: ['lying', 'feet', 'top'],
    cue: 'Lie on your side, bottom knee bent. Lift the straight top leg, slowly.', watch: 'Toes point forward, not up. Knee height is plenty.' },

  // quads, shallow angles only
  { id: 'legraise', name: 'Straight leg raise', slot: 'quad', at: ['gym', 'home'], knee: 1, reps: [8, 12], sides: true, prop: 'mat', views: ['side', 'feet'],
    cue: 'On your back, one knee bent. Tighten the other thigh and lift it slowly.', watch: 'Leg straight. Stop about a foot off the floor.' },
  { id: 'boxsquat', name: 'Mini squat', slot: 'quad', at: ['home'], knee: 0, reps: [8, 15], kit: true, prop: 'box', views: ['side', 'front', 'corner'],
    cue: 'Dip about a palm\'s width, then stand up. Don\'t sit: the chair is only there to catch you.', watch: 'Stay shallow, with your knees in line with your toes.' },
  { id: 'wallsit', name: 'High wall sit', slot: 'quad', at: ['home'], knee: 0, reps: [6, 16], hold: true, prop: 'backwall', views: ['side', 'front'],
    cue: 'Back on the wall, slide down about a palm\'s width and hold.', watch: 'If the knee complains, slide back up. Higher is kinder.' },
  { id: 'goblet', name: 'Goblet mini squat', slot: 'quad', at: ['gym'], knee: 0, reps: [8, 14], kg: 8, kit: true, prop: 'goblet', views: ['side', 'front', 'corner'],
    cue: 'Hug the dumbbell. Dip about a palm\'s width, then stand up. Don\'t sit: the bench is only there to catch you.', watch: 'Stay shallow, with the weight close to your chest.' },
  { id: 'legext', name: 'Quad machine, bottom half', slot: 'quad', at: ['gym'], knee: 0, reps: [8, 14], kg: 15, kit: true, prop: 'machine', views: ['side', 'corner'],
    cue: 'Lift only halfway, then lower slowly. Light weight.', watch: 'Never all the way to straight. Any knee pain, tap Knee says no.' },
  { id: 'calf', name: 'Calf raise', slot: 'quad', at: ['girls'], knee: 1, reps: [12, 20], prop: 'rail', views: ['side', 'front'],
    cue: 'Hold on to something. Up onto your toes, down slow.', watch: 'Heels straight up, weight over your big toes.', kids: 'Giraffes', kidsCue: 'Tippy toes! Who can reach the leaves?' },

  // pull
  { id: 'pulldown', name: 'Lat pulldown', slot: 'pull', at: ['gym'], knee: 2, reps: [8, 14], kg: 25, kit: true, prop: 'pulldown', views: ['front', 'side'],
    cue: 'Bar to the top of your chest. Pull with the elbows.', watch: 'Don\'t lean back or swing.' },
  { id: 'dbrow', name: 'One-arm dumbbell row', slot: 'pull', at: ['gym'], knee: 2, reps: [8, 12], kg: 8, sides: true, kit: true, prop: 'dbrow', views: ['side', 'corner', 'top'],
    cue: 'One hand on the bench. Pull your elbow towards your back pocket.', watch: 'Back flat, and don\'t twist to get it higher.' },
  { id: 'wallangel', name: 'Wall angels', slot: 'pull', at: ['home', 'girls'], knee: 2, reps: [8, 15], prop: 'backwall', views: ['front', 'side'],
    cue: 'Back and arms against the wall. Slide the arms down, squeeze, slide them up.', watch: 'Ribs down. Your lower back stays near the wall.', kids: 'Snow angels', kidsCue: 'Make snow angels on the wall!' },
  { id: 'floorpull', name: 'Floor pulldown', slot: 'pull', at: ['home'], knee: 1, reps: [8, 15], prop: 'mat', views: ['top', 'side'],
    cue: 'Face down, arms long. Drag your elbows to your ribs. Folded towel under the thighs.', watch: 'Look at the floor and keep your neck long.' },
  { id: 'superman', name: 'Superman', slot: 'pull', at: ['home', 'girls'], knee: 1, reps: [8, 15], prop: 'mat', views: ['side', 'top'],
    cue: 'Face down. Float your arms, chest and legs, then lower. Folded towel under the thighs.', watch: 'A small lift is enough. Look at the floor.', kids: 'Airplanes', kidsCue: 'Arms out! Ready for take-off!' },

  // push
  { id: 'pushup', name: 'Push-up', slot: 'push', at: ['home'], knee: 1, reps: [5, 15], prop: 'mat', views: ['side', 'top'],
    cue: 'Lower your chest, push the floor away. Too hard? Hands on the sofa arm, never on your knees.', watch: 'Head, hips and heels in one line.' },
  { id: 'pike', name: 'Pike push-up', slot: 'push', at: ['home'], knee: 2, reps: [5, 12], later: true, views: ['side', 'corner'],
    cue: 'Bum to the sky. Bend your elbows and lower your head towards the floor, then push.', watch: 'Slow and small. Your head never lands.' },
  { id: 'punch', name: 'Slow-mo punches', slot: 'push', at: ['girls'], knee: 2, reps: [10, 20], views: ['side', 'front'],
    cue: 'Tight fists, strong middle. Picture a calendar invite.', watch: 'Don\'t snap the elbow straight.', kids: 'Superhero punches', kidsCue: 'Pow! Slow-motion superheroes!' },
  { id: 'incline', name: 'Sofa push-up', slot: 'push', at: ['home'], knee: 2, reps: [6, 15], prop: 'sofa', views: ['side', 'top'],
    cue: 'Hands on the sofa, chest down towards it, push away.', watch: 'Push the sofa against a wall first. Legs and body in one line.' },
  { id: 'press', name: 'Shoulder press machine', slot: 'push', at: ['gym'], knee: 2, reps: [8, 12], kg: 10, kit: true, prop: 'press', views: ['front', 'side'],
    cue: 'Press to the sky, lower slowly.', watch: 'Ribs down. Don\'t lean back like a rock star.' },
  { id: 'benchpress', pair: true, name: 'Dumbbell bench press', slot: 'push', at: ['gym'], knee: 2, reps: [8, 14], kg: 8, kit: true, prop: 'flat', views: ['side', 'feet', 'top'],
    cue: 'Feet flat, shoulder blades tucked. Down slow, up strong.', watch: 'Wrists over elbows, and elbows not flared wide.' },
  { id: 'wall', name: 'Wall push-up', slot: 'push', at: ['girls'], knee: 2, reps: [10, 20], prop: 'wall', views: ['side', 'back'],
    cue: 'Lean in, push away. The wall is not judging you.', watch: 'Your body moves as one piece.', kids: 'Push the house', kidsCue: 'Everybody push! Did it move?' },

  // core
  { id: 'deadbug', name: 'Dead bug', slot: 'core', at: ['gym', 'home', 'girls'], knee: 2, reps: [8, 16], prop: 'mat', views: ['side', 'top'],
    cue: 'Reach one arm back and the opposite leg out, then swap. Each reach is one rep.', watch: 'Lower back stays on the floor. Smaller reaches are fine.', kids: 'Upside-down beetle', kidsCue: 'Oh no! A beetle on its back! Wiggle wiggle!' },
  { id: 'plank', name: 'Plank', slot: 'core', at: ['gym', 'home', 'girls'], knee: 1, reps: [12, 18], hold: true, prop: 'mat', views: ['side', 'top'],
    cue: 'Hold it. Breathe. Swearing counts as breathing.', watch: 'Elbows under shoulders, hips level.', kids: 'The drawbridge', kidsCue: 'Papa is a drawbridge. Drive a toy car underneath!' },
  { id: 'carry', pair: true, name: 'Farmer carry', slot: 'core', at: ['gym'], knee: 1, reps: [10, 18], hold: true, kg: 12, kit: true, prop: 'dumbbells', loop: true, views: ['front', 'side'],
    cue: 'Two heavy things, walk tall. Basically grocery day.', watch: 'Shoulders level, small steps.' },

  { id: 'breathe', name: 'Slow breathing', slot: 'cool', at: [], knee: 2, loop: true, prop: 'chair', views: ['front', 'side'],
    cue: 'In through the nose. Out for longer than you went in.' },
];

export const byId = Object.fromEntries(MOVES.map((m) => [m.id, m]));
