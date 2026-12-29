// Moteur de jeu : état, boucle client → devis → mission → labo → rapport → paiement,
// équipe, véhicules, petites tâches et gains de l'agence.
// Pur JavaScript, sans navigateur : il tourne aussi dans les tests (node).
import * as R from './regles.js';
import { Style } from './style.js';
import { Visite } from './visite.js';
import { Guide } from './guide.js';
import { Vie } from './vie.js';
import { Monde } from './monde.js';
import { Bureau } from './bureau.js';
import { Terrains } from './terrains.js';
import { Amenagements } from './amenagements.js';
import { Empire } from './empire.js';
import { Ateliers } from './ateliers.js';
import { Voisins } from './voisins.js';
import { Paris } from './paris.js';
import { Drone } from './drone.js';
import { Envies } from './envies.js';
import { Cle } from './cle.js';
import { Jury, Marche, Tresorerie, Credit, Colis } from './renommee.js';

export const VERSION_SAUVEGARDE = 5;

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
    metiers: [dep.metier],        // métiers exercés (le deuxième s'ouvre au chapitre 1)
    kitsRejets: 0,
    scene: null,                  // scène à choix en cours : { id, affaire }
    scenesVues: [],
    plusTard: [],                 // conséquences qui arrivent plus tard : { t, effets, texte }
    parts: { ...D.reglages.parts.depart },
    etalonneJusqua: 1500,         // pompes étalonnées jusqu'à cet instant
    chiffreFacture: 0,            // chiffre d'affaires déjà passé dans une facture de frais de gestion
    periodiques: {},              // scène périodique -> prochain passage   // parts de marché de la ville, en %
    scenesReport: {},             // scène reportée : id -> instant où elle peut revenir
    chapitre: 1,
    contrats: [],                 // contrats annuels payés en continu : { montant, debut, fin }
    local: dep.local,
    region: D.regions.regionDepart,
    ville: null,
    nomEntreprise: null,
    logo: null,                   // { forme, motif, fond, encre } (reglages.logo) ; null = logo de départ
    pompes: dep.pompesPretes,
    vehicules: dep.vehicules || 1,
    equipe: [{ id: j.id, prenom: j.prenom, etoiles: j.etoiles, traits: j.traits, modele: j.modele, joueur: true }],
    drapeaux: {},                 // décisions et étapes du tutoriel
    affaires: [],
    prochainAppel: 3,             // le premier appel arrive juste après le mot de Gérard
    indexClient: 0,
    coffre: 0,                    // gains de l'absence, en attente de « Récolter »
    caisseAgence: 0,              // petites prestations accumulées (bulle sur l'agence)
    clientsFideles: [],           // { client, prix } : clients servis, ils rapportent un peu chaque minute
    taches: {},                   // id -> { fin, etat: 'enCours' | 'finie', pret }
    pieces: Object.fromEntries((D.pieces?.pieces || []).map((p) => [p.id, 1])), // étoiles de chaque pièce
    objectifsFaits: [],           // objectifs dont la prime est récupérée
    boost: { fin: 0, pret: 0 },   // coup de boost doré
    jour: 0,                      // dernier jour de jeu où les charges ont été prélevées
    encaissements: [],            // { t, montant } pour le revenu par minute
    stats: { devis: 0, devisGagnes: 0, missions: 0, chiffre: 0, depenses: 0, charges: 0, poses: 0, taches: 0, retards: 0, contestations: 0, soignes: 0, relus: 0 },
    derniereVisite: null,
    numeroAffaire: 0,
    recettes: {},                 // client -> total encaissé (vue « Recettes » de la ville)
    reseau: []                    // agences déjà ouvertes avant celle-ci : { region, ville, missions }
  };
}

export class Jeu {
  constructor(D, etat = null) {
    this.D = D; this.R = D.reglages;
    this.e = etat || nouvelEtat(D);
    this.debutSession = this.e.t; // pour la moyenne du revenu par minute
    this.ecouteurs = new Map();
    this.absence = false;
    this.appliquerPrenoms();
    if (this.e.pseudo) { const t = (this.e.equipe || []).find((x) => x.joueur); if (t) t.prenom = this.e.pseudo; } // nom choisi avant la 1.5
  }
  // 1.3 : les recrues de l'histoire changent de prénom d'une agence à l'autre (techniciens.prenomsParAgence).
  appliquerPrenoms() {
    const P = this.D.techniciens.prenomsParAgence || {};
    const O = this.D._origines || (this.D._origines = { scenes: JSON.stringify(this.D.scenes), recrues: JSON.stringify(this.D.techniciens.recrues), clients: JSON.stringify(this.D.clients.clients) });
    // 1.3 : clients typiques de la région (regions.clientsLocaux).
    const reg = (this.D.regions.regions || []).find((r) => r.id === this.e.region), LOC = (reg && reg.clientsLocaux) || {};
    // 1.7 : noms de famille et de lieux de la région (regions.nomsLocaux), pour que rien ne sonne alsacien hors du Grand Est.
    const regle = (a) => new RegExp('(^|[^\\p{L}])' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\p{L}])', 'gu');
    const NOMS = Object.entries((reg && reg.nomsLocaux) || {}).map(([a, b]) => [regle(a), b]), nommer = (t) => NOMS.reduce((x, [r, b]) => x.replace(r, '$1' + b), t);
    this.D.clients.clients = JSON.parse(O.clients).map((c) => {
      const n = { ...c, ...LOC[c.id] }; for (const k of ['nom', 'contact', 'demande', 'besoin', 'caractere']) if (n[k]) n[k] = nommer(n[k]);
      if (LOC[c.id] || n.nom !== c.nom) n.local = true; if (LOC[c.id] && LOC[c.id].ref) n.refLocale = true; return n;
    });
    const n = (this.e.reseau || []).length, paires = [];
    for (const [id, l] of Object.entries(P)) if (Array.isArray(l)) paires.push([l[0], l[n % l.length]]);
    const orig = JSON.parse(O.clients); for (const c of this.D.clients.clients) if (c.local) { const o = orig.find((x) => x.id === c.id); if (o && o.nom !== c.nom) paires.push([o.nom.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), c.nom]); }
    const changer = (txt) => nommer(paires.reduce((t, [a, b]) => (a === b ? t : t.replace(new RegExp('(^|[^\\p{L}])' + a + '(?![\\p{L}])', 'gu'), '$1' + b)), txt));
    this.nomLocal = changer;
    const remplacer = (o) => { if (typeof o === 'string') return changer(o); if (Array.isArray(o)) return o.map(remplacer); if (o && typeof o === 'object') { const r = {}; for (const [k, v] of Object.entries(o)) r[k] = k === 'id' || k === 'recrue' || k === 'etoileRecrue' ? v : remplacer(v); return r; } return o; };
    this.D.scenes = remplacer(JSON.parse(O.scenes));
    this.D.techniciens.recrues = remplacer(JSON.parse(O.recrues));
    // Les autres textes qui citent un client (lieux, enquêtes, actualités, personnages) : changés sur place, depuis l'original.
    if (!O.textes) {
      const cites = [...orig.map((c) => c.nom), ...(this.D.regions.regions || []).flatMap((r) => Object.keys(r.nomsLocaux || {}))].map((a) => new RegExp(regle(a).source, 'u')); O.textes = [];
      const voir = (o) => { for (const [k, v] of Object.entries(o || {})) if (typeof v === 'string') { if (cites.some((r) => r.test(v))) O.textes.push([o, k, v]); } else if (v && typeof v === 'object') voir(v); };
      for (const o of [this.D.clients.types, this.D.clients.personnalites, (this.D.textes || {}).lieux, this.D.vie, this.D.monde, this.D.histoire]) voir(o);
    }
    for (const [o, k, v] of O.textes) o[k] = changer(v);
    this.clientsTerrains();
  }

  on(nom, f) { if (!this.ecouteurs.has(nom)) this.ecouteurs.set(nom, []); this.ecouteurs.get(nom).push(f); }
  emettre(nom, donnees) { this.noter(nom, donnees); this.suivreVisite(nom, donnees); this.suivreVie(nom, donnees); this.suivreMonde(nom, donnees); this.suivreBureau(nom, donnees); for (const f of this.ecouteurs.get(nom) || []) f(donnees); for (const f of this.ecouteurs.get('*') || []) f(nom, donnees); }

  get tutoriel() { return !this.e.drapeaux.tutorielFini; }
  // Le joueur qui connaît déjà passe le tutoriel : les appels suivants arrivent normalement.
  passerTutoriel() { if (!this.tutoriel) return; this.e.drapeaux.tutorielFini = true; this.e.drapeaux.tutoPasse = true; if (this.e.prochainAppel < 0 && !this.affairesActives().some((a) => a.etape === 'appel')) this.planifierAppel(5); }
  client(id) { return this.D.clients.clients.find((c) => c.id === id) || this.clientRase(id) || undefined; }
  affaire(id) { return this.e.affaires.find((a) => a.id === id); }
  affairesActives() { return this.e.affaires.filter(ACTIVES); }
  hasard() { return R.aleatoire(this.e); }
  moisReel() { return globalThis.__moisReel ?? new Date().getMonth() + 1; } // forçable pour les tests
  date() { const h = this.R.temps.echelle && this.horloge(); return h ? R.dateReelle(h) : R.dateDeJeu(this.R, this.e.t); }
  // Temps réel (1.0) : le moteur compte en « secondes de jeu » ; une seconde de jeu dure 'echelle' secondes réelles.
  // Le tutoriel reste rapide (échelle 1) pour voir toute la boucle en quelques minutes.
  echelle() { const k = this.R.temps.echelle; return k && !this.tutoriel ? (this.elanActif() ? this.echelleElan() : k) : 1; }
  echelleElan() { return (this.e.elan && this.e.elan.echelle) || this.R.elan.echelle; } // la toute première visite va plus vite (reglages.elan.premiere)
  // Coup d'accélérateur (reglages.elan) : à ton arrivée, le temps file pendant quelques minutes, puis reprend son rythme.
  elanActif() { const E = this.R.elan; return !!(E && E.actif && this.e.elan && this.e.t < this.e.elan.fin); }
  debutVisite() {
    const E = this.R.elan, h = this.horloge(); if (!E || !E.actif || !this.tempsReel() || !this.e.drapeaux.departChoisi || h == null || this.elanActif()) return false;
    const x = this.e.elan; if (x && h >= x.debut && h - x.debut < E.rechargeHeures * 3600000) return false;
    const P = !x && !(this.e.reseau || []).length && this.e.stats.missions <= 1 && E.premiere;
    this.e.elan = P ? { debut: h, fin: this.e.t + P.dureeSecondes, echelle: P.echelle } : { debut: h, fin: this.e.t + E.dureeSecondes }; this.emettre('elan', this.e.elan); return true;
  }
  elanProchain() { const E = this.R.elan, x = this.e.elan; return E && E.actif && x ? x.debut + E.rechargeHeures * 3600000 : null; } // heure (ms) du prochain
  // Secondes de jeu → secondes réelles à partir de maintenant (accélérateur compris), et l'inverse.
  enReel(s) {
    if (!this.tempsReel() || !this.elanActif()) return s * this.echelle();
    const r = this.e.elan.fin - this.e.t; const k = this.echelleElan(); return s <= r ? s * k : r * k + (s - r) * this.R.temps.echelle;
  }
  enJeu(s) {
    if (!this.tempsReel() || !this.elanActif()) return s / this.echelle();
    const r = this.e.elan.fin - this.e.t, k = this.echelleElan(), x = r * k; return s <= x ? s / k : r + (s - x) / this.R.temps.echelle;
  }
  tempsReel() { return !!this.R.temps.echelle && !this.tutoriel; }

  depenser(montant, motif) {
    // En ton absence, tout passe par le coffre : le bilan du retour est complet et l'argent ne baisse pas en cachette.
    if (this.absence) { montant = Math.round(montant * this.rendementAbsence()); this.e.coffre -= montant; } else this.e.argent -= montant;
    this.e.stats.depenses += montant;
    this.emettre('argent', { delta: -montant, motif });
  }

  // ---------- Identité : nom et logo de la société (gratuit, purement visuel) ----------
  nomSociete() { return this.e.nomEntreprise || this.D.textes.ui.depart.nomDefaut; }
  logo(l = this.e.logo) {
    const L = this.R.logo || {}, x = l || {}, dans = (t, v) => ((t || []).includes(v) ? v : (t || [])[0]), id = (t, v) => ((t || []).some((y) => y.id === v) ? v : ((t || [])[0] || {}).id);
    const o = { forme: id(L.formes, x.forme), motif: id(L.motifs, x.motif), fond: dans(L.fonds, x.fond), encre: dans(L.encres, x.encre) };
    if (o.fond === o.encre) o.encre = (L.encres || []).find((c) => c !== o.fond); // toujours lisible
    return o;
  }
  choisirIdentite({ nom, logo }) {
    const n = String(nom || '').trim().replace(/\s+/g, ' ').slice(0, 24); if (n) this.e.nomEntreprise = n;
    if (logo) this.e.logo = this.logo(logo);
    this.emettre('identite', { nom: this.nomSociete(), logo: this.logo() });
  }

  // ---------- Départ ----------
  choisirDepart({ region, ville, nomEntreprise, difficulte, metier, logo }) {
    Object.assign(this.e, { region, ville, nomEntreprise, difficulte: difficulte || this.e.difficulte });
    this.choisirIdentite({ nom: nomEntreprise, logo });
    this.appliquerPrenoms(); this.emettre('clientsLocaux');
    if (metier) { this.e.metier = metier; this.e.metiers = [metier]; }
    if (this.e.metier === 'rejets') {
      // Fiche : en rejets, tu démarres à deux, avec un camion et un kit rejets.
      const d = this.R.departRejets, c = this.D.techniciens.collegueRejets;
      this.e.kitsRejets = d.kitsRejets; this.e.pompes = d.pompes;
      if (!this.e.equipe.some((t) => t.id === c.id)) this.e.equipe.push({ ...c });
    }
    if (this.e.metier === 'ssp') {
      const d = this.R.departSSP || {}, c = this.D.techniciens.collegueSSP;
      this.e.pompes = d.pompes ?? this.e.pompes;
      if (c && !this.e.equipe.some((t) => t.id === c.id)) this.e.equipe.push({ ...c });
    }
    this.e.drapeaux.departChoisi = true;
    this.appliquerMecanique();
    this.initHabilitations();
    this.emettre('depart', this.e);
  }

  // ---------- Ressources ----------
  enMission() { return this.e.affaires.filter((a) => a.etape === 'mission'); }
  metierDe(a) { const c = a && this.client(a.client); return this.D.metiers.metiers.find((m) => m.id === (c ? c.metier : this.e.metier)); }
  techsDe(a) { return a.techs || (a.tech ? [a.tech] : []); }
  techniciensLibres() { const pris = new Set([...this.enMission().flatMap((a) => this.techsDe(a)), ...this.e.affaires.filter((a) => a.etape === 'redaction').flatMap((a) => [a.redacteur, a.relecteur].filter(Boolean))]); return this.e.equipe.filter((t) => !pris.has(t.id) && !(t.formationFin > this.e.t)); }
  vehiculesLibres() { return this.e.vehicules - this.enMission().length - (this.e.pannes || []).filter((p) => p.fin > this.e.t).length; }
  utilise(cle) { return this.enMission().reduce((s, a) => s + ((this.metierDe(a).materielMission || {})[cle] || 0), 0); }
  pompesLibres() { return this.e.pompes - this.utilise('pompes'); }
  kitsLibres() { return (this.e.kitsRejets || 0) - this.utilise('kitsRejets'); }
  equipeLibre() { return this.techniciensLibres().length > 0; }

  // ---------- Avance du temps ----------
  tick(dt) {
    const e = this.e;
    if (!e.drapeaux.habilitations) this.initHabilitations();
    e.t += dt;
    // Une scène à choix est ouverte : la mission concernée attend la réponse.
    if (e.scene) { const a = this.affaire(e.scene.affaire); if (a && a.fin != null) a.fin += dt; }
    this.majAtelier(dt); this.majCoup(dt); this.majDuel(); this.majPari();
    for (const p of e.plusTard.filter((x) => e.t >= x.t)) { e.plusTard.splice(e.plusTard.indexOf(p), 1); if (this.appliquer(p.effets, null) !== null) this.emettre('plusTard', p); }
    this.majParts(dt);
    if (!this.absence || this.tempsReel()) this.majOffensive(dt);
    // Coup de boost : les chronos des affaires et des petits boulots avancent plus vite.
    if (this.boostActif()) {
      const plus = dt * (this.R.boost.multiplicateur - 1);
      for (const a of e.affaires) if (a.fin != null) a.fin -= plus;
      for (const s of Object.values(e.taches)) if (s.etat === 'enCours') s.fin -= plus;
    }
    if (e.prochainAppel >= 0 && e.t >= e.prochainAppel) this.nouvelAppel();
    // Temps réel : une demande sans réponse finit chez les Jaunes (tableau des demandes).
    if (this.tempsReel()) for (const a of e.affaires) if (a.etape === 'appel' && this.expireDans(a) <= 0) { a.etape = 'perdu'; a.expire = true; this.clientPerdu(a); this.emettre('appelExpire', a); }
    if (!this.absence || this.tempsReel()) this.majAppelsOffres();
    this.majVivier();
    this.majCadres();
    this.majQuartiers();
    if (this.R.planning && !this.tutoriel) {
      const enMission = new Set(this.enMission().flatMap((a) => this.techsDe(a)));
      for (const t of e.equipe) if (!enMission.has(t.id) && t.fatigue > 0) t.fatigue = Math.max(0, t.fatigue - this.R.planning.fatigueRecupParMinute * (this.palierPiece('pause').fatigueRecup || 1) * dt / 60);
      this.libererCle(); this.lancerFiles();
    }
    for (const a of e.affaires) {
      if (a.fin == null || e.t < a.fin) continue;
      a.fin = null;
      if (a.etape === 'reponse') this.reponseClient(a);
      else if (a.etape === 'mission') this.finMission(a);
      else if (a.etape === 'labo') { a.etape = 'rapport'; this.emettre('resultatsLabo', a); }
      else if (a.etape === 'redaction') this.rapportEnvoye(a);
      else if (a.etape === 'attentePaiement') this.paiementRecu(a);
    }
    for (const t of e.equipe) if (t.formationFin && e.t >= t.formationFin) {
      t.formationFin = 0;
      if (t.diplomeEnCours) { (t.diplomes || (t.diplomes = [])).push(t.diplomeEnCours); this.emettre('diplome', { tech: t, metier: t.diplomeEnCours }); t.diplomeEnCours = null; }
      else this.gagnerEtoile(t, 'formation');
    }
    if (!this.tutoriel) this.majGerants();
    if (!e.scene && (!this.absence || this.tempsReel())) this.verifierScenes();
    if (e.scene && this.tempsReel()) this.trancherSiOublie();
    // Petites tâches terminées.
    for (const [id, s] of Object.entries(e.taches)) if (s.etat === 'enCours' && e.t >= s.fin) { s.etat = 'finie'; if (this.absence || this.tempsReel()) this.recolterTache(id); else this.emettre('tacheFinie', id); }
    // Le moral remonte doucement vers le niveau de repos.
    const repos = this.reposMoral();
    if (e.moral < repos) e.moral = Math.min(repos, e.moral + this.R.moral.remonteParMinute * dt / 60);
    // Prestations de l'agence : un peu d'argent chaque seconde.
    const P = this.R.prestations;
    const parSec = this.revenuPassifParMinute() / 60 * (this.elanActif() ? this.echelleElan() / this.R.temps.echelle : 1); // l'accélérateur fait avancer le travail, pas les rentes
    if (this.absence) e.coffre += parSec * dt * this.rendementAbsence();
    else if (this.tempsReel()) { // temps réel : les prestations tombent seules dans la caisse
      e.caisseAgence += parSec * dt;
      if (e.caisseAgence >= Math.max(1, this.seuilBulleAgence())) this.recolterAgence();
    } else {
      const avant = e.caisseAgence;
      e.caisseAgence = Math.min(this.revenuPassifParMinute() * P.plafondMinutes, e.caisseAgence + parSec * dt);
      const seuil = this.seuilBulleAgence();
      if (e.drapeaux.caisseApprise && e.caisseAgence >= seuil && seuil > 0) this.recolterAgence(); // 1.2 : appris une fois, ensuite elle se vide seule
      else if (avant < seuil && e.caisseAgence >= seuil) this.emettre('caisseAgence', e.caisseAgence);
    }
    // Charges : prélevées en continu (pas pendant le tutoriel).
    const jour = Math.floor(e.t / R.secondesParJourDeJeu(this.R)); if (jour > e.jour) e.jour = jour;
    const pas = this.R.charges.intervalleSecondes || 30;
    if (e.prochainPrelevement == null) e.prochainPrelevement = e.t + pas;
    if (this.tutoriel) e.prochainPrelevement = e.t + pas;
    else while (e.t >= e.prochainPrelevement) { this.prelever(pas); e.prochainPrelevement += pas; }
    if (!this.tutoriel && this.D.defis) this.majDefis();
    if (!this.tutoriel) { this.majEtoilesVille(); this.majSemaine(); this.majDirection(); this.majNational(); }
    // Intérimaire : il repart à la fin de son contrat (après sa mission en cours).
    for (const t of e.equipe.filter((x) => x.interim && e.t >= x.interim)) {
      if (this.enMission().some((a) => this.techsDe(a).includes(t.id)) || e.affaires.some((a) => a.redacteur === t.id || a.relecteur === t.id)) continue;
      e.equipe = e.equipe.filter((x) => x !== t); if (e.files) delete e.files[t.id]; this.emettre('interimPart', t);
    }
    if (!this.tutoriel && !this.absence) { const m = this.date().mois; if (e.moisAnnonce !== m) { if (e.moisAnnonce != null) this.emettre('saison', m); e.moisAnnonce = m; } }
    // Démissions : un technicien mécontent ou mal payé peut vouloir partir.
    if (!this.tutoriel && !this.absence) this.risqueDemission(dt);
  }

  // Plus la réputation est haute, plus elle est dure à gagner.
  freinReputation() { return Math.max(this.R.reputationGain.plancher, (5 - this.e.reputation) / 4); }

  // ---------- Local (fiche : « L'agence grandit ») ----------
  localDef(id = this.e.local) { return this.R.locaux[id] || this.R.locaux.bureau_12; }
  localSuivant() { const o = this.R.locaux.ordre; const i = o.indexOf(this.e.local); return i >= 0 && i < o.length - 1 ? o[i + 1] : null; }
  // Postes de travail : ceux du local, plus ceux qu'ajoute la pièce Bureaux (paliers).
  places() { return Math.min(this.equipeMax(), this.localDef().places + (this.palierPiece('bureaux').postes || 0)); }
  placesLibres() { return this.places() - this.e.equipe.length; }
  // Ce que débloque une pièce à son niveau : le dernier palier atteint (pieces.json → paliers).
  palierPiece(id) {
    const p = this.piece(id), n = this.niveauPiece(id); let r = {};
    for (const [k, v] of Object.entries((p && p.paliers) || {})) if (n >= Number(k)) r = { ...r, ...v };
    return r;
  }
  demenager(gratuit = false) {
    const id = this.localSuivant(); if (!id) return false;
    const L = this.localDef(id);
    if (!gratuit) { if (this.e.argent < L.prix) return false; this.depenser(L.prix, L.nom); }
    this.e.local = id;
    // Les maçons construisent les bâtiments qui vont avec le nouveau local (visible sur la carte).
    for (const b of (this.D.ville || {}).batiments || []) if (b.local === id) this.chantiersE()[b.id] = { debut: this.e.t, fin: this.e.t + ((this.D.ville.chantierLocalSecondes) || 25), local: true };
    this.e.vehicules += L.vehicules || 0; this.e.pompes += L.pompes || 0;
    this.emettre('demenagement', id);
    return true;
  }

  // Charges mensuelles détaillées (salaires chargés, loyer, véhicules, frais fixes).
  detailCharges() {
    const C = this.R.couts, K = this.R.charges;
    const gerants = ((this.R.gerants || {}).liste || []).filter((g) => (this.e.gerants || {})[g.id]).reduce((s, g) => s + g.salaireMensuel, 0);
    const salaires = Math.round((this.e.equipe.filter((t) => !t.joueur).reduce((s, t) => s + this.salaire(t), 0) + gerants) * (1 + (K.chargesSociales || 0)));
    const loyer = C.loyerMensuel[this.e.local] || 0;
    const vehicules = (C.vehiculeMensuel.voiture_service || 0) * this.e.vehicules * (this.gammeFlotte().mensuel || 1);
    const fixes = Object.values(K.fraisFixesMensuels || {}).reduce((s, x) => s + x, 0);
    const k = this.regle('charges', 1), r = (x) => Math.round(x * k);
    const d = { salaires: r(salaires), loyer: r(loyer), vehicules: r(vehicules), fixes: r(fixes) };
    return { ...d, total: d.salaires + d.loyer + d.vehicules + d.fixes };
  }
  chargesParMinute() { const K = this.R.charges; return Math.round(this.detailCharges().total / (K.joursOuvresParMois || 21) / (K.secondesParJourOuvre || 150) * 60); }
  chargesParJour() { return this.chargesParMinute(); } // ancien nom
  prelever(secondes) {
    const c = Math.round(this.chargesParMinute() * secondes / 60 * (this.absence ? this.rendementAbsence() : 1));
    this.e.stats.charges += c;
    if (this.absence) this.e.coffre = Math.max(0, this.e.coffre - c); // jeu fermé : jamais de dette, les charges ne mangent que les gains
    else { const avant = this.e.argent; this.e.argent -= c; this.emettre('charges', c); if (avant >= 0 && this.e.argent < 0) this.emettre('decouvert', this.e.argent); }
  }

  // Pièces qui rapportent (paliers) : € par minute de jeu, soit par heure réelle.
  revenuPieces() { return (this.D.pieces?.pieces || []).reduce((s, p) => s + (this.palierPiece(p.id).revenuParHeure || 0), 0); }
  revenuPassifParMinute() {
    const P = this.R.prestations;
    if (!this.e.drapeaux.departChoisi) return 0;
    const dureeContrat = (this.D.scenes.contrat?.dureeSecondes || 1800) / 60;
    const contrats = (this.e.contrats || []).filter((c) => this.e.t < c.fin).reduce((s, c) => s + c.montant / dureeContrat, 0);
    const base = P.revenuParMinute + this.e.clientsFideles.reduce((s, c) => s + c.prix * P.fideliteParMinute, 0) + contrats + this.revenuReseau() + this.revenuPieces() + this.revenuAmenagements() + this.revenuTour() + this.revenuCadres();
    return Math.round(base * (1 + this.bonus('prestations')) * (this.boostActif() ? this.R.boost.multiplicateur : 1));
  }
  seuilBulleAgence() { return this.revenuPassifParMinute() * this.R.prestations.bulleToutesLesSecondes / 60; }
  recolterAgence() {
    const g = Math.floor(this.e.caisseAgence);
    if (g <= 0) return 0;
    this.e.drapeaux.caisseApprise = true;
    this.e.caisseAgence -= g; this.e.argent += g;
    this.e.encaissements.push({ t: this.e.t, montant: g });
    if (this.e.encaissements.length > 200) this.e.encaissements.shift();
    this.emettre('argent', { delta: g, motif: 'Prestations' });
    return g;
  }

  // ---------- Appels ----------
  prochainClient() {
    const ordre = this.D.clients.ordreVille1;
    const dispo = new Set(this.e.metiers || [this.e.metier]);
    const actifs = new Set(this.affairesActives().map((a) => a.client));
    // D'abord l'ordre prévu pour la ville, puis tous les autres clients du métier.
    let tous = [...ordre, ...this.D.clients.clients.map((c) => c.id).filter((id) => !ordre.includes(id))];
    const mail = this.prospectionActive('mailing');
    if (mail && mail.secteur) { const ok = tous.filter((id) => (this.client(id) || {}).secteur === mail.secteur && (this.e.metiers || [this.e.metier]).includes(this.client(id).metier) && !actifs.has(id) && this.clientInstalle(this.client(id)) && !this.clientFache(id)); if (ok.length) return this.client(ok[Math.floor(this.hasard() * ok.length)]); }
    { const c = this.clientNeuf(dispo, actifs); if (c) return c; }
    // Le métier visé sur le marché passe devant, une fois sur deux environ (reglages.marche.viseChance).
    if (this.e.vise && this.marcheActif() && dispo.has(this.e.vise) && this.hasard() < this.R.marche.viseChance) {
      const v = tous.filter((id) => { const c = this.client(id); return c && c.metier === this.e.vise && !actifs.has(id) && this.clientInstalle(c) && !this.clientFache(id); });
      if (v.length) return this.client(v[Math.floor(this.hasard() * v.length)]);
    }
    const M = this.mecanique(), horsSaison = (c) => M.saisonMetier && c.metier === M.saisonMetier.metier && !M.saisonMetier.mois.includes(this.date().mois);
    tous = tous.filter((id) => { const c = this.client(id); return !c || !horsSaison(c); });
    if (M.metierVedette && dispo.has(M.metierVedette) && !this.tutoriel && this.hasard() < 0.5) {
      const v = tous.filter((id) => { const c = this.client(id); return c && c.metier === M.metierVedette && !actifs.has(id) && this.clientInstalle(c) && !this.clientFache(id); });
      if (v.length) return this.client(v[Math.floor(this.hasard() * v.length)]);
    }
    for (let k = 0; k < tous.length; k++) {
      const id = tous[(this.e.indexClient + k) % tous.length];
      const c = this.client(id);
      if (c && dispo.has(c.metier) && !actifs.has(id) && this.clientInstalle(c) && !this.clientFache(id)) { this.e.indexClient += k + 1; return c; }
    }
    return null;
  }

  nouvelAppel() {
    this.e.prochainAppel = -1;
    // Premier lundi : trois clients à la fois, on n'en prend qu'un (fiche : « Le choix des clients »).
    if (this.tutoriel && !this.e.drapeaux.premierLundi) {
      this.e.drapeaux.premierLundi = true;
      const seul = (this.D.clients.premierClient || {})[this.e.metier], ids = seul ? [seul] : (this.D.clients.premierLundi || {})[this.e.metier] || [];
      const liste = ids.map((id) => { const a = { id: 'A' + (++this.e.numeroAffaire), client: id, etape: 'appel', debut: this.e.t, fin: null, niveau: null, prix: 0, style: null }; this.e.affaires.push(a); return a; });
      if (liste.length) { this.emettre('premierLundi', liste); for (const a of liste) this.emettre('appel', a); return; }
    }
    const enAttente = this.affairesActives().filter((a) => ['appel', 'reponse', 'aPlanifier'].includes(a.etape)).length;
    if (enAttente >= this.R.rythme.appelsSimultanesMax + Math.max(0, this.e.equipe.length - 1)) { this.planifierAppel(); return; }
    const c = this.prochainClient();
    if (!c) { this.planifierAppel(); return; }
    const a = { id: 'A' + (++this.e.numeroAffaire), client: c.id, etape: 'appel', debut: this.e.t, fin: null, niveau: null, prix: 0, style: null };
    this.e.affaires.push(a);
    this.emettre('appel', a);
    if (!this.tutoriel) this.planifierAppel();
  }

  // Un nouvel appel peut-il arriver ? (sinon, payer pour en faire venir ne servirait à rien)
  appelPossible() {
    const enAttente = this.affairesActives().filter((a) => ['appel', 'reponse', 'aPlanifier'].includes(a.etape)).length;
    return enAttente < this.R.rythme.appelsSimultanesMax + Math.max(0, this.e.equipe.length - 1) && !!this.prochainClient();
  }

  planifierAppel(delai) {
    if (this.tutoriel && delai == null) { this.e.prochainAppel = -1; return; }
    const [a, b] = this.R.rythme.appelApresTutorielSecondes;
    const salon = this.prospectionActive('salon'), K = salon && ((this.R.prospection || {}).actions || []).find((x) => x.id === 'salon');
    const n = this.e.equipe.filter((t) => !t.interim).length, plus = this.R.rythme.appelsEnPlusParTechnicien || 0;
    const f = this.tutoriel ? 1 : (1 / this.demandeSaison()) * (K ? K.facteurAppels : 1) / (1 + plus * Math.max(0, n - 1)) / (this.tutoriel ? 1 : this.regle('appels', 1));
    this.e.prochainAppel = this.e.t + (delai ?? (a + this.hasard() * (b - a)) * f);
  }

  // Tableau des demandes (1.0) : chaque appel attend ta réponse un temps limité.
  expireDans(a) { const x = this.R.rythme.appelExpireSecondes; return x && this.tempsReel() ? a.debut + x - this.e.t : Infinity; }
  demandes() { return this.affairesActives().filter((a) => a.etape === 'appel').sort((x, y) => this.expireDans(x) - this.expireDans(y)); }
  // Laisser passer une demande : le client ira voir ailleurs (les Jaunes en profitent).
  laisserAppel(id) {
    const a = this.affaire(id); if (!a || a.etape !== 'appel' || this.tutoriel) return false;
    a.etape = 'perdu'; a.laisse = true; this.clientPerdu(a); this.emettre('appelLaisse', a); return true;
  }

  // Chance réelle de signer, bonus compris (affichée telle quelle sur le devis).
  chanceSigner(c, niveau) { return Math.max(0.05, Math.min((this.R.devis.niveaux.find((n) => n.id === niveau) || {}).chanceMax || 0.97, R.chanceDevis(this.R, c, niveau, this.e.reputation, this.e.difficulte) + (this.tutoriel ? 0 : this.regle('chance', 0) + this.effetTalent('chance') + this.bonusCredit() + ((this.palierClient(c.id) || {}).chance || 0)))); }
  // Ce que la mission laisse une fois la route, le carburant et le labo payés.
  margeMission(c, prix) {
    const n = (this.D.metiers.metiers.find((m) => m.id === c.metier) || {}).techniciensParMission || 1, k = R.coutsMission(this.R, c, n), K = !this.tutoriel && this.R.couts.carburant;
    return Math.round(prix - k.deplacement - this.factureLabo(c) - (K ? (K.base + (K.parSecteur[c.secteur] || 0)) * (c.jours || 1) : 0));
  }
  envoyerDevis(id, niveau) {
    const a = this.affaire(id); if (!a || a.etape !== 'appel') return false;
    const c = this.client(a.client);
    a.niveau = niveau; a.prix = this.prixDevis(c, niveau);
    a.chance = this.chanceSigner(c, niveau);
    a.etape = 'reponse'; a.duree = this.R.devis.reponseClientSecondes; a.fin = this.e.t + a.duree;
    this.e.stats.devis++;
    this.emettre('devisEnvoye', a);
    if (this.tutoriel) {
      const autres = this.e.affaires.filter((x) => x !== a && x.etape === 'appel');
      for (const x of autres) { x.etape = 'perdu'; x.parJaunes = true; this.clientPerdu(x); }
      if (autres.length) this.emettre('jaunesPrennent', autres);
    }
    return true;
  }

  reponseClient(a) {
    const toujours = this.tutoriel && this.R.tutoriel.premierDevisToujoursAccepte && !this.e.drapeaux.premierDevis;
    this.e.drapeaux.premierDevis = true;
    if (toujours || this.hasard() < a.chance) {
      a.etape = 'aPlanifier'; a.signe = this.e.t; this.e.stats.devisGagnes++;
      if (!this.tutoriel && this.R.planning) a.limite = this.e.t + (this.R.planning.delaiSecondes[a.niveau] || 600);
      if (a.niveau === 'bas') this.e.drapeaux['prixBas_' + a.client] = true;
      this.clientSigne(a);
      if (!this.reserverCle(a) && this.planningAuto() && this.tempsReel()) this.planifierAuto(a);
      this.emettre('devisAccepte', a);
    } else {
      a.etape = 'perdu';
      this.clientPerdu(a);
      this.emettre('devisRefuse', a);
    }
  }

  // ---------- Mission ----------
  // Ce qui manque pour lancer la mission a (ou une mission du métier de départ).
  manque(a) {
    const m = this.metierDe(a), n = m.techniciensParMission || 1;
    if (!this.horairesOuverts()) return 'horaires';
    if (this.techniciensLibres().length < n) return n > 1 ? 'techniciens2' : 'technicien';
    if (!this.techniciensLibres().some((t) => this.habilite(t, m.id))) return 'habilitation';
    if (this.vehiculesLibres() < 1) return 'vehicule';
    const mat = m.materielMission || {};
    if (mat.pompes && this.pompesLibres() < mat.pompes) return 'pompes';
    if (mat.kitsRejets && this.kitsLibres() < mat.kitsRejets) return 'kit';
    return null;
  }
  peutLancer(id) { const a = this.affaire(id); return !!a && a.etape === 'aPlanifier' && !this.manque(a); }

  // Durée de la mission avec ce technicien (hors combos).
  dureePrevue(a, tech, tournee = false) {
    const c = this.client(a.client), mid = this.metierDe(a).id, PL = this.R.planning;
    let d = R.dureeMissionSecondes(this.R, c, this.tutoriel) / (this.tutoriel ? 1 : (this.R.etoiles[tech.etoiles] || {}).vitesse || 1) * (1 - this.bonus('mission', mid)) * (this.tutoriel ? 1 : this.facteurMoral() * this.regle('duree', 1));
    if (this.habilitationsActives() ? this.expert(tech, mid) : this.aDiplome(tech, mid)) d *= this.R.diplomes.duree;
    if (!this.tutoriel) d *= this.facteurFlotte() * (1 - this.bonusAchats().vitesse / 100);
    if (!this.tutoriel) d *= this.effetTalent('mission', tech, 1);
    if (!this.tutoriel) d *= this.meteoDuree(mid);
    if (PL && !this.tutoriel) { if (tournee) d *= PL.tourneeDuree; if ((tech.fatigue || 0) >= PL.fatigueHaute) d *= PL.fatigueLenteur; }
    return d;
  }
  // Aperçu avant l'envoi : ce que change le choix de ce technicien (durée, prime, risque d'erreur, fatigue).
  apercuMission(a, tech) {
    const ks = this.combosPour(a, [tech]), prime = ks.reduce((s, k) => s + (k.prime || 0), 0);
    return { duree: this.dureePrevue(a, tech) * ks.reduce((p, k) => p * (k.duree || 1), 1), prime: Math.round(a.prix * prime / 10) * 10, combos: ks,
      risque: (this.R.etoiles[tech.etoiles] || {}).risqueErreur || 0, fatigue: Math.round(tech.fatigue || 0), fatigueHaute: (tech.fatigue || 0) >= ((this.R.planning || {}).fatigueHaute || 101), habilite: this.habilite(tech, this.metierDe(a).id) };
  }
  lancerMission(id, techId) {
    if (!this.peutLancer(id)) return false;
    const a = this.affaire(id); const c = this.client(a.client);
    const libres = this.techniciensLibres();
    const mid = this.metierDe(a).id, choisi = libres.find((t) => t.id === techId);
    const tech = (choisi && this.habilite(choisi, mid)) ? choisi : (libres.find((t) => this.habilite(t, mid)) || libres[0]);
    const n = this.metierDe(a).techniciensParMission || 1;
    const techs = [tech, ...libres.filter((t) => t !== tech)].slice(0, n);
    const couts = R.coutsMission(this.R, c, n);
    const PL = this.R.planning;
    // Tournée : le technicien enchaîne deux missions du même secteur sans repasser par l'agence.
    a.tournee = !!(PL && !this.tutoriel && tech.dernierSecteur && tech.dernierSecteur === c.secteur && this.e.t - (tech.finDerniere || -1e9) <= PL.tourneeFenetre * (1 + this.bonus('tournee')));
    this.depenser(Math.round(couts.deplacement * (a.tournee ? PL.tourneeDeplacement : 1)), 'Déplacement et repas');
    if (!this.tutoriel && this.R.couts.carburant) { const K = this.R.couts.carburant; this.depenser(Math.round((K.base + (K.parSecteur[c.secteur] || 0)) * (c.jours || 1) * (a.tournee ? PL.tourneeDeplacement : 1)), 'Carburant'); }
    a.etape = 'mission'; a.tech = tech.id; a.techs = techs.map((t) => t.id); a.debutMission = this.e.t;
    a.duree = this.dureePrevue(a, tech, a.tournee);
    if (this.habilitationsActives() ? this.expert(tech, mid) : this.aDiplome(tech, mid)) a.diplome = true;
    if (PL && !this.tutoriel && (tech.fatigue || 0) >= PL.fatigueHaute) a.fatigue = true;
    for (const id of a.techs) { const t = this.e.equipe.find((x) => x.id === id); if (t) this.retirerDeFile(a.id); }
    if (!this.tutoriel) this.appliquerCombos(a, techs);
    this.appliquerApproche(a);
    a.fin = this.e.t + a.duree;
    a.poses = 0; a.posesMax = c.prelevements || 2; a.prochainePose = this.e.t + 1.5;
    this.emettre('missionLancee', a);
    return true;
  }

  // Mini-jeu facultatif : poser soi-même une pompe accélère la mission.
  posePossible(a) { return this.R.mission.pose.actif !== false && a.etape === 'mission' && a.poses < a.posesMax && this.e.t >= a.prochainePose; }
  poserPompe(id) {
    const a = this.affaire(id); if (!a || !this.posePossible(a)) return false;
    const P = this.R.mission.pose;
    a.poses++; this.e.stats.poses++; a.prochainePose = this.e.t + P.intervalleSecondes;
    a.fin = Math.max(this.e.t + 0.5, a.fin - a.duree * P.gainTempsParPose);
    this.e.reputation = Math.min(5, Math.round((this.e.reputation + P.bonusReputationParPose * this.freinReputation()) * 1000) / 1000);
    this.emettre('pose', a);
    return true;
  }

  finMission(a) {
    const c = this.client(a.client);
    this.depenser(this.factureLabo(c, true), 'Laboratoire');
    this.e.stats.missions++;
    { const m = this.metierDe(a).id, P = this.e.parMetier || (this.e.parMetier = {}); const n0 = this.niveauJalon(m); P[m] = (P[m] || 0) + 1; if (this.niveauJalon(m) > n0 && !this.absence) this.emettre('jalon', { metier: m, n: P[m] }); }
    for (const id of this.techsDe(a)) this.e.drapeaux['missionFaite_' + id] = true;
    if (this.habilitationsActives()) {
      const m = this.metierDe(a).id;
      for (const id of this.techsDe(a)) {
        const t = this.e.equipe.find((x) => x.id === id); if (!t || t.interim) continue;
        if (this.aDiplome(t, m)) { (t.xpMetier || (t.xpMetier = {}))[m] = (t.xpMetier[m] || 0) + 1; if (t.xpMetier[m] === this.R.diplomes.expertMissions) this.emettre('expert', { tech: t, metier: m }); }
        else { const ap = t.apprentissage || (t.apprentissage = {}); ap[m] = (ap[m] || 0) + 1; if (ap[m] >= this.R.diplomes.apprentissageMissions && this.habiliter(t, m)) this.emettre('diplome', { tech: t, metier: m, apprentissage: true }); }
      }
    }
    this.compterAffinites(a);
    this.progresser(a);
    if (this.R.planning && !this.tutoriel) {
      const PL = this.R.planning, sect = (c || {}).secteur;
      for (const id of this.techsDe(a)) { const t = this.e.equipe.find((x) => x.id === id); if (!t) continue; t.dernierSecteur = sect; t.finDerniere = this.e.t; t.fatigue = Math.min(100, (t.fatigue || 0) + PL.fatigueParMission * this.effetTalent('fatigue', t, 1)); }
      if (a.limite && this.e.t > a.limite && !a.contrat) { a.enRetard = true; this.e.stats.retards = (this.e.stats.retards || 0) + 1; this.e.reputation = Math.max(0, Math.round((this.e.reputation + PL.retardReputation) * 100) / 100); this.emettre('retardClient', a); this.verifierCadre(a); }
    }
    if (!this.tutoriel) this.e.moral = Math.max(0, this.e.moral + this.R.moral.parMission);
    if (!this.tutoriel && !this.absence && this.R.pannes && this.hasard() < this.R.pannes.chanceParMission * (this.gammeFlotte().panne ?? 1)) {
      const K = this.R.pannes, prix = Math.round((K.prix[0] + this.hasard() * (K.prix[1] - K.prix[0])) / 10) * 10;
      this.depenser(prix, 'Garage'); (this.e.pannes || (this.e.pannes = [])).push({ fin: this.e.t + K.immobilisationSecondes });
      this.e.pannes = this.e.pannes.filter((p) => p.fin > this.e.t);
      this.emettre('panne', { prix, minutes: Math.round(K.immobilisationSecondes / 60) });
    }
    if (!this.tutoriel && this.R.humeur) { if (a.enRetard) this.humeur(a.client, this.R.humeur.retard); else if (a.limite) this.humeur(a.client, this.R.humeur.aTemps); }
    const sansLabo = (this.R.couts.labo[c.metier] || {}).sansLabo;
    a.etape = 'labo'; a.duree = sansLabo ? 1 : R.dureeLaboSecondes(this.R, this.tutoriel) * (1 - this.bonus('labo')); a.fin = this.e.t + a.duree;
    this.emettre('missionFinie', a);
  }

  // Qui peut rédiger : techniciens ni en mission, ni en formation, ni déjà sur un rapport.
  redacteursLibres() { return this.techniciensLibres(); }
  dureeRedaction(style, redacteurId, relecteurId) {
    const s = this.R.rapport.styles.find((x) => x.id === style); if (!s) return 0;
    const t = this.e.equipe.find((x) => x.id === redacteurId), v = t ? ((this.R.etoiles[t.etoiles] || {}).vitesse || 1) : 1;
    return s.dureeSecondes * (this.tutoriel ? this.R.tutoriel.redactionFacteur || 1 : 1) * (1 - this.bonus('redaction')) / v * (t ? this.effetTalent('redaction', t, 1) : 1) * (relecteurId ? 1 + ((this.R.equipe || {}).relecture || {}).dureeFacteur : 1);
  }
  rediger(id, style, redacteurId, relecteurId) {
    const a = this.affaire(id); if (!a || a.etape !== 'rapport') return false;
    const s = this.R.rapport.styles.find((x) => x.id === style); if (!s) return false;
    const libres = this.redacteursLibres();
    if (!redacteurId) redacteurId = (libres.find((t) => t.id === a.tech) || libres[0] || this.e.equipe.find((t) => t.id === a.tech) || this.e.equipe[0]).id;
    const red = this.e.equipe.find((t) => t.id === redacteurId), rel = relecteurId && this.e.equipe.find((t) => t.id === relecteurId);
    a.redacteur = redacteurId; a.relecteur = rel && rel.id !== redacteurId ? rel.id : null;
    a.style = style; a.etape = 'redaction'; a.duree = this.dureeRedaction(style, redacteurId, a.relecteur); a.fin = this.e.t + a.duree;
    void red;
    this.emettre('redaction', a);
    return true;
  }

  rapportEnvoye(a) {
    const s = this.R.rapport.styles.find((x) => x.id === a.style);
    const tech = this.e.equipe.find((t) => t.id === (a.redacteur || a.tech)) || this.e.equipe[0];
    const RL = (this.R.equipe || {}).relecture || {}, relu = !!a.relecteur;
    // Contestation : le style, le technicien et une mesure incomplète font le risque (jamais au premier client).
    const K = this.R.rapport.contestation;
    const risque = (a.diplome ? this.R.diplomes.risque : 1) * (this.tutoriel ? 0 : Math.max(0, (this.e.moral < this.R.moral.bas ? this.R.moral.risqueBas : 0) + (this.e.t < (this.e.vigilanceJusqua || 0) ? -0.05 : 0)) + s.risqueContestation + K.partRisqueTechnicien * (this.R.etoiles[tech.etoiles].risqueErreur || 0) + (a.incomplet ? K.siIncomplet : 0) + (a.fatigue ? (this.R.planning || {}).fatigueRisque || 0 : 0));
    let gain;
    const juste = !this.tutoriel && !a.auto && this.accordRapport(a, a.style) === 2 ? this.D.envies.risqueJuste : 1;
    const risqueFinal = juste * this.risqueAtelier(a) * (relu ? risque * (RL.risqueFacteur || 1) : risque);
    if (relu && tech.etoiles < 5) { tech.xp = (tech.xp || 0) + (RL.xpRedacteur || 0); if (tech.xp >= this.missionsPourEtoile(tech)) { tech.xp = 0; this.gagnerEtoile(tech, 'tutorat'); } }
    if (this.hasard() < risqueFinal) {
      a.conteste = true; gain = K.reputation; a.paiementFacteur = (a.paiementFacteur || 1) * K.paiementFacteur;
    } else {
      gain = (s.reputation + this.R.etoiles[tech.etoiles].reputationParMission) * this.freinReputation();
    }
    this.e.reputation = Math.max(0, Math.min(5, Math.round((this.e.reputation + gain) * 100) / 100));
    this.jugerEnvie(a);
    this.juger(a, tech, relu);
    a.etape = 'attentePaiement'; a.duree = R.delaiPaiementSecondes(this.R, this.client(a.client), this.tutoriel) * (a.paiementFacteur || 1) * this.regle('paiement', 1); a.fin = this.e.t + a.duree;
    if (!this.tutoriel && this.R.humeur) { if (a.conteste) this.humeur(a.client, this.R.humeur.conteste); else if (a.style === 'soigne') this.humeur(a.client, this.R.humeur.soigne); }
    const S = this.e.stats; if (a.conteste) S.contestations = (S.contestations || 0) + 1; if (a.style === 'soigne') S.soignes = (S.soignes || 0) + 1; if (relu) S.relus = (S.relus || 0) + 1;
    (this.e.rapports || (this.e.rapports = [])).push({ conteste: !!a.conteste, style: a.style, etoiles: tech.etoiles, relu }); if (this.e.rapports.length > 12) this.e.rapports.shift();
    this.emettre('rapportEnvoye', { affaire: a, reputation: gain, redacteur: tech });
    if (a.conteste) this.emettre('contestation', a);
  }

  paiementRecu(a) {
    a.etape = 'aEncaisser';
    if (this.absence || this.tempsReel()) { this.encaisser(a.id); return; } // temps réel : le virement arrive seul
    this.emettre('paiement', a);
  }

  encaisser(id) {
    const a = this.affaire(id); if (!a || a.etape !== 'aEncaisser') return 0;
    a.etape = 'fini';
    if (this.absence) this.e.coffre += a.prix * this.rendementAbsence(); else this.e.argent += a.prix;
    this.e.stats.chiffre += a.prix; if (a.client) { const R = this.e.recettes || (this.e.recettes = {}); R[a.client] = (R[a.client] || 0) + a.prix; }
    this.e.encaissements.push({ t: this.e.t, montant: a.prix });
    if (this.e.encaissements.length > 200) this.e.encaissements.shift();
    if (!this.e.clientsFideles.some((c) => c.client === a.client)) this.e.clientsFideles.push({ client: a.client, prix: a.prix });
    this.compterClient(a.client);
    if (a.contrat) this.missionContratFaite(a);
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
    if (T.condition === 'pasTutoriel' && this.tutoriel) return { etat: 'impossible' };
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
    if (f.xp) for (const t of this.e.equipe) if (t.etoiles < 5) { t.xp = (t.xp || 0) + f.xp; if (t.xp >= this.missionsPourEtoile(t)) { t.xp = 0; this.gagnerEtoile(t, 'missions'); } }
    if (f.risque) this.e.vigilanceJusqua = this.e.t + 600;
    if (f.argent) { this.e.argent += f.argent; this.emettre('argent', { delta: f.argent, motif: T.nom }); }
    if (f.reputation) this.e.reputation = Math.min(5, this.e.reputation + f.reputation);
    if (f.appel && !this.tutoriel) this.planifierAppel(2);
    if (f.etalonnage) this.e.etalonneJusqua = this.e.t + this.dureeEtalonnage();
    if (f.paiementPlusTot) {
      const a = this.e.affaires.filter((x) => x.etape === 'attentePaiement' && !x.relancee).sort((x, y) => y.fin - x.fin)[0];
      if (a) { a.relancee = true; a.fin = this.e.t + (a.fin - this.e.t) * (1 - f.paiementPlusTot); }
    }
    this.e.taches[id] = { etat: 'pret', pret: this.e.t + T.recharge * (1 - this.bonus('recharge')) };
    this.e.stats.taches++;
    this.emettre('tacheRecoltee', { id, tache: T });
    return T;
  }

  // ---------- Progression et formation (fiche : « Étoiles ») ----------
  missionsPourEtoile(t) { return this.R.progression.missionsParEtoile[t.etoiles] || 0; }
  progresser(a) {
    const techs = this.techsDe(a).map((id) => this.e.equipe.find((t) => t.id === id)).filter(Boolean);
    const max = Math.max(...techs.map((t) => t.etoiles)), forme = techs.filter((x) => x.etoiles === max).reduce((m, x) => Math.max(m, this.effetTalent('mentorat', x, 1)), 1);
    for (const t of techs) {
      if (t.etoiles >= 5) continue;
      t.xp = (t.xp || 0) + (t.etoiles < max ? this.R.progression.mentorat * forme : 1) * (t.apprenti ? (this.R.recrutement.apprentiProgression || 1) : 1) * this.xpApproche(a); // mentorat : partir avec plus fort que soi
      if (t.xp >= this.missionsPourEtoile(t)) { t.xp = 0; this.gagnerEtoile(t, 'missions'); }
    }
  }
  gagnerEtoile(t, origine) {
    if (t.etoiles >= 5) return;
    const ancien = this.salaire(t), aug = Math.max(0, t.augmentation || 0); // un refus passé ne baisse pas la grille demandée
    t.etoiles++; t.xp = 0;
    if (t.apprenti) { t.apprenti = false; delete t.salaireFixe; } // l'apprentissage s'arrête à la première étoile
    this.proposerTalents(t);
    // Il réclame la grille de son nouveau niveau : en attendant ta réponse, son salaire ne bouge pas.
    if (!t.joueur && !t.interim && !this.tutoriel && (this.R.equipe || {}).demandeAugmentation) {
      const grille = this.R.salaires.technicien[t.etoiles] || 0;
      t.demande = { ancien, nouveau: Math.round(grille * (1 + aug) / 10) * 10, aug };
      t.augmentation = grille ? Math.round((ancien / grille - 1) * 1000) / 1000 : aug;
    }
    this.emettre('etoile', { tech: t, origine, salaire: this.salaire(t) });
  }
  prixFormation(t) { return Math.round((this.R.formation.prix[t.etoiles] || 0) * (1 - (this.palierPiece('reunion').formationRemise || 0))); }
  peutFormer(t) { return t && t.etoiles < 5 && !(t.formationFin > this.e.t) && this.techniciensLibres().includes(t) && this.e.argent >= this.prixFormation(t); }
  // ---------- Talents (data/talents.json) ----------
  talent(id) { return ((this.D.talents || {}).talents || []).find((x) => x.id === id); }
  proposerTalents(t) {
    const L = ((this.D.talents || {}).talents || []).filter((x) => !(t.talents || []).includes(x.id)); if (L.length < 1 || this.tutoriel || t.interim) return;
    const a = L[Math.floor(this.hasard() * L.length) % L.length]; const reste = L.filter((x) => x !== a);
    const b = reste.length ? reste[Math.floor(this.hasard() * reste.length) % reste.length] : null;
    t.talentChoix = [a.id, ...(b ? [b.id] : [])];
    this.emettre('talentAChoisir', t);
  }
  choisirTalent(techId, talentId) {
    const t = this.e.equipe.find((x) => x.id === techId); if (!t || !(t.talentChoix || []).includes(talentId)) return false;
    t.talents = [...(t.talents || []), talentId]; t.talentChoix = null;
    this.emettre('talent', { tech: t, talent: this.talent(talentId) }); return true;
  }
  talentsEnAttente() { return this.e.equipe.filter((t) => (t.talentChoix || []).length); }
  // Somme (ou produit) d'un effet de talent : sur toute l'équipe, ou sur un technicien.
  effetTalent(cle, t = null, neutre = 0) {
    const techs = t ? [t] : this.e.equipe; let v = neutre;
    for (const x of techs) for (const id of x.talents || []) { const T = this.talent(id); const f = T && T.effets[cle]; if (f != null) v = neutre === 1 ? v * f : v + f; }
    return v;
  }
  former(id) {
    const t = this.e.equipe.find((x) => x.id === id);
    if (!this.peutFormer(t)) return false;
    this.depenser(this.prixFormation(t), 'Formation');
    t.formationFin = this.e.t + this.R.formation.dureeSecondes * (1 - this.bonus('formation'));
    this.emettre('formation', t);
    return true;
  }
  // ---------- Diplômes des techniciens (reglages.diplomes) ----------
  placesDiplome(t) { const P = this.R.diplomes; return P ? Math.min(P.placesMax, P.placesBase + Math.floor((t.etoiles || 0) / P.etoilesParPlace)) : 0; }
  prixDiplome(t) { const P = this.R.diplomes; return P ? P.prix[(t.diplomes || []).length] ?? null : null; }
  aDiplome(t, metier) { return !!(t && (t.diplomes || []).includes(metier)); }
  // 1.3 : habilitations. Sans règle (ou pendant l'apprentissage du jeu), tout le monde peut tout faire.
  habilitationsActives() { return !!(this.R.diplomes && this.R.diplomes.obligatoire) && !this.tutoriel; }
  habilite(t, metier) { return !this.habilitationsActives() || !!(t && (t.interim || t.renfort || this.aDiplome(t, metier))); }
  expert(t, metier) { return this.aDiplome(t, metier) && ((t.xpMetier || {})[metier] || 0) >= (this.R.diplomes.expertMissions || 0); }
  habiliter(t, metier) { if (!t || this.aDiplome(t, metier)) return false; (t.diplomes || (t.diplomes = [])).push(metier); return true; }
  // Anciennes parties et départ : chacun est habilité dans les métiers que l'agence pratique déjà (on ne casse rien).
  initHabilitations() {
    if (this.e.drapeaux.habilitations || !this.e.drapeaux.departChoisi) return;
    for (const t of this.e.equipe) if (!t.interim) for (const m of this.e.metiers || [this.e.metier]) this.habiliter(t, m);
    this.e.drapeaux.habilitations = true;
  }
  peutDiplomer(t, metier) {
    const prix = t && this.prixDiplome(t);
    return !!(t && prix != null && !this.tutoriel && this.e.metiers.includes(metier) && !this.aDiplome(t, metier) && (t.diplomes || []).length < this.placesDiplome(t)
      && !(t.formationFin > this.e.t) && this.techniciensLibres().includes(t) && this.e.argent >= prix);
  }
  passerDiplome(id, metier) {
    const t = this.e.equipe.find((x) => x.id === id); if (!this.peutDiplomer(t, metier)) return false;
    this.depenser(this.prixDiplome(t), 'Diplôme');
    t.diplomeEnCours = metier; t.formationFin = this.e.t + this.R.diplomes.dureeSecondes * (1 - this.bonus('formation'));
    this.emettre('diplomeDebut', { tech: t, metier }); return true;
  }
  dureeEtalonnage() { return this.R.etalonnage.dureeSecondes * (1 + this.bonus('etalonnage')); }
  facteurMoral() { const M = this.R.moral, m = this.e.moral; return m >= M.haut ? M.facteurHaut : m < M.bas ? M.facteurBas : 1; }
  etatMoral() { const M = this.R.moral, m = this.e.moral; return m >= M.haut ? 'haut' : m < M.bas ? 'bas' : 'moyen'; }
  etalonne() { if (this.palierPiece('stock').etalonnageAuto) return true; if (this.e.etalonneJusqua == null) this.e.etalonneJusqua = this.e.t + this.dureeEtalonnage(); return this.e.t < this.e.etalonneJusqua; }
  montantFraisGestion() {
    if (this.e.chiffreFacture == null) this.e.chiffreFacture = this.e.stats.chiffre; // ancienne sauvegarde : rien d'arriéré
    const F = this.R.fraisGestion, ca = this.e.stats.chiffre - this.e.chiffreFacture;
    return Math.round((F.fixe + Math.max(0, ca) * F.partChiffre) / 10) * 10;
  }

  // ---------- Achats et recrutement ----------
  acheter(objet, n = 1) {
    const E = this.R.equipement[objet]; if (!E || n < 1) return false;
    const total = E.prix * n;
    if (this.e.argent < total) return false;
    this.depenser(total, E.nom);
    if (objet === 'pompe') this.e.pompes += n;
    if (objet === 'voiture') this.e.vehicules += n;
    if (objet === 'kit_rejets') this.e.kitsRejets = (this.e.kitsRejets || 0) + n;
    this.emettre('achat', { objet, n });
    return true;
  }
  // Candidats : d'abord les recrues de l'histoire, puis le vivier (annonce, cabinet, école, débauchage).
  candidats() {
    const pris = new Set(this.e.equipe.map((t) => t.id));
    const histoire = this.D.techniciens.recrues.filter((r) => !pris.has(r.id) && !r.horsRecrutement).slice(0, this.R.recrutement.candidatsVisibles);
    return [...histoire, ...(this.e.vivier || []).filter((c) => !pris.has(c.id))];
  }
  genererCandidat(etoiles, canal = null) {
    const G = this.D.techniciens.generation, e = this.e, h = () => this.hasard();
    const s = h() < 0.5 ? 'f' : 'm', pick = (l) => l[Math.floor(h() * l.length) % l.length];
    const pris = new Set([...e.equipe.map((t) => t.prenom), ...(e.vivier || []).map((c) => c.prenom)]);
    const libres = G.prenoms[s].filter((p) => !pris.has(p));
    const traits = this.D.traits.traits.map((x) => x.id), t1 = pick(traits); let t2 = pick(traits); if (t2 === t1) t2 = traits[(traits.indexOf(t1) + 1) % traits.length];
    const n = (e.nbGeneres = (e.nbGeneres || 0) + 1);
    const c = { id: 'gen_' + n, prenom: pick(libres.length ? libres : G.prenoms[s]), etoiles, traits: [t1, t2], traitVisible: t1, modele: pick(G.modeles[s]), phrase: pick(G.phrases[etoiles] || G.phrases['1']), expire: e.t + this.R.recrutement.vivier.dureeSecondes, canal: canal ? canal.id : 'annonce' };
    if (canal && canal.apprenti) { c.apprenti = true; c.salaireFixe = canal.salaireMensuel; if (!c.traits.includes('ambitieux')) c.traits[1] = 'ambitieux'; }
    return c;
  }
  // L'annonce gratuite : le vivier se renouvelle, les candidats partent au bout d'un moment.
  majVivier() {
    const V = (this.R.recrutement || {}).vivier, e = this.e; if (!V || this.tutoriel || !e.drapeaux.departChoisi) return;
    if (e.vivier) e.vivier = e.vivier.filter((c) => c.expire > e.t);
    if (e.vivierProchain == null) e.vivierProchain = e.t;
    if (e.t < e.vivierProchain) return;
    e.vivierProchain = e.t + V.renouvelleSecondes;
    const L = e.vivier || (e.vivier = []);
    while (L.filter((c) => c.canal === 'annonce').length < V.taille) L.push(this.genererCandidat(V.etoiles[Math.floor(this.hasard() * V.etoiles.length) % V.etoiles.length]));
  }
  canalPret(id) { const K = ((this.R.recrutement || {}).canaux || []).find((x) => x.id === id); return K ? Math.max(0, ((this.e.canaux || {})[id] || 0) - this.e.t) : null; }
  canalPossible(id) {
    const K = ((this.R.recrutement || {}).canaux || []).find((x) => x.id === id); if (!K || this.tutoriel) return false;
    if (K.siJaunes && (this.e.drapeaux.jaunes_absorbes || !this.e.parts || (this.e.parts.jaunes || 0) < 2)) return false;
    return this.canalPret(id) === 0 && this.e.argent >= K.prix;
  }
  recruterPar(id) {
    const K = ((this.R.recrutement || {}).canaux || []).find((x) => x.id === id); if (!this.canalPossible(id)) return [];
    if (K.prix) this.depenser(K.prix, 'Recrutement');
    (this.e.canaux || (this.e.canaux = {}))[id] = this.e.t + K.rechargeSecondes;
    const L = this.e.vivier || (this.e.vivier = []), nouveaux = [];
    for (let i = 0; i < K.n; i++) nouveaux.push(this.genererCandidat(K.etoiles[Math.floor(this.hasard() * K.etoiles.length) % K.etoiles.length], K));
    L.unshift(...nouveaux); this.emettre('candidats', { canal: id, candidats: nouveaux }); return nouveaux;
  }
  salaire(t) { if (t.salaireFixe != null && !t.joueur && !t.interim) return t.salaireFixe; return t.joueur || t.interim ? 0 : Math.round((this.R.salaires.technicien[t.etoiles] || 0) * (1 + (t.augmentation || 0)) / 10) * 10; }
  // Le technicien le plus étoilé de l'équipe (hors toi) : celui que les concurrents convoitent.
  meilleurTech() { return this.e.equipe.filter((t) => !t.joueur).sort((a, b) => b.etoiles - a.etoiles || (b.xp || 0) - (a.xp || 0))[0] || null; }
  embaucher(id, horsListe = false, metier = null) {
    const r = (horsListe ? this.D.techniciens.recrues : this.candidats()).find((x) => x.id === id);
    if (!r || this.e.equipe.some((t) => t.id === id)) return false;
    if (!horsListe && this.placesLibres() <= 0) return false; // les scènes de l'histoire passent outre (on se serre)
    const t = { id: r.id, prenom: r.prenom, etoiles: r.etoiles, traits: r.traits, traitVisible: r.traitVisible, modele: r.modele, phrase: r.phrase };
    if (r.apprenti) { t.apprenti = true; t.salaireFixe = r.salaireFixe; }
    t.diplomes = (metier && (this.e.metiers || []).includes(metier) ? [metier] : r.habilitations || [this.e.metier]).filter((m) => (this.e.metiers || []).includes(m));
    if (r.canal === 'debauchage') { t.exJaunes = true; const K = this.R.recrutement.canaux.find((x) => x.id === 'debauchage'); this.deplacerParts('bleus', { jaunes: 1 }, K.partsJaunes); }
    if (!horsListe && !this.tutoriel && !r.canal) { t.embauche = { t: this.e.t, r }; }
    if (this.e.vivier) this.e.vivier = this.e.vivier.filter((c) => c.id !== r.id);
    this.e.equipe.push(t);
    this.emettre('embauche', r);
    return true;
  }

  // Embauche par erreur : on peut revenir en arrière une heure de jeu, tant que la recrue n'est pas partie en mission ni formée.
  embaucheAnnulable(t) { const x = t && t.embauche; return !!x && this.e.t - x.t < 3600 && !(t.xp > 0) && !(t.formationFin > this.e.t) && !t.diplomeEnCours && !this.enMission().some((a) => this.techsDe(a).includes(t.id)); }
  annulerEmbauche(id) {
    const t = this.e.equipe.find((x) => x.id === id); if (!this.embaucheAnnulable(t)) return false;
    this.e.equipe = this.e.equipe.filter((x) => x !== t); if (this.e.vivier && !this.e.vivier.some((c) => c.id === id)) this.e.vivier.unshift(t.embauche.r);
    if (this.e.files) delete this.e.files[id];
    this.emettre('embaucheAnnulee', t); return t.prenom;
  }

  // ---------- Scènes à choix (chapitre 1) ----------
  scene(id) { return this.D.scenes.scenes.find((s) => s.id === id); }
  verifierScenes() {
    const e = this.e;
    if (!this.tutoriel && e.t < (e.sceneLibre || 0)) return; // une histoire à la fois : on laisse souffler entre deux dilemmes
    for (const s of this.D.scenes.scenes) {
      if (s.metier && s.metier !== e.metier) continue;
      if (!s.repetable && e.scenesVues.includes(s.id)) continue;
      if (e.scenesReport && e.t < (e.scenesReport[s.id] || 0)) continue;
      const d = s.declencheur; let a = null, dossier = null;
      const RY = this.R.cadenceImprevus; if (RY && !this.tutoriel && RY.types.includes(d.type) && e.t < (e.imprevuLibre || 0)) continue;
      if (d.type === 'mission') {
        a = e.affaires.find((x) => x.etape === 'mission' && x.client === d.client && x.fin != null && (e.t - x.debutMission) >= (x.duree || 1) * d.moment);
        if (!a) continue;
        a.imprevu = true;
      } else if (d.type === 'rapportIncomplet') {
        a = e.affaires.find((x) => x.etape === 'rapport' && x.incomplet && !x.sceneRapport);
        if (!a) continue;
        a.sceneRapport = true;
      } else if (d.type === 'missions') { if (e.stats.missions < d.n || this.enMission().length) continue; }
      else if (d.type === 'annulation' || d.type === 'missionHasard') {
        if (d.max && (e.scenesCompte?.[s.id] || 0) >= d.max) continue;
        if (this.tutoriel || !e.drapeaux.premierDevis) continue;
        if (d.type === 'missionHasard' && d.mois && !(this.date().mois === d.mois || (d.decembreReel && this.moisReel() === 12))) continue;
        // Chaque affaire n'est tirée qu'une fois par scène.
        const candidates = e.affaires.filter((x) => !(x.tires || {})[s.id] && !x.imprevu && (d.type === 'annulation'
          ? x.etape === 'aPlanifier' && e.t - (x.signe ?? e.t) >= d.apresSecondes
          : x.etape === 'mission' && x.fin != null && (e.t - x.debutMission) >= (x.duree || 1) * d.moment));
        for (const x of candidates) { x.tires = { ...(x.tires || {}), [s.id]: true }; if (this.hasard() < d.chance) { a = x; break; } }
        if (!a) continue;
        a.imprevu = true;
      }
      else if (d.type === 'periodique') {
        if (this.tutoriel) continue;
        const P = e.periodiques || (e.periodiques = {});
        if (P[s.id] == null) P[s.id] = e.t + d.premierApres;
        if (e.t < P[s.id]) continue;
        if (d.si && d.si.contestations && !e.affaires.some((x) => x.conteste && e.t - (x.fin || 0) < 1800)) { P[s.id] = e.t + 300; continue; }
        if (d.si && d.si.drapeau && !e.drapeaux[d.si.drapeau]) { P[s.id] = e.t + 300; continue; }
        const [mn, mx] = d.intervalle; P[s.id] = e.t + mn + this.hasard() * (mx - mn);
      }
      else if (d.type === 'pression') { a = this.affairePression(d, s.id); if (!a) continue; a.imprevu = true; }
      else if (d.type === 'controle') { dossier = this.dossierControle(); if (!dossier) continue; }
      else if (d.type === 'parts') { if (!e.parts || e.parts[d.camp] == null || (d.max != null && e.parts[d.camp] >= d.max) || (d.min != null && e.parts[d.camp] < d.min) || e.drapeaux[d.camp + '_absorbes'] || (d.sansAbsorbe && e.drapeaux[d.sansAbsorbe + '_absorbes']) || this.tutoriel) continue; if (d.techEtoilesMin && !((this.meilleurTech() || {}).etoiles >= d.techEtoilesMin)) continue; }
      else if (d.type === 'contreOffre') {
        if (this.tutoriel || e.drapeaux.jaunes_absorbes || e.stats.missions < (d.apresMissions || 0)) continue;
        const cand = e.affaires.filter((x) => x.etape === 'reponse' && !x.contrat && !(x.tires || {})[s.id]);
        for (const x of cand) { x.tires = { ...(x.tires || {}), [s.id]: true }; if (this.hasard() < d.chance + (e.parts.bleus || 0) * (d.chanceParPart || 0)) { a = x; break; } }
        if (!a) continue;
      }
      else if (d.type === 'localPlein') { if (e.local !== d.local || this.equipePleine() || this.placesLibres() > 0 || this.tutoriel) continue; }
      else if (d.type === 'drapeau') { if (!e.drapeaux[d.drapeau]) continue; }
      else if (d.type === 'equipe') { if (e.equipe.length < d.n || this.enMission().length) continue; }
      else if (d.type === 'argent') { if (e.argent < d.min) continue; }
      else if (d.type === 'missionDe') { if (!e.drapeaux['missionFaite_' + d.recrue]) continue; }
      else if (d.type === 'demande') { if (this.tutoriel || !e.equipe.some((t) => t.demande)) continue; }
      else if (d.type === 'veutPartir') { if (this.tutoriel || !e.equipe.some((t) => t.veutPartir && !this.enMission().some((x) => this.techsDe(x).includes(t.id)))) continue; }
      else continue;
      const vars = this.varsScene(s); if (dossier) vars.client = (this.client(dossier.client) || {}).nom || '';
      const sj = s.variantes ? { ...s, ...this.D.scenes.variantes[s.variantes][vars.variante] } : s;
      if (sj.choix.every((c) => !this.choixPossible(c))) { if (!s.repetable) e.scenesVues.push(s.id); continue; }
      e.scene = { id: s.id, affaire: a ? a.id : null, vars, depuis: e.t };
      e.scenesCompte = { ...(e.scenesCompte || {}), [s.id]: ((e.scenesCompte || {})[s.id] || 0) + 1 };
      if (d.intervalleMin) e.scenesReport[s.id] = e.t + d.intervalleMin;
      if (RY && RY.types.includes(d.type)) e.imprevuLibre = e.t + RY.ecartImprevus;
      this.emettre('scene', { scene: s, affaire: a });
      return;
    }
  }
  // Valeurs propres à une scène au moment où elle s'ouvre (montant, variante, auditeur).
  // Rachat d'un concurrent à l'initiative du joueur (depuis la fiche de son agence) quand sa part est assez basse.
  rachatPossible(camp = 'jaunes') {
    const e = this.e; if (this.tutoriel || !e.parts || e.drapeaux[camp + '_absorbes'] || e.scene) return false;
    return e.parts[camp] < this.R.parts.seuilAbsorption;
  }
  proposerRachat(camp = 'jaunes') {
    if (!this.rachatPossible(camp)) return false;
    const s = this.D.scenes.scenes.find((x) => x.id === 'rachat_' + camp); if (!s) return false;
    delete this.e.scenesReport[s.id];
    this.e.scene = { id: s.id, affaire: null, vars: this.varsScene(s) };
    this.emettre('scene', { scene: s, affaire: null });
    return true;
  }

  varsScene(s) {
    const v = {};
    const aud = this.D.textes.auditeurs || ['L’auditeur']; v.auditeur = aud[Math.floor(this.hasard() * aud.length)];
    if (s.calcul === 'fraisGestion') v.montant = this.montantFraisGestion();
    const m = this.meilleurTech(); if (m) { v.tech = m.prenom; v.salaireTech = this.salaire(m); }
    const d = s.declencheur || {};
    const cible = d.type === 'demande' ? this.e.equipe.find((t) => t.demande) : d.type === 'veutPartir' ? this.e.equipe.find((t) => t.veutPartir) : null;
    if (cible) { v.techId = cible.id; v.tech = cible.prenom; v.etoiles = cible.etoiles; if (cible.demande) { v.ancien = cible.demande.ancien; v.nouveau = cible.demande.nouveau; v.moitie = Math.round((cible.demande.ancien + cible.demande.nouveau) / 20) * 10; } v.salaireTech = this.salaire(cible); v.prime = ((this.R.equipe || {}).demission || {}).prime; }
    if (s.variantes === 'auditClient') {
      const L = this.e.rapports || [], n = Math.max(1, L.length);
      const mauvais = L.filter((x) => x.conteste || x.style === 'express').length / n, bons = L.filter((x) => x.style === 'soigne' || x.relu).length / n;
      v.variante = mauvais > 0.35 ? 'mauvais' : bons >= 0.4 && mauvais < 0.15 ? 'bon' : 'moyen';
      const cs = this.D.clients.clients.filter((c) => (this.e.clientsFideles || []).some((f) => f.client === c.id)); const c = cs.length ? cs[Math.floor(this.hasard() * cs.length)] : this.D.clients.clients[0]; v.client = c.nom;
    }
    if (s.variantes === 'cofrac') v.variante = this.etalonne() ? 'conforme' : 'ecarts';
    return v;
  }
  // La scène telle qu'elle se joue : avec sa variante éventuelle.
  sceneJouee(id = this.e.scene && this.e.scene.id) {
    const s = this.scene(id); if (!s) return null;
    const v = this.e.scene && this.e.scene.vars;
    if (s.variantes && v && v.variante) return { ...s, ...this.D.scenes.variantes[s.variantes][v.variante] };
    return s;
  }
  choixPossible(c) {
    const k = c.condition || {};
    if (k.argentMin && this.e.argent < k.argentMin) return false;
    if (k.pasDansEquipe && this.e.equipe.some((t) => t.id === k.pasDansEquipe)) return false;
    if (k.localEst && this.e.local !== k.localEst) return false;
    if (k.drapeau && !this.e.drapeaux[k.drapeau]) return false;
    if (k.reputationMin && this.e.reputation < k.reputationMin) return false;
    return true;
  }
  // Temps réel : un imprévu resté sans réponse trop longtemps est tranché par Gérard (choix « defaut », sinon le dernier possible).
  delaiImprevu() {
    const I = this.R.imprevus, sc = this.e.scene, s = sc && this.scene(sc.id);
    if (!I || !s || !this.tempsReel() || !(I.types || []).includes(s.declencheur.type)) return null;
    return (sc.depuis ?? this.e.t) + I.delaiSecondes - this.e.t;
  }
  choixParDefaut() {
    const sj = this.sceneJouee(); if (!sj) return null;
    const P = sj.choix.filter((c) => this.choixPossible(c));
    return P.find((c) => c.defaut) || P[P.length - 1] || null;
  }
  trancherSiOublie() {
    const d = this.delaiImprevu(); if (d == null || d > 0) return null;
    const sj = this.sceneJouee(), c = this.choixParDefaut(); if (!c) return null;
    const r = this.choisir(c.id); if (!r) return null;
    const L = this.e.tranches || (this.e.tranches = []);
    L.push({ t: this.e.t, titre: sj.titre, choix: c.texte, reponse: c.reponse || '' }); if (L.length > 8) L.shift();
    this.emettre('trancheSansToi', r);
    return r;
  }

  choisir(choixId) {
    const e = this.e; if (!e.scene) return null;
    const s = this.sceneJouee(); const c = s.choix.find((x) => x.id === choixId);
    this._vars = e.scene.vars || {};
    if (!c || !this.choixPossible(c)) return null;
    const a = this.affaire(e.scene.affaire);
    if (!s.repetable) e.scenesVues.push(s.id);
    e.scene = null; this.souffler();
    if (c.drapeau) e.drapeaux[c.drapeau] = true;
    this._sceneChoisie = s.id;
    const resultat = this.appliquer(c.effets || {}, a) || '';
    this._sceneChoisie = null;
    if (s.fin) e.chapitre = Math.max(e.chapitre || 1, 2);
    const r = { scene: s, choix: c, reponse: c.reponse || '', resultat, fin: s.fin || null };
    this.emettre('sceneChoisie', r);
    return r;
  }
  // Après un dilemme ou un chapitre : rien de nouveau à trancher pendant ecartScenesReel secondes réelles.
  souffler() { const s = this.R.cadenceImprevus && this.R.cadenceImprevus.ecartScenesReel; if (s && !this.tutoriel && !this.absence) this.e.sceneLibre = this.e.t + s / Math.min(this.echelle(), this.R.elan ? this.R.elan.echelle : 1); }
  // Applique des effets ; renvoie un texte de résultat éventuel (hasard, contrat perdu…).
  appliquer(f, a) {
    const e = this.e; let texte = '';
    if (f.chance != null && this.hasard() >= f.chance) return null;
    if (f.argent) { e.argent += f.argent; this.emettre('argent', { delta: f.argent, motif: 'scène' }); }
    if (f.reputation) e.reputation = Math.max(0, Math.min(5, Math.round((e.reputation + f.reputation) * 100) / 100));
    if (f.credit) this.crediter(f.credit);
    if (a && f.argentPart) { const m = Math.round(a.prix * f.argentPart / 10) * 10; e.argent += m; this.emettre('argent', { delta: m, motif: m < 0 ? 'Geste commercial' : 'scène' }); }
    if (a && f.dossier) this.ouvrirDossier(a);
    if (f.moral) e.moral = Math.max(0, Math.min(100, e.moral + f.moral));
    if (a && f.dureeMission && a.etape === 'mission') { a.fin += f.dureeMission; a.duree += f.dureeMission; }
    if (a && f.incomplet && !this.tutoriel) a.incomplet = true; // première mission : un seul imprévu, sans suite
    if (a && f.paiementRetard) a.paiementFacteur = f.paiementRetard;
    if (a && f.prixFacteur) a.prix = Math.round(a.prix * f.prixFacteur / 10) * 10;
    if (a && f.refaireLabo) { a.incomplet = false; a.etape = 'labo'; a.duree = f.refaireLabo; a.fin = e.t + f.refaireLabo; }
    if (f.plusTard) { const p = f.plusTard; e.plusTard.push({ t: e.t + p.apres, texte: p.texte, effets: { chance: p.chance, reputation: p.reputation, argent: p.argent, ...(p.effets || {}) } }); }
    if (f.reporter && this._sceneChoisie) { const id = this._sceneChoisie; e.scenesVues = e.scenesVues.filter((x) => x !== id); e.scenesReport[id] = e.t + f.reporter; }
    if (f.absorber) this.absorber(f.absorber);
    if (f.demenager) this.demenager();
    if (f.etalonnage) e.etalonneJusqua = e.t + this.dureeEtalonnage();
    if (f.reporterScene) { e.periodiques = e.periodiques || {}; e.periodiques[f.reporterScene.id] = e.t + f.reporterScene.apres; }
    if (f.payerVar) {
      const m = Math.round(((this._vars || {}).montant || 0) * f.payerVar / 10) * 10;
      this.depenser(m, 'Frais de gestion'); e.chiffreFacture = e.stats.chiffre;
    }
    if (a && f.annuler) {
      a.etape = 'perdu'; a.annulee = true;
      const g = Math.round(a.prix * f.annuler.facture / 10) * 10;
      if (g > 0) { e.argent += g; e.stats.chiffre += g; e.encaissements.push({ t: e.t, montant: g }); this.emettre('argent', { delta: g, motif: 'annulation' }); }
    }
    if (a && f.fideleClient) { const c = this.client(a.client); e.clientsFideles.push({ id: a.client + '_fidele', prix: c ? c.prix : 1000 }); }
    if (f.appelSecours) this.nouvelAppel();
    if (f.fideles) { for (let i = 0; i < f.fideles; i++) e.clientsFideles.push({ id: 'repris_' + f.fideles + '_' + i + '_' + Math.round(e.t), prix: 1500 }); }
    if (f.partsVers) this.deplacerParts(f.partsVers.camp, { bleus: 1 }, f.partsVers.points);
    if (f.recrue) this.embaucher(f.recrue, true);
    if (f.recrueSuivante) { const c = this.candidats()[0]; if (c) this.embaucher(c.id); }
    if (f.piece) { e.pieces[f.piece] = Math.min(5, (e.pieces[f.piece] || 1) + 1); }
    if (f.etoileRecrue) { const t = e.equipe.find((x) => x.id === f.etoileRecrue); if (t) t.etoiles = Math.min(5, t.etoiles + 1); }
    if (f.contrat) e.contrats.push({ montant: f.contrat.montant, debut: e.t, fin: e.t + (this.D.scenes.contrat?.dureeSecondes || 1800) });
    if (f.contratSiReputation) {
      const k = f.contratSiReputation;
      if (e.reputation >= k.min) e.contrats.push({ montant: k.montant, debut: e.t, fin: e.t + (this.D.scenes.contrat?.dureeSecondes || 1800) });
      else texte = k.perdu;
    }
    if (f.metier) {
      e.argent -= f.metier.prix; e.stats.depenses += f.metier.prix; this.emettre('argent', { delta: -f.metier.prix, motif: 'matériel' });
      if (!e.metiers.includes(f.metier.id)) { e.metiers.push(f.metier.id); this.habiliter(e.equipe.find((t) => t.joueur) || e.equipe[0], f.metier.id); }
      if (f.metier.id === 'rejets') e.kitsRejets = (e.kitsRejets || 0) + 1; else e.pompes += 2;
    }
    if (f.reponseDemande) { const t = this.techCible(); if (t && t.demande) {
      const D0 = t.demande, grille = this.R.salaires.technicien[t.etoiles] || 1;
      const vise = f.reponseDemande === 'oui' ? D0.nouveau : f.reponseDemande === 'moitie' ? (D0.ancien + D0.nouveau) / 2 : D0.ancien;
      t.augmentation = Math.round((vise / grille - 1) * 1000) / 1000;
      if (f.reponseDemande === 'moitie') t.mecontent = (t.mecontent || 0) + 0.5;
      if (f.reponseDemande === 'non') t.mecontent = (t.mecontent || 0) + 1;
      if (f.reponseDemande === 'oui') t.mecontent = Math.max(0, (t.mecontent || 0) - 1);
      t.demande = null; } }
    if (f.retenirCible) { const t = this.techCible(); if (t) { t.augmentation = Math.round(((t.augmentation || 0) + f.retenirCible) * 1000) / 1000; t.mecontent = 0; t.veutPartir = false; } }
    if (f.primeCible) { const t = this.techCible(); if (t) { this.depenser(f.primeCible, 'Prime'); t.mecontent = Math.max(0, (t.mecontent || 0) - 1); t.veutPartir = false; } }
    if (f.perdreCible) { const t = this.techCible(); if (t) { e.equipe = e.equipe.filter((x) => x !== t); this.retirerDeFile && Object.values(this.files ? this.files() : {}); if (this.e.files) delete this.e.files[t.id]; e.drapeaux['parti_' + t.id] = true; this.emettre('depart', t); } }
    if (f.augmenterMeilleur) { const t = this.meilleurTech(); if (t) t.augmentation = Math.round(((t.augmentation || 0) + f.augmenterMeilleur) * 100) / 100; }
    if (f.perdreMeilleur) { const t = this.meilleurTech(); if (t && !this.enMission().some((x) => this.techsDe(x).includes(t.id))) { e.equipe = e.equipe.filter((x) => x !== t); e.drapeaux['parti_' + t.id] = true; this.emettre('depart', t); } }
    if (f.chefEquipe) { const t = this.meilleurTech(); if (t) { t.chef = true; t.augmentation = Math.round(((t.augmentation || 0) + f.chefEquipe) * 100) / 100; } }
    if (a && f.humeur && this.R.humeur) this.humeur(a.client, f.humeur);
    if (a && f.chanceDevis) a.chance = Math.max(0, Math.min(0.98, (a.chance || 0) + f.chanceDevis));
    if (f.hasard) { const h = f.hasard, x = this.hasard() < h.chance ? h.oui : h.non; this.appliquer(x, a); texte = x.texte || ''; }
    return texte;
  }

  // ---------- Humeur des clients ----------
  humeurDe(id) { return (this.e.humeurs || {})[id] || 0; }
  humeur(id, delta) {
    const H = this.R.humeur, h = this.e.humeurs || (this.e.humeurs = {});
    h[id] = Math.max(-3, Math.min(3, (h[id] || 0) + delta));
    if (h[id] <= H.seuilDepart) {
      h[id] = 0; (this.e.clientsFaches || (this.e.clientsFaches = {}))[id] = this.e.t + H.departSecondes;
      if (this.e.parts && !this.e.drapeaux.jaunes_absorbes) this.deplacerParts('jaunes', { bleus: 1 }, 1);
      this.emettre('clientFache', this.client(id));
    }
  }
  clientFache(id) { if (this.boudeCredit(id)) return true; return ((this.e.clientsFaches || {})[id] || 0) > this.e.t; }

  // ---------- Équipe : démissions ----------
  sousPaye(t) { return !t.joueur && this.salaire(t) < (this.R.salaires.technicien[t.etoiles] || 0) * 0.97; }
  risqueDemission(dt) {
    const K = ((this.R.equipe || {}).demission); if (!K) return;
    for (const t of this.e.equipe) {
      if (t.joueur || t.interim || t.veutPartir || t.demande || t.fidele) continue;
      const p = K.baseParMinute + (t.mecontent || 0) * K.parMecontentement + (this.e.moral < this.R.moral.bas ? K.moralBas : 0) + (this.sousPaye(t) ? K.sousPaye : 0);
      if (this.hasard() < p * dt / 60) { t.veutPartir = true; this.emettre('veutPartir', t); }
    }
  }
  techCible() { const id = (this._vars || {}).techId; return id && this.e.equipe.find((t) => t.id === id); }

  // ---------- La ville grandit : quartiers à ouvrir, entreprises qui s'installent ----------
  quartiersE() { return this.e.quartiers || (this.e.quartiers = []); }
  chantiersE() { return this.e.chantiers || (this.e.chantiers = {}); }
  quartier(id) { return ((this.D.ville || {}).quartiers || []).find((q) => q.id === id); }
  batimentDef(id) { const t = this.terrainDef(id); if (t) return { ...t, quartier: this.D.terrains.quartier, terrain: true }; return ((this.D.ville || {}).batiments || []).find((b) => b.id === id); }
  conditionsQuartier(id) {
    const q = this.quartier(id), C = q.conditions || {};
    return { missions: this.e.stats.missions >= (C.missions || 0), reputation: this.e.reputation >= (C.reputation || 0), argent: this.e.argent >= q.prix };
  }
  quartierOuvrable(id) { const c = this.conditionsQuartier(id); return !this.tutoriel && !this.quartiersE().includes(id) && c.missions && c.reputation; }
  ouvrirQuartier(id) {
    const q = this.quartier(id); if (!q || !this.quartierOuvrable(id) || this.e.argent < q.prix) return false;
    this.depenser(q.prix, q.nom);
    this.quartiersE().push(id);
    // Chaque entreprise du quartier construit ses locaux, l'une après l'autre.
    const clients = this.D.clients.clients.filter((c) => { const b = this.batimentDef(c.batiment); return b && b.quartier === id; });
    clients.forEach((c, i) => { const debut = this.e.t + 3 + i * (q.ecartChantiers || 40); this.chantiersE()[c.batiment] = { debut, fin: debut + (q.chantierSecondes || 60), client: c.id }; });
    this.emettre('quartierOuvert', q);
    return true;
  }
  // Un client est démarchable si son bâtiment existe : quartier ouvert et chantier fini.
  clientInstalle(c) {
    const b = this.batimentDef(c.batiment); if (!b || !b.quartier) return true;
    if (!this.quartiersE().includes(b.quartier)) return false;
    const ch = this.chantiersE()[b.id]; return !ch || this.e.t >= ch.fin;
  }
  // Ce que la carte doit montrer pour un bâtiment : ['cache' | 'chantier' | 'visible', avancement].
  etatBatiment(b) {
    if (b.quartier && !this.quartiersE().includes(b.quartier)) return ['cache', 0];
    const ch = this.chantiersE()[b.id];
    if (ch && this.e.t < ch.fin) return ['chantier', Math.max(0, (this.e.t - ch.debut) / (ch.fin - ch.debut))];
    if (b.quartier && !ch) return ['cache', 0];
    return ['visible', 1];
  }
  majQuartiers() {
    if (this.tutoriel) return; this.majTerrains();
    for (const q of (this.D.ville || {}).quartiers || []) {
      const cle = 'quartierDispo_' + q.id;
      if (!this.e.drapeaux[cle] && this.quartierOuvrable(q.id)) { this.e.drapeaux[cle] = true; this.emettre('quartierDispo', q); }
    }
    // Quartier déjà ouvert mais nouvelle entreprise arrivée (mise à jour du jeu) : elle construit ses locaux à son tour.
    for (const id of this.quartiersE()) {
      const q = this.quartier(id); if (!q) continue; const C = this.chantiersE();
      const nouveaux = this.D.clients.clients.filter((c) => { const b = this.batimentDef(c.batiment); return b && b.quartier === id && !C[c.batiment]; });
      nouveaux.forEach((c, i) => { const debut = this.e.t + 3 + i * (q.ecartChantiers || 40); C[c.batiment] = { debut, fin: debut + (q.chantierSecondes || 60), client: c.id }; });
    }
    for (const [id, ch] of Object.entries(this.chantiersE())) {
      if (ch.fini || this.e.t < ch.fin) continue;
      ch.fini = true;
      this.emettre('chantierFini', { batiment: id, client: ch.client && this.client(ch.client), local: ch.local });
      // La nouvelle entreprise appelle vite : elle a entendu parler de nous.
      if (ch.client && this.e.prochainAppel > this.e.t + 20) this.e.prochainAppel = this.e.t + 20;
    }
  }

  // ---------- Planning : une file de missions par technicien ----------
  files() { return this.e.files || (this.e.files = {}); }
  fileDe(techId) { const F = this.files(); return (F[techId] || (F[techId] = [])).filter((id) => { const a = this.affaire(id); return a && a.etape === 'aPlanifier'; }); }
  techDeFile(affaireId) { for (const [k, l] of Object.entries(this.files())) if (l.includes(affaireId)) return k; return null; }
  // Mission déjà confiée à quelqu'un, qui partira toute seule : le technicien, sinon null.
  reservee(a) { return a && a.etape === 'aPlanifier' ? this.techDeFile(a.id) : null; }
  retirerDeFile(affaireId) { for (const l of Object.values(this.files())) { const i = l.indexOf(affaireId); if (i >= 0) l.splice(i, 1); } }
  mettreEnFile(affaireId, techId, position = null) {
    const a = this.affaire(affaireId); if (!a || a.etape !== 'aPlanifier' || !this.e.equipe.some((t) => t.id === techId)) return false;
    this.retirerDeFile(affaireId);
    const l = this.files()[techId] || (this.files()[techId] = []);
    if (position == null || position >= l.length) l.push(affaireId); else l.splice(Math.max(0, position), 0, affaireId);
    this.emettre('planning', { affaire: a, tech: techId });
    return true;
  }
  // Départs automatiques : un technicien libre part sur la première mission de sa file si tout est là.
  // Planning automatique : la mission va dans la file du technicien qui sera libre le plus tôt.
  planningAuto() { const d = this.e.drapeaux.planningAuto; return d != null ? !!d : !!(this.R.planning && this.R.planning.autoParDefaut && this.tempsReel()); }
  planifierAuto(a) {
    const n = (this.metierDe(a) || {}).techniciensParMission || 1; if (n > 1) return false;
    const charge = (t) => this.fileDe(t.id).length + (this.enMission().some((x) => this.techsDe(x).includes(t.id)) ? 1 : 0);
    const t = this.e.equipe.filter((x) => !(x.formationFin > this.e.t)).sort((x, y) => charge(x) - charge(y) || (x.fatigue || 0) - (y.fatigue || 0))[0];
    if (!t) return false;
    this.mettreEnFile(a.id, t.id); return true;
  }
  // À qui confier la suite quand la mission ne peut pas partir tout de suite.
  techPourSuite(a) {
    const m = this.metierDe(a); if ((m.techniciensParMission || 1) > 1) return null;
    const charge = (t) => this.fileDe(t.id).length + (this.enMission().some((x) => this.techsDe(x).includes(t.id)) ? 1 : 0);
    return this.e.equipe.filter((t) => !(t.formationFin > this.e.t) && this.habilite(t, m.id)).sort((x, y) => charge(x) - charge(y) || (x.fatigue || 0) - (y.fatigue || 0))[0] || null;
  }
  lancerFiles() {
    const libres = new Set(this.techniciensLibres().map((t) => t.id));
    for (const [techId, l] of Object.entries(this.files())) {
      const propre = this.fileDe(techId); this.files()[techId] = propre;
      if (!libres.has(techId) || !propre.length) continue;
      const a = this.affaire(propre[0]);
      if (this.manque(a)) continue;
      if (this.lancerMission(a.id, techId)) { a.parFile = true; libres.delete(techId); }
    }
  }
  // Estimation de la durée d'une mission pour un technicien (pour la frise du planning).
  dureeEstimee(a, tech, precedente) {
    const c = this.client(a.client), PL = this.R.planning || {};
    const vitesse = (this.R.etoiles[tech.etoiles] || {}).vitesse || 1;
    let d = R.dureeMissionSecondes(this.R, c, false) / vitesse * (1 - this.bonus('mission')) * this.facteurMoral();
    if (precedente && this.client(precedente.client).secteur === c.secteur) d *= PL.tourneeDuree || 1;
    return d;
  }
  // Frise d'un technicien : mission en cours puis sa file, avec heures de début estimées.
  frise(techId) {
    const t = this.e.equipe.find((x) => x.id === techId); if (!t) return [];
    const out = []; let h = this.e.t, prec = null;
    const enCours = this.enMission().find((a) => this.techsDe(a).includes(techId));
    if (t.formationFin > this.e.t) { out.push({ type: 'formation', debut: this.e.t, fin: t.formationFin }); h = t.formationFin; }
    if (enCours) { out.push({ type: 'mission', affaire: enCours, debut: enCours.debutMission, fin: enCours.fin }); h = Math.max(h, enCours.fin); prec = enCours; }
    for (const id of this.fileDe(techId)) {
      const a = this.affaire(id), d = this.dureeEstimee(a, t, prec);
      const tournee = !!prec && this.client(prec.client).secteur === this.client(a.client).secteur;
      h = this.aOuverture(h); // la nuit, le départ attend l’ouverture des bureaux
      out.push({ type: 'file', affaire: a, debut: h, fin: h + d, tournee, retard: !!(a.limite && h + d > a.limite) });
      h += d; prec = a;
    }
    return out;
  }

  // ---------- Appels d'offres (data/appelsOffres.json) ----------
  aoEtat() { return this.e.ao || (this.e.ao = { actuel: null, prochain: null, contrats: [], gagnes: 0, perdus: 0 }); }
  aoActuel() { return this.aoEtat().actuel; }
  lotsPossibles() {
    const metiers = new Set(this.e.metiers || [this.e.metier]);
    const pris = new Set(this.e.affaires.filter((x) => !['fini', 'perdu'].includes(x.etape)).map((x) => x.client));
    return this.D.appelsOffres.lots.filter((l) => metiers.has(l.metier) && !pris.has(l.client) && !this.aoEtat().contrats.some((c) => c.client === l.client && !c.clos));
  }
  majAppelsOffres() {
    const e = this.e, A = this.D.appelsOffres, S = this.aoEtat();
    if (this.tutoriel || e.stats.missions < A.premierApresMissions) return;
    if (S.prochain == null) S.prochain = e.t + 60;
    if (!S.actuel && e.t >= S.prochain && !e.scene) {
      const lots = this.lotsPossibles();
      if (!lots.length) { S.prochain = e.t + 120; }
      else {
        const lot = lots[Math.floor(this.hasard() * lots.length)];
        S.actuel = { lot: lot.id, etat: 'ouvert', fin: e.t + A.reponseSecondes, offre: null, memoire: false };
        this.emettre('aoNouveau', S.actuel);
      }
    }
    const ao = S.actuel;
    if (ao && ao.etat === 'ouvert' && e.t >= ao.fin) { S.actuel = null; this.planifierAO(); this.emettre('aoRate', ao); }
    if (ao && ao.etat === 'depose' && e.t >= ao.fin) this.ouvrirPlis();
    // Date limite des contrats en cours.
    for (const c of S.contrats) {
      if (c.clos || c.retard || e.t < c.fin) continue;
      c.retard = true;
      const restes = e.affaires.filter((x) => x.contrat === c.id && ['aPlanifier', 'mission', 'labo', 'rapport', 'redaction'].includes(x.etape));
      for (const x of restes) x.prix = Math.round(x.prix * (1 - A.retard.penalite) / 10) * 10;
      e.reputation = Math.max(0, Math.round((e.reputation + A.retard.reputation) * 100) / 100);
      this.emettre('contratRetard', { contrat: c, restes: restes.length });
    }
  }
  planifierAO() { const [a, b] = this.D.appelsOffres.intervalle; this.aoEtat().prochain = this.e.t + (a + this.hasard() * (b - a)) * (this.mecanique().aoFrequence || 1); }
  lotAO(id) { return this.D.appelsOffres.lots.find((l) => l.id === id); }
  prixMissionAO(lot, facteur = 1) { const c = this.client(lot.client); return Math.round(c.prix * facteur / 10) * 10; }
  noteTechnique(memoire) {
    const T = this.D.appelsOffres.technique, e = this.e;
    const etoiles = e.equipe.reduce((s, t) => s + t.etoiles, 0) / Math.max(1, e.equipe.length);
    return Math.min(100, Math.round(T.base + e.reputation * T.parEtoileReputation + (this.etalonne() ? T.etalonne : 0) + (e.drapeaux.cofrac_ok ? T.cofrac : 0) + etoiles * T.parEtoileMoyenneEquipe + (memoire ? this.D.appelsOffres.memoire.bonus : 0)));
  }
  deposerOffre(offreId, memoire) {
    const S = this.aoEtat(), ao = S.actuel, A = this.D.appelsOffres;
    if (!ao || ao.etat !== 'ouvert') return false;
    const o = A.offres.find((x) => x.id === offreId); if (!o) return false;
    if (memoire) { if (this.e.argent < A.memoire.prix) return false; this.depenser(A.memoire.prix, A.memoire.nom); }
    Object.assign(ao, { etat: 'depose', offre: offreId, memoire: !!memoire, fin: this.e.t + A.ouvertureSecondes });
    this.emettre('aoDepose', ao);
    return true;
  }
  renoncerAO() { const S = this.aoEtat(); if (!S.actuel || S.actuel.etat !== 'ouvert') return; S.actuel = null; this.planifierAO(); }
  ouvrirPlis() {
    const S = this.aoEtat(), ao = S.actuel, A = this.D.appelsOffres, e = this.e, lot = this.lotAO(ao.lot);
    const base = this.prixMissionAO(lot) * lot.missions;
    const alea = (k) => 1 + (this.hasard() * 2 - 1) * k;
    const offres = [{ camp: 'bleus', prix: Math.round(base * A.offres.find((x) => x.id === ao.offre).facteur / 10) * 10, technique: this.noteTechnique(ao.memoire) }];
    for (const [camp, C] of Object.entries(A.concurrents)) {
      if (e.drapeaux[camp + '_absorbes']) continue;
      if (C.chance != null && this.hasard() > C.chance) continue;
      // Plus les Bleus prennent de parts, plus les Jaunes cassent leurs prix.
      const f = Math.max(C.prixMin || 0, C.prixFacteur - (C.agressiviteParPart || 0) * Math.max(0, (e.parts.bleus || 0) - 5));
      offres.push({ camp, prix: Math.round(base * f * alea(A.alea.prix) / 10) * 10, technique: Math.round(C.technique + (this.hasard() * 2 - 1) * A.alea.technique) });
    }
    const pmin = Math.min(...offres.map((x) => x.prix));
    for (const x of offres) x.score = Math.round(A.poids.prix * 100 * pmin / x.prix + A.poids.technique * x.technique);
    offres.sort((a, b) => b.score - a.score);
    const gagne = offres[0].camp === 'bleus';
    Object.assign(ao, { etat: 'resultat', classement: offres, gagne });
    if (gagne) {
      S.gagnes++;
      const prixMission = Math.round(offres.find((x) => x.camp === 'bleus').prix / lot.missions / 10) * 10;
      const c = { id: 'C' + (S.contrats.length + 1), lot: lot.id, client: lot.client, total: lot.missions, faites: 0, debut: e.t, fin: e.t + lot.delaiSecondes, prixMission };
      S.contrats.push(c);
      for (let i = 0; i < lot.missions; i++) e.affaires.push({ id: 'A' + (++e.numeroAffaire), client: lot.client, etape: 'aPlanifier', debut: e.t, signe: e.t, fin: null, niveau: 'normal', prix: prixMission, style: null, contrat: c.id, numContrat: i + 1 });
      e.reputation = Math.min(5, Math.round((e.reputation + A.gain.reputation) * 100) / 100);
      this.deplacerParts('bleus', e.drapeaux.jaunes_absorbes ? { verts: 1, rouges: 0.5, independants: 1 } : { jaunes: 1, independants: 0.4 }, A.gain.parts);
    } else {
      S.perdus++;
      if (!e.drapeaux[offres[0].camp + '_absorbes']) this.deplacerParts(offres[0].camp, { independants: 1, bleus: 0.3 }, A.perdu.partsAuGagnant);
    }
    this.emettre('aoResultat', ao);
  }
  fermerResultatAO() { const S = this.aoEtat(); if (S.actuel && S.actuel.etat === 'resultat') { S.actuel = null; this.planifierAO(); } }
  contrat(id) { return this.aoEtat().contrats.find((c) => c.id === id); }
  missionContratFaite(a) {
    const c = this.contrat(a.contrat); if (!c || c.clos) return;
    c.faites++;
    if (c.faites >= c.total) {
      c.clos = true;
      if (!c.retard) { const A = this.D.appelsOffres; this.e.reputation = Math.min(5, Math.round((this.e.reputation + A.gain.finiATemps) * 100) / 100); }
      if (c.national && !c.retard) { const K = this.R.direction.contrats; this.e.drapeaux.national_fini = true; if (this.absence) this.e.coffre += c.prime; else this.e.argent += c.prime; this.e.reputation = Math.min(5, Math.round((this.e.reputation + K.reputation) * 100) / 100); this.emettre('nationalFini', { groupe: (this.groupeNational(c.national) || {}).nom, prime: c.prime }); return; }
      this.emettre('contratFini', c);
    }
  }

  // ---------- Parts de marché (fiche : « Comment les parts de marché bougent ») ----------
  // Prend « points » aux camps de « depuis » (pondérés) et les donne à « vers ».
  deplacerParts(vers, depuis, points) {
    const p = this.e.parts; if (!p || points <= 0 || this.e.drapeaux[vers + '_absorbes']) return 0;
    if (vers === 'bleus') { // jeu fermé : les gérants gardent les clients, la conquête se fait en jouant ; chaque agence du réseau rend la suivante plus dure
      points *= (this.absence && !this.tempsReel() ? (this.R.absence.partsBleus ?? 1) : 1) / (1 + ((this.R.prestige || {}).partsDifficulteParAgence || 0) * (this.e.reseau || []).length);
      if (points <= 0) return 0;
    }
    const min = (c) => (c === 'bleus' ? this.R.parts.bleusMin : 0);
    const total = Object.entries(depuis).reduce((s, [c, w]) => s + (p[c] > min(c) ? w : 0), 0);
    let donne = 0;
    for (const [c, w] of Object.entries(depuis)) {
      if (p[c] <= min(c) || !total) continue;
      const x = Math.min(p[c] - min(c), points * w / total);
      p[c] -= x; donne += x;
    }
    p[vers] += donne;
    return donne;
  }
  clientSigne(a) {
    const P = this.R.parts, c = this.client(a.client);
    const pts = P.gainParClient.base + P.gainParClient.parMille * ((c ? c.prix : 1000) / 1000);
    const depuis = { ...P.prisSur }; if (this.e.drapeaux.jaunes_absorbes) delete depuis.jaunes;
    const gain = this.deplacerParts('bleus', depuis, pts);
    this.emettre('parts', gain);
  }
  clientPerdu() {
    if (this.e.drapeaux.jaunes_absorbes) return;
    let pts = this.R.parts.clientPerduVersJaunes;
    if (this.absence && !this.tempsReel()) { // jeu fermé : les devis perdus comptent dans le plafond de reprise des Jaunes (parts.absence.max)
      pts = Math.min(pts, this.R.parts.absence.max - (this._repris || 0)); if (pts <= 0) return;
      this._repris = (this._repris || 0) + this.deplacerParts('jaunes', { independants: 1, bleus: 0.3 }, pts); return;
    }
    this.deplacerParts('jaunes', { independants: 1, bleus: 0.3 }, pts);
  }
  majParts(dt) {
    const P = this.R.parts, e = this.e; if (!e.parts || e.drapeaux.jaunes_absorbes || this.tutoriel) return;
    if (this.absence && !this.tempsReel()) {
      // Les Jaunes reprennent un peu de terrain pendant l'absence, plafonné.
      const reste = P.absence.max - (this._repris || 0); if (reste <= 0) return;
      const x = Math.min(reste, P.absence.jaunesParHeure * dt / 3600);
      this._repris = (this._repris || 0) + this.deplacerParts('jaunes', { bleus: 1 }, x);
      return;
    }
    const r = e.reputation - P.reputation.seuil;
    if (r > 0) this.deplacerParts('bleus', { jaunes: 1 }, r * P.reputation.parMinute * dt / 60);
  }
  // ---------- Offensives des rivaux (reglages.offensives) ----------
  offensive() { const o = this.e.offensive; if (!o) return null; const O = (this.R.offensives.liste || []).find((x) => x.id === o.id); return O ? { ...O, reste: o.reste, fait: Math.min(O.missions, this.e.stats.missions - o.depart), prime: this.primeOffensive(O) } : null; }
  primeOffensive(O) { const F = this.R.offensives; return Math.round(O.prime * (1 + (F.primeParAgence || 0) * (this.e.reseau || []).length) / 100) * 100; }
  majOffensive(dt) {
    const F = this.R.offensives, e = this.e; if (!F || !e.parts || this.tutoriel || !e.drapeaux.tutorielFini) return;
    const o = e.offensive;
    if (o) {
      const O = this.offensive(); if (!O) { e.offensive = null; return; }
      o.reste -= dt;
      if (O.fait >= O.missions) {
        e.offensive = null; const g = this.deplacerParts('bleus', { [O.camp]: 1 }, O.gain);
        if (this.absence) e.coffre += O.prime; else e.argent += O.prime; e.stats.chiffre += O.prime; this.emettre('argent', { delta: O.prime, motif: 'Offensive' });
        this.emettre('offensive', { O, fin: 'gagnee', g }); this.emettre('parts', g);
      } else if (o.reste <= 0) {
        e.offensive = null; const g = this.deplacerParts(O.camp, { bleus: 1 }, O.perte);
        this.emettre('offensive', { O, fin: 'perdue', g });
      }
      return;
    }
    if (e.offensiveDans == null) e.offensiveDans = F.premiereApres;
    if ((e.offensiveDans -= dt) > 0) return;
    const [a, b] = F.intervalle; e.offensiveDans = a + Math.round(this.hasard() * (b - a));
    const rach = !!e.drapeaux.jaunes_absorbes;
    const L = F.liste.filter((x) => !!x.apres === rach && !e.drapeaux[x.camp + '_absorbes'] && (e.parts[x.camp] || 0) >= 2);
    if (!L.length) return;
    const O = L[Math.floor(this.hasard() * L.length)];
    e.offensive = { id: O.id, reste: O.duree, depart: e.stats.missions };
    this.emettre('offensive', { O: this.offensive(), fin: null });
  }
  absorber(camp) {
    const e = this.e;
    this.deplacerParts('bleus', { [camp]: 1 }, e.parts[camp]);
    e.drapeaux[camp + '_absorbes'] = true;
    e.vehicules += 1; e.pompes += 2;
    this.emettre('absorbe', camp);
  }

  // ---------- Pièces de l'agence ----------
  piece(id) { return this.D.pieces.pieces.find((p) => p.id === id); }
  bonus(effet, metier) {
    const p = (this.D.pieces?.pieces || []).find((x) => x.effet === effet);
    let b = p ? (this.niveauPiece(p.id) - 1) * p.parEtoile : 0;
    if (effet === 'mission' && metier && this.R.jalons) b += this.niveauJalon(metier) * this.R.jalons.vitesseParJalon;
    for (const A of (this.R.ameliorations || {}).liste || []) if (A.effet === effet && (this.e.ameliorations || {})[A.id] && (!A.metier || !metier || A.metier === metier)) b += A.valeur;
    return Math.min(0.75, b);
  }
  // ---------- Événement de la semaine (reglages.semaines), en temps réel ----------
  horloge() { return this._horlogeSim ?? (this._horloge ? this._horloge() : Date.now()); }
  // Heures de bureau (1.0) : les techniciens ne partent en mission qu'en journée (reglages.temps).
  horaires() { const T = this.R.temps, m = this.mecanique().horaires; return m || [T.heureOuverture, T.heureFermeture]; }
  horairesOuverts() {
    if (this.elanActif()) return true; // tu es là : l'équipe part, même le soir
    const [o, fe] = this.horaires(), h = this.tempsReel() && o != null && this.horloge();
    if (!h) return true;
    const d = new Date(h), x = d.getHours() + d.getMinutes() / 60;
    return x >= o && x < fe;
  }
  // Instant de jeu tE, repoussé à l’ouverture des bureaux s’il tombe la nuit.
  aOuverture(tE) {
    const [ho, hf] = this.horaires(), h0 = this.tempsReel() && ho != null && this.horloge(); if (!h0) return tE;
    if (this.elanActif() && tE < this.e.elan.fin) return tE;
    const w = new Date(h0 + this.enReel(tE - this.e.t) * 1000), x = w.getHours() + w.getMinutes() / 60;
    if (x >= ho && x < hf) return tE;
    const o = new Date(w); o.setHours(Math.floor(ho), Math.round((ho % 1) * 60), 0, 0); if (o <= w) o.setDate(o.getDate() + 1);
    return this.e.t + this.enJeu((o.getTime() - h0) / 1000);
  }
  // Prochaine ouverture (ms), pour l'afficher.
  prochaineOuverture() {
    const [ho] = this.horaires(), d = new Date(this.horloge() || Date.now());
    const o = new Date(d); o.setHours(Math.floor(ho), Math.round((ho % 1) * 60), 0, 0);
    if (o <= d) o.setDate(o.getDate() + 1);
    return o.getTime();
  }
  numeroSemaine() { return Math.floor((this.horloge() / 86400000 + 3) / 7); } // semaines commençant le lundi
  semaine() {
    const L = (this.R.semaines || {}).liste || []; if (!L.length || this.tutoriel || this.horloge() == null) return null;
    const n = this.numeroSemaine(); return L[((n % L.length) + L.length) % L.length];
  }
  valeurStat(stat) { return stat.startsWith('metier:') ? ((this.e.parMetier || {})[stat.slice(7)] || 0) : (this.e.stats[stat] || 0); }
  etatSemaine() {
    const ev = this.semaine(); if (!ev) return null; const E = this.e.semaine;
    const v = E && E.n === this.numeroSemaine() ? Math.max(0, this.valeurStat(ev.objectif.stat) - E.depart) : 0;
    const fin = (this.numeroSemaine() + 1) * 7 * 86400000 - 3 * 86400000;
    return { ...ev, valeur: Math.min(v, ev.objectif.n), fait: v >= ev.objectif.n, recupere: !!(E && E.recupere), resteMs: fin - this.horloge() };
  }
  majSemaine() {
    const ev = this.semaine(); if (!ev) return; const n = this.numeroSemaine(), E = this.e.semaine;
    if (!E || E.n !== n) { this.e.semaine = { n, id: ev.id, depart: this.valeurStat(ev.objectif.stat), recupere: false, annonce: false }; if (!this.absence) { this.e.semaine.annonce = true; this.emettre('semaine', ev); } return; }
    if (!E.annonce && !this.absence) { E.annonce = true; this.emettre('semaine', ev); }
    const s = this.etatSemaine(); if (s.fait && !E.signale && !this.absence) { E.signale = true; this.emettre('semaineFinie', ev); }
  }
  recupererSemaine() {
    const s = this.etatSemaine(); if (!s || !s.fait || s.recupere) return 0;
    this.e.semaine.recupere = true; this.e.argent += s.prime; if (s.reputation) this.e.reputation = Math.min(5, Math.round((this.e.reputation + s.reputation) * 100) / 100);
    this.emettre('argent', { delta: s.prime, motif: s.nom }); return s.prime;
  }
  // ---------- Album des clients (reglages.fidelite) ----------
  // ---------- Contrats-cadres (reglages.cadres) ----------
  cadresMax() { const K = this.R.cadres; if (!K) return 0; const n = this.niveauPiece('chef'); return K.max + (n >= 5 ? 2 : n >= 3 ? 1 : 0) * K.maxParChef; }
  cadresActifs() { return (this.e.cadres || []).filter((c) => !c.fini && !c.rompu); }
  offresCadre() { return (this.e.offresCadre || []).filter((o) => o.expire > this.e.t); }
  proposerCadre(id, bonus = 0) {
    const K = this.R.cadres; if (!K || this.tutoriel || !this.tempsReel()) return null;
    if (this.etoilesClient(id) < K.fideliteMin) return null;
    if (this.cadresActifs().some((c) => c.client === id) || this.offresCadre().some((o) => o.client === id)) return null;
    const c = this.client(id); if (!c) return null;
    const o = { id: 'K' + ((this.e.nbCadres = (this.e.nbCadres || 0) + 1)), client: id, parJour: Math.round(c.prix * K.parJourFacteur * (1 + bonus) / 10) * 10, expire: this.e.t + K.offreSecondes };
    (this.e.offresCadre || (this.e.offresCadre = [])).push(o); this.emettre('cadreOffre', o); return o;
  }
  signerCadre(oid) {
    const K = this.R.cadres, o = this.offresCadre().find((x) => x.id === oid); if (!o || this.cadresActifs().length >= this.cadresMax()) return false;
    this.e.offresCadre = this.e.offresCadre.filter((x) => x !== o);
    (this.e.cadres || (this.e.cadres = [])).push({ id: o.id, client: o.client, parJour: o.parJour, debut: this.e.t, fin: this.e.t + K.dureeSecondes, prochaine: this.e.t + 60 });
    this.emettre('cadreSigne', o); return true;
  }
  refuserCadre(oid) { const n = (this.e.offresCadre || []).length; this.e.offresCadre = (this.e.offresCadre || []).filter((x) => x.id !== oid); return this.e.offresCadre.length < n; }
  revenuCadres() { return this.cadresActifs().reduce((s, c) => s + c.parJour / 24, 0); } // € par minute de jeu = par heure réelle
  majCadres() {
    const K = this.R.cadres, e = this.e; if (!K || !e.cadres) return;
    for (const c of e.cadres) {
      if (c.fini || c.rompu) continue;
      if (e.t >= c.fin) { c.fini = true; this.emettre('cadreFini', c); this.proposerCadre(c.client, K.renouvellementBonus); continue; }
      if (e.t >= c.prochaine) {
        c.prochaine = e.t + K.missionSecondes;
        const a = { id: 'A' + (++e.numeroAffaire), client: c.client, etape: 'aPlanifier', debut: e.t, signe: e.t, fin: null, niveau: 'normal', prix: 0, cadre: c.id, limite: e.t + K.delaiSecondes };
        e.affaires.push(a); if (this.planningAuto()) this.planifierAuto(a);
      }
    }
  }
  // Une mission de contrôle livrée en retard : le client rompt le contrat.
  verifierCadre(a) {
    if (!a.cadre || !a.enRetard) return; const c = (this.e.cadres || []).find((x) => x.id === a.cadre); if (!c || c.rompu || c.fini) return;
    c.rompu = true; if (this.R.humeur) this.humeur(c.client, this.R.humeur.retard); this.emettre('cadreRompu', c);
  }
  compterClient(id) {
    const P = this.e.parClient || (this.e.parClient = {}), avant = this.etoilesClient(id);
    P[id] = (P[id] || 0) + 1; const apres = this.etoilesClient(id);
    const V = this.e.servisVille || (this.e.servisVille = {}); V[id] = (V[id] || 0) + 1; // clients servis dans cette ville (remis à zéro au prestige)
    if (apres > avant && !this.tutoriel) this.emettre('fidelite', { client: id, etoiles: apres, palier: this.palierClient(id) });
    this.proposerCadre(id);
  }
  etoilesClient(id) { const L = (this.R.fidelite || {}).paliers || [], n = (this.e.parClient || {})[id] || 0; return L.filter((p) => n >= p.n).length; }
  palierClient(id) { const L = (this.R.fidelite || {}).paliers || [], k = this.etoilesClient(id); return k ? L[k - 1] : null; }
  // ---------- Étoiles de la ville (reglages.etoilesVille) ----------
  etoilesVille() {
    const L = (this.R.etoilesVille || {}).liste || [], e = this.e;
    return L.map((x) => {
      let v = 0, fait = false;
      if (x.type === 'drapeau') { fait = !!e.drapeaux[x.drapeau]; v = fait ? 1 : 0; }
      else if (x.type === 'chiffre') { v = Math.min(1, e.stats.chiffre / x.cible); fait = e.stats.chiffre >= x.cible; }
      else if (x.type === 'maitre') { const q = (e.quartiers || []).length; fait = e.reputation >= x.reputation && q >= x.quartiers; v = Math.min(1, (Math.min(1, e.reputation / x.reputation) + Math.min(1, q / x.quartiers)) / 2); }
      return { ...x, v, fait: fait || ((e.etoilesGagnees || {})[e.region] || []).includes(x.id) };
    });
  }
  majEtoilesVille() {
    const e = this.e, G = e.etoilesGagnees || (e.etoilesGagnees = {}), deja = G[e.region] || (G[e.region] = []);
    // Parties d'avant les étoiles : une agence du réseau a forcément racheté les Jaunes (sans annonce).
    for (const r of e.reseau || []) { const l = G[r.region] || (G[r.region] = []); if (!l.includes('rachat')) l.push('rachat'); }
    for (const x of this.etoilesVille()) if (x.fait && !deja.includes(x.id)) { deja.push(x.id); this.emettre('etoileVille', x); }
    // Fin : toutes les régions ouvertes et les Jaunes rachetés dans la dernière.
    if (!e.drapeaux.empire_complet && e.drapeaux.jaunes_absorbes && (e.reseau || []).length >= this.D.regions.regions.length - 1 && this.empireComplet()) e.drapeaux.empire_complet = true;
  }
  empireComplet() { return this.D.regions.regions.every((r) => this.etatRegion(r.id) === 'ouverte');
  }
  etoilesReseau() { return Object.values(this.e.etoilesGagnees || {}).reduce((s, l) => s + l.length, 0); }
  // ---------- Le point du jour : les 3 choses les plus utiles à faire en revenant ----------
  // Cap du jour (reglages.caps) : une ligne de conduite pour toute l'agence, un changement par jour.
  jourReel() { const d = new Date(this.horloge() || Date.now()); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  cap() { const x = this.e.cap; return x && !this.tutoriel ? ((this.R.caps || {}).liste || []).find((k) => k.id === x.id) || null : null; }
  capModifiable() { return !this.tutoriel && !(this.e.cap && this.e.cap.jour === this.jourReel()); }
  choisirCap(id) {
    if (!this.capModifiable() || !((this.R.caps || {}).liste || []).some((k) => k.id === id)) return false;
    this.e.cap = { id, jour: this.jourReel() }; this.emettre('cap', this.cap()); return true;
  }
  // Diagnostic : la seule chose qui freine l'agence en ce moment, et l'écran où la régler.
  occupation() {
    const e = this.e, eq = e.equipe.length, enM = new Set(this.enMission().flatMap((a) => this.techsDe(a)));
    const L = [{ id: 'equipe', pris: e.equipe.filter((t) => enM.has(t.id) || t.formationFin > e.t).length, total: eq }, { id: 'voitures', pris: this.enMission().length, total: Math.max(e.vehicules, this.enMission().length) }];
    if (e.pompes) L.push({ id: 'pompes', pris: Math.min(e.pompes, this.utilise('pompes')), total: e.pompes });
    return L;
  }
  diagnostic() {
    if (this.tutoriel) return null;
    const A = this.affairesActives(), W = A.filter((a) => a.etape === 'aPlanifier');
    const n = {}; for (const a of W) { if (this.reservee(a)) continue; const m = this.manque(a); if (m && m !== 'horaires') n[m] = (n[m] || 0) + 1; }
    const pire = Object.keys(n).sort((x, y) => n[y] - n[x])[0], v = { n: W.length };
    if (pire === 'technicien' || pire === 'techniciens2') return this.placesLibres() > 0 ? { id: 'technicien', ecran: 'agence:equipe', v } : { id: 'local', ecran: 'agence:ameliorer', v };
    if (pire) return { id: pire, ecran: pire === 'habilitation' ? 'agence:equipe' : 'agence:ameliorer', v };
    const rap = A.filter((a) => a.etape === 'rapport').length; if (rap) return { id: 'rapports', ecran: 'missions', v: { n: rap } };
    const dem = this.demandes().length; if (dem) return { id: 'demandes', ecran: 'demandes', v: { n: dem } };
    if (this.e.moral < this.R.moral.bas) return { id: 'moral', ecran: 'agence:equipe', v };
    if (!W.length && this.techniciensLibres().length && this.horairesOuverts()) return { id: 'clients', ecran: null, v: { n: this.techniciensLibres().length } };
    return { id: 'fluide', ecran: null, v };
  }
  prioritesDuJour() {
    if (this.tutoriel) return [];
    const e = this.e, L = [];
    const o = this.objectifsVisibles().find((x) => x.fini); if (o) L.push({ id: 'objectif', ecran: 'objectifs', icone: 'objectifs', v: { nom: o.nom || o.texte || '' } });
    const pc = this.prochainCoffre();
    if (pc && this.e.argent >= pc.prix && this.e.derniereAbsencePerdu > 0) L.push({ id: 'coffre', ecran: 'agence:ameliorer', icone: 'coffre', v: { p: R.formatArgent(this.e.derniereAbsencePerdu), prix: R.formatArgent(pc.prix) } });
    const sm = this.etatSemaine();
    if (sm && sm.fait && !sm.recupere) L.push({ id: 'semainePrete', ecran: 'objectifs', icone: 'objectifs', v: { prime: sm.prime } });
    const ds = this.defisDuJour(); if (ds.some((d) => d.fait && !d.recupere)) L.push({ id: 'defiPret', ecran: 'objectifs', icone: 'etoile' });
    const G = (this.R.gerants || {}).liste || [];
    const iconeG = (x) => (x.id === 'comptable' ? 'piece' : x.id === 'qualite' ? 'rapport' : x.id === 'chefProjet' ? 'missions' : 'telephone');
    const g = G.find((x) => !this.aGerant(x.id) && e.stats.missions >= this.missionsMinGerant(x));
    if (g) L.push({ id: g.elle ? 'gerant' : 'gerantM', ecran: 'agence:equipe', icone: iconeG(g), v: { prenom: g.prenom, role: g.role.toLowerCase() } });
    const r = (this.D.regions.regions || []).find((x) => this.etatRegion(x.id) === 'possible'); if (r) L.push({ id: 'region', ecran: 'regions', icone: 'carte', v: { nom: r.nom } });
    const q = ((this.D.ville || {}).quartiers || []).find((x) => this.quartierOuvrable(x.id)); if (q) L.push({ id: 'quartier', ecran: 'q_' + q.id, icone: 'carte', v: { nom: q.nom } });
    const f = G.filter((x) => this.aGerant(x.id) && this.prixFormationGerant(x.id) != null && this.prixFormationGerant(x.id) <= e.argent)[0];
    if (f) L.push({ id: 'formation', ecran: 'agence:equipe', icone: iconeG(f), v: { prenom: f.prenom, prix: this.prixFormationGerant(f.id) } });
    const P = (this.D.pieces?.pieces || []).filter((p) => this.niveauPiece(p.id) < 5 && this.prixPiece(p.id) <= e.argent).sort((a, b) => this.prixPiece(a.id) - this.prixPiece(b.id))[0];
    if (P) L.push({ id: 'piece', ecran: 'agence:ameliorer', icone: 'piece', v: { nom: P.nom, prix: this.prixPiece(P.id), effet: (P.texte || '').replace('{p}', Math.round(P.parEtoile * 100)).replace(/^./, (c) => c.toLowerCase()) } });
    if (ds.length && ds.some((d) => !d.fait)) L.push({ id: 'defis', ecran: 'objectifs', icone: 'etoile', v: { n: ds.filter((d) => !d.fait).length } });
    const J = this.R.jalons;
    if (J) for (const m of e.metiers || []) { const n = (e.parMetier || {})[m] || 0, s = J.seuils[this.niveauJalon(m)]; if (s && s - n <= 3) { const M = this.D.metiers.metiers.find((x) => x.id === m); L.push({ id: 'jalon', ecran: 'objectifs', icone: 'etoile', v: { n: s - n, metier: M ? M.nom : m } }); break; } }
    if (sm && !sm.fait) L.push({ id: 'semaine', ecran: 'objectifs', icone: 'objectifs', v: { nom: sm.nom, objectif: sm.objectifTexte.charAt(0).toLowerCase() + sm.objectifTexte.slice(1), v: sm.valeur, n: sm.objectif.n } });
    if (!L.length) L.push({ id: 'appels', ecran: null, icone: 'telephone' });
    return L.slice(0, 3);
  }
  // ---------- Combos (data/reglages.json → combos) ----------
  combosPour(a, techs) {
    const L = (this.R.combos || {}).liste || [], c = this.client(a.client), t = techs[0]; if (!t || !c) return [];
    const m = this.metierDe(a).id, A = t.affinites || {};
    const duo = techs[1] ? ((A.binomes || {})[techs[1].id] || 0) : 0;
    return L.filter((k) => (!k.trait || (t.traits || []).includes(k.trait)) && (!k.priorite || c.priorite === k.priorite) && (!k.type || c.type === k.type) && (!k.metier || m === k.metier)
      && (!k.habitueMin || ((A.clients || {})[c.id] || 0) >= k.habitueMin) && (!k.specialisteMin || ((A.metiers || {})[m] || 0) >= k.specialisteMin)
      && (!k.etoilesMin || (t.etoiles || 0) >= k.etoilesMin) && (!k.duoMin || duo >= k.duoMin));
  }
  appliquerCombos(a, techs) {
    const ks = this.combosPour(a, techs); if (!ks.length) return;
    a.combos = ks.map((k) => k.id);
    let prime = 0;
    for (const k of ks) {
      if (k.duree) a.duree *= k.duree; if (k.prime) prime += k.prime;
      const C = this.e.combos || (this.e.combos = {}); const nouveau = !C[k.id]; C[k.id] = (C[k.id] || 0) + 1;
      if (nouveau && !this.absence) this.emettre('combo', k);
    }
    if (prime) { a.prime = Math.round(a.prix * prime / 10) * 10; a.prix += a.prime; }
  }
  compterAffinites(a) {
    const ids = this.techsDe(a), m = this.metierDe(a).id;
    for (const id of ids) {
      const t = this.e.equipe.find((x) => x.id === id); if (!t) continue;
      const A = t.affinites || (t.affinites = { clients: {}, metiers: {}, binomes: {} });
      A.clients[a.client] = (A.clients[a.client] || 0) + 1; A.metiers[m] = (A.metiers[m] || 0) + 1;
      for (const autre of ids) if (autre !== id) A.binomes[autre] = (A.binomes[autre] || 0) + 1;
    }
  }
  // ---------- Règles de la région : un atout, une contrainte (data/regions.json) ----------
  mecanique(id = this.e.region) { const r = this.D.regions.regions.find((x) => x.id === id); return (r && r.regles && r.regles.mecanique) || {}; }
  // Arrivée dans une région : parts de départ et métier offert (regions.json → regles.mecanique).
  appliquerMecanique(etat = this.e) {
    const M = this.mecanique(etat.region);
    if (M.partsDepart) etat.parts = { ...M.partsDepart };
    if (M.metierOffert && !(etat.metiers || []).includes(M.metierOffert)) { etat.metiers = [...(etat.metiers || [etat.metier]), M.metierOffert]; etat.drapeaux.metierOffert = M.metierOffert; }
  }
  reglesRegion() { const r = this.D.regions.regions.find((x) => x.id === this.e.region); return (r && r.regles) || null; }
  regle(cle, defaut) {
    const g = this.reglesRegion(), ev = this.semaine();
    let v = defaut;
    for (const part of [g && g.atout, g && g.contrainte, ev && ev.effet, (this.cap() || {}).effet, this.effetPari()]) if (part && part[cle] != null) v = typeof defaut === 'number' && cle === 'chance' ? v + part[cle] : (typeof part[cle] === 'object' ? { ...(v || {}), ...part[cle] } : v * part[cle]);
    return v;
  }
  // ---------- Prestige : réseau d'agences ----------
  // Chaque ancienne agence tourne seule avec son gérant et rapporte un peu (€ par minute de jeu = par heure réelle).
  revenuReseau() {
    const K = (this.R.prestige || {}).dividende; if (!K) return 0;
    return (this.e.reseau || []).reduce((s, r) => s + Math.min(K.max, K.base + K.parMission * (r.missions || 0)), 0);
  }
  // Renfort : une ancienne agence prête un technicien, gratuitement.
  renfortDispo() { const K = (this.R.prestige || {}).renfort; return !!(K && (this.e.reseau || []).length && !this.tutoriel && this.e.t >= (this.e.renfortPret || 0) && !this.e.equipe.some((t) => t.renfort)); }
  appelerRenfort() {
    const K = (this.R.prestige || {}).renfort; if (!this.renfortDispo()) return null;
    const n = (this.e.nbRenforts = (this.e.nbRenforts || 0) + 1), ag = this.e.reseau[(n - 1) % this.e.reseau.length];
    const t = { id: 'renfort_' + n, prenom: K.prenoms[(n - 1) % K.prenoms.length], etoiles: K.etoiles, traits: [], modele: K.modele, phrase: 'On m’a dit que c’était urgent.', interim: this.e.t + K.dureeSecondes, renfort: ag.ville || ag.region };
    this.e.renfortPret = this.e.t + K.dureeSecondes + K.rechargeSecondes;
    this.e.equipe.push(t); this.emettre('renfortArrive', t); return t;
  }
  bonusReseau(type) {
    const P = this.R.prestige, n = (this.e.reseau || []).length; if (!P || !n) return 1;
    return 1 + n * (type === 'prix' ? P.prixParAgence : P.rendementParAgence);
  }
  etatRegion(id) {
    const e = this.e, r = this.D.regions.regions.find((x) => x.id === id); if (!r) return 'inconnue';
    if (id === e.region || (e.reseau || []).some((a) => a.region === id)) return 'ouverte';
    if (!e.drapeaux.jaunes_absorbes) return 'avantRachat';
    if (e.argent < this.prixRegion(r)) return 'pasAssez';
    return 'possible';
  }
  // Renvoie l'état de la nouvelle partie (le jeu courant n'est pas modifié).
  // Le prix d'une région grandit avec le réseau (reglages.prestige.prixRegionFacteur).
  prixRegion(r) { const f = (this.R.prestige || {}).prixRegionFacteur || 1; return Math.round(r.prix * Math.pow(f, (this.e.reseau || []).length) / 1000) * 1000; }
  ouvrirRegion(id, { pari = null, valise = [] } = {}) {
    if (this.etatRegion(id) !== 'possible') return null;
    const e = this.e, D = this.D, r = D.regions.regions.find((x) => x.id === id), P = this.R.prestige;
    const n = nouvelEtat(D, { difficulte: e.difficulte, graine: (e.graine || 1) * 7 + 13 });
    n.reseau = [...(e.reseau || []), { region: e.region, ville: e.ville, missions: e.stats.missions }];
    Object.assign(n, { region: r.id, ville: r.villes[0], nomEntreprise: e.nomEntreprise, logo: e.logo || null, jury: e.jury, accords: e.accords, credit: e.credit, supports: e.supports || 0, colis: e.colis, garage: e.garage, mobilier: e.mobilier, placement: e.placement, themesVus: e.themesVus, metier: e.metier, metiers: [...(e.metiers || [e.metier])], parMetier: { ...(e.parMetier || {}) }, etoilesGagnees: JSON.parse(JSON.stringify(e.etoilesGagnees || {})), combos: { ...(e.combos || {}) }, parClient: { ...(e.parClient || {}) }, coffreNiveau: e.coffreNiveau || 0 });
    n.argent += n.reseau.length * P.argentParAgence; for (const k of ['serieRapports', 'serieRecord', 'enviesVues']) if (e[k] !== undefined) n[k] = e[k];
    // L'album, les fêtes, Sylvie et les enquêtes suivent le joueur ; le chantier est propre à chaque ville.
    n.poussieres = e.poussieres ? { ...e.poussieres, libres: [] } : undefined; n.mascotte = e.mascotte; n.saynetes = e.saynetes; n.alerte = e.alerte; n.finale = e.finale; n.pas = 99; for (const k of ['defi', 'defiPropose', 'scores', 'collegues', 'joueurId', 'pseudo', 'impossibles', 'gesteProchain']) if (e[k] !== undefined) n[k] = e[k]; if (e.gazette) n.gazette = { ...e.gazette, faits: [], base: { m: 0, c: 0 } };
    n.souvenirs = e.souvenirs; n.fetes = e.fetes; n.invit = e.invit; if (e.duel) n.duel = { niveau: e.duel.niveau, victoires: e.duel.victoires, defaites: e.duel.defaites, k: e.duel.k, prochain: 0 }; if (e.enquete) n.enquete = { etat: 'finie', prochain: 0, vus: e.enquete.vus, resolues: e.enquete.resolues, serie: e.enquete.serie };
    // L'histoire continue d'une ville à l'autre : les chapitres vus et les choix restent, les traces en ville repartent de zéro.
    if (e.histoire) n.histoire = { ...JSON.parse(JSON.stringify(e.histoire)), quand: {}, dernier: undefined };
    n.drapeaux = { departChoisi: true, tutorielFini: true, introVue: true, conseils: { ...(e.drapeaux.conseils || {}) }, prestigeArrivee: true, ...(e.drapeaux.finaleGagnee ? { finaleGagnee: true } : {}) };
    // Histoire déjà vue : elle ne se rejoue pas, et les choix faits restent.
    const gardees = (P.scenesGardees || []).filter((id) => (e.scenesVues || []).includes(id));
    n.scenesVues = [...gardees];
    for (const s of D.scenes.scenes.filter((x) => gardees.includes(x.id))) for (const m of JSON.stringify(s).matchAll(/"drapeau":"([^"]+)"/g)) if (e.drapeaux[m[1]] != null) n.drapeaux[m[1]] = e.drapeaux[m[1]];
    this.appliquerMecanique(n);
    n.medailles = e.medailles; if (e.drone) n.drone = { etat: 'fini', prochain: 0, reussies: e.drone.reussies, vols: e.drone.vols };
    if (this.pariDef(pari)) n.pari = { id: pari, debut: this.horloge() }; if (this.valiseValide(r, valise)) this.remplirValise(n, r, valise);
    n.prochainAppel = 25;
    return n;
  }
  // ---------- Jalons par métier ----------
  niveauJalon(metier) { const J = this.R.jalons; if (!J) return 0; const n = (this.e.parMetier || {})[metier] || 0; return J.seuils.filter((s) => n >= s).length; }
  prixDevis(c, niveau) { const J = this.R.jalons; const k = J ? 1 + this.niveauJalon(c.metier) * J.prixParJalon : 1; const pm = (this.regle('prixMetiers', null) || {})[c.metier] || 1; const pf = this.palierClient(c.id); return Math.round(R.prixDevis(this.R, c, niveau) * k * (1 + (pf ? pf.prix : 0)) * this.bonusReseau('prix') * (1 + this.effetTalent('prix')) * this.regle('prix', 1) * pm * this.cours(c.metier) * this.meteoPrix(c.metier) * this.primeTerrain(c) * (1 + this.bonusAchats().prix / 100) * (1 + this.etoilesReseau() * ((this.R.etoilesVille || {}).prixParEtoile || 0)) / 10) * 10; }
  // ---------- Gérants : ils font une étape à ta place ----------
  niveauGerant(id) { const v = (this.e.gerants || {})[id]; return v ? (v === true ? 1 : v) : 0; }
  prixFormationGerant(id) { const F = (this.R.gerants || {}).formation; return F ? F.prix[this.niveauGerant(id)] : null; }
  formerGerant(id) {
    const F = (this.R.gerants || {}).formation, n = this.niveauGerant(id), prix = this.prixFormationGerant(id);
    if (!F || !n || n >= F.niveauMax || prix == null || this.e.argent < prix) return false;
    this.depenser(prix, 'Formation'); this.e.gerants[id] = n + 1; this.emettre('gerantForme', { G: this.gerant(id), n: n + 1 }); return true;
  }
  rendementAbsence() {
    if (this.tempsReel()) return 1; // temps réel : l'agence tourne pareil, que tu sois là ou non
    const base = this.R.temps.rendementAbsence || 1, F = (this.R.gerants || {}).formation;
    const plus = F ? Object.keys(this.e.gerants || {}).reduce((s, id) => s + (this.niveauGerant(id) - 1) * F.rendementParNiveau, 0) : 0;
    return Math.min(1, base + plus + (this.bonusReseau('rendement') - 1));
  }
  gerant(id) { return ((this.R.gerants || {}).liste || []).find((g) => g.id === id); }
  aGerant(id) { return !!(this.e.gerants || {})[id]; }
  missionsMinGerant(G) { return (this.e.reseau || []).length ? Math.min(1, G.missionsMin || 0) : (G.missionsMin || 0); }
  embaucherGerant(id) {
    const G = this.gerant(id); if (!G || this.aGerant(id) || this.tutoriel || this.e.stats.missions < this.missionsMinGerant(G)) return false;
    (this.e.gerants || (this.e.gerants = {}))[id] = true; this.emettre('gerant', G); return true;
  }
  // Quand tu joues, un gérant attend « laisseSecondes » avant d'agir ; en ton absence, il agit tout de suite.
  pret(G, depuis) { return this.absence || this.e.t - (depuis || 0) >= G.laisseSecondes; }
  majGerants() {
    const e = this.e; if (!e.gerants) return;
    const G = (id) => this.aGerant(id) && this.gerant(id);
    const S = G('secretaire'); if (S) for (const a of e.affaires) if (a.etape === 'appel' && this.pret(S, a.debut)) { this.envoyerDevis(a.id, 'normal'); a.parGerant = true; }
    const C = G('chefProjet'); if (C) for (const a of e.affaires) if (a.etape === 'aPlanifier' && !this.cleEnAttente(a) && this.pret(C, a.signe) && this.peutLancer(a.id)) this.lancerMission(a.id);
    const Q = G('qualite'); if (Q) for (const a of e.affaires) {
      if (a.etape !== 'rapport') continue;
      if (!a.depuisRapport) a.depuisRapport = e.t;
      if (!this.absence && this.lecture === a.id) { a.depuisRapport = e.t; continue; } // tu lis la demande : Hélène attend
      if (this.pret(Q, a.depuisRapport) && this.redacteursLibres().length && this.rediger(a.id, 'standard')) a.auto = true;
    }
    const K = G('comptable'); if (K) {
      for (const a of e.affaires) if (a.etape === 'aEncaisser') { if (!a.depuisPaiement) a.depuisPaiement = e.t; if (this.pret(K, a.depuisPaiement)) this.encaisser(a.id); }
      if (!this.absence && e.caisseAgence >= this.seuilBulleAgence() && this.seuilBulleAgence() > 0) this.recolterAgence();
    }
    // Chef d'équipe (1.2) : plus de tâches à relancer à la main. En ton absence, il garde seulement les pompes étalonnées.
    const D = G('chefEquipe'); if (D && e.taches) for (const T of this.D.taches.taches) {
      if (this.absence && !T.effet.etalonnage) continue;
      const s = e.taches[T.id] || {}, et = this.etatTache(T.id).etat;
      if (et === 'finie' && this.pret(D, s.fin)) this.recolterTache(T.id);
      else if (et === 'dispo' && this.pret(D, s.pret)) this.lancerTache(T.id);
    }
  }
  // ---------- Campagne (1.2) : data/histoire.json (déclencheurs) + data/histoire.ink (texte, joué par l'interface) ----------
  histoireE() { return this.e.histoire || (this.e.histoire = { vus: [], retenu: {} }); }
  conditionChapitre(c) {
    const e = this.e, p = e.parts || {};
    if (c.missions != null && e.stats.missions < c.missions) return false;
    if (c.reputation != null && e.reputation < c.reputation) return false;
    if (c.partsBleus != null && (p.bleus || 0) < c.partsBleus) return false;
    if (c.jaunesMax != null && (p.jaunes || 0) > c.jaunesMax) return false;
    if (c.agences != null && (e.reseau || []).length < c.agences) return false;
    if (c.drapeau && !(e.drapeaux || {})[c.drapeau]) return false;
    // Suite d'un choix : un certain nombre de missions après le premier chapitre, dans la même ville.
    if (c.suiteDe && (!(e.traces || {})[c.trace] || e.stats.missions - (((this.histoireE().quand || {})[c.suiteDe]) ?? 1e9) < c.apresMissions)) return false;
    if (c.ecart && e.stats.missions - (this.histoireE().dernier ?? -99) < c.ecart) return false;
    return true;
  }
  chapitreAJouer() {
    const H = this.D.histoire; if (!H || this.tutoriel || this.e.scene || this.e.t < (this.e.sceneLibre || 0)) return null;
    const vus = this.histoireE().vus;
    return H.chapitres.find((c) => !vus.includes(c.id) && this.conditionChapitre(c.condition || {})) || null;
  }
  // effets : [[clé, valeur], …] lus dans les lignes « >>clé:valeur » du chapitre joué.
  finirChapitre(id, effets = []) {
    const h = this.histoireE(); if (h.vus.includes(id)) return false;
    h.vus.push(id); (h.quand || (h.quand = {}))[id] = this.e.stats.missions; h.dernier = this.e.stats.missions; this.souffler();
    for (const [k, v] of effets) this.effetHistoire(k, v);
    this.emettre('chapitreFini', id); return true;
  }
  effetHistoire(k, v) {
    const e = this.e, n = Number(v);
    if (k === 'argent' && n) { e.argent += n; this.emettre('argent', { delta: n, motif: 'histoire' }); }
    else if (k === 'reputation' && n) e.reputation = Math.max(0, Math.min(5, Math.round((e.reputation + n * (n > 0 ? this.freinReputation() : 1)) * 1000) / 1000));
    else if (k === 'moral' && n) e.moral = Math.max(0, Math.min(100, (e.moral ?? 50) + n));
    else if (k === 'jaunes' && n > 0) this.deplacerParts('bleus', { jaunes: 1 }, n);
    else if (k === 'appel' && n > 0) for (let i = 0; i < n; i++) this.nouvelAppel();
    else if (k === 'retenir') this.histoireE().retenu[v] = true;
    else if (k === 'coeurs' && n > 0) this.gagnerCoeurs(n);
    else if (k === 'trace') { const [lieu, etat] = String(v).split('='); (e.traces || (e.traces = {}))[lieu] = etat; this.emettre('trace', { lieu, etat }); }
  }
  // ---------- Accréditations (nouveaux métiers) ----------
  accreditation(metier) { return ((this.R.accreditations || {}).liste || []).find((x) => x.metier === metier); }
  accreditationManque(metier) {
    const A = this.accreditation(metier); if (!A) return ['?'];
    const m = [];
    if (this.e.reputation < A.reputationMin) m.push('reputation');
    if (this.e.stats.missions < A.missionsMin) m.push('missions');
    if (this.e.argent < A.prix) m.push('argent');
    return m;
  }
  acheterAccreditation(metier) {
    const A = this.accreditation(metier);
    if (!A || this.tutoriel || this.e.metiers.includes(metier) || this.accreditationManque(metier).length) return false;
    this.depenser(A.prix, 'Accréditation');
    this.e.metiers.push(metier); this.e.indexClient = 0;
    this.habiliter(this.e.equipe.find((t) => t.joueur) || this.e.equipe[0], metier);
    this.emettre('accreditation', this.D.metiers.metiers.find((x) => x.id === metier)); return true;
  }
  // ---------- Défis du jour et bilan de la journée ----------
  jourDeJeu() { const h = this.R.temps.echelle && this.horloge(); return h ? R.jourReel(h) : Math.floor(this.e.t / R.secondesParJourDeJeu(this.R)); }
  photoStats() { const s = this.e.stats; return { missions: s.missions, devisGagnes: s.devisGagnes, poses: s.poses, chiffre: s.chiffre, depenses: s.depenses, charges: s.charges || 0, retards: s.retards || 0, contestations: s.contestations || 0, soignes: s.soignes || 0, relus: s.relus || 0 }; }
  valeurDefi(d) {
    const D0 = (this.e.defis || {}).debut || {}, S = this.photoStats(), delta = (k) => (S[k] || 0) - (D0[k] || 0);
    return d.type === 'sansRetard' ? (delta('retards') ? 0 : delta('missions')) : delta(d.type);
  }
  defisDuJour() {
    const E = this.e.defis; if (!E) return [];
    return E.liste.map((x) => { const d = this.D.defis.defis.find((y) => y.id === x.id); if (!d) return null; const v = this.valeurDefi(d); return { ...d, valeur: Math.min(v, d.n), fait: x.fait, recupere: x.recupere }; }).filter(Boolean);
  }
  tirerDefis() {
    const P = this.D.defis.defis.filter((d) => !d.equipeMin || this.e.equipe.length >= d.equipeMin);
    const types = new Set(), liste = [];
    while (liste.length < this.D.defis.parJour && P.length) {
      const d = P.splice(Math.floor(this.hasard() * P.length), 1)[0];
      if (types.has(d.type)) continue; types.add(d.type); liste.push({ id: d.id, fait: false, recupere: false });
    }
    this.e.defis = { jour: this.jourDeJeu(), debut: this.photoStats(), liste };
  }
  majDefis() {
    const E = this.e.defis, j = this.jourDeJeu();
    if (!E) { this.tirerDefis(); return; }
    // Un défi retiré du jeu (la pose à la main, par exemple) est remplacé tout de suite par un autre.
    const connu = (x) => this.D.defis.defis.find((d) => d.id === x.id);
    if (!E.liste.every(connu)) {
      E.liste = E.liste.filter(connu);
      for (const d of this.D.defis.defis) if (E.liste.length < this.D.defis.parJour && !d.equipeMin && !E.liste.some((x) => connu(x).type === d.type)) E.liste.push({ id: d.id, fait: false, recupere: false });
    }
    if (j !== E.jour) {
      if (!this.absence || this.tempsReel()) {
        const D0 = E.debut, S = this.photoStats(), d = (k) => (S[k] || 0) - (D0[k] || 0);
        const reussis = E.liste.filter((x) => x.fait).length;
        this.e.bilanJour = { jour: E.jour, missions: d('missions'), chiffre: d('chiffre'), depenses: d('depenses') + d('charges'), retards: d('retards'), contestations: d('contestations'), reussis, total: E.liste.length, bonus: reussis === E.liste.length && E.liste.length > 0 };
        if (!this.absence) this.emettre('bilanJour', this.e.bilanJour);
      }
      this.tirerDefis(); return;
    }
    for (const x of E.liste) {
      if (x.fait) continue; const d = this.D.defis.defis.find((y) => y.id === x.id);
      if (d && this.valeurDefi(d) >= d.n) { x.fait = true; this.emettre('defiFait', d); }
    }
  }
  recupererDefi(id) {
    const x = ((this.e.defis || {}).liste || []).find((y) => y.id === id); const d = this.D.defis.defis.find((y) => y.id === id);
    if (!x || !d || !x.fait || x.recupere) return 0;
    x.recupere = true; this.e.argent += d.prime; this.emettre('argent', { delta: d.prime, motif: 'défi' }); return d.prime;
  }
  fermerBilan() {
    const B = this.e.bilanJour; if (!B) return 0; this.e.bilanJour = null;
    if (!B.bonus) return 0;
    const K = this.D.defis.bonusTroisDefis; this.e.argent += K.argent; this.e.reputation = Math.min(5, Math.round((this.e.reputation + K.reputation) * 100) / 100);
    this.emettre('argent', { delta: K.argent, motif: 'bilan' }); return K.argent;
  }
  // ---------- Équipements spéciaux, prospection, saisons, intérim ----------
  amelioration(id) { return ((this.R.ameliorations || {}).liste || []).find((x) => x.id === id); }
  // ---------- Déco de l'agence (reglages.deco) ----------
  decoListe() { return (this.R.deco || {}).liste || []; }
  reposMoral() { return Math.min(100, this.R.moral.repos + this.effetTalent('moral') + this.reposDeco() + (this.gammeFlotte().moral || 0) + this.bonusAchats().moral); }
  acheterDeco(id) {
    const x = this.decoListe().find((d) => d.id === id), D = this.e.deco || (this.e.deco = {});
    if (!x || D[id] || this.e.argent < x.prix) return false;
    this.depenser(x.prix, x.nom); D[id] = true; this.emettre('deco', x); return true;
  }
  // 1.3 : direction nationale (reglages.direction) : objectif hebdomadaire, météo du réseau, entraide.
  directionActive() { const P = this.R.direction; return !!(P && !this.tutoriel && (this.e.stats.missions >= P.apresMissions || (this.e.reseau || []).length)); }
  majDirection() {
    const P = this.R.direction; if (!this.directionActive()) return;
    const n = this.numeroSemaine(), E = this.e.direction, ch = this.e.stats.chiffre || 0;
    if (E && E.n === n) return;
    let gagne = null;
    if (E) {
      const fait = ch - E.depart; gagne = fait >= E.cible;
      if (gagne) { const prime = Math.round(E.cible * P.primePart / 100) * 100; this.e.argent += prime; this.e.moral = Math.min(100, (this.e.moral ?? 50) + P.moralGagne); this.emettre('directionAtteint', { prime }); }
      else { this.e.moral = Math.max(0, (this.e.moral ?? 50) - P.moralPerdu); this.emettre('directionRate', {}); }
    }
    const base = E ? Math.max(0, ch - E.depart) * (1 + P.hausse) : 0;
    const cible = Math.round(Math.max(P.cibleMin + P.cibleParAgence * (this.e.reseau || []).length, base) / 1000) * 1000;
    this.e.direction = { n, depart: ch, cible, dernier: gagne, aides: {} };
    if (!this.absence) this.emettre('directionNouvelle', { cible });
  }
  etatDirection() {
    const E = this.e.direction; if (!E || !this.directionActive()) return null;
    const v = Math.max(0, (this.e.stats.chiffre || 0) - E.depart), fin = (this.numeroSemaine() + 1) * 7 * 86400000 - 3 * 86400000;
    return { cible: E.cible, valeur: v, fait: v >= E.cible, resteMs: fin - this.horloge(), prime: Math.round(E.cible * this.R.direction.primePart / 100) * 100, dernier: E.dernier };
  }
  // 1.3 : contrats nationaux (reglages.direction.contrats).
  nationalDispo() { const K = (this.R.direction || {}).contrats; return !!(K && this.directionActive() && (this.e.stats.missions >= K.apresMissions || (this.e.reseau || []).length)); }
  majNational() {
    if (!this.nationalDispo()) return;
    const K = this.R.direction.contrats, n = this.numeroSemaine(), N = this.e.national || (this.e.national = { n: null, offre: null, contrat: null });
    if (N.n === n) return;
    const enCours = N.contrat && this.contrat(N.contrat); if (enCours && !enCours.clos) return; // un seul à la fois
    N.n = n; N.offre = null;
    const metiers = new Set(this.e.metiers || [this.e.metier]);
    const pris = new Set(this.e.affaires.filter((x) => !['fini', 'perdu'].includes(x.etape)).map((x) => x.client));
    const sites = this.D.clients.clients.filter((c) => metiers.has(c.metier) && c.batiment && !pris.has(c.id) && !this.clientFache(c.id));
    if (sites.length < 2) return;
    let h = n * 17; for (const c of String(this.e.region || '')) h = (h * 31 + c.charCodeAt(0)) % 10007;
    const g = K.groupes[h % K.groupes.length];
    const choix = []; const reste = [...sites];
    while (choix.length < Math.min(K.sites, sites.length)) choix.push(reste.splice(Math.floor(this.hasard() * reste.length), 1)[0].id);
    const total = choix.reduce((t, id) => t + Math.round(this.client(id).prix * (1 - K.remise) / 10) * 10, 0);
    N.offre = { groupe: g.id, sites: choix, total, prime: Math.round(total * K.prime / 100) * 100 };
    if (!this.absence) this.emettre('nationalOffre', { groupe: g.nom, n: choix.length });
  }
  groupeNational(id) { return ((this.R.direction || {}).contrats || { groupes: [] }).groupes.find((g) => g.id === id); }
  etatNational() {
    const N = this.e.national; if (!N || !this.nationalDispo()) return null;
    const c = N.contrat && this.contrat(N.contrat);
    if (c && !c.clos) return { enCours: c, groupe: this.groupeNational(c.national), resteJeu: c.fin - this.e.t };
    if (N.offre) return { offre: N.offre, groupe: this.groupeNational(N.offre.groupe), delai: this.R.direction.contrats.delaiSecondes };
    return null;
  }
  accepterNational() {
    const N = this.e.national, o = N && N.offre; if (!o) return false;
    const K = this.R.direction.contrats, e = this.e, S = this.aoEtat();
    const c = { id: 'N' + (S.contrats.length + 1), national: o.groupe, client: o.sites[0], total: o.sites.length, faites: 0, debut: e.t, fin: e.t + K.delaiSecondes, prime: o.prime };
    S.contrats.push(c);
    o.sites.forEach((id, i) => e.affaires.push({ id: 'A' + (++e.numeroAffaire), client: id, etape: 'aPlanifier', debut: e.t, signe: e.t, fin: null, niveau: 'normal', prix: Math.round(this.client(id).prix * (1 - K.remise) / 10) * 10, style: null, contrat: c.id, numContrat: i + 1 }));
    N.offre = null; N.contrat = c.id;
    this.emettre('nationalAccepte', c); return true;
  }
  refuserNational() { const N = this.e.national; if (!N || !N.offre) return false; N.offre = null; this.emettre('nationalRefus', {}); return true; }
  meteoAgence(region) {
    const P = this.R.direction; if (!P) return 'soleil';
    let h = this.numeroSemaine() * 31; for (const c of region) h = (h * 33 + c.charCodeAt(0)) % 100003;
    const x = (h % 1000) / 1000, M = P.meteo; return x < M.soleil ? 'soleil' : x < M.soleil + M.nuages ? 'nuages' : 'orage';
  }
  aiderAgence(region) {
    const P = this.R.direction, K = P && P.entraide, E = this.e.direction;
    if (!K || !E || E.aides[region] || this.meteoAgence(region) !== 'orage' || this.e.argent < K.prix || !(this.e.reseau || []).some((a) => a.region === region)) return null;
    this.depenser(K.prix, 'Entraide'); E.aides[region] = true;
    const ok = this.hasard() < K.chance, nom = ((this.D.regions.regions || []).find((r) => r.id === region) || {}).nom || region;
    if (ok) { const g = Math.round(K.prix * K.retour / 100) * 100; this.e.argent += g; this.e.reputation = Math.min(5, this.e.reputation + K.reputation); this.emettre('entraide', { ok, region: nom, gain: g }); return { ok, gain: g }; }
    this.emettre('entraide', { ok, region: nom, gain: 0 }); return { ok, gain: 0 };
  }
  // 1.3 : attentions (reglages.attentions) : repas, séminaire, petit-déjeuner clients, colis.
  attentions(cible) { return ((this.R.attentions || {}).liste || []).filter((x) => !cible || x.cible === cible); }
  attentionDispo(id) { return Math.max(0, ((this.e.attentions || {})[id] || 0) - this.e.t); }
  offrirAttention(id) {
    const x = this.attentions().find((y) => y.id === id); if (!x || this.attentionDispo(id) > 0 || this.e.argent < x.prix || this.tutoriel) return false;
    this.depenser(x.prix, x.nom); (this.e.attentions || (this.e.attentions = {}))[id] = this.e.t + x.recharge;
    if (x.moral) this.e.moral = Math.min(100, (this.e.moral ?? 50) + x.moral);
    if (x.humeur) for (const [cid, n] of Object.entries(this.e.servisVille || {})) if (n > 0) this.humeur(cid, x.humeur);
    if (x.reputation) this.e.reputation = Math.min(5, this.e.reputation + x.reputation);
    this.emettre('attention', x); return true;
  }
  // 1.3 : gamme des véhicules (reglages.flotte).
  gammeFlotte() { const G = (this.R.flotte || {}).gammes || []; return G.find((x) => x.id === this.e.flotte) || G[0] || { moral: 0, panne: 1, mensuel: 1 }; }
  monterFlotte(id) {
    const G = (this.R.flotte || {}).gammes || [], x = G.find((y) => y.id === id), cur = this.gammeFlotte();
    if (!x || G.indexOf(x) <= G.indexOf(cur) || this.e.argent < x.prix) return false;
    this.depenser(x.prix, x.marque); this.e.flotte = id; this.emettre('flotte', x); return true;
  }
  // 1.3 : style de l'agence (reglages.style), purement visuel.
  styleAgence() { const S = this.R.style || {}, e = this.e.style || {}; const t = (l, id) => (l || []).find((x) => x.id === id) || (l || [])[0] || null; return { sol: t(S.sols, e.sol), murs: t(S.murs, e.murs), facade: t(S.facades, e.facade) }; }
  styleAcquis(genre, id) { const S = this.R.style || {}, l = S[genre] || []; return l.length && (l[0].id === id || !!((this.e.style || {}).acquis || {})[genre + ':' + id]); }
  choisirStyle(genre, id) {
    const l = (this.R.style || {})[genre] || [], x = l.find((y) => y.id === id); if (!x) return false;
    const E = this.e.style || (this.e.style = {}), A = E.acquis || (E.acquis = {});
    if (!this.styleAcquis(genre, id)) { if (this.e.argent < x.prix) return false; this.depenser(x.prix, x.nom); A[genre + ':' + id] = true; }
    E[{ sols: 'sol', murs: 'murs', facades: 'facade' }[genre]] = id; this.emettre('style', { ...x, genre }); return true;
  }
  acheterAmelioration(id) {
    const A = this.amelioration(id); const E = this.e.ameliorations || (this.e.ameliorations = {});
    if (!A || E[id] || this.e.argent < A.prix) return false;
    this.depenser(A.prix, A.nom); E[id] = true; this.emettre('amelioration', A); return true;
  }
  prospectionActive(id) { const p = (this.e.prospection || {})[id]; return p && p.fin > this.e.t ? p : null; }
  prospecter(id, secteur) {
    const P = ((this.R.prospection || {}).actions || []).find((x) => x.id === id);
    if (!P || this.e.argent < P.prix || this.prospectionActive(id) || this.tutoriel || !this.appelPossible()) return false;
    this.depenser(P.prix, P.nom);
    if (P.dureeSecondes) (this.e.prospection || (this.e.prospection = {}))[id] = { fin: this.e.t + P.dureeSecondes, secteur: secteur || null };
    if (id === 'dejeuner') this.nouvelAppel();
    if (id === 'salon') this.planifierAppel();
    this.emettre('prospection', P); return true;
  }
  demandeSaison() { const S = this.R.saisons, m = this.date().mois; return (S ? (S.demande[m] || 1) : 1) * ((this.regle('saisons', null) || {})[m] || 1); }
  appelerInterim() {
    const K = this.R.interim; if (!K || this.tutoriel || this.e.argent < K.prix || this.e.equipe.some((t) => t.interim && !t.renfort)) return null;
    this.depenser(K.prix, 'Intérim');
    const n = (this.e.nbInterims = (this.e.nbInterims || 0) + 1);
    const t = { id: 'interim_' + n, prenom: K.prenoms[(n - 1) % K.prenoms.length], etoiles: K.etoiles, traits: [], modele: K.modele, phrase: 'Je commence où ?', interim: this.e.t + K.dureeSecondes };
    this.e.equipe.push(t); this.emettre('interimArrive', t); return t;
  }
  // Une pièce ajoutée après la création de la partie n'a pas encore de niveau : elle vaut 1 étoile.
  // 1.7.1 : niveaux gagnés sur l'ensemble des pièces ; ils changent l'aspect de l'agence (scene/agence.js).
  pointsAgence() { return ((this.D.pieces || {}).pieces || []).reduce((s, p) => s + this.niveauPiece(p.id) - 1, 0); }
  niveauPiece(id) { const n = (this.e.pieces || {})[id]; return Number.isFinite(n) && n >= 1 ? n : 1; }
  prixPiece(id) { const p = this.piece(id); return Math.round(p.prixBase * Math.pow(this.D.pieces.facteurPrix, this.niveauPiece(id) - 1) / 10) * 10; }
  ameliorerPiece(id) {
    const p = this.piece(id); const n = this.niveauPiece(id); if (!p || n >= 5) return false;
    const prix = this.prixPiece(id); if (this.e.argent < prix) return false;
    const avant = this.palierPiece(id);
    this.depenser(prix, p.nom); this.e.pieces[id] = n + 1;
    const apres = this.palierPiece(id);
    // Matériel offert par un palier : donné une seule fois (la différence avec le palier d'avant).
    this.e.pompes += Math.max(0, (apres.pompes || 0) - (avant.pompes || 0)); this.e.vehicules += Math.max(0, (apres.vehicules || 0) - (avant.vehicules || 0));
    if (apres.texte && apres.texte !== avant.texte) this.emettre('palierPiece', { piece: p, etoiles: n + 1, texte: apres.texte });
    this.emettre('piece', { piece: p, etoiles: this.e.pieces[id] });
    return true;
  }

  // ---------- Objectifs : 3 au choix ----------
  valeur(type) {
    const e = this.e;
    if (type in e.stats) return e.stats[type];
    if (type === 'equipe') return e.equipe.length;
    if (type === 'etoilesPieces') return (this.D.pieces?.pieces || []).reduce((s, p) => s + this.niveauPiece(p.id) - 1, 0); // étoiles gagnées, pas les étoiles de départ
    return e[type] ?? 0;
  }
  objectifsVisibles() {
    const O = this.D.objectifs;
    return Object.keys(O.familles).map((f) => {
      const o = O.objectifs.find((x) => x.famille === f && !this.e.objectifsFaits.includes(x.id));
      if (!o) return null;
      const v = this.valeur(o.type);
      return { ...o, valeur: v, fini: v >= o.cible };
    }).filter(Boolean);
  }
  recupererObjectif(id) {
    const o = this.objectifsVisibles().find((x) => x.id === id);
    if (!o || !o.fini) return 0;
    this.e.objectifsFaits.push(id);
    this.e.argent += o.prime; this.e.stats.chiffre += 0;
    this.emettre('argent', { delta: o.prime, motif: o.texte });
    this.emettre('objectif', o);
    return o.prime;
  }

  // ---------- Coup de boost ----------
  boostActif() { return this.e.boost && this.e.t < this.e.boost.fin; }
  boostPret() { return this.R.boost.actif !== false && !this.boostActif() && this.e.t >= (this.e.boost?.pret || 0); }
  activerBoost() {
    if (!this.boostPret() || this.tutoriel) return false;
    const B = this.R.boost;
    this.e.boost = { fin: this.e.t + B.dureeSecondes, pret: this.e.t + B.dureeSecondes + B.rechargeSecondes };
    this.emettre('boost', this.e.boost);
    return true;
  }

  // Revenu moyen par minute : prestations de l'agence + paiements de la dernière heure.
  // Moyenne des encaissements sur la dernière heure… ou depuis l'ouverture du jeu si c'est plus court (10 min au moins),
  // sinon le chiffre est sous-estimé et la pastille reste rouge alors que tu gagnes de l'argent.
  revenuParMinute() {
    const fenetre = Math.min(3600, Math.max(600, this.e.t - (this.debutSession ?? 0))), t0 = this.e.t - fenetre;
    const s = this.e.encaissements.filter((x) => x.t >= t0).reduce((m, x) => m + x.montant, 0);
    return Math.round(this.revenuPassifParMinute() + s / (fenetre / 60));
  }

  // ---------- Absence ----------
  // secondes : durée RÉELLE de l'absence. Le tutoriel peut finir en route : l'échelle est relue à chaque pas.
  simulerAbsence(secondes) {
    const max = this.R.temps.absenceMaxHeuresReelles ? this.R.temps.absenceMaxHeuresReelles * 3600 : this.R.temps.gainsHorsLigneMaxHeures * 3600;
    const s = Math.max(0, Math.min(secondes, max));
    this.absence = true; this._repris = 0;
    const avant = this.e.coffre, S0 = { ...this.e.stats }, t0 = this.e.t;
    let reste = s;
    const fin = this.horloge(); if (fin) this._horlogeSim = fin - s * 1000;
    while (reste > 0) { const k = this.echelle(), pas = Math.min(5, reste / k); this.tick(pas); reste -= pas * k; if (this._horlogeSim != null) this._horlogeSim = fin - reste * 1000; }
    this._horlogeSim = null;
    this.absence = false;
    this.e.coffre = Math.round(this.e.coffre);
    // Coffre plein : le surplus est perdu (reglages.coffre).
    const cap = this.capaciteCoffre(); let perdu = 0;
    if (cap != null && this.e.coffre > cap) { perdu = this.e.coffre - cap; this.e.coffre = cap; this.e.stats.chiffre = Math.max(this.e.chiffreFacture || 0, this.e.stats.chiffre - perdu); } // perdu : ni chiffre, ni frais de gestion
    this.e.derniereAbsencePerdu = perdu;
    // Frais de gestion du retour : calculés sur ce que le coffre a vraiment gardé, pas sur tout le chiffre de la nuit.
    if (this.e.chiffreFacture != null) this.e.chiffreFacture += Math.max(0, (this.e.stats.chiffre - (S0.chiffre || 0)) - Math.max(0, this.e.coffre - Math.round(avant)));
    const d = (k) => (this.e.stats[k] || 0) - (S0[k] || 0);
    const gain = this.e.coffre - Math.round(avant);
    { const s = this.enReel(this.e.t - t0); if (s > 1800) this.e.rythmeCaisse = (gain + (perdu || 0)) / s; }
    return { tranches: (this.e.tranches || []).filter((x) => x.t >= t0), secondes: s, gain, perdu, missions: d('missions'), devis: d('devisGagnes'), encaisse: gain + d('charges') + d('depenses'), charges: d('charges'), frais: d('depenses'), gerants: Object.keys(this.e.gerants || {}).length };
  }

  // ---------- Coffre (reglages.coffre) ----------
  niveauCoffre() { return this.e.coffreNiveau || 0; }
  capaciteCoffre() { const N = (this.R.coffre || {}).niveaux; return N ? Math.round(N[Math.min(this.niveauCoffre(), N.length - 1)].capacite * (this.palierPiece('chef').caisse || 1)) : null; }
  prochainCoffre() { const N = (this.R.coffre || {}).niveaux; return N && N[this.niveauCoffre() + 1] || null; }
  agrandirCoffre() {
    const p = this.prochainCoffre(); if (!p || this.e.argent < p.prix) return false;
    this.depenser(p.prix, 'Coffre'); this.e.coffreNiveau = this.niveauCoffre() + 1; this.emettre('coffre', p); return true;
  }
  // 0.37 : un bug laissait le coffre passer sous zéro jeu fermé et creusait une dette. Une seule fois : ardoise effacée.
  effacerDetteBug() {
    const e = this.e; if (e.drapeaux.detteEffacee) return false; e.drapeaux.detteEffacee = true;
    const avait = e.argent < 0 || e.coffre < 0; if (e.coffre < 0) e.coffre = 0; if (e.argent < 0) e.argent = 0; return avait;
  }
  recolter() { const g = Math.round(this.e.coffre); this.e.argent += g; this.e.coffre = 0; this.emettre('argent', { delta: g, motif: 'Coffre' }); return g; }

  // Temps réel : dans combien de secondes de jeu une décision t'attendra (réponse d'un client, rapport à écrire, nouvel appel).
  prochaineDecision() {
    const e = this.e; let d = Infinity;
    for (const a of e.affaires) {
      if (a.fin == null) continue;
      if (a.etape === 'reponse' || a.etape === 'labo') d = Math.min(d, a.fin - e.t);
      else if (a.etape === 'mission') d = Math.min(d, a.fin - e.t + R.dureeLaboSecondes(this.R, this.tutoriel));
    }
    if (e.prochainAppel >= 0) d = Math.min(d, e.prochainAppel - e.t);
    return d === Infinity ? null : Math.max(0, d);
  }

  // Apprentissage (1.2) : une attente (mission, labo, rédaction, réponse, paiement) se passe d'un toucher au lieu de meubler avec des petits boulots.
  attenteTutoriel() {
    if (!this.tutoriel) return null;
    const p = this.prochaineAction();
    return ['mission', 'labo', 'redaction', 'reponse', 'attentePaiement'].includes(p.etape) && p.affaire ? p.affaire : null;
  }
  accelererTutoriel() {
    const a = this.attenteTutoriel(); if (!a) return false;
    const etape = a.etape;
    for (let i = 0; i < 600 && a.etape === etape && this.tutoriel; i++) this.tick(1);
    return a.etape !== etape;
  }
  // ---------- Aide « Que faire maintenant ? » ----------
  prochaineAction() {
    const A = this.affairesActives();
    if (this.e.scene) return { etape: 'scene', affaire: null };
    const ao = this.aoActuel();
    if (ao && (ao.etat === 'ouvert' || ao.etat === 'resultat')) return { etape: 'ao', affaire: null, ao };
    if (A.some((a) => a.etape === 'aEncaisser')) return { etape: 'aEncaisser', affaire: A.find((a) => a.etape === 'aEncaisser') };
    const pose = A.find((a) => this.posePossible(a));
    if (pose) return { etape: 'pose', affaire: pose };
    const obj = this.objectifsVisibles().find((o) => o.fini);
    if (obj) return { etape: 'objectif', affaire: null, objectif: obj };
    if (this.offresCadre().length && this.cadresActifs().length < this.cadresMax()) return { etape: 'cadres', affaire: null };
    for (const etape of ['appel', 'rapport', 'aPlanifier']) {
      const a = A.find((x) => x.etape === etape);
      if (a && !(etape === 'aPlanifier' && this.manque(a))) return { etape, affaire: a };
    }
    if (this.e.caisseAgence >= this.seuilBulleAgence() && this.seuilBulleAgence() > 0) return { etape: 'caisse', affaire: null };
    // 1.2 : on ne pousse plus à relancer les petites tâches (le geste répétitif) ; seulement à récolter une tâche finie.
    const tache = this.D.taches.taches.find((T) => this.etatTache(T.id).etat === 'finie');
    if (tache && this.e.drapeaux.departChoisi && !this.tempsReel()) return { etape: 'tache', affaire: null, tache };
    for (const etape of ['aPlanifier', 'redaction', 'mission', 'labo', 'reponse', 'attentePaiement']) {
      const a = A.find((x) => x.etape === etape);
      if (a) return { etape: etape === 'aPlanifier' ? 'bloque' : etape, affaire: a };
    }
    return { etape: 'rien', affaire: null };
  }
}
Object.assign(Jeu.prototype, Jury, Marche, Tresorerie, Credit, Colis, Style, Visite, Vie, Monde, Bureau, Terrains, Amenagements, Empire, Ateliers, Voisins, Guide, Paris, Drone, Envies, Cle);
