// 1.5 : le jury des rapports, le concours « Les Mesures d'or » et le marché.
// Règles dans data/reglages.json (jury, marche). Méthodes ajoutées à la classe Jeu.
import * as R from './regles.js';

const borne = (x, a, b) => Math.max(a, Math.min(b, x));

export const Jury = {
  juryE() { return this.e.jury || (this.e.jury = { n: 0, edition: 1, enCours: { nb: 0, somme: 0, public: 0, meilleur: null }, records: {}, mur: [], trophees: [], remise: null }); },
  juryActif() { return !!this.R.jury && !this.tutoriel; },
  typeClient(c) { return (c && this.R.jury.accords[c.type]) ? c.type : 'petite_entreprise'; },
  // Style de rapport préféré d'un client : 2 préféré, 1 accepté, 0 mal vu. Toujours affiché au joueur.
  accordStyle(type, style) { return (this.R.jury.accords[type] || {})[style] ?? 1; },

  juger(a, tech, relu) {
    if (!this.juryActif()) return null;
    const J = this.R.jury, P = J.points, c = this.client(a.client), type = this.typeClient(c), E = this.juryE();
    const accord = this.accordRapport(a, a.style);
    const m = this.metierDe(a).id, metier = this.niveauJalon(m), note = (x) => borne(Math.round(x + (this.hasard() * 2 - 1) * P.alea), 1, 10);
    const notes = {
      labo: note(P.mesure.base + P.mesure.parEtoile * tech.etoiles + (a.diplome ? P.mesure.diplome : 0) - (a.incomplet ? P.mesure.incomplet : 0) - (a.fatigue ? P.mesure.fatigue : 0)),
      inspection: note((a.auto ? P.style[a.style] ?? 5 : P.juste[accord]) + this.bonusCreditJury() + (relu ? P.relecture : 0) - (a.conteste ? P.conteste : 0)),
      client: note(P.accord[accord] - (a.conteste ? P.conteste : 0)),
      gerard: note(P.metier.base + P.metier.parJalon * metier)
    };
    const total = notes.labo + notes.inspection + notes.client + notes.gerard, mention = J.mentions.find((x) => total >= x.min) || J.mentions[J.mentions.length - 1];
    const prime = Math.round(a.prix * (mention.prime || 0) / 10) * 10; a.prix += prime;
    if (mention.humeur && this.R.humeur) this.humeur(a.client, mention.humeur);
    const avant = E.records[m] || 0, record = avant > 0 && total > avant; if (total > avant) E.records[m] = total;
    this.crediterRapport(!a.conteste);
    E.n++; const X = E.enCours; X.nb++; X.somme += total; X.public += notes.client;
    const fiche = { client: a.client, metier: m, total, le: this.horloge() || 0 };
    if (!X.meilleur || total > X.meilleur.total) X.meilleur = fiche;
    if (mention.mur) { E.mur.push(fiche); E.mur.sort((p, q) => q.total - p.total); E.mur.length = Math.min(E.mur.length, J.murMax); }
    a.jury = { notes, total, mention: mention.id, prime, accord, record, type };
    if (!E.remise && X.nb >= this.tailleEdition()) this.tenirConcours();
    return a.jury;
  },

  tailleEdition() { const C = this.R.jury.concours; return this.juryE().edition === 1 ? C.premier || C.rapports : C.rapports; },

  // ---------- Les Mesures d'or : une édition tous les N rapports ----------
  tenirConcours() {
    const C = this.R.jury.concours, E = this.juryE(), X = E.enCours, k = Math.min(C.hausseMax, (E.edition - 1) * C.hausse);
    const moi = { rapport: X.meilleur ? X.meilleur.total : 0, agence: X.somme / X.nb, public: X.public / X.nb * 4 };
    const prix = C.prix.map((p) => {
      const L = Object.entries(C.rivaux).map(([camp, v]) => ({ camp, note: Math.round(Math.min(40, v[p.id] + k + (this.hasard() * 2 - 1) * C.alea) * 10) / 10 }));
      L.push({ camp: 'bleus', note: Math.round(moi[p.id] * 10) / 10 }); L.sort((a, b) => b.note - a.note || (a.camp === 'bleus' ? -1 : 1));
      return { id: p.id, classement: L, gagne: L[0].camp === 'bleus', prime: L[0].camp === 'bleus' ? Math.round(p.prime * (1 + (E.edition - 1) * C.primeParEdition) / 100) * 100 : 0 };
    });
    E.remise = { edition: E.edition, prix, meilleur: X.meilleur };
    E.edition++; E.enCours = { nb: 0, somme: 0, public: 0, meilleur: null };
    this.emettre('concours', E.remise);
  },
  recupererConcours() {
    const E = this.juryE(), r = E.remise; if (!r) return 0;
    E.remise = null; const gagnes = r.prix.filter((p) => p.gagne), g = gagnes.reduce((s, p) => s + p.prime, 0);
    for (const p of gagnes) E.trophees.push({ prix: p.id, edition: r.edition });
    if (g) { this.e.argent += g; this.emettre('argent', { delta: g, motif: 'Mesures d’or' }); }
    if (gagnes.length) { this.e.reputation = Math.min(5, Math.round((this.e.reputation + this.R.jury.concours.reputation * gagnes.length * this.freinReputation()) * 1000) / 1000); this.e.drapeaux.premierTrophee = true; }
    this.emettre('concoursFini', { gagnes: gagnes.length, prime: g }); return g;
  }
};

const onde = (cle, heures) => { let p = 0; for (const c of cle) p = (p * 31 + c.charCodeAt(0)) % 9973; return 0.62 * Math.sin(2 * Math.PI * heures / (58 + p % 17) + p) + 0.38 * Math.sin(2 * Math.PI * heures / (21 + p % 7) + p * 1.7); };

export const Marche = {
  marcheActif() { return !!this.R.marche && !this.tutoriel && this.tempsReel() && this.e.stats.missions >= (this.R.marche.apresMissions || 0); },
  // Cours d'un métier à une heure donnée : même valeur pour tout le monde, on peut donc tracer les derniers jours.
  cours(metier, h = this.horloge()) { if (!this.marcheActif() || !h) return 1; return Math.round((1 + this.R.marche.amplitude * onde(metier, Math.floor(h / 3600000))) * 100) / 100; },
  historique(cle, n = 24, pasH = 3) { const h = this.horloge() || Date.now(), L = []; for (let i = n - 1; i >= 0; i--) L.push(cle === 'supports' ? this.prixSupport(h - i * pasH * 3600000) : this.cours(cle, h - i * pasH * 3600000)); return L; },
  tendance(metier) { const h = this.horloge(); if (!h) return 0; const d = this.cours(metier, h) - this.cours(metier, h - 4 * 3600000); return d > 0.012 ? 1 : d < -0.012 ? -1 : 0; },
  viser(metier) { if (metier && !(this.e.metiers || [this.e.metier]).includes(metier)) return false; this.e.vise = this.e.vise === metier ? null : metier; this.emettre('vise', this.e.vise); return true; },

  // Supports de prélèvement : filtres et tubes, moins chers certains jours. Une mission en utilise un par prélèvement.
  prixSupport(h = this.horloge()) { const S = this.R.marche.supports; return Math.round(S.prix * (1 + S.amplitude * onde('supports', Math.floor((h || 0) / 3600000)))); },
  avisSupport() { const S = this.R.marche.supports, k = this.prixSupport() / S.prix; return k < 0.88 ? 'bon' : k > 1.1 ? 'cher' : 'moyen'; },
  acheterSupports(n) {
    const S = this.R.marche && this.R.marche.supports; if (!this.marcheActif() || !(n > 0) || (this.e.supports || 0) + n > S.max) return false;
    const prix = n * this.prixSupport(); if (this.e.argent < prix) return false;
    this.depenser(prix, 'Supports'); this.e.supports = (this.e.supports || 0) + n; this.emettre('supports', { n, prix }); return true;
  },
  // Facture du laboratoire d'une mission ; prendre = vrai retire les supports du stock.
  factureLabo(c, prendre = false) {
    const brut = R.coutsMission(this.R, c, 1).labo * (1 - (this.palierPiece('labo').laboRemise || 0)), S = (this.R.marche || {}).supports;
    if (!S || !this.marcheActif() || !brut || (this.R.couts.labo[c.metier] && !this.R.couts.labo[c.metier].parPrelevement)) return Math.round(brut);
    const n = c.prelevements || 1, u = Math.min(n, this.e.supports || 0); if (prendre && u) this.e.supports -= u;
    return Math.round(brut * (1 - S.part * u / n));
  }
};

// ---------- Relevé du jour : d'où vient l'argent, où il part ----------
const POSTES = { Laboratoire: 'labo', Supports: 'labo', 'Déplacement et repas': 'trajets', Carburant: 'trajets', 'Frais de gestion': 'charges', Garage: 'pannes', Prestations: 'prestations', Coffre: 'absence' };
export const Tresorerie = {
  // Ouvre le relevé du jour ; celui de la veille est gardé.
  registre(deja = 0) { // deja : mouvement du jour déjà passé sur le compte
    const j = this.jourReel(), G = this.e.registre; if (G && G.jour === j) return G;
    return (this.e.registre = { jour: j, depart: this.e.argent - deja, postes: {}, hier: G ? Math.round(this.e.argent - deja - G.depart) : null });
  },
  noter(nom, d) {
    if (this.absence || !this.e || !this.R || !this.R.temps) return;
    let poste, delta;
    if (nom === 'charges') { poste = 'charges'; delta = -d; }
    else if (nom === 'encaisse') { poste = 'missions'; delta = d.montant; }
    else if (nom === 'argent' && d && d.delta) { delta = d.delta; poste = POSTES[d.motif] || (delta < 0 ? 'achats' : 'primes'); }
    else return;
    const P = this.registre(delta).postes; P[poste] = (P[poste] || 0) + delta;
  },
  // Lignes triées par poids ; ce qui n'a pas de motif va dans « divers », le total tombe donc toujours juste.
  releve(G = this.registre()) {
    const total = Math.round(this.e.argent - G.depart), lignes = Object.entries(G.postes).map(([id, v]) => ({ id, v: Math.round(v) })).filter((x) => x.v), reste = total - lignes.reduce((s, x) => s + x.v, 0);
    if (Math.abs(reste) >= 5) lignes.push({ id: 'divers', v: reste });
    lignes.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
    return { total, lignes, entrees: lignes.filter((x) => x.v > 0).reduce((s, x) => s + x.v, 0), sorties: -lignes.filter((x) => x.v < 0).reduce((s, x) => s + x.v, 0), hier: G.hier };
  }
};

// ---------- Crédibilité et pression des clients (reglages.credit) ----------
const hacher = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
export const Credit = {
  creditActif() { return !!this.R.credit && !this.tutoriel; },
  credit() { return this.e.credit ?? (this.R.credit || {}).depart ?? 60; },
  crediter(n) { if (!this.creditActif()) return; const av = this.credit(), S = this.R.credit.seuilBas; this.e.credit = borne(Math.round((av + n) * 10) / 10, 0, 100); if (av >= S && this.e.credit < S) this.emettre('creditBas', this.e.credit); },
  crediterRapport(ok) { const K = this.R.credit; if (!this.creditActif()) return; if (!ok) this.crediter(K.conteste); else if (this.credit() < K.plafondRapports) this.crediter(Math.min(K.rapport, K.plafondRapports - this.credit())); },
  bonusCredit() { return this.creditActif() ? (this.credit() - this.R.credit.depart) * this.R.credit.chanceParPoint : 0; },
  bonusCreditJury() { if (!this.creditActif()) return 0; const c = this.credit(); return c >= this.R.credit.seuilHaut ? 1 : c < this.R.credit.seuilBas ? -2 : 0; },
  // Sous le seuil bas, les clients publics et la santé n'appellent plus.
  boudeCredit(id) { return this.creditActif() && this.credit() < this.R.credit.seuilBas && this.R.credit.exigeants.includes((this.client(id) || {}).type); },

  // Résultat de la mesure, en part de la limite (1 = pile à la limite). Fixé par l'affaire : il ne change jamais.
  mesure(a) {
    const K = this.R.credit; if (!K || !a) return null; const x = hacher(a.id + a.client + Math.round(a.debutMission || 0)), y = hacher('b' + a.id + a.client);
    let v = x < K.partConforme ? 0.15 + 0.5 * y : x < K.partConforme + K.partLimite ? 0.75 + 0.22 * y : 1.12 + 0.6 * y;
    v = Math.round(v * 100) / 100; return { v, etat: v > 1 ? 'rouge' : v >= 0.7 ? 'orange' : 'vert' };
  },
  affairePression(d, sid) {
    const K = this.R.credit, e = this.e; if (!this.creditActif() || e.stats.missions < K.apresMissions || e.t < (e.pressionLibre || 0)) return null;
    for (const x of e.affaires) {
      if (!['rapport', 'redaction'].includes(x.etape) || x.pression || x.contrat || (x.tires || {})[sid]) continue;
      const c = this.client(x.client); if (!c || !d.metiers.includes(c.metier) || (d.types && !d.types.includes(c.type)) || this.mesure(x).etat !== 'rouge') continue;
      x.tires = { ...(x.tires || {}), [sid]: true }; if (this.hasard() >= d.chance) continue;
      x.pression = true; e.pressionLibre = e.t + K.ecartSecondes; return x;
    }
    return null;
  },
  ouvrirDossier(a) { const [x, y] = this.R.credit.controle.delai; (this.e.dossiers || (this.e.dossiers = [])).push({ client: a.client, t: this.e.t + x + this.hasard() * (y - x) }); },
  // Un rapport adouci ressort parfois. Sinon, le dossier se referme sans bruit.
  dossierControle() { const L = this.e.dossiers || [], i = L.findIndex((x) => this.e.t >= x.t); if (i < 0) return null; const [x] = L.splice(i, 1); return this.hasard() < this.R.credit.controle.chance ? x : null; }
};

// ---------- Le colis : une petite surprise à ouvrir, et un objet à collectionner (reglages.colis) ----------
export const Colis = {
  objetsColis() { return ((this.e.colis || {}).vus || []).filter((id) => this.R.colis.objets.some((o) => o.id === id)); },
  colisPret() {
    const K = this.R.colis, h = this.horloge(); if (!K || !K.actif || this.tutoriel || this.absence || h == null || this.e.stats.missions < K.apresMissions) return false;
    const p = (this.e.colis || {}).prochain || 0; return h >= p || p - h > K.heures * 3600000; // horloge reculée : le colis n'est pas bloqué
  },
  // Objet jamais vu en premier ; ensuite, au hasard. Renvoie { objet, gain, nouveau, complet }.
  ouvrirColis() {
    if (!this.colisPret()) return null;
    if (this.mobilier) this.mobilier();
    const K = this.R.colis, C = this.e.colis || (this.e.colis = { prochain: 0, vus: [] }), tirer = (L) => L[Math.min(L.length - 1, Math.floor(this.hasard() * L.length))];
    const restants = K.objets.filter((o) => !C.vus.includes(o.id)), objet = tirer(restants.length ? restants : K.objets), nouveau = restants.length > 0;
    if (nouveau) { C.vus.push(objet.id); if (objet.meuble) this.recevoirMeuble(objet.meuble); } C.prochain = this.horloge() + K.heures * 3600000;
    const S = (this.R.marche || {}).supports, G = K.gains.filter((g) => g.type !== 'supports' || (this.marcheActif() && (this.e.supports || 0) + g.n <= S.max)), gain = tirer(G);
    if (gain.type === 'argent') { this.e.argent += gain.n; this.emettre('argent', { delta: gain.n, motif: 'Colis' }); }
    else if (gain.type === 'supports') this.e.supports = (this.e.supports || 0) + gain.n;
    else this.e.moral = Math.min(100, (this.e.moral ?? 50) + gain.n);
    const complet = nouveau && restants.length === 1; this.emettre('colis', { objet, gain, nouveau });
    return { objet, gain, nouveau, complet };
  }
};
