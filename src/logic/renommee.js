// 1.5 : le jury des rapports, le concours « Les Mesures d'or » et le marché.
// Règles dans data/reglages.json (jury, marche). Méthodes ajoutées à la classe Jeu.
import * as R from './regles.js';

const borne = (x, a, b) => Math.max(a, Math.min(b, x));

export const Jury = {
  juryE() { return this.e.jury || (this.e.jury = { n: 0, edition: 1, enCours: { nb: 0, somme: 0, public: 0, meilleur: null }, records: {}, mur: [], trophees: [], remise: null }); },
  juryActif() { return !!this.R.jury && !this.tutoriel; },
  typeClient(c) { return (c && this.R.jury.accords[c.type]) ? c.type : 'petite_entreprise'; },
  // Accord déjà découvert entre un type de client et un angle : 0 à côté, 1 bon, 2 parfait ; null si jamais essayé.
  accordConnu(type, angle) { const v = (this.e.accords || {})[type + ':' + angle]; return v == null ? null : v; },
  meilleurAngle(type) { const L = this.R.jury.angles; let m = L[0].id, s = -1; for (const x of L) { const k = this.accordConnu(type, x.id); if (k != null && k > s) { s = k; m = x.id; } } return s >= 1 ? m : (L.find((x) => this.accordConnu(type, x.id) == null) || L[0]).id; },

  juger(a, tech, relu) {
    if (!this.juryActif()) return null;
    const J = this.R.jury, P = J.points, c = this.client(a.client), type = this.typeClient(c), E = this.juryE();
    if (!J.angles.some((x) => x.id === a.angle)) a.angle = this.meilleurAngle(type);
    const accord = J.accords[type][a.angle], nouveau = this.accordConnu(type, a.angle) == null;
    (this.e.accords || (this.e.accords = {}))[type + ':' + a.angle] = accord;
    const m = this.metierDe(a).id, metier = this.niveauJalon(m), note = (x) => borne(Math.round(x + (this.hasard() * 2 - 1) * P.alea), 1, 10);
    const notes = {
      labo: note(P.mesure.base + P.mesure.parEtoile * tech.etoiles + (a.diplome ? P.mesure.diplome : 0) - (a.incomplet ? P.mesure.incomplet : 0) - (a.fatigue ? P.mesure.fatigue : 0)),
      inspection: note((P.style[a.style] ?? 5) + (relu ? P.relecture : 0) - (a.conteste ? P.conteste : 0)),
      client: note(P.accord[accord] - (a.conteste ? P.conteste : 0)),
      gerard: note(P.metier.base + P.metier.parJalon * metier)
    };
    const total = notes.labo + notes.inspection + notes.client + notes.gerard, mention = J.mentions.find((x) => total >= x.min) || J.mentions[J.mentions.length - 1];
    const prime = Math.round(a.prix * (mention.prime || 0) / 10) * 10; a.prix += prime;
    if (mention.humeur && this.R.humeur) this.humeur(a.client, mention.humeur);
    const avant = E.records[m] || 0, record = avant > 0 && total > avant; if (total > avant) E.records[m] = total;
    E.n++; const X = E.enCours; X.nb++; X.somme += total; X.public += notes.client;
    const fiche = { client: a.client, metier: m, angle: a.angle, total, le: this.horloge() || 0 };
    if (!X.meilleur || total > X.meilleur.total) X.meilleur = fiche;
    if (mention.mur) { E.mur.push(fiche); E.mur.sort((p, q) => q.total - p.total); E.mur.length = Math.min(E.mur.length, J.murMax); }
    a.jury = { notes, total, mention: mention.id, prime, accord, nouveau, record, type, angle: a.angle };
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
