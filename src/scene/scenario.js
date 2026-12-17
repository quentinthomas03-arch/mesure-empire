// Mise en scène des événements du jeu dans la ville : la voiture part en mission, le technicien travaille sur site.
import * as THREE from 'three';
import * as A from './assets.js';
import { instrument } from './interieur.js';

export class Scenario {
  constructor({ jeu, ville, trafic, moteur, donnees }) {
    this.jeu = jeu; this.ville = ville; this.trafic = trafic; this.m = moteur; this.v = donnees;
    this.voiture = ville.voitures.get(donnees.vehiculesGares.find((g) => g.id)?.id || 'voiture_service');
    this.tech = null; this.etat = 'garee';
    jeu.on('missionLancee', (a) => this.partir(a));
    jeu.on('missionFinie', (a) => this.revenir(a));
    // Chaque mission en cours se voit en ville : l'appareil du métier devant le bâtiment du client.
    this.devant = new Map();
    jeu.on('missionLancee', (a) => this.poserDevant(a));
    jeu.on('missionFinie', (a) => this.enleverDevant(a.id));
    for (const a of jeu.enMission()) this.poserDevant(a);
  }

  poserDevant(a) {
    const c = this.jeu.client(a.client); if (!c || this.devant.has(a.id) || this.v.itineraires[`site_${c.batiment}`]) return;
    const b = this.ville.batiments.get(c.batiment); if (!b || !b.objet.visible) return;
    const r = ((b.def.rot || 0) * Math.PI) / 180, d = (b.taille ? b.taille.z / 2 : 3) + 1.3, cote = (b.taille ? b.taille.x / 4 : 1);
    const p = b.objet.position, geos = [];
    const o = instrument(c.metier, p.x + Math.sin(r) * d + Math.cos(r) * cote, 0.15, p.z + Math.cos(r) * d - Math.sin(r) * cote, geos);
    o.scale.setScalar(2.4); o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    // Anneau bleu au sol : « une mission des Bleus ici ».
    const anneau = new THREE.RingGeometry(0.55, 0.75, 32); geos.push(anneau);
    const mA = new THREE.MeshBasicMaterial({ color: '#2F7DF6', transparent: true, opacity: 0.85, depthWrite: false });
    const r0 = new THREE.Mesh(anneau, mA); r0.rotation.x = -Math.PI / 2; r0.position.y = 0.03; r0.userData.anneau = true; o.add(r0);
    this.m.scene.add(o); this.devant.set(a.id, { o, geos });
  }
  animerDevant(t) { for (const { o } of this.devant.values()) for (const c of o.children) if (c.userData.anneau) { const k = 1 + 0.25 * Math.sin(t * 3); c.scale.set(k, k, 1); c.material.opacity = 0.55 + 0.3 * Math.sin(t * 3); } }
  enleverDevant(id) { const x = this.devant.get(id); if (!x) return; this.m.scene.remove(x.o); for (const g of x.geos) g.dispose(); this.devant.delete(id); }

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
    else { const site = this.v.itineraires[`site_${c.batiment}`] || [pts[pts.length - 1], pts[pts.length - 1]]; this.poserTechnicien(site); this.poserAppareil(c.metier, site); }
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
  // L'appareil du métier posé au bout du va-et-vient du technicien (pompe, sonomètre, dosimètre…).
  poserAppareil(metier, [[x0, z0], [x1, z1]]) {
    this.geosAppareil = []; const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1;
    this.appareil = instrument(metier, x1 + dz / L * 0.7, 0.15, z1 - dx / L * 0.7, this.geosAppareil);
    this.appareil.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    this.m.scene.add(this.appareil);
  }
  enleverTechnicien() {
    if (this.tech) { this.m.scene.remove(this.tech.objet); this.tech = null; }
    if (this.appareil) { this.m.scene.remove(this.appareil); for (const g of this.geosAppareil) g.dispose(); this.appareil = null; }
  }

  animer(dt) {
    this._t = (this._t || 0) + dt; if (this.devant && this.devant.size) this.animerDevant(this._t);
    const t = this.tech; if (!t) return;
    t.k += dt * 1.3 / Math.max(1, t.a.distanceTo(t.b)) * t.sens;
    if (t.k > 1 || t.k < 0) { t.sens *= -1; t.k = Math.max(0, Math.min(1, t.k)); }
    t.objet.position.lerpVectors(t.a, t.b, t.k);
    const d = t.b.clone().sub(t.a).multiplyScalar(t.sens); t.objet.rotation.y = Math.atan2(d.x, d.z);
    t.mixer.update(dt);
  }
}
