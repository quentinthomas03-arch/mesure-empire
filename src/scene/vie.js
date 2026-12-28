// 1.8 : la carte vit. Voitures dans les nouveaux quartiers et sur les routes de campagne, péniches qui naviguent,
// grues du port qui travaillent, vols d'oiseaux le jour, réverbères des nouveaux quartiers allumés la nuit.
import * as THREE from 'three';
import { Pate } from './mobilier.js';
import { matiere } from './matiere.js';

const MAT = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 'objet');
const poser = (P) => { const g = P.fin(); g.traverse((o) => { if (o.isMesh) { o.material = MAT; o.raycast = () => {}; } }); return g; };

// Routes : [quartier ou null, départ, arrivée, nombre, vitesse]. Aller à droite, retour à gauche.
const ROUTES = [
  ['vieux', [-21, 34], [-21, 79], 2, 5], ['port', [40, 63], [150, 63], 3, 7], ['tech', [52, -35], [150, -35], 3, 7],
  [null, [-190, -112], [190, -112], 4, 9], [null, [-132, -108], [-132, 2], 2, 8], [null, [-21, 84], [-21, 190], 2, 8], [null, [7, -190], [7, -84], 2, 8]
];
const MODELES = ['cars/sedan', 'cars/suv', 'cars/hatchback-sports', 'cars/van', 'cars/sedan-sports', 'cars/delivery'];
const LAMPES = {
  vieux: [[-33, 62], [-26, 62], [-33, 70], [-26, 70], [-16.5, 52], [-16.5, 66], [-16.5, 80], [-25.5, 80]],
  port: [[42, 60], [50, 66], [62, 66], [74, 66], [36, 52], [36, 62], [36, 72]],
  tech: [[54, -31], [64, -31], [74, -31], [54, -39], [70, -39]]
};

export class Vie {
  constructor(ville) {
    this.v = ville; this.g = new THREE.Group(); ville.groupe.add(this.g);
    this.voitures(); this.peniches(); this.grues(); this.oiseaux(); this.lueurs();
  }
  chez(q) { const Q = q && this.v.quartiers.get(q); return Q ? Q.groupe : this.g; }

  voitures() {
    this.autos = []; let k = 0;
    for (const [q, a, b, n, vit] of ROUTES) {
      const A = new THREE.Vector2(...a), B = new THREE.Vector2(...b), L = A.distanceTo(B), u = B.clone().sub(A).divideScalar(L);
      for (let i = 0; i < n; i++) {
        const sens = i % 2 ? -1 : 1, o = this.v.poser({ x: 0, z: 0, rot: 0 }, MODELES[k++ % MODELES.length], this.v.v.echelles.cars);
        o.traverse((m) => { if (m.isMesh) m.raycast = () => {}; });
        const pivot = new THREE.Group(); pivot.add(o); this.chez(q).add(pivot);
        this.autos.push({ q, o: pivot, A, u, L, sens, d: ((i + 0.3) / n) * L, vit: vit * (0.85 + ((k * 37) % 30) / 100) });
      }
    }
  }

  peniches() {
    this.bateaux = [];
    const faire = (coque, z0, z1, d, vit, q) => {
      const P = new Pate().boite(3.2, 1, 9, coque, 0, -0.7, 0).boite(2.7, 0.3, 7, '#d9c9a8', 0, 0.25, -0.6).boite(2.2, 1.3, 1.8, '#f4f1ea', 0, 0.5, 3).boite(2.4, 0.2, 2, coque, 0, 1.8, 3);
      for (let i = 0; i < 3; i++) P.boule(0.8, ['#e3c069', '#c9c2b4', '#e3c069'][i], 0, 0.5, -2.8 + i * 1.7, [1.3, 0.6, 1], 8);
      const pointe = new THREE.CylinderGeometry(1.6, 1.6, 1, 3); pointe.translate(0, -0.2, 5.2); P.met(pointe, coque);
      // Le sillage.
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) P.boite(0.5, 0.04, 0.9, '#d8f4ff', s * (1.5 + i * 0.35), -0.5, -4.8 - i * 1.3);
      const o = poser(P); this.chez(q).add(o); this.bateaux.push({ q, o, z0, z1, d, vit });
    };
    faire('#b9483a', 48, 100, 8, 2.2, 'port'); faire('#2d5f8a', 48, 100, 70, 1.8, 'port');
    faire('#3d9b56', 104, 290, 20, 3, null); faire('#f0a52e', -290, -124, 60, 3, null); faire('#8f7be8', -100, -50, 5, 2, null);
  }

  grues() {
    this.chariots = [];
    for (const z of [68, 79]) {
      const o = poser(new Pate().boite(1.3, 0.5, 0.9, '#59606b', 0, 8.3, 0).boite(0.08, 4, 0.08, '#3d4756', 0, 4.3, 0).boite(2, 1, 1.1, z > 70 ? '#e0463c' : '#2F7DF6', 0, 3.3, 0));
      o.position.z = z; this.chez('port').add(o); this.chariots.push({ o, phase: z });
    }
  }

  oiseaux() {
    this.vols = [];
    for (const [cx, cz, R, n, v] of [[10, 0, 34, 7, 0.16], [-70, 58, 14, 5, -0.3], [60, 60, 22, 4, 0.22], [-60, -70, 40, 6, -0.12]]) {
      const G = new THREE.Group(); G.position.set(cx, 19, cz); this.g.add(G);
      const oiseaux = [];
      for (let i = 0; i < n; i++) {
        const o = new THREE.Group();
        for (const s of [-1, 1]) { const g = new THREE.BoxGeometry(0.75, 0.06, 0.24); g.translate(s * 0.38, 0, 0); const P = new Pate(); P.met(g, '#f4f6f9'); const aile = poser(P); aile.userData.s = s; o.add(aile); }
        const a = i * 0.22 - (i % 2) * 0.05; o.position.set(Math.cos(a) * (R + (i % 3)), (i % 4) * 0.5, Math.sin(a) * (R + (i % 3))); o.rotation.y = -a + (v < 0 ? Math.PI : 0); G.add(o); oiseaux.push(o);
      }
      this.vols.push({ G, oiseaux, v });
    }
  }

  lueurs() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, 'rgba(255,214,140,1)'); g.addColorStop(0.5, 'rgba(255,190,110,.45)'); g.addColorStop(1, 'rgba(255,170,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const geo = new THREE.PlaneGeometry(7, 7); geo.rotateX(-Math.PI / 2);
    // Les mâts du port et du technopôle (la vieille ville a déjà les siens).
    for (const q of ['port', 'tech']) {
      const P = new Pate(); for (const [px, pz] of LAMPES[q]) P.cyl(0.09, 0.13, 3.4, '#2f3846', px, 0, pz).boule(0.3, '#ffe9a8', px, 3.55, pz, [1, 1.1, 1], 8);
      this.chez(q).add(poser(P));
    }
    this.mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    for (const [q, pts] of Object.entries(LAMPES)) for (const [px, pz] of pts) {
      const m = new THREE.Mesh(geo, this.mat); m.position.set(px, 0.18, pz); m.renderOrder = 1; m.raycast = () => {}; this.chez(q).add(m);
    }
  }

  animer(dt, t) {
    const V = this.v, nuit = V._nuit || 0;
    this.mat.opacity = nuit * 0.42;
    for (const a of this.autos) {
      if (a.q && !V.quartiersOuverts.has(a.q)) continue;
      a.d += a.vit * dt * a.sens; if (a.d > a.L) a.d = 0; else if (a.d < 0) a.d = a.L;
      const dx = a.u.x * a.sens, dz = a.u.y * a.sens;
      a.o.position.set(a.A.x + a.u.x * a.d - dz * 1.5, 0.12, a.A.y + a.u.y * a.d + dx * 1.5); a.o.rotation.y = Math.atan2(dx, dz);
    }
    for (const b of this.bateaux) {
      if (b.q && !V.quartiersOuverts.has(b.q)) continue;
      const L = b.z1 - b.z0; b.d = (b.d + b.vit * dt) % (2 * L);
      const retour = b.d > L, z = b.z0 + (retour ? 2 * L - b.d : b.d);
      b.o.position.set(V.berge(z) + (retour ? -0.8 : 0.8), Math.sin(t * 1.6 + b.z0) * 0.06, z); b.o.rotation.y = retour ? Math.PI : 0;
    }
    for (const c of this.chariots) c.o.position.x = 36 + Math.sin(t * 0.35 + c.phase) * 5;
    for (const vol of this.vols) {
      vol.G.visible = nuit < 0.5; if (!vol.G.visible) continue;
      vol.G.rotation.y += dt * vol.v;
      vol.oiseaux.forEach((o, i) => { const b = Math.sin(t * 7 + i * 1.7) * 0.55; for (const a of o.children) a.rotation.z = b * a.userData.s; });
    }
  }
}
