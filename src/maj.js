// Mises à jour : la version suivante se télécharge pendant qu'on joue, puis s'installe d'un geste ou au lancement suivant.
const SW = () => 'serviceWorker' in navigator && (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]sw\b/.test(location.search));
const versionDe = (w) => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = (e) => ok(e.data); w.postMessage('version', [c.port2]); setTimeout(() => ok(null), 1500); });
const basculer = (w) => new Promise((ok) => { navigator.serviceWorker.addEventListener('controllerchange', () => ok(true), { once: true }); w.postMessage('passe'); setTimeout(() => ok(false), 2500); });

// Au lancement : une version prête depuis la dernière fois s'installe avant de construire la ville. Vrai si la page se relance.
export async function installerEnAttente() {
  try {
    if (!SW() || !navigator.serviceWorker.controller || sessionStorage.getItem('me-maj')) return false;
    const r = await navigator.serviceWorker.getRegistration(); if (!r || !r.waiting) return false;
    sessionStorage.setItem('me-maj', '1'); if (!(await basculer(r.waiting))) return false;
    location.reload(); return true;
  } catch { return false; }
}

// Pendant la partie. proposer(installer) : affiche le bandeau.
export async function suivreMises(version, enregistrer, proposer) {
  if (!SW()) return; try { sessionStorage.removeItem('me-maj'); } catch { /* stockage bloqué */ }
  const r = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
  const pret = async (w) => {
    if (!navigator.serviceWorker.controller) return;
    if (await versionDe(w) === version) { w.postMessage('passe'); return; } // la page est déjà à jour : rien à relancer
    proposer(async () => { enregistrer(); await basculer(w); location.reload(); });
  };
  const suivre = (w) => w && w.addEventListener('statechange', () => { if (w.state === 'installed') pret(w); });
  if (r.waiting) pret(r.waiting); suivre(r.installing); r.addEventListener('updatefound', () => suivre(r.installing));
  // Première visite : ce qui vient d'être téléchargé (modèles, three.js) est rangé sur l'appareil, sans le redemander.
  setTimeout(async () => {
    try {
      const c = await caches.open('mesure-empire-lourd-v1'), a = new Set((await c.keys()).map((q) => q.url)), L = [...new Set(performance.getEntriesByType('resource').map((x) => x.name.split('?')[0]))].filter((u) => u.startsWith(location.origin) && /\/(assets|vendor|icons)\//.test(u) && !a.has(u));
      for (const u of L) { const q = await fetch(u); if (q.ok) await c.put(u, q); }
    } catch { /* stockage plein ou refusé */ }
  }, 6000);
  const chercher = () => r.update().catch(() => {}); setInterval(chercher, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) chercher(); });
}
