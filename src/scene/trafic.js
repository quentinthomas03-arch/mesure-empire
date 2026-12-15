// Circulation : véhicules qui roulent sur les routes, et trajets des missions.
import * as THREE from 'three';
import * as A from './assets.js';

export class Trafic {
  constructor(moteur, ville, donnees) {
    this.m = moteur; this.ville = ville; this.v = donnees;
    this.groupe = new THREE.Group(); moteur.scene.add(this.groupe);
    this.voies = donnees.trafic.map((t, i) => ({
      def: t, pts: t.chemin.map(([x, z]) => new THREE.Vector3(x, 0.24, z)), attente: i * 2.5, vehicules: [], n: 0
    }));
    for (const v of this.voies) { let L = 0; for (let i = 1; i < v.pts.length; i++) L += v.pts[i].distanceTo(v.pts[i - 1]); v.L = L; }
    this.trajets = [];
    this.tmp = new THREE.Vector3(); this.dir = new THREE.Vector3();
  }

  nouveauVehicule(modele) {
    const o = this.ville.poser({ x: 0, z: 0, rot: 0 }, modele, this.v.echelles.cars);
    o.position.y = 0.24;
    this.groupe.add(o);
    return o;
  }

  point(pts, d, out, dir) {
    let reste = d;
    for (let i = 1; i < pts.length; i++) {
      const l = pts[i].distanceTo(pts[i - 1]);
      if (reste <= l || i === pts.length - 1) { out.lerpVectors(pts[i - 1], pts[i], Math.min(1, reste / l)); dir.subVectors(pts[i], pts[i - 1]).normalize(); return; }
      reste -= l;
    }
  }

  placer(o, pts, d, dt, L) {
    this.point(pts, d, this.tmp, this.dir);
    o.position.x = this.tmp.x; o.position.z = this.tmp.z;
    const r = Math.atan2(this.dir.x, this.dir.z);
    let dr = r - o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
    o.rotation.y += dt > 0 ? dr * Math.min(1, dt * 6) : dr;
    // Apparition et disparition douces aux bords du diorama.
    const H = this.v.taille / 2;
    const bord = Math.min(H + 2 - Math.abs(o.position.x), H + 2 - Math.abs(o.position.z));
    const k = THREE.MathUtils.clamp(bord / 4, 0, 1);
    o.scale.setScalar(k * 0.999 + 0.001);
    o.visible = k > 0.02;
    // petit rebond de suspension
    o.position.y = 0.24 + Math.abs(Math.sin(d * 1.7)) * 0.04;
  }

  animer(dt, ralenti) {
    for (const v of this.voies) {
      v.attente -= dt;
      if (v.attente <= 0 && !ralenti) {
        v.attente = v.def.intervalle * (0.7 + Math.random() * 0.8);
        const libre = v.vehicules.every((x) => x.d > 10);
        if (libre) { const modele = v.def.modeles[v.n++ % v.def.modeles.length]; v.vehicules.push({ o: this.nouveauVehicule(modele), d: 0, vit: v.def.vitesse * (0.85 + Math.random() * 0.3) }); }
      }
      for (let i = v.vehicules.length - 1; i >= 0; i--) {
        const c = v.vehicules[i];
        // ne pas rentrer dans celui de devant
        const devant = v.vehicules.filter((x) => x.d > c.d).reduce((m, x) => Math.min(m, x.d), Infinity);
        const vit = devant - c.d < 8 ? Math.min(c.vit, Math.max(0, (devant - c.d - 5)) * 1.5) : c.vit;
        c.d += vit * dt;
        if (c.d >= v.L) { this.groupe.remove(c.o); v.vehicules.splice(i, 1); continue; }
        this.placer(c.o, v.pts, c.d, dt, v.L);
      }
    }
    for (let i = this.trajets.length - 1; i >= 0; i--) {
      const t = this.trajets[i];
      t.d += t.vit * dt;
      const fin = t.d >= t.L;
      this.point(t.pts, Math.min(t.d, t.L), this.tmp, this.dir);
      t.o.position.x = this.tmp.x; t.o.position.z = this.tmp.z;
      const r = Math.atan2(this.dir.x, this.dir.z); let dr = r - t.o.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); t.o.rotation.y += dr * Math.min(1, dt * 6);
      if (t.cache) { const H = this.v.taille / 2; const bord = Math.min(H + 2 - Math.abs(t.o.position.x), H + 2 - Math.abs(t.o.position.z)); const k = THREE.MathUtils.clamp(bord / 4, 0, 1); t.o.scale.setScalar(k * 0.999 + 0.001); }
      if (fin) { this.trajets.splice(i, 1); t.resoudre(); }
    }
  }

  // Fait rouler un objet le long d'un itinéraire. Résout la promesse à l'arrivée.
  trajet(objet, points, vitesse = 9, cache = false) {
    const pts = points.map(([x, z]) => new THREE.Vector3(x, 0.24, z));
    let L = 0; for (let i = 1; i < pts.length; i++) L += pts[i].distanceTo(pts[i - 1]);
    return new Promise((resoudre) => this.trajets.push({ o: objet, pts, L, d: 0, vit: vitesse, resoudre, cache }));
  }
}
