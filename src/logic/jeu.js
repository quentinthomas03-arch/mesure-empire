// Moteur de jeu : état, boucle client → devis → mission → labo → rapport → paiement.
// Pur JavaScript, sans navigateur : il tourne aussi dans les tests (node).
import * as R from './regles.js';

export const VERSION_SAUVEGARDE = 1;

// Étapes d'une affaire, dans l'ordre.
export const ETAPES = ['appel', 'reponse', 'aPlanifier', 'mission', 'labo', 'rapport', 'redaction', 'attentePaiement', 'aEncaisser', 'fini', 'perdu'];

export function nouvelEtat(D, options = {}) {
  const dep = D.reglages.depart;
  return {
    version: VERSION_SAUVEGARDE,
    graine: options.graine ?? 20271004,
    t: 0,                         // secondes réelles jouées (horloge du jeu)
    argent: dep.argent,
    reputation: dep.reputation,
    moral: dep.moral,
    difficulte: options.difficulte || 'normal',
    metier: dep.metier,
    local: dep.local,
    pompes: dep.pompesPretes,
    drapeaux: {},                 // décisions et étapes du tutoriel
    affaires: [],
    prochainAppel: 8,             // le premier appel arrive juste après le mot de Gérard
    indexClient: 0,
    coffre: 0,                    // gains de l'absence, en attente de « Récolter »
    encaissements: [],            // { t, montant } pour le revenu par minute
    stats: { devis: 0, devisGagnes: 0, missions: 0, chiffre: 0, depenses: 0 },
    derniereVisite: null,
    numeroAffaire: 0
  };
}

export class Jeu {
  constructor(D, etat = null) {
    this.D = D; this.R = D.reglages;
    this.e = etat || nouvelEtat(D);
    this.ecouteurs = new Map();
    this.absence = false;
  }

  on(nom, f) { if (!this.ecouteurs.has(nom)) this.ecouteurs.set(nom, []); this.ecouteurs.get(nom).push(f); }
  emettre(nom, donnees) { for (const f of this.ecouteurs.get(nom) || []) f(donnees); for (const f of this.ecouteurs.get('*') || []) f(nom, donnees); }

  get tutoriel() { return !this.e.drapeaux.tutorielFini; }
  client(id) { return this.D.clients.clients.find((c) => c.id === id); }
  affaire(id) { return this.e.affaires.find((a) => a.id === id); }
  affairesActives() { return this.e.affaires.filter((a) => a.etape !== 'fini' && a.etape !== 'perdu'); }
  hasard() { return R.aleatoire(this.e); }
  date() { return R.dateDeJeu(this.R, this.e.t); }

  depenser(montant, motif) {
    this.e.argent -= montant; this.e.stats.depenses += montant;
    this.emettre('argent', { delta: -montant, motif });
  }

  // Le technicien et la voiture sont-ils libres ? (un seul technicien au début)
  equipeLibre() { return !this.e.affaires.some((a) => a.etape === 'mission'); }

  // ---------- Avance du temps ----------
  tick(dt) {
    const e = this.e;
    e.t += dt;
    if (e.t >= e.prochainAppel && e.prochainAppel >= 0) this.nouvelAppel();
    for (const a of e.affaires) {
      if (a.fin == null || e.t < a.fin) continue;
      a.fin = null;
      if (a.etape === 'reponse') this.reponseClient(a);
      else if (a.etape === 'mission') this.finMission(a);
      else if (a.etape === 'labo') { a.etape = 'rapport'; this.emettre('resultatsLabo', a); }
      else if (a.etape === 'redaction') this.rapportEnvoye(a);
      else if (a.etape === 'attentePaiement') this.paiementRecu(a);
    }
  }

  // ---------- Étapes ----------
  prochainClient() {
    const ordre = this.D.clients.ordreVille1;
    const dispo = new Set(this.D.metiers.metiers.filter((m) => m.disponible).map((m) => m.id));
    const actifs = new Set(this.affairesActives().map((a) => a.client));
    for (let k = 0; k < ordre.length; k++) {
      const id = ordre[(this.e.indexClient + k) % ordre.length];
      const c = this.client(id);
      if (c && dispo.has(c.metier) && !actifs.has(id)) { this.e.indexClient += k + 1; return c; }
    }
    return null;
  }

  nouvelAppel() {
    this.e.prochainAppel = -1;
    const c = this.prochainClient();
    if (!c) { this.planifierAppel(); return; }
    const a = { id: 'A' + (++this.e.numeroAffaire), client: c.id, etape: 'appel', debut: this.e.t, fin: null, niveau: null, prix: 0, style: null };
    this.e.affaires.push(a);
    this.emettre('appel', a);
  }

  planifierAppel() {
    const [a, b] = this.tutoriel ? [8, 8] : [60, 150];
    this.e.prochainAppel = this.e.t + a + this.hasard() * (b - a);
  }

  envoyerDevis(id, niveau) {
    const a = this.affaire(id); if (!a || a.etape !== 'appel') return false;
    const c = this.client(a.client);
    a.niveau = niveau; a.prix = R.prixDevis(this.R, c, niveau);
    a.chance = R.chanceDevis(this.R, c, niveau, this.e.reputation, this.e.difficulte);
    a.etape = 'reponse'; a.fin = this.e.t + this.R.devis.reponseClientSecondes;
    this.e.stats.devis++;
    this.emettre('devisEnvoye', a);
    return true;
  }

  reponseClient(a) {
    const toujours = this.tutoriel && this.R.tutoriel.premierDevisToujoursAccepte && !this.e.drapeaux.premierDevis;
    this.e.drapeaux.premierDevis = true;
    if (toujours || this.hasard() < a.chance) {
      a.etape = 'aPlanifier'; this.e.stats.devisGagnes++;
      // Prix bas : le client s'en souviendra (drapeau lu par les prochaines négociations).
      if (a.niveau === 'bas') this.e.drapeaux['prixBas_' + a.client] = true;
      this.emettre('devisAccepte', a);
    } else {
      a.etape = 'perdu';
      this.emettre('devisRefuse', a);
      this.planifierAppel();
    }
  }

  peutLancer(id) {
    const a = this.affaire(id);
    return !!a && a.etape === 'aPlanifier' && this.equipeLibre() && this.e.pompes >= 2;
  }

  lancerMission(id) {
    if (!this.peutLancer(id)) return false;
    const a = this.affaire(id); const c = this.client(a.client);
    const couts = R.coutsMission(this.R, c, 1);
    this.depenser(couts.deplacement, 'Déplacement et repas');
    a.etape = 'mission'; a.debutMission = this.e.t;
    a.duree = R.dureeMissionSecondes(this.R, c, this.tutoriel);
    a.fin = this.e.t + a.duree;
    this.emettre('missionLancee', a);
    return true;
  }

  finMission(a) {
    const c = this.client(a.client);
    this.depenser(R.coutsMission(this.R, c, 1).labo, 'Laboratoire');
    this.e.stats.missions++;
    a.etape = 'labo'; a.duree = R.dureeLaboSecondes(this.R, this.tutoriel); a.fin = this.e.t + a.duree;
    this.emettre('missionFinie', a);
  }

  rediger(id, style) {
    const a = this.affaire(id); if (!a || a.etape !== 'rapport') return false;
    const s = this.R.rapport.styles.find((x) => x.id === style); if (!s) return false;
    a.style = style; a.etape = 'redaction'; a.duree = s.dureeSecondes; a.fin = this.e.t + s.dureeSecondes;
    this.emettre('redaction', a);
    return true;
  }

  rapportEnvoye(a) {
    const s = this.R.rapport.styles.find((x) => x.id === a.style);
    const etoiles = this.D.techniciens.joueur.etoiles;
    const gain = s.reputation + this.R.etoiles[etoiles].reputationParMission;
    this.e.reputation = Math.min(5, Math.round((this.e.reputation + gain) * 100) / 100);
    a.etape = 'attentePaiement'; a.duree = R.delaiPaiementSecondes(this.R, this.client(a.client), this.tutoriel); a.fin = this.e.t + a.duree;
    this.emettre('rapportEnvoye', { affaire: a, reputation: gain });
  }

  paiementRecu(a) {
    a.etape = 'aEncaisser';
    if (this.absence) { this.encaisser(a.id); return; }
    this.emettre('paiement', a);
  }

  encaisser(id) {
    const a = this.affaire(id); if (!a || a.etape !== 'aEncaisser') return 0;
    a.etape = 'fini';
    if (this.absence) this.e.coffre += a.prix; else this.e.argent += a.prix;
    this.e.stats.chiffre += a.prix;
    this.e.encaissements.push({ t: this.e.t, montant: a.prix });
    if (this.e.encaissements.length > 50) this.e.encaissements.shift();
    const premier = this.tutoriel;
    this.e.drapeaux.tutorielFini = true;
    this.planifierAppel();
    this.emettre('encaisse', { affaire: a, premier, montant: a.prix });
    return a.prix;
  }

  // Revenu moyen par minute réelle sur la dernière heure (affiché en vert à côté de l'argent).
  revenuParMinute() {
    const t0 = this.e.t - 3600;
    const s = this.e.encaissements.filter((x) => x.t >= t0).reduce((m, x) => m + x.montant, 0);
    return Math.round(s / 60);
  }

  // ---------- Absence ----------
  // Fait avancer le jeu du temps passé hors de l'appli (plafonné), les paiements vont au coffre.
  simulerAbsence(secondes) {
    const max = this.R.temps.gainsHorsLigneMaxHeures * 3600;
    const s = Math.max(0, Math.min(secondes, max));
    this.absence = true;
    const avant = this.e.coffre;
    let reste = s;
    while (reste > 0) { const pas = Math.min(5, reste); this.tick(pas); reste -= pas; }
    this.absence = false;
    return { secondes: s, gain: this.e.coffre - avant };
  }

  recolter() { const g = this.e.coffre; this.e.argent += g; this.e.coffre = 0; this.emettre('argent', { delta: g, motif: 'Coffre' }); return g; }

  // ---------- Aide « Que faire maintenant ? » ----------
  prochaineAction() {
    const A = this.affairesActives();
    const prio = ['aEncaisser', 'appel', 'rapport', 'aPlanifier', 'redaction', 'mission', 'labo', 'reponse', 'attentePaiement'];
    for (const etape of prio) {
      const a = A.find((x) => x.etape === etape);
      if (a) return { etape, affaire: a };
    }
    return { etape: 'rien', affaire: null };
  }
}
