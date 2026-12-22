// Règles de calcul pures (aucun accès au navigateur) : testables avec node.
// Tous les chiffres viennent de /data (reglages.json, clients.json…).

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Générateur pseudo-aléatoire reproductible (mulberry32). La graine vit dans la sauvegarde.
export function aleatoire(etat) {
  etat.graine = (etat.graine + 0x6D2B79F5) | 0;
  let t = etat.graine;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function niveauDevis(R, id) { return R.devis.niveaux.find((n) => n.id === id); }

export function prixDevis(R, client, niveauId) {
  return Math.round(client.prix * niveauDevis(R, niveauId).prixRelatif / 10) * 10;
}

// Chance que le client signe : base du niveau + priorité du client + étoiles + difficulté.
export function chanceDevis(R, client, niveauId, reputation, difficulte = 'normal') {
  const n = niveauDevis(R, niveauId);
  const bonusPrio = (R.devis.bonusPriorite[client.priorite] || {})[niveauId] || 0;
  const bonusRep = (reputation - 1) * R.devis.bonusParEtoileReputation;
  const bonusDiff = (R.difficulte[difficulte] || R.difficulte.normal).chanceBonus;
  return clamp(n.chanceBase + bonusPrio + bonusRep + bonusDiff, R.devis.chanceMin, R.devis.chanceMax);
}

// Ce que coûte une mission : repas/déplacement le jour J, puis le laboratoire.
export function coutsMission(R, client, nbTechniciens = 1) {
  const labo = R.couts.labo[client.metier] || R.couts.labo.vlep;
  const prelevements = client.prelevements || 1;
  return {
    deplacement: R.couts.deplacementRepasParTechnicienJour * nbTechniciens * (client.jours || 1),
    labo: labo.parPrelevement ? labo.parPrelevement * prelevements : labo.parCampagne
  };
}

export function secondesParJourDeJeu(R) { return R.temps.minutesReellesParJourDeJeu * 60; }

export function delaiPaiementSecondes(R, client, tutoriel) {
  if (tutoriel) return R.tutoriel.delaiPaiementSecondes;
  const m = R.paiement.minutesReelles?.[client.type];
  if (m != null) return m * 60;
  const jours = R.paiement.delaisJours[client.type] ?? 45;
  return jours * secondesParJourDeJeu(R);
}

export function dureeMissionSecondes(R, client, tutoriel) {
  return tutoriel ? R.tutoriel.dureeMissionSecondes : R.mission.dureeSecondesParDefaut * (client.jours || 1);
}
export function dureeLaboSecondes(R, tutoriel) { return tutoriel ? R.tutoriel.dureeLaboSecondes : R.mission.dureeLaboSecondes; }

const JOURS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const SAISONS = ['hiver', 'hiver', 'printemps', 'printemps', 'printemps', 'ete', 'ete', 'ete', 'automne', 'automne', 'automne', 'hiver'];
export const NOMS_SAISONS = { hiver: 'Hiver', printemps: 'Printemps', ete: 'Été', automne: 'Automne' };

// Date de jeu à partir des secondes réelles jouées (t).
export function dateDeJeu(R, t) {
  const d0 = R.depart.date;
  const minutesJeu = t * (24 * 60) / secondesParJourDeJeu(R);
  const d = new Date(Date.UTC(d0.annee, d0.mois - 1, d0.jour, d0.heure, d0.minute) + minutesJeu * 60000);
  const mois = d.getUTCMonth();
  return {
    jour: d.getUTCDate(), mois: mois + 1, annee: d.getUTCFullYear(), heure: d.getUTCHours(), minute: d.getUTCMinutes(),
    jourSemaine: JOURS[d.getUTCDay()], nomMois: MOIS[mois], saison: SAISONS[mois],
    texte: `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[mois]}`,
    heureTexte: `${d.getUTCHours()} h ${String(d.getUTCMinutes()).padStart(2, '0')}`
  };
}

// Temps réel (1.0) : la date du jeu est celle du téléphone.
export function dateReelle(ms) {
  const d = new Date(ms), mois = d.getMonth();
  return {
    jour: d.getDate(), mois: mois + 1, annee: d.getFullYear(), heure: d.getHours(), minute: d.getMinutes(),
    jourSemaine: JOURS[d.getDay()], nomMois: MOIS[mois], saison: SAISONS[mois],
    texte: `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[mois]}`,
    heureTexte: `${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`
  };
}
// Numéro du jour (heure locale) : les défis et le bilan changent à minuit.
export function jourReel(ms) { return Math.floor((ms - new Date(ms).getTimezoneOffset() * 60000) / 86400000); }
// Durée lisible à partir de secondes réelles : « 40 s », « 25 min », « 2 h 30 », « 3 j ».
export function dureeTexte(s) {
  s = Math.max(0, Math.round(s));
  if (s < 60) return s + ' s';
  if (s < 3600) return Math.ceil(s / 60) + ' min';
  if (s < 48 * 3600) { const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); if (h >= 10) return (m >= 30 ? h + 1 : h) + ' h'; return m ? `${h} h ${String(m).padStart(2, '0')}` : h + ' h'; }
  return Math.round(s / 86400) + ' j';
}

export function formatArgent(n) {
  const s = Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (n < 0 ? '−' : '') + s;
}
