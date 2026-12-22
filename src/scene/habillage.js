// 1.4 : habillage de la ville. Chaque bâtiment raconte son métier (toit équipé, façade, abords), les murs aveugles
// reçoivent des fenêtres, les rues ont leur mobilier, les voitures leurs phares.
// Tout est dessiné ici en volumes simples puis FUSIONNÉ : une ou deux pièces par bâtiment, pour rester fluide sur iPhone.
// Le choix des éléments par bâtiment est dans data/ville.json (habillage, mobilier).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as A from './assets.js';
import { Rayons } from './rayons.js';
import { matiere } from './matiere.js';

const MAT = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0, envMapIntensity: 0.45 }), 'objet');
const VITRE = new THREE.MeshStandardMaterial({ color: '#a9cbe6', roughness: 0.12, metalness: 0.1, envMapIntensity: 1.2, emissive: '#ffa846', emissiveIntensity: 0 });
A.materiauxFenetres.add(VITRE); // s'allume la nuit avec les autres fenêtres
const PHARE = new THREE.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff1c4', emissiveIntensity: 0.15, roughness: 0.3 });
const FEU = new THREE.MeshStandardMaterial({ color: '#d62c2c', emissive: '#ff2a1c', emissiveIntensity: 0.15, roughness: 0.3 });
export function allumerPhares(k) { PHARE.emissiveIntensity = 0.15 + k * 0.55; FEU.emissiveIntensity = 0.15 + k * 0.5; }

// Logo de la société, partagé par toutes les voitures des Bleus.
const LOGO = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -1 }), PLAN = new THREE.PlaneGeometry(1, 1);
export function logoAuto(canvas) { const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (LOGO.map) LOGO.map.dispose(); const neuf = !LOGO.map; LOGO.map = t; if (neuf) LOGO.needsUpdate = true; }

// Accumule des volumes colorés, puis les rend en un seul maillage par matière.
// Chaque forme n'est calculée qu'une fois (cube de côté 1, cylindres…), puis recopiée à sa place.
const formes = new Map(), teintes = new Map();
const patron = (g) => ({ p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index ? g.index.array : Uint32Array.from({ length: g.attributes.position.count }, (_, k) => k) });
const forme = (cle, f) => { let g = formes.get(cle); if (!g) formes.set(cle, (g = patron(f()))); return g; };
const teinte = (c) => { let k = teintes.get(c); if (!k) { const x = new THREE.Color(c); teintes.set(c, (k = [x.r, x.g, x.b])); } return k; };
const NUL = [0, 0, 0], M1 = new THREE.Matrix4(), Q1 = new THREE.Quaternion(), E1 = new THREE.Euler(), P1 = new THREE.Vector3(), UN = new THREE.Vector3(1, 1, 1), HAUT = new THREE.Vector3(0, 1, 0);
export class Volume {
  constructor() { this.opaques = { p: [], n: [], c: [], i: [] }; this.vitres = { p: [], n: [], c: null, i: [] }; this.base = new THREE.Matrix4(); }
  get vide() { return !this.opaques.i.length && !this.vitres.i.length; }
  place(x, y, z, ry = 0) { this.base.compose(P1.set(x, y, z), Q1.setFromAxisAngle(HAUT, ry), UN); return this; }
  met(g, c, x, y, z, r, vitre, l = 1, h = 1, p = 1) {
    let e = this.base.elements;
    if (r === NUL) { x = [x * e[0] + z * e[8] + e[12], y + e[13], x * e[2] + z * e[10] + e[14]]; } else { M1.compose(P1.set(x, y, z), Q1.setFromEuler(E1.set(...r)), UN).premultiply(this.base); e = M1.elements; x = [e[12], e[13], e[14]]; }
    const L = vitre ? this.vitres : this.opaques, P = g.p, N = g.n, I = g.i, d = L.p.length / 3, k = vitre ? null : teinte(c);
    for (let i = 0; i < P.length; i += 3) {
      const a = P[i] * l, b = P[i + 1] * h, q = P[i + 2] * p, u = N[i], v = N[i + 1], w = N[i + 2];
      L.p.push(a * e[0] + b * e[4] + q * e[8] + x[0], a * e[1] + b * e[5] + q * e[9] + x[1], a * e[2] + b * e[6] + q * e[10] + x[2]);
      L.n.push(u * e[0] + v * e[4] + w * e[8], u * e[1] + v * e[5] + w * e[9], u * e[2] + v * e[6] + w * e[10]);
      if (k) L.c.push(k[0], k[1], k[2]);
    }
    for (let i = 0; i < I.length; i++) L.i.push(I[i] + d);
    return this;
  }
  ajoute(geo, c, x, y, z, r = NUL, vitre = false) { return this.met(patron(geo), c, x, y, z, r, vitre); }
  boite(l, h, p, c, x = 0, y = 0, z = 0, r = NUL) { return this.met(forme('cube', () => new THREE.BoxGeometry(1, 1, 1)), c, x, y + h / 2, z, r, false, l, h, p); }
  vitre(l, h, p, x, y, z, r = NUL) { return this.met(forme('cube', () => new THREE.BoxGeometry(1, 1, 1)), null, x, y + h / 2, z, r, true, l, h, p); }
  cyl(r1, r2, h, c, x = 0, y = 0, z = 0, s = 12) { return this.met(forme(['y', r1, r2, h, s].join(), () => new THREE.CylinderGeometry(r1, r2, h, s)), c, x, y + h / 2, z, NUL, false); }
  couche(r, L, c, x, y, z, axe = 'x', s = 10) { return this.met(forme(['y', r, r, L, s].join(), () => new THREE.CylinderGeometry(r, r, L, s)), c, x, y, z, axe === 'x' ? [0, 0, Math.PI / 2] : [Math.PI / 2, 0, 0], false); }
  boule(r, c, x, y, z, s = 8) { return this.met(forme(['b', r, s].join(), () => new THREE.SphereGeometry(r, s, Math.max(5, s - 2))), c, x, y, z, NUL, false); }
  cone(r, h, c, x, y, z, s = 10) { return this.met(forme(['c', r, h, s].join(), () => new THREE.ConeGeometry(r, h, s)), c, x, y + h / 2, z, NUL, false); }
  fin() {
    const g = new THREE.Group();
    for (const [L, mat] of [[this.opaques, MAT], [this.vitres, VITRE]]) if (L.i.length) {
      const b = new THREE.BufferGeometry(), at = (t) => new THREE.BufferAttribute(new Float32Array(t), 3); b.setAttribute('position', at(L.p)); b.setAttribute('normal', at(L.n)); if (L.c) b.setAttribute('color', at(L.c));
      b.setIndex(new THREE.BufferAttribute(L.p.length / 3 > 65535 ? new Uint32Array(L.i) : new Uint16Array(L.i), 1));
      const m = new THREE.Mesh(b, mat); m.castShadow = mat === MAT; m.receiveShadow = true; m.raycast = () => {}; g.add(m);
    }
    return g;
  }
}

// ---------- Sur le toit : r = demi-encombrement, le toit est à y = 0 ----------
const TOIT = {
  clim: { r: 0.8, f(V) { V.boite(1.4, 0.8, 1.1, '#e3e6ea', 0, 0.12).boite(1.5, 0.12, 1.2, '#8d949e'); V.cyl(0.4, 0.4, 0.08, '#59616c', 0, 0.92, 0).cyl(0.12, 0.12, 0.1, '#c9ced6', 0, 0.94, 0); } },
  gaine: { r: 1.1, f(V) { V.boite(2, 0.45, 0.45, '#c8cdd4', 0, 0.2).boite(0.45, 0.95, 0.45, '#c8cdd4', 0.8, 0).cyl(0.26, 0.26, 0.6, '#aab1bb', -0.7, 0.5).cone(0.38, 0.25, '#8d949e', -0.7, 1.1, 0); } },
  solaire: { r: 1.5, f(V) { for (const z of [-0.75, 0.55]) { V.boite(2.7, 0.07, 1, '#1f3b6d', 0, 0.38, z, [0.42, 0, 0]); for (const x of [-0.9, 0, 0.9]) V.boite(0.05, 0.08, 1.02, '#9fb4d3', x, 0.385, z, [0.42, 0, 0]); V.boite(2.5, 0.35, 0.06, '#9aa2ad', 0, 0, z - 0.4); } } },
  verriere: { r: 1.1, f(V) { V.boite(1.9, 0.3, 1.5, '#eef0f3'); V.ajoute(new THREE.CylinderGeometry(0.75, 0.75, 1.7, 4), null, 0, 0.32, 0, [0, 0, Math.PI / 2], true); } },
  trappe: { r: 1.1, f(V) { V.boite(1.7, 1.7, 1.5, '#f0ebe2').boite(1.95, 0.16, 1.75, '#8b8794', 0, 1.7).boite(0.75, 1.25, 0.08, '#5b6b82', 0, 0, 0.77); } },
  cheminees: { r: 0.7, f(V) { for (const [x, h] of [[-0.35, 1.7], [0.35, 1.25]]) V.cyl(0.2, 0.22, h, '#b9bfc8', x, 0, 0).cyl(0.28, 0.28, 0.14, '#7d8590', x, h, 0); V.boite(1.2, 0.2, 0.7, '#8d949e'); } },
  antenne: { r: 0.6, f(V) { V.cyl(0.05, 0.07, 2.8, '#cfd4db').boite(0.9, 0.05, 0.05, '#cfd4db', 0, 2.3).boite(0.6, 0.05, 0.05, '#cfd4db', 0, 1.9).boule(0.1, '#e5483b', 0, 2.85, 0); } },
  helico: { r: 2.1, f(V) { V.cyl(2.1, 2.1, 0.16, '#4a525e', 0, 0, 0, 28).cyl(1.85, 1.85, 0.02, '#f7f7f5', 0, 0.16, 0, 28).cyl(1.62, 1.62, 0.03, '#4a525e', 0, 0.16, 0, 28); V.boite(0.3, 0.05, 1.6, '#ffffff', -0.5, 0.18).boite(0.3, 0.05, 1.6, '#ffffff', 0.5, 0.18).boite(0.8, 0.05, 0.3, '#ffffff', 0, 0.18); } }
};

// ---------- Au sol : emprise l × p, posé à y = 0 ----------
const tour = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const PLANTE = ['#e4574c', '#f3c33c', '#b07ad9', '#f28bb3'];
const SOL = {
  palettes: { l: 4.2, p: 2, f(V) { for (const [x, n, c] of [[-1.3, 3, '#c9945a'], [0.4, 2, '#d9b27a'], [1.7, 1, '#b9854f']]) { V.boite(1.4, 0.18, 1.3, '#8f6a43', x); tour(n, (i) => V.boite(1.25, 0.55, 1.15, c, x, 0.2 + i * 0.6, 0, [0, i * 0.08, 0])); } } },
  barils: { l: 3.4, p: 2.2, f(V) { const C = ['#e4574c', '#2f7df6', '#f3c33c', '#3aa868', '#f28b3c', '#8a63d2', '#f7f7f5']; tour(7, (i) => { const x = -1.2 + (i % 4) * 0.8, z = i < 4 ? -0.45 : 0.45, y = 0; V.cyl(0.34, 0.34, 0.9, C[i], x, y, z).cyl(0.36, 0.36, 0.07, '#4b5260', x, 0.28, z).cyl(0.36, 0.36, 0.07, '#4b5260', x, 0.6, z); }); V.cyl(0.34, 0.34, 0.9, '#2fb5c4', -0.8, 0.92, -0.2); } },
  planches: { l: 4.6, p: 2.4, f(V) { tour(4, (i) => { V.boite(4, 0.2, 0.9, i % 2 ? '#e2b47a' : '#d3a066', 0, 0.12 + i * 0.27, -0.6); V.boite(3.2, 0.2, 0.8, i % 2 ? '#c98f56' : '#dcae74', 0.3, 0.12 + i * 0.27, 0.6); }); for (const x of [-1.2, 1.2]) V.boite(0.2, 0.12, 2.2, '#7a5433', x); } },
  grumes: { l: 4.4, p: 2.6, f(V) { const R = 0.36; [[-0.8, 0], [0, 0], [0.8, 0], [-0.4, 1], [0.4, 1], [0, 2]].forEach(([z, k]) => { V.couche(R, 3.8, '#8a5f3d', 0, R + k * 0.63, z, 'x', 9); V.couche(R * 0.82, 3.84, '#e0b987', 0, R + k * 0.63, z, 'x', 9); }); } },
  charbon: { l: 4.6, p: 3.2, f(V) { V.cone(1.5, 1.5, '#3b3f48', -0.6, 0, 0, 9).cone(1, 1, '#4a4e58', 1.1, 0, 0.4, 8); V.boite(4.4, 0.6, 0.2, '#b7b2a8', 0, 0, -1.5).boite(0.2, 0.6, 3, '#b7b2a8', -2.2); } },
  sable: { l: 4.2, p: 3, f(V) { V.cone(1.4, 1.3, '#d9b56f', -0.5, 0, 0, 10).cone(0.9, 0.8, '#c9a35d', 1.1, 0, 0.3, 9).boite(4, 0.5, 0.2, '#b7b2a8', 0, 0, -1.4); } },
  lingots: { l: 3.6, p: 1.8, f(V) { tour(3, (k) => tour(5 - k, (i) => V.boite(0.55, 0.28, 1.3, k === 2 ? '#e8a24e' : '#aab4c2', -1.2 + i * 0.62 + k * 0.31, 0.15 + k * 0.3))); V.boite(3.4, 0.14, 1.4, '#8f6a43'); } },
  pneus: { l: 3.4, p: 2, f(V) { for (const [x, z, n] of [[-1, -0.3, 4], [0, 0.2, 3], [1, -0.2, 5]]) tour(n, (i) => V.cyl(0.46, 0.46, 0.26, '#33373f', x, i * 0.29, z).cyl(0.24, 0.24, 0.28, '#8d949e', x, i * 0.29, z)); } },
  rouleaux: { l: 4, p: 2.2, f(V) { for (const [x, z] of [[-1.3, 0], [0, 0], [1.3, 0]]) V.couche(0.6, 1.1, '#f5f1e6', x, 0.6, z, 'x', 16).couche(0.14, 1.14, '#b98a57', x, 0.6, z, 'x', 8); V.couche(0.6, 1.1, '#f5f1e6', -0.65, 1.66, 0, 'x', 16).couche(0.14, 1.14, '#b98a57', -0.65, 1.66, 0, 'x', 8); } },
  silo: { l: 3.2, p: 3.2, f(V) { for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) V.cyl(0.1, 0.1, 1.6, '#8d949e', x, 0, z, 6); V.ajoute(new THREE.ConeGeometry(1.3, 1.2, 16), '#d5dae1', 0, 1.3, 0, [Math.PI, 0, 0]); V.cyl(1.35, 1.35, 4, '#eef0f3', 0, 1.8, 0, 18).cyl(1.38, 1.38, 0.35, '#2f7df6', 0, 4.4, 0, 18).cone(1.4, 0.7, '#c3c9d2', 0, 5.8, 0, 18); } },
  citerne: { l: 4.4, p: 2.2, f(V) { V.couche(0.8, 3.6, '#f1f3f5', 0, 1.25, 0, 'x', 16).couche(0.82, 0.3, '#3aa868', 0, 1.25, 0, 'x', 16); for (const x of [-1.2, 1.2]) V.boite(0.3, 0.7, 1.5, '#7d8590', x); V.cyl(0.18, 0.18, 0.3, '#7d8590', 0.9, 2, 0, 8); } },
  cafe: { l: 5, p: 2.6, f(V) { for (const [x, c] of [[-1.4, '#e4574c'], [1.4, '#f3c33c']]) { V.cyl(0.5, 0.5, 0.07, '#ffffff', x, 0.75, 0, 14).cyl(0.06, 0.06, 2.2, '#cfd4db', x, 0, 0, 6).cone(1.25, 0.5, c, x, 2.05, 0, 8).cone(0.75, 0.52, '#fffaf0', x, 2.08, 0, 8); for (const s of [-1, 1]) V.boite(0.42, 0.42, 0.42, '#8a5a3b', x + s * 0.85).boite(0.08, 0.5, 0.42, '#8a5a3b', x + s * 1.05, 0.4); } V.boite(4.6, 0.05, 2.4, '#d8c3a0'); } },
  banc: { l: 3, p: 1.4, f(V) { V.boite(1.9, 0.1, 0.5, '#b9854f', 0, 0.42).boite(1.9, 0.4, 0.08, '#b9854f', 0, 0.6, -0.26); for (const x of [-0.75, 0.75]) V.boite(0.1, 0.42, 0.45, '#59616c', x); V.cyl(0.22, 0.18, 0.6, '#3d6b52', 1.3, 0, 0, 10); } },
  velos: { l: 3.4, p: 1.6, f(V) { V.boite(3.2, 0.05, 1.5, '#9aa0aa'); const C = ['#e4574c', '#2f7df6', '#3aa868', '#f3c33c']; tour(4, (i) => { const x = -1.2 + i * 0.8; for (const z of [-0.42, 0.42]) V.ajoute(new THREE.TorusGeometry(0.3, 0.045, 5, 12), '#2f343d', x, 0.36, z, [0, Math.PI / 2, 0]); V.boite(0.06, 0.06, 0.85, C[i], x, 0.55).boite(0.06, 0.4, 0.06, C[i], x, 0.45, 0.35).boite(0.42, 0.05, 0.05, '#59616c', x, 0.86, 0.35).boite(0.14, 0.06, 0.26, '#2f343d', x, 0.78, -0.25); }); } },
  massif: { l: 3.2, p: 1.6, f(V) { V.boite(3, 0.28, 1.3, '#c9b9a6').boite(2.8, 0.1, 1.1, '#5b4634', 0, 0.22); tour(18, (i) => { const x = -1.2 + (i % 9) * 0.3, z = i < 9 ? -0.28 : 0.28; V.boule(0.17, '#4c9a4e', x, 0.42, z, 6).boule(0.13, PLANTE[(i * 7) % 4], x, 0.6, z, 6); }); } },
  potager: { l: 4.2, p: 3, f(V) { V.boite(4, 0.12, 2.8, '#6d5138'); tour(4, (j) => tour(7, (i) => V.boule(0.2, ['#5aa94b', '#7cc05a', '#e4574c', '#3f8f45'][j], -1.6 + i * 0.53, 0.26, -1 + j * 0.66, 6))); } },
  piscine: { l: 4.6, p: 3.4, f(V) { V.boite(4.4, 0.16, 3.2, '#efe4cf').vitre(3.5, 0.06, 2.2, 0, 0.13, 0); V.boite(3.5, 0.05, 2.2, '#57c4e8', 0, 0.12).cyl(0.35, 0.35, 0.1, '#e4574c', 0.8, 0.19, 0.4, 12); } },
  linge: { l: 4, p: 1.4, f(V) { for (const x of [-1.7, 1.7]) V.cyl(0.06, 0.06, 1.8, '#a98a63', x, 0, 0, 6).boite(0.08, 0.08, 0.9, '#a98a63', x, 1.7); V.boite(3.4, 0.02, 0.02, '#eeeeee', 0, 1.7); [['#ffffff', 0.9], ['#8fc0ff', 0.6], ['#f28bb3', 0.7], ['#ffffff', 0.9]].forEach(([c, h], i) => V.boite(0.62, h, 0.03, c, -1.2 + i * 0.8, 1.7 - h)); } },
  jeux: { l: 5, p: 3.2, f(V) { V.boite(4.8, 0.06, 3, '#e9b872'); V.boite(0.9, 1.3, 0.9, '#2f7df6', -1.4).boite(2.1, 0.1, 0.7, '#f3c33c', 0, 0.62, 0, [0, 0, -0.62]).cone(0.8, 0.7, '#e4574c', -1.4, 2.1, 0, 4); for (const x of [-1.78, -1.02]) V.boite(0.08, 0.8, 0.08, '#ffffff', x, 1.3, 0.38); for (const z of [-1, 1]) V.boite(0.1, 1.9, 0.1, '#3aa868', 1.7, 0, z); V.boite(0.1, 0.1, 2.1, '#3aa868', 1.7, 1.85).boite(0.4, 0.06, 0.5, '#e4574c', 1.7, 0.6, 0); } },
  panier: { l: 6, p: 4, f(V) { V.boite(5.8, 0.06, 3.8, '#c9674f').boite(5.4, 0.02, 0.08, '#ffffff', 0, 0.06, 1.7).boite(5.4, 0.02, 0.08, '#ffffff', 0, 0.06, -1.7).boite(0.08, 0.02, 3.4, '#ffffff', 0, 0.06); for (const s of [-1, 1]) { V.boite(0.12, 2.1, 0.12, '#59616c', s * 2.6).boite(0.08, 0.8, 1.2, '#ffffff', s * 2.45, 1.8); V.ajoute(new THREE.TorusGeometry(0.24, 0.04, 5, 12), '#f28b3c', s * 2.15, 2, 0, [Math.PI / 2, 0, 0]); } } },
  foot: { l: 14, p: 9, f(V) { V.boite(13.8, 0.06, 8.8, '#5fae52'); for (let i = 0; i < 7; i += 2) V.boite(13.8 / 7, 0.02, 8.8, '#6fbe5e', -6.9 + (i + 0.5) * 13.8 / 7, 0.06); const L = (w, p, x, z) => V.boite(w, 0.02, p, '#ffffff', x, 0.085, z); L(13, 0.1, 0, 4.1); L(13, 0.1, 0, -4.1); L(0.1, 8.2, 0, 0); for (const s of [-1, 1]) { L(0.1, 8.2, s * 6.5, 0); L(0.1, 4.2, s * 4.6, 0); L(1.9, 0.1, s * 5.55, 2.1); L(1.9, 0.1, s * 5.55, -2.1); for (const z of [-1.2, 1.2]) V.boite(0.09, 1.3, 0.09, '#ffffff', s * 6.55, 0.06, z); V.boite(0.09, 0.09, 2.5, '#ffffff', s * 6.55, 1.3); } V.ajoute(new THREE.TorusGeometry(1.2, 0.05, 4, 28), '#ffffff', 0, 0.1, 0, [Math.PI / 2, 0, 0]).boule(0.18, '#ffffff', 1.4, 0.26, 0.7); } },
  fontaine: { l: 4.4, p: 4.4, f(V) { V.cyl(2.2, 2.2, 0.1, '#d9cbb2', 0, 0, 0, 28).cyl(1.6, 1.7, 0.5, '#cfc8bb', 0, 0.05, 0, 24).cyl(1.4, 1.4, 0.04, '#58bfe0', 0, 0.54, 0, 24).cyl(0.2, 0.3, 1.1, '#cfc8bb', 0, 0.5, 0, 12).cyl(0.75, 0.3, 0.2, '#cfc8bb', 0, 1.5, 0, 18).cyl(0.62, 0.62, 0.03, '#8fdcf2', 0, 1.69, 0, 18).cone(0.14, 0.7, '#dff6ff', 0, 1.65, 0, 8); } },
  kiosque: { l: 4, p: 4, f(V) { V.cyl(1.9, 1.95, 0.35, '#d9cbb2', 0, 0, 0, 8); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; V.cyl(0.07, 0.07, 1.9, '#f5f3ec', Math.cos(a) * 1.65, 0.35, Math.sin(a) * 1.65, 6); } V.cone(2.2, 1.1, '#3f7f79', 0, 2.25, 0, 8).boule(0.14, '#e0b23a', 0, 3.4, 0); } },
  bennes: { l: 4.4, p: 2.2, f(V) { for (const [x, c] of [[-1.1, '#3aa868'], [1.1, '#f28b3c']]) { V.boite(1.8, 0.95, 1.5, c, x, 0.15).boite(1.95, 0.1, 1.65, '#4b5260', x, 1.05); V.boule(0.45, '#8f6a43', x - 0.3, 1.1, 0).boule(0.35, '#9aa0aa', x + 0.4, 1.12, 0.2); } } },
  bornes: { l: 3.2, p: 1.2, f(V) { for (const x of [-0.9, 0.9]) V.boite(0.5, 1.3, 0.35, '#ffffff', x).boite(0.4, 0.4, 0.02, '#2f7df6', x, 0.75, 0.18).boite(0.52, 0.12, 0.37, '#3aa868', x, 1.3); } },
  abribus: { l: 4, p: 1.8, f(V) { V.boite(3.8, 0.12, 1.6, '#3b4452', 0, 2.2).vitre(3.6, 1.7, 0.06, 0, 0.4, -0.65); for (const x of [-1.75, 1.75]) V.boite(0.1, 2.2, 0.1, '#3b4452', x, 0, -0.65).boite(0.1, 2.2, 0.1, '#3b4452', x, 0, 0.6); V.boite(2.2, 0.1, 0.45, '#b9854f', 0, 0.5, -0.35).boite(0.08, 1.4, 1, '#f3c33c', 1.75, 0.6, 0); } }
};
export const TYPES_HABILLAGE = { toit: Object.keys(TOIT), sol: Object.keys(SOL), facade: ['auvent', 'croix', 'horloge', 'drapeauFr', 'bandes'] };

// ---------- Outils de mesure (rayons lancés sur le bâtiment) ----------
const grilles = new WeakMap();
export const cibles = (b) => { const l = []; b.objet.traverse((o) => { if (o.isMesh && !o.userData.id) { let p = o, ok = true; while (p && p !== b.objet) { if (p === b.objet.userData.enseigne) ok = false; p = p.parent; } if (ok && o.material && !o.material.transparent) l.push(o); } }); return l; };
export const tirer = (l, x, y, z, dx, dy, dz) => { let g = grilles.get(l); if (!g) grilles.set(l, (g = new Rayons(l))); return g.tirer(x, y, z, dx, dy, dz); };

// Toit plat : altitude la plus fréquente et cases libres.
function lireToit(b, l, bb) {
  const pas = 0.5, C = new Map(), n = {};
  for (let i = 0; bb.min.x + i * pas <= bb.max.x; i++) for (let j = 0; bb.min.z + j * pas <= bb.max.z; j++) {
    const h = tirer(l, bb.min.x + i * pas, 90, bb.min.z + j * pas, 0, -1, 0); if (!h) continue;
    const y = Math.round(h.point.y * 5) / 5; C.set(i + ',' + j, { i, j, y, vrai: h.point.y }); if (y > 3) n[y] = (n[y] || 0) + 1;
  }
  const y = +Object.keys(n).sort((u, v) => n[v] - n[u])[0]; if (!Number.isFinite(y) || n[y] < 25) return null;
  const libre = new Set([...C.values()].filter((c) => c.y === y).map((c) => c.i + ',' + c.j));
  return { y: [...C.values()].find((c) => c.y === y).vrai, pas, bb, libre, pris: [] };
}
function caseToit(T, r, r0) {
  const k = Math.ceil(r / T.pas), ok = [];
  for (const c of T.libre) {
    const [i, j] = c.split(',').map(Number); let bon = true;
    for (let a = -k; a <= k && bon; a++) for (let d = -k; d <= k; d++) if (!T.libre.has((i + a) + ',' + (j + d))) { bon = false; break; }
    const x = T.bb.min.x + i * T.pas, z = T.bb.min.z + j * T.pas;
    if (bon && !T.pris.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + r)) ok.push({ x, z });
  }
  if (!ok.length) return null; const c = ok[Math.floor(r0 * ok.length)]; T.pris.push({ ...c, r }); return c;
}

// Fenêtres sur les pans de mur aveugles des quatre côtés (la ville peut tourner).
function fenetres(V, l, bb, cadre) {
  let n = 0; const c = bb.getCenter(new THREE.Vector3());
  for (const face of ['x', 'z']) for (const S of [1, -1]) {
    const u0 = face === 'x' ? bb.min.z : bb.min.x, u1 = face === 'x' ? bb.max.z : bb.max.x, loin = (S > 0 ? (face === 'x' ? bb.max.x : bb.max.z) : (face === 'x' ? bb.min.x : bb.min.z)) + 6 * S;
    const tir = (u, y) => { const h = face === 'x' ? tirer(l, loin, y, u, -S, 0, 0) : tirer(l, u, y, loin, 0, 0, -S); return h ? h.distance : null; };
    const nu = Math.max(1, Math.floor((u1 - u0 - 1.2) / 2.3)), du = (u1 - u0) / nu;
    for (let y = bb.min.y + 2.1; y < bb.max.y - 1.5; y += 2.7) for (let i = 0; i < nu; i++) {
      const u = u0 + (i + 0.5) * du, d = tir(u, y); if (d == null || d > 6 + 3) continue;
      if ([[-0.8, -0.95], [0.8, -0.95], [-0.8, 0.95], [0.8, 0.95], [0, 0.95], [0, -0.95], [0.8, 0], [-0.8, 0]].some(([a, h]) => { const e = tir(u + a, y + h); return e == null || Math.abs(e - d) > 0.04; })) continue;
      const p = loin - d * S, ry = (face === 'x' ? Math.PI / 2 : 0) + (S < 0 ? Math.PI : 0);
      V.place(face === 'x' ? p : u, y, face === 'x' ? u : p, ry);
      V.boite(1.36, 1.56, 0.14, cadre, 0, -0.78, 0).vitre(1.08, 1.28, 0.1, 0, -0.64, 0.05).boite(0.07, 1.28, 0.12, cadre, 0, -0.64, 0.06).boite(1.56, 0.12, 0.34, cadre, 0, -0.9, 0.1); n++;
    }
  }
  return n;
}

// Éléments accrochés au milieu de la façade (côté porte).
function facade(V, type, b, l, bb) {
  const r = ((b.def.rot || 0) * Math.PI) / 180, sx = Math.sin(r), cz = Math.cos(r), p = b.objet.position, H = bb.max.y - bb.min.y, larg = b.taille.x;
  const mur = (y, u = 0) => { const x = p.x + sx * 25 + cz * u, z = p.z + cz * 25 - sx * u; const h = tirer(l, x, y, z, -sx, 0, -cz); return h ? 25 - h.distance : b.taille.z / 2; };
  const poser = (y, sortie = 0, u = 0) => { const d = mur(y, u) + sortie; V.place(p.x + sx * d + cz * u, y, p.z + cz * d - sx * u, r); };
  if (type === 'auvent') { poser(bb.min.y + 2.75); const L = Math.min(larg * 0.8, 6), n = Math.round(L / 0.5); for (let i = 0; i < n; i++) V.boite(L / n, 0.08, 1.5, i % 2 ? '#ffffff' : (b.def.couleurAuvent || '#e4574c'), -L / 2 + (i + 0.5) * (L / n), 0, 0.68, [0.32, 0, 0]); }
  if (type === 'croix') { poser(bb.min.y + H * 0.62, 0.1); const c = b.def.couleurCroix || '#e23b3b'; V.boite(2.3, 2.3, 0.14, '#ffffff', 0, -1.15).boite(0.6, 1.8, 0.2, c, 0, -0.9, 0.04).boite(1.8, 0.6, 0.2, c, 0, -0.3, 0.04); }
  if (type === 'horloge') { const y = bb.max.y - 3; poser(y, 0.1); V.boite(2.7, 2.5, 0.3, '#f2e8d5', 0, -1.1).ajoute(new THREE.CylinderGeometry(1.75, 1.75, 0.34, 3), '#8b6a5a', 0, 1.9, 0, [Math.PI / 2, 0, 0]); V.ajoute(new THREE.CylinderGeometry(0.88, 0.88, 0.12, 24), '#ffffff', 0, 0.12, 0.2, [Math.PI / 2, 0, 0]).ajoute(new THREE.TorusGeometry(0.9, 0.08, 6, 24), '#c79a3b', 0, 0.12, 0.26); V.boite(0.09, 0.6, 0.06, '#2f343d', 0, 0.12, 0.3).boite(0.45, 0.09, 0.06, '#2f343d', 0.2, 0.08, 0.3); }
  if (type === 'drapeauFr') for (const u of [-larg * 0.3, larg * 0.3]) { poser(bb.min.y + 3.4, 0, u); V.ajoute(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), '#cfd4db', 0, 0.45, 0.55, [0.85, 0, 0]); ['#2648a8', '#ffffff', '#e23b3b'].forEach((c, i) => V.boite(0.05, 0.85, 0.36, c, 0, 0.2, 0.45 + i * 0.36)); }
  if (type === 'bandes') { const C = ['#e4574c', '#f28b3c', '#f3c33c', '#3aa868', '#2f7df6', '#8a63d2']; const L = Math.min(larg * 0.75, 5.4); C.forEach((c, i) => { const u = -L / 2 + (i + 0.5) * (L / 6); poser(bb.min.y + 3, 0.06, u); V.boite(L / 6 - 0.12, 0.5, 0.12, c, 0, -0.2); }); }
}

// Place libre au sol, au plus près du bâtiment, d'abord des côtés visibles.
function placeSol(b, l, p, occupe, borne) {
  const cx = b.def.x, cz = b.def.z, r = ((b.def.rot || 0) * Math.PI) / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)), dx = (c * b.taille.x + s * b.taille.z) / 2, dz = (s * b.taille.x + c * b.taille.z) / 2;
  const front = { x: Math.round(Math.sin(r)), z: Math.round(Math.cos(r)) };
  const ok = (x, z, w, d) => x - w / 2 > borne.x0 && x + w / 2 < borne.x1 && z - d / 2 > borne.z0 && z + d / 2 < borne.z1 && !occupe.some((o) => x + w / 2 > o.x0 && x - w / 2 < o.x1 && z + d / 2 > o.z0 && z - d / 2 < o.z1);
  for (let e = 1.2; e < 6.5; e += 0.8) for (const [nx, nz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const w = nx ? p : l, d = nx ? l : p, L = nx ? dz : dx;
    for (const u of [0, 0.5, -0.5, 1, -1].map((k) => k * L)) {
      if (nx === front.x && nz === front.z && Math.abs(u) < l / 2 + 1.2) continue; // laisser la porte libre
      const x = cx + nx * (dx + e + w / 2) + (nz ? u : 0), z = cz + nz * (dz + e + d / 2) + (nx ? u : 0);
      if (ok(x, z, w, d)) return { x, z, ry: nx ? Math.PI / 2 : 0, w, d };
    }
  }
  return null;
}

// Habille tous les bâtiments de la ville. À appeler avant le décor : les arbres évitent ce qui est posé.
export function habiller(ville, seulement = null, limites = null) {
  const H = ville.v.habillage || {}, bord = ville.v.taille / 2 - 1.5, W = 1.0;
  const obstacles = ville.occupe.filter((o) => !['dalle', 'beton', 'pave'].includes(o.lot));
  for (const c of ville.v.pietons.chemins) for (let i = 1; i < c.length; i++) { const [a, z] = [c[i - 1], c[i]]; obstacles.push({ x0: Math.min(a[0], z[0]) - W, x1: Math.max(a[0], z[0]) + W, z0: Math.min(a[1], z[1]) - W, z1: Math.max(a[1], z[1]) + W }); }
  for (const o of ville.v.decor.objets) obstacles.push({ x0: o.x - 1.6, x1: o.x + 1.6, z0: o.z - 1.6, z1: o.z + 1.6 });
  for (const al of ville.v.decor.alignements) { const n = Math.max(1, Math.round(Math.hypot(al.a[0] - al.de[0], al.a[1] - al.de[1]) / 1.5)); for (let k = 0; k <= n; k++) { const x = al.de[0] + (al.a[0] - al.de[0]) * k / n, z = al.de[1] + (al.a[1] - al.de[1]) * k / n; obstacles.push({ x0: x - 1, x1: x + 1, z0: z - 1, z1: z + 1 }); } }
  const pris = (x, z, w, d) => { const o = { x0: x - w / 2 - 0.4, x1: x + w / 2 + 0.4, z0: z - d / 2 - 0.4, z1: z + d / 2 + 0.4 }; obstacles.push(o); ville.occupe.push(o); };
  let g = 7; const alea = () => { g = (g * 16807) % 2147483647; return g / 2147483647; };
  ville.groupe.updateMatrixWorld(true);
  for (const [id, b] of seulement || ville.batiments) {
    if (!b.def.modele) continue; const h = b.def.habillage || H[id] || {}, commun = /^(commercial|industrial)/.test(b.def.modele);
    if (!commun && !H[id] && !b.def.habillage) continue;
    b.objet.updateMatrixWorld(true);
    const l = cibles(b), bb = new THREE.Box3(); for (const o of l) bb.expandByObject(o);
    const V = new Volume();
    if (commun && !/chimney|tank|tower/.test(b.def.modele)) fenetres(V, l, bb, h.cadre || '#f4efe6');
    if ((h.toit || []).length) {
      const T = lireToit(b, l, bb);
      if (T) { T.pris.push({ x: b.def.x, z: b.def.z, r: h.toit.includes('helico') ? 0 : 0.7 }); for (const t of h.toit) { const D = TOIT[t], c = D && caseToit(T, D.r, alea()); if (c) { V.place(c.x, T.y, c.z, 0); D.f(V); } } b.toit = T; }
    }
    for (const f of h.facade || []) facade(V, f, b, l, bb);
    const q = b.def.quartier && (ville.v.quartiers || []).find((x) => x.id === b.def.quartier), borne = limites || (q ? { x0: q.plaque.x0 + 1.5, x1: q.plaque.x1 - 1.5, z0: q.plaque.z0 + 1.5, z1: q.plaque.z1 - 1.5 } : { x0: -bord, x1: bord, z0: -bord, z1: bord });
    for (const s of h.sol || []) { const D = SOL[s], c = D && placeSol(b, D.l, D.p, obstacles, borne); if (c) { V.place(c.x, 0.2, c.z, c.ry); D.f(V); pris(c.x, c.z, c.w, c.d); } }
    const o = V.fin(); if (!o.children.length) continue;
    o.applyMatrix4(b.objet.matrixWorld.clone().invert()); b.objet.add(o); b.habillage = o;
  }
  if (seulement) return;
  // Mobilier de rue : posé seulement là où il y a la place.
  const V = new Volume();
  for (const [type, x, z, rot] of ville.v.mobilier || []) { const D = SOL[type]; if (!D) continue; const t = Math.abs(rot || 0) % 180 === 90, w = t ? D.p : D.l, d = t ? D.l : D.p; if (obstacles.some((o) => x + w / 2 > o.x0 && x - w / 2 < o.x1 && z + d / 2 > o.z0 && z - d / 2 < o.z1)) continue; V.place(x, 0.12, z, ((rot || 0) * Math.PI) / 180); D.f(V); pris(x, z, w, d); }
  if (!V.vide) ville.groupe.add(V.fin());
}

// Passages piétons aux carrefours, en une seule pièce.
export function passages(cellules, tuile, y) {
  const cles = new Set(cellules.map(([i, j]) => i + ',' + j)), V = new Volume(), D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const [i, j] of cellules) {
    const v = D.filter(([a, b]) => cles.has((i + a) + ',' + (j + b))); if (v.length < 3) continue;
    for (const [a, b] of v) { const x = (i + a * 0.66) * tuile, z = (j + b * 0.66) * tuile; for (let k = -3; k <= 3; k++) V.boite(a ? 1.7 : 0.36, 0.02, a ? 0.36 : 1.7, '#fbfaf6', x + (b ? k * 0.68 : 0), y, z + (a ? k * 0.68 : 0)); }
  }
  const g = V.fin(); g.children.forEach((m) => (m.castShadow = false)); return g;
}

// Massif de fleurs d'un client fidèle : une seule pièce au lieu d'une fleur par modèle.
export function massif(L, n) {
  const V = new Volume(), k = Math.max(4, Math.round(L / 0.42));
  const rang = (z, y) => { for (let i = 0; i < k; i++) { const x = -L / 2 + (i + 0.5) * (L / k); V.boule(0.24, i % 2 ? '#4c9a4e' : '#5cab57', x, y, z, 6).boule(0.15, PLANTE[(i * 3 + n) % 4], x + 0.05, y + 0.24, z + 0.08, 6); } };
  V.boite(L + 0.3, 0.26, 0.8, '#d6c7b0').boite(L + 0.1, 0.08, 0.6, '#5b4634', 0, 0.2); rang(0, 0.36);
  if (n >= 2) for (const s of [-1, 1]) V.cyl(0.32, 0.26, 0.5, '#b9764f', s * (L / 2 + 0.6), 0, 0).boule(0.5, '#3f8f45', s * (L / 2 + 0.6), 0.85, 0).boule(0.34, '#4fa354', s * (L / 2 + 0.6), 1.4, 0);
  if (n >= 3) { V.boite(L + 0.3, 0.18, 0.7, '#d6c7b0', 0, 0, 0.75); rang(0.75, 0.26); }
  return V.fin();
}

// ---------- Véhicules : phares, feux, ombre au sol, et matériel des Bleus ----------
const cacheAuto = new Map();
function lampes(t) {
  const k = [t.x, t.y, t.z].map((v) => v.toFixed(2)).join();
  if (!cacheAuto.has(k)) { const f = (z) => mergeGeometries([-1, 1].map((s) => { const g = new THREE.BoxGeometry(t.x * 0.17, 0.15, 0.08); g.translate(s * t.x * 0.33, Math.min(0.72, t.y * 0.4), z); return g; })); cacheAuto.set(k, [f(t.z / 2 - 0.01), f(-t.z / 2 + 0.01)]); }
  return cacheAuto.get(k);
}
export function detaillerVehicule(pivot, ombre, equipe) {
  const t = pivot.userData.taille, [av, ar] = lampes(t);
  pivot.add(new THREE.Mesh(av, PHARE), new THREE.Mesh(ar, FEU));
  if (ombre) pivot.add(ombre);
  if (equipe === 'bleus') { // coffre de toit, mât de prélèvement et logo : on reconnaît la société de loin
    const p = pivot.position.clone(), ry = pivot.rotation.y; pivot.position.set(0, 0, 0); pivot.rotation.y = 0; pivot.updateMatrixWorld(true);
    const l = []; pivot.traverse((o) => { if (o.isMesh && o.material !== PHARE && o.material !== FEU && !o.material.transparent) l.push(o); });
    const haut = tirer(l, 0, 30, 0, 0, -1, 0), y = haut ? haut.point.y : t.y;
    const V = new Volume(); V.boite(t.x * 0.8, 0.07, 0.08, '#3b4452', 0, y, -0.45).boite(t.x * 0.8, 0.07, 0.08, '#3b4452', 0, y, 0.45); V.boite(t.x * 0.42, 0.26, 1.3, '#ffffff', -t.x * 0.14, y + 0.07).boite(t.x * 0.43, 0.09, 1.32, '#2f7df6', -t.x * 0.14, y + 0.16); V.couche(0.06, 1.7, '#f3c33c', t.x * 0.2, y + 0.14, 0, 'z', 8).couche(0.06, 1.7, '#cfd4db', t.x * 0.31, y + 0.14, 0, 'z', 8);
    pivot.add(V.fin());
    const poserLogo = (x, yy, z, e, rx, r) => { const m = new THREE.Mesh(PLAN, LOGO); m.position.set(x, yy, z); m.rotation.set(rx, r, 0); m.scale.setScalar(e); m.raycast = () => {}; pivot.add(m); };
    poserLogo(-t.x * 0.14, y + 0.345, 0, t.x * 0.4, -Math.PI / 2, 0);
    for (const s of [-1, 1]) { const c = tirer(l, s * 10, t.y * 0.4, 0, -s, 0, 0); if (c) poserLogo(c.point.x + s * 0.02, t.y * 0.4, 0, t.y * 0.42, 0, s * Math.PI / 2); }
    pivot.position.copy(p); pivot.rotation.y = ry;
  }
  return pivot;
}
