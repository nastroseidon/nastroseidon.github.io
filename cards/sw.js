// Service worker for /cards: caches the app shell so games open offline and
// the site can be installed as a standalone app. Bump CACHE when shipping changes.
const CACHE = 'cards-v30';
const SHELL = [
  '/cards/',
  '/cards/shared/cards.css',
  '/cards/shared/cards.js',
  '/cards/craps/',
  '/cards/showdown-holdem/',
  '/cards/blackjack/',
  '/cards/poker/',
  '/cards/roulette/',
  '/cards/shuffleboard/',
  '/cards/shared/slots-logic.js',
  '/cards/shared/slots-ui.js',
  '/cards/shared/slot-icons.js',
  '/cards/slots/ember-lanes/',
  '/cards/slots/jade-relay/',
  '/cards/slots/coin-vault/',
  '/cards/slots/lantern-charms/',
  '/cards/slots/gust-garden/',
  '/cards/slots/savanna-respin/',
  '/cards/slots/bison-relay/',
  '/cards/slots/haunt-relay/',
  '/cards/manifest.webmanifest',
  '/cards/icons/icon-192.png',
  '/cards/icons/icon-512.png',
  '/cards/icons/icon-maskable-512.png',
  '/cards/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith('/cards/')) return;

  // Network first for pages (so updates show up), cache fallback when offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/cards/')))
    );
    return;
  }

  // Network first for everything else too, so fixes reach visitors right away;
  // the cache is only used when offline.
  event.respondWith(
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone()));
      return res;
    }).catch(() => caches.match(req))
  );
});
