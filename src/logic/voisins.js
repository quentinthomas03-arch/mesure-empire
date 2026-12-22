// 1.4 : visiter l'agence d'un collègue et y laisser une surprise. Aucun serveur : tout voyage dans l'adresse, après le #.
// Contenu et chiffres : data/visites.json. Tout ce qui arrive de l'extérieur est vérifié champ par champ avant d'être montré.
import { enCode, deCode, sceau, nomPropre } from './bureau.js';
const H = 3600000, ID = /^[a-z0-9]{4,12}$/, nb = (n, a, b) => typeof n === 'number' && Number.isFinite(n) && n >= a && n <= b;
const lireCode = (texte, cle) => {
  const m = new RegExp('[#&?]' + cle + '=([A-Za-z0-9_-]{16,6000})').exec(String(texte || '')); if (!m) return null; const c = m[1].slice(0, -4); if (sceau(cle + c) !== m[1].slice(-4)) return null;
  try { const o = deCode(c); return Array.isArray(o) && o[0] === 1 ? o : null; } catch { return null; }
};
const ecrireCode = (cle, o) => { const c = enCode(o); return c + sceau(cle + c); };

export const Voisins = {
  visitesActives() { return !!this.D.visites && !this.tutoriel && this.e.stats.missions >= this.D.visites.regles.apresMissions; },
  codeAgence() {
    const e = this.e, S = e.style || {}, M = (this.R.mobilier || {}).liste || [], L = this.decoListe(), a = (x) => Math.round(x * 100) / 100;
    return ecrireCode('v', [1, this.joueurId(), this.pseudo(), nomPropre(this.nomSociete()), nomPropre(e.ville), e.stats.missions, Math.round((e.reputation || 0) * 10) / 10, [S.sol || '', S.murs || ''],
      this.D.pieces.pieces.map((p) => this.niveauPiece(p.id)), L.map((d, i) => ((e.deco || {})[d.id] ? i : -1)).filter((i) => i >= 0), this.mobilier().filter((o) => o.p).map((o) => [M.findIndex((x) => x.id === o.id), a(o.x), a(o.z), o.r]).filter((x) => x[0] >= 0),
      Object.entries(e.placement || {}).map(([k, v]) => [k, ...v.map(a)]), e.equipe.slice(0, 5).map((t) => [t.modele, nomPropre(t.joueur ? this.pseudo() || t.prenom : t.prenom)]), e.mascotte ? e.mascotte.espece : '']);
  },
  lireAgence(texte) {
    const o = lireCode(texte, 'v'); if (!o) return null; const [, id, nom, societe, ville, m, rep, st, pi, de, mo, pl, eq, ma] = o, D = this.D, B = (D.bureau || {}).looks || [], M = (this.R.mobilier || {}).liste || [], dl = this.decoListe();
    if (!ID.test(id) || !nomPropre(nom) || !nb(m, 0, 1e6) || ![st, pi, de, mo, pl, eq].every(Array.isArray)) return null; if (id === this.e.joueurId) return { moi: true };
    const modeles = new Set([...B, ...this.e.equipe.map((t) => t.modele), 'character-worker']), v = { id, nom: nomPropre(nom), societe: nomPropre(societe), ville: nomPropre(ville), missions: Math.round(m), reputation: nb(rep, 0, 5) ? rep : 1, style: { sol: String(st[0]).slice(0, 24), murs: String(st[1]).slice(0, 24) }, pieces: {}, deco: {}, le: this.horloge() };
    D.pieces.pieces.forEach((p, i) => { v.pieces[p.id] = nb(pi[i], 1, 5) ? Math.round(pi[i]) : 1; }); for (const i of de.slice(0, 60)) if (dl[i]) v.deco[dl[i].id] = true;
    v.mobilier = mo.slice(0, this.R.mobilier ? this.R.mobilier.max : 0).filter((x) => Array.isArray(x) && M[x[0]] && nb(x[1], -8, 8) && nb(x[2], -8, 8) && nb(x[3], 0, 360)).map(([i, x, z, r]) => ({ id: M[i].id, x, z, r, p: 1 }));
    v.placement = Object.fromEntries(pl.slice(0, 60).filter((x) => Array.isArray(x) && /^b\d{1,3}$/.test(x[0]) && nb(x[1], -8, 8) && nb(x[2], -8, 8) && nb(x[3], -360, 360)).map(([k, ...r]) => [k, r.slice(0, 3)]));
    v.equipe = eq.slice(0, 5).filter((x) => Array.isArray(x) && nomPropre(x[1])).map(([mod, p], i) => ({ id: 'v' + i, modele: modeles.has(mod) ? mod : 'character-male-a', prenom: nomPropre(p) })); v.mascotte = ((D.monde || {}).mascottes || []).some((x) => x.id === ma) ? { espece: ma, nom: '' } : null;
    const V = this.e.agences || (this.e.agences = {}); V[id] = v; const ids = Object.keys(V); if (ids.length > D.visites.regles.agences) delete V[ids.filter((k) => k !== id).sort((a, b) => V[a].le - V[b].le)[0]]; return v;
  },
  agences() { return Object.values(this.e.agences || {}).sort((a, b) => b.le - a.le); },
  // Le même jeu, vu depuis l'agence du collègue : la scène d'intérieur s'en sert sans rien savoir. Rien n'est écrit dans la partie.
  chezCollegue(v) {
    const j = Object.create(this); j.e = { ...this.e, affaires: [], pieces: { ...v.pieces }, deco: { ...v.deco }, style: { ...v.style }, mobilier: v.mobilier.map((o) => ({ ...o })), placement: { ...v.placement }, equipe: v.equipe.map((t, i) => ({ ...t, phrase: this.D.visites.paroles[(i + v.missions) % this.D.visites.paroles.length] })), mascotte: v.mascotte, ville: v.ville, clientsFideles: {}, stats: { ...this.e.stats, missions: v.missions }, surpriseTable: null }; return j;
  },
  // Une visite par agence et par jour remonte un peu le moral.
  noterVisite(v) { const x = (this.e.agences || {})[v.id], K = this.D.visites.regles, h = this.horloge(); if (!x || (x.vu != null && h - x.vu < 20 * H && h >= x.vu)) return 0; x.vu = h; this.e.moral = Math.min(100, (this.e.moral ?? 50) + K.moralVisite); return K.moralVisite; },
  codeSurprise(v, sid) { return ecrireCode('c', [1, this.joueurId(), this.pseudo(), v.id, sid, Math.floor(Math.random() * 1e9)]); },
  recevoirSurprise(texte) {
    const o = lireCode(texte, 'c'); if (!o) return null; const [, id, nom, pour, sid, n] = o, D = this.D.visites, K = D.regles, x = D.surprises.find((y) => y.id === sid); if (!ID.test(id) || !nomPropre(nom) || !x || !nb(n, 0, 1e9)) return null;
    if (id === this.e.joueurId || pour !== this.joueurId()) return { autre: true }; const S = this.e.surprises || (this.e.surprises = { vues: [], jour: 0, n: 0 }), cle = id + n; if (S.vues.includes(cle)) return { deja: true, nom: nomPropre(nom), x };
    S.vues.push(cle); while (S.vues.length > 60) S.vues.shift(); const h = this.horloge(), jour = Math.floor(h / (24 * H)); if (S.jour !== jour) { S.jour = jour; S.n = 0; } const moral = S.n < K.parJour ? K.moral : 0; S.n++; this.e.moral = Math.min(100, (this.e.moral ?? 50) + moral);
    this.e.surpriseTable = { id: sid, nom: nomPropre(nom), jusqua: h + K.heures * H }; this.emettre('surprise', { nom: nomPropre(nom), x }); return { nom: nomPropre(nom), x, moral };
  },
  surpriseTable() { const S = this.e.surpriseTable, h = this.horloge(); if (!S) return null; if (S.jusqua != null && (h >= S.jusqua || S.jusqua - h > 48 * H)) { this.e.surpriseTable = null; return null; } return S; }
};
