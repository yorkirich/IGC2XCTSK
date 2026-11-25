// __BUILD__ is replaced with the git commit SHA by the GitHub deploy workflow,
// so every deploy gets a new cache and installed copies pick up the update.
const cacheName = 'igc-__BUILD__';
const assets = ['./', './index.html', './manifest.json', './IGC2XCTSK.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)));
  self.skipWaiting();
});

// Remove caches from previous deploys.
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== cacheName).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;

  // Pages: network first so online users always get the latest version,
  // falling back to the cached copy when offline.
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then(res => {
          const copy = res.clone();
          caches.open(cacheName).then(cache => cache.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Everything else: cache first.
  e.respondWith(caches.match(e.request).then(res => res || fetch(e.request)));
});
