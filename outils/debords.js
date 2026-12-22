// Recense les écrans plus hauts que la place disponible. Console du jeu en local :
//   const d = await import('/outils/debords.js'); await d.mesurer() → [écran, nombre de pages, hauteur du contenu / hauteur visible]
export async function mesurer(detail = false) {
  Storage.prototype.setItem = () => {}; const w = (ms) => new Promise((r) => setTimeout(r, ms)), U = window.__ui, J = window.__jeu, L = [];
  document.querySelector('.depart .b-jaune')?.click(); await w(900); J.passerTutoriel(); J.verifierScenes = () => {}; J.chapitreAJouer = () => null; Object.assign(J.e, { argent: 9e6 }); J.e.stats.missions = Math.max(60, J.e.stats.missions || 0); if (J.e.reputation !== undefined) J.e.reputation = 4.5;
  const V = {
    objectifs: () => U.ouvrirObjectifs(), charges: () => U.ouvrirCharges(), parts: () => U.ouvrirParts(), jaunes: () => U.ouvrirJaunes(), offensive: () => U.ouvrirOffensive(), missions: () => U.ouvrirMissions('liste'), planning: () => U.ouvrirPlanningEquipe(),
    ...Object.fromEntries(['taches', 'equipe', 'ameliorer', 'demarcher', 'style'].map((k) => ['agence ' + k, () => U.ouvrirAgence(k, true)])), voisins: () => U.ouvrirVoisins(),
    demandes: () => U.ouvrirDemandes(), stats: () => U.ouvrirStats(), marche: () => U.ouvrirMarche(), regions: () => U.ouvrirRegions(), lexique: () => U.ouvrirLexique(), reglages: () => U.ouvrirReglages(), collection: () => U.ouvrirCollection(), classement: () => U.ouvrirClassement(), garage: () => U.ouvrirGarage(), souvenirs: () => U.ouvrirSouvenirs(), ao: () => U.ouvrirAO(), quartier: () => U.ouvrirQuartier('ouest'),
    nouveautes: () => U.montrerNouveautes(U.version), pointJour: () => U.montrerPointJour(), bilan: () => U.montrerBilan(), absence: () => U.montrerAbsence(30000, 4000, {}), concours: () => U.montrerConcours(), defi: () => U.montrerDefi(), coup: () => U.montrerCoup(), depart: () => U.montrerDepart(() => {}), finale: () => U.montrerBilanFinal()
  };
  const devis = () => { J.e.affaires = J.e.affaires.filter((a) => a.etat !== 'appel'); J.creerAppel && J.creerAppel(); const a = J.e.affaires.find((x) => x.etat === 'appel'); if (!a) throw 'pas d’appel'; U.ouvrirDevis(a); };
  V.devis = devis;
  for (const k in V) {
    try { U.fermerFeuille(); U.modale.innerHTML = ''; U.modale.classList.remove('vu'); await V[k](); } catch (e) { L.push([k, 'non ouvert', String(e).slice(0, 60)]); continue; } await w(450);
    const m = document.querySelector('.modale-fond.vu .modale') || document.querySelector('.feuille.ouverte .f-corps'); if (!m) { L.push([k, 'rien']); continue; }
    const f = m.classList.contains('f-corps'), n = f && U.pages ? U.pages.coupes.length : 1, r = f ? 1 : m.scrollHeight / m.clientHeight;
    if (detail || n > 1 || r > 1.01) L.push([k, n, m.scrollHeight + '/' + (f ? m.parentElement : m).clientHeight, f && n > 1 ? U.pages.coupes.map(([a, b]) => Math.round(b - a)).join(' ') : '']);
  }
  U.fermerFeuille(); U.modale.classList.remove('vu'); document.querySelector('.installation')?.remove(); return L;
}
