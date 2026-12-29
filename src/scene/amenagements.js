// 1.7 : les aménagements dessinés dans la ville (3 niveaux chacun), et l'embellissement des bâtiments des clients fidèles.
import * as THREE from 'three';
import { Pate } from './mobilier.js';
import { matiere } from './matiere.js';

const MAT = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65 }), 'objet');
const poser = (P) => { const g = P.fin(); g.traverse((o) => { if (o.isMesh) o.material = MAT; }); return g; };

const arbre = (P, x, z, k = 1, c = '#4f9b4a') => P.cyl(0.16 * k, 0.24 * k, 1.4 * k, '#7a5537', x, 0, z).boule(k, c, x, 2 * k, z, [1, 0.95, 1], 9).boule(0.7 * k, '#63b058', x + 0.4 * k, 2.6 * k, z + 0.2 * k, [1, 0.9, 1], 8);
const banc = (P, x, z) => P.boite(1.6, 0.12, 0.5, '#a8693c', x, 0.45, z).boite(1.6, 0.45, 0.1, '#a8693c', x, 0.65, z - 0.25).boite(0.12, 0.45, 0.45, '#5b6472', x - 0.6, 0, z).boite(0.12, 0.45, 0.45, '#5b6472', x + 0.6, 0, z);
const massif = (P, x, z, c) => { P.cyl(0.7, 0.8, 0.25, '#c9b291', x, 0, z); for (let i = 0; i < 7; i++) P.boule(0.18, c, x + Math.cos(i * 0.9) * (i ? 0.45 : 0), 0.38, z + Math.sin(i * 0.9) * (i ? 0.45 : 0), [1, 0.8, 1], 6); };
const lampe = (P, x, z) => P.cyl(0.08, 0.11, 2.8, '#3d4756', x, 0, z).boule(0.25, '#ffe9a8', x, 2.95, z, [1, 1, 1], 8);
const dalle = (P, c, l = 8.4, p = 8.4) => P.boite(l, 0.16, p, c, 0, 0, 0);
const panneau = (P, x, z) => { const g = new THREE.BoxGeometry(1.7, 0.08, 1.15); g.rotateX(0.55); g.translate(x, 0.85, z); P.met(g, '#2b4f8f'); P.cyl(0.07, 0.07, 0.8, '#9aa3ad', x, 0, z); };
const etal = (P, x, z, c) => { for (const a of [-0.8, 0.8]) P.boite(0.09, 1.9, 0.09, '#8d6440', x + a, 0, z - 0.5); P.boite(1.8, 0.7, 0.9, '#b98a58', x, 0, z); for (let i = 0; i < 4; i++) P.boite(0.5, 0.1, 1.4, i % 2 ? '#ffffff' : c, x - 0.75 + i * 0.5, 1.85, z - 0.15); for (let i = 0; i < 5; i++) P.boule(0.16, ['#e0463c', '#f0a52e', '#7fb04a'][i % 3], x - 0.6 + i * 0.3, 0.8, z + 0.1, [1, 1, 1], 6); };

const DESSINS = {
  fontaine(P, n) {
    dalle(P, '#e3d9c4'); P.cyl(2, 2.1, 0.45, '#cfc8ba', 0, 0.1, 0).cyl(1.75, 1.75, 0.08, '#4fb7dd', 0, 0.55, 0); banc(P, -2.6, -3.2); banc(P, 2.6, -3.2);
    if (n > 1) { P.cyl(0.25, 0.35, 1.3, '#cfc8ba', 0, 0.5, 0).cyl(0.85, 0.5, 0.25, '#cfc8ba', 0, 1.7, 0).cyl(0.7, 0.7, 0.06, '#4fb7dd', 0, 1.93, 0).boule(0.3, '#bfe9fb', 0, 2.3, 0, [0.8, 1.5, 0.8], 8); for (const [x, z] of [[-3, 3], [3, 3]]) massif(P, x, z, '#ff7fb0'); }
    if (n > 2) { for (let i = 0; i < 10; i++) { const a = i * 0.628; P.boule(0.16, '#d8f4ff', Math.cos(a) * 1.3, 1.1, Math.sin(a) * 1.3, [0.7, 1.8, 0.7], 6); } for (const x of [-3.7, 3.7]) for (const z of [-3.7, 3.7]) lampe(P, x, z); arbre(P, -3.2, 0, 0.9); arbre(P, 3.2, 0, 0.9); massif(P, 0, 3.3, '#ffce2e'); }
  },
  marche(P, n) {
    dalle(P, '#d9c9a8', 9, 7); etal(P, -2.4, -1.6, '#e0463c'); etal(P, 2.4, -1.6, '#2F7DF6');
    if (n > 1) { etal(P, -2.4, 1.8, '#3d9b56'); etal(P, 2.4, 1.8, '#f0822e'); for (let i = 0; i < 6; i++) P.boite(0.55, 0.35, 0.55, '#c79c68', -0.3 + (i % 2) * 0.6, 0.16 + Math.floor(i / 4) * 0.35, -2.4 + (i % 4) * 0.7); }
    if (n > 2) { for (const x of [-4.2, 0, 4.2]) for (const z of [-3.2, 3.2]) P.boite(0.25, 3.2, 0.25, '#8d6440', x, 0, z); for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(9.4, 0.18, 3.9); g.rotateX(s * 0.42); g.translate(0, 3.9, s * 1.7); P.met(g, '#b9533f'); } P.boite(9.4, 0.25, 0.3, '#8d3f32', 0, 4.6, 0).boite(1.2, 0.5, 0.1, '#fdf1d8', 0, 3, 3.3); }
  },
  solaire(P, n) {
    dalle(P, '#a9c47a'); const rangs = n > 1 ? [-2.6, 0, 2.6] : [0];
    for (const z of rangs) for (let i = 0; i < 4; i++) panneau(P, -3 + i * 2, z);
    if (n > 1) P.boite(1.4, 1.2, 1, '#dfe5ec', 3.4, 0, -3.7).boite(1.5, 0.15, 1.1, '#e08a1e', 3.4, 1.2, -3.7);
    if (n > 2) { P.cyl(0.2, 0.28, 2.6, '#9aa3ad', -3.2, 0, -3.5); const g = new THREE.BoxGeometry(3, 0.12, 2); g.rotateX(0.7); g.translate(-3.2, 3, -3.5); P.met(g, '#2b4f8f'); for (let i = 0; i < 4; i++) panneau(P, -3 + i * 2, 3.9); for (let i = 0; i < 9; i++) P.boite(0.1, 0.8, 0.1, '#8d6440', -4.2 + i * 1.05, 0, 4.3); }
  },
  sport(P, n) {
    dalle(P, '#5caa4e'); for (const [w, p, x, z] of [[7, 0.12, 0, -3], [7, 0.12, 0, 3], [0.12, 6, -3.5, 0], [0.12, 6, 3.5, 0], [0.12, 6, 0, 0]]) P.boite(w, 0.03, p, '#ffffff', x, 0.16, z);
    P.tore(1, 0.06, '#ffffff', 0, 0.18, 0, Math.PI / 2); for (const s of [-1, 1]) P.boite(0.12, 1.4, 0.12, '#ffffff', s * 3.4, 0.16, -0.9).boite(0.12, 1.4, 0.12, '#ffffff', s * 3.4, 0.16, 0.9).boite(0.12, 0.12, 1.9, '#ffffff', s * 3.4, 1.55, 0); P.boule(0.24, '#ffffff', 0.7, 0.4, 0.5, [1, 1, 1], 8);
    if (n > 1) for (let r = 0; r < 3; r++) { P.boite(7, 0.35 + r * 0.35, 0.45, '#c3cad3', 0, 0.16, -3.45 - r * 0.45); for (let i = 0; i < 9; i++) P.boule(0.17, ['#e0463c', '#2F7DF6', '#ffce2e'][(i + r) % 3], -3.2 + i * 0.8, 0.72 + r * 0.35, -3.45 - r * 0.45, [1, 1.2, 1], 6); }
    if (n > 2) { for (const x of [-3.6, 0, 3.6]) P.boite(0.16, 3.2, 0.16, '#5b6472', x, 0.16, -4.6); P.boite(7.8, 0.18, 2.2, '#2F7DF6', 0, 3.3, -4); for (const x of [-4, 4]) for (const z of [-4, 4]) P.cyl(0.1, 0.14, 5.5, '#8a94a3', x, 0, z).boite(1, 0.55, 0.25, '#fff4c2', x, 5.4, z); }
  },
  recharge(P, n) {
    dalle(P, '#7d8590', 8.4, 6.5); const bornes = n > 1 ? [-3, -1, 1, 3] : [-1, 1];
    for (const x of bornes) { P.boite(0.5, 1.4, 0.35, '#eef1f5', x, 0.16, -1.8).boite(0.34, 0.34, 0.05, '#2bc48a', x, 1, -1.6); P.boite(1.4, 0.03, 0.1, '#ffffff', x, 0.17, 1.6); }
    P.boite(1.3, 0.55, 2.2, '#2bc48a', 1, 0.35, 0.2).boite(1.15, 0.5, 1.1, '#cdeef9', 1, 0.9, 0.05);
    if (n > 1) { for (const x of [-4, 4]) P.boite(0.18, 3, 0.18, '#5b6472', x, 0.16, -2.6); const g = new THREE.BoxGeometry(8.8, 0.14, 2.8); g.rotateX(0.16); g.translate(0, 3.2, -1.9); P.met(g, '#2b4f8f'); P.boite(1.3, 0.55, 2.2, '#2F7DF6', -3, 0.35, 0.2).boite(1.15, 0.5, 1.1, '#cdeef9', -3, 0.9, 0.05); }
    if (n > 2) { P.boite(3, 2.4, 2, '#fdf1d8', 2.6, 0.16, -4.1).boite(3.3, 0.25, 2.4, '#b9533f', 2.6, 2.56, -4.1).boite(1.8, 1, 0.06, '#8fd4f2', 2.6, 0.8, -3.08); for (const x of [-2.8, -0.8]) P.cyl(0.55, 0.55, 0.08, '#ffffff', x, 0.9, -4).cyl(0.07, 0.07, 0.8, '#5b6472', x, 0.16, -4).cyl(1.1, 0.05, 0.4, '#ff6b5e', x, 2.2, -4).cyl(0.05, 0.05, 1.4, '#5b6472', x, 0.9, -4); }
  },
  roue(P, n) {
    dalle(P, '#e9d8b4', 9, 9);
    const manege = (x, z) => { P.cyl(1.9, 2, 0.3, '#c2533d', x, 0.16, z).cyl(0.14, 0.14, 2.4, '#f5c451', x, 0.4, z).cyl(0.05, 2.1, 1.1, '#ff6b5e', x, 2.8, z).boule(0.22, '#ffce2e', x, 4, z, [1, 1, 1], 8); for (let i = 0; i < 6; i++) { const a = i * 1.047; P.cyl(0.04, 0.04, 2.3, '#dfe5ec', x + Math.cos(a) * 1.4, 0.45, z + Math.sin(a) * 1.4).boite(0.55, 0.45, 0.35, i % 2 ? '#2F7DF6' : '#ffffff', x + Math.cos(a) * 1.4, 1, z + Math.sin(a) * 1.4); } };
    manege(n > 2 ? 2.4 : 0, n > 2 ? 2.4 : 0);
    if (n > 1) { etal(P, -2.8, 3, '#8f7be8'); etal(P, -3, -0.4, '#e0463c'); }
    if (n > 2) for (const s of [-1, 1]) for (const k of [-1, 1]) { const g = new THREE.BoxGeometry(0.3, 7.6, 0.3); g.rotateZ(k * 0.36); g.translate(-0.6 + k * -1.35, 3.6, -2.4 + s * 0.8); P.met(g, '#5d6f8c'); }
  },
  serre(P, n) {
    dalle(P, '#9fbf6a'); const carre = (x, z, c) => { P.boite(2.4, 0.3, 1.6, '#8a5f3d', x, 0.1, z); for (let i = 0; i < 8; i++) P.boule(0.22, c, x - 0.8 + (i % 4) * 0.55, 0.5, z - 0.35 + Math.floor(i / 4) * 0.7, [1, 0.8, 1], 6); };
    carre(-2.4, 2.4, '#5f9a3a'); carre(0.6, 2.4, '#e0663c');
    if (n > 1) { carre(-2.4, 0.2, '#f0a52e'); carre(0.6, 0.2, '#7fb04a'); P.boite(1.8, 1.7, 1.5, '#b98a58', 3.1, 0.16, 1.2).boite(2.1, 0.2, 1.8, '#7d4a2a', 3.1, 1.86, 1.2); }
    if (n > 2) { P.boite(5, 1.8, 2.8, '#cdeef0', -1.4, 0.16, -2.6); const g = new THREE.CylinderGeometry(1.5, 1.5, 5.1, 3); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); g.scale(1, 0.6, 1); g.translate(-1.4, 2.4, -2.6); P.met(g, '#dff7f9'); for (let i = 0; i < 6; i++) P.boite(0.08, 1.8, 2.86, '#ffffff', -3.9 + i, 0.16, -2.6); for (const [x, z] of [[2.8, -3], [3.5, -1.2]]) { arbre(P, x, z, 0.85); for (let i = 0; i < 4; i++) P.boule(0.14, '#e0463c', x + Math.cos(i * 1.6) * 0.75, 1.8, z + Math.sin(i * 1.6) * 0.75, [1, 1, 1], 6); } }
  },
  monument(P, n) {
    dalle(P, '#b7cf8a'); P.boite(1.8, 0.4, 1.8, '#cfc8ba', 0, 0.16, 0).boite(1.1, 1.3, 0.6, '#e6e1d5', 0, 0.56, 0); for (const [x, z] of [[-1.9, 1.9], [1.9, 1.9]]) massif(P, x, z, '#e0463c');
    if (n > 1) { P.boite(1.4, 0.03, 8.4, '#e3d9c4', 0, 0.17, 0).boite(8.4, 0.03, 1.4, '#e3d9c4', 0, 0.171, 0); P.cyl(0.28, 0.42, 1.3, '#6fae9c', 0, 1.86, 0).boule(0.32, '#6fae9c', 0, 3.4, 0, [1, 1, 1], 9).cyl(0.09, 0.09, 1.1, '#6fae9c', 0.45, 2.8, 0).boule(0.18, '#ffce2e', 0.45, 4.05, 0, [1, 1.4, 1], 7); banc(P, -2.8, -1.4); banc(P, 2.8, -1.4); }
    if (n > 2) { const g = new THREE.CylinderGeometry(0.25, 0.55, 6, 4); g.translate(0, 3.2, -2.9); P.met(g, '#e6e1d5'); const t = new THREE.ConeGeometry(0.36, 0.8, 4); t.translate(0, 6.6, -2.9); P.met(t, '#f5b700'); for (const [x, c] of [[-3.6, '#2F7DF6'], [3.6, '#e0463c']]) P.cyl(0.07, 0.09, 4.5, '#c9ced6', x, 0, -3.4).boite(1.3, 0.8, 0.05, c, x + 0.68, 3.6, -3.4); for (let i = 0; i < 8; i++) for (const x of [-4, 4]) P.boite(0.4, 0.55, 0.9, '#4c9448', x, 0.16, -3.6 + i * 1.03); arbre(P, -2.6, 2.6, 0.9); arbre(P, 2.6, 2.6, 0.9); }
  }
};

export class Amenagements {
  constructor(ville, D) {
    this.v = ville; this.D = D; this.lots = new Map(); this.ouvert = false;
    for (const a of D.liste) {
      const g = new THREE.Group(); g.position.set(a.x, 0.12, a.z); g.visible = false; ville.groupe.add(g);
      const zone = new THREE.Mesh(new THREE.BoxGeometry(9, 4, 9), new THREE.MeshBasicMaterial({ visible: false })); zone.position.y = 2; zone.userData.id = 'am-' + a.id; g.add(zone);
      this.lots.set(a.id, { a, g, zone, objet: null, niveau: -1 });
      ville.occupe.push({ x0: a.x - 5, x1: a.x + 5, z0: a.z - 5, z1: a.z + 5 });
      ville.batiments.set('am-' + a.id, { objet: g, def: { id: 'am-' + a.id, x: a.x, z: a.z, amenagement: true }, taille: new THREE.Vector3(8.4, 3, 8.4), ancre: new THREE.Vector3(a.x, 5, a.z) });
    }
  }

  // niveaux : { id: n } ; ouvert : les panneaux « + » apparaissent.
  regler(niveaux, ouvert, anime = false) {
    this.ouvert = ouvert;
    for (const [id, l] of this.lots) {
      const n = niveaux[id] || 0, cle = ouvert ? n : -1; if (cle === l.niveau) continue;
      const avant = l.niveau; l.niveau = cle; l.g.visible = cle >= 0;
      const i = this.v.cliquables.indexOf(l.zone); if (cle < 0) { if (i >= 0) this.v.cliquables.splice(i, 1); } else if (i < 0) this.v.cliquables.push(l.zone);
      if (l.objet) { l.g.remove(l.objet); l.objet.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); l.objet = null; }
      l.roue = null; l.signe = null; if (cle < 0) continue;
      const P = new Pate();
      if (n) DESSINS[id](P, n);
      else { P.boite(8.4, 0.08, 8.4, '#c9b98e', 0, 0, 0); for (const x of [-4.1, 4.1]) for (const z of [-4.1, 4.1]) P.boite(0.25, 0.8, 0.25, '#ffffff', x, 0, z); }
      l.objet = poser(P); l.g.add(l.objet);
      if (!n) { const S = poser(new Pate().cyl(1.2, 1.2, 0.3, '#22a866', 0, 0, 0, 'z').tore(1.2, 0.11, '#ffffff', 0, 0, 0).boite(1.35, 0.36, 0.44, '#ffffff', 0, -0.18).boite(0.36, 1.35, 0.44, '#ffffff', 0, -0.68)); S.position.y = 2.4; l.objet.add(S); l.signe = S; }
      if (id === 'roue' && n > 2) l.objet.add(l.roue = this.grandeRoue());
      if (anime && avant >= 0 && n) l.pop = 0;
    }
  }

  grandeRoue() {
    const R = new THREE.Group(); R.position.set(-0.6, 7.1, -2.4);
    const P = new Pate().tore(5.6, 0.14, '#ffffff', 0, 0, 0.45).tore(5.6, 0.14, '#ffffff', 0, 0, -0.45).cyl(0.6, 0.6, 1.6, '#f5c451', 0, 0, 0, 'z');
    for (let i = 0; i < 10; i++) { const g = new THREE.BoxGeometry(0.1, 5.6, 0.1); g.translate(0, 2.8, 0); g.rotateZ(i * Math.PI / 5); P.met(g, '#aeb8c6'); }
    R.add(poser(P)); R.userData.nacelles = [];
    const C = ['#e0463c', '#2F7DF6', '#ffce2e', '#3d9b56', '#8f7be8'];
    for (let i = 0; i < 10; i++) { const N = poser(new Pate().boite(1, 0.8, 0.8, C[i % 5], 0, -1, 0).boite(1.15, 0.15, 0.95, '#ffffff', 0, -0.2, 0)); const b = new THREE.Group(); const a = i * Math.PI / 5; b.position.set(Math.cos(a) * 5.6, Math.sin(a) * 5.6, 0); b.add(N); R.add(b); R.userData.nacelles.push(b); }
    return R;
  }

  animer(dt, t) {
    if (!this.ouvert) return;
    for (const l of this.lots.values()) {
      if (l.signe) { l.signe.rotation.y = 0.75 + Math.sin(t * 1.3 + l.a.x) * 0.5; l.signe.position.y = 2.4 + Math.sin(t * 2 + l.a.z) * 0.2; }
      if (l.roue) { l.roue.rotation.z += dt * 0.25; for (const n of l.roue.userData.nacelles) n.rotation.z = -l.roue.rotation.z; }
      if (l.pop != null) { l.pop += dt / 0.6; const k = Math.min(1, l.pop); l.objet.scale.y = k < 1 ? k + Math.sin(k * Math.PI) * 0.25 : 1; if (k >= 1) l.pop = null; }
    }
  }
}

// Le bâtiment d'un client fidèle s'embellit avec ses étoiles : ★ fleurs et banc, ★★ arbres en pot et réverbères, ★★★ drapeau et étoile dorée.
export function embellirClient(b, n) {
  const o = b.objet; if ((o.userData.etoiles || 0) === n) return;
  if (o.userData.decorEtoiles) { o.remove(o.userData.decorEtoiles); o.userData.decorEtoiles.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); o.userData.decorEtoiles = null; }
  o.userData.etoiles = n; if (!n) return;
  // taille est mesurée dans le monde : pour un bâtiment tourné d'un quart de tour, la façade est dans l'autre sens.
  const q = Math.abs(b.def.rot || 0) % 180 === 90, t = q ? { x: b.taille.z, y: b.taille.y, z: b.taille.x } : b.taille, z = t.z / 2 + 0.9, x = Math.max(1.6, t.x / 2 - 0.6), P = new Pate();
  for (const s of [-1, 1]) massif(P, s * x, z, s < 0 ? '#ff7fb0' : '#ffce2e');
  banc(P, 0, z + 0.9);
  // 1.10 : un parvis pavé aux couleurs de la fidélité, visible de loin.
  P.boite(t.x + 1.6, 0.1, 2.3, ['#f2d9a8', '#9fd3f5', '#ffd75a'][n - 1], 0, 0.14, z + 0.35);
  if (n > 1) { // un store rayé sur la façade et une guirlande de fanions
    for (let i = 0; i < 8; i++) P.boite(0.42, 0.1, 0.9, i % 2 ? '#ffffff' : n > 2 ? '#f5b700' : '#2F7DF6', -1.47 + i * 0.42, 2.35, t.z / 2 + 0.3);
    for (let i = 0; i <= 10; i++) P.boite(0.28, 0.3, 0.05, ['#e0463c', '#ffce2e', '#2F7DF6', '#3d9b56'][i % 4], -x - 0.8 + i * (2 * x + 1.6) / 10, 2.75 - Math.sin((i / 10) * Math.PI) * 0.3, z + 1.1);
    for (const s of [-1, 1]) P.cyl(0.06, 0.07, 2.9, '#c9ced6', s * (x + 0.8), 0, z + 1.1);
  }
  if (n > 1) for (const s of [-1, 1]) { P.cyl(0.45, 0.35, 0.6, '#b05a3c', s * (x - 1.4), 0, z); arbre(P, s * (x - 1.4), z, 0.6); lampe(P, s * (x + 0.9), z + 0.6); }
  if (n > 2) {
    P.cyl(0.08, 0.1, t.y + 2.5, '#c9ced6', t.x / 2 + 0.7, 0, -t.z / 2 + 0.5).boite(1.6, 0.95, 0.06, '#f5b700', t.x / 2 + 1.5, t.y + 1.45, -t.z / 2 + 0.5);
    for (let i = 0; i < 5; i++) { const g = new THREE.ConeGeometry(0.36, 1.15, 4); g.translate(0, 0.62, 0); g.rotateZ(i * Math.PI * 2 / 5); g.translate(0, t.y + 1.9, 0); P.met(g, '#ffc51f'); }
    P.boule(0.5, '#ffc51f', 0, t.y + 1.9, 0, [1, 1, 0.7], 8);
  }
  const g = poser(P); g.position.y = -0.1; o.userData.decorEtoiles = g; o.add(g);
}
