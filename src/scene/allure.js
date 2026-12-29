// 1.12 : l'allure des personnages. Bonnets, écharpes, casquettes, gilets, sacs et parapluies, accrochés à la tête ou au
// buste : ils suivent les mouvements. Les onze modèles ont le même squelette, une taille va à tout le monde.
import * as THREE from 'three';
import { Pate } from './mobilier.js';

// Dessins dans le repère du modèle (haut de 0,7 environ) ; l'origine de chaque os est retirée ensuite.
const OS = { head: [0, 0.343, -0.002], torso: [0, 0.176, -0.029] };
const calotte = (P, r, c, y, h = 1, z = -0.005) => { const g = new THREE.SphereGeometry(r, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, h, 1); g.translate(0, y, z); P.met(g, c); };
const DESSINS = {
  bonnet: ['head', (P, c, d) => { calotte(P, 0.272, c, 0.545, 1); P.tore(0.258, 0.036, d, 0, 0.55, -0.005, Math.PI / 2).boule(0.062, d, 0, 0.845, -0.005, [1, 1, 1], 10); }],
  casquette: ['head', (P, c, d) => { calotte(P, 0.25, c, 0.565, 0.86); const g = new THREE.CylinderGeometry(0.19, 0.19, 0.022, 18, 1, false, -Math.PI / 2, Math.PI); g.scale(1, 1, 1.05); g.translate(0, 0.575, 0.19); P.met(g, d).boule(0.026, d, 0, 0.782, -0.005, [1, 0.6, 1], 8); }],
  casque: ['head', (P, c, d) => { calotte(P, 0.256, c, 0.575, 0.92); P.cyl(0.285, 0.285, 0.024, c, 0, 0.562, 0.015); for (const x of [-0.075, 0.075]) { const g = new THREE.TorusGeometry(0.243, 0.016, 6, 16, Math.PI); g.rotateY(Math.PI / 2); g.translate(x, 0.575, -0.005); P.met(g, c); } P.boite(0.11, 0.085, 0.02, d, 0, 0.61, 0.232); }],
  paille: ['head', (P, c, d) => { P.cyl(0.36, 0.36, 0.02, c, 0, 0.575, -0.005).cyl(0.235, 0.25, 0.19, c, 0, 0.58, -0.005).cyl(0.254, 0.257, 0.05, d, 0, 0.592, -0.005); }],
  soleil: ['head', (P) => { for (const x of [-0.088, 0.088]) P.boite(0.125, 0.075, 0.02, '#20242c', x, 0.465, 0.186); P.boite(0.07, 0.02, 0.02, '#20242c', 0, 0.505, 0.186); P.boite(0.36, 0.018, 0.018, '#20242c', 0, 0.52, 0.184); }],
  echarpe: ['torso', (P, c, d) => { P.tore(0.128, 0.05, c, 0, 0.352, -0.02, Math.PI / 2).boite(0.085, 0.15, 0.035, c, 0.055, 0.2, 0.1).boite(0.085, 0.03, 0.037, d, 0.055, 0.225, 0.1); }],
  gilet: ['torso', (P, c, d) => { P.boite(0.27, 0.178, 0.262, c, 0, 0.176, -0.016); P.boite(0.278, 0.026, 0.27, d, 0, 0.215, -0.016); for (const x of [-0.08, 0.08]) P.boite(0.028, 0.18, 0.27, d, x, 0.177, -0.016); P.boite(0.012, 0.17, 0.272, '#1b3f86', 0, 0.178, -0.015); }],
  sac: ['torso', (P, c, d) => { P.boite(0.2, 0.2, 0.09, c, 0, 0.17, -0.182).boite(0.15, 0.08, 0.03, d, 0, 0.185, -0.238).boite(0.06, 0.03, 0.02, d, 0, 0.375, -0.17); }]
};
const formes = new Map();
function forme(liste) {
  const cle = JSON.stringify(liste); if (formes.has(cle)) return formes.get(cle);
  const par = {}; for (const [n, ...c] of liste) { const [os, f] = DESSINS[n]; f(par[os] || (par[os] = new Pate()), ...c); }
  const R = Object.entries(par).map(([os, P]) => { const m = P.fin().children[0]; m.geometry.translate(...OS[os].map((v) => -v)); return [os, m.geometry, m.material]; });
  formes.set(cle, R); return R;
}

// Ceux qui portent déjà un couvre-chef ou un haut chignon gardent leur tête.
const TETE_PRISE = /male-c$|worker$|female-[acd]$/;
// Habille un personnage : liste de [accessoire, couleur, seconde couleur]. Rappelable : l'ancienne tenue est retirée.
export function vetir(scene, liste, modele = '') {
  if (TETE_PRISE.test(modele)) liste = liste.filter(([n]) => !/bonnet|casquette|casque|paille/.test(n));
  const os = scene.userData.os || (scene.userData.os = (() => { const o = {}; scene.traverse((x) => { if (x.isBone && OS[x.name]) o[x.name] = x; }); return o; })());
  for (const m of scene.userData.tenue || []) m.removeFromParent(); scene.userData.tenue = [];
  if (liste.length) for (const [n, g, mat] of forme(liste)) { if (!os[n]) continue; const m = new THREE.Mesh(g, mat); m.castShadow = true; m.frustumCulled = false; m.raycast = () => {}; m.userData.seul = true; os[n].add(m); scene.userData.tenue.push(m); }
}

// Le parapluie se tient au-dessus de la tête, à part du corps.
let toile = null;
export function parapluie(scene, couleur) {
  let p = scene.userData.parapluie; if (!couleur) { if (p) p.visible = false; return; }
  if (!p) {
    toile ||= (() => { const g = new THREE.SphereGeometry(0.52, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2.7); g.scale(1, 0.62, 1); g.translate(0, 0.62, 0); return g.toNonIndexed(); })(); toile.computeVertexNormals();
    p = new THREE.Group(); const t = new THREE.Mesh(toile, new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.6, side: THREE.DoubleSide, flatShading: true })), m = new THREE.Mesh(manche(), MANCHE);
    t.castShadow = true; for (const o of [t, m]) { o.raycast = () => {}; o.userData.seul = true; o.frustumCulled = false; } p.add(t, m); p.position.set(0.12, 0.2, 0.06); p.rotation.z = -0.06; scene.add(p); scene.userData.parapluie = p;
  }
  p.visible = true;
}
const MANCHE = new THREE.MeshStandardMaterial({ color: '#4a3526', roughness: 0.7 });
let gM = null; const manche = () => gM || (gM = new THREE.CylinderGeometry(0.011, 0.011, 0.92, 6).translate(0, 0.46, 0));

// Une tenue de passant selon la saison ; n : numéro du passant (toujours la même personne, toujours les mêmes goûts).
const VIVES = ['#e0463c', '#2f7df6', '#f2b417', '#3d9b56', '#8f5bd6', '#ef7fa5', '#1fa7a0', '#f0822e'];
export function tenuePassant(n, saison) {
  const c = VIVES[n % 8], d = VIVES[(n * 3 + 2) % 8] === c ? '#fff3dc' : ['#fff3dc', '#ffffff', '#f7dfa8'][n % 3], k = (n * 7) % 10;
  if (saison === 'hiver') return [...(k < 8 ? [['bonnet', c, d]] : []), ...(k > 1 ? [['echarpe', VIVES[(n * 5 + 1) % 8], d]] : []), ...(k === 9 ? [['sac', c, d]] : [])];
  if (saison === 'ete') return [...(k < 3 ? [['paille', '#ecd28e', c]] : k < 5 ? [['casquette', c, d]] : k < 7 ? [['soleil']] : []), ...(k === 4 || k === 8 ? [['sac', c, d]] : [])];
  if (saison === 'automne') return [...(k < 4 ? [['echarpe', c, d]] : k < 6 ? [['bonnet', c, d]] : []), ...(k === 2 || k === 8 ? [['sac', c, d]] : [])];
  return [...(k < 3 ? [['casquette', c, d]] : []), ...(k === 1 || k > 7 ? [['sac', c, d]] : [])];
}
// Les techniciens de la maison : gilet aux couleurs des Bleus, casque sur le terrain, casquette au bureau.
export const tenueEquipe = (terrain, chef) => [['gilet', '#2f7df6', '#eaf2ff'], ...(terrain ? [['casque', chef ? '#ffffff' : '#ffc22e', '#2f7df6'], ['sac', '#24477f', '#ffc22e']] : [])];
