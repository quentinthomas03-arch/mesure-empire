// Foule : petits personnages qui marchent sur les trottoirs (modèles animés Kenney).
import * as THREE from 'three';
import * as A from './assets.js';
import { unirPersonnage } from './fusion.js';

const GILETS = ['#ff9b3d', '#ffd23f', '#2f7df6'];

export class Foule {
  constructor(moteur, ville, donnees, nombre) {
    this.m = moteur; this.v = donnees; this.marcheurs = []; this.ville = ville; this.obstacles = null;
    this.groupe = new THREE.Group(); moteur.scene.add(this.groupe);
    let s = 99; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const chemins = donnees.pietons.chemins.map((c) => c.map(([x, z]) => new THREE.Vector3(x, 0.15, z)));
    const longueurs = chemins.map((c) => { let L = 0; for (let i = 1; i < c.length; i++) L += c[i].distanceTo(c[i - 1]); return L; });
    // 1.8 : en plus, quelques passants dans chaque nouveau quartier (visibles quand il est ouvert).
    const extra = [];
    for (const [q, liste] of Object.entries(donnees.pietons.quartiers || {})) for (let i = 0; i < Math.max(2, Math.round(nombre / 7)); i++) {
      const pts = liste[i % liste.length].map(([x, z]) => new THREE.Vector3(x, 0.15, z)); let L = 0; for (let j = 1; j < pts.length; j++) L += pts[j].distanceTo(pts[j - 1]);
      extra.push({ q, pts, L });
    }
    for (let i = 0; i < nombre + extra.length; i++) {
      const E = extra[i - nombre];
      const nomModele = donnees.pietons.modeles[i % donnees.pietons.modeles.length];
      const url = A.chemin('characters', nomModele);
      if (!A.estCharge(url)) continue;
      const { scene, animations } = A.copieAnimee(url);
      scene.scale.setScalar(donnees.echelles.characters * (0.92 + r() * 0.16));
      scene.traverse((o) => { if (o.isMesh) { o.castShadow = /torso|body/i.test(o.name); o.receiveShadow = false; o.frustumCulled = false; } });
      unirPersonnage(scene, url);
      const mixer = new THREE.AnimationMixer(scene);
      const clip = animations.find((a) => a.name === 'walk');
      const action = mixer.clipAction(clip); action.play(); action.time = r() * clip.duration;
      const k = Math.floor(r() * chemins.length), ch = E ? E.pts : chemins[k], L = E ? E.L : longueurs[k];
      this.groupe.add(scene);
      this.marcheurs.push({ objet: scene, mixer, action, quartier: E && E.q, chemin: ch, L, d: r() * L, sens: r() < 0.5 ? 1 : -1,
        vitesse: 1.15 + r() * 0.45, decal: (r() - 0.5) * 1.4, pause: 0 });
    }
    this.tmp = new THREE.Vector3(); this.dir = new THREE.Vector3();
  }

  point(c, d, out, dir) {
    let reste = d;
    for (let i = 1; i < c.length; i++) {
      const l = c[i].distanceTo(c[i - 1]);
      if (reste <= l || i === c.length - 1) { const k = Math.min(1, reste / l); out.lerpVectors(c[i - 1], c[i], k); dir.subVectors(c[i], c[i - 1]).normalize(); return; }
      reste -= l;
    }
  }

  // Emprise au sol de chaque bâtiment (calculée une fois, quand tout est posé).
  calculerObstacles() {
    const box = new THREE.Box3();
    this.obstacles = [];
    for (const b of this.ville.batiments.values()) {
      if (b.def.traversable) continue;
      box.setFromObject(b.objet);
      if (box.isEmpty()) continue;
      this.obstacles.push({ b, x0: box.min.x - 0.35, x1: box.max.x + 0.35, z0: box.min.z - 0.35, z1: box.max.z + 0.35 });
    }
  }
  // Un passant qui entrerait dans un bâtiment visible est remis sur le bord le plus proche.
  horsDesMurs(p) {
    for (const o of this.obstacles) {
      if (!o.b.objet.visible || p.x <= o.x0 || p.x >= o.x1 || p.z <= o.z0 || p.z >= o.z1) continue;
      const d = [p.x - o.x0, o.x1 - p.x, p.z - o.z0, o.z1 - p.z], m = Math.min(...d);
      if (m === d[0]) p.x = o.x0; else if (m === d[1]) p.x = o.x1; else if (m === d[2]) p.z = o.z0; else p.z = o.z1;
    }
  }

  animer(dt) {
    if (!this.obstacles) this.calculerObstacles();
    const V = this.m.camera.projectionMatrix.clone().multiply(this.m.camera.matrixWorldInverse);
    for (const w of this.marcheurs) {
      if (w.quartier && !this.ville.quartiersOuverts.has(w.quartier)) { w.objet.visible = false; continue; }
      this.tmp.copy(w.objet.position).applyMatrix4(V); const vu = w.objet.visible = Math.abs(this.tmp.x) < 1.15 && Math.abs(this.tmp.y) < 1.15;
      if (w.pause > 0) { w.pause -= dt; if (w.pause <= 0) w.action.paused = false; continue; }
      w.d += w.vitesse * dt * w.sens;
      if (w.d > w.L || w.d < 0) { w.sens *= -1; w.d = THREE.MathUtils.clamp(w.d, 0, w.L); if (Math.random() < 0.3) { w.pause = 1 + Math.random() * 3; w.action.paused = true; } }
      this.point(w.chemin, w.d, this.tmp, this.dir);
      if (w.sens < 0) this.dir.negate();
      // léger décalage sur le côté pour ne pas marcher en file indienne
      w.objet.position.set(this.tmp.x - this.dir.z * w.decal, this.tmp.y, this.tmp.z + this.dir.x * w.decal);
      this.horsDesMurs(w.objet.position);
      const cibleRot = Math.atan2(this.dir.x, this.dir.z);
      let dr = cibleRot - w.objet.rotation.y; dr = Math.atan2(Math.sin(dr), Math.cos(dr));
      w.objet.rotation.y += dr * Math.min(1, dt * 8);
      if (vu) w.mixer.update(dt * w.vitesse * 0.85);
    }
  }
}
