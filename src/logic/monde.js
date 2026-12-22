// 1.0 : le monde autour de l'agence. Collection de poussières, météo, mascotte, grande alerte, saynètes, finale nationale, premiers pas.
// Contenu : data/monde.json. Chiffres : reglages.monde. Les invitations passent par vie.js (une seule à la fois).
// Le hasard de ce fichier ne touche pas à hasard() : la partie reste identique avec ou sans lui.
const H = 3600000;
export const hache = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };

export const Monde = {
  mondeActif() { return !!(this.R.monde && this.D.monde); },
  suivreMonde(nom, d) {
    if (!this.mondeActif() || !this.e) return;
    if (nom === 'missionFinie' && !this.tutoriel) this.croiserPoussiere(d);
    if (nom === 'encaisse' && d && d.premier) this.croiserPoussiere(d.affaire, true);
  },

  // ---------- Collection de poussières ----------
  poussieresE() { return this.e.poussieres || (this.e.poussieres = { vues: {}, libres: [], paliers: 0 }); },
  espece(id) { return this.D.monde.especes.find((x) => x.id === id); },
  croiserPoussiere(a, sure = false) {
    const K = this.R.monde.poussieres, P = this.poussieresE(), c = a && a.client && this.client(a.client); if (!c || P.libres.length >= K.libresMax) return null;
    const L = this.D.monde.especes, s = `${this.e.ville}|${a.id}|${this.e.stats.missions}`, r = hache(s), m = (this.meteo() || {}).id, prop = L.filter((x) => (x.agents || []).includes(c.agent) || (x.metier && x.metier === c.metier && !(c.agent && L.some((y) => (y.agents || []).includes(c.agent)))));
    const pioche = (T, z) => T.length ? T[Math.floor(hache(s + z) * T.length)] : null; let x = null;
    if (sure) x = pioche(prop, 'a') || L[0];
    else if (r < K.legendaire && this.e.stats.missions >= K.legendaireMissions) x = pioche(L.filter((y) => y.rare === 2), 'l');
    else if (r < K.meteo) x = pioche(L.filter((y) => y.meteo && y.meteo.includes(m)), 'm');
    else if (r < K.metier || prop.some((y) => !P.vues[y.id]) && r < K.nouvelle) x = pioche(prop.filter((y) => !P.vues[y.id]), 'n') || pioche(prop, 'p');
    if (!x || P.libres.some((y) => y.id === x.id)) return null;
    const o = { id: x.id, lieu: c.batiment || null, client: c.id, le: this.horloge(), touches: x.rare === 2 ? 3 : 2 }; P.libres.push(o); this.emettre('poussiere', o); return o;
  },
  lacherPoussiere(id) { const P = this.poussieresE(); if (!P.libres.some((x) => x.id === id)) P.libres.push({ id, lieu: null, client: null, le: this.horloge(), touches: 2 }); },
  attraperPoussiere(id) {
    const P = this.poussieresE(), K = this.R.monde.poussieres, i = P.libres.findIndex((x) => x.id === id), x = this.espece(id); if (i < 0 || !x) return null;
    P.libres.splice(i, 1); const neuve = !P.vues[id]; P.vues[id] = (P.vues[id] || 0) + 1; const prime = neuve ? K.prime[x.rare || 0] : 0;
    if (prime) { this.e.argent += prime; this.emettre('argent', { delta: prime, motif: 'Collection' }); } if (neuve) this.gagnerCoeurs(1);
    this.emettre('poussiereAttrapee', { id, neuve }); return { x, neuve, n: P.vues[id], prime, doree: P.vues[id] === K.doree, palier: neuve ? this.palierPoussieres() : null };
  },
  nPoussieres() { return Object.keys(this.poussieresE().vues).length; },
  palierPoussieres() {
    const P = this.poussieresE(), T = this.R.monde.poussieres.paliers, p = T[P.paliers]; if (!p || this.nPoussieres() < p.n) return null;
    P.paliers++; if (p.argent) { this.e.argent += p.argent; this.emettre('argent', { delta: p.argent, motif: 'Collection' }); } if (p.meuble) this.recevoirMeuble(p.meuble); return p;
  },

  // ---------- Météo : la même pour toute la ville pendant six heures réelles ----------
  meteo() {
    const K = (this.R.monde || {}).meteo; if (!K || this.tutoriel) return null; if (this._meteoForcee) return { id: this._meteoForcee, ...K.types[this._meteoForcee] };
    const c = Math.floor(this.horloge() / (K.heures * H)), T = K.saisons[this.date().saison], tot = Object.values(T).reduce((a, b) => a + b, 0); let r = hache(this.e.region + c) * tot;
    for (const [id, p] of Object.entries(T)) if ((r -= p) < 0) { const x = id === 'neige' && ((this.D.regions.regions.find((q) => q.id === this.e.region) || {}).neige ?? 0.5) < 0.4 ? 'pluie' : id; return { id: x, ...K.types[x] }; } return { id: 'soleil', ...K.types.soleil };
  },
  meteoCompte() { return this.mondeActif() && !this.tutoriel && this.e.stats.missions >= this.R.monde.meteo.apresMissions; },
  meteoPrix(metier) { const m = this.meteoCompte() && this.meteo(); return (m && m.prix && m.prix[metier]) || 1; },
  meteoDuree(metier) { const m = this.meteoCompte() && this.meteo(); return (m && m.duree && m.duree[metier]) || 1; },

  // ---------- Mascotte ----------
  invit_mascotte() { return !this.e.mascotte && this.e.stats.missions >= this.R.monde.mascotte.apresMissions ? { lieu: 'agence' } : null; },
  adopterMascotte(espece, nom) {
    if (this.e.mascotte || !this.D.monde.mascottes.some((x) => x.id === espece)) return false;
    this.e.mascotte = { espece, nom: String(nom || '').trim().slice(0, 14) || this.D.monde.mascottes.find((x) => x.id === espece).noms[0], calin: 0 }; this.noterInvit('mascotte'); this.souvenir('mascotte', { p: this.e.mascotte.nom }, null); this.emettre('mascotte', this.e.mascotte); return true;
  },
  caresser() {
    const m = this.e.mascotte, K = this.R.monde.mascotte, h = this.horloge(); if (!m) return null; const neuf = !(h >= m.calin && h - m.calin < K.calinHeures * H);
    if (neuf) { m.calin = h; m.calins = (m.calins || 0) + 1; this.e.moral = Math.min(100, (this.e.moral || 0) + K.moral); } return { neuf };
  },

  // ---------- Saynètes : bêtises de la mascotte, vie du réseau ----------
  saynetesPossibles() { const e = this.e; return this.D.monde.saynetes.filter((s) => (!s.mascotte || (e.mascotte && (s.mascotte === true || s.mascotte === e.mascotte.espece))) && (e.reseau || []).length >= (s.agences || 0) && e.stats.missions >= (s.missions || 0)); },
  invit_saynete() {
    const S = this.e.saynetes || {}, K = this.R.monde.saynetes, h = this.horloge(); if (S.prochain && h < S.prochain && S.prochain - h <= K.heures * H) return null;
    const vues = S.vues || [], L = this.saynetesPossibles().filter((s) => !vues.includes(s.id)); if (!L.length) return null; const x = L[Math.floor(hache((this.e.ville || '') + vues.length) * L.length)]; return { lieu: 'agence', sujet: x.id };
  },
  repondreSaynete(id, i) {
    const s = this.D.monde.saynetes.find((x) => x.id === id), c = s && s.choix[i], S = this.e.saynetes || (this.e.saynetes = {}); if (!c || (S.vues || []).includes(id)) return null;
    S.vues = [...(S.vues || []), id]; S.prochain = this.horloge() + this.R.monde.saynetes.heures * H; this.noterInvit('saynete'); this.effetsSimples(c, s.titre); return c;
  },
  effetsSimples(c, motif) {
    if (c.argent > 0) { this.e.argent += c.argent; this.emettre('argent', { delta: c.argent, motif }); } else if (c.argent) this.depenser(-c.argent, motif);
    if (c.moral) this.e.moral = Math.max(0, Math.min(100, (this.e.moral || 0) + c.moral)); if (c.coeurs) this.gagnerCoeurs(c.coeurs);
  },

  // ---------- Grande alerte : protéger six lieux avec trois équipes ----------
  invit_alerte() { const K = this.R.monde.alerte, A = this.e.alerte || {}, h = this.horloge(); return this.e.stats.missions >= K.apresMissions && !(A.prochain && h < A.prochain && A.prochain - h <= K.heures * H) ? { lieu: 'mairie' } : null; },
  themeAlerte() { const L = this.D.monde.alertes; return L[((this.e.alerte || {}).n || 0) % L.length]; },
  finirAlerte(proteges, total) {
    const K = this.R.monde.alerte, A = this.e.alerte || (this.e.alerte = {}), k = total ? proteges / total : 0, th = this.themeAlerte(); A.n = (A.n || 0) + 1; A.prochain = this.horloge() + K.heures * H; A.mieux = Math.max(A.mieux || 0, proteges);
    const argent = Math.round(k * Math.min(K.prime.max, K.prime.base + K.prime.parMission * this.e.stats.missions) / 10) * 10, coeurs = Math.floor(k * K.coeurs), rep = k >= 0.5 ? K.reputation * k : -K.reputation * 0.5;
    if (argent) { this.e.argent += argent; this.emettre('argent', { delta: argent, motif: 'Alerte' }); } if (coeurs) this.gagnerCoeurs(coeurs); this.e.reputation = Math.max(0, Math.min(5, Math.round((this.e.reputation + rep) * 100) / 100));
    this.noterInvit('alerte'); if (this.R.bureau) this.noterFait(k >= 0.5 ? 'alerteOui' : 'alerteNon', { n: proteges }); if (k >= 0.8) { this.souvenir('alerte', { a: th.id, n: proteges, t: total }, null); if (this.poussieresE().libres.length < 6) this.lacherPoussiere('fumerolle'); } return { argent, coeurs, k, proteges, total };
  },

  // ---------- La finale nationale ----------
  finaleE() { return this.e.finale || (this.e.finale = { etat: 'attente', essais: 0 }); },
  invit_finale() {
    const F = this.e.finale, h = this.horloge(); if (!this.mondeActif() || !(this.e.histoire && (this.e.histoire.vus || []).includes('convocation')) || (F && F.etat === 'gagnee')) return null;
    return F && F.prochain && h < F.prochain && F.prochain - h <= this.R.monde.finale.revancheHeures * H ? null : { lieu: 'jaunes' };
  },
  forceFinale(m) {
    const e = this.e, T = this.equipeStable(), b = (x) => Math.max(0, Math.min(100, Math.round(x))), missions = e.stats.missions + (e.reseau || []).reduce((s, a) => s + (a.missions || 0), 0);
    if (m === 'equipe') return b(e.equipe.reduce((s, t) => s + (t.etoiles || 1), 0) / Math.max(1, e.equipe.length) * 11 + T.filter((t) => t.fidele).length * 9 + (e.moral || 0) * 0.25);
    if (m === 'ville') return b((e.souvenirs || []).filter((s) => ['chantier', 'fete', 'alerte', 'reve'].includes(s.type)).length * 6 + ((e.enquete || {}).resolues || 0) * 6 + this.nPoussieres() * 2 + Math.min(20, this.coeurs() / 3));
    return b(missions / 5 + e.reputation * 9);
  },
  commencerFinale() { const F = this.finaleE(); Object.assign(F, { etat: 'cours', manche: 0, toi: 0, elle: 0, detail: [] }); F.essais++; return F; },
  jouerManche(i) {
    const F = this.finaleE(), K = this.R.monde.finale, M = this.D.monde.finale.manches[F.manche], T = M && M.tactiques[i]; if (F.etat !== 'cours' || !T) return null;
    const force = this.forceFinale(M.id), g = `${F.essais}|${F.manche}|${i}|${this.e.stats.missions}`, ok = T.type === 'sure' ? true : T.type === 'force' ? force >= K.seuilForce : hache(g) < K.chanceAudace, plus = T.type === 'sure' ? K.sure : T.type === 'force' ? (ok ? K.force : K.forceRatee) : ok ? K.audace : 0;
    const toi = Math.round(K.base + force * K.poids + plus), elle = Math.round(K.sylvie[F.manche] + hache(g + 's') * K.alea - (F.essais - 1) * K.aideParEssai); F.toi += toi; F.elle += elle; F.detail.push([toi, elle]); F.manche++;
    const r = { toi, elle, ok, force, texte: ok ? T.oui : T.non, fini: F.manche >= this.D.monde.finale.manches.length };
    if (r.fini) { r.gagne = F.toi >= F.elle; F.etat = r.gagne ? 'gagnee' : 'perdue'; F.prochain = this.horloge() + K.revancheHeures * H; if (r.gagne) { this.e.drapeaux.finaleGagnee = true; this.e.argent += K.prime; this.emettre('argent', { delta: K.prime, motif: 'Finale' }); this.gagnerCoeurs(K.coeurs); this.recevoirMeuble('coupe_france'); if (this.R.bureau) this.noterFait('finale', {}); this.souvenir('finale', { t: F.toi, s: F.elle }, null); } }
    return r;
  },
  bilanFinal() {
    const e = this.e, R = e.reseau || []; return { missions: e.stats.missions + R.reduce((s, a) => s + (a.missions || 0), 0), villes: R.length + 1, equipe: e.equipe.length, poussieres: this.nPoussieres(), souvenirs: (e.souvenirs || []).length, enquetes: (e.enquete || {}).resolues || 0, duels: (e.duel || {}).victoires || 0 };
  },

  // ---------- Premiers pas : cinq petites victoires pour les dix premières minutes ----------
  premierPas() {
    const L = this.mondeActif() ? this.D.monde.premiersPas : [], i = this.e.pas ?? (this.e.stats.missions > 12 || (this.e.reseau || []).length ? L.length : 0), p = L[i]; if (!p || this.tutoriel) return null;
    const v = { poussieres: () => this.nPoussieres(), missions: () => this.e.stats.missions, equipe: () => this.e.equipe.filter((t) => !t.interim).length, meubles: () => this.mobilier().filter((o) => o.p).length }[p.stat](); return { ...p, i, sur: L.length, valeur: Math.min(v, p.n), fait: v >= p.n };
  },
  prendrePas() {
    const p = this.premierPas(); if (!p || !p.fait) return 0; this.e.pas = p.i + 1; this.e.argent += p.prime; this.emettre('argent', { delta: p.prime, motif: 'Premiers pas' }); if (p.cadeau) this.recevoirMeuble(p.cadeau === 'region' ? this.meubleRegion() : p.cadeau); return p.prime;
  },
  meubleRegion() { const r = this.D.regions.regions.find((x) => x.id === this.e.region) || {}, t = ((r.terrasse || [])[0] || {}).type, M = t && this.R.mobilier.liste.find((m) => m.fait === 'terrasse:' + t); return M ? M.id : 'transat'; },

  // Combien de temps avant que la caisse soit pleine, jeu fermé (secondes réelles) ? D'après la dernière absence, sinon le rythme actuel.
  caissePleineDans() {
    const cap = this.capaciteCoffre(), e = this.e; if (cap == null || this.tutoriel) return null; const v = e.rythmeCaisse || 0; return v > 0 ? (cap - (e.coffre || 0)) / v : null;
  }
};
