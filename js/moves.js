// Every exercise the band knows.
//
// knee: the worst knee day the move is still offered on. 0 good days only, 1 grumbly, 2 angry.
// a / b: where the joints are at the bottom and top of a rep, in dad-sized units.
//        (0,0) is the floor under the hips, up is negative, he faces right.
// hold: counted in seconds, not reps. kit: needs setting up, so the app waits for you.

const stand = { hip: [0, -39], neck: [1, -69], head: [3, -83], fa: [-4, -2], fb: [6, -2], ha: [-3, -40], hb: [6, -40] };
const lie = { hip: [0, -8], neck: [-29, -7], head: [-43, -9], fa: [27, -3], fb: [27, -3], ha: [-2, -3], hb: [-2, -3], elbow: 1 };
const seat = { hip: [0, -25], neck: [-1, -55], head: [1, -69], fa: [19, -2], fb: [23, -2], ha: [9, -58], hb: [11, -56] };
const on = (base, ...over) => Object.assign({}, base, ...over);

const tabletop = on(lie, { fa: [20, -28], fb: [20, -28], ha: [-27, -39], hb: [-27, -39] });
const bent = { hip: [-12, -37], neck: [14, -54], head: [27, -60], fa: [-14, -2], fb: [-4, -2], ha: [28, -27], hb: [13, -21] };
const bench = { hip: [0, -29], neck: [-29, -28], head: [-43, -30], fa: [21, -2], fb: [23, -2], ha: [-20, -40], hb: [-18, -40] };
const prone = { hip: [0, -14], neck: [28, -14], head: [42, -17], fa: [-39, -4], fb: [-38, -4], ha: [58, -11], hb: [60, -11] };
const plank = { hip: [-2, -17], neck: [27, -22], head: [41, -25], fa: [-40, -4], fb: [-39, -4], ha: [38, -4], hb: [40, -4], elbow: 1 };

export const MOVES = [
  // warm-ups
  { id: 'bike', name: 'Easy bike', slot: 'warm', at: ['gym'], knee: 1, kit: true, prop: 'bike', loop: 'bike', a: stand, b: stand,
    cue: 'Seat high, resistance low. Your knee should barely notice.' },
  { id: 'march', name: 'Slow march', slot: 'warm', at: ['home', 'girls'], knee: 1, loop: 'march', a: stand, b: stand,
    cue: 'March on the spot, only as high as feels nice. Swing the arms.', kids: 'Elephant march', kidsCue: 'Big slow stomps. Trunks up!' },
  { id: 'rolls', name: 'Shoulder rolls', slot: 'warm', at: ['gym', 'home', 'girls'], knee: 2,
    a: on(stand, { neck: [1, -67], head: [6, -80], ha: [2, -38], hb: [8, -38] }), b: on(stand, { neck: [-1, -72], head: [-1, -87], ha: [-6, -44], hb: [-2, -44] }),
    cue: 'Big slow circles. Unclench the jaw. No, really.', kids: 'Sleepy bears', kidsCue: 'Roll those big bear shoulders awake.' },

  // hips: the kneecap's best friends
  { id: 'bridge', name: 'Glute bridge', slot: 'hip', at: ['home', 'girls'], knee: 1, reps: [10, 20], prop: 'mat',
    a: lie, b: on(lie, { hip: [3, -24] }),
    cue: 'Heels down, squeeze at the top.', kids: 'The tunnel', kidsCue: 'Papa is a tunnel. Crawl under when he goes up!' },
  { id: 'hinge', name: 'Dumbbell deadlift', slot: 'hip', at: ['gym'], knee: 1, reps: [8, 14], kg: 8, kit: true, prop: 'dumbbells',
    a: on(stand, { ha: [6, -38], hb: [9, -38] }), b: { hip: [-10, -37], neck: [16, -57], head: [28, -65], fa: [-4, -2], fb: [6, -2], ha: [14, -25], hb: [17, -24] },
    cue: 'Soft knees. Push your bum back like you are closing a car door.' },
  { id: 'legcurl', name: 'Hamstring curl machine', slot: 'hip', at: ['gym'], knee: 1, reps: [8, 14], kg: 15, kit: true, prop: 'legs',
    a: on(seat, { ha: [3, -24], hb: [6, -23], ka: [18, -25], kb: [19, -25], fa: [36, -17], fb: [38, -17] }), b: on(seat, { ha: [3, -24], hb: [6, -23], ka: [18, -25], kb: [19, -25], fa: [12, -8], fb: [14, -8] }),
    cue: 'Pull the heels under you, then let go slowly. Start light.' },
  { id: 'clam', name: 'Clamshell', slot: 'hip', at: ['home'], knee: 1, reps: [12, 20], sides: true, prop: 'mat',
    a: on(lie, { fa: [25, -5], fb: [25, -5], ka: [17, -12], kb: [18, -7], hb: [-12, -12] }), b: on(lie, { fa: [25, -5], fb: [25, -5], ka: [13, -29], kb: [18, -7], hb: [-12, -12] }),
    cue: 'On your side, feet together, open the top knee. Swap sides halfway.' },
  { id: 'sidelift', name: 'Side leg lift', slot: 'hip', at: ['gym', 'home'], knee: 2, reps: [10, 20], sides: true, prop: 'mat',
    a: on(lie, { fa: [39, -4], fb: [39, -8], hb: [-12, -12] }), b: on(lie, { fa: [39, -4], fb: [31, -33], hb: [-12, -12] }),
    cue: 'On your side, top leg long, lift slow. Swap sides halfway.' },

  // quads, shallow angles only
  { id: 'legraise', name: 'Straight leg raise', slot: 'quad', at: ['gym', 'home'], knee: 1, reps: [10, 20], sides: true, prop: 'mat',
    a: on(lie, { fa: [24, -3], fb: [39, -5] }), b: on(lie, { fa: [24, -3], fb: [29, -36] }),
    cue: 'Lock the knee, lift slow. Swap legs halfway.' },
  { id: 'boxsquat', name: 'High box squat', slot: 'quad', at: ['home'], knee: 0, reps: [8, 15], kit: true, prop: 'box',
    a: on(stand, { ha: [22, -62], hb: [24, -61] }), b: { hip: [-13, -29], neck: [3, -57], head: [9, -70], fa: [-4, -2], fb: [6, -2], ha: [30, -58], hb: [32, -57] },
    cue: 'Tall chair or stool. Tap it, stand up. Stay shallow, stay smug.' },
  { id: 'wallsit', name: 'High wall sit', slot: 'quad', at: ['home'], knee: 0, reps: [6, 16], hold: true, prop: 'backwall',
    a: { hip: [-6, -33], neck: [-8, -63], head: [-6, -77], fa: [10, -2], fb: [14, -2], ha: [8, -36], hb: [10, -35] }, b: { hip: [-6, -32], neck: [-8, -62], head: [-6, -76], fa: [10, -2], fb: [14, -2], ha: [8, -35], hb: [10, -34] },
    cue: 'Back on the wall, only a small bend. Higher is kinder to the knee.' },
  { id: 'goblet', name: 'Goblet box squat', slot: 'quad', at: ['gym'], knee: 0, reps: [8, 14], kg: 8, kit: true, prop: 'goblet',
    a: on(stand, { ha: [13, -57], hb: [15, -56] }), b: { hip: [-13, -29], neck: [3, -57], head: [9, -70], fa: [-4, -2], fb: [6, -2], ha: [18, -46], hb: [20, -45] },
    cue: 'Hug the dumbbell. Tap a high bench, stand up. Keep it shallow.' },
  { id: 'legext', name: 'Quad machine, bottom half', slot: 'quad', at: ['gym'], knee: 0, reps: [8, 14], kg: 15, kit: true, prop: 'legs',
    a: on(seat, { ha: [3, -24], hb: [6, -23], ka: [18, -25], kb: [19, -25], fa: [18, -5], fb: [20, -5] }), b: on(seat, { ha: [3, -24], hb: [6, -23], ka: [18, -25], kb: [19, -25], fa: [32, -11], fb: [34, -11] }),
    cue: 'Lift only halfway, never to straight. Light weight. Any knee pain, swap it.' },
  { id: 'calf', name: 'Calf raise', slot: 'quad', at: ['girls'], knee: 1, reps: [12, 20], tiptoe: true,
    a: on(stand, { ha: [14, -50], hb: [14, -48] }), b: { hip: [0, -46], neck: [1, -76], head: [3, -90], fa: [-4, -9], fb: [6, -9], ha: [14, -56], hb: [14, -54] },
    cue: 'Hold something. Up fast, down slow.', kids: 'Giraffes', kidsCue: 'Tippy toes! Who can reach the leaves?' },

  // pull
  { id: 'pulldown', name: 'Lat pulldown', slot: 'pull', at: ['gym'], knee: 2, reps: [8, 14], kg: 25, kit: true, prop: 'pulldown',
    a: on(seat, { ha: [7, -84], hb: [9, -83] }), b: on(seat, { neck: [-3, -55], head: [-1, -69], ha: [9, -58], hb: [11, -57] }),
    cue: 'Bar to the collarbone. Pull with the elbows.' },

  { id: 'dbrow', name: 'One-arm dumbbell row', slot: 'pull', at: ['gym'], knee: 2, reps: [8, 14], kg: 8, sides: true, kit: true, prop: 'dbrow',
    a: bent, b: on(bent, { neck: [14, -55], head: [27, -61], hb: [3, -43] }),
    cue: 'Hand on the bench, pull the elbow to your back pocket. Swap halfway.' },
  { id: 'wallangel', name: 'Wall angels', slot: 'pull', at: ['home', 'girls'], knee: 2, reps: [8, 15], prop: 'backwall',
    a: on(stand, { ha: [1, -98], hb: [4, -98] }), b: on(stand, { ha: [11, -70], hb: [13, -69] }),
    cue: 'Back flat on the wall. Slide the arms down, squeeze, slide them up.', kids: 'Snow angels', kidsCue: 'Make snow angels on the wall!' },
  { id: 'floorpull', name: 'Floor pulldown', slot: 'pull', at: ['home'], knee: 1, reps: [8, 15], prop: 'mat',
    a: on(prone, { neck: [27, -21], head: [40, -27], ha: [55, -30], hb: [58, -30] }), b: on(prone, { neck: [27, -24], head: [40, -31], ha: [33, -20], hb: [35, -19] }),
    cue: 'Face down, chest up. Drag the elbows to your ribs. Towel under the thighs.' },
  { id: 'superman', name: 'Superman', slot: 'pull', at: ['home', 'girls'], knee: 1, reps: [8, 15], prop: 'mat',
    a: { hip: [0, -14], neck: [28, -14], head: [42, -17], fa: [-39, -4], fb: [-38, -4], ha: [58, -11], hb: [60, -11] },
    b: { hip: [0, -14], neck: [27, -23], head: [40, -30], fa: [-39, -11], fb: [-38, -12], ha: [54, -36], hb: [57, -36] },
    cue: 'Face down, float the arms and chest. Folded towel under the thighs keeps the kneecaps happy.', kids: 'Airplanes', kidsCue: 'Arms out! Ready for take-off!' },

  // push
  { id: 'pushup', name: 'Push-up', slot: 'push', at: ['home'], knee: 1, reps: [5, 15], prop: 'mat',
    a: { hip: [-5, -24], neck: [22, -36], head: [35, -42], fa: [-41, -4], fb: [-40, -4], ha: [22, -4], hb: [24, -4] },
    b: { hip: [-4, -14], neck: [25, -17], head: [39, -20], fa: [-41, -4], fb: [-40, -4], ha: [22, -4], hb: [24, -4] },
    cue: 'Body like a plank. Too hard? Hands on the sofa arm. Never on your knees.' },
  { id: 'pike', name: 'Pike push-up', slot: 'push', at: ['home'], knee: 2, reps: [5, 12],
    a: { hip: [-8, -41], neck: [13, -24], head: [21, -13], fa: [-22, -2], fb: [-20, -2], ha: [38, -4], hb: [40, -4] },
    b: { hip: [-6, -41], neck: [17, -22], head: [27, -14], fa: [-22, -2], fb: [-20, -2], ha: [38, -4], hb: [40, -4] },
    cue: 'Bum to the sky, lower the head a little. Hello, shoulders.' },
  { id: 'punch', name: 'Slow-mo punches', slot: 'push', at: ['home', 'girls'], knee: 2, reps: [10, 20],
    a: on(stand, { ha: [32, -64], hb: [10, -60] }), b: on(stand, { neck: [3, -69], head: [6, -83], ha: [8, -58], hb: [34, -66] }),
    cue: 'Tight fists, strong middle. Picture a calendar invite.', kids: 'Superhero punches', kidsCue: 'Pow! Slow-motion superheroes!' },
  { id: 'incline', name: 'Sofa push-up', slot: 'push', at: ['home'], knee: 2, reps: [6, 15], prop: 'bench',
    a: { hip: [-10, -31], neck: [11, -51], head: [22, -59], fa: [-34, -2], fb: [-32, -2], ha: [30, -26], hb: [32, -26] },
    b: { hip: [-6, -26], neck: [19, -40], head: [31, -46], fa: [-34, -2], fb: [-32, -2], ha: [30, -26], hb: [32, -26] },
    cue: 'Hands on the sofa arm, against a wall so it stays put. Body like a plank.' },
  { id: 'press', name: 'Shoulder press machine', slot: 'push', at: ['gym'], knee: 2, reps: [8, 12], kg: 10, kit: true, prop: 'press',
    a: on(seat, { ha: [9, -57], hb: [11, -56] }), b: on(seat, { ha: [3, -86], hb: [6, -85] }),
    cue: 'Ribs down, press to the sky. Do not lean back like a rock star.' },
  { id: 'benchpress', name: 'Dumbbell bench press', slot: 'push', at: ['gym'], knee: 2, reps: [8, 14], kg: 8, kit: true, prop: 'flat',
    a: bench, b: on(bench, { ha: [-24, -62], hb: [-22, -62] }),
    cue: 'Feet flat, shoulder blades tucked. Down slow, up strong.' },
  { id: 'wall', name: 'Wall push-up', slot: 'push', at: ['girls'], knee: 2, reps: [10, 20], prop: 'wall',
    a: { hip: [-3, -39], neck: [7, -67], head: [12, -80], fa: [-15, -2], fb: [-13, -2], ha: [38, -62], hb: [38, -60] },
    b: { hip: [4, -38], neck: [20, -64], head: [27, -76], fa: [-15, -2], fb: [-13, -2], ha: [38, -62], hb: [38, -60] },
    cue: 'Elbows at 45. The wall is not judging you.', kids: 'Push the house', kidsCue: 'Everybody push! Did it move?' },

  // core
  { id: 'deadbug', name: 'Dead bug', slot: 'core', at: ['gym', 'home', 'girls'], knee: 2, reps: [8, 16], prop: 'mat',
    a: tabletop, b: on(tabletop, { fa: [38, -10], hb: [-58, -18] }),
    cue: 'Low back glued down. You maintain this core SDK too.', kids: 'Upside-down beetle', kidsCue: 'Oh no! A beetle on its back! Wiggle wiggle!' },
  { id: 'plank', name: 'Plank', slot: 'core', at: ['gym', 'home', 'girls'], knee: 1, reps: [8, 18], hold: true, prop: 'mat', a: plank, b: on(plank, { hip: [-2, -19] }),
    cue: 'Elbows under shoulders. Breathe. Swearing counts as breathing.', kids: 'The drawbridge', kidsCue: 'Papa is a bridge. Crawl under before it shuts!' },
  { id: 'carry', name: 'Farmer carry', slot: 'core', at: ['gym'], knee: 1, reps: [10, 18], hold: true, kg: 12, kit: true, prop: 'dumbbells', loop: 'walk', a: stand, b: stand,
    cue: 'Two heavy things, walk tall. Basically grocery day.' },

  { id: 'breathe', name: 'Slow breathing', slot: 'cool', at: [], knee: 2, loop: 'breathe', a: stand, b: stand,
    cue: 'In through the nose. Out for longer than you went in.' },
];

export const byId = Object.fromEntries(MOVES.map((m) => [m.id, m]));
