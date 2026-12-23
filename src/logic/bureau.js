// 1.1 : le bureau. Geste du technicien, clients impossibles, défi du jour et classement entre collègues, Gazette, personnalisation.
// Contenu : data/bureau.json. Chiffres : reglages.bureau. Comme monde.js, ce fichier ne touche jamais à hasard().
import { hache } from './monde.js';
const H = 3600000, J = 86400000;
const EVT = { depart: (d) => d.prenom && !d.interim && ['depart', { p: d.prenom }], embauche: (d) => d.prenom && !d.interim && ['embauche', { p: d.prenom }], contestation: () => ['contestation', {}], enqueteFinie: (d) => [d.ok ? 'enqueteOui' : 'enqueteNon', {}], mascotte: (d) => ['mascotte', { p: d.nom }] };
const POIDS = { finale: 9, impossibleOui: 8, impossibleNon: 8, legendaire: 7, depart: 6, mascotte: 6, embauche: 5, alerteOui: 5, alerteNon: 5, duelOui: 5, duelNon: 5, enqueteOui: 4, enqueteNon: 4, geste: 3, contestation: 3, missions: 1 };
export const enCode = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deCode = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
export const sceau = (s) => Math.floor(hache('sceau' + s) * 1679616).toString(36).padStart(4, '0');
export const nomPropre = (s) => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);
const entier = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

export const Bureau = {
  bureauActif() { return !!(this.R.bureau && this.D.bureau) && !this.tutoriel; },
  suivreBureau(nom, d) {
    if (!this.R.bureau || !this.e || this.tutoriel) return; const f = EVT[nom] && EVT[nom](d || {}); if (f) this.noterFait(...f);
    if (nom === 'poussiereAttrapee' && d.neuve && (this.espece(d.id) || {}).rare === 2) this.noterFait('legendaire', { p: this.espece(d.id).nom });
  },

  // ---------- Geste du technicien : un coup de main sur une mission en cours, de temps en temps ----------
  gestePossible(a) {
    const K = this.R.bureau.geste, h = this.horloge(), p = this.e.gesteProchain || 0; if (!this.bureauActif() || !a || a.geste || a.etape !== 'mission' || this.e.stats.missions < K.apresMissions) return null;
    if (h < p && p - h <= K.passerMinutes * 60000) return null; const G = this.D.bureau.gestes[this.metierDe(a).id]; return G || null;
  },
  missionGeste() { return this.R.bureau && !this.absence ? this.enMission().find((a) => this.gestePossible(a)) || null : null; },
  passerGeste(a) { a.geste = 'passe'; this.e.gesteProchain = this.horloge() + this.R.bureau.geste.passerMinutes * 60000; },
  finirGeste(a, note) {
    const K = this.R.bureau.geste; if (!a || a.geste) return 0; a.geste = note; this.e.gesteProchain = this.horloge() + K.ecartMinutes * 60000; const n = note === 'rate' ? 0 : Math.min(K.max, Math.round(a.prix * K[note] / 5) * 5); a.prix += n;
    if (note === 'parfait') { const t = this.e.equipe.find((x) => x.id === a.tech); this.noterFait('geste', { p: t && !t.joueur ? t.prenom : this.nomSociete() }); } return n;
  },

  // ---------- Clients impossibles ----------
  invit_impossible() {
    const K = this.R.bureau.impossible, S = this.e.impossibles || {}, h = this.horloge(); if (this.e.stats.missions < K.apresMissions || (S.prochain && h < S.prochain && S.prochain - h <= K.heures * H)) return null;
    const L = this.D.bureau.impossibles.filter((x) => !(S.vus || []).includes(x.id)); return L.length ? { lieu: 'maison1', sujet: L[Math.floor(hache(this.e.ville + '|imp' + (S.vus || []).length) * L.length)].id } : null;
  },
  finirImpossible(id, note, ose = false) {
    const K = this.R.bureau.impossible, x = this.D.bureau.impossibles.find((y) => y.id === id), S = this.e.impossibles || (this.e.impossibles = { vus: [], reussis: 0 }); if (!x || S.vus.includes(id)) return null; const ok = note !== 'rate';
    S.vus.push(id); if (ok) S.reussis++; S.prochain = this.horloge() + K.heures * H; this.noterInvit('impossible');
    const argent = Math.round(Math.min(K.prime.max, K.prime.base + K.prime.parMission * this.e.stats.missions) * K.facteur[note] * (ose && ok ? K.ose : 1) / 10) * 10; this.e.argent += argent; this.emettre('argent', { delta: argent, motif: x.titre }); if (ok) this.gagnerCoeurs(K.coeurs);
    this.souvenir('impossible', { t: x.titre }, null); this.noterFait(ok ? 'impossibleOui' : 'impossibleNon', { t: x.titre }); let meuble = null; if (S.vus.length === K.cadeau.n) { this.recevoirMeuble(K.cadeau.meuble); meuble = this.meuble(K.cadeau.meuble); }
    return { x, ok, argent, coeurs: ok ? K.coeurs : 0, meuble, n: S.vus.length };
  },

  // ---------- Défi du jour : la même enquête et la même alerte pour tout le monde ----------
  numeroDefi() { const d = new Date(this.horloge()), [a, m, j] = this.R.bureau.defi.premierJour.split('-').map(Number); return Math.max(1, Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(a, m - 1, j)) / J) + 1); },
  defiOuvert() { return this.bureauActif() && this.e.stats.missions >= this.R.bureau.defi.apresMissions; },
  defiJour() { const D = this.e.defi, n = this.numeroDefi(); return D && D.n === n ? D : null; },
  scoreDuJour() { const D = this.defiJour(); return D && D.score != null ? D.score : null; },
  invit_defi() { return this.defiOuvert() && this.scoreDuJour() == null && this.e.defiPropose !== this.numeroDefi() ? { lieu: 'mairie' } : null; },
  proposerDefi() { this.e.defiPropose = this.numeroDefi(); this.noterInvit('defi'); },
  commencerDefi() {
    if (this.defiJour()) return this.e.defi; const n = this.numeroDefi(), L = this.D.vie.enquetes, s = 'defi' + n, cas = L[Math.floor(hache(s) * L.length)]; let vents;
    for (let i = 0; i < 90; i++) { vents = [0, 1, 2].map((k) => Math.floor(hache(`${s}|${i}|${k}`) * 8) * Math.PI / 4); if (new Set(vents).size === 3 && this.enqueteSoluble(cas, vents)) break; }
    return (this.e.defi = { n, enq: { etat: 'ouverte', cas: cas.id, coupable: cas.suspects[Math.floor(hache(s + 'c') * cas.suspects.length)].id, vents, capteurs: [] }, theme: Math.floor(hache(s + 'a') * this.D.monde.alertes.length), score: null });
  },
  // L'enquête en cours à l'écran : celle du défi quand on le joue, sinon celle de la ville.
  enqueteC() { return this._defiActif && this.e.defi ? this.e.defi.enq : this.e.enquete; },
  accuserDefi(id) {
    const E = this.e.defi.enq, K = this.R.bureau.defi, reste = Math.min(K.capteursMax, this.R.vie.enquete.capteurs - E.capteurs.length); if (E.etat !== 'ouverte') return null; E.etat = 'finie'; E.ok = id === E.coupable;
    E.points = E.ok ? K.trouve + reste * K.capteur : 0; E.carres = E.ok ? '🟩' + '🟦'.repeat(reste) + '⬜'.repeat(K.capteursMax - reste) : '🟥'; return { ok: E.ok, coupable: E.coupable, accuse: id, points: E.points, reste };
  },
  finirDefi(lieux) { // lieux : [true, false…] dans l'ordre de passage du nuage
    const D = this.e.defi, K = this.R.bureau.defi; if (!D || D.score != null || D.enq.etat !== 'finie') return null; D.alerte = { points: Math.round(lieux.filter(Boolean).length / Math.max(1, lieux.length) * K.alerte), carres: lieux.map((x) => (x ? '🟩' : '🟥')).join('') };
    D.score = D.enq.points + D.alerte.points; const S = this.e.scores || (this.e.scores = {}); S[D.n] = D.score; for (const k of Object.keys(S)) if (+k < D.n - 13) delete S[k];
    const argent = D.score * K.parPoint; if (argent) { this.e.argent += argent; this.emettre('argent', { delta: argent, motif: 'Défi du jour' }); } this.gagnerCoeurs(K.coeurs); this.noterInvit('defi'); this.emettre('defiFini', D); return { score: D.score, argent, coeurs: K.coeurs };
  },

  // ---------- Classement : aucun serveur, les scores voyagent dans le message envoyé ----------
  joueurId() { return this.e.joueurId || (this.e.joueurId = Array.from({ length: 8 }, () => Math.floor(Math.random() * 36).toString(36)).join('')); },
  pseudo() { return this.e.pseudo || ''; },
  // Le nom choisi sert partout : dans l'équipe comme dans les scores.
  nommer(n) { const p = (this.e.pseudo = nomPropre(n)), t = (this.e.equipe || []).find((x) => x.joueur); if (p && t) t.prenom = p; return p; },
  codeScore() { const n = this.numeroDefi(), S = this.e.scores || {}, c = enCode([1, this.joueurId(), this.pseudo(), n, Array.from({ length: 7 }, (_, i) => S[n - i] ?? -1)]); return c + sceau(c); },
  lireScore(texte) {
    const m = /[#&?]s=([A-Za-z0-9_-]{20,400})/.exec(String(texte || '')) || /^\s*([A-Za-z0-9_-]{20,400})\s*$/.exec(String(texte || '')); if (!m) return null; const c = m[1].slice(0, -4); if (sceau(c) !== m[1].slice(-4)) return null;
    let o; try { o = deCode(c); } catch { return null; } if (!Array.isArray(o) || o[0] !== 1) return null; const [, id, nom, n, L] = o, propre = nomPropre(nom); if (typeof id !== 'string' || !/^[a-z0-9]{4,12}$/.test(id) || !propre || !entier(n, 99999) || !Array.isArray(L) || L.length > 7) return null;
    if (!L.every((x) => x === -1 || entier(x, 100))) return null; if (id === this.e.joueurId) return { moi: true }; const C = this.e.collegues || (this.e.collegues = {}), x = C[id] || (C[id] = { scores: {} }); x.nom = propre; L.forEach((s, i) => { if (s >= 0 && n - i > 0) x.scores[n - i] = s; });
    for (const k of Object.keys(x.scores)) if (+k < n - 13) delete x.scores[k]; x.le = this.horloge(); const ids = Object.keys(C); if (ids.length > this.R.bureau.defi.collegues) delete C[ids.filter((k) => k !== id).sort((a, b) => (C[a].le || 0) - (C[b].le || 0))[0]]; return { id, nom: propre, n, score: L[0] >= 0 ? L[0] : null };
  },
  oublierCollegue(id) { if (this.e.collegues) delete this.e.collegues[id]; },
  classement(semaine = false) {
    const n = this.numeroDefi(), T = [{ moi: true, nom: this.pseudo(), scores: this.e.scores || {} }, ...Object.entries(this.e.collegues || {}).map(([id, c]) => ({ id, ...c }))];
    const L = T.map((x) => { const S = semaine ? Array.from({ length: 7 }, (_, i) => x.scores[n - i]).filter((s) => s != null) : [x.scores[n]].filter((s) => s != null); return { id: x.id, moi: !!x.moi, nom: x.nom, n: S.length, score: S.reduce((a, b) => a + b, 0) }; }).filter((x) => x.n).sort((a, b) => b.score - a.score || (b.moi ? 1 : 0) - (a.moi ? 1 : 0));
    let r = 0; L.forEach((x, i) => { if (!i || x.score < L[i - 1].score) r = i + 1; x.rang = r; }); return L;
  },
  // Le collègue à battre aujourd'hui, s'il y en a un.
  aBattre() { return this.classement().find((x) => !x.moi) || null; },

  // ---------- Tes collègues dans le jeu ----------
  personnaliser(id, { prenom, modele, manie }) {
    const t = this.e.equipe.find((x) => x.id === id), B = this.D.bureau; if (!t) return false; if (!t.joueur && !t.interim && this.R.vie) this.reve(t); // le rêve dépend du prénom : on le fixe avant de le changer
    if (B.looks.includes(modele)) t.modele = modele; const n = nomPropre(prenom); if (t.joueur) { if (n) this.nommer(n); } else { if (n) t.prenom = n; const m = B.manies.find((x) => x.id === manie); if (m) { t.manie = m.id; t.phrase = m.dit; } } this.emettre('personnalise', t); return true;
  },
  manie(t) { return t.manie ? this.D.bureau.manies.find((x) => x.id === t.manie) : null; },

  // ---------- La Gazette ----------
  gazetteE() { return this.e.gazette || (this.e.gazette = { n: 0, faits: [], base: { m: this.e.stats.missions, c: this.e.stats.chiffre } }); },
  noterFait(type, v) { if (!this.R.bureau) return; const F = this.gazetteE().faits; if (F.length && F[F.length - 1].t === type && JSON.stringify(F[F.length - 1].v) === JSON.stringify(v)) return; F.push({ t: type, v }); while (F.length > this.R.bureau.gazette.faitsMax) F.shift(); },
  invit_gazette() { const K = this.R.bureau.gazette, G = this.e.gazette || {}, h = this.horloge(); return this.bureauActif() && this.e.stats.missions >= K.apresMissions && !(G.prochain && h < G.prochain && G.prochain - h <= K.jours * J) ? { lieu: 'agence' } : null; },
  composerGazette() {
    const G = this.gazetteE(), B = this.D.bureau.gazette, g = `${this.e.ville}|gaz${G.n}`, tire = (L, z) => L[Math.floor(hache(g + z) * L.length)], S = this.e.stats, m = Math.max(0, S.missions - G.base.m), c = Math.max(0, S.chiffre - G.base.c), F = [...G.faits]; if (m || !G.n) F.push({ t: 'missions', v: { n: m || S.missions } });
    const vus = new Set(), L = F.reverse().filter((f) => B.unes[f.t] && !vus.has(f.t) && vus.add(f.t)).sort((a, b) => POIDS[b.t] - POIDS[a.t]), rempli = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? ''), article = (f) => { const [t, x] = tire(B.unes[f.t], f.t), v = { s: this.nomSociete(), v: this.e.ville, ...f.v }; return { titre: rempli(t, v), texte: rempli(x, v) }; };
    const A = L.slice(0, 3).map(article), une = A.shift() || { titre: tire(B.remplissage, 'u'), texte: '' }, manies = this.e.equipe.filter((t) => this.manie(t)), breves = A.map((a) => `${a.titre}. ${a.texte}`); if (manies.length) { const t = tire(manies, 'p'); breves.push(rempli(this.manie(t).gazette, { p: t.prenom })); }
    for (let i = 0; breves.length < 3 && i < 9; i++) { const x = tire(B.remplissage, 'r' + i); if (!breves.includes(x) && x !== une.titre) breves.push(x); }
    G.n++; G.prochain = this.horloge() + this.R.bureau.gazette.jours * J; G.base = { m: S.missions, c: S.chiffre }; G.faits = []; this.noterInvit('gazette');
    return (G.numero = { n: G.n, le: this.horloge(), ville: this.e.ville, une, breves: breves.slice(0, 4), annonce: tire(B.annonces, 'a'), horoscope: tire(B.horoscope, 'h'), m: m || S.missions, c: Math.round(c || S.chiffre) });
  }
};
