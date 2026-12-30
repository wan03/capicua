// Keeps the whole game on the phone, so bot matches work with no network.
// FILES and VERSION are filled in at build time.
const VERSION = '__VERSION__';
const FILES = __FILES__;

/** Remembers the last few paintings, so a chosen table stays painted with no network. */
async function keepPainting(request, response) {
  const c = await caches.open('mesas');
  await c.put(request, response);
  const kept = await c.keys();
  await Promise.all(kept.slice(0, -10).map((k) => c.delete(k)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('capicua-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/ws')) return;
  if (e.request.mode === 'navigate') {
    // Prefer the network so updates arrive; fall back to the copy on the phone.
    e.respondWith(fetch(e.request).then((r) => (r.ok ? r : Promise.reject(r))).catch(() => caches.match('/')));
  } else {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((r) => {
      if (r.ok && url.pathname.endsWith('.webp')) e.waitUntil(keepPainting(e.request, r.clone()));
      return r;
    })));
  }
});
