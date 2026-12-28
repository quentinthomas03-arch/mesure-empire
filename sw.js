// Service worker : le jeu marche hors ligne et démarre vite.
// - Modèles 3D, bibliothèque three.js, images (assets/, vendor/, icons/) : gardés sur l'appareil
//   (cache d'abord). Ils ne changent presque jamais : si l'un d'eux change, augmenter CACHE_LOURD.
// - Code et données : réseau d'abord (pour recevoir les mises à jour), le cache si le réseau manque
//   ou tarde plus de 3 s.
const CACHE = 'mesure-empire-v100';
const CACHE_LOURD = 'mesure-empire-lourd-v1';
const LOURD = /\/(assets|vendor|icons)\//;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE && k !== CACHE_LOURD) await caches.delete(k);
  await self.clients.claim();
})()));

const delai = (ms) => new Promise((_, non) => setTimeout(() => non(new Error('lent')), ms));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (LOURD.test(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE_LOURD);
      const deja = await cache.match(e.request, { ignoreSearch: true });
      if (deja) return deja;
      const r = await fetch(e.request);
      if (r.ok) cache.put(e.request, r.clone());
      return r;
    })());
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const reseau = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) cache.put(e.request, r.clone()); return r; });
    try {
      // VERSION sert à détecter les mises à jour : toujours le réseau quand il répond.
      return await (url.pathname.endsWith('/VERSION') ? reseau : Promise.race([reseau, delai(3000)]));
    } catch {
      return (await cache.match(e.request, { ignoreSearch: true })) || reseau.catch(() => Response.error());
    }
  })());
});
