// 1.7 : la vie de la ville et de l'équipe. Enquêtes, rêves des techniciens, grand chantier, duel contre Sylvie, fêtes.
// Contenu : data/vie.json. Chiffres : reglages.vie. Une seule invitation à la fois (invitation()), pour que le jeu reste simple.
const H = 3600000;
const hache = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 100003; return h; };
const EVT = { missionFinie: 'missions', devisEnvoye: 'devis', rapportEnvoye: 'rapports' };
const ORDRE = ['enquete', 'vie', 'mascotte', 'chantier', 'alerte', 'duel', 'saynete', 'impossible', 'fete'];

// ---------- Géométrie du vent : un capteur « regarde » d'où vient l'air, dans un cône ----------
export function lectureCapteur(p, vent, source, K) { // vent : angle vers lequel souffle l'air
  const dx = source[0] - p[0], dz = source[1] - p[1], d = Math.hypot(dx, dz), amont = [-Math.cos(vent), -Math.sin(vent)];
  if (d < 0.01) return 2; const a = Math.acos(Math.max(-1, Math.min(1, (dx * amont[0] + dz * amont[1]) / d)));
  return a <= K.demiAngle ? (d <= K.pres ? 2 : 1) : 0;
}

export const Vie = {
  // ---------- Invitations : une à la fois, espacées ----------
  vieActive() { return !!(this.R.vie && this.D.vie) && !this.tutoriel; },
  invitation() {
    if (!this.vieActive() || this.absence) return null; const e = this.e, K = this.R.vie;
    if (e.pari && e.pari.aPrendre) return { type: 'medaille', lieu: 'agence' };
    if (e.duel && e.duel.etat === 'fini') return { type: 'duel', lieu: 'jaunes' };
    if (e.enquete && e.enquete.etat === 'ouverte') return { type: 'enquete', lieu: 'mairie' };
    { const f = this.invit_finale(); if (f) return { type: 'finale', ...f }; }
    const h = this.horloge(), d = h - ((e.invit || {}).le || 0); if (e.invit && d >= 0 && d < K.ecartMinutes * 60000) return e.invit.type === 'drone' && e.drone && e.drone.etat === 'ouvert' ? { type: 'drone', lieu: 'agence' } : null;
    const vol = this.invit_drone(); if (vol && (e.invit || {}).type !== 'drone') return { type: 'drone', ...vol };
    if (this.R.bureau) for (const t of ['gazette', 'defi']) { const x = this['invit_' + t](); if (x) return { type: t, ...x }; }
    const i = ORDRE.indexOf((e.invit || {}).type) + 1;
    for (let k = 0; k < ORDRE.length; k++) { const t = ORDRE[(i + k) % ORDRE.length], x = this['invit_' + t](); if (x) return { type: t, ...x }; }
    return vol ? { type: 'drone', ...vol } : null;
  },
  noterInvit(type) { this.e.invit = { type, le: this.horloge() }; },
  suivreVie(nom, d) {
    if (!this.R.vie || !this.e) return;
    if (nom === 'missionFinie' && !this.tutoriel) { this.vieEquipe(d); const C = this.e.chantierVille; if (C && C.etat === 'travaux') this.avancerChantier(); }
    { const D = this.e.duel; if (D && D.etat === 'cours' && EVT[nom] === D.stat && this.horloge() <= D.fin) D.toi++; }
    if (nom === 'embauche' && d && !this.tutoriel) this.souvenir('arrivee', { p: d.prenom }, d.modele);
    if (nom === 'depart' && d && d.prenom && !d.interim) this.souvenir('depart', { p: d.prenom, n: d.vieMissions || 0 }, d.modele);
  },

  // ---------- Enquête : qui pollue ? ----------
  invit_enquete() { const K = this.R.vie.enquete, E = this.e.enquete; return this.e.stats.missions >= K.apresMissions && (!E || this.horloge() >= E.prochain || E.prochain - this.horloge() > K.heures * H) ? { lieu: 'mairie' } : null; },
  lieuSuspect(id) { const b = (this.D.ville.batiments || []).find((x) => x.id === id); return b ? [b.x, b.z] : null; },
  nomSuspect(id) { const c = this.D.clients.clients.find((x) => x.local && x.batiment === id); return c ? c.nom : this.D.vie.lieux[id]; },
  casEnquete() { const E = this.enqueteC(); return E && this.D.vie.enquetes.find((x) => x.id === E.cas); },
  ouvrirEnquete() {
    const e = this.e, K = this.R.vie.enquete, vus = (e.enquete || {}).vus || []; if (e.enquete && e.enquete.etat === 'ouverte') return e.enquete;
    let L = this.D.vie.enquetes.filter((x) => !vus.includes(x.id)); const neuf = L.length > 0; if (!neuf) L = this.D.vie.enquetes;
    const cas = L[Math.floor(this.hasard() * L.length)], coupable = cas.suspects[Math.floor(this.hasard() * cas.suspects.length)].id; let vents;
    for (let i = 0; i < 60; i++) { vents = [0, 1, 2].map(() => Math.floor(this.hasard() * 8) * Math.PI / 4); if (new Set(vents).size === 3 && this.enqueteSoluble(cas, vents)) break; }
    e.enquete = { etat: 'ouverte', cas: cas.id, coupable, vents, capteurs: [], vus: [...(neuf ? vus : []), cas.id], resolues: (e.enquete || {}).resolues || 0, serie: (e.enquete || {}).serie || 0 };
    this.noterInvit('enquete'); return e.enquete;
  },
  // Existe-t-il trois emplacements qui séparent tous les suspects, quel que soit le coupable ?
  enqueteSoluble(cas, vents) {
    const K = this.R.vie.enquete, P = this.D.vie.points, S = cas.suspects.map((s) => this.lieuSuspect(s.id)), sig = vents.map((v) => P.map((p) => S.map((s) => lectureCapteur(p, v, s, K))));
    for (let a = 0; a < P.length; a++) for (let b = 0; b < P.length; b++) if (b !== a) for (let c = 0; c < P.length; c++) if (c !== a && c !== b && new Set(S.map((_, i) => '' + sig[0][a][i] + sig[1][b][i] + sig[2][c][i])).size === S.length) return true;
    return false;
  },
  ventEnquete() { const E = this.enqueteC(); return E.vents[Math.min(E.capteurs.length, E.vents.length - 1)]; },
  poserCapteur(i) {
    const E = this.enqueteC(), K = this.R.vie.enquete, p = this.D.vie.points[i]; if (!E || E.etat !== 'ouverte' || !p || E.capteurs.length >= K.capteurs || E.capteurs.some((c) => c.i === i)) return null;
    const vent = this.ventEnquete(), c = { i, vent, n: lectureCapteur(p, vent, this.lieuSuspect(E.coupable), K) }; E.capteurs.push(c); return c;
  },
  // Suspects encore possibles, au vu des mesures.
  suspectsRestants() { const E = this.enqueteC(), K = this.R.vie.enquete, P = this.D.vie.points; return this.casEnquete().suspects.map((s) => s.id).filter((id) => E.capteurs.every((c) => lectureCapteur(P[c.i], c.vent, this.lieuSuspect(id), K) === c.n)); },
  accuser(id) {
    if (this._defiActif) return this.accuserDefi(id);
    const E = this.e.enquete, K = this.R.vie.enquete; if (!E || E.etat !== 'ouverte') return null;
    const ok = id === E.coupable, reste = K.capteurs - E.capteurs.length, prime = ok ? Math.min(K.prime.max, K.prime.base + K.prime.parMission * this.e.stats.missions) + reste * K.capteurEconomise : 0;
    E.etat = 'finie'; E.prochain = this.horloge() + K.heures * H; this.noterInvit('enquete');
    if (ok) { E.resolues++; E.serie++; this.e.argent += prime; this.emettre('argent', { delta: prime, motif: 'Enquête' }); this.gagnerCoeurs(K.coeurs); this.e.reputation = Math.min(5, Math.round((this.e.reputation + K.reputation) * 100) / 100); }
    else { E.serie = 0; this.e.reputation = Math.max(0, Math.round((this.e.reputation - K.reputation) * 100) / 100); }
    this.emettre('enqueteFinie', { ok, coupable: E.coupable }); return { ok, coupable: E.coupable, accuse: id, prime, reste, coeurs: ok ? K.coeurs : 0, serie: E.serie };
  },

  // ---------- Équipe : un rêve chacun, des amitiés, un album ----------
  souvenir(type, vars, modele) { const L = this.e.souvenirs || (this.e.souvenirs = []); L.push({ type, vars, m: modele || null, le: this.horloge(), v: this.e.ville }); while (L.length > this.R.vie.equipe.souvenirsMax) L.shift(); this.emettre('souvenir', L[L.length - 1]); },
  equipeStable() { return this.e.equipe.filter((t) => !t.joueur && !t.interim); },
  reve(t) { const L = this.D.vie.reves; if (!t.reve || !L.some((x) => x.id === t.reve)) { const pris = this.e.equipe.map((x) => x.reve), libres = L.filter((x) => !pris.includes(x.id)), l = libres.length ? libres : L; t.reve = l[hache(t.id + t.prenom) % l.length].id; } return L.find((x) => x.id === t.reve); },
  vieEquipe(a) {
    const K = this.R.vie.equipe; for (const id of this.techsDe(a)) { const t = this.e.equipe.find((x) => x.id === id); if (t && !t.joueur && !t.interim) t.vieMissions = (t.vieMissions || 0) + 1; }
    // Un duo se forme entre deux anciens encore sans complice : amis, ou rivaux si leurs caractères s'opposent.
    const L = this.equipeStable().filter((t) => (t.vieMissions || 0) >= K.duoMissions && !t.duo); if (L.length < 2) return;
    const [x, y] = L, opposes = (this.D.vie.opposes || []).some(([p, q]) => (x.traits.includes(p) && y.traits.includes(q)) || (x.traits.includes(q) && y.traits.includes(p)));
    x.duo = { avec: y.id, type: opposes ? 'rival' : 'ami' }; y.duo = { avec: x.id, type: x.duo.type };
    if (!opposes) { this.e.moral = Math.min(100, (this.e.moral || 0) + K.moralAmis); this.souvenir('amis', { p: x.prenom, q: y.prenom, k: hache(x.id + y.id) % this.D.vie.amities.length }, x.modele); }
  },
  invit_vie() {
    const K = this.R.vie.equipe, L = this.equipeStable(), r = L.find((t) => t.duo && t.duo.type === 'rival' && !t.duo.regle && L.some((x) => x.id === t.duo.avec)); if (r) return { lieu: 'agence', sujet: 'rivaux', tech: r.id };
    const s = L.find((t) => t.promesse && !t.fidele && (t.vieMissions || 0) >= t.promesse + K.suiteMissions); if (s) return { lieu: 'agence', sujet: 'reve', tech: s.id };
    const c = L.find((t) => !t.confie && (t.vieMissions || 0) >= K.confidenceMissions); return c ? { lieu: 'agence', sujet: 'confidence', tech: c.id } : null;
  },
  repondreVie(x, choix) { // choix : 0 = oui, 1 = non
    const t = this.e.equipe.find((y) => y.id === x.tech), K = this.R.vie.equipe; if (!t) return null; this.noterInvit('vie'); const R = this.reve(t);
    if (x.sujet === 'confidence') { t.confie = true; if (choix === 0) { t.promesse = Math.max(1, t.vieMissions || 0); this.souvenir('confidence', { p: t.prenom, r: R.id }, t.modele); } return { ok: choix === 0 }; }
    if (x.sujet === 'reve') {
      if (choix === 0) { if (this.e.argent < R.cout) return null; this.depenser(R.cout, 'Équipe'); t.fidele = true; t.mecontent = 0; t.veutPartir = false; this.e.moral = Math.min(100, (this.e.moral || 0) + K.moralReve); this.souvenir('reve', { p: t.prenom, r: R.id }, t.modele); return { ok: true }; }
      t.promesse = null; t.mecontent = (t.mecontent || 0) + K.promesseRompue; return { ok: false };
    }
    const y = this.e.equipe.find((z) => z.id === t.duo.avec), ok = choix === 1 || this.hasard() < K.chanceReconciliation; t.duo.regle = true; if (y && y.duo) y.duo.regle = true;
    if (choix === 0 && ok) { t.duo.type = 'ami'; if (y && y.duo) y.duo.type = 'ami'; this.e.moral = Math.min(100, (this.e.moral || 0) + K.moralReve); this.souvenir('reconcilies', { p: t.prenom, q: y ? y.prenom : '' }, t.modele); }
    else if (choix === 0) this.e.moral = Math.max(0, (this.e.moral || 0) - K.moralAmis);
    return { ok: choix === 0 && ok, separes: choix === 1 };
  },

  // ---------- Grand chantier : un bâtiment pour la ville, en trois phases ----------
  invit_chantier() { const C = this.e.chantierVille; return C ? (C.etat === 'choix' ? { lieu: 'mairie', sujet: 'phase' } : null) : this.e.stats.missions >= this.R.vie.chantier.apresMissions ? { lieu: 'mairie', sujet: 'projet' } : null; },
  choisirProjet(id) { if (this.e.chantierVille || !this.D.vie.projets.some((p) => p.id === id)) return false; this.e.chantierVille = { projet: id, phase: 0, etat: 'choix', qualite: 0, faites: 0, n: 0 }; this.noterInvit('chantier'); this.emettre('chantierVille', this.e.chantierVille); return true; },
  coutPhase(k) { return this.R.vie.chantier.soigner[k]; },
  choisirPhase(soigner) {
    const C = this.e.chantierVille, K = this.R.vie.chantier; if (!C || C.etat !== 'choix' || (soigner && this.e.argent < this.coutPhase(C.phase))) return false;
    if (soigner) { this.depenser(this.coutPhase(C.phase), 'Grand chantier'); C.qualite++; }
    C.etat = 'travaux'; C.faites = 0; C.n = Math.max(1, K.missions[C.phase] - (soigner ? 0 : K.missionsRapide)); this.noterInvit('chantier'); this.emettre('chantierVille', C); return true;
  },
  avancerChantier() {
    const C = this.e.chantierVille, K = this.R.vie.chantier; if (++C.faites < C.n) return; C.phase++;
    if (C.phase < K.missions.length) C.etat = 'choix';
    else { C.etat = 'fini'; C.fete = true; this.e.argent += K.prime[C.qualite]; this.gagnerCoeurs(K.coeurs[C.qualite]); this.e.reputation = Math.min(5, Math.round((this.e.reputation + K.reputation) * 100) / 100); this.souvenir('chantier', { b: C.projet, q: C.qualite }, null); }
    this.emettre('chantierVille', C);
  },

  // ---------- Duel contre Sylvie : 24 h, une mise, et un niveau qui s'adapte ----------
  invit_duel() { const K = this.R.vie.duel, D = this.e.duel, h = this.horloge(); if (this.e.stats.missions < K.apresMissions || this.e.drapeaux.jaunes_absorbes || (D && (D.etat === 'cours' || (h < D.prochain && D.prochain - h <= K.pauseHeures * H)))) return null; return { lieu: 'jaunes' }; },
  typeDuel() { const L = this.R.vie.duel.stats; return L[(((this.e.duel || {}).k || 0)) % L.length]; },
  cibleDuel() { const K = this.R.vie.duel, n = this.e.equipe.length, f = (this.e.duel || {}).niveau ?? K.niveau.depart; return Math.max(3, Math.round(n * K.parTechnicien * f)); },
  lancerDuel(mise) {
    const K = this.R.vie.duel, D = this.e.duel || {}, h = this.horloge(); if (D.etat === 'cours' || !K.mises.includes(mise) || this.e.argent < mise) return false;
    const stat = this.typeDuel(), cible = this.cibleDuel(); if (mise) this.depenser(mise, 'Duel');
    this.e.duel = { ...D, etat: 'cours', stat, cible, mise, toi: 0, debut: h, fin: h + K.heures * H }; this.noterInvit('duel'); return true;
  },
  etatDuel() {
    const D = this.e.duel; if (!D || !D.stat) return null; const k = Math.max(0, Math.min(1, (this.horloge() - D.debut) / (D.fin - D.debut)));
    return { ...D, elle: Math.min(D.cible, Math.floor(D.cible * k)), resteS: Math.max(0, (D.fin - this.horloge()) / 1000) };
  },
  majDuel() { const D = this.e.duel; if (!D || D.etat !== 'cours') return; if (D.toi > D.cible || this.horloge() >= D.fin) { D.etat = 'fini'; D.gagne = D.toi > D.cible; } },
  finirDuel() {
    const K = this.R.vie.duel, D = this.e.duel; if (!D || D.etat !== 'fini') return null; const N = K.niveau, gagne = D.gagne, gain = gagne ? D.mise * 2 + K.prime : 0;
    D.victoires = (D.victoires || 0) + (gagne ? 1 : 0); D.defaites = (D.defaites || 0) + (gagne ? 0 : 1); D.niveau = Math.max(N.min, Math.min(N.max, (D.niveau ?? N.depart) + (gagne ? N.siGagne : N.siPerdu))); D.k = (D.k || 0) + 1;
    if (gain) { this.e.argent += gain; this.emettre('argent', { delta: gain, motif: 'Duel' }); } if (gagne && this.e.parts) this.deplacerParts('bleus', { jaunes: 1 }, K.parts);
    if (this.R.bureau) this.noterFait(gagne ? 'duelOui' : 'duelNon', {}); D.etat = 'pause'; D.prochain = this.horloge() + K.pauseHeures * H; this.noterInvit('duel');
    if (gagne && D.victoires === K.respect) this.souvenir('respect', {}, null); return { gagne, gain, toi: D.toi, elle: gagne ? Math.min(D.cible, D.toi - 1) : D.cible, victoires: D.victoires, defaites: D.defaites };
  },

  // ---------- Fêtes du calendrier ----------
  fete() {
    if (!this.R.vie || !this.D.vie) return null; const d = new Date(this.horloge()), n = (d.getMonth() + 1) * 100 + d.getDate();
    const F = this.D.vie.fetes.find((f) => f.du <= f.au ? n >= f.du && n <= f.au : n >= f.du || n <= f.au); return F ? { ...F, cle: F.id + '-' + (F.du > F.au && n <= F.au ? d.getFullYear() - 1 : d.getFullYear()) } : null;
  },
  feteFaite(f) { return (this.e.fetes || {})[f.cle] !== undefined; },
  invit_fete() { const f = this.fete(); return f && this.e.stats.missions >= this.R.vie.fetes.apresMissions && !this.feteFaite(f) ? { lieu: 'mairie' } : null; },
  repondreFete(i) {
    const f = this.fete(), c = f && f.choix[i]; if (!c || this.feteFaite(f)) return null; (this.e.fetes || (this.e.fetes = {}))[f.cle] = i; this.noterInvit('fete');
    if (c.argent > 0) { this.e.argent += c.argent; this.emettre('argent', { delta: c.argent, motif: f.nom }); } else if (c.argent) this.depenser(-c.argent, f.nom);
    if (c.moral) this.e.moral = Math.min(100, (this.e.moral || 0) + c.moral); if (c.coeurs) this.gagnerCoeurs(c.coeurs);
    if (f.meuble) this.recevoirMeuble(f.meuble); this.souvenir('fete', { f: f.id, i }, null); return { ...c, meuble: f.meuble ? this.meuble(f.meuble) : null };
  }
};
