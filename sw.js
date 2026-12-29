// Service worker : le jeu marche hors ligne et démarre tout de suite.
// - Code et données : tout est téléchargé d'un bloc à l'installation d'une version, puis servi depuis l'appareil, sans
//   attendre le réseau. Une nouvelle version se prépare en tâche de fond ; la page propose de l'installer (src/maj.js).
// - Modèles 3D, three.js, images (assets/, vendor/, icons/) : gardés d'une version à l'autre. Si l'un change, augmenter CACHE_LOURD.
// VERSION et la liste sont écrites par outils/precharger.mjs.
const VERSION = '1.16.0';
const CACHE = 'mesure-empire-v' + VERSION;
const CACHE_LOURD = 'mesure-empire-lourd-v1';
const LOURD = /\/(assets|vendor|icons)\//;
const FICHIERS = ["./","VERSION","manifest.webmanifest","data/amenagements.json","data/anecdotes.json","data/appelsOffres.json","data/ateliers.json","data/bureau.json","data/chapitres.json","data/clients.json","data/concurrents.json","data/defis.json","data/drone.json","data/empire.json","data/envies.json","data/evenements.json","data/guide.json","data/histoire.ink","data/histoire.json","data/icones.json","data/interieurs.json","data/metiers.json","data/monde.json","data/nouveautes.json","data/objectifs.json","data/paris.json","data/pieces.json","data/regions.json","data/reglages.json","data/scenes.json","data/taches.json","data/talents.json","data/techniciens.json","data/terrains.json","data/textes.json","data/traits.json","data/vie.json","data/ville.json","data/visites.json","src/data.js","src/logic/amenagements.js","src/logic/ateliers.js","src/logic/bureau.js","src/logic/cle.js","src/logic/drone.js","src/logic/empire.js","src/logic/envies.js","src/logic/guide.js","src/logic/jeu.js","src/logic/monde.js","src/logic/paris.js","src/logic/regles.js","src/logic/renommee.js","src/logic/sauvegarde.js","src/logic/style.js","src/logic/terrains.js","src/logic/vie.js","src/logic/visite.js","src/logic/voisins.js","src/main.js","src/maj.js","src/scene/agence.js","src/scene/alentours.js","src/scene/allure.js","src/scene/ambiance.js","src/scene/amenagements.js","src/scene/assets.js","src/scene/ateliers.js","src/scene/chantier.js","src/scene/controles.js","src/scene/eau.js","src/scene/embellie.js","src/scene/empire.js","src/scene/foule.js","src/scene/fumee.js","src/scene/fusion.js","src/scene/habillage.js","src/scene/interieur.js","src/scene/matiere.js","src/scene/mobilier.js","src/scene/monde.js","src/scene/moteur.js","src/scene/projets.js","src/scene/quartiers.js","src/scene/rayons.js","src/scene/reperes.js","src/scene/scenario.js","src/scene/surprises.js","src/scene/terrains.js","src/scene/terrasse.js","src/scene/trafic.js","src/scene/vegetation.js","src/scene/vehicules.js","src/scene/vie.js","src/scene/ville.js","src/son.js","src/ui/amenagements.js","src/ui/ateliers.js","src/ui/bureau.js","src/ui/drone.js","src/ui/effets.js","src/ui/empire.js","src/ui/guide.js","src/ui/icones.js","src/ui/interface.js","src/ui/logo.js","src/ui/monde.js","src/ui/pages.js","src/ui/paris.js","src/ui/pictos.js","src/ui/recit.js","src/ui/style.css","src/ui/style.js","src/ui/surplace.js","src/ui/terrains.js","src/ui/theme-jeu.css","src/ui/theme-pro.css","src/ui/vie.js","src/ui/visite.js","src/ui/vitrine.js","src/ui/voisins.js"];

self.addEventListener('install', (e) => e.waitUntil((async () => {
  // « ?v= » : jamais une ancienne copie d'un serveur intermédiaire. Une version incomplète n'est pas installée.
  const prendre = async (f) => { const r = await fetch(f + '?v=' + VERSION, { cache: 'no-cache' }); if (!r.ok) throw new Error(f); return r; };
  if ((await (await prendre('VERSION')).text()).trim() !== VERSION) throw new Error('mise en ligne en cours');
  const cache = await caches.open(CACHE);
  await Promise.all(FICHIERS.map(async (f) => cache.put(f, await prendre(f))));
})()));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE && k !== CACHE_LOURD) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', (e) => {
  if (e.data === 'version' && e.ports[0]) e.ports[0].postMessage(VERSION);
  if (e.data === 'passe') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || url.searchParams.has('reseau')) return;
  e.respondWith((async () => {
    const lourd = LOURD.test(url.pathname), cache = await caches.open(lourd ? CACHE_LOURD : CACHE);
    const deja = await cache.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    if (deja) return deja;
    const r = await fetch(e.request);
    if (lourd && r.ok) cache.put(e.request, r.clone());
    return r;
  })());
});
