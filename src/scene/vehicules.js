// 1.4 : véhicules dessinés ici : carrosserie profilée, vitres, passages de roue, jantes, calandre, pare-chocs.
// Silhouettes génériques, aucune marque. Une seule pièce par véhicule (couleur peinte dans la forme) : léger à afficher.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PEINTURE = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.08, envMapIntensity: 1.05 });
const VERRE = '#1c2a3a', NOIR = '#22262d', GOMME = '#1b1d21', JANTE = '#b9c0c9', CHROME = '#d5dae1', GRIS = '#59616c';
const net = (g) => { const r = g.index ? g.toNonIndexed() : g; r.deleteAttribute('uv'); return r; };
const teindre = (g, c) => { const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

class Atelier {
  constructor() { this.l = []; }
  met(g, c) { this.l.push(teindre(net(g), c)); return this; }
  boite(w, h, p, c, x, y, z) { const g = new THREE.BoxGeometry(w, h, p); g.translate(x, y + h / 2, z); return this.met(g, c); }
  // Profil (z vers l'avant, y vers le haut) extrudé sur la largeur w ; pince = rétrécissement vers le haut à partir de y0.
  profil(pts, w, c, { bord = 0.07, pince = 0, y0 = 0, h = 1, roues = [], r = 0 } = {}) {
    const s = new THREE.Shape(); s.moveTo(...pts[0]); let bas = pts[0][1];
    for (let i = 1; i < pts.length; i++) s.lineTo(...pts[i]);
    if (roues.length) { // bas de caisse, de l'avant vers l'arrière, avec les passages de roue
      for (const z of [...roues].sort((a, b) => b - a)) { s.lineTo(z + r, bas); s.absarc(z, bas, r, 0, Math.PI, false); }
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: w - bord * 2, bevelEnabled: true, bevelThickness: bord, bevelSize: bord * 0.8, bevelOffset: -bord * 0.8, bevelSegments: 2, curveSegments: 8 });
    g.translate(0, 0, -(w - bord * 2) / 2); g.rotateY(-Math.PI / 2);
    if (pince) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.max(0, (p.getY(i) - y0) / h); p.setX(i, p.getX(i) * (1 - pince * k)); } g.computeVertexNormals(); }
    return this.met(g, c);
  }
  roue(x, z, r, l = 0.24) {
    const p = new THREE.CylinderGeometry(r, r, l, 18); p.rotateZ(Math.PI / 2); p.translate(x, r, z); this.met(p, GOMME);
    const s = Math.sign(x), j = new THREE.CylinderGeometry(r * 0.64, r * 0.64, 0.03, 14); j.rotateZ(Math.PI / 2); j.translate(x + s * (l / 2 + 0.005), r, z); this.met(j, JANTE);
    for (let i = 0; i < 5; i++) { const b = new THREE.BoxGeometry(0.02, r * 0.5, r * 0.13); b.translate(0, r * 0.36, 0); b.rotateX(i * 1.2566); b.translate(x + s * (l / 2 + 0.02), r, z); this.met(b, GRIS); }
    return this;
  }
  roues(w, zs, r) { for (const z of zs) for (const s of [-1, 1]) this.roue(s * (w / 2 - 0.13), z, r); return this; }
  fin() { return mergeGeometries(this.l); }
}

// Voiture : z0/z1 = arrière/avant, ceinture, toit ; pb/ph = pied et haut du pare-brise ; lb/lh = pied et haut de la lunette.
function voiture(c, o) {
  const V = new Atelier(), w = o.w, r = o.r || 0.34, b = 0.26, re = [o.z0 + o.pa, o.z1 - o.pv];
  V.profil([[o.z0 + 0.04, b], [o.z0, 0.5], [o.z0 + 0.03, o.coffre - 0.04], [o.z0 + 0.12, o.coffre], [o.lb, o.ceinture], [o.pb, o.ceinture], [o.z1 - 0.35, o.capot], [o.z1 - 0.06, o.capot - 0.13], [o.z1, 0.52], [o.z1 - 0.03, b]], w, c, { bord: 0.1, roues: re, r: r + 0.07 });
  const hv = o.toit - o.ceinture, y0 = o.ceinture;
  V.profil([[o.lb + 0.02, y0 - 0.06], [o.lh, o.toit - 0.05], [o.ph, o.toit - 0.05], [o.pb - 0.02, y0 - 0.06]], w - 0.16, VERRE, { bord: 0.05, pince: 0.17, y0, h: hv });
  V.profil([[o.lh - 0.05, o.toit - 0.07], [o.lh + 0.05, o.toit], [o.ph - 0.06, o.toit], [o.ph + 0.05, o.toit - 0.07]], w - 0.13, c, { bord: 0.04, pince: 0.17, y0, h: hv });
  // Montants : ils coupent la bande vitrée sur les côtés.
  const lat = (y) => (w - 0.14) / 2 * (1 - 0.17 * Math.max(0, (y - y0) / hv));
  for (const z of o.montants) for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.03, hv, 0.09); g.rotateZ(s * Math.atan((lat(y0) - lat(o.toit)) / hv)); g.translate(s * (lat((y0 + o.toit) / 2) + 0.004), (y0 + o.toit) / 2 - 0.02, z); V.met(g, c); }
  V.boite(w * 0.62, 0.15, 0.05, NOIR, 0, 0.42, o.z1 - 0.01).boite(w - 0.12, 0.13, 0.08, GRIS, 0, 0.25, o.z1 - 0.03).boite(w - 0.12, 0.13, 0.08, GRIS, 0, 0.27, o.z0 + 0.03);
  V.boite(0.5, 0.11, 0.03, '#f4f4f0', 0, 0.44, o.z0 - 0.005).boite(w - 0.22, 0.1, o.z1 - o.z0 - 0.5, NOIR, 0, 0.17, (o.z0 + o.z1) / 2);
  for (const s of [-1, 1]) { V.boite(0.14, 0.12, 0.17, c, s * (w / 2 + 0.03), o.ceinture - 0.02, o.pb - 0.28); for (const z of o.poignees) V.boite(0.03, 0.04, 0.16, CHROME, s * (w / 2 + 0.002), o.ceinture - 0.2, z); }
  if (o.barres) for (const s of [-1, 1]) V.boite(0.05, 0.05, o.ph - o.lh - 0.2, GRIS, s * w * 0.34, o.toit + 0.02, (o.ph + o.lh) / 2);
  return V.roues(w, re, r).fin();
}
// Fourgon : nez court, grande caisse tôlée.
function fourgon(c, o) {
  const V = new Atelier(), w = o.w, r = 0.37, re = [o.z0 + 0.85, o.z1 - 0.75], T = o.toit;
  V.profil([[o.z0 + 0.03, 0.3], [o.z0, 0.6], [o.z0 + 0.04, T - 0.12], [o.z0 + 0.15, T], [o.z1 - 1.45, T], [o.z1 - 1.28, T - 0.06], [o.z1 - 0.72, 1.18], [o.z1 - 0.1, 0.98], [o.z1, 0.7], [o.z1 - 0.02, 0.3]], w, c, { bord: 0.1, pince: 0.07, y0: 1, h: T - 1, roues: re, r: r + 0.08 });
  // Pare-brise incliné et vitres de cabine.
  const a = [o.z1 - 1.24, T - 0.16], b = [o.z1 - 0.74, 1.22], L = Math.hypot(a[0] - b[0], a[1] - b[1]), g = new THREE.BoxGeometry(w * 0.84, L, 0.05); g.rotateX(-Math.atan2(b[0] - a[0], a[1] - b[1])); g.translate(0, (a[1] + b[1]) / 2 + 0.015, (a[0] + b[0]) / 2 + 0.03); V.met(g, VERRE);
  for (const s of [-1, 1]) {
    const v = new THREE.Shape(); v.moveTo(o.z1 - 1.72, 1.2); v.lineTo(o.z1 - 0.92, 1.2); v.lineTo(o.z1 - 1.28, T - 0.24); v.lineTo(o.z1 - 1.72, T - 0.24);
    const e = new THREE.ExtrudeGeometry(v, { depth: 0.03, bevelEnabled: false }); e.rotateY(-Math.PI / 2); e.translate(s * w * 0.483 + 0.015, 0, 0); V.met(e, VERRE);
    V.boite(0.03, 0.06, o.z1 - o.z0 - 0.5, NOIR, s * w * 0.503, 0.55, (o.z0 + o.z1) / 2).boite(0.12, 0.26, 0.12, NOIR, s * (w / 2 + 0.08), 1.2, o.z1 - 0.92).boite(0.02, T - 0.75, 0.03, NOIR, s * w * 0.495, 0.62, o.z1 - 1.85).boite(0.03, 0.05, 0.18, CHROME, s * w * 0.5, 1.02, o.z1 - 2);
  }
  V.boite(w * 0.7, 0.16, 0.05, NOIR, 0, 0.6, o.z1 - 0.01).boite(w - 0.08, 0.2, 0.1, GRIS, 0, 0.28, o.z1 - 0.03).boite(w - 0.08, 0.16, 0.1, GRIS, 0, 0.28, o.z0 + 0.03).boite(0.03, T - 0.75, 0.04, NOIR, 0, 0.6, o.z0 + 0.01);
  for (const s of [-1, 1]) V.boite(w * 0.3, 0.42, 0.03, VERRE, s * w * 0.22, T - 0.72, o.z0 + 0.015);
  return V.roues(w, re, r).fin();
}
// Camion : cabine avancée et caisse, plateau ou benne.
function camion(c, o) {
  const V = new Atelier(), w = o.w, z1 = o.L / 2, z0 = -o.L / 2, r = 0.44, zc = z1 - 1.55, re = [z0 + 1, z1 - 0.8];
  V.profil([[zc, 0.5], [zc, 2.15], [zc + 0.2, 2.3], [z1 - 0.42, 2.3], [z1 - 0.14, 1.35], [z1, 1.05], [z1, 0.5]], w * 0.96, c, { bord: 0.09, pince: 0.06, y0: 1.2, h: 1.1, roues: [z1 - 0.8], r: r + 0.09 });
  const g = new THREE.BoxGeometry(w * 0.82, 0.86, 0.05); g.rotateX(-0.29); g.translate(0, 1.79, z1 - 0.27); V.met(g, VERRE);
  for (const s of [-1, 1]) V.boite(0.03, 0.62, 0.72, VERRE, s * w * 0.468, 1.42, z1 - 0.86).boite(0.12, 0.42, 0.12, NOIR, s * (w / 2 + 0.1), 1.45, z1 - 0.3).boite(0.12, 0.16, 0.5, NOIR, s * w * 0.42, 0.42, z1 - 1.3);
  V.boite(w * 0.7, 0.3, 0.05, NOIR, 0, 0.72, z1).boite(w * 0.94, 0.24, 0.14, GRIS, 0, 0.36, z1 - 0.02).boite(w * 0.5, 0.2, o.L - 0.6, NOIR, 0, 0.5, -0.1);
  const lc = zc - z0 - 0.08, m = z0 + lc / 2;
  if (o.type === 'caisse') { V.boite(w, 1.95, lc, '#f1f2f0', 0, 0.78, m).boite(w + 0.02, 0.12, lc + 0.02, c, 0, 0.78, m).boite(w + 0.02, 0.1, lc + 0.02, '#c9ced5', 0, 2.68, m).boite(w + 0.015, 0.42, lc * 0.72, c, 0, 1.5, m).boite(0.03, 1.8, 0.03, GRIS, 0, 0.88, z0 - 0.01); }
  if (o.type === 'plateau') { V.boite(w, 0.14, lc, '#9a7450', 0, 0.76, m).boite(w, 0.8, 0.09, c, 0, 0.88, zc - 0.12); for (const s of [-1, 1]) V.boite(0.06, 0.34, lc, c, s * (w / 2 - 0.03), 0.88, m); V.boite(w, 0.34, 0.06, c, 0, 0.88, z0 + 0.03); V.boite(w * 0.7, 0.55, 1.1, '#d3a066', 0, 0.9, m + 0.5).boite(w * 0.55, 0.5, 0.9, '#8d949e', 0.1, 0.9, m - 0.8); }
  if (o.type === 'benne') { V.profil([[z0 + 0.05, 0.8], [z0 - 0.12, 1.4], [z0 + 0.25, 2.5], [zc - 0.1, 2.5], [zc - 0.1, 0.8]], w, c, { bord: 0.08 }).boite(w * 0.8, 0.9, 0.1, NOIR, 0, 0.95, z0 - 0.05); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) V.boite(0.05, 1.55, 0.09, GRIS, s * (w / 2 + 0.01), 0.85, z0 + 0.6 + i * (lc - 0.7) / 3.4); for (const s of [-1, 1]) V.boite(0.18, 0.12, 0.18, '#f59a1b', s * w * 0.35, 2.3, zc + 0.35); }
  return V.roues(w, re, r).fin();
}

// ---------- Le garage : silhouettes à collectionner ----------
const CREME = '#f4efe2', PHARE = '#fff3c4';
const avec = (g, f) => { const V = new Atelier(); V.l.push(g); f(V); return V.fin(); };
const rond = (V, r, c, x, y, z, e = 0.06) => { const g = new THREE.CylinderGeometry(r, r, e, 20); g.rotateX(Math.PI / 2); g.translate(x, y, z); return V.met(g, c); };
const pencher = (V, w, a, b, c) => { const L = Math.hypot(a[0] - b[0], a[1] - b[1]), g = new THREE.BoxGeometry(w, L, 0.05); g.rotateX(-Math.atan2(b[0] - a[0], a[1] - b[1])); g.translate(0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2); return V.met(g, c); };
function retro(c) {
  const V = new Atelier(), w = 1.84, z0 = -2.05, z1 = 2.05, r = 0.34, re = [-1.25, 1.2];
  V.profil([[z0 + 0.04, 0.3], [z0, 0.85], [z0 + 0.06, 1.12], [z1 - 0.12, 1.12], [z1, 0.82], [z1 - 0.04, 0.3]], w, c, { bord: 0.14, roues: re, r: r + 0.07 });
  V.profil([[z0 + 0.08, 1.08], [z0 + 0.16, 1.88], [z0 + 0.36, 2.02], [z1 - 0.7, 2.02], [z1 - 0.44, 1.88], [z1 - 0.13, 1.08]], w - 0.02, CREME, { bord: 0.12, pince: 0.1, y0: 1.1, h: 0.95 });
  pencher(V, w * 0.78, [z1 - 0.38, 1.82], [z1 - 0.13, 1.2], VERRE); V.boite(0.04, 0.62, 0.05, CREME, 0, 1.2, z1 - 0.2);
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) V.boite(0.05, 0.42, 0.66, VERRE, s * (w / 2 - 0.045), 1.32, z0 + 0.62 + i * 0.8);
  V.boite(w * 0.7, 0.42, 0.05, VERRE, 0, 1.32, z0 + 0.09).boite(w + 0.02, 0.05, z1 - z0 - 0.2, CHROME, 0, 1.1, 0);
  for (const s of [-1, 1]) { rond(V, 0.17, CHROME, s * 0.58, 0.8, z1 - 0.01); rond(V, 0.13, PHARE, s * 0.58, 0.8, z1 + 0.03); V.boite(0.1, 0.16, 0.05, '#c0392b', s * 0.72, 0.72, z0); }
  rond(V, 0.2, CREME, 0, 0.84, z1 + 0.01, 0.05); V.boite(w * 0.98, 0.13, 0.14, CHROME, 0, 0.3, z1).boite(w * 0.98, 0.13, 0.14, CHROME, 0, 0.3, z0).boite(w - 0.24, 0.1, 3.4, NOIR, 0, 0.2, 0);
  return V.roues(w, re, r).fin();
}
function triporteur(c) {
  const V = new Atelier();
  V.profil([[0, 0.3], [0, 1.52], [0.14, 1.64], [0.68, 1.64], [1.0, 1.0], [1.28, 0.84], [1.34, 0.3]], 1.16, c, { bord: 0.12, pince: 0.08, y0: 0.9, h: 0.75 });
  pencher(V, 0.84, [0.76, 1.56], [1.03, 1.02], VERRE); rond(V, 0.14, CHROME, 0, 0.72, 1.35); rond(V, 0.1, PHARE, 0, 0.72, 1.39);
  for (const s of [-1, 1]) V.boite(0.05, 0.44, 0.46, VERRE, s * 0.545, 1.03, 0.4).boite(0.1, 0.12, 0.05, NOIR, s * 0.62, 1.12, 0.84);
  V.boite(1.34, 0.98, 1.62, CREME, 0, 0.5, -0.86).boite(1.38, 0.09, 1.66, c, 0, 1.46, -0.86).boite(1.38, 0.1, 1.66, c, 0, 0.46, -0.86).boite(0.03, 0.9, 0.03, GRIS, 0, 0.55, -1.68).boite(0.7, 0.12, 2.4, NOIR, 0, 0.26, -0.3);
  V.boite(0.3, 0.1, 0.62, c, 0, 0.6, 1.06);
  return V.roue(0.001, 1.06, 0.27, 0.16).roue(0.56, -1.0, 0.29, 0.18).roue(-0.56, -1.0, 0.29, 0.18).fin();
}
const minibus = (c) => avec(fourgon(c, { w: 1.96, z0: -2.7, z1: 2.5, toit: 2.15 }), (V) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) V.boite(0.05, 0.56, 0.86, VERRE, s * 0.95, 1.24, -2.1 + i * 0.98); });
const pickup = (c) => avec(voiture(c, { ...B, w: 1.92, z0: -2.6, z1: 2.3, pa: 0.95, pv: 0.82, coffre: 1.02, capot: 1.02, ceinture: 1.06, toit: 1.78, lb: -0.62, lh: -0.45, pb: 1.1, ph: 0.5, montants: [0.05], poignees: [-0.1], r: 0.42 }), (V) => {
  V.boite(1.62, 0.03, 1.8, NOIR, 0, 1.06, -1.6).boite(1.9, 0.2, 0.09, c, 0, 1.04, -2.54); for (const s of [-1, 1]) V.boite(0.1, 0.2, 1.9, c, s * 0.87, 1.04, -1.6);
  V.boite(0.62, 0.42, 0.6, '#d3a066', -0.36, 1.08, -1.2).boite(0.5, 0.34, 0.5, '#e08a2e', 0.4, 1.08, -1.75);
});
const baroud = (c) => avec(MODELES.suv(c), (V) => { rond(V, 0.36, GOMME, 0, 0.98, -2.24, 0.2); rond(V, 0.22, JANTE, 0, 0.98, -2.35, 0.04); V.boite(1.1, 0.09, 0.09, NOIR, 0, 1.86, 0.36); for (const x of [-0.36, 0, 0.36]) V.boite(0.24, 0.12, 0.05, PHARE, x, 1.85, 0.42); V.boite(1.5, 0.34, 0.08, NOIR, 0, 0.36, 2.2); });
const campingcar = (c) => avec(fourgon(c, { w: 1.96, z0: -2.9, z1: 2.75, toit: 2.1 }), (V) => {
  V.boite(2.16, 1.95, 4.1, '#f6f3ea', 0, 0.55, -0.98).boite(2.1, 0.62, 1.15, '#f6f3ea', 0, 1.9, 1.5).boite(2.19, 0.2, 4.12, c, 0, 0.78, -0.98).boite(2.13, 0.1, 1.18, c, 0, 1.86, 1.5).boite(1.5, 0.26, 0.05, VERRE, 0, 2.1, 2.06);
  for (const s of [-1, 1]) V.boite(0.05, 0.5, 0.95, VERRE, s * 1.07, 1.5, -2.1).boite(0.05, 0.5, 0.75, VERRE, s * 1.07, 1.5, 0.25);
  V.boite(0.05, 1.5, 0.66, '#dcd6c6', 1.075, 0.62, -0.9).boite(0.7, 0.16, 0.7, '#dfe3e8', 0, 2.5, -0.4).boite(1.1, 0.05, 1.2, '#24385c', 0, 2.51, -1.9);
});
// Repères de chaque modèle : largeur, toit (hauteur, centre), bande (hauteur, début, fin).
const cotes = (w, toit, zt, yb, a, b) => ({ w, toit, zt, yb, a, b });
const COTES = { sedan: cotes(1.84, 1.5, -0.28, 0.72, -1.05, 1.0), 'hatchback-sports': cotes(1.84, 1.52, -0.5, 0.76, -0.75, 0.75), suv: cotes(1.94, 1.8, -0.6, 0.84, -0.95, 0.95), van: cotes(1.92, 2, -0.6, 0.82, -1.9, 0.5), delivery: cotes(2, 2.45, -0.7, 0.95, -2.3, 0.6), truck: cotes(2.13, 2.78, -0.8, 1.05, -2.5, 0.95),
  citadine: cotes(1.62, 1.62, -0.3, 0.78, -0.5, 0.55), triporteur: cotes(1.36, 1.55, -0.86, 0.85, -1.55, -0.15), minibus: cotes(1.96, 2.15, -0.7, 0.84, -2.3, 0.45), pickup: cotes(1.92, 1.78, 0.02, 0.82, -1.0, 0.95), baroud: cotes(1.94, 1.8, -0.75, 0.84, -0.95, 0.95), retro: cotes(1.86, 2.02, -0.25, 0.8, -0.8, 0.75), campingcar: cotes(2.18, 2.5, -1.2, 1.12, -2.9, -1.35) };
const clair = (c) => { const k = new THREE.Color(c).convertLinearToSRGB(); return k.r * 0.3 + k.g * 0.59 + k.b * 0.11 > 0.68; };
const BANDES = {
  ligne: (V, K, x, c) => V.boite(0.03, 0.1, K.b - K.a, c, x, K.yb, (K.a + K.b) / 2),
  double: (V, K, x, c) => V.boite(0.03, 0.055, K.b - K.a, c, x, K.yb + 0.09, (K.a + K.b) / 2).boite(0.03, 0.055, K.b - K.a, c, x, K.yb - 0.02, (K.a + K.b) / 2),
  damier: (V, K, x, c) => { const n = Math.floor((K.b - K.a) / 0.13); for (let i = 0; i < n; i++) V.boite(0.03, 0.09, 0.13, c, x, K.yb + (i % 2) * 0.09 - 0.02, K.a + 0.065 + i * 0.13); },
  fleches: (V, K, x, c) => { const n = Math.floor((K.b - K.a) / 0.3); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.03, 0.05, 0.17); g.rotateX(s * 0.7); g.translate(x, K.yb + 0.06 + s * 0.05, K.a + 0.15 + i * 0.3); V.met(g, c); } },
  signal: (V, K, x, c) => { const n = Math.floor((K.b - K.a) / 0.09); for (let i = 0; i < n; i++) { const h = 0.05 + 0.2 * Math.abs(Math.sin(i * 0.9) * Math.sin(i * 0.31 + 0.6)); V.boite(0.03, h, 0.045, c, x, K.yb + 0.06 - h / 2, K.a + 0.045 + i * 0.09); } }
};
const boule = (V, r, c, x, y, z, e = [1, 1, 1]) => { const g = new THREE.SphereGeometry(r, 16, 12); g.scale(...e); g.translate(x, y, z); return V.met(g, c); };
const TOITS_ACC = {
  galerie: (V, T, z, w) => { for (const s of [-1, 1]) V.boite(0.05, 0.12, 1.3, GRIS, s * w * 0.33, T, z); V.boite(w * 0.7, 0.04, 1.3, GRIS, 0, T + 0.08, z).boite(0.52, 0.3, 0.62, '#e08a2e', -0.28, T + 0.12, z - 0.25).boite(0.44, 0.24, 0.5, '#f3f4f2', 0.3, T + 0.12, z - 0.2).boite(0.8, 0.18, 0.36, '#3b4654', 0, T + 0.12, z + 0.36); },
  meteo: (V, T, z) => { V.boite(0.3, 0.1, 0.3, GRIS, 0, T, z).boite(0.05, 0.75, 0.05, CHROME, 0, T + 0.1, z).boite(0.62, 0.03, 0.03, CHROME, 0, T + 0.82, z).boite(0.03, 0.03, 0.62, CHROME, 0, T + 0.82, z); for (const [x, q] of [[0.31, 0], [-0.31, 0], [0, 0.31], [0, -0.31]]) boule(V, 0.09, '#2F7DF6', x, T + 0.83, z + q); },
  echelle: (V, T, z) => { for (const x of [0.12, 0.52]) V.boite(0.06, 0.07, 1.9, '#d99a2b', x, T + 0.08, z); for (let i = 0; i < 6; i++) V.boite(0.4, 0.05, 0.05, '#d99a2b', 0.32, T + 0.09, z - 0.8 + i * 0.32); for (const q of [-0.5, 0.5]) V.boite(1.1, 0.06, 0.06, GRIS, 0, T + 0.02, z + q); },
  kayak: (V, T, z) => { boule(V, 0.27, '#f0682e', 0, T + 0.26, z, [1, 0.62, 4.4]); boule(V, 0.17, NOIR, 0, T + 0.37, z, [1, 0.4, 1.9]); for (const q of [-0.5, 0.5]) V.boite(1.1, 0.07, 0.07, GRIS, 0, T + 0.03, z + q); },
  tasse: (V, T, z) => { const g = new THREE.CylinderGeometry(0.4, 0.3, 0.62, 24); g.translate(0, T + 0.33, z); V.met(g, '#ffffff'); const k = new THREE.CylinderGeometry(0.35, 0.35, 0.03, 24); k.translate(0, T + 0.64, z); V.met(k, '#5b3a22'); const a = new THREE.TorusGeometry(0.18, 0.055, 10, 20); a.translate(0.44, T + 0.34, z); V.met(a, '#ffffff'); const b = new THREE.CylinderGeometry(0.372, 0.35, 0.14, 24); b.translate(0, T + 0.36, z); V.met(b, '#2F7DF6'); },
  sapin: (V, T, z) => { V.boite(0.12, 0.2, 0.12, '#7a5434', 0, T, z); for (const [r, h, y] of [[0.5, 0.5, 0.15], [0.4, 0.45, 0.45], [0.27, 0.42, 0.74]]) { const g = new THREE.ConeGeometry(r, h, 14); g.translate(0, T + y + h / 2, z); V.met(g, '#2f7d4a'); } boule(V, 0.07, '#ffc93c', 0, T + 1.2, z); [[0.34, 0.3, 0.2], [-0.3, 0.33, 0.24], [0.1, 0.34, 0.38], [-0.16, 0.64, 0.27], [0.24, 0.66, 0.14], [0.02, 0.9, 0.18]].forEach(([x, y, q], i) => boule(V, 0.055, ['#e0463c', '#ffc93c', '#7fb6ff'][i % 3], x, T + y, z + q)); },
  canard: (V, T, z) => { boule(V, 0.42, '#ffce2e', 0, T + 0.34, z, [1, 0.82, 1.25]); boule(V, 0.27, '#ffce2e', 0, T + 0.84, z + 0.26); boule(V, 0.13, '#f0822e', 0, T + 0.79, z + 0.53, [1.1, 0.5, 1]); boule(V, 0.16, '#ffce2e', 0, T + 0.56, z - 0.5, [1, 0.8, 1]); for (const s of [-1, 1]) { boule(V, 0.045, '#1b1d21', s * 0.13, T + 0.92, z + 0.48); boule(V, 0.2, '#f5bb12', s * 0.36, T + 0.4, z - 0.06, [0.5, 0.75, 1.3]); } }
};

const B = { w: 1.84, pa: 0.78, pv: 0.8, coffre: 0.9, capot: 0.88, ceinture: 0.96, toit: 1.5 };
const MODELES = {
  sedan: (c) => voiture(c, { ...B, z0: -2.2, z1: 2.2, lb: -1.55, lh: -0.85, pb: 1.02, ph: 0.3, montants: [-0.98, 0.0], poignees: [-0.45, 0.45] }),
  'hatchback-sports': (c) => voiture(c, { ...B, z0: -1.9, z1: 1.95, coffre: 0.98, lb: -1.76, lh: -1.35, pb: 1, ph: 0.35, toit: 1.52, montants: [-1.15, -0.1], poignees: [-0.5, 0.4] }),
  'sedan-sports': (c) => voiture(c, { ...B, z0: -2.15, z1: 2.2, w: 1.88, capot: 0.8, coffre: 0.92, ceinture: 0.9, toit: 1.34, lb: -1.75, lh: -0.65, pb: 0.92, ph: 0.12, montants: [-0.62], poignees: [-0.2], r: 0.36 }),
  suv: (c) => voiture(c, { ...B, z0: -2.15, z1: 2.15, w: 1.94, capot: 1.02, coffre: 1.1, ceinture: 1.14, toit: 1.76, lb: -2, lh: -1.7, pb: 1.12, ph: 0.55, montants: [-1.2, -0.05], poignees: [-0.55, 0.5], r: 0.4, barres: true }),
  van: (c) => fourgon(c, { w: 1.92, z0: -2.3, z1: 2.3, toit: 2 }),
  delivery: (c) => fourgon(c, { w: 2, z0: -2.65, z1: 2.55, toit: 2.45 }),
  truck: (c) => camion(c, { w: 2.1, L: 5.6, type: 'caisse' }),
  'truck-flat': (c) => camion(c, { w: 2.05, L: 5.2, type: 'plateau' }),
  citadine: (c) => voiture(c, { ...B, w: 1.62, z0: -1.4, z1: 1.42, pa: 0.46, pv: 0.46, coffre: 0.98, capot: 0.96, ceinture: 1.02, toit: 1.62, lb: -1.3, lh: -1.02, pb: 0.92, ph: 0.4, montants: [-0.42], poignees: [-0.2], r: 0.3 }),
  retro, triporteur, minibus, pickup, baroud, campingcar,
  'garbage-truck': (c) => camion(c, { w: 2.1, L: 5.6, type: 'benne' })
};
const COULEURS = ['#f3f4f2', '#9aa3ae', '#2b3440', '#c8d2da', '#8f2f2f', '#2f5277', '#e9e4d8', '#4d6a5a', '#b9a07c', '#5b6470'];
const PRO = { 'garbage-truck': ['#3f8f57'], truck: ['#c4552f', '#2f6f8f', '#7a5aa0', '#3c7d5a'], 'truck-flat': ['#d99a2b', '#3f7a94'], delivery: ['#f3f4f2', '#e0b23a', '#d8dde2'], van: ['#f3f4f2', '#c9d3da', '#51758f'] };
export const estVehicule = (nom) => !!MODELES[nom];

const cache = new Map(); let compteur = 3;
function geometrie(nom, c, L = {}) {
  const k = [nom, c, L.bande, L.acc].join(); if (cache.has(k)) return cache.get(k);
  let g = MODELES[nom](c); const K = COTES[nom], b = BANDES[L.bande], a = TOITS_ACC[L.acc];
  if (K && (b || a)) g = avec(g, (V) => { if (b) for (const s of [-1, 1]) b(V, K, s * (K.w / 2 + 0.012), clair(c) ? '#2F7DF6' : '#ffffff'); if (a) a(V, K.toit, K.zt, K.w); });
  cache.set(k, g); return g;
}
export function construireVehicule(nom, couleur, look) {
  const P = PRO[nom] || COULEURS, c = couleur || P[(compteur += 7) % P.length];
  const m = new THREE.Mesh(geometrie(nom, c, look), PEINTURE); m.castShadow = true; m.receiveShadow = true; m.userData.vehicule = nom; return m;
}
export function peindreVehicule(objet, couleur) { objet.traverse((o) => { if (o.userData.vehicule) o.geometry = geometrie(o.userData.vehicule, couleur); }); }
// Véhicule des Bleus : look = { modele, couleur, bande, acc } (reglages.garage).
export function rhabiller(objet, L) { objet.traverse((o) => { if (o.userData.vehicule) { o.userData.vehicule = L.modele; o.geometry = geometrie(L.modele, L.couleur, L); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox; o.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); } }); }
export const PIECES_GARAGE = { modeles: Object.keys(COTES), bandes: Object.keys(BANDES), toits: Object.keys(TOITS_ACC) };
