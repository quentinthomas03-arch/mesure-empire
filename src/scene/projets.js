// 1.7 : le grand chantier de la ville (ville.json, embellie.projet), les décors de fête (embellie.fete) et les capteurs de l'enquête.
import * as THREE from 'three';
import { Pate } from './mobilier.js';

const VERRE = new THREE.MeshStandardMaterial({ color: '#bfe8e2', transparent: true, opacity: 0.38, roughness: 0.15, metalness: 0.1, depthWrite: false });
const LUEUR = new THREE.MeshBasicMaterial({ vertexColors: true });
const cone = (P, r, h, c, x, y, z, n = 18) => { const g = new THREE.ConeGeometry(r, h, n); g.translate(x, y + h / 2, z); return P.met(g, c); };
const fanion = (P, x0, z0, x1, z1, y, C) => { const n = Math.max(3, Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.7)); for (let i = 1; i < n; i++) { const k = i / n, g = new THREE.ConeGeometry(0.24, 0.55, 3); g.rotateX(Math.PI); g.translate(x0 + (x1 - x0) * k, y - Math.sin(k * Math.PI) * 0.55, z0 + (z1 - z0) * k); P.met(g, C[i % C.length]); } };
// Petites lumières toujours allumées (guirlandes).
const lumieres = (L) => { const P = new Pate(); for (const [x, y, z, c, r = 0.13] of L) P.boule(r, c, x, y, z, [1, 1, 1], 6); const g = P.fin(); g.traverse((o) => { if (o.isMesh) { o.material = LUEUR; o.castShadow = false; } }); return g; };

const PROJETS = {
  stade(P) {
    P.boite(7.4, 0.1, 5, '#5fae57', 0, 0.08).boite(0.08, 0.02, 4.6, '#ffffff', 0, 0.18).boite(7, 0.02, 0.08, '#ffffff', 0, 0.18, 2.3).boite(7, 0.02, 0.08, '#ffffff', 0, 0.18, -2.3).tore(0.8, 0.04, '#ffffff', 0, 0.19, 0, Math.PI / 2);
    for (const s of [-1, 1]) { P.boite(0.08, 0.02, 4.6, '#ffffff', s * 3.5, 0.18).boite(0.07, 0.9, 0.07, '#ffffff', s * 3.5, 0.18, -0.8).boite(0.07, 0.9, 0.07, '#ffffff', s * 3.5, 0.18, 0.8).boite(0.07, 0.07, 1.66, '#ffffff', s * 3.5, 1.05); }
    for (let i = 0; i < 3; i++) P.boite(7.2, 0.45, 0.75, '#cfd6df', 0, 0.1 + i * 0.45, -3 - i * 0.75).boite(7, 0.2, 0.42, i % 2 ? '#ffffff' : '#2F7DF6', 0, 0.55 + i * 0.45, -3.05 - i * 0.75);
    P.boite(7.4, 0.14, 2.6, '#2F7DF6', 0, 3.5, -4).boite(0.14, 3.5, 0.14, '#e9edf2', -3.5, 0, -4.9).boite(0.14, 3.5, 0.14, '#e9edf2', 3.5, 0, -4.9).boite(0.14, 3.5, 0.14, '#e9edf2', 0, 0, -4.9);
    for (const [x, z] of [[-4, 2.9], [4, 2.9]]) P.cyl(0.1, 0.13, 5.2, '#e9edf2', x, 0, z).boite(1.2, 0.7, 0.14, '#fff7d6', x, 5, z, -Math.sign(x) * 0.5);
  },
  serre(P, g) {
    P.boite(7.6, 0.5, 5, '#d8cdb8').boite(7.2, 0.1, 4.6, '#6b4a2e', 0, 0.45);
    for (const [x, z, h] of [[-2.4, -0.6, 2.6], [0.4, 0.7, 3.2], [2.3, -0.7, 2.3]]) { P.cyl(0.1, 0.15, h, '#9a7146', x, 0.5, z); for (let i = 0; i < 6; i++) { const a = i * 1.047, f = new THREE.ConeGeometry(0.22, 1.5, 4); f.rotateZ(-1.9); f.translate(0.65, 0, 0); f.rotateY(a); f.translate(x, 0.5 + h, z); P.met(f, i % 2 ? '#3f9d5a' : '#55b36b'); } }
    for (let i = 0; i < 12; i++) P.boule(0.36, ['#4f9b4a', '#e2435d', '#63b058', '#ffce2e'][i % 4], -3 + (i % 6) * 1.2, 0.72, i < 6 ? 1.7 : -1.75, [1, 0.8, 1], 8);
    for (let i = 0; i < 6; i++) { const x = -3.7 + i * 1.48; const a = new THREE.TorusGeometry(2.4, 0.06, 6, 20, Math.PI); a.rotateY(Math.PI / 2); a.scale(1, 1.25, 1); a.translate(x, 0.6, 0); P.met(a, '#f4f6f9'); }
    for (const y of [0.6, 2.6, 3.6]) { const z = Math.sqrt(Math.max(0, 1 - ((y - 0.6) / 3) ** 2)) * 2.4; P.boite(7.4, 0.07, 0.07, '#f4f6f9', 0, y, z); if (z > 0.1) P.boite(7.4, 0.07, 0.07, '#f4f6f9', 0, y, -z); }
    P.boite(1.2, 1.9, 0.14, '#2F7DF6', 0, 0.5, 2.42); const v = new THREE.CylinderGeometry(2.38, 2.38, 7.4, 24, 1, true, 0, Math.PI); v.rotateZ(Math.PI / 2); v.scale(1, 1.25, 1); v.translate(0, 0.6, 0); g.add(new THREE.Mesh(v, VERRE));
  },
  theatre(P) {
    P.boite(5.6, 0.7, 2.6, '#a8693c', 0, 0, -2.6).boite(5.4, 0.06, 2.4, '#c98f5c', 0, 0.7, -2.6).boite(5.6, 3.4, 0.2, '#7b2436', 0, 0.7, -3.8);
    for (let i = 0; i < 9; i++) P.cyl(0.2, 0.24, 3.2, i % 2 ? '#c2263f' : '#a51f35', -2.5 + i * 0.62, 0.75, -3.6);
    for (const s of [-1, 1]) P.cyl(0.16, 0.18, 4.4, '#f4f6f9', s * 2.9, 0, -1.4).cyl(0.16, 0.18, 4.4, '#f4f6f9', s * 2.9, 0, -3.8); const t = new THREE.CylinderGeometry(3.3, 3.3, 3, 20, 1, false, 0, Math.PI); t.rotateZ(Math.PI / 2); t.rotateY(Math.PI / 2); t.scale(1, 0.4, 1); t.translate(0, 4.2, -2.6); P.met(t, '#f7f3ea');
    for (let r = 0; r < 4; r++) for (let i = -4; i <= 4; i++) { const a = i * (0.24 - r * 0.012), R = 3 + r * 0.95; P.boite(0.82, 0.35 + r * 0.32, 0.8, r % 2 ? '#dfe4ea' : '#cfd6df', Math.sin(a) * R, 0, -2.4 + Math.cos(a) * R, a).boite(0.6, 0.07, 0.4, '#2F7DF6', Math.sin(a) * R, 0.35 + r * 0.32, -2.4 + Math.cos(a) * R, a); }
  }
};
const grue = (P, x, z) => { P.boite(1, 0.4, 1, '#8f98a5', x, 0, z).boite(0.45, 8, 0.45, '#ffc629', x, 0.3, z).boite(6.4, 0.35, 0.35, '#ffc629', x + 1.9, 8, z).boite(0.8, 0.8, 0.7, '#5b6472', x - 1.4, 7.5, z).boite(0.8, 0.75, 0.7, '#ffffff', x + 0.4, 7.2, z + 0.3).boite(0.05, 3.4, 0.05, '#39424f', x + 4.2, 4.6, z).boite(1.1, 0.3, 0.6, '#c98f5c', x + 4.2, 4.3, z); };
const cloture = (P) => { for (let i = 0; i < 6; i++) for (const s of [-1, 1]) P.boite(1.3, 0.75, 0.08, i % 2 ? '#ffffff' : '#ff8a3d', -3.6 + i * 1.44, 0.1, s * 4.3).boite(0.08, 0.75, 1.3, i % 2 ? '#ffffff' : '#ff8a3d', s * 4.4, 0.1, -3.6 + i * 1.44); };

export function construireProjet(id, etape, qualite = 0) { // etape 0 : terrain ; 1 : fondations ; 2 : structure ; 3 : fini
  const g = new THREE.Group(), P = new Pate();
  if (etape < 3) {
    P.boite(8.6, 0.08, 8.4, '#b08a5a'); cloture(P); grue(P, -3.2, -2.8);
    P.boule(0.9, '#8a6238', 2.8, 0.15, 3, [1.3, 0.7, 1], 8).boite(1.4, 0.6, 0.9, '#cfd6df', -2.6, 0.08, 3.2).boite(1.1, 0.5, 0.8, '#a8693c', -1.1, 0.08, 3.3);
    if (etape >= 1) { P.boite(6.4, 0.45, 4.2, '#cdd3da', 0.6, 0.08, 0); for (let i = 0; i < 4; i++) for (const z of [-1.8, 1.8]) P.cyl(0.05, 0.05, 0.9, '#8a5a34', -2 + i * 1.75, 0.5, z); }
    if (etape >= 2) { for (let i = 0; i < 4; i++) for (const z of [-1.8, 1.8]) P.boite(0.3, 3, 0.3, '#e6eaef', -2 + i * 1.75, 0.5, z); for (const z of [-1.8, 1.8]) P.boite(5.6, 0.28, 0.32, '#e6eaef', 0.62, 3.4, z); for (let i = 0; i < 4; i++) P.boite(0.3, 0.28, 3.9, '#e6eaef', -2 + i * 1.75, 3.4, 0); P.boite(5.6, 0.1, 0.9, '#c98f5c', 0.6, 1.9, 2.5); for (const x of [-2, 0.6, 3.2]) P.cyl(0.05, 0.05, 3.2, '#ffc629', x, 0.1, 2.9); }
  } else {
    P.boite(9, 0.08, 9, '#e3d9c2'); PROJETS[id](P, g);
    if (qualite >= 1) for (const [x, z] of [[-4.1, 4], [4.1, 4], [-4.1, -1.4], [4.1, -1.4]]) P.boite(1, 0.45, 1, '#c98a5b', x, 0.08, z).boule(0.5, '#4f9b4a', x, 0.75, z, [1, 0.8, 1], 9).boule(0.18, '#ff7fb0', x + 0.2, 1.05, z + 0.15, [1, 1, 1], 6).boule(0.18, '#ffce2e', x - 0.2, 1.03, z, [1, 1, 1], 6);
    if (qualite >= 2) { for (const x of [-4.3, 4.3]) P.cyl(0.08, 0.1, 5, '#e9edf2', x, 0, 4.3); fanion(P, -4.3, 4.3, 4.3, 4.3, 4.9, ['#2F7DF6', '#ffce2e', '#ff6b5e', '#ffffff']); }
    if (qualite >= 3) P.boite(1.2, 1.1, 1.2, '#e6eaef', 3, 0.08, 4).cyl(0.35, 0.16, 0.7, '#f5b700', 3, 1.35, 4).cyl(0.09, 0.09, 0.25, '#f5b700', 3, 1.15, 4);
  }
  g.add(P.fin()); return g;
}

// ---------- Fêtes ----------
const chalet = (P, x, z, r, c) => { const p = new Pate(); p.boite(2, 1.1, 1.3, '#a8693c').boite(2.1, 0.12, 0.5, '#d9a066', 0, 1.05, 0.62).boite(0.1, 1.1, 0.1, '#7d5232', -0.95, 1.1, 0.55).boite(0.1, 1.1, 0.1, '#7d5232', 0.95, 1.1, 0.55).boite(2, 1.1, 0.1, '#8f5732', 0, 1.1, -0.6); for (const s of [-1, 1]) { const t = new THREE.BoxGeometry(2.4, 0.12, 1.1); t.rotateX(s * 0.62); t.translate(0, 2.5, s * 0.42); p.met(t, c); } for (let i = 0; i < 4; i++) p.boule(0.14, ['#e0463c', '#f5c33b', '#3fcf6a', '#ffffff'][i], -0.7 + i * 0.46, 1.3, 0.62, [1, 1, 1], 7); for (const g of p.l) { g.rotateY(r); g.translate(x, 0, z); P.l.push(g); } };
const FETES = {
  noel(g) {
    const P = new Pate(), L = [], C = ['#ffd84a', '#ff5a4a', '#5ad1ff', '#ffffff', '#7dff9a']; P.cyl(1.1, 1.2, 0.5, '#c2263f').cyl(0.28, 0.32, 0.8, '#6b4d3a', 0, 0.4);
    for (let i = 0; i < 5; i++) { const r = 2.3 - i * 0.42, y = 1 + i * 1.12; cone(P, r, 1.8, i % 2 ? '#2f7d46' : '#37894f', 0, y, 0, 14); for (let k = 0; k < 9 - i; k++) { const a = k * 6.283 / (9 - i) + i * 0.5; L.push([Math.cos(a) * r * 0.9, y + 0.16, Math.sin(a) * r * 0.9, C[(k + i) % 5], 0.15]); } }
    L.push([0, 7.5, 0, '#ffd84a', 0.42]); chalet(P, -4, 0.8, 0.9, '#c2263f'); chalet(P, 0.6, -3.4, 0.1, '#2f7d46'); chalet(P, 3.9, 0.4, -0.7, '#c2263f');
    for (const [x, z, c] of [[-1.7, 1.6, '#e0463c'], [1.8, 1.7, '#2F7DF6'], [0.3, 2.3, '#3fae5a']]) P.boite(0.75, 0.6, 0.75, c, x, 0, z, 0.4).boite(0.78, 0.62, 0.16, '#ffe9a8', x, 0, z, 0.4);
    g.add(P.fin(), lumieres(L));
  },
  carnaval(g) {
    const P = new Pate(); P.boite(3.8, 0.7, 2.2, '#7a4bbf', 0, 0.5).boite(4, 0.18, 2.4, '#ffce2e', 0, 1.15); for (const x of [-1.2, 1.2]) for (const z of [-1, 1]) P.cyl(0.42, 0.42, 0.25, '#2c3036', x, 0.42, z, 'z');
    P.boule(1.35, '#ffd9b0', 0, 2.6, 0).boule(0.3, '#e0463c', 0, 2.55, 1.35).boule(0.17, '#22262d', -0.45, 3, 1.14).boule(0.17, '#22262d', 0.45, 3, 1.14).tore(0.55, 0.1, '#e0463c', 0, 2.3, 1.12, 0, 0, -Math.PI); cone(P, 0.95, 1.9, '#2F7DF6', 0, 3.6, 0).boule(0.25, '#ffce2e', 0, 5.6, 0);
    for (const s of [-1, 1]) P.boule(0.6, '#ff6b5e', s * 1.4, 2.9, -0.1, [1, 1, 1], 10).cyl(0.07, 0.09, 4.4, '#f4f6f9', s * 4, 0, 2.4); fanion(P, -4, 2.4, 4, 2.4, 4.3, ['#ffce2e', '#7a4bbf', '#3fcf6a', '#ff6b5e', '#2F7DF6']);
    const r = [...Array(70).keys()].map((i) => (i * 97 % 101) / 101); r.forEach((v, i) => P.boite(0.2, 0.03, 0.14, ['#ffce2e', '#7a4bbf', '#3fcf6a', '#ff6b5e', '#2F7DF6'][i % 5], Math.cos(i * 2.4) * (1.5 + v * 4), 0.02, Math.sin(i * 2.4) * (1.5 + v * 3), i)); g.add(P.fin());
  },
  ete(g) {
    const P = new Pate(); P.cyl(2.5, 2.6, 0.8, '#2F7DF6', -1.4).cyl(2.35, 2.35, 0.06, '#7fe0f0', -1.4, 0.76).tore(0.5, 0.17, '#ff6b5e', -2, 0.9, 0.5, Math.PI / 2).boule(0.36, '#ffce2e', -0.6, 1.1, -0.7, [1, 1, 1], 12);
    for (const [x, z, c] of [[2.4, 1.5, '#ff6b5e'], [3.9, 1.2, '#ffce2e']]) P.boite(0.8, 0.08, 1.7, c, x, 0.35, z).boite(0.8, 0.08, 0.8, c, x, 0.62, z - 0.95).boite(0.7, 0.3, 1.4, '#a8693c', x, 0.05, z);
    P.cyl(0.05, 0.05, 2.5, '#f4f6f9', 3.1, 0, 0.2); for (let i = 0; i < 8; i++) { const c = new THREE.ConeGeometry(1.5, 0.6, 3, 1, false, i * 0.785, 0.785); c.translate(3.1, 2.6, 0.2); P.met(c, i % 2 ? '#2F7DF6' : '#ffffff'); }
    P.boite(2.2, 1.5, 1.3, '#ff9ec4', 2.4, 0.35, -2.4).boite(2.4, 0.14, 1.5, '#ffffff', 2.4, 1.85, -2.4); cone(P, 0.32, 0.7, '#d9a066', 2.4, 2, -2.4).boule(0.36, '#fff3e0', 2.4, 2.85, -2.4); g.add(P.fin());
  },
  halloween(g) {
    const P = new Pate(), L = []; const cit = (x, z, k) => { for (let i = 0; i < 8; i++) { const a = i * 0.785; P.boule(0.75 * k, i % 2 ? '#f0822e' : '#e5741f', x + Math.cos(a) * 0.5 * k, 0.72 * k, z + Math.sin(a) * 0.5 * k, [0.75, 1, 0.75], 10); } P.cyl(0.1 * k, 0.15 * k, 0.45 * k, '#4f7a3a', x, 1.35 * k, z); for (const s of [-1, 1]) L.push([x + s * 0.32 * k, 0.95 * k, z + 1.02 * k, '#ffe27a', 0.15 * k]); for (let i = -2; i <= 2; i++) L.push([x + i * 0.17 * k, (0.5 + Math.abs(i) * 0.06) * k, z + 1.03 * k, '#ffe27a', 0.09 * k]); };
    cit(0, 0.4, 1.9); cit(-3, 1.6, 0.9); cit(2.9, 1.9, 1.1); cit(3.7, -0.6, 0.7);
    for (const [x, y, z] of [[-2.6, 2.4, -1.6], [2.4, 3.2, -1.8]]) { P.boule(0.62, '#ffffff', x, y, z).cyl(0.62, 0.8, 1.3, '#ffffff', x, y - 1.3, z).boule(0.11, '#22262d', x - 0.2, y + 0.08, z + 0.58, [1, 1, 1], 7).boule(0.11, '#22262d', x + 0.2, y + 0.08, z + 0.58, [1, 1, 1], 7); } g.add(P.fin(), lumieres(L));
  }
};
export function construireFete(id) { const g = new THREE.Group(); if (FETES[id]) FETES[id](g); if (id !== 'noel') g.rotation.y = Math.PI / 4; return g; }

// ---------- Enquête : un capteur sur trépied et le cône d'air qu'il renifle ----------
export function construireCapteur() { const P = new Pate(); for (let i = 0; i < 3; i++) { const a = i * 2.094; P.cyl(0.07, 0.07, 1.7, '#39424f', Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); } return P.boite(1, 0.9, 0.75, '#2F7DF6', 0, 1.65).boite(0.6, 0.4, 0.04, '#bff0ff', 0, 1.9, 0.38).cyl(0.05, 0.05, 1, '#e9edf2', 0, 2.5).boule(0.17, '#ffce2e', 0, 3.6, 0).fin(); }
export function construireCone(vent, demi, rayon, couleur) {
  const s = new THREE.Shape(), a0 = Math.PI - vent; s.moveTo(0, 0); for (let i = 0; i <= 20; i++) { const a = a0 - demi + (i / 20) * demi * 2; s.lineTo(Math.cos(a) * rayon, Math.sin(a) * rayon); } s.closePath();
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const p = g.attributes.position, c = new Float32Array(p.count * 4), C = new THREE.Color(couleur); for (let i = 0; i < p.count; i++) c.set([C.r, C.g, C.b, i ? 0.3 : 0.85], i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 6; return m;
}

export class Projets {
  constructor(ville) { this.v = ville; this.P = ville.v.embellie || {}; this.g = new THREE.Group(); ville.groupe.add(this.g); const p = this.P.projet; if (p) ville.occupe.push({ x0: p[0] - 6.4, x1: p[0] + 7.5, z0: p[1] - 6.2, z1: p[1] + 7 }); }
  lieu(k) { const p = this.P[k]; return new THREE.Vector3(p[0], 1, p[1]); }
  poser(k, cle, f) { const a = this[k]; if (a && a.cle === cle) return; if (a) { a.o.removeFromParent(); a.o.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); } this[k] = null; if (!cle) return; const o = f(), p = this.P[k]; o.position.set(p[0], 0.12, p[1]); if (k === 'projet') o.scale.setScalar(1.3); this.g.add(o); this[k] = { cle, o }; }
  regler(C, fete) {
    if (this.P.projet) this.poser('projet', C ? [C.projet, C.phase, C.qualite, C.etat].join() : null, () => construireProjet(C.projet, C.etat === 'fini' ? 3 : Math.min(2, C.phase), C.qualite));
    if (this.P.fete) this.poser('fete', fete ? fete.id : null, () => construireFete(fete.id));
    // Les parasols de la place laissent leur coin à la fête.
    if (this.P.fete) { if (!this.parasols) { this.parasols = []; this.v.groupe.traverse((o) => { if (/^detail-parasol-[ab]$/.test(o.name) && o.parent && Math.hypot(o.parent.position.x - this.P.fete[0], o.parent.position.z - this.P.fete[1]) < 5) this.parasols.push(o.parent); }); } for (const o of this.parasols) o.visible = !fete; }
  }
}
