// 1.6 : le rythme d'une visite (un but, un moment décisif, un bilan) et la ville qui s'embellit.
// Règles : reglages.visite, reglages.coup, reglages.embellie. Aucun texte ici.
const STAT = { missionFinie: 'missions', devisEnvoye: 'devis', rapportEnvoye: 'rapports' };

export const Visite = {
  // ---------- Visite : du début à la fin du temps rapide ----------
  suivreVisite(nom, d) {
    if (nom === 'elan') return this.nouvelleVisite();
    if (nom === 'missionFinie' && !this.absence) this.gagnerCoeurs((this.R.embellie || {}).parMission || 0); else if (nom === 'missionFinie') this.e.coeurs = this.coeurs() + ((this.R.embellie || {}).parMission || 0);
    const V = this.e && this.e.visite; if (!V || V.clos) return;
    const k = STAT[nom]; if (k) V.c[k] = (V.c[k] || 0) + 1;
    if (nom === 'encaisse') V.c.chiffre = (V.c.chiffre || 0) + (d.montant || 0);
    if (nom === 'contestation' || nom === 'retardClient') V.accroc = true;
  },
  nouvelleVisite() {
    const K = this.R.visite, e = this.e; if (!K || this.tutoriel) return null;
    if (e.visite && !e.visite.clos) this.cloreVisite();
    const avant = e.visite && e.visite.but, L = K.buts.filter((b) => b.id !== avant && (!b.missionsMin || e.stats.missions >= b.missionsMin)), b = L[Math.floor(this.hasard() * L.length)] || K.buts[0];
    const n = b.stat === 'chiffre' ? Math.max(b.n, Math.round(this.e.equipe.length * b.parTechnicien / 100) * 100) : b.n + Math.floor((e.equipe.length - 1) / (b.techniciensParPlus || 99));
    e.visite = { but: b.id, n, prime: Math.min(K.prime.max, K.prime.base + K.prime.parMission * e.stats.missions), c: {}, pris: false, clos: false };
    return e.visite;
  },
  butVisite() {
    const V = this.e.visite, b = V && ((this.R.visite || {}).buts || []).find((x) => x.id === V.but); if (!b) return null;
    const v = V.c[b.stat] || 0; return { ...b, n: V.n, prime: V.prime, valeur: Math.min(v, V.n), fait: v >= V.n, pris: V.pris, clos: V.clos };
  },
  prendreButVisite() {
    const b = this.butVisite(); if (!b || !b.fait || b.pris) return 0;
    this.e.visite.pris = true; this.e.argent += b.prime; this.emettre('argent', { delta: b.prime, motif: 'but de la visite' }); return b.prime;
  },
  visiteFinie() { const V = this.e.visite; return !!(V && !V.clos && !this.elanActif()); },
  // Bilan : trois étoiles possibles ; chaque étoile donne un cœur à la ville.
  cloreVisite() {
    const V = this.e.visite; if (!V || V.clos) return null;
    const but = this.butVisite(), prime = this.prendreButVisite(), C = V.coup || {}; V.clos = true; if (C.etat === 'ouvert' || C.etat === 'pret') C.etat = 'passe';
    const actif = Object.values(V.c).some((x) => x > 0), coeurs0 = this.coeurs();
    const etoiles = { but: !!(but && but.fait), coup: C.etat === 'reussi', propre: actif && !V.accroc }, n = Object.values(etoiles).filter(Boolean).length;
    if (actif) this.gagnerCoeurs(n * ((this.R.embellie || {}).parEtoile || 0));
    return { actif, etoiles, n: actif ? n : 0, but, prime, c: { ...V.c }, coup: C, coeurs: this.coeurs() - coeurs0, retours: this.retours() };
  },
  // Ce qui t'attend au retour, du plus proche au plus lointain (secondes réelles).
  retours() {
    const e = this.e, L = [], h = this.horloge();
    for (const a of e.affaires) if (a.fin != null && ['mission', 'labo', 'reponse'].includes(a.etape)) L.push({ id: a.etape, s: this.enReel(a.fin - e.t), client: (this.client(a.client) || {}).nom || '' });
    const vus = new Set(), M = L.sort((x, y) => x.s - y.s).filter((x) => !vus.has(x.id) && vus.add(x.id));
    if (e.colis && e.colis.prochain && h) M.push({ id: 'colis', s: Math.max(0, (e.colis.prochain - h) / 1000) });
    const p = this.elanProchain(); if (p && h && p > h) M.push({ id: 'elan', s: (p - h) / 1000 });
    return M.sort((x, y) => x.s - y.s).slice(0, 3);
  },

  // ---------- Moment décisif : tenter plus, ou s'arrêter ----------
  majCoup(dt) {
    const V = this.e.visite, K = this.R.coup; if (!V || V.clos || !K) return;
    const C = V.coup, a = C && this.affaire(C.affaire);
    if (C && (C.etat === 'pret' || C.etat === 'ouvert')) {
      if (!a || a.etape !== 'mission') C.etat = 'passe';
      else if (C.etat === 'ouvert') { if (this.absence) this.arreterCoup(); else if (a.fin != null) a.fin += dt; }
      return;
    }
    if (C || this.absence || this.e.scene || !this.elanActif()) return;
    const x = this.e.affaires.find((m) => m.etape === 'mission' && !m.imprevu && !(this.atelier() && this.atelier().affaire === m.id) && m.fin != null && (this.e.t - m.debutMission) / (m.duree || 1) >= K.apartirDe && m.fin - this.e.t > K.resteMin);
    if (x) { V.coup = { affaire: x.id, niveau: 0, etat: 'pret', prix: x.prix }; this.emettre('coupPret', x); }
  },
  coup() { const C = this.e.visite && this.e.visite.coup; return C && (C.etat === 'pret' || C.etat === 'ouvert') ? C : null; },
  ouvrirCoup() { const C = this.coup(); if (C) C.etat = 'ouvert'; return C; },
  // Risque du prochain palier : l'expérience du technicien et des pompes étalonnées le font baisser.
  risqueCoup() {
    const C = this.coup(), K = this.R.coup, p = C && K.paliers[C.niveau]; if (!p) return null;
    const a = this.affaire(C.affaire), t = this.e.equipe.find((x) => x.id === a.tech);
    return Math.max(K.risqueMin, p.risque - ((t && t.etoiles) || 0) * K.parEtoile - (this.etalonne() ? K.siEtalonne : 0));
  },
  gainCoup(niveau) { const C = this.e.visite.coup, p = this.R.coup.paliers[niveau - 1]; return p ? Math.round(C.prix * p.gain / 10) * 10 : 0; },
  tenterCoup() {
    const C = this.coup(); if (!C) return null; const r = this.risqueCoup(), tirage = this.hasard(), a = this.affaire(C.affaire);
    if (tirage < r) { C.etat = 'rate'; C.perte = Math.round(C.prix * this.R.coup.perte / 10) * 10; a.prix -= C.perte; this.emettre('coup', { rate: true, affaire: a }); return { ok: false, tirage, risque: r, perte: C.perte }; }
    C.niveau++; const fini = C.niveau >= this.R.coup.paliers.length; if (fini) this.arreterCoup(); return { ok: true, tirage, risque: r, niveau: C.niveau, fini, gain: this.gainCoup(C.niveau) };
  },
  arreterCoup() {
    const C = this.coup(); if (!C) return 0; if (!C.niveau) { C.etat = 'passe'; return 0; }
    const g = this.gainCoup(C.niveau), a = this.affaire(C.affaire); C.etat = 'reussi'; C.gain = g; a.prix += g; this.emettre('coup', { gain: g, affaire: a }); return g;
  },

  // ---------- La ville s'embellit ----------
  coeurs() { return this.e.coeurs ?? (this.e.coeurs = this.e.stats.missions * ((this.R.embellie || {}).parMission || 0)); },
  etapesEmbellie(c = this.coeurs()) { return ((this.R.embellie || {}).etapes || []).filter((x) => c >= x.coeurs).length; },
  gagnerCoeurs(n) {
    if (!n || !this.R.embellie) return; const a = this.coeurs(), k = this.etapesEmbellie(a); this.e.coeurs = a + n;
    for (let i = k; i < this.etapesEmbellie(); i++) this.emettre('embellie', { rang: i + 1, etape: this.R.embellie.etapes[i] });
  },
  prochaineEmbellie() { const E = this.R.embellie, k = this.etapesEmbellie(), x = E && E.etapes[k], c = this.coeurs(), d = k ? E.etapes[k - 1].coeurs : 0; return x ? { ...x, reste: x.coeurs - c, k: (c - d) / (x.coeurs - d) } : null; },

  // ---------- Menus qui s'ouvrent au fil des premières missions ----------
  menuOuvert(k, groupe = 'barre') { const n = ((this.R.menus || {})[groupe] || {})[k] || 0; return !n || (this.e.reseau || []).length > 0 || (!this.tutoriel && this.e.stats.missions >= n); }
};
