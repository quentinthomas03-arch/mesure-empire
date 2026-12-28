// La campagne autour de la ville : champs, bosquets, forêts, collines, étang, fermes et routes qui filent jusqu'au bord de
// l'écran. Tout est dessiné ici, en paquets (instances ou formes fusionnées), pour rester léger sur téléphone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matiere } from './matiere.js';
import { Pate } from './mobilier.js';

export const PORTEE = 340; // demi-côté du paysage, en mètres
const NEIGEUX = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), 'objet');
const habiller = (g) => { g.traverse((o) => { if (o.isMesh) { o.material = NEIGEUX; o.castShadow = false; o.raycast = () => {}; } }); return g; };
const alea = (g) => () => { g = (g * 16807) % 2147483647; return g / 2147483647; };

export class Alentours {
  constructor(ville) {
    this.v = ville; this.g = new THREE.Group(); ville.groupe.add(this.g);
    this.hz = alea(4321); this.pris = []; this.collines = []; this.tournants = [];
    this.sol(); this.routes(); this.releves(); this.etang(); this.champs(); this.hameaux(); this.eoliennes(); this.troupeaux(); this.forets();
  }

  // Peut-on poser quelque chose en (x, z) ? m : marge autour.
  libre(x, z, m = 0) {
    const V = this.v.v, H = V.taille / 2, r = V.riviere;
    if (Math.abs(x) > PORTEE - 6 || Math.abs(z) > PORTEE - 6) return false;
    if (Math.abs(x) < H + 1 + m && Math.abs(z) < H + 1 + m) return false;
    for (const q of V.quartiers || []) { const p = q.plaque; if (x > p.x0 - m - 1 && x < p.x1 + m + 1 && z > p.z0 - m - 1 && z < p.z1 + m + 1) return false; }
    if (Math.abs(x - this.v.berge(z)) < r.largeur / 2 + 2 + m) return false;
    for (const s of this.troncons) if (x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m) return false;
    return !this.pris.some((p) => x > p.x0 - m && x < p.x1 + m && z > p.z0 - m && z < p.z1 + m);
  }
  rectLibre(x, z, l, p, m = 1) {
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) if (!this.libre(x - l / 2 + l * i / 4, z - p / 2 + p * j / 4, m)) return false;
    return true;
  }
  prendre(x, z, l, p) { this.pris.push({ x0: x - l / 2, x1: x + l / 2, z0: z - p / 2, z1: z + p / 2 }); }

  // La plaine, fendue par la rivière, au ras du sol de la ville.
  sol() {
    const W = PORTEE, demi = this.v.v.riviere.largeur / 2;
    const zs = []; for (let z = -W; z <= W + 0.01; z += 3) zs.push(z);
    const P = (x, z) => new THREE.Vector2(x, -z);
    const herbe = matiere(new THREE.MeshStandardMaterial({ roughness: 0.97, envMapIntensity: 0.25 }), 'herbe'); herbe.color.set(this.v.teinteHerbe);
    const berge = new THREE.MeshStandardMaterial({ color: '#a98a5c', roughness: 1 });
    for (const [bord, s] of [[-W, -1], [W, 1]]) {
      const forme = new THREE.Shape([P(bord, -W), ...zs.map((z) => P(this.v.berge(z) + s * demi, z)), P(bord, W)]);
      const g = new THREE.ExtrudeGeometry(forme, { depth: 1.3, bevelEnabled: false });
      g.rotateX(-Math.PI / 2); g.translate(0, -1.36, 0);
      const m = new THREE.Mesh(g, [herbe, berge]); m.receiveShadow = true; m.raycast = () => {}; this.g.add(m);
    }
    this.herbe = herbe;
  }

  // Les routes de la ville continuent jusqu'à l'horizon.
  routes() {
    const V = this.v.v, T = V.tuile, W = PORTEE;
    const est = 6 * T + T / 2, sud = 4 * T + T / 2;
    // [x0, z0, x1, z1] de l'axe de chaque tronçon.
    const axes = [[-W, T, -est, T], [est, T, W, T], [T, -W, T, -82], [-3 * T, sud, -3 * T, W], [-W, -112, W, -112], [-132, -112, -132, T], [80, 63, W, 63], [80, -35, W, -35]];
    const P = new Pate(), L = 5.4;
    this.troncons = [];
    for (const [x0, z0, x1, z1] of axes) {
      const hor = z0 === z1, long = hor ? Math.abs(x1 - x0) : Math.abs(z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const y = hor && z0 !== T ? 0.006 : 0;
      P.boite(hor ? long : L + 1.6, 0.04, hor ? L + 1.6 : long, '#c9c4b8', cx, -0.045 + y, cz).boite(hor ? long : L, 0.04, hor ? L : long, '#6d737d', cx, -0.028 + y, cz);
      for (let d = 2; d < long - 2; d += 5) {
        const x = hor ? Math.min(x0, x1) + d : cx, z = hor ? cz : Math.min(z0, z1) + d;
        if (hor && Math.abs(x - this.v.berge(z)) < V.riviere.largeur / 2 + 1) continue;
        P.boite(hor ? 2.4 : 0.22, 0.02, hor ? 0.22 : 2.4, '#f2efe6', x, 0.008 + y, z);
      }
      this.troncons.push({ x0: Math.min(x0, x1) - (hor ? 0 : 5), x1: Math.max(x0, x1) + (hor ? 0 : 5), z0: Math.min(z0, z1) - (hor ? 5 : 0), z1: Math.max(z0, z1) + (hor ? 5 : 0) });
    }
    // Un pont de pierre là où la route du nord enjambe la rivière.
    const x = this.v.berge(-112), l = V.riviere.largeur + 3;
    P.boite(l, 0.5, L + 2, '#b9b2a4', x, -0.4, -112).boite(l, 0.06, L, '#6d737d', x, 0.1, -112);
    for (const s of [-1, 1]) P.boite(l, 0.7, 0.35, '#d5cfc2', x, 0.1, -112 + s * (L / 2 + 0.8));
    this.g.add(habiller(P.fin()));
  }

  // Les collines, loin derrière.
  releves() {
    const liste = [[-150, -190, 62, 17], [-60, -230, 80, 24], [90, -185, 58, 15], [190, -140, 66, 20], [-225, -40, 70, 19], [235, 60, 72, 18], [-200, 130, 58, 14], [130, 200, 75, 19], [-70, 235, 66, 16], [40, -260, 70, 22]];
    for (const [x, z, R, h] of liste) {
      const g = new THREE.SphereGeometry(1, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2);
      const m = new THREE.Mesh(g, this.herbe); m.position.set(x, -0.1, z); m.scale.set(R, h, R * 0.82); m.receiveShadow = true; m.raycast = () => {}; this.g.add(m);
      this.collines.push({ x, z, R, h });
    }
  }
  hauteur(x, z) {
    let y = 0;
    for (const c of this.collines) { const d = ((x - c.x) / c.R) ** 2 + ((z - c.z) / (c.R * 0.82)) ** 2; if (d < 1) y = Math.max(y, -0.1 + c.h * Math.sqrt(1 - d)); }
    return y;
  }

  // Un étang avec sa berge, ses roseaux et un ponton.
  etang() {
    const x = -72, z = 62, P = new Pate();
    const disque = (rx, rz, c, y, dx = 0, dz = 0) => { const g = new THREE.CylinderGeometry(1, 1, 0.04, 40); g.scale(rx, 1, rz); g.translate(x + dx, y, z + dz); P.met(g, c); };
    disque(17, 12, '#d8c393', -0.04); disque(15.4, 10.4, '#4fb4cc', -0.015); disque(10, 6.4, '#3a9cba', 0.0, 1, 0.5);
    for (let i = 0; i < 46; i++) { const a = this.hz() * 6.283, k = 0.98 + this.hz() * 0.08; P.cyl(0.03, 0.09, 0.8 + this.hz() * 0.8, '#7fa04a', x + Math.cos(a) * 16 * k, 0, z + Math.sin(a) * 11 * k); }
    P.boite(2, 0.18, 7, '#a9774a', x + 2, 0.12, z - 9.5); for (const dz of [-12, -9, -6.5]) for (const dx of [1.1, 2.9]) P.cyl(0.14, 0.14, 0.55, '#7d5433', x + dx, -0.1, z + dz);
    P.boite(2.6, 0.45, 1.3, '#c2533d', x - 4, 0, z + 2).boite(2, 0.12, 0.8, '#f2e3c4', x - 4, 0.4, z + 2);
    for (const [dx, dz] of [[5, 3], [6.3, 4.1], [-8, -2]]) P.boule(0.4, '#ffffff', x + dx, 0.25, z + dz, [1.4, 0.8, 1], 8).boule(0.22, '#ffffff', x + dx + 0.5, 0.65, z + dz, [1, 1, 1], 8).boule(0.1, '#ffa62e', x + dx + 0.75, 0.62, z + dz, [1.4, 0.7, 0.8], 6);
    this.g.add(habiller(P.fin())); this.prendre(x, z, 37, 27);
  }

  // Le damier des cultures : blé, colza, labour, maïs, lavande, avec leurs sillons et des meules.
  champs() {
    const GENRES = [['#e2c25c', '#cda843'], ['#f1d93f', '#d9bf2b'], ['#a5764f', '#8a5f3d'], ['#7fae45', '#5f9236'], ['#9b86c9', '#7f9a55'], ['#cfd27a', '#aebc5a']];
    const P = new Pate(); let n = 0;
    for (let essais = 0; essais < 900 && n < 70; essais++) {
      const proche = essais < 450, R = proche ? 125 : 250;
      const x = Math.round((this.hz() - 0.5) * 2 * R / 6) * 6, z = Math.round((this.hz() - 0.5) * 2 * R / 6) * 6;
      const l = 14 + Math.floor(this.hz() * 4) * 4, p = 12 + Math.floor(this.hz() * 4) * 4;
      if (!this.rectLibre(x, z, l, p, 2) || this.hauteur(x - l / 2, z - p / 2) || this.hauteur(x + l / 2, z + p / 2)) continue;
      const [fond, rang] = GENRES[Math.floor(this.hz() * GENRES.length)], sens = this.hz() < 0.5;
      P.boite(l, 0.06, p, fond, x, -0.075, z);
      for (let d = 1; d < (sens ? p : l) - 0.6; d += 1.7) P.boite(sens ? l - 0.8 : 0.6, 0.14, sens ? 0.6 : p - 0.8, rang, sens ? x : x - l / 2 + d, -0.06, sens ? z - p / 2 + d : z);
      if (fond === '#e2c25c' && this.hz() < 0.8) for (let i = 0; i < 4; i++) P.cyl(0.75, 0.75, 1.1, '#e9c96a', x + (this.hz() - 0.5) * (l - 3), 0.7, z + (this.hz() - 0.5) * (p - 3), 'x');
      // Une clôture de bois sur deux côtés.
      if (this.hz() < 0.45) { for (let d = 0; d <= l; d += 2.6) P.boite(0.16, 0.9, 0.16, '#8d6440', x - l / 2 + d, -0.05, z + p / 2 + 0.6); P.boite(l, 0.1, 0.09, '#a57a50', x, 0.55, z + p / 2 + 0.6); }
      this.prendre(x, z, l + 2.5, p + 2.5); n++;
    }
    this.g.add(habiller(P.fin()));
  }

  maison(P, x, z, r, mur, toit, k = 1) {
    const l = 5 * k, p = 4 * k, h = 2.8 * k, c = Math.cos(r), s = Math.sin(r);
    P.boite(l, h, p, mur, x, 0, z, r);
    const g = new THREE.CylinderGeometry(p * 0.66, p * 0.66, l * 1.08, 3); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); g.scale(1, 0.85, 1); g.rotateY(r); g.translate(x, h + p * 0.27, z); P.met(g, toit);
    P.boite(0.6 * k, 1.5 * k, 0.6 * k, '#b0583f', x + c * l * 0.3, h + 0.4 * k, z - s * l * 0.3);
    for (const d of [-1.4, 1.4]) P.boite(0.9 * k, 0.9 * k, 0.08, '#5a86b8', x + c * d * k + s * (p / 2 + 0.02), 1.1 * k, z - s * d * k + c * (p / 2 + 0.02), r);
    P.boite(0.9 * k, 1.7 * k, 0.08, '#8a5a38', x + s * (p / 2 + 0.03), 0, z + c * (p / 2 + 0.03), r);
  }

  // Des hameaux et des fermes au loin, dont un village avec son clocher.
  hameaux() {
    const P = new Pate(), MURS = ['#f3e6cc', '#f7d9c4', '#e8edf2', '#f5efe0', '#e9d3a8'], TOITS = ['#c0503c', '#a94f4a', '#7a6a86', '#c8703c'];
    const groupe = (cx, cz, n, rayon) => {
      let k = 0;
      for (let e = 0; e < n * 14 && k < n; e++) {
        const x = cx + (this.hz() - 0.5) * rayon * 2, z = cz + (this.hz() - 0.5) * rayon * 2;
        if (!this.rectLibre(x, z, 7, 6, 1)) continue;
        this.maison(P, x, z, Math.floor(this.hz() * 4) * Math.PI / 2, MURS[Math.floor(this.hz() * 5)], TOITS[Math.floor(this.hz() * 4)], 0.85 + this.hz() * 0.35); this.prendre(x, z, 8, 7); k++;
      }
    };
    // Le village : église puis maisons serrées.
    const ex = -104, ez = -58;
    if (this.rectLibre(ex, ez, 14, 10, 0)) {
      P.boite(10, 4.5, 6, '#efe6d2', ex, 0, ez).boite(3.4, 10, 3.4, '#efe6d2', ex - 6, 0, ez);
      const g = new THREE.CylinderGeometry(4, 4, 10.4, 3); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2); g.scale(1, 0.7, 1); g.translate(ex, 5.8, ez); P.met(g, '#8b5a52');
      const f = new THREE.ConeGeometry(2.6, 6, 4); f.rotateY(Math.PI / 4); f.translate(ex - 6, 13, ez); P.met(f, '#5d6f8c');
      P.boite(0.15, 1.6, 0.15, '#f2c14e', ex - 6, 16, ez).boite(0.7, 0.15, 0.15, '#f2c14e', ex - 6, 17, ez);
      this.prendre(ex - 1, ez, 17, 10);
    }
    groupe(ex, ez, 14, 24); groupe(116, 46, 9, 20); groupe(-96, 104, 7, 18); groupe(56, -128, 8, 20); groupe(30, 132, 6, 18); groupe(-170, 30, 7, 22);
    // Deux granges rouges avec silo.
    for (const [x, z] of [[98, -30], [-52, 108], [106, 98]]) {
      if (!this.rectLibre(x, z, 15, 9, 0)) continue;
      this.maison(P, x - 2, z, 0, '#b9483a', '#6e6a70', 1.5);
      P.cyl(1.8, 1.8, 7, '#d9dde2', x + 5, 0, z).boule(1.8, '#8d98a8', x + 5, 7, z, [1, 0.6, 1]); this.prendre(x, z, 16, 10);
    }
    this.g.add(habiller(P.fin()));
  }

  eoliennes() {
    for (const [x, z] of [[92, -176], [114, -190], [72, -196], [-214, -52], [-226, -22]]) {
      const y = this.hauteur(x, z), P = new Pate().cyl(0.35, 0.8, 22, '#f4f6f8', x, y - 0.5, z).boule(0.9, '#e4e8ee', x, y + 21.6, z + 0.2, [0.8, 0.8, 1.3]);
      this.g.add(habiller(P.fin()));
      const R = new Pate(); for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(0.75, 10, 0.18); g.translate(0, 5.2, 0); g.rotateZ(i * Math.PI * 2 / 3); R.met(g, '#ffffff'); }
      const rotor = habiller(R.fin()); rotor.position.set(x, y + 21.6, z + 1.6); rotor.rotation.z = this.hz() * 6; this.g.add(rotor); this.tournants.push(rotor);
    }
  }

  // Vaches et moutons dans leurs prés.
  troupeaux() {
    const P = new Pate();
    for (const [cx, cz, genre, n] of [[78, 62, 'vache', 7], [-64, -74, 'mouton', 9], [-58, 46, 'vache', 5], [64, -100, 'mouton', 8]]) {
      if (!this.rectLibre(cx, cz, 16, 13, 0)) continue;
      for (let d = -8; d <= 8; d += 2.6) for (const s of [-1, 1]) P.boite(0.16, 0.9, 0.16, '#8d6440', cx + d, -0.05, cz + s * 6.5).boite(0.16, 0.9, 0.16, '#8d6440', cx + s * 8, -0.05, cz + d * 0.8);
      for (const s of [-1, 1]) P.boite(16, 0.1, 0.09, '#a57a50', cx, 0.55, cz + s * 6.5).boite(0.09, 0.1, 13, '#a57a50', cx + s * 8, 0.55, cz);
      for (let i = 0; i < n; i++) {
        const x = cx + (this.hz() - 0.5) * 13, z = cz + (this.hz() - 0.5) * 10, v = genre === 'vache', r = this.hz() < 0.5 ? 1 : -1;
        P.boule(v ? 0.75 : 0.6, v ? '#f6f3ee' : '#faf7ef', x, v ? 0.95 : 0.75, z, [1.35, 0.85, 0.85], 9).boule(v ? 0.38 : 0.3, v ? '#f6f3ee' : '#4a4140', x + r * (v ? 1.15 : 0.85), v ? 1.3 : 0.95, z, [1.1, 0.9, 0.85], 8);
        if (v) P.boule(0.35, '#3a3232', x - r * 0.2, 1.4, z + 0.2, [1.3, 0.7, 1], 7).boule(0.3, '#3a3232', x + r * 0.45, 1.05, z + 0.5, [1, 1, 0.7], 7);
        for (const a of [-0.55, 0.55]) for (const b of [-0.28, 0.28]) P.boite(0.14, 0.5, 0.14, '#4a4140', x + a, 0, z + b);
      }
      this.prendre(cx, cz, 18, 15);
    }
    this.g.add(habiller(P.fin()));
  }

  // Bosquets près de la ville, grandes forêts au loin et sur les collines.
  forets() {
    const feuillu = () => {
      const l = [];
      for (const [x, y, z, r] of [[0, 2.7, 0, 1.55], [0.9, 2.2, 0.3, 1.05], [-0.8, 2.35, -0.3, 1.1]]) { const g = new THREE.IcosahedronGeometry(r, l.length ? 0 : 1); g.translate(x, y, z); l.push(g); }
      return mergeGeometries(l);
    };
    const sapin = () => {
      const l = [];
      for (const [y, r, h] of [[1.7, 1.45, 2.5], [2.9, 1.1, 2.1], [4, 0.75, 1.7]]) { const g = new THREE.ConeGeometry(r, h, 6, 1, true); g.translate(0, y, 0); l.push(g.toNonIndexed()); }
      return mergeGeometries(l);
    };
    const arbres = [[], []];
    const bosquet = (cx, cz, n, rayon, resineux) => {
      for (let i = 0; i < n; i++) {
        const a = this.hz() * 6.283, d = Math.sqrt(this.hz()) * rayon, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
        if (!this.libre(x, z, 1.5)) continue;
        arbres[this.hz() < resineux ? 1 : 0].push([x, this.hauteur(x, z) - 0.1, z, 0.75 + this.hz() * 0.6]);
      }
    };
    // Lisière serrée autour de la ville, puis bosquets, puis massifs.
    for (let i = 0; i < 150; i++) bosquet((this.hz() - 0.5) * 230, (this.hz() - 0.5) * 230, 9, 6.5, this.hz() < 0.3 ? 0.9 : 0.15);
    for (let i = 0; i < 130; i++) { const a = this.hz() * 6.283, d = 120 + this.hz() * 190; bosquet(Math.cos(a) * d, Math.sin(a) * d, 26, 14, this.hz() < 0.45 ? 0.85 : 0.2); }
    for (const c of this.collines) bosquet(c.x, c.z, Math.round(c.R * 1.3), c.R * 0.75, 0.7);
    // Le long de la rivière.
    for (let z = -300; z <= 300; z += 7) for (const s of [-1, 1]) if (this.hz() < 0.6) bosquet(this.v.berge(z) + s * (7 + this.hz() * 4), z, 3, 2.5, 0.1);
    this.especes = [];
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
    // Quatre paquets par essence (un par quart de carte) : ce qui est hors de l'écran n'est pas dessiné.
    [[feuillu(), false], [sapin(), true]].forEach(([geo, persistant], k) => {
      const mat = matiere(new THREE.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.25, flatShading: true }), 'feuillage');
      for (let quart = 0; quart < 4; quart++) {
        const L = arbres[k].filter(([x, , z]) => (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0) === quart); if (!L.length) continue;
        const im = new THREE.InstancedMesh(geo, mat, L.length); im.raycast = () => {}; im.receiveShadow = false;
        L.forEach(([x, y, z, e], i) => { q.setFromAxisAngle(Y, (i * 2.4) % 6.283); m.compose(p.set(x, y, z), q, s.set(e, e, e)); im.setMatrixAt(i, m); });
        im.computeBoundingSphere(); this.g.add(im); this.especes.push({ im, persistant, n: L.length });
      }
    });
    this.saison('ete');
  }

  saison(nom) {
    const c = new THREE.Color();
    const VERTS = { printemps: ['#72b04b', '#8cc254', '#5f9f47'], ete: ['#5f9c43', '#74ad49', '#4d8a3d'], automne: ['#d9822b', '#cfa136', '#8a9a3e'], hiver: ['#b98a5e', '#cba06a', '#8f9f78'] };
    const SAPINS = ['#3f7a4c', '#487f4f', '#356b45'];
    for (const e of this.especes || []) {
      const L = e.persistant ? SAPINS : VERTS[nom] || VERTS.ete;
      for (let i = 0; i < e.n; i++) { c.set(L[(i * 7) % 3]).multiplyScalar(0.9 + ((i * 53) % 23) / 110); e.im.setColorAt(i, c); }
      e.im.instanceColor.needsUpdate = true;
    }
  }

  animer(dt) { for (const r of this.tournants) r.rotation.z -= dt * 0.9; }
}
