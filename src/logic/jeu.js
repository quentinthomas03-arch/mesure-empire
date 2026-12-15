// Moteur de jeu : état, boucle client → devis → mission → labo → rapport → paiement,
// équipe, véhicules, petites tâches et gains de l'agence.
// Pur JavaScript, sans navigateur : il tourne aussi dans les tests (node).
import * as R from './regles.js';

export const VERSION_SAUVEGARDE = 2;

// Étapes d'une affaire, dans l'ordre.
export const ETAPES = ['appel', 'reponse', 'aPlanifier', 'mission', 'labo', 'rapport', 'redaction', 'attentePaiement', 'aEncaisser', 'fini', 'perdu'];
const ACTIVES = (a) => a.etape !== 'fini' && a.etape !== 'perdu';

export function nouvelEtat(D, options = {}) {
  const dep = D.reglages.depart;
  const j = D.techniciens.joueur;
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
    region: D.regions.regionDepart,
    ville: null,
    nomEntreprise: null,
    pompes: dep.pompesPretes,
    vehicules: dep.vehicules || 1,
    equipe: [{ id: j.id, prenom: j.prenom, etoiles: j.etoiles, traits: j.traits, modele: j.modele, joueur: true }],
    drapeaux: {},                 // décisions et étapes du tutoriel
    affaires: [],
    prochainAppel: 6,             // le premier appel arrive juste après le mot de Gérard
    indexClient: 0,
    coffre: 0,                    // gains de l'absence, en attente de « Récolter »
    caisseAgence: 0,              // petites prestations accumulées (bulle sur l'agence)
    clientsFideles: [],           // { client, prix } : clients servis, ils rapportent un peu chaque minute
    taches: {},                   // id -> { fin, etat: 'enCours' | 'finie', pret }
    jour: 0,                      // dernier jour de jeu où les charges ont été prélevées
    encaissements: [],            // { t, montant } pour le revenu par minute
    stats: { devis: 0, devisGagnes: 0, missions: 0, chiffre: 0, depenses: 0, charges: 0 },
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
  affairesActives() { return this.e.affaires.filter(ACTIVES); }
  hasard() { return R.aleatoire(this.e); }
  date() { return R.dateDeJeu(this.R, this.e.t); }

  depenser(montant, motif) {
    this.e.argent -= montant; this.e.stats.depenses += montant;
    this.emettre('argent', { delta: -montant, motif });
  }

  // ---------- Départ ----------
  choisirDepart({ region, ville, nomEntreprise, difficulte }) {
    Object.assign(this.e, { region, ville, nomEntreprise, difficulte: difficulte || this.e.difficulte });
    this.e.drapeaux.departChoisi = true;
    this.emettre('depart', this.e);
  }

  // ---------- Ressources ----------
  enMission() { return this.e.affaires.filter((a) => a.etape === 'mission'); }
  techniciensLibres() { const pris = new Set(this.enMission().map((a) => a.tech)); return this.e.equipe.filter((t) => !pris.has(t.id)); }
  vehiculesLibres() { return this.e.vehicules - this.enMission().length; }
  pompesLibres() { return this.e.pompes - 2 * this.enMission().length; }
  equipeLibre() { return this.techniciensLibres().length > 0; }

  // ---------- Avance du temps ----------
  tick(dt) {
    const e = this.e;
    e.t += dt;
    if (e.prochainAppel >= 0 && e.t >= e.prochainAppel) this.nouvelAppel();
    for (const a of e.affaires) {
      if (a.fin == null || e.t < a.fin) continue;
      a.fin = null;
      if (a.etape === 'reponse') this.reponseClient(a);
      else if (a.etape === 'mission') this.finMission(a);
      else if (a.etape === 'labo') { a.etape = 'rapport'; this.emettre('resultatsLabo', a); }
      else if (a.etape === 'redaction') this.rapportEnvoye(a);
      else if (a.etape === 'attentePaiement') this.paiementRecu(a);
    }
    // Petites tâches terminées.
    for (const [id, s] of Object.entries(e.taches)) if (s.etat === 'enCours' && e.t >= s.fin) { s.etat = 'finie'; if (this.absence) this.recolterTache(id); else this.emettre('tacheFinie', id); }
    // Prestations de l'agence : un peu d'argent chaque seconde.
    const P = this.R.prestations;
    const parSec = this.revenuPassifParMinute() / 60;
    if (this.absence) e.coffre += parSec * dt;
    else {
      const avant = e.caisseAgence;
      e.caisseAgence = Math.min(this.revenuPassifParMinute() * P.plafondMinutes, e.caisseAgence + parSec * dt);
      const seuil = this.seuilBulleAgence();
      if (avant < seuil && e.caisseAgence >= seuil) this.emettre('caisseAgence', e.caisseAgence);
    }
    // Charges du jour : loyer, véhicules, salaires.
    const jour = Math.floor(e.t / R.secondesParJourDeJeu(this.R));
    if (jour > e.jour) { for (let j = e.jour; j < jour; j++) this.prelever(); e.jour = jour; }
  }

  chargesParJour() {
    const C = this.R.couts, n = this.R.charges.joursParMois;
    const loyer = C.loyerMensuel[this.e.local] || 0;
    const vehicules = (C.vehiculeMensuel.voiture_service || 0) * this.e.vehicules;
    const salaires = this.e.equipe.filter((t) => !t.joueur).reduce((s, t) => s + (this.R.salaires.technicien[t.etoiles] || 0), 0);
    return Math.round((loyer + vehicules + salaires) / n);
  }
  prelever() {
    const c = this.chargesParJour();
    this.e.stats.charges += c;
    if (this.absence) this.e.coffre -= c; // l'absence rend un gain net
    else { this.e.argent -= c; this.emettre('charges', c); }
  }

  revenuPassifParMinute() {
    const P = this.R.prestations;
    if (!this.e.drapeaux.departChoisi) return 0;
    return Math.round(P.revenuParMinute + this.e.clientsFideles.reduce((s, c) => s + c.prix * P.fideliteParMinute, 0));
  }
  seuilBulleAgence() { return this.revenuPassifParMinute() * this.R.prestations.bulleToutesLesSecondes / 60; }
  recolterAgence() {
    const g = Math.floor(this.e.caisseAgence);
    if (g <= 0) return 0;
    this.e.caisseAgence -= g; this.e.argent += g;
    this.e.encaissements.push({ t: this.e.t, montant: g });
    if (this.e.encaissements.length > 200) this.e.encaissements.shift();
    this.emettre('argent', { delta: g, motif: 'Prestations' });
    return g;
  }

  // ---------- Appels ----------
  prochainClient() {
    const ordre = this.D.clients.ordreVille1;
    const dispo = new Set(this.D.metiers.metiers.filter((m) => m.disponible).map((m) => m.id));
    const actifs = new Set(this.affairesActives().map((a) => a.client));
    // D'abord l'ordre prévu pour la ville, puis tous les autres clients du métier.
    const tous = [...ordre, ...this.D.clients.clients.map((c) => c.id).filter((id) => !ordre.includes(id))];
    for (let k = 0; k < tous.length; k++) {
      const id = tous[(this.e.indexClient + k) % tous.length];
      const c = this.client(id);
      if (c && dispo.has(c.metier) && !actifs.has(id)) { this.e.indexClient += k + 1; return c; }
    }
    return null;
  }

  nouvelAppel() {
    this.e.prochainAppel = -1;
    const enAttente = this.affairesActives().filter((a) => ['appel', 'reponse', 'aPlanifier'].includes(a.etape)).length;
    if (enAttente >= this.R.rythme.appelsSimultanesMax) { this.planifierAppel(); return; }
    const c = this.prochainClient();
    if (!c) { this.planifierAppel(); return; }
    const a = { id: 'A' + (++this.e.numeroAffaire), client: c.id, etape: 'appel', debut: this.e.t, fin: null, niveau: null, prix: 0, style: null };
    this.e.affaires.push(a);
    this.emettre('appel', a);
    if (!this.tutoriel) this.planifierAppel();
  }

  planifierAppel(delai) {
    if (this.tutoriel && delai == null) { this.e.prochainAppel = -1; return; }
    const [a, b] = this.R.rythme.appelApresTutorielSecondes;
    this.e.prochainAppel = this.e.t + (delai ?? (a + this.hasard() * (b - a)));
  }

  envoyerDevis(id, niveau) {
    const a = this.affaire(id); if (!a || a.etape !== 'appel') return false;
    const c = this.client(a.client);
    a.niveau = niveau; a.prix = R.prixDevis(this.R, c, niveau);
    a.chance = R.chanceDevis(this.R, c, niveau, this.e.reputation, this.e.difficulte);
    a.etape = 'reponse'; a.duree = this.R.devis.reponseClientSecondes; a.fin = this.e.t + a.duree;
    this.e.stats.devis++;
    this.emettre('devisEnvoye', a);
    return true;
  }

  reponseClient(a) {
    const toujours = this.tutoriel && this.R.tutoriel.premierDevisToujoursAccepte && !this.e.drapeaux.premierDevis;
    this.e.drapeaux.premierDevis = true;
    if (toujours || this.hasard() < a.chance) {
      a.etape = 'aPlanifier'; this.e.stats.devisGagnes++;
      if (a.niveau === 'bas') this.e.drapeaux['prixBas_' + a.client] = true;
      this.emettre('devisAccepte', a);
    } else {
      a.etape = 'perdu';
      this.emettre('devisRefuse', a);
    }
  }

  // ---------- Mission ----------
  manque() {
    if (!this.equipeLibre()) return 'technicien';
    if (this.vehiculesLibres() < 1) return 'vehicule';
    if (this.pompesLibres() < 2) return 'pompes';
    return null;
  }
  peutLancer(id) { const a = this.affaire(id); return !!a && a.etape === 'aPlanifier' && !this.manque(); }

  lancerMission(id, techId) {
    if (!this.peutLancer(id)) return false;
    const a = this.affaire(id); const c = this.client(a.client);
    const libres = this.techniciensLibres();
    const tech = libres.find((t) => t.id === techId) || libres[0];
    const couts = R.coutsMission(this.R, c, 1);
    this.depenser(couts.deplacement, 'Déplacement et repas');
    a.etape = 'mission'; a.tech = tech.id; a.debutMission = this.e.t;
    const vitesse = (this.R.etoiles[tech.etoiles] || {}).vitesse || 1;
    a.duree = R.dureeMissionSecondes(this.R, c, this.tutoriel) / (this.tutoriel ? 1 : vitesse);
    a.fin = this.e.t + a.duree;
    a.poses = 0; a.posesMax = c.prelevements || 2; a.prochainePose = this.e.t + 1.5;
    this.emettre('missionLancee', a);
    return true;
  }

  // Mini-jeu facultatif : poser soi-même une pompe accélère la mission.
  posePossible(a) { return a.etape === 'mission' && a.poses < a.posesMax && this.e.t >= a.prochainePose; }
  poserPompe(id) {
    const a = this.affaire(id); if (!a || !this.posePossible(a)) return false;
    const P = this.R.mission.pose;
    a.poses++; a.prochainePose = this.e.t + P.intervalleSecondes;
    a.fin = Math.max(this.e.t + 0.5, a.fin - a.duree * P.gainTempsParPose);
    this.e.reputation = Math.min(5, this.e.reputation + P.bonusReputationParPose);
    this.emettre('pose', a);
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
    const tech = this.e.equipe.find((t) => t.id === a.tech) || this.e.equipe[0];
    const gain = s.reputation + this.R.etoiles[tech.etoiles].reputationParMission;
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
    if (this.e.encaissements.length > 200) this.e.encaissements.shift();
    if (!this.e.clientsFideles.some((c) => c.client === a.client)) this.e.clientsFideles.push({ client: a.client, prix: a.prix });
    const premier = this.tutoriel;
    if (premier) { this.e.drapeaux.tutorielFini = true; this.planifierAppel(9); }
    this.emettre('encaisse', { affaire: a, premier, montant: a.prix });
    return a.prix;
  }

  // ---------- Petites tâches ----------
  etatTache(id) {
    const T = this.D.taches.taches.find((x) => x.id === id); const s = this.e.taches[id];
    if (s && s.etat === 'enCours') return { etat: 'enCours', reste: s.fin - this.e.t, duree: T.duree };
    if (s && s.etat === 'finie') return { etat: 'finie' };
    if (s && this.e.t < s.pret) return { etat: 'recharge', reste: s.pret - this.e.t };
    if (T.condition === 'attentePaiement' && !this.e.affaires.some((a) => a.etape === 'attentePaiement' && !a.relancee)) return { etat: 'impossible' };
    return { etat: 'dispo' };
  }
  lancerTache(id) {
    const T = this.D.taches.taches.find((x) => x.id === id);
    if (!T || this.etatTache(id).etat !== 'dispo') return false;
    this.e.taches[id] = { etat: 'enCours', fin: this.e.t + T.duree, pret: 0 };
    this.emettre('tacheLancee', id);
    return true;
  }
  recolterTache(id) {
    const T = this.D.taches.taches.find((x) => x.id === id); const s = this.e.taches[id];
    if (!T || !s || s.etat !== 'finie') return null;
    const f = T.effet;
    if (f.moral) this.e.moral = Math.min(100, this.e.moral + f.moral);
    if (f.argent) { this.e.argent += f.argent; this.emettre('argent', { delta: f.argent, motif: T.nom }); }
    if (f.reputation) this.e.reputation = Math.min(5, this.e.reputation + f.reputation);
    if (f.appel && !this.tutoriel) this.planifierAppel(2);
    if (f.paiementPlusTot) {
      const a = this.e.affaires.filter((x) => x.etape === 'attentePaiement' && !x.relancee).sort((x, y) => y.fin - x.fin)[0];
      if (a) { a.relancee = true; a.fin = this.e.t + (a.fin - this.e.t) * (1 - f.paiementPlusTot); }
    }
    this.e.taches[id] = { etat: 'pret', pret: this.e.t + T.recharge };
    this.emettre('tacheRecoltee', { id, tache: T });
    return T;
  }

  // ---------- Achats et recrutement ----------
  acheter(objet, n = 1) {
    const E = this.R.equipement[objet]; if (!E || n < 1) return false;
    const total = E.prix * n;
    if (this.e.argent < total) return false;
    this.depenser(total, E.nom);
    if (objet === 'pompe') this.e.pompes += n;
    if (objet === 'voiture') this.e.vehicules += n;
    this.emettre('achat', { objet, n });
    return true;
  }
  candidats() {
    const pris = new Set(this.e.equipe.map((t) => t.id));
    return this.D.techniciens.recrues.filter((r) => !pris.has(r.id)).slice(0, this.R.recrutement.candidatsVisibles);
  }
  salaire(t) { return t.joueur ? 0 : this.R.salaires.technicien[t.etoiles] || 0; }
  embaucher(id) {
    const r = this.candidats().find((x) => x.id === id); if (!r) return false;
    this.e.equipe.push({ id: r.id, prenom: r.prenom, etoiles: r.etoiles, traits: r.traits, traitVisible: r.traitVisible, modele: r.modele, phrase: r.phrase });
    this.emettre('embauche', r);
    return true;
  }

  // Revenu moyen par minute : prestations de l'agence + paiements de la dernière heure.
  revenuParMinute() {
    const t0 = this.e.t - 3600;
    const s = this.e.encaissements.filter((x) => x.t >= t0).reduce((m, x) => m + x.montant, 0);
    return Math.round(this.revenuPassifParMinute() + s / 60);
  }

  // ---------- Absence ----------
  simulerAbsence(secondes) {
    const max = this.R.temps.gainsHorsLigneMaxHeures * 3600;
    const s = Math.max(0, Math.min(secondes, max));
    this.absence = true;
    const avant = this.e.coffre;
    let reste = s;
    while (reste > 0) { const pas = Math.min(5, reste); this.tick(pas); reste -= pas; }
    this.absence = false;
    this.e.coffre = Math.round(this.e.coffre);
    return { secondes: s, gain: this.e.coffre - Math.round(avant) };
  }

  recolter() { const g = Math.round(this.e.coffre); this.e.argent += g; this.e.coffre = 0; this.emettre('argent', { delta: g, motif: 'Coffre' }); return g; }

  // ---------- Aide « Que faire maintenant ? » ----------
  prochaineAction() {
    const A = this.affairesActives();
    if (A.some((a) => a.etape === 'aEncaisser')) return { etape: 'aEncaisser', affaire: A.find((a) => a.etape === 'aEncaisser') };
    const pose = A.find((a) => this.posePossible(a));
    if (pose) return { etape: 'pose', affaire: pose };
    for (const etape of ['appel', 'rapport', 'aPlanifier']) {
      const a = A.find((x) => x.etape === etape);
      if (a && !(etape === 'aPlanifier' && this.manque())) return { etape, affaire: a };
    }
    if (this.e.caisseAgence >= this.seuilBulleAgence() && this.seuilBulleAgence() > 0) return { etape: 'caisse', affaire: null };
    const tache = this.D.taches.taches.find((T) => ['dispo', 'finie'].includes(this.etatTache(T.id).etat));
    if (tache && this.e.drapeaux.departChoisi) return { etape: 'tache', affaire: null, tache };
    for (const etape of ['aPlanifier', 'redaction', 'mission', 'labo', 'reponse', 'attentePaiement']) {
      const a = A.find((x) => x.etape === etape);
      if (a) return { etape: etape === 'aPlanifier' ? 'bloque' : etape, affaire: a };
    }
    return { etape: 'rien', affaire: null };
  }
}
