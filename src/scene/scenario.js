// Mise en scène des événements du jeu dans la ville : la voiture part en mission, le technicien travaille sur site.
import * as THREE from 'three';
import * as A from './assets.js';

export class Scenario {
  constructor({ jeu, ville, trafic, moteur, donnees }) {
    this.jeu = jeu; this.ville = ville; this.trafic = trafic; this.m = moteur; this.v = donnees;
    this.voiture = ville.voitures.get(donnees.vehiculesGares.find((g) => g.id)?.id || 'voiture_service');
    this.tech = null; this.etat = 'garee';
    jeu.on('missionLancee', (a) => this.partir(a));
    jeu.on('missionFinie', (a) => this.revenir(a));
  }

  itineraire(client, sens) {
    const it = this.v.itineraires;
    if (client.batiment && it[`agence_${client.batiment}`]) return { pts: sens === 'aller' ? it[`agence_${client.batiment}`] : it[`${client.batiment}_agence`], dehors: false };
    return { pts: sens === 'aller' ? it.agence_exterieur : it.exterieur_agence, dehors: true };
  }

  async partir(a) {
    if (!this.voiture || this.etat !== 'garee') return; // une seule voiture animée : les autres missions partent hors champ
    this.affaireId = a.id;
    const c = this.jeu.client(a.client);
    const { pts, dehors } = this.itineraire(c, 'aller');
    const o = this.voiture.objet, p = this.voiture.place;
    this.etat = 'route';
    await this.trafic.trajet(o, [[p.x, p.z], ...pts], this.v.camera.vitesseMission || 8, dehors);
    if (dehors) o.visible = false;
    else this.poserTechnicien(this.v.itineraires[`site_${c.batiment}`] || [pts[pts.length - 1], pts[pts.length - 1]]);
    this.etat = 'site';
    if (this.retourDemande) { const r = this.retourDemande; this.retourDemande = null; this.revenir(r); }
  }

  async revenir(a) {
    if (!this.voiture || a.id !== this.affaireId) return;
    if (this.etat === 'route') { this.retourDemande = a; return; }
    if (this.etat !== 'site') return;
    const c = this.jeu.client(a.client);
    const { pts, dehors } = this.itineraire(c, 'retour');
    this.enleverTechnicien();
    const o = this.voiture.objet, p = this.voiture.place;
    o.visible = true;
    this.etat = 'route';
    await this.trafic.trajet(o, [...pts, [p.x, p.z]], this.v.camera.vitesseMission || 8, dehors);
    o.scale.setScalar(1);
    this.etat = 'garee'; this.affaireId = null;
  }

  // Le technicien descend de la voiture et fait des allers-retours sur le site.
  poserTechnicien([[x0, z0], [x1, z1]]) {
    const url = A.chemin('characters', 'character-worker');
    if (!A.estCharge(url)) return;
    const { scene, animations } = A.copieAnimee(url);
    scene.scale.setScalar(this.v.echelles.characters);
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(scene);
    mixer.clipAction(animations.find((c) => c.name === 'walk')).play();
    const a = new THREE.Vector3(x0, 0.15, z0), b = new THREE.Vector3(x1, 0.15, z1);
    scene.position.copy(a);
    this.m.scene.add(scene);
    this.tech = { objet: scene, mixer, a, b, k: 0, sens: 1 };
  }
  enleverTechnicien() { if (this.tech) { this.m.scene.remove(this.tech.objet); this.tech = null; } }

  animer(dt) {
    const t = this.tech; if (!t) return;
    t.k += dt * 1.3 / Math.max(1, t.a.distanceTo(t.b)) * t.sens;
    if (t.k > 1 || t.k < 0) { t.sens *= -1; t.k = Math.max(0, Math.min(1, t.k)); }
    t.objet.position.lerpVectors(t.a, t.b, t.k);
    const d = t.b.clone().sub(t.a).multiplyScalar(t.sens); t.objet.rotation.y = Math.atan2(d.x, d.z);
    t.mixer.update(dt);
  }
}
