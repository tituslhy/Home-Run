// Offline support: the gym is in a basement.
// Bump the version whenever a file changes: here, in index.html and in package.json. A phone fetches the new app
// the next time it is opened, and shows it the time after that.
const VERSION = 'dad-band-0.1.8';
const FILES = [
  './', 'manifest.webmanifest', 'css/app.css',
  'js/main.js', 'js/moves.js', 'js/plan.js', 'js/progress.js', 'js/session.js', 'js/music.js', 'js/draw.js', 'js/figure.js', 'js/poses.js', 'js/coach.js', 'js/cover.js', 'js/copy.js', 'js/store.js', 'js/sync.js', 'js/account.js', 'js/nudges.js',
  'vendor/supabase-2.121.0.js',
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
  'The band is warming up. No rush.',
  'Got 8 minutes today? Lovely. If not, that\'s fine too.',
  'The dumbbells say hi. They\'re not mad.',
  'Your spot on stage is still yours.',
  'Tired? A short, gentle one still counts. So does a nap.',
  'The room kept your heat. Pop in whenever you like.',
];
self.addEventListener('push', (e) => {
  const body = NUDGES[Math.floor(Date.now() / 6048e5) % NUDGES.length]; // a different one each week
  e.waitUntil(self.registration.showNotification('Dad Band', { body, icon: 'icons/icon-192.png', tag: 'nudge' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(([open]) => (open ? open.focus() : self.clients.openWindow('./'))));
});
