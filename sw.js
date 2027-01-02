// Offline support: the gym is in a basement.
// Bump the version whenever a file changes: here, in index.html and in package.json. A phone fetches the new app
// the next time it is opened, and shows it the time after that.
const VERSION = 'dad-band-0.1.16';
const FILES = [
  './', 'manifest.webmanifest', 'css/app.css',
  'js/main.js', 'js/calories.js', 'js/moves.js', 'js/plan.js', 'js/targets.js', 'js/progress.js', 'js/session.js', 'js/music.js', 'js/draw.js', 'js/figure.js', 'js/poses.js', 'js/coach.js', 'js/cover.js', 'js/copy.js', 'js/store.js', 'js/sync.js', 'js/account.js', 'js/nudges.js', 'js/outings.js', 'js/claude.js',
  'vendor/supabase-2.121.0.js', 'voice/coach.bin',
  'fonts/bowlby-one-latin-400-normal.woff2', 'fonts/figtree-latin-wght-normal.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('dad-band-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(async (c) => (await c.match(e.request, { ignoreSearch: true })) || fetch(e.request)));
});

// A nudge from supabase/functions/nudge. It arrives empty and the words are picked here, so nobody in between learns anything.
// No swearing: a lock screen has small ears nearby.
const NUDGES = [
  'The dumbbells have started a support group. Everyone\'s fine. They just say hi.',
  'We held band practice without you. It was mostly snacks.',
  'Breaking news: local dad still owns excellent headband. More after these 8 minutes.',
  'Knock knock. It\'s your glutes. No emergency, they just like attention.',
  'Your backpack would like to carry something other than a laptop for once.',
  'The drummer has been playing the same fill for days. Send help. Or don\'t. He\'s happy.',
  'Need 8 minutes away from the laundry? We won\'t tell anyone.',
  'The crowd is chanting your name. It\'s two small people and a giraffe, but still.',
  'Your knees have no comment at this time. Your arms, however, are available.',
  'Reminder: you have a band. Most people just have a printer that doesn\'t work.',
  'The floor called. It\'s free all day if you fancy lying on it. Planks optional.',
  'One of the dumbbells wrote you a song. It\'s a single, very heavy note.',
  'Free gig today. Dress code: whatever you\'re already wearing.',
  'Your yoga mat has been in a tight spot lately. It would love to unwind.',
  'Too tired for a gig? A nap is just training for the horizontal events.',
  'Your plank record is safe. Nobody else in the house is even trying.',
];
self.addEventListener('push', (e) => {
  const body = NUDGES[Math.floor(Date.now() / 6048e5) % NUDGES.length]; // a different one each week
  e.waitUntil(self.registration.showNotification('Dad Band', { body, icon: 'icons/icon-192.png', tag: 'nudge' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(([open]) => (open ? open.focus() : self.clients.openWindow('./'))));
});
