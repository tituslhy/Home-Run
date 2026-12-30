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
export const HALFWAY = ['Halfway. Looking [bloody|very] good.', 'Halfway there.', 'Half done. Strong work.'];
export const SWITCH = 'Switch sides. Take your time.';
export const LAST = ['Last one!', 'Last one. Make it [fucking count|count]!', 'Final rep. Sell the ending.'];
export const SET_DONE = ['Nice.', '[Hell yes|Oh yes].', 'Clean.', 'That was a real one.', '[Holy shit|Holy moly], look at you.', 'Tidy work.'];
export const REST = [
  'Shake it out. Sip some water.', 'Long breath out. Longer than that.', 'Nobody on Slack has done this today.',
  'That meeting could have been an email. This could not.', 'You are the core maintainer of you.', 'Your future knees just sent a thank-you card.',
  '{little} thinks you can lift a house. Close enough.', '{big} is going to brag about this at school.',
  'Resting is part of the song. Ask any drummer.', 'This is your brain logging off. [Bloody|Really] lovely.',
];
export const KIDS_REST = ['Quick! Everybody wiggle!', 'High fives all round!', 'Who can roar the loudest?', 'Water break! Slurp like an elephant!', '{little} picks the next silly face!', '{big}, how many was that?'];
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
export const REMIX = ['', '', '', ' (Live Downstairs)', ' (Extended Mix)', ' (Acoustic)', ' (Deluxe)', ' (Remastered)', ' (feat. {little})', ' (feat. {big})'];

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
