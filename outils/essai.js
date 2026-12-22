// Aide aux essais dans le navigateur : const e = await import('/outils/essai.js'); await e.partie({ missions: 8, argent: 90000 });
const p = (ms) => new Promise((r) => setTimeout(r, ms));
export async function frais() { for (const u of performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\/(src|data)\//.test(n))) await fetch(u, { cache: 'reload' }); await fetch('/', { cache: 'reload' }); }
export async function partie({ missions = 8, argent = 90000, quartier = false } = {}) {
  const j = window.__jeu; j.e.scenesVues = j.D.scenes.scenes.map((s) => s.id); j.e.invit = { type: 'x', le: Date.now() + 9e9 };
  const b = document.querySelector('.depart .b-jaune'); if (b) { b.click(); await p(2200); }
  if (window.__ui.recit) window.__ui.recit.jouer = () => false; // pas d'histoire pendant les essais
  j.passerTutoriel(); j.e.stats.missions = missions; const m = j.e.stats.missions; j.e.stats.missions = 999; j.e.argent = 9e6; const rep = j.e.reputation; j.e.reputation = 5; for (const q of quartier ? j.D.ville.quartiers || [] : []) j.ouvrirQuartier(q.id); j.e.stats.missions = m; j.e.reputation = rep; if (quartier) for (const c of Object.values(j.chantiersE())) c.fin = j.e.t; j.e.argent = argent; // tous les quartiers ouverts
  for (let i = 0; i < 6; i++) { await p(500); [...document.querySelectorAll('button')].find((x) => /^Passer/.test(x.textContent.trim()) && x.getBoundingClientRect().height)?.click(); }
}
// Une mission en cours chez ce client.
export function mission(client) {
  const j = window.__jeu, c = j.client(client), o = j.prochainClient; j.e.affaires = []; j.prochainClient = () => c; j.nouvelAppel(); j.prochainClient = o;
  const a = j.affairesActives()[0]; Object.assign(a, { etape: 'aPlanifier', niveau: 'normal', prix: 3000 }); j.lancerMission(a.id); if (a.etape !== 'mission') Object.assign(a, { etape: 'mission', debutMission: j.e.t, fin: j.e.t + 90, techniciens: [] }); return a;
}
export async function atelier(client, gens) {
  const j = window.__jeu, u = window.__ui, a = mission(client), th = j.themeAtelier(j.client(client)), D = j.D.ateliers.themes[th]; a.atelierVu = true;
  j.e.atelier = { affaire: a.id, theme: th, gens: gens || D.personnes.slice(0, 3).map((x) => x.id), etat: 'pret' }; await u.entrerAtelier(); await p(2300); return th;
}
