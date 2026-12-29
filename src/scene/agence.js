// 1.7.1 : ton agence change d'aspect quand tu l'améliores (points = niveaux gagnés sur toutes les pièces).
//  3 : jardin devant ; 7 : store bleu et mâts ; 12 : un étage vitré (la terrasse monte) ; 18 : panneaux solaires et
//  bornes ; 24 : antenne et étoile dorée.
import * as THREE from 'three';
import { Pate } from './mobilier.js';
import { matiere } from './matiere.js';

export const PALIERS_AGENCE = [3, 7, 12, 18, 24];
const MAT = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 'objet');
const poser = (P) => { const g = P.fin(); g.traverse((o) => { if (o.isMesh) o.material = MAT; }); return g; };
const HAUT = 2.7;

export function majAgence(ville, points) {
  const b = ville.batiments.get('agence'); if (!b) return;
  const n = PALIERS_AGENCE.filter((p) => points >= p).length, tour = ville.hauteurTour || 0, cle = n + '|' + tour + '|' + ['annexe_agence', 'garage_agence'].map((id) => ville.batiments.get(id)?.objet.visible ? 1 : 0).join('');
  if (ville.cleAgence === cle) return; ville.cleAgence = cle;
  if (ville.decorAgence) { ville.groupe.remove(ville.decorAgence); ville.decorAgence.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); ville.decorAgence = null; }
  ville.hausseAgence = n >= 3 ? HAUT : 0;
  const T = ville.objetTerrasse; if (T) T.visible = !tour; // la tour prend la place de la terrasse
   if (T) { if (T.userData.base == null) T.userData.base = T.position.y; T.position.y = T.userData.base + (n >= 3 ? HAUT : 0); }
  if (!n) return;
  b.objet.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(b.objet), toit = ville.toitAgence || { x0: bb.min.x + 0.5, x1: bb.max.x - 0.5, z0: bb.min.z + 0.5, z1: bb.max.z - 0.5, y: bb.max.y - 0.6 };
  const cx = (toit.x0 + toit.x1) / 2, zf = bb.max.z, P = new Pate();
  // 3 : jardin devant la façade.
  for (const x of [bb.min.x + 0.6, cx - 1.6, cx + 1.6, bb.max.x - 0.6]) {
    P.boite(1.1, 0.45, 0.6, '#b05a3c', x, 0.05, zf + 0.55).boule(0.36, '#4c9448', x - 0.25, 0.65, zf + 0.55, [1, 0.9, 0.9], 8).boule(0.36, '#5fae52', x + 0.25, 0.65, zf + 0.55, [1, 0.9, 0.9], 8);
    for (let i = 0; i < 4; i++) P.boule(0.11, i % 2 ? '#ffce2e' : '#ff6f9f', x - 0.36 + i * 0.24, 0.95, zf + 0.75, [1, 1, 1], 6);
  }
  if (n >= 2) {
    // Store rayé au-dessus de l'entrée et deux mâts aux couleurs de l'agence.
    for (let i = 0; i < 9; i++) { const g = new THREE.BoxGeometry(0.5, 0.1, 1.2); g.rotateX(0.35); g.translate(cx - 2 + i * 0.5, 2.3, zf + 0.5); P.met(g, i % 2 ? '#ffffff' : '#2F7DF6'); }
    for (const x of [bb.min.x - 0.3, bb.max.x + 0.1]) P.cyl(0.08, 0.1, 5, '#d9dde3', x, 0, zf + 0.9).boite(1.3, 0.85, 0.05, '#2F7DF6', x + 0.7, 4.1, zf + 0.9).boite(0.5, 0.35, 0.07, '#ffffff', x + 0.7, 4.35, zf + 0.9);
  }
  if (n >= 3) {
    // Un étage de plus, tout en vitres.
    const l = toit.x1 - toit.x0 + 0.4, p = toit.z1 - toit.z0 + 0.4, cz = (toit.z0 + toit.z1) / 2, y = toit.y;
    P.boite(l - 0.3, HAUT - 0.3, p - 0.3, '#8fd0ee', cx, y, cz).boite(l + 0.2, 0.3, p + 0.2, '#f4f6f9', cx, y + HAUT - 0.3, cz).boite(l + 0.05, 0.22, p + 0.05, '#2F7DF6', cx, y, cz);
    for (let i = 0; i <= 5; i++) for (const s of [-1, 1]) P.boite(0.14, HAUT - 0.3, 0.14, '#f4f6f9', cx - (l - 0.3) / 2 + i * (l - 0.3) / 5, y, cz + s * (p - 0.3) / 2);
    for (let i = 1; i < 4; i++) for (const s of [-1, 1]) P.boite(0.14, HAUT - 0.3, 0.14, '#f4f6f9', cx + s * (l - 0.3) / 2, y, cz - (p - 0.3) / 2 + i * (p - 0.3) / 4);
  }
  if (n >= 4) {
    // Panneaux sur l'annexe et le garage, bornes de recharge.
    for (const id of ['annexe_agence', 'garage_agence']) {
      const a = ville.batiments.get(id); if (!a || !a.objet.visible) continue;
      a.objet.updateMatrixWorld(true); const q = new THREE.Box3().setFromObject(a.objet), mx = (q.min.x + q.max.x) / 2, mz = (q.min.z + q.max.z) / 2;
      for (const dx of [-0.75, 0.75]) { const g = new THREE.BoxGeometry(1.25, 0.08, Math.min(2.2, q.max.z - q.min.z - 0.8)); g.rotateX(0.3); g.translate(mx + dx, q.max.y + 0.25, mz); P.met(g, '#24457f'); }
    }
    for (const x of [-2.6, -1.2]) P.boite(0.4, 1.3, 0.3, '#eef1f5', x, 0.05, zf + 0.7).boite(0.28, 0.28, 0.05, '#2bc48a', x, 0.9, zf + 0.87);
  }
  if (n >= 5) {
    // Antenne et grande étoile dorée.
    const y = toit.y + HAUT + tour, x = toit.x0 + 0.7, z = toit.z0 + 0.7;
    P.cyl(0.08, 0.14, 4.6, '#c9ced6', x, y, z).boule(0.22, '#ff5a4a', x, y + 4.7, z, [1, 1, 1], 8);
    for (let i = 0; i < 5; i++) { const g = new THREE.ConeGeometry(0.42, 1.4, 4); g.translate(0, 0.75, 0); g.rotateZ(i * Math.PI * 2 / 5); g.translate(toit.x1 - 0.8, y + 2, toit.z0 + 0.7); P.met(g, '#ffc51f'); }
    P.cyl(0.08, 0.08, 1.5, '#c9ced6', toit.x1 - 0.8, y, toit.z0 + 0.7).boule(0.6, '#ffc51f', toit.x1 - 0.8, y + 2, toit.z0 + 0.7, [1, 1, 0.6], 8);
  }
  ville.decorAgence = poser(P); ville.groupe.add(ville.decorAgence);
}
