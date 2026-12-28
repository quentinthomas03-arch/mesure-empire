// 1.10 : la tour du siège monte au-dessus de l'agence ; la flotte (fourgons, camion-labo, hélicoptère, dirigeable) circule.
import * as THREE from 'three';
import { Pate } from './mobilier.js';
import { matiere } from './matiere.js';

const MAT = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), 'objet');
const poser = (P) => { const g = P.fin(); g.traverse((o) => { if (o.isMesh) { o.material = MAT; o.raycast = () => {}; } }); return g; };
const jeter = (o) => { if (!o) return; o.removeFromParent(); o.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); };
export const ETAGE = 1.9;
const BLEU = '#2F7DF6', BLANC = '#f4f6f9', VITRE = '#8fd0ee', NOIR = '#2c3036', OR = '#ffc51f';

function tour(n, max, l, p) {
  const P = new Pate();
  let y = 0, L = l, Pr = p;
  for (let i = 0; i < n; i++) {
    if (i === 3 || i === 6) { L -= 0.7; Pr -= 0.7; }
    P.boite(L - 0.3, ETAGE - 0.3, Pr - 0.3, i % 2 ? '#7fc4ea' : VITRE, 0, y, 0).boite(L + 0.15, 0.3, Pr + 0.15, i % 3 === 2 ? BLEU : BLANC, 0, y + ETAGE - 0.3, 0);
    for (let k = 0; k <= 4; k++) for (const s of [-1, 1]) P.boite(0.13, ETAGE - 0.3, 0.13, BLANC, -(L - 0.3) / 2 + k * (L - 0.3) / 4, y, s * (Pr - 0.3) / 2);
    for (let k = 1; k < 3; k++) for (const s of [-1, 1]) P.boite(0.13, ETAGE - 0.3, 0.13, BLANC, s * (L - 0.3) / 2, y, -(Pr - 0.3) / 2 + k * (Pr - 0.3) / 3);
    y += ETAGE;
  }
  if (n < max) {
    // Le chantier continue : une grue jaune sur le toit.
    const x = -L / 2 + 0.5, z = -Pr / 2 + 0.5;
    P.boite(0.3, 3.2, 0.3, OR, x, y, z).boite(4.2, 0.22, 0.22, OR, x + 1.6, y + 3, z).boite(0.7, 0.5, 0.5, NOIR, x - 0.6, y + 2.75, z).boite(0.05, 1.3, 0.05, NOIR, x + 3.3, y + 1.7, z).boite(0.7, 0.4, 0.5, '#e0463c', x + 3.3, y + 1.4, z);
  } else {
    P.cyl(Math.min(L, Pr) * 0.46, Math.min(L, Pr) * 0.46, 0.25, '#59606b', 0, y).tore(Math.min(L, Pr) * 0.36, 0.08, OR, 0, y + 0.3, 0, Math.PI / 2);
    for (const s of [-1, 1]) P.boite(0.22, 0.06, 1.3, BLANC, s * 0.45, y + 0.25, 0);
    P.boite(0.9, 0.06, 0.22, BLANC, 0, y + 0.25, 0).cyl(0.06, 0.1, 4, '#c9ced6', -L / 2 + 0.2, y, -Pr / 2 + 0.2).boule(0.35, OR, -L / 2 + 0.2, y + 4.2, -Pr / 2 + 0.2);
  }
  return poser(P);
}

const roues = (P, l, xs) => { for (const x of xs) for (const s of [-1, 1]) P.cyl(0.34, 0.34, 0.22, NOIR, x, 0.34, s * l, 'z'); };
// Les véhicules regardent vers +x.
function fourgon() {
  const P = new Pate().boite(2.3, 1.25, 1.35, BLEU, -0.3, 0.35).boite(0.95, 0.9, 1.35, BLEU, 1.3, 0.35).boite(0.55, 0.4, 1.37, VITRE, 1.45, 0.85).boite(2.32, 0.2, 1.37, BLANC, -0.3, 0.8).boite(1.4, 0.1, 0.9, BLANC, -0.4, 1.6);
  roues(P, 0.66, [-0.95, 1.15]); return poser(P);
}
function camion() {
  const P = new Pate().boite(3.8, 2, 1.7, BLANC, -0.7, 0.45).boite(1.3, 1.5, 1.7, BLEU, 2, 0.45).boite(0.5, 0.55, 1.72, VITRE, 2.45, 1.3).boite(3.82, 0.35, 1.72, BLEU, -0.7, 1).boite(1.3, 0.3, 1, '#c9ced6', -1.5, 2.45).cyl(0.06, 0.06, 0.6, NOIR, 0.4, 2.45);
  for (let i = 0; i < 3; i++) P.boite(0.55, 0.45, 1.74, VITRE, -1.9 + i * 0.9, 1.55);
  P.cyl(0.55, 0.15, 0.3, BLANC, 0.4, 3); roues(P, 0.85, [-2, -0.9, 2.1]); return poser(P);
}
function helico() {
  const g = new THREE.Group();
  const P = new Pate().boule(1.1, BLEU, 0, 0, 0, [1.35, 0.9, 0.85]).boule(0.7, VITRE, 0.95, 0.1, 0, [1, 0.85, 0.95]).boite(2.6, 0.28, 0.28, BLEU, -2.2, 0, 0).boite(0.5, 1, 0.1, BLANC, -3.4, 0, 0).boite(1.9, 0.18, 1.82, BLANC, -0.1, -0.15, 0).cyl(0.14, 0.14, 0.4, NOIR, 0, 0.9);
  for (const s of [-1, 1]) P.boite(2.6, 0.1, 0.12, NOIR, 0, -1.4, s * 0.8).boite(0.1, 0.5, 0.1, NOIR, 0.6, -1.3, s * 0.7).boite(0.1, 0.5, 0.1, NOIR, -0.6, -1.3, s * 0.7);
  g.add(poser(P));
  const rotor = poser(new Pate().boite(5.6, 0.06, 0.28, NOIR, 0, 0, 0).boite(0.28, 0.06, 5.6, NOIR, 0, 0, 0)); rotor.position.y = 1.32; g.add(rotor); g.userData.rotor = rotor;
  g.scale.setScalar(1.15); return g;
}
function dirigeable() {
  const P = new Pate().boule(3, BLEU, 0, 0, 0, [2.3, 1, 1], 24).boule(3.02, BLANC, 0, 0, 0, [0.7, 1.005, 1.005], 24).boite(2.4, 0.9, 1.3, NOIR, 0.3, -3.7, 0).boite(2.5, 0.35, 1.34, VITRE, 0.3, -3.35, 0);
  P.boite(2, 2.4, 0.18, BLANC, -5.9, 0.9, 0).boite(2, 2.4, 0.18, BLANC, -5.9, -3.3, 0).boite(2, 0.18, 5.6, BLANC, -5.9, 0, 0).boule(0.7, OR, 0, 0, 3.05, [1, 1, 0.3]);
  return poser(P);
}

export class EmpireScene {
  constructor(ville) { this.v = ville; this.g = new THREE.Group(); ville.groupe.add(this.g); this.n = 0; this.f = 0; this.route = []; this.cibles = []; this.pousse = 1; this.h = { etat: 0, t: 0 }; }
  base() { const b = this.v.batiments.get('agence'); const t = this.v.toitAgence; return { b, x: t ? (t.x0 + t.x1) / 2 : b.def.x, z: t ? (t.z0 + t.z1) / 2 : b.def.z, y: (t ? t.y : 6) + (this.v.hausseAgence || 0), l: t ? t.x1 - t.x0 + 0.2 : 5, p: t ? t.z1 - t.z0 + 0.2 : 4 }; }
  // n étages, max au total, f paliers de flotte ; `anime` : le nouvel étage pousse.
  regler(n, max, f, anime) {
    const B = this.base(); if (!B.b) return;
    const cle = n + '|' + B.y;
    if (cle !== this.cle) {
      this.cle = cle; jeter(this.tour); this.tour = null;
      if (n) { this.tour = tour(n, max, B.l, B.p); this.tour.position.set(B.x, B.y, B.z); this.g.add(this.tour); this.pousse = anime && n > this.n ? (n - 1) / n : 1; this.tour.scale.y = this.pousse; }
      this.n = n; this.max = max;
    }
    if (f !== this.f) {
      this.f = f; for (const r of this.route) jeter(r.o); this.route = []; jeter(this.helico); jeter(this.ballon); this.helico = this.ballon = null;
      const rouler = (o, d, vit) => { this.g.add(o); this.route.push({ o, d, vit }); };
      if (f >= 1) { rouler(fourgon(), 5, 6); rouler(fourgon(), 65, 5.4); }
      if (f >= 2) rouler(camion(), 35, 4.6);
      if (f >= 3) { this.helico = helico(); this.g.add(this.helico); this.h = { etat: 0, t: 0 }; }
      if (f >= 4) { this.ballon = dirigeable(); this.g.add(this.ballon); }
    }
  }
  animer(dt, t) {
    if (this.tour && this.pousse < 1) { this.pousse = Math.min(1, this.pousse + dt * 0.35); this.tour.scale.y = this.pousse; }
    // Boucle devant l'agence : voie vers l'est puis retour.
    const X = 34, L = 4 * X;
    for (const r of this.route) { r.d = (r.d + r.vit * dt) % L; const aller = r.d < 2 * X; r.o.position.set(aller ? r.d - X : 3 * X - r.d, 0.14, aller ? 8.6 : 5.4); r.o.rotation.y = aller ? 0 : Math.PI; }
    if (this.ballon) { const a = t * 0.05; this.ballon.position.set(Math.cos(a) * 22, 23 + Math.sin(t * 0.5) * 0.6, Math.sin(a) * 16); this.ballon.rotation.y = Math.atan2(-Math.cos(a) * 16, -Math.sin(a) * 22); }
    if (this.helico) this.voler(dt, t);
  }
  voler(dt, t) {
    const B = this.base(), h = this.h, o = this.helico;
    const toit = new THREE.Vector3(B.x, B.y + this.n * ETAGE + (this.n && this.n < this.max ? 6 : 2), B.z);
    h.t += dt; o.userData.rotor.rotation.y += dt * (h.etat ? 22 : 9);
    if (h.etat === 0) { o.position.copy(toit); o.position.y += Math.sin(t * 2) * 0.12; if (h.t > 5) { const c = this.cibles[(h.k = (h.k || 0) + 1) % (this.cibles.length || 1)] || [20, -20]; h.cible = new THREE.Vector3(c[0], 14, c[1]); h.etat = 1; h.t = 0; } return; }
    const de = h.etat === 1 ? toit : h.cible, vers = h.etat === 1 ? h.cible : toit, duree = Math.max(3, de.distanceTo(vers) / 9), k = Math.min(1, h.t / duree), s = k * k * (3 - 2 * k);
    o.position.lerpVectors(de, vers, s); o.position.y += Math.sin(k * Math.PI) * 7;
    if (k < 0.97) o.rotation.y = Math.atan2(-(vers.z - de.z), vers.x - de.x);
    if (h.t > duree + 3) { h.etat = h.etat === 1 ? 2 : 0; h.t = 0; }
  }
}
