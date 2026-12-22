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
  'garbage-truck': (c) => camion(c, { w: 2.1, L: 5.6, type: 'benne' })
};
const COULEURS = ['#f3f4f2', '#9aa3ae', '#2b3440', '#c8d2da', '#8f2f2f', '#2f5277', '#e9e4d8', '#4d6a5a', '#b9a07c', '#5b6470'];
const PRO = { 'garbage-truck': ['#3f8f57'], truck: ['#c4552f', '#2f6f8f', '#7a5aa0', '#3c7d5a'], 'truck-flat': ['#d99a2b', '#3f7a94'], delivery: ['#f3f4f2', '#e0b23a', '#d8dde2'], van: ['#f3f4f2', '#c9d3da', '#51758f'] };
export const estVehicule = (nom) => !!MODELES[nom];

const cache = new Map(); let compteur = 3;
function geometrie(nom, c) { const k = nom + c; if (!cache.has(k)) cache.set(k, MODELES[nom](c)); return cache.get(k); }
export function construireVehicule(nom, couleur) {
  const P = PRO[nom] || COULEURS, c = couleur || P[(compteur += 7) % P.length];
  const m = new THREE.Mesh(geometrie(nom, c), PEINTURE); m.castShadow = true; m.receiveShadow = true; m.userData.vehicule = nom; return m;
}
export function peindreVehicule(objet, couleur) { objet.traverse((o) => { if (o.userData.vehicule) o.geometry = geometrie(o.userData.vehicule, couleur); }); }
