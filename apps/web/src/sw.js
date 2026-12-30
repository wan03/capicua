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

/**
 * For a moment after a release, some servers have the new files and others the old ones. A missing
 * file then comes back as the start page, marked as fine. Nothing is saved unless every file is the
 * right one; the browser tries again on the next visit.
 */
async function saveAll() {
  const got = await Promise.all(FILES.map(async (f) => {
    const r = await fetch(f, { cache: 'no-cache' });
    const page = (r.headers.get('content-type') ?? '').includes('text/html');
    if (!r.ok || page !== (f === '/')) throw new Error(`${f} is not ready`);
    if (page) {
      const uses = (await r.clone().text()).match(/\/assets\/[^"']+/g) ?? [];
      if (!uses.every((x) => FILES.includes(x))) throw new Error('the start page is from another version');
    }
    return [f, r];
  }));
  const c = await caches.open(VERSION);
  await Promise.all(got.map(([f, r]) => c.put(f, r)));
}

self.addEventListener('install', (e) => {
  e.waitUntil(saveAll().then(() => self.skipWaiting()));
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
      if (r.ok && url.pathname.endsWith('.webp') && r.headers.get('content-type') === 'image/webp') e.waitUntil(keepPainting(e.request, r.clone()));
      return r;
    })));
  }
});
