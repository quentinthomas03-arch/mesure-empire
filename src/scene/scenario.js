// Mise en scène des missions dans la ville (1.2) : chaque mission a sa voiture bleue qui roule par les routes
// jusqu'au client, se gare, et son technicien qui travaille devant le bâtiment avec l'appareil du métier.
import * as THREE from 'three';
import * as A from './assets.js';
import { instrument } from './interieur.js';
import { vetir, tenueEquipe } from './allure.js';

const VOIE = 1.6;          // décalage de la voie de droite par rapport à l'axe de la route
const MAX_ANIMEES = 4;     // au-delà, la mission est montrée par l'appareil seul devant le client

export class Scenario {
  constructor({ jeu, ville, trafic, moteur, donnees }) {
    this.jeu = jeu; this.ville = ville; this.trafic = trafic; this.m = moteur; this.v = donnees;
    this.service = ville.voitures.get(donnees.vehiculesGares.find((g) => g.id)?.id || 'voiture_service');
    this.equipes = new Map();  // affaire → { o, propre, etat, tech, appareil, geos, retour }
    this.devant = new Map();   // affaire → appareil seul devant le client (missions hors champ)
    jeu.on('missionLancee', (a) => this.partir(a));
    jeu.on('missionFinie', (a) => this.revenir(a));
  }

  // ---------- Itinéraires sur la grille des routes ----------
  cellules() {
    const ouverts = this.ville.quartiersOuverts || new Set();
    const c = [...this.v.routes.cellules, ...(this.v.quartiers || []).filter((q) => ouverts.has(q.id)).flatMap((q) => q.routes || [])];
    return new Set(c.map(([i, j]) => i + ',' + j));
  }
  cellule(x, z) { const T = this.v.tuile; return [Math.round(x / T), Math.round(z / T)]; }

  chemin(depart, cible, cles) {
    const k = (c) => c[0] + ',' + c[1];
    const prec = new Map([[k(depart), null]]); const file = [depart];
    while (file.length) {
      const c = file.shift();
      if (c[0] === cible[0] && c[1] === cible[1]) { const r = []; for (let x = c; x; x = prec.get(k(x))) r.unshift(x); return r; }
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = [c[0] + di, c[1] + dj];
        if (cles.has(k(n)) && !prec.has(k(n))) { prec.set(k(n), c); file.push(n); }
      }
    }
    return null;
  }

  // Cellules → points sur la voie de droite (un point par virage).
  points(cells) {
    const T = this.v.tuile, droite = ([dx, dz]) => [-dz, dx];
    const dir = (a, b) => [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])];
    const pts = [];
    for (let n = 0; n < cells.length; n++) {
      const [i, j] = cells[n], cx = i * T, cz = j * T;
      const dIn = n > 0 ? dir(cells[n - 1], cells[n]) : null, dOut = n < cells.length - 1 ? dir(cells[n], cells[n + 1]) : null;
      if (dIn && dOut && dIn[0] === dOut[0] && dIn[1] === dOut[1]) continue;
      const o = [0, 0];
      for (const d of [dIn, dOut]) if (d) { const r = droite(d); o[0] += r[0] * VOIE; o[1] += r[1] * VOIE; }
      pts.push([cx + o[0], cz + o[1]]);
    }
    return pts;
  }

  // Devant de la façade du bâtiment du client.
  facade(b) {
    const r = ((b.def.rot || 0) * Math.PI) / 180, d = (b.taille ? b.taille.z / 2 : 3) + 1.4;
    const p = b.objet ? b.objet.position : b.ancre;
    return [p.x + Math.sin(r) * d, p.z + Math.cos(r) * d];
  }

  itineraire(c) {
    const b = c && c.batiment && this.ville.batiments.get(c.batiment);
    if (!b || !b.objet || !b.objet.visible) return null;
    const it = this.v.itineraires, sortie = it.agence_exterieur.slice(0, 2), entree = it.exterieur_agence.slice(-2);
    const cles = this.cellules(), f = this.facade(b);
    let cible = null, best = Infinity;
    for (const s of cles) { const [i, j] = s.split(',').map(Number); const d = Math.hypot(i * this.v.tuile - f[0], j * this.v.tuile - f[1]); if (d < best) { best = d; cible = [i, j]; } }
    if (!cible || best > this.v.tuile * 3) return null;
    const dA = this.cellule(...sortie[1]), dR = this.cellule(...entree[0]);
    const aller = this.chemin(dA, cible, cles), retour = this.chemin(cible, dR, cles);
    if (!aller || !retour) return null;
    const pa = aller.length > 1 ? this.points(aller) : [sortie[1]], pr = retour.length > 1 ? this.points(retour) : [];
    return { aller: [...sortie, ...pa], retour: [...pr, ...entree], gare: pa[pa.length - 1], facade: f };
  }

  // ---------- Départ, travail sur site, retour ----------
  async partir(a) {
    if (this.equipes.has(a.id) || this.devant.has(a.id)) return;
    const c = this.jeu.client(a.client), I = this.itineraire(c);
    if (!I || this.equipes.size >= MAX_ANIMEES) return this.poserDevant(a);
    let o, propre = false, depart;
    const G = this.jeu.gammeFlotte ? this.jeu.gammeFlotte() : {}, modele = G.modele || 'cars/van';
    const libre = this.service && ![...this.equipes.values()].some((e) => !e.propre);
    if (libre) { o = this.service.objet; depart = [this.service.place.x, this.service.place.z]; }
    else { o = this.ville.voitureEquipe(modele, 'bleus'); propre = true; depart = I.aller[0]; this.m.scene.add(o); o.position.set(depart[0], 0.24, depart[1]); }
    const E = { a, o, propre, etat: 'route', I, c };
    this.equipes.set(a.id, E);
    await this.trafic.trajet(o, [depart, ...I.aller], this.v.camera.vitesseMission || 8, false);
    if (!this.equipes.has(a.id)) return;
    E.etat = 'site';
    this.poserTechnicien(E);
    if (E.retour) this.revenir(a);
  }

  async revenir(a) {
    this.enleverDevant(a.id);
    const E = this.equipes.get(a.id); if (!E) return;
    if (E.etat === 'route') { E.retour = true; return; }
    if (E.etat !== 'site') return;
    E.etat = 'retour';
    this.enleverTechnicien(E);
    const fin = E.propre ? [] : [[this.service.place.x, this.service.place.z]];
    await this.trafic.trajet(E.o, [E.I.gare, ...E.I.retour, ...fin], this.v.camera.vitesseMission || 8, false);
    if (E.propre) this.m.scene.remove(E.o);
    else { E.o.scale.setScalar(1); E.o.rotation.y = (this.service.place.rot || 0) * Math.PI / 180; }
    this.equipes.delete(a.id);
  }

  // Le technicien descend, marche jusqu'à la façade, pose l'appareil et travaille (geste de mesure).
  poserTechnicien(E) {
    const [gx, gz] = E.I.gare, [fx, fz] = E.I.facade;
    E.geos = [];
    const dx = fx - gx, dz = fz - gz, L = Math.hypot(dx, dz) || 1;
    E.appareil = instrument(E.c.metier, fx + (dz / L) * 0.8, 0.15, fz - (dx / L) * 0.8, E.geos);
    E.appareil.scale.setScalar(2.4);
    E.appareil.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    // Anneau bleu au sol : « une mission des Bleus ici ».
    const g = new THREE.RingGeometry(1.5, 1.9, 40); E.geos.push(g);
    E.anneau = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#2F7DF6', transparent: true, opacity: 0.8, depthWrite: false }));
    E.anneau.rotation.x = -Math.PI / 2; E.anneau.position.set(fx, 0.05, fz);
    // Colonne de lumière bleue : on repère d'un coup d'œil où travaillent les Bleus.
    const gc = new THREE.CylinderGeometry(1.4, 2, 12, 24, 1, true); E.geos.push(gc);
    E.colonne = new THREE.Mesh(gc, new THREE.MeshBasicMaterial({ color: '#3D8BFF', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    E.colonne.position.set(fx, 6, fz);
    // Losange bleu flottant au sommet, comme un repère de tâche.
    const gl = new THREE.OctahedronGeometry(0.9); E.geos.push(gl);
    E.losange = new THREE.Mesh(gl, new THREE.MeshStandardMaterial({ color: '#2F7DF6', emissive: '#2F7DF6', emissiveIntensity: 0.6, roughness: 0.4 }));
    E.losange.scale.set(1.1, 1.5, 1.1); E.losange.position.set(fx, 14, fz); this.m.scene.add(E.losange);
    this.m.scene.add(E.appareil, E.anneau, E.colonne);
    // C'est bien le technicien de la mission qu'on voit, casque sur la tête.
    const qui = this.jeu.e.equipe.find((t) => t.id === E.a.tech), choix = qui && qui.modele && A.estCharge(A.chemin('characters', qui.modele)) ? qui.modele : 'character-worker', url = A.chemin('characters', choix);
    if (!A.estCharge(url)) return;
    const { scene, animations } = A.copieAnimee(url);
    scene.scale.setScalar(this.v.echelles.characters * 1.25);
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    vetir(scene, tenueEquipe(true, qui && qui.joueur), choix);
    const mixer = new THREE.AnimationMixer(scene), clip = (n) => animations.find((c) => c.name === n);
    const marche = mixer.clipAction(clip('walk')), geste = mixer.clipAction(clip('interact-right') || clip('idle'));
    marche.play();
    scene.position.set(gx, 0.15, gz);
    this.m.scene.add(scene);
    E.tech = { objet: scene, mixer, marche, geste, a: new THREE.Vector3(gx, 0.15, gz), b: new THREE.Vector3(fx, 0.15, fz), k: 0, pause: 0, sens: 1 };
  }

  enleverTechnicien(E) {
    if (E.tech) { this.m.scene.remove(E.tech.objet); E.tech = null; }
    if (E.appareil) { this.m.scene.remove(E.appareil, E.anneau, E.colonne, E.losange); for (const g of E.geos) g.dispose(); E.appareil = null; }
  }

  // Missions hors champ (trop nombreuses ou client sans route) : l'appareil seul devant le bâtiment.
  poserDevant(a) {
    const c = this.jeu.client(a.client); if (!c || this.devant.has(a.id)) return;
    const b = this.ville.batiments.get(c.batiment); if (!b || !b.objet || !b.objet.visible) return;
    const [x, z] = this.facade(b), geos = [];
    const o = instrument(c.metier, x, 0.15, z, geos);
    o.scale.setScalar(2.4); o.traverse((m) => { if (m.isMesh) m.castShadow = true; });
    const anneau = new THREE.RingGeometry(0.55, 0.75, 32); geos.push(anneau);
    const r0 = new THREE.Mesh(anneau, new THREE.MeshBasicMaterial({ color: '#2F7DF6', transparent: true, opacity: 0.85, depthWrite: false }));
    r0.rotation.x = -Math.PI / 2; r0.position.y = 0.03; r0.userData.anneau = true; o.add(r0);
    this.m.scene.add(o); this.devant.set(a.id, { o, geos });
  }
  // Pendant la visite de l'atelier, le repère planté devant la porte ne cache pas la pièce.
  montrerRepere(id, oui) {
    const E = this.equipes.get(id) || {}, D = this.devant.get(id);
    for (const o of [E.appareil, E.anneau, E.colonne, E.losange, E.tech && E.tech.objet, D && D.o]) if (o) o.visible = oui;
  }
  // Une pièce est ouverte : les repères de mission alentour (losange, colonne, technicien) s'effacent, ils gêneraient la vue.
  cacherPres(def) {
    const suivre = (o) => { if (!o) return; const pres = !!def && Math.hypot(o.position.x - def.x, o.position.z - def.z) < 22; if (pres && o.visible) { o.visible = false; o.userData.efface = true; } else if (!pres && o.userData.efface) { o.visible = true; o.userData.efface = false; } };
    for (const E of this.equipes.values()) for (const o of [E.appareil, E.anneau, E.colonne, E.losange, E.tech && E.tech.objet]) suivre(o);
    for (const D of this.devant.values()) suivre(D.o);
  }
  enleverDevant(id) { const x = this.devant.get(id); if (!x) return; this.m.scene.remove(x.o); for (const g of x.geos) g.dispose(); this.devant.delete(id); }

  animer(dt) {
    const t = (this._t = (this._t || 0) + dt);
    for (const { o } of this.devant.values()) for (const c of o.children) if (c.userData.anneau) { const k = 1 + 0.25 * Math.sin(t * 3); c.scale.set(k, k, 1); }
    for (const E of this.equipes.values()) {
      if (E.anneau) { const k = 1 + 0.12 * Math.sin(t * 3); E.anneau.scale.set(k, k, 1); E.anneau.material.opacity = 0.6 + 0.3 * Math.sin(t * 3); E.colonne.material.opacity = 0.32 + 0.1 * Math.sin(t * 2); E.colonne.rotation.y = t * 0.5; E.losange.rotation.y = t * 2; E.losange.position.y = 14 + 0.6 * Math.sin(t * 2.5); }
      const T = E.tech; if (!T) continue;
      // Va-et-vient voiture ↔ façade, avec une longue pause de mesure devant l'appareil.
      if (T.pause > 0) {
        T.pause -= dt;
        if (T.pause <= 0) { T.geste.fadeOut(0.2); T.marche.reset().fadeIn(0.2).play(); }
      } else {
        T.k += (dt * 1.3 / Math.max(1, T.a.distanceTo(T.b))) * T.sens;
        if (T.k >= 1 || T.k <= 0) {
          T.k = Math.max(0, Math.min(1, T.k)); T.sens *= -1;
          T.pause = T.k >= 1 ? 6 : 1.2;
          T.marche.fadeOut(0.2); T.geste.reset().fadeIn(0.2).play();
        }
        T.objet.position.lerpVectors(T.a, T.b, T.k);
        const d = T.b.clone().sub(T.a).multiplyScalar(T.sens); T.objet.rotation.y = Math.atan2(d.x, d.z);
      }
      if (T.pause > 0 && T.k >= 1 && E.appareil) { const d = E.appareil.position.clone().sub(T.objet.position); T.objet.rotation.y = Math.atan2(d.x, d.z); }
      T.mixer.update(dt);
    }
  }
}
