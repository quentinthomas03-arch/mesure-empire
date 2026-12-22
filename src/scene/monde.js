// 1.0 : poussières, mascottes, météo et nuage de l'alerte, dessinés en volumes simples (data/monde.json).
import * as THREE from 'three';
import { Pate } from './mobilier.js';

const NOIR = '#1d2433', ROSE = '#ff9fb0', T = Math.PI * 2;
const cone = (P, r, h, c, x, y, z, rx = 0, rz = 0, n = 10) => { const g = new THREE.ConeGeometry(r, h, n); g.translate(0, h / 2, 0); g.rotateX(rx); g.rotateZ(rz); g.translate(x, y, z); P.met(g, c); };
const tasser = (P, n0, f) => { for (const g of P.l.slice(n0)) f(g); };

// ---------- Poussières : un corps, des yeux, un accessoire ; pieds en y = 0, regard vers +z ----------
const CORPS = {
  rond(P, a, b) { P.boule(0.56, a, 0, 0.66, 0, [1, 0.96, 0.94], 26).boule(0.3, b, 0, 0.36, 0.06, [1.35, 0.7, 1.3], 18); return { y: 0.74, z: 0.5, e: 0.2, haut: 1.18 }; },
  cube(P, a, b) { P.boite(0.98, 0.9, 0.86, a, 0, 0.16, 0).boite(1.02, 0.16, 0.9, b, 0, 0.14, 0); for (const [x, y] of [[-0.3, 0.92], [0.36, 0.5]]) P.boite(0.16, 0.05, 0.02, b, x, y, 0.43); return { y: 0.7, z: 0.42, e: 0.21, haut: 1.06, plat: true }; },
  nuage(P, a, b) { P.boule(0.44, a, 0, 0.62, 0.06, [1, 1, 1], 22); for (const [x, y, z, r] of [[-0.42, 0.5, 0, 0.32], [0.42, 0.5, 0, 0.32], [-0.24, 0.9, -0.04, 0.32], [0.26, 0.86, -0.04, 0.29], [0, 0.46, -0.24, 0.36]]) P.boule(r, a, x, y, z, [1, 1, 1], 18); P.boule(0.34, b, 0, 0.28, 0, [1.7, 0.5, 1.1], 18); return { y: 0.66, z: 0.47, e: 0.17, haut: 1.16 }; },
  fantome(P, a, b) { P.boule(0.5, a, 0, 0.82, 0, [1, 1, 0.9], 24); const g = new THREE.CylinderGeometry(0.5, 0.58, 0.6, 24, 1); g.scale(1, 1, 0.9); g.translate(0, 0.52, 0); P.met(g, a); for (let i = 0; i < 9; i++) P.boule(0.17, i % 2 ? b : a, Math.cos(i / 9 * T) * 0.46, 0.2, Math.sin(i / 9 * T) * 0.4, [1, 1, 1], 10); for (const s of [-1, 1]) P.boule(0.14, a, s * 0.58, 0.62, 0.08, [1.2, 0.8, 0.8], 12); return { y: 0.84, z: 0.42, e: 0.19, haut: 1.3 }; },
  goutte(P, a, b) { P.boule(0.52, a, 0, 0.56, 0, [1, 0.96, 0.92], 24); cone(P, 0.4, 0.72, a, 0, 0.78, 0, 0, 0, 24); P.boule(0.075, b, 0.02, 1.5, 0).boule(0.3, b, 0, 0.28, 0.05, [1.35, 0.6, 1.25], 18); return { y: 0.62, z: 0.46, e: 0.19, haut: 1.32, pointe: true }; },
  pique(P, a, b) { P.boule(0.46, a, 0, 0.64, 0, [1, 1, 0.94], 22); for (let i = 0; i < 11; i++) { const t = i / 11 * T; cone(P, 0.15, 0.36, i % 2 ? b : a, -Math.sin(t) * 0.4, 0.64 + Math.cos(t) * 0.4, -0.06, 0, t, 8); } return { y: 0.7, z: 0.42, e: 0.18, haut: 1.24 }; },
  cristal(P, a, b) { const c = (r, h, k, x, z, rz, col) => { const n = P.l.length, g = new THREE.CylinderGeometry(r * 0.86, r, h, 6); g.translate(0, h / 2, 0); const t = new THREE.ConeGeometry(r * 0.86, k, 6); t.translate(0, h + k / 2, 0); P.met(g, col).met(t, col); tasser(P, n, (q) => { q.rotateY(Math.PI / 6); q.rotateZ(rz); q.translate(x, 0.12, z); }); }; c(0.26, 0.42, 0.34, -0.42, -0.1, 0.35, b); c(0.24, 0.34, 0.3, 0.44, -0.06, -0.38, b); c(0.5, 0.66, 0.46, 0, 0, 0, a); return { y: 0.6, z: 0.43, e: 0.19, haut: 1.12, pointe: true }; }
};
const EXTRAS = {
  feuille: (P, F) => { P.cyl(0.03, 0.04, 0.2, '#6b4d3a', 0, F.haut - 0.04).boule(0.16, '#5fae4c', 0.15, F.haut + 0.18, 0, [1.3, 0.35, 0.7], 12); },
  toque: (P, F) => { P.cyl(0.26, 0.26, 0.22, '#ffffff', 0, F.haut - 0.12); for (const [x, z] of [[-0.16, 0], [0.16, 0], [0, 0.14], [0, -0.14]]) P.boule(0.2, '#ffffff', x, F.haut + 0.2, z, [1, 0.85, 1], 12); },
  casquette: (P, F) => { P.boule(0.36, '#2F7DF6', 0, F.haut - 0.1, -0.02, [1.05, 0.72, 1], 18).boite(0.44, 0.05, 0.34, '#1f5fd0', 0, F.haut - 0.12, 0.42).boule(0.05, '#fff', 0, F.haut + 0.17, 0); },
  bonnet: (P, F) => { P.boule(0.36, '#e0463c', 0, F.haut - 0.12, -0.02, [1, 0.95, 1], 18).tore(0.34, 0.09, '#fff', 0, F.haut - 0.12, 0, Math.PI / 2).boule(0.12, '#fff', 0, F.haut + 0.26, 0); },
  chapeau: (P, F) => { P.cyl(0.44, 0.44, 0.05, '#2c3036', 0, F.haut - 0.12).cyl(0.27, 0.25, 0.42, '#2c3036', 0, F.haut - 0.1).cyl(0.275, 0.265, 0.09, '#e0463c', 0, F.haut - 0.06); },
  casque: (P, F) => { P.tore(0.56, 0.055, '#2c3036', 0, 0.68, 0, 0, 0, Math.PI); for (const s of [-1, 1]) P.cyl(0.19, 0.19, 0.16, '#ffce2e', s * 0.54, 0.62, 0, 'x'); },
  ailes: (P) => { for (const s of [-1, 1]) for (let i = 0; i < 3; i++) P.boule(0.2 - i * 0.03, '#ffffff', s * (0.56 + i * 0.13), 0.66 + i * 0.13, -0.16, [1.3, 0.55, 0.4], 12); },
  fleur: (P, F) => { for (let i = 0; i < 6; i++) P.boule(0.11, '#ffffff', Math.cos(i / 6 * T) * 0.14 + 0.2, F.haut - 0.02 + Math.sin(i / 6 * T) * 0.14, 0.24, [1, 1, 0.5], 10); P.boule(0.09, '#ff8a3d', 0.2, F.haut - 0.02, 0.3); },
  lunettes: (P, F) => { for (const s of [-1, 1]) P.boite(0.3, 0.2, 0.07, NOIR, s * 0.19, F.y - 0.06, F.z + 0.05).boite(0.1, 0.035, 0.02, '#ffffff', s * 0.19 - 0.05, F.y + 0.06, F.z + 0.09); P.boite(0.14, 0.045, 0.05, NOIR, 0, F.y + 0.05, F.z + 0.06); },
  antenne: (P, F) => { for (const s of [-1, 1]) P.cyl(0.022, 0.022, 0.3, NOIR, s * 0.14, F.haut - 0.06).boule(0.075, '#ffffff', s * 0.14, F.haut + 0.28, 0); },
  couronne: (P, F) => { P.cyl(0.36, 0.34, 0.16, '#ffce2e', 0, F.haut - 0.02); for (let i = 0; i < 6; i++) { const a = i / 6 * T; cone(P, 0.09, 0.2, '#ffce2e', Math.cos(a) * 0.3, F.haut + 0.12, Math.sin(a) * 0.3); P.boule(0.045, '#e0463c', Math.cos(a) * 0.3, F.haut + 0.33, Math.sin(a) * 0.3); } },
  aureole: (P, F) => { P.tore(0.34, 0.05, '#ffd84a', 0, F.haut + 0.2, 0, Math.PI / 2 - 0.15); }
};
export function construirePoussiere(E, doree = false) {
  const P = new Pate(), a = doree ? '#ffcf3a' : E.c1, b = doree ? '#e09a00' : E.c2, F = CORPS[E.corps](P, a, b), e = F.e, z = F.z, y = F.y;
  for (const s of [-1, 1]) {
    P.boule(0.13, b, s * 0.24, 0.08, 0.08, [1, 0.62, 1.35], 12);
    if (E.dort) P.tore(0.085, 0.022, NOIR, s * e, y + 0.02, z + 0.04, Math.PI, 0, Math.PI);
    else if (E.extra !== 'lunettes') P.boule(0.135, '#ffffff', s * e, y, z, [1, 1.12, 0.55], 16).boule(0.078, NOIR, s * e * 0.94, y - 0.005, z + 0.055, [1, 1.15, 0.6], 14).boule(0.027, '#ffffff', s * e * 0.94 + 0.03, y + 0.04, z + 0.1, [1, 1, 0.6], 8);
    P.boule(0.07, ROSE, s * (e + 0.15), y - 0.15, z - (F.plat ? 0 : 0.05), [1.2, 0.7, 0.35], 10);
  }
  if (E.dort || E.id === 'boucan' || E.id === 'pollenou') P.boule(0.07, '#8e2f45', 0, y - 0.19, z + 0.02, [1, E.id === 'boucan' ? 1.5 : 1.1, 0.5], 12); else P.tore(0.085, 0.02, NOIR, 0, y - 0.13, z + 0.035, Math.PI, 0, Math.PI);
  if (EXTRAS[E.extra]) EXTRAS[E.extra](P, F); return P.fin();
}

// ---------- Mascottes : assises, regard vers +z ----------
const BETES = {
  chat(P) { const c = '#f0a04b', d = '#d67f2a', w = '#fff3e0';
    P.boule(0.34, c, 0, 0.36, -0.06, [0.95, 1.1, 1], 20).boule(0.22, w, 0, 0.36, 0.14, [0.9, 1.2, 0.7], 16).boule(0.31, c, 0, 0.88, 0.06, [1.12, 0.95, 0.95], 22).boule(0.15, w, 0, 0.8, 0.28, [1.1, 0.7, 0.7], 14);
    for (const s of [-1, 1]) { cone(P, 0.12, 0.22, c, s * 0.2, 1.06, 0.04, 0, -s * 0.25); cone(P, 0.065, 0.13, ROSE, s * 0.2, 1.08, 0.09, 0, -s * 0.25); P.boule(0.06, '#2f7d46', s * 0.13, 0.92, 0.32, [1, 1.15, 0.5]).boule(0.034, NOIR, s * 0.13, 0.92, 0.35, [0.7, 1.3, 0.5]).cyl(0.075, 0.085, 0.34, c, s * 0.14, 0, 0.2).boule(0.09, w, s * 0.14, 0.06, 0.25, [1, 0.7, 1.2]); for (const k of [0, 1]) P.boite(0.22, 0.012, 0.012, '#ffffff', s * 0.3, 0.78 + k * 0.05, 0.3); }
    P.boule(0.035, '#d9576b', 0, 0.84, 0.39); for (const x of [-0.09, 0, 0.09]) P.boite(0.035, 0.02, 0.16, d, x, 1.15, 0.06); for (let i = 0; i < 7; i++) P.boule(0.075, i > 4 ? w : c, 0.34 + Math.sin(i * 0.42) * 0.14, 0.1 + i * 0.09, -0.24 + i * 0.01); },
  chien(P) { const c = '#b9814d', d = '#7a4c28', w = '#fbeedd';
    P.boule(0.36, c, 0, 0.38, -0.08, [0.95, 1.12, 1], 20).boule(0.24, w, 0, 0.4, 0.12, [0.9, 1.2, 0.75], 16).boule(0.32, c, 0, 0.94, 0.05, [1.05, 0.98, 0.95], 22).boule(0.17, w, 0, 0.84, 0.32, [1.05, 0.75, 1], 16).boule(0.065, NOIR, 0, 0.9, 0.48, [1.2, 0.8, 0.8]).boule(0.07, '#e8667b', 0.03, 0.72, 0.42, [0.8, 1.2, 0.4]);
    for (const s of [-1, 1]) { P.boule(0.15, d, s * 0.33, 0.88, 0.02, [0.5, 1.5, 0.8], 14).boule(0.055, NOIR, s * 0.13, 1.0, 0.33, [1, 1.1, 0.5]).boule(0.018, '#fff', s * 0.13 + 0.02, 1.03, 0.36).cyl(0.085, 0.095, 0.36, c, s * 0.16, 0, 0.18).boule(0.105, w, s * 0.16, 0.07, 0.25, [1, 0.7, 1.25]); }
    P.tore(0.25, 0.04, '#e0463c', 0, 0.68, 0.02, Math.PI / 2).boule(0.055, '#ffce2e', 0, 0.62, 0.27); for (let i = 0; i < 5; i++) P.boule(0.07, i > 3 ? w : c, 0.05 + i * 0.06, 0.2 + i * 0.1, -0.42 - i * 0.01); },
  chevre(P) { const w = '#f4f1ea', d = '#b8a88f';
    P.boule(0.34, w, 0, 0.62, -0.12, [0.95, 0.92, 1.45], 20).boule(0.22, w, 0, 0.98, 0.3, [0.9, 1.25, 0.9], 16).boule(0.2, w, 0, 1.2, 0.46, [0.95, 0.9, 1.25], 18).boule(0.12, '#e9d9c4', 0, 1.13, 0.66, [1, 0.8, 0.8], 14);
    for (const s of [-1, 1]) { P.boule(0.1, d, s * 0.25, 1.22, 0.38, [1.4, 0.45, 0.7], 12).boule(0.045, NOIR, s * 0.15, 1.26, 0.6, [0.6, 1, 0.8]).boule(0.018, NOIR, s * 0.05, 1.14, 0.755); cone(P, 0.055, 0.36, '#8a7a5f', s * 0.09, 1.34, 0.38, -0.55, -s * 0.15); for (const z of [-0.44, 0.2]) P.cyl(0.065, 0.06, 0.4, w, s * 0.17, 0.06, z).cyl(0.065, 0.07, 0.08, '#4b4036', s * 0.17, 0, z); }
    cone(P, 0.06, 0.22, d, 0, 1.06, 0.62, Math.PI); P.boule(0.08, w, 0, 0.82, -0.62, [1, 1.3, 1]).tore(0.19, 0.03, '#2F7DF6', 0, 0.96, 0.3, Math.PI / 2 + 0.4).boule(0.06, '#ffce2e', 0, 0.86, 0.5); },
  canard(P) { const j = '#ffd84a', d = '#f0b400', o = '#ff8a2a';
    P.boule(0.36, j, 0, 0.42, -0.04, [1, 0.88, 1.25], 22).boule(0.27, j, 0, 0.92, 0.2, [1, 1, 1], 22).boule(0.13, o, 0, 0.86, 0.46, [1.2, 0.42, 1.1], 16).boule(0.11, '#e0701a', 0, 0.81, 0.44, [1.05, 0.35, 1], 14);
    for (const s of [-1, 1]) { P.boule(0.2, d, s * 0.34, 0.46, -0.08, [0.4, 0.75, 1.35], 16).boule(0.05, NOIR, s * 0.13, 0.99, 0.415, [1, 1.15, 0.6]).boule(0.017, '#fff', s * 0.13 + 0.02, 1.02, 0.45).boule(0.12, o, s * 0.16, 0.05, 0.1, [1, 0.35, 1.4], 12); }
    cone(P, 0.14, 0.26, j, 0, 0.5, -0.4, -1.1); cone(P, 0.05, 0.16, d, 0, 1.15, 0.16, -0.5); P.tore(0.21, 0.035, '#2F7DF6', 0, 0.7, 0.12, Math.PI / 2 - 0.2); }
};
export function construireMascotte(id) { const P = new Pate(); (BETES[id] || BETES.chat)(P); return P.fin(); }

// ---------- Cadeaux de la collection et coupe de la finale ----------
export function construireCadeau(id, especes) {
  if (id === 'fantome_manoir') { const g = construirePoussiere({ corps: 'goutte', c1: '#ffffff', c2: '#dfe6f4', extra: 'chapeau' }); g.scale.setScalar(1.05); return g; }
  if (id === 'peluche_geante') { const g = construirePoussiere(especes ? especes.find((e) => e.id === 'dodo') : { corps: 'rond', c1: '#a9b7ff', c2: '#7585e0', extra: 'bonnet', dort: true }); g.scale.setScalar(1.35); return g; }
  if (id === 'coupe_france') { const P = new Pate().boite(0.7, 0.16, 0.7, '#2c3036').boite(0.54, 0.34, 0.54, '#1f2937', 0, 0.16).boite(0.36, 0.14, 0.02, '#ffce2e', 0, 0.26, 0.275).cyl(0.09, 0.16, 0.2, '#e0a518', 0, 0.5).cyl(0.36, 0.13, 0.52, '#ffce2e', 0, 0.68).cyl(0.4, 0.37, 0.07, '#fff0a8', 0, 1.18); for (const s of [-1, 1]) P.tore(0.17, 0.035, '#e0a518', s * 0.38, 0.95, 0); for (const [i, c] of ['#2F7DF6', '#ffffff', '#e0463c'].entries()) P.boite(0.09, 0.3, 0.012, c, -0.09 + i * 0.09, 0.78, 0.31); return P.fin(); }
  const g = new Pate().boite(1.5, 0.5, 0.6, '#7a5236').boite(1.6, 0.07, 0.7, '#5f3e27', 0, 0.5).boite(1.44, 0.03, 0.5, '#e8f1fb', 0, 1.0).boite(1.5, 0.07, 0.6, '#5f3e27', 0, 1.5).boite(0.05, 0.96, 0.05, '#5f3e27', -0.72, 0.56, 0.26).boite(0.05, 0.96, 0.05, '#5f3e27', 0.72, 0.56, 0.26).boite(1.5, 0.96, 0.04, '#dbe9fb', 0, 0.56, -0.28).fin();
  const L = [['rond', '#7fd3e8', '#3fa9c6', 'casquette'], ['pique', '#ff8a5c', '#e0592c', 'casque'], ['goutte', '#b48af0', '#8a5ad6'], ['nuage', '#ffffff', '#d6e0ec', 'chapeau'], ['cube', '#ff5d5d', '#c9202c', 'couronne'], ['cristal', '#cfd8e6', '#9fb0c8']];
  L.forEach(([corps, c1, c2, extra], i) => { const o = construirePoussiere({ corps, c1, c2, extra }); o.scale.setScalar(0.27); o.position.set(-0.46 + (i % 3) * 0.46, i < 3 ? 0.58 : 1.03, 0.03); g.add(o); }); return g;
}

// ---------- Météo : pluie, feuilles au vent ----------
export function creerPluie(n = 950) {
  const a = new Float32Array(n * 6), p = []; for (let i = 0; i < n; i++) p.push([Math.random() * 130 - 65, Math.random() * 48, Math.random() * 130 - 65, 42 + Math.random() * 16]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const o = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#eaf4ff', transparent: true, opacity: 0.8, depthWrite: false })); o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 5;
  o.userData.animer = (dt, t, c) => { p.forEach((q, i) => { q[1] -= dt * q[3]; if (q[1] < 0) q[1] += 48; const k = i * 6; a[k] = q[0]; a[k + 1] = q[1]; a[k + 2] = q[2]; a[k + 3] = q[0] - 0.22; a[k + 4] = q[1] + 2.4; a[k + 5] = q[2]; }); g.attributes.position.needsUpdate = true; if (c) o.position.set(c.x, 0, c.z); }; return o;
}
export function creerFeuilles(n = 90) {
  const g = new THREE.PlaneGeometry(0.55, 0.32), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), n), q = new THREE.Object3D(), L = []; const C = ['#d98b3a', '#7fae4a', '#e8c14a', '#b5562f'];
  for (let i = 0; i < n; i++) { L.push([Math.random() * 130 - 65, 1 + Math.random() * 16, Math.random() * 130 - 65, 13 + Math.random() * 12]); m.setColorAt(i, new THREE.Color(C[i % 4])); } m.frustumCulled = false; m.raycast = () => {};
  m.userData.animer = (dt, t, c) => { L.forEach((p, i) => { p[0] += dt * p[3]; if (p[0] > 65) p[0] -= 130; q.position.set(p[0], p[1] + Math.sin(t * 2 + i) * 1.2, p[2] + Math.sin(t * 1.3 + i * 2) * 1.5); q.rotation.set(t * 3 + i, t * 2 + i * 2, t * 4); q.updateMatrix(); m.setMatrixAt(i, q.matrix); }); m.instanceMatrix.needsUpdate = true; if (c) m.position.set(c.x, 0, c.z); }; return m;
}

// ---------- Grande alerte : le nuage et le dôme de protection ----------
export function construireNuage(couleur) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: couleur, roughness: 1, transparent: true, opacity: 0.86, emissive: couleur, emissiveIntensity: 0.22 }), geo = new THREE.SphereGeometry(1, 18, 14), B = [];
  for (const [x, y, z, r] of [[0, 0, 0, 3.6], [-3.6, -0.5, 0.6, 2.7], [3.5, -0.4, -0.4, 2.8], [-1.6, 1.8, -0.8, 2.5], [1.8, 1.7, 0.6, 2.4], [0.4, -0.9, 2.6, 2.4], [-0.6, -0.8, -2.7, 2.4], [5.6, -1.1, 0.8, 1.7], [-5.6, -1.1, -0.6, 1.6]]) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.setScalar(r); o.castShadow = true; g.add(o); B.push([o, r]); }
  const P = new Pate(); for (const s of [-1, 1]) P.boule(0.62, '#ffffff', s * 1.25, 0.7, 3.3, [1, 1.1, 0.5]).boule(0.34, NOIR, s * 1.15, 0.6, 3.65, [1, 1.1, 0.5]).boite(1.3, 0.24, 0.2, NOIR, s * 1.2, 1.45, 3.5); P.tore(0.5, 0.11, NOIR, 0, -0.75, 3.55, 0, 0, Math.PI); const v = P.fin(); v.rotation.y = Math.PI / 4; v.scale.setScalar(1.25); v.position.set(1.7, 0.9, 1.7); g.add(v);
  g.userData.animer = (t) => { B.forEach(([o, r], i) => o.scale.setScalar(r * (1 + Math.sin(t * 2.2 + i * 1.7) * 0.055))); }; return g;
}
export function construireDome(r) {
  const g = new THREE.Group(), o = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 14, 0, T, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8fd0ff', transparent: true, opacity: 0.5, roughness: 0.15, emissive: '#2F7DF6', emissiveIntensity: 0.35, depthWrite: false, side: THREE.DoubleSide })); o.renderOrder = 4;
  const a = new THREE.Mesh(new THREE.TorusGeometry(r, 0.16, 8, 40), new THREE.MeshBasicMaterial({ color: '#2F7DF6' })); a.rotation.x = Math.PI / 2; a.position.y = 0.2; g.add(o, a); return g;
}
export const vider = (g) => { g.removeFromParent(); g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); } }); };
