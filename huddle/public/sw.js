// Huddle service worker: makes the app installable and shows a friendly page
// when the server can't be reached. Always tries the network first, so updates
// copied to the server show up on the next launch.
const CACHE = 'huddle-v10';
// The page itself isn't cached: it sits behind sign-in, so it always comes from the server
const SHELL = ['/style.css', '/app.js', '/manifest.webmanifest', '/icons/icon-192.png', '/offline.html'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  // Live traffic is never cached: signaling, API calls, uploads
  if (req.method !== 'GET' || url.origin !== location.origin ||
      url.pathname.startsWith('/socket.io') || url.pathname.startsWith('/api/') ||
      url.pathname.startsWith('/auth/')) return;

  // Shared images never change, so serve them from cache once seen
  if (url.pathname.startsWith('/uploads/')) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }

  // Everything else: network first, fall back to cache, then the offline page
  e.respondWith(
    fetch(req).then(res => {
      if (res.ok && SHELL.includes(url.pathname)) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('/offline.html');
      return Response.error();
    })
  );
});
