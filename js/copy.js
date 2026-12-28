// Every word the app says. [spicy|mild] switches with "small ears nearby".
let mild = false;
const names = { big: 'Big One', little: 'Little One' };
export const configure = (s) => { mild = !!s.mild; Object.assign(names, s.names); };
export const say = (s, forceMild = false) => s
  .replace(/\[([^|\]]*)\|([^\]]*)\]/g, (_, a, b) => (mild || forceMild ? b : a))
  .replace(/\{(\w+)\}/g, (_, k) => names[k] ?? '');

export const INSTRUMENT = {
  drums: 'Drums', bass: 'Bass', keys: 'Keys', guitar: 'Guitar', horns: 'Horns', choir: 'Choir', lead: 'Lead synth',
};
export const JOINED = {
  drums: 'Drums are in!', bass: 'Bass is in. Filthy.', keys: 'Keys are in!', guitar: 'Guitar is in!',
  horns: 'Horns! We have horns!', choir: 'There is a choir now!', lead: 'Lead synth. Absolute cinema.',
};
export const HALFWAY = ['Halfway. Looking [bloody|very] good.', 'Halfway there.', 'Half done. The belly is nervous.'];
export const SWITCH = 'Switch sides.';
export const LAST = ['Last one!', 'Last one. Make it [fucking count|count]!', 'Final rep. Sell the ending.'];
export const SET_DONE = ['Nice.', '[Hell yes|Oh yes].', 'Clean.', 'That was a real one.', '[Holy shit|Holy moly], look at you.', 'Tidy work.'];
export const REST = [
  'Shake it out. Sip some water.', 'Long breath out. Longer than that.', 'Nobody on Slack has done this today.',
  'The couch has filed a missing person report.', 'You are the core maintainer of you.', 'Your future knees just sent a thank-you card.',
  '{little} thinks you can lift a house. Close enough.', '{big} is going to brag about this at school.',
  'Resting is part of the song. Ask any drummer.', 'This is your brain logging off. [Bloody|Really] lovely.',
];
export const KIDS_REST = ['Quick! Everybody wiggle!', 'High fives all round!', 'Who can roar the loudest?', 'Water break! Slurp like an elephant!', '{little} picks the next silly face!', '{big}, how many was that?'];
export const COOL = 'Sit down. Breathe with the circle.';
export const END = ['Thank you, goodnight!', 'You legend. [Go home.|Go home.]', 'That is a wrap!'];

export const SONGS = {
  bridge: ['Bridge Over Troubled Glutes', 'Under The Bridge (Is A Yoga Mat)', 'Glutes Don\'t Lie'],
  hinge: ['Car Door Bum Ballad', 'Romanian Rhapsody', 'Unhinged'],
  clam: ['Clam Jam', 'Happy As', 'Shell Yeah'],
  sidelift: ['Leg It (Sideways)', 'Side B', 'Lift Me Up Before You Go'],
  legraise: ['Raise Your Leg Not Your Voice', 'Quad God', 'Straight Up'],
  legcurl: ['Curl Jam', 'Hamstring Theory', 'Heel Yeah'],
  wallsit: ['Sitting On Nothing', 'Wall Flower Power', 'Invisible Chair'],
  goblet: ['Goblet Of Fire (In My Legs)', 'Cup And Quad', 'Hug It Out'],
  legext: ['Extended Play', 'Half Way Is All The Way', 'Quad Bless'],
  boxsquat: ['Sit Happens', 'Squat Are You Doing', 'Box Of Pain'],
  calf: ['Calf Way There', 'Holy Cow', 'Tippy Toes Forever'],
  pulldown: ['Pull Request Approved', 'Lat Night Feelings', 'Pulldown Showdown'],
  dbrow: ['Row Rage', 'Merrily Merrily Merrily', 'Row Your Own Dad'],
  wallangel: ['Angel Of The North Wall', 'Hark The Tired Angels', 'Winging It'],
  floorpull: ['Lat Night Feelings (Floor Mix)', 'Down To Earth', 'Swimming In The Living Room'],
  superman: ['Cape Optional', 'Airport Security', 'Floor Pilot'],
  pushup: ['Push It Real Good-ish', 'Force Push', 'Down And Up With It'],
  pike: ['Bum To The Sky', 'Downward Dad', 'Pike A Rolling Stone'],
  benchpress: ['Benched', 'Chest Of Drawers', 'Off My Chest'],
  incline: ['Pushing Forty', 'Push To Main', 'Bench Warmers'],
  press: ['Press Release', 'Shoulder To Cry On', 'Hot Off The Press'],
  wall: ['Another Push At The Wall', 'Load-Bearing Dad', 'Wall Street'],
  punch: ['Calendar Invite (Declined)', 'Pow Pow Papa', 'Slow-Mo Hero'],
  deadbug: ['Dead Bug Society', 'Debugging Myself', 'It\'s Not A Bug'],
  plank: ['I Will Always Plank You', 'Plank And File', 'Hold The Line'],
  carry: ['Carry On My Wayward Dad', 'One Trip Only', 'Grocery Day'],
};
export const REMIX = ['', '', '', ' (Live Downstairs)', ' (Extended Belly Mix)', ' (Acoustic)', ' (Deluxe)', ' (Remastered)', ' (feat. {little})', ' (feat. {big})'];

// Fame only ever goes up.
export const FAME = [
  [0, 'Garage band', 'Nobody has heard of you. Yet.'],
  [1, 'Living room act', 'Audience of two. They want snacks.'],
  [3, 'Neighbourhood noise', 'Someone downstairs has complained. Success.'],
  [6, 'Local legends', 'The uncle at the gym nodded at you.'],
  [12, 'On tour', 'Your towel has its own security.'],
  [20, 'Festival headliners', 'The belly has retired to a farm upstate. Mostly.'],
  [35, 'Stadium gods', 'They wave tiny phone lights when you calf raise.'],
];
export const fame = (gigs) => FAME.filter(([n]) => gigs >= n).at(-1);
export const nextFame = (gigs) => FAME.find(([n]) => gigs < n);

export function welcome(gigs, days, thisWeek) {
  if (!gigs) return 'One rep is one bar of music. Do a workout, walk out with a song.';
  if (days === 0) return 'Two gigs in one day? [Calm the fuck down.|Easy, tiger.] Or do a short one.';
  if (thisWeek >= 2) return `${thisWeek} gigs this week. That's the goal met. The rest is encore.`;
  if (days > 10) return 'The band took a hiatus. All the great ones do. Reunion gig?';
  return thisWeek ? 'One gig down this week. One more and you\'ve hit the goal.' : 'Fresh week. Two gigs is the goal. Even short ones count.';
}
