// Offline support: the gym is in a basement.
// Bump VERSION whenever a file changes, and phones pick up the new app on the next launch.
const VERSION = 'dad-band-11';
const FILES = [
  './', 'manifest.webmanifest', 'css/app.css',
  'js/main.js', 'js/moves.js', 'js/plan.js', 'js/progress.js', 'js/session.js', 'js/music.js', 'js/draw.js', 'js/figure.js', 'js/poses.js', 'js/coach.js', 'js/cover.js', 'js/copy.js', 'js/store.js', 'js/sync.js', 'js/account.js',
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
