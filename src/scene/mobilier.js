// Meubles de la déco (reglages.mobilier) : modèles du pack, petits montages (objet posé sur une table) et pièces dessinées ici.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as A from './assets.js';
import { construireElement, TYPES_TERRASSE } from './terrasse.js';
import { construireCadeau } from './monde.js';

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
const VERRE = new THREE.MeshStandardMaterial({ color: '#8fd4f2', roughness: 0.1, transparent: true, opacity: 0.45 });
export class Pate {
  constructor() { this.l = []; }
  met(g, c) { const r = g.index ? g.toNonIndexed() : g; r.deleteAttribute('uv'); const k = new THREE.Color(c), n = r.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); r.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.l.push(r); return this; }
  boite(w, h, p, c, x = 0, y = 0, z = 0, ry = 0) { const g = new THREE.BoxGeometry(w, h, p); if (ry) g.rotateY(ry); g.translate(x, y + h / 2, z); return this.met(g, c); }
  cyl(r1, r2, h, c, x = 0, y = 0, z = 0, axe) { const g = new THREE.CylinderGeometry(r1, r2, h, 18); if (axe === 'x') g.rotateZ(Math.PI / 2); if (axe === 'z') g.rotateX(Math.PI / 2); g.translate(x, axe ? y : y + h / 2, z); return this.met(g, c); }
  boule(r, c, x, y, z, e = [1, 1, 1], n = 16) { const g = new THREE.SphereGeometry(r, n, Math.round(n * 0.75)); g.scale(...e); g.translate(x, y, z); return this.met(g, c); }
  tore(r, t, c, x, y, z, rx = 0, ry = 0, arc = Math.PI * 2) { const g = new THREE.TorusGeometry(r, t, 8, 24, arc); g.rotateX(rx); g.rotateY(ry); g.translate(x, y, z); return this.met(g, c); }
  fin() { const g = new THREE.Group(); if (!this.l.length) return g; const m = new THREE.Mesh(mergeGeometries(this.l), MAT); m.castShadow = m.receiveShadow = true; g.add(m); return g; }
}
const FAITS = {
  sapin() { const P = new Pate().cyl(0.26, 0.2, 0.32, '#c2263f').cyl(0.06, 0.08, 0.3, '#6b4d3a', 0, 0.3); for (let i = 0; i < 4; i++) { const r = 0.56 - i * 0.12, y = 0.5 + i * 0.32, g = new THREE.ConeGeometry(r, 0.52, 12); g.translate(0, y + 0.26, 0); P.met(g, i % 2 ? '#2f7d46' : '#37894f'); for (let k = 0; k < 5; k++) P.boule(0.055, ['#ffd84a', '#e0463c', '#5ad1ff', '#ffffff'][(k + i) % 4], Math.cos(k * 1.257 + i) * r * 0.88, y + 0.07, Math.sin(k * 1.257 + i) * r * 0.88, [1, 1, 1], 7); } return P.boule(0.1, '#ffd84a', 0, 2.02, 0).fin(); },
  confettis() { const P = new Pate().boite(0.7, 0.4, 0.6, '#7a4bbf').cyl(0.2, 0.2, 0.12, '#2c3036', -0.38, 0.22, 0, 'x').cyl(0.2, 0.2, 0.12, '#2c3036', 0.38, 0.22, 0, 'x'); const g = new THREE.CylinderGeometry(0.24, 0.18, 0.9, 16); g.rotateX(0.7); g.translate(0, 0.75, 0.2); P.met(g, '#ffce2e'); for (let i = 0; i < 16; i++) P.boite(0.09, 0.02, 0.06, ['#ff6b5e', '#3fcf6a', '#2F7DF6', '#ffce2e'][i % 4], Math.cos(i * 2.4) * (0.2 + i * 0.025), 1.2 + (i * 7 % 10) * 0.06, 0.6 + Math.sin(i * 2.4) * 0.3, i); return P.fin(); },
  transat() { const P = new Pate(); for (let i = 0; i < 6; i++) P.boite(0.72, 0.05, 0.16, i % 2 ? '#ffffff' : '#2F7DF6', 0, 0.38, 0.6 - i * 0.17); for (let i = 0; i < 5; i++) P.boite(0.72, 0.16, 0.05, i % 2 ? '#2F7DF6' : '#ffffff', 0, 0.42 + i * 0.15, -0.36 - i * 0.09); for (const s of [-1, 1]) P.boite(0.06, 0.4, 0.06, '#a8693c', s * 0.36, 0, 0.6).boite(0.06, 0.4, 0.06, '#a8693c', s * 0.36, 0, -0.3).boite(0.06, 0.06, 1.1, '#a8693c', s * 0.36, 0.35, 0.15); return P.fin(); },
  citrouille() { const P = new Pate(); for (let i = 0; i < 8; i++) { const a = i * 0.785; P.boule(0.36, i % 2 ? '#f0822e' : '#e5741f', Math.cos(a) * 0.24, 0.35, Math.sin(a) * 0.24, [0.75, 1, 0.75], 12); } P.cyl(0.05, 0.08, 0.22, '#4f7a3a', 0, 0.66); for (const s of [-1, 1]) P.boule(0.075, '#ffe27a', s * 0.16, 0.45, 0.49, [1, 1, 0.5], 8); for (let i = -2; i <= 2; i++) P.boule(0.045, '#ffe27a', i * 0.085, 0.24 + Math.abs(i) * 0.03, 0.5, [1, 1, 0.5], 7); return P.fin(); },
  aquarium() {
    const P = new Pate().boite(1.5, 0.72, 0.6, '#35506e').boite(1.56, 0.06, 0.66, '#22364d', 0, 0.72).boite(0.02, 0.6, 0.02, '#22364d', 0, 0.06, 0.31).boite(1.4, 0.1, 0.5, '#e8d6a4', 0, 0.79).boite(1.5, 0.08, 0.6, '#22364d', 0, 1.46);
    for (const [x, h, z] of [[-0.55, 0.42, -0.1], [-0.45, 0.3, 0.05], [0.5, 0.36, -0.12], [0.58, 0.24, 0.06]]) P.boite(0.06, h, 0.05, '#3f9d5a', x, 0.87, z, 0.5);
    P.boule(0.12, '#8a8f98', 0.1, 0.92, 0, [1.4, 0.8, 1]);
    for (const [x, y, z, c, s] of [[-0.2, 1.16, 0.08, '#f0822e', 1], [0.28, 1.28, -0.04, '#ffce2e', -1], [0.02, 1.05, 0.14, '#e0463c', 1], [-0.4, 1.33, -0.06, '#f0822e', -1]]) { P.boule(0.075, c, x, y, z, [1.35, 0.9, 0.5]); P.boite(0.07, 0.1, 0.02, c, x - s * 0.12, y - 0.05, z, 0.3); }
    const g = P.fin(), v = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.68, 0.54), VERRE); v.position.y = 1.12; g.add(v); return g;
  },
  babyfoot() {
    const P = new Pate().boite(1.9, 0.34, 1.05, '#7d4a2a', 0, 0.72).boite(1.72, 0.02, 0.86, '#3d9b56', 0, 1.05).boite(0.02, 0.022, 0.86, '#eef6ef', 0, 1.052);
    for (const x of [-0.82, 0.82]) for (const z of [-0.4, 0.4]) P.boite(0.13, 0.74, 0.13, '#5e3820', x, 0, z);
    for (const s of [-1, 1]) P.boite(1.9, 0.12, 0.09, '#8f5732', 0, 1.02, s * 0.49).boite(0.09, 0.12, 1.05, '#8f5732', s * 0.92, 1.02, 0);
    [-0.68, -0.42, -0.14, 0.14, 0.42, 0.68].forEach((x, i) => { P.cyl(0.022, 0.022, 1.6, '#c9ced6', x, 1.2, 0, 'z').cyl(0.045, 0.045, 0.16, '#22262d', x, 1.2, (i % 2 ? 1 : -1) * 0.82, 'z'); for (const z of i % 3 ? [-0.26, 0, 0.26] : [-0.14, 0.14]) P.boite(0.06, 0.22, 0.09, i % 2 ? '#2F7DF6' : '#f2b51e', x, 1.07, z).boule(0.05, '#f0c9a2', x, 1.32, z); });
    return P.boule(0.035, '#ffffff', 0.05, 1.1, 0.12).fin();
  },
  arcade() {
    return new Pate().boite(0.8, 0.95, 0.75, '#27408b').boite(0.8, 0.95, 0.42, '#27408b', 0, 0.95, -0.165).boite(0.8, 0.3, 0.6, '#1f3270', 0, 1.8, -0.08).boite(0.7, 0.2, 0.02, '#ffce2e', 0, 1.86, 0.225).boite(0.64, 0.52, 0.03, '#0f1626', 0, 1.18, 0.05).boite(0.54, 0.42, 0.02, '#4be3c1', 0, 1.23, 0.066)
      .boite(0.1, 0.1, 0.02, '#ff5a7a', -0.12, 1.3, 0.08).boite(0.1, 0.1, 0.02, '#ffce2e', 0.12, 1.42, 0.08).boite(0.3, 0.05, 0.02, '#ffffff', 0, 1.26, 0.08).boite(0.78, 0.08, 0.4, '#3a56b0', 0, 0.93, 0.2)
      .cyl(0.02, 0.02, 0.14, '#c9ced6', -0.2, 1.0, 0.24).boule(0.055, '#e0463c', -0.2, 1.17, 0.24).cyl(0.045, 0.045, 0.04, '#ffce2e', 0.08, 1.0, 0.26).cyl(0.045, 0.045, 0.04, '#3fcf6a', 0.22, 1.0, 0.2).boite(0.2, 0.28, 0.02, '#c9ced6', 0, 0.3, 0.38).fin();
  },
  chat() {
    const P = new Pate().cyl(0.46, 0.4, 0.2, '#b98a58').cyl(0.38, 0.38, 0.03, '#7fa6e0', 0, 0.18); P.tore(0.44, 0.06, '#a3743f', 0, 0.2, 0, Math.PI / 2);
    P.boule(0.27, '#e8964a', 0.02, 0.32, -0.02, [1.15, 0.62, 1]).boule(0.15, '#e8964a', -0.2, 0.38, 0.17, [1.05, 0.9, 1]).boule(0.07, '#fdf1e0', -0.24, 0.34, 0.29, [1.2, 0.8, 0.8]).tore(0.27, 0.045, '#d97f33', 0.04, 0.27, 0.02, Math.PI / 2, 0, 3.6);
    for (const x of [-0.29, -0.12]) { const g = new THREE.ConeGeometry(0.055, 0.11, 4); g.translate(x, 0.54, 0.15); P.met(g, '#d97f33'); }
    for (const x of [-0.26, -0.15]) P.boite(0.05, 0.012, 0.012, '#4a2f1b', x, 0.4, 0.315);
    for (const z of [-0.14, 0, 0.12]) P.boite(0.03, 0.02, 0.2, '#c96f28', z + 0.06, 0.475, -0.04); return P.fin();
  },
  cactus() {
    const P = new Pate().cyl(0.34, 0.26, 0.42, '#c8673f').cyl(0.3, 0.3, 0.03, '#5b3a22', 0, 0.41).cyl(0.19, 0.19, 1.2, '#4b9b5b', 0, 0.42).boule(0.19, '#4b9b5b', 0, 1.62, 0);
    for (const [s, y] of [[-1, 0.95], [1, 1.15]]) P.cyl(0.1, 0.1, 0.26, '#58ab68', s * 0.28, y, 0, 'x').boule(0.1, '#58ab68', s * 0.41, y, 0).cyl(0.1, 0.1, 0.38, '#58ab68', s * 0.41, y).boule(0.1, '#58ab68', s * 0.41, y + 0.38, 0);
    return P.boule(0.07, '#ff7fa8', 0.03, 1.82, 0.03).boule(0.05, '#ff7fa8', 0.42, 1.65, 0.03).fin();
  },
  distributeur() {
    const P = new Pate().boite(0.95, 1.95, 0.72, '#2F7DF6').boite(0.6, 1.3, 0.02, '#12213d', -0.12, 0.52, 0.362).boite(0.8, 0.22, 0.02, '#ffffff', 0, 1.7, 0.365).boite(0.46, 0.2, 0.03, '#0c1526', -0.12, 0.18, 0.36).boite(0.13, 0.3, 0.02, '#c9d6ea', 0.33, 1.12, 0.365).boite(0.09, 0.06, 0.02, '#3fcf6a', 0.33, 1.32, 0.375);
    const C = ['#ffce2e', '#e0463c', '#3fcf6a', '#f0822e', '#ffffff', '#8f7be8']; for (let l = 0; l < 4; l++) { P.boite(0.56, 0.02, 0.03, '#8fa3bf', -0.12, 0.6 + l * 0.3, 0.375); for (let i = 0; i < 4; i++) P.boite(0.09, 0.17, 0.03, C[(i + l * 2) % 6], -0.33 + i * 0.14, 0.62 + l * 0.3, 0.378); } return P.fin();
  },
  trophees() {
    const P = new Pate().boite(1.2, 0.5, 0.5, '#7d5232').boite(1.2, 1.35, 0.06, '#a77a50', 0, 0.5, -0.22); for (const s of [-1, 1]) P.boite(0.06, 1.35, 0.5, '#7d5232', s * 0.57, 0.5, 0); P.boite(1.2, 0.07, 0.5, '#7d5232', 0, 1.85).boite(1.1, 0.04, 0.44, '#8f6340', 0, 1.14).boite(0.03, 0.4, 0.02, '#5e3820', 0, 0.05, 0.255);
    const coupe = (x, y, k, c) => { const g = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.13, 0.05], [0.04, 0.08], [0.04, 0.17], [0.13, 0.24], [0.16, 0.4], [0, 0.4]].map(([a, b]) => new THREE.Vector2(a * k, b * k)), 18); g.translate(x, y, 0.02); P.met(g, c); };
    coupe(-0.32, 1.18, 1.2, '#f5b700'); coupe(0.08, 1.18, 1, '#d5dae1'); coupe(0.38, 1.18, 0.85, '#c98b4b'); coupe(0.25, 0.5, 1.25, '#f5b700'); P.boite(0.34, 0.42, 0.03, '#fffaf0', -0.26, 0.56, 0, 0.25).boite(0.2, 0.05, 0.01, '#c9a23a', -0.24, 0.78, 0.03, 0.25); return P.fin();
  },
  buste() {
    const P = new Pate().boite(0.7, 0.12, 0.7, '#dfe3e8').boite(0.56, 0.85, 0.56, '#f1f3f6', 0, 0.12).boite(0.68, 0.08, 0.68, '#dfe3e8', 0, 0.97).boite(0.3, 0.12, 0.02, '#c9a23a', 0, 0.55, 0.285), O = '#d9a62e';
    P.boule(0.27, O, 0, 1.16, 0, [1.15, 0.7, 0.75]).cyl(0.1, 0.12, 0.16, O, 0, 1.26).boule(0.23, O, 0, 1.55, 0, [0.95, 1.08, 0.95]).boule(0.24, '#b98a1f', 0, 1.66, -0.04, [1, 0.7, 1]).boule(0.05, O, 0, 1.52, 0.23).boite(0.2, 0.045, 0.05, '#b98a1f', 0, 1.42, 0.2);
    for (const s of [-1, 1]) P.tore(0.07, 0.014, '#6b4e10', s * 0.085, 1.57, 0.215); return P.boite(0.05, 0.015, 0.015, '#6b4e10', 0, 1.57, 0.225).fin();
  }
};

export const modelesMeubles = (liste) => [...new Set(liste.flatMap((M) => [M.modele, M.dessus]).filter(Boolean))].map((n) => A.chemin('furniture', n));
const matieres = new Map();
function pack(nom, I) {
  const o = A.copie(A.chemin('furniture', nom)), C = I.couleursMeubles || {}; o.scale.setScalar(I.echelleMeubles || 2.1);
  const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()); o.position.set(-c.x, -b.min.y, -c.z);
  o.traverse((m) => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; const n = m.material && m.material.name; if (n && C[n]) { if (!matieres.has(n)) { const x = m.material.clone(); x.color.set(C[n]); x.roughness = n.startsWith('metal') ? 0.45 : 0.8; matieres.set(n, x); } m.material = matieres.get(n); } });
  return { o, h: b.max.y - b.min.y };
}
// Un meuble centré sur son empreinte, posé au sol. null si un modèle n'est pas encore chargé.
export function construireMeuble(M, I) {
  if (M.fait && M.fait.startsWith('terrasse:')) return construireElement(M.fait.slice(9));
  if (M.fait) return FAITS[M.fait]();
  if (!modelesMeubles([M]).every((u) => A.estCharge(u))) return null;
  const g = new THREE.Group(), b = pack(M.modele, I); g.add(b.o); if (M.dessus) { const d = pack(M.dessus, I), p = new THREE.Group(); p.add(d.o); p.position.y = b.h; g.add(p); } return g;
}
for (const id of ['vitrine_poussieres', 'peluche_geante', 'coupe_france', 'fantome_manoir']) FAITS[id] = () => construireCadeau(id);
export const FABRIQUES = [...Object.keys(FAITS), ...TYPES_TERRASSE.map((t) => 'terrasse:' + t)];
