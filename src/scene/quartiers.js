// 1.7 : le décor propre à chaque nouveau quartier (vieille ville, port, technopôle). Dessiné ici, rangé dans le groupe
// du quartier : il apparaît à l'ouverture.
import * as THREE from 'three';
import { Pate } from './mobilier.js';
import { matiere } from './matiere.js';

const MAT = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), 'objet');
const lampe = (P, x, z) => P.cyl(0.09, 0.13, 3.4, '#2f3846', x, 0, z).boule(0.3, '#ffe9a8', x, 3.55, z, [1, 1.1, 1], 8);
// Toit à deux pans : faîtage le long de x.
const toit = (P, l, p, h, c, x, y, z) => { const g = new THREE.CylinderGeometry(1, 1, l, 3); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); g.scale(1, h / 1.5, p / 1.732); g.translate(x, y + h / 3, z); P.met(g, c); };

const DECORS = {
  vieux(P, occupe) {
    // La place pavée, sa fontaine et son église.
    P.boite(9, 0.1, 10, '#cdbfa3', -29.5, 0.02, 66); P.boite(9, 0.1, 30, '#c3b498', -13.5, 0.015, 66);
    for (let x = -33.5; x < -25; x += 1.5) for (let z = 61.5; z < 71; z += 1.5) P.boite(1.25, 0.03, 1.25, (x + z) % 3 ? '#d8cbb0' : '#bfae90', x, 0.11, z);
    P.cyl(1.7, 1.9, 0.6, '#d5cec0', -29.5, 0.1, 66).cyl(1.45, 1.45, 0.08, '#4fb7dd', -29.5, 0.72, 66).cyl(0.3, 0.4, 1.8, '#d5cec0', -29.5, 0.7, 66).boule(0.45, '#bfe9fb', -29.5, 2.7, 66, [0.8, 1.3, 0.8], 8);
    for (const [x, z] of [[-33, 62], [-26, 62], [-33, 70], [-26, 70], [-16.5, 52], [-16.5, 66], [-16.5, 80], [-25.5, 80]]) lampe(P, x, z);
    // L'église au fond.
    P.boite(9, 5.5, 5, '#e8dcc0', -44.5, 0, 66).boite(3.4, 11, 3.4, '#e8dcc0', -48, 0, 70.5); toit(P, 9.4, 5.8, 3.2, '#8b5a52', -44.5, 5.5, 66);
    const f = new THREE.ConeGeometry(2.6, 6.5, 4); f.rotateY(Math.PI / 4); f.translate(-48, 14.2, 70.5); P.met(f, '#56688a'); P.boite(0.16, 1.8, 0.16, '#f2c14e', -48, 17.3, 70.5).boite(0.8, 0.16, 0.16, '#f2c14e', -48, 18.4, 70.5);
    for (let i = 0; i < 3; i++) P.boite(0.9, 1.8, 0.1, '#5a86b8', -47 + i * 2.5, 2.4, 68.55);
    // Fanions au-dessus de la rue.
    for (const z of [58, 70]) for (let i = 0; i < 9; i++) P.boite(0.55, 0.45, 0.06, ['#e0463c', '#ffce2e', '#2F7DF6', '#3d9b56'][i % 4], -24.5 + i * 0.85, 4.6 - Math.sin(i / 8 * Math.PI) * 0.6, z);
    for (const x of [-25, -17.5]) for (const z of [58, 70]) P.cyl(0.08, 0.08, 5, '#7d5433', x, 0, z);
    occupe.push({ x0: -51, x1: -39, z0: 62, z1: 74 }, { x0: -35, x1: -24, z0: 60, z1: 72 });
  },
  port(P, occupe, ville) {
    // Le quai, ses bittes, ses grues et ses conteneurs.
    P.boite(2.6, 0.45, 34, '#b9b2a4', 36.6, -0.2, 66);
    for (let z = 51; z <= 81; z += 4) P.cyl(0.28, 0.34, 0.7, '#e0a52e', 36, 0.2, z);
    for (const z of [68, 79]) {
      for (const dx of [0, 3.2]) for (const dz of [-1.4, 1.4]) P.boite(0.35, 8, 0.35, '#e08a1e', 39 + dx, 0, z + dz);
      P.boite(4, 0.7, 3.4, '#e08a1e', 40.6, 8, z).boite(12, 0.45, 0.6, '#f2b417', 36, 8.7, z).boite(1.8, 1.3, 1.6, '#59606b', 41.5, 8.7, z).boite(0.08, 4, 0.08, '#3d4756', 31, 4.7, z).boite(2, 1, 1.1, '#2F7DF6', 31, 3.7, z);
    }
    const C = ['#e0463c', '#2F7DF6', '#3d9b56', '#f0a52e', '#8f7be8'];
    for (let i = 0; i < 14; i++) { const col = i % 4, x = 74 + (col % 2) * 2.6, z = 69 + Math.floor((i % 8) / 2) * 3.6, y = i < 8 ? 0 : 1.35; P.boite(2.3, 1.3, 3.2, C[(i * 3) % 5], x, y, z); }
    P.boite(30, 0.06, 6, '#8d939c', 58, 0.02, 71.5);
    // Deux péniches sur la rivière.
    for (const [z, c] of [[58, '#b9483a'], [80, '#2d5f8a']]) {
      const x = ville.berge(z); P.boite(3.6, 1, 10, c, x, -0.7, z).boite(3, 0.3, 8, '#d9c9a8', x, 0.25, z - 0.6).boite(2.4, 1.3, 2, '#f4f1ea', x, 0.5, z + 3.4).boite(2.6, 0.2, 2.2, c, x, 1.8, z + 3.4);
      const g = new THREE.CylinderGeometry(1.8, 1.8, 1, 3); g.translate(x, -0.2, z - 5.6); P.met(g, c);
      for (let i = 0; i < 3; i++) P.boule(0.9, '#e3c069', x, 0.5, z - 3 + i * 1.8, [1.3, 0.6, 1], 8);
    }
    occupe.push({ x0: 35, x1: 44, z0: 61, z1: 84 }, { x0: 71, x1: 80, z0: 66, z1: 82 });
  },
  tech(P, occupe) {
    // Parkings, panneaux solaires, antenne et citernes.
    P.boite(30, 0.06, 4, '#8d939c', 66, 0.02, -40.5); for (let x = 53; x <= 79; x += 2.4) P.boite(0.12, 0.03, 3.4, '#ffffff', x, 0.09, -40.5);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const g = new THREE.BoxGeometry(2.2, 0.08, 1.2); g.rotateX(0.55); g.translate(55 + i * 2.6, 0.85, -54 + j * 2.2); P.met(g, '#2b4f8f'); P.cyl(0.07, 0.07, 0.8, '#9aa3ad', 55 + i * 2.6, 0, -54 + j * 2.2); }
    for (let i = 0; i < 7; i++) { const w = 1.5 - i * 0.17; P.boite(w, 2.1, w, i % 2 ? '#e2574c' : '#f4f1ea', 82, i * 2.1, -31); }
    P.boule(0.5, '#ff5a4a', 82, 15.2, -31, [1, 1, 1], 8).cyl(1.1, 0.1, 0.4, '#dfe5ec', 81.2, 11, -30.4);
    for (const z of [-27, -22]) P.cyl(1.7, 1.7, 3.4, '#d9dde2', 82, 0, z).boule(1.7, '#aeb8c6', 82, 3.4, z, [1, 0.45, 1]);
    for (let x = 49.5; x <= 83; x += 2.2) P.boite(0.14, 1.1, 0.14, '#5b6472', x, 0, -55).boite(2.2, 0.1, 0.08, '#8a94a3', x + 1.1, 0.95, -55);
    occupe.push({ x0: 53, x1: 68, z0: -55, z1: -50 }, { x0: 79, x1: 84, z0: -34, z1: -20 });
  }
};

export function decorQuartier(ville, id, groupe) {
  if (!DECORS[id]) return;
  const P = new Pate(); DECORS[id](P, ville.occupe, ville);
  const g = P.fin(); g.traverse((o) => { if (o.isMesh) o.material = MAT; }); groupe.add(g);
}
