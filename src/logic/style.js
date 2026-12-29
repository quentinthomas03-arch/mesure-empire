// 1.5 : le coté « joli » : garage (reglages.garage) et mobilier à placer soi-même (reglages.mobilier).
// Le garage est purement visuel. Le mobilier relève un peu le moral au repos quand un thème est complet.

const GENRES = { modeles: 'modele', couleurs: 'couleur', bandes: 'bande', toits: 'acc' };

// Empreinte au sol d'un meuble tourné de r degrés.
export const empreinte = (x, z, hx, hz, r = 0) => { const a = r * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return { x, z, hx: c * hx + s * hz, hz: s * hx + c * hz }; };
// La place est libre : dans la pièce, et sans chevaucher les obstacles.
export function placeLibre(E, obstacles, salle) {
  if (E.x - E.hx < -salle.x || E.x + E.hx > salle.x || E.z - E.hz < -salle.z || E.z + E.hz > salle.z) return false;
  return !obstacles.some((o) => Math.abs(o.x - E.x) < o.hx + E.hx - 0.06 && Math.abs(o.z - E.z) < o.hz + E.hz - 0.06);
}
// Première place libre en s'éloignant du centre ; null si la pièce est pleine.
export function chercherPlace(hx, hz, r, obstacles, salle, pas = 0.35) {
  let best = null, d0 = Infinity;
  for (let x = -salle.x; x <= salle.x; x += pas) for (let z = -salle.z; z <= salle.z; z += pas) { const d = x * x + (z - 1) * (z - 1); if (d < d0 && placeLibre(empreinte(x, z, hx, hz, r), obstacles, salle)) { d0 = d; best = { x, z }; } }
  return best;
}

// La place libre la plus proche de l'endroit visé (dans un rayon donné) ; null s'il n'y en a pas.
export function placeProche(x0, z0, hx, hz, r, obstacles, salle, max = 2.4, pas = 0.1) {
  let best = null, d0 = max * max + 1e-9; const n = Math.round(max / pas), v = (a, i) => Math.round((a + i * pas) * 100) / 100;
  for (let i = -n; i <= n; i++) for (let k = -n; k <= n; k++) { const d = (i * i + k * k) * pas * pas; if (d < d0 && placeLibre(empreinte(v(x0, i), v(z0, k), hx, hz, r), obstacles, salle)) { d0 = d; best = { x: v(x0, i), z: v(z0, k) }; } }
  return best;
}

// De préférence contre un des deux murs du fond, tourné vers la pièce ; sinon n'importe où, tourné ou non.
export function meilleurePlace(hx, hz, obstacles, salle) {
  let best = null, d0 = Infinity;
  for (const r of [0, 90]) {
    const E = empreinte(0, 0, hx, hz, r), L = r ? salle.z : salle.x;
    for (let t = -L; t <= L; t += 0.1) { const x = r ? E.hx - salle.x + 0.001 : t, z = r ? t : E.hz - salle.z + 0.001; if (Math.abs(t) < d0 && placeLibre({ ...E, x, z }, obstacles, salle)) { d0 = Math.abs(t); best = { x, z, r }; } }
  }
  if (best) return best;
  for (const r of [0, 90]) { const p = chercherPlace(hx, hz, r, obstacles, salle, 0.2); if (p) return { ...p, r }; }
  return null;
}

export const Style = {
  // ---------- Garage ----------
  garageE() { return this.e.garage || (this.e.garage = { modele: null, couleur: null, bande: null, acc: null, acquis: {} }); },
  pieceGarage(genre, id) { return ((this.R.garage || {})[genre] || []).find((x) => x.id === id); },
  // Offert : prix nul, ou véhicule livré avec un niveau de confort déjà acheté (reglages.flotte).
  garageAcquis(genre, id) {
    const x = this.pieceGarage(genre, id); if (!x) return false; if (this.garageE().acquis[genre + ':' + id]) return true;
    if (x.gamme) { const G = this.R.flotte.gammes, n = (g) => G.findIndex((y) => y.id === g); return n(this.gammeFlotte().id) >= n(x.gamme); }
    return !x.prix;
  },
  lookFlotte(essai = {}) {
    const G = this.garageE(), K = this.R.garage, L = { modele: essai.modele || G.modele || this.gammeFlotte().modele.split('/')[1], couleur: essai.couleur || G.couleur || K.couleurs[0].id, bande: essai.bande || G.bande || K.bandes[0].id, acc: essai.acc || G.acc || K.toits[0].id };
    const M = this.pieceGarage('modeles', L.modele), C = this.pieceGarage('couleurs', L.couleur) || K.couleurs[0];
    return { ids: L, modele: (M || K.modeles[0]).id, couleur: C.couleur, bande: L.bande, acc: L.acc };
  },
  // Les bonus s'additionnent sur tout ce qui a été acheté : rouler avec un autre look ne fait rien perdre.
  bonusGarage() {
    const s = { prix: 0, vitesse: 0, moral: 0 }, A = (this.e.garage || {}).acquis || {};
    for (const cle of Object.keys(A)) { const [g, id] = cle.split(':'), x = this.pieceGarage(g, id); for (const [k, v] of Object.entries((x || {}).bonus || {})) s[k] += v; }
    return s;
  },
  // Garage et style de l'agence réunis : tout achat sert à quelque chose.
  bonusAchats() {
    const s = this.bonusGarage(), S = this.R.style || {};
    for (const g of ['sols', 'murs', 'facades']) for (const x of S[g] || []) if (x.bonus && this.styleAcquis(g, x.id)) for (const [k, v] of Object.entries(x.bonus)) s[k] += v;
    return s;
  },
  // Ce qu'il reste à payer pour rouler avec cet essai.
  devisGarage(essai) { const L = this.lookFlotte(essai).ids; return Object.entries(GENRES).map(([g, k]) => ({ genre: g, x: this.pieceGarage(g, L[k]) })).filter(({ genre, x }) => x && !this.garageAcquis(genre, x.id)); },
  prixGarage(essai) { return this.devisGarage(essai).reduce((s, { x }) => s + (x.gamme ? Infinity : x.prix), 0); },
  validerGarage(essai) {
    const D = this.devisGarage(essai), p = this.prixGarage(essai), G = this.garageE(), L = this.lookFlotte(essai).ids; if (!(p <= this.e.argent) && p) return false;
    if (p) this.depenser(p, 'Garage des Bleus'); for (const { genre, x } of D) G.acquis[genre + ':' + x.id] = true;
    Object.assign(G, L); this.emettre('garage', { prix: p, look: this.lookFlotte() }); return true;
  },

  // ---------- Mobilier ----------
  meuble(id) { return ((this.R.mobilier || {}).liste || []).find((x) => x.id === id); },
  // Liste des objets possédés : { id, x, z, r, p } ; p = 1 posé, 0 en réserve. Les objets trouvés dans les colis y arrivent aussi.
  mobilier() {
    if (this.e.mobilier) return this.e.mobilier; this.e.mobilier = [];
    for (const id of (this.e.colis || {}).vus || []) this.recevoirMeuble((this.R.colis.objets.find((o) => o.id === id) || {}).meuble);
    return this.e.mobilier;
  },
  recevoirMeuble(id) { if (this.meuble(id)) this.mobilier().push({ id, x: 0, z: 0, r: 0, p: 0 }); },
  acheterMeuble(id, x, z, r) {
    const M = this.meuble(id), L = this.mobilier(); if (!M || L.length >= this.R.mobilier.max || this.e.argent < M.prix) return null;
    this.depenser(M.prix, M.nom); const o = { id, x, z, r, p: 1 }; L.push(o); this.emettre('mobilier', { achat: M, theme: this.themeTermine(M) }); return o;
  },
  poserMeuble(o, x, z, r) { const nouveau = !o.p, M = this.meuble(o.id); Object.assign(o, { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, r: r % 360, p: 1 }); this.emettre('mobilier', { theme: nouveau && this.themeTermine(M) }); },
  rangerMeuble(o) { o.p = 0; this.emettre('mobilier', {}); },
  // Meubles d'origine déplacés : clé → [x, z, r].
  deplacerOrigine(cle, x, z, r) { (this.e.placement || (this.e.placement = {}))[cle] = [Math.round(x * 100) / 100, Math.round(z * 100) / 100, r % 360]; },
  themesMobilier() {
    const poses = new Set(this.mobilier().filter((o) => o.p).map((o) => o.id)), M = this.R.mobilier;
    return (M ? M.themes : []).map((t) => { const L = M.liste.filter((x) => x.theme === t.id); const n = L.filter((x) => poses.has(x.id)).length; return { ...t, n, sur: L.length, fait: n === L.length }; });
  },
  themeTermine(M) { const t = M && M.theme && this.themesMobilier().find((x) => x.id === M.theme), V = this.e.themesVus || (this.e.themesVus = []); if (!t || !t.fait || V.includes(t.id)) return null; V.push(t.id); return t; },
  // Moral au repos : ancienne déco + thèmes complets, plafonnés ensemble pour garder l'équilibre.
  reposDeco() { const D = this.e.deco || {}, a = this.decoListe().filter((x) => D[x.id]).reduce((s, x) => s + x.repos, 0); return this.R.mobilier ? Math.min(this.R.mobilier.reposMax, a + this.themesMobilier().filter((t) => t.fait).reduce((s, t) => s + t.repos, 0)) : a; }
};
