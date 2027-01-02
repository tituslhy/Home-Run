// Every word the app says. [spicy|mild] switches with "small ears nearby".
let mild = false;
const names = { big: 'Big One', little: 'Little One' };
export const configure = (s) => { mild = !!s.mild; Object.assign(names, s.names); };
export const say = (s, forceMild = false) => s
  .replace(/\[([^[|\]]*)\|([^[\]]*)\]/g, (_, a, b) => (mild || forceMild ? b : a))
  .replace(/\{(\w+)\}/g, (_, k) => names[k] ?? '');

export const INSTRUMENT = {
  drums: 'Drums', bass: 'Bass', keys: 'Keys', guitar: 'Guitar', horns: 'Horns', choir: 'Choir', lead: 'Lead synth',
};
export const JOINED = {
  drums: 'Drums are in!', bass: 'Bass is in. Filthy.', keys: 'Keys are in!', guitar: 'Guitar is in!',
  horns: 'Horns! We have horns!', choir: 'There is a choir now!', lead: 'Lead synth. Absolute cinema.',
};
// Clip IDs travel with their captions so one random choice drives both.
// Lines with a language switch have a separate clean recording.
export function spoken([key, words], forceMild = false) {
  const clean = (mild || forceMild) && words.includes('[');
  return { key: clean ? key + 'Clean' : key, text: say(words, forceMild) };
}
export const HALFWAY = [['looking', 'Halfway. Looking [bloody|very] good.'], ['half', 'Halfway there.'], ['half2', 'Half done. Strong work.']];
export const SWITCH = 'Switch sides. Take your time.';
export const LAST = [['last', 'Last one!'], ['makeIt', 'Last one. Make it [fucking count|count]!'], ['final', 'Final rep. Sell the ending.']];
export const SET_DONE = [
  ['nice', 'Nice.'], ['yes', '[Hell yes|Oh yes].'], ['clean', 'Clean.'],
  ['real', 'That was a real one.'], ['wow', '[Holy shit|Holy moly], look at you.'], ['tidy', 'Tidy work.'],
];
export const REST = [
  ['rest', 'Shake it out. Sip some water.'], ['breath', 'Long breath out. Longer than that.'],
  ['slack', 'Nobody on Slack has done this today.'], ['mail', 'That meeting could have been an email. Not your workout.'],
  [null, 'That meeting could have been an email. This could not.'],
  [null, '{little} thinks you can lift a house. Close enough.'],
  ['maintainer', 'You are the core maintainer of you.'], ['knees', 'Your future knees just sent a thank-you card.'],
  ['house', '[Damn, you|You] just nailed it! {little} thinks you can lift a house. Sounds about right.'],
  ['school', '{big} is going to brag about this at school.'], ['rest2', 'Resting is part of the song. Ask any drummer.'],
  ['logoff', 'This is your brain logging off. [Bloody|Really] lovely.'],
];
export const KIDS_REST = [
  ['wiggle', 'Quick! Everybody wiggle!'], ['five', 'High fives all round!'], ['roar', 'Who can roar the loudest?'],
  ['water', 'Water break! Slurp like an elephant!'], ['silly', '{little} picks the next silly face!'], ['count', '{big}, how many was that?'],
];
export const COOL = 'Sit on a chair, or lie with your legs long. Breathe with the circle.';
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
  curl: ['Curl Up And Try', 'Sun\'s Out', 'Two Tickets'],
  skull: ['Mind Your Head', 'Straighten Up', 'Skull And Phones'],
  closepush: ['Close To You', 'Elbow Room', 'Don\'t Stand So Close To Me'],
  bagcurl: ['Bag For Life', 'Back To School', 'It\'s In The Bag'],
  tricepwall: ['Off The Wall', 'Stuck Door Stomp', 'Leaning In'],
  fly: ['Fly Me To The Gym', 'Free Hugs', 'Big Hug Energy'],
  squeeze: ['Tight Squeeze', 'Main Squeeze', 'Under Pressure (Literally)'],
  latraise: ['Scarecrow Shuffle', 'Wingspan', 'Raise You Two'],
  revfly: ['Fly Away Dad', 'Bow And Arrow', 'Reverse Pigeon'],
  bagpress: ['Overhead Luggage', 'Cabin Baggage', 'Lift-Off'],
  circles: ['Going In Circles', 'Helicopter Parent', 'You Spin Me'],
  bagrow: ['Row, Row, Row Your Bag', 'Baggage Reclaim', 'Pull Yourself Together'],
  crunch: ['Crunch Time', 'Number Cruncher', 'Peekaboo Blues'],
  seatwist: ['Twist And Shout Less', 'Plot Twist', 'Up The Creek'],
};
// Walks and bike rides. He watches YouTube on the bike when the gym is packed, and walks after dinner.
export const OUTINGS = {
  walk: { type: 'The Encore', titles: ['Walk This Way Home', 'Stairway To Leftovers', 'These Shoes Were Made For Digesting', 'Once More Round The Block', 'Strolling Stones', 'Dessert Had It Coming', 'Another One Bites The Crust'] },
  bike: { type: 'On Tour', titles: ['World Tour Of One Spot', 'Born To Be Mild', 'Every Machine Was Taken', 'Skip Ad In Five Kilometres', 'Like, Subscribe And Pedal', 'Bohemian Cyclody', 'Autoplay All Night Long'] },
};
export const REMIX = ['', '', '', ' (Live Downstairs)', ' (Extended Mix)', ' (Acoustic)', ' (Deluxe)', ' (Remastered)', ' (feat. {little})', ' (feat. {big})'];

// A nudge, never a shove: no guilt, no streaks, and doing nothing today is always a fine answer.
export function nudge({ days, legs, outing }) {
  if (days === 0 && outing) return 'Lovely. That counts. A short gig would fit on top, and so would the sofa.';
  if (days === 0) return 'That\'s today done. Feet up.';
  if (days <= 3 && legs) return 'Legs still sore? Work on something else, or rest. Both count as looking after yourself.';
  if (days === 1) return 'A day off is part of the song.';
  if (days <= 3) return 'Fancy a short one? If not, the room stays warm.';
  if (days <= 6) return 'If today has 8 minutes in it, lovely. If not, no stress.';
  if (days <= 13) return 'Life gets busy. One short gig is plenty when you\'re ready.';
  return 'Good to see you. The room kept your heat, so start small.';
}

// One a day, above the big button. Cheeky, on your side, and true whether or not you play today.
export const QUOTES = [
  'Feeling like [shit|rubbish] at work? Push-ups never schedule a follow-up meeting.',
  'You don\'t have to feel like it. You just have to find your shoes.',
  'Eight minutes. You\'ve waited longer for a build to finish.',
  'Nobody ever finished a gig and said, "I wish I\'d answered more email."',
  'Strong enough to carry both girls and the shopping. That\'s the whole dream.',
  'Slow progress is still progress. Ask any kettle.',
  'The dumbbells don\'t care what your boss said.',
  'You\'re not behind. You\'re warming up.',
  'Bad day? Pick up something heavy. Put it down. Feel oddly better.',
  'Rest is not quitting. Even rock stars sleep on the bus.',
  'You are somebody\'s idea of the strongest person in the world. Two somebodies, actually.',
  'Small gigs fill big stadiums.',
  'Be the dad who gets off the floor without making the noise.',
  'Some days you bring the thunder. Some days you bring a light drizzle. Both water the plants.',
  'Done badly still counts. The band has never once checked.',
  'You\'ve survived every Monday so far. Perfect record.',
  'Today\'s plan: be slightly harder to knock over.',
  'Your back called. It likes where this is going.',
  'Motivation is late again. Start without it.',
  'You make this headband look [bloody|really] good.',
  'Whatever today was, you still showed up for it. That\'s a rep.',
];
/** The same line all day, then the next one, so none comes back for three weeks. */
export const quote = (now = new Date(), forceMild = false) => say(QUOTES[Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 864e5) % QUOTES.length], forceMild);

// What the room feels like. Water is heating long before it boils.
const MOODS = [
  [20, 'Every boil starts at room temperature.'],
  [20.1, 'Looks the same from outside. It isn\'t.'],
  [36, 'Warm to the touch. That\'s all you.'],
  [52, 'No bubbles yet. Still [bloody|really] hot in here.'],
  [72, 'Tiny bubbles. The windows are fogging up.'],
  [88, 'One good shove from boiling.'],
  [100, 'Boiling. They\'re dancing on the chairs.'],
];
export const mood = (r) => (r.venue && r.degrees < 24 ? `${r.soldOut.at(-1)}: sold out for good. New room, same fire.` : MOODS.filter(([d]) => r.degrees >= d).at(-1)[1]);
