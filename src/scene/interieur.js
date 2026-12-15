// Intérieur d'un bâtiment vu en coupe, comme une maison de poupée (fiche : « La vue agence »).
// Quand on touche un bâtiment, son volume s'efface et on voit le sol, deux murs du fond,
// les meubles et les personnes qui travaillent. Tout vient de data/interieurs.json.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as A from './assets.js';

const RAD = Math.PI / 180;

export function listeModelesInterieurs(I, techniciens) {
  const s = new Set();
  for (const d of Object.values(I.interieurs)) {
    for (const m of d.meubles || []) s.add(A.chemin('furniture', m.m));
    for (const o of [...(d.ouvriers || []), ...(d.vaEtVient || [])]) s.add(A.chemin('characters', o.modele));
  }
  for (const t of [techniciens.joueur, techniciens.mentor, ...techniciens.recrues]) s.add(A.chemin('characters', t.modele));
  return [...s];
}

const mat = (couleur, extra = {}) => new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.85, metalness: 0, ...extra });

export class Interieur {
  constructor({ moteur, ville, donnees, echelles, jeu, D }) {
    this.m = moteur; this.ville = ville; this.I = donnees; this.ech = echelles; this.jeu = jeu; this.D = D;
    this.id = null; this.groupe = null; this.gens = []; this.cache = []; this.lueurs = [];
    this.surParole = null; // (personne, texte) : l'interface affiche une bulle
    this.prochaineParole = 3;
  }

  existe(id) { return !!this.I.interieurs[id]; }

  ouvrir(id) {
    if (this.id === id) { this.peupler(); return true; }
    this.fermer();
    const def = this.I.interieurs[id]; const b = this.ville.batiments.get(id);
    if (!def || !b) return false;
    this.id = id; this.def = def; this.bat = b;
    const d = b.def, t = b.taille, rot = (d.rot || 0) * RAD;
    const lx = Math.abs(Math.cos(rot)) * t.x + Math.abs(Math.sin(rot)) * t.z;
    const lz = Math.abs(Math.sin(rot)) * t.x + Math.abs(Math.cos(rot)) * t.z;
    this.lx = lx; this.lz = lz;
    // Le volume du bâtiment disparaît (on garde la zone de toucher).
    this.cache = [];
    for (const c of b.objet.children) if (c.visible && !c.userData.id) { c.visible = false; this.cache.push(c); }
    // Bâtiments voisins qui cacheraient la vue.
    for (const v of def.masquer || []) { const o = this.ville.batiments.get(v); if (o && o.objet.visible) { o.objet.visible = false; this.cache.push(o.objet); } }
    const g = new THREE.Group(); g.position.set(d.x, 0.22, d.z);
    this.groupe = g; this.geos = [];
    const boite = (sx, sy, sz, m, r = 0.08) => { const geo = r > 0 ? new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(r, sx / 2, sy / 2, sz / 2)) : new THREE.BoxGeometry(sx, sy, sz); this.geos.push(geo); const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; };
    const H = def.hauteurMur || 3.5, ep = 0.32, solY = 0.35;
    // Sol.
    const sol = boite(lx - 0.2, solY, lz - 0.2, mat(def.sol), 0.14); sol.position.y = solY / 2; g.add(sol);
    // Murs du fond (côtés -z et -x) et murets de devant.
    const mMur = mat(def.murs), mPlinthe = mat(def.plinthe), mVitre = mat('#bfe0ff', { roughness: 0.2, emissive: '#5d8fc9', emissiveIntensity: 0.25 });
    const fond = boite(lx - 0.2, H, ep, mMur); fond.position.set(0, solY + H / 2, -lz / 2 + 0.1 + ep / 2); g.add(fond);
    const gauche = boite(ep, H, lz - 0.2, mMur); gauche.position.set(-lx / 2 + 0.1 + ep / 2, solY + H / 2, 0); g.add(gauche);
    const p1 = boite(lx - 0.2, 0.28, ep + 0.06, mPlinthe, 0.05); p1.position.set(0, solY + 0.14, -lz / 2 + 0.1 + ep / 2); g.add(p1);
    const p2 = boite(ep + 0.06, 0.28, lz - 0.2, mPlinthe, 0.05); p2.position.set(-lx / 2 + 0.1 + ep / 2, solY + 0.14, 0); g.add(p2);
    const devant = boite(lx - 0.2, 0.55, ep, mMur); devant.position.set(0, solY + 0.27, lz / 2 - 0.1 - ep / 2); g.add(devant);
    const droite = boite(ep, 0.55, lz - 0.2, mMur); droite.position.set(lx / 2 - 0.1 - ep / 2, solY + 0.27, 0); g.add(droite);
    for (const f of def.fenetres || []) {
      const v = f.mur === 'fond' ? boite(f.largeur, H * 0.42, 0.06, mVitre, 0.03) : boite(0.06, H * 0.42, f.largeur, mVitre, 0.03);
      if (f.mur === 'fond') v.position.set(f.x, solY + H * 0.55, -lz / 2 + 0.1 + ep + 0.02); else v.position.set(-lx / 2 + 0.1 + ep + 0.02, solY + H * 0.55, f.z);
      v.castShadow = false; g.add(v);
    }
    for (const r of def.tapis || []) { const o = boite(r.lx, 0.04, r.lz, mat(r.couleur), 0.02); o.position.set(r.x, solY + 0.02, r.z); o.castShadow = false; g.add(o); }
    for (const k of def.blocs || []) {
      const m = mat(k.couleur, k.emissif ? { emissive: k.couleur, emissiveIntensity: 0.9 } : {});
      const o = boite(k.lx, k.ly, k.lz, m, k.arrondi ?? 0.06); o.position.set(k.x, solY + (k.y || 0) + k.ly / 2, k.z); g.add(o);
      if (k.emissif) this.lueurs.push(m);
    }
    for (const mb of def.meubles || []) {
      if (mb.si && (this.jeu.e.pieces?.[mb.si.piece] || 1) < mb.si.min) continue; // décor gagné avec les étoiles
      const url = A.chemin('furniture', mb.m); if (!A.estCharge(url)) continue;
      g.add(this.objet(url, (this.I.echelleMeubles || 2.1) * (mb.s || 1), mb.x, solY + (mb.y || 0), mb.z, mb.rot || 0));
    }
    this.m.scene.add(g);
    this.solY = solY;
    this.peupler();
    return true;
  }

  // Un modèle centré sur son empreinte, posé au sol.
  objet(url, echelle, x, y, z, rotDeg) {
    const o = A.copie(url); o.scale.setScalar(echelle);
    const bb = new THREE.Box3().setFromObject(o); const c = bb.getCenter(new THREE.Vector3());
    o.position.set(-c.x, -bb.min.y, -c.z);
    const C = this.I.couleursMeubles || {};
    this.matieres ||= new Map();
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      const n = m.material && m.material.name;
      if (n && C[n]) {
        if (!this.matieres.has(n)) { const x = m.material.clone(); x.color.set(C[n]); x.roughness = n.startsWith('metal') ? 0.45 : 0.8; this.matieres.set(n, x); }
        m.material = this.matieres.get(n);
      }
    });
    const p = new THREE.Group(); p.add(o); p.position.set(x, y, z); p.rotation.y = rotDeg * RAD;
    return p;
  }

  personne(modele, x, z, rotDeg, anim, y = 0, nom = null, phrase = null) {
    const url = A.chemin('characters', modele); if (!A.estCharge(url)) return null;
    const { scene, animations } = A.copieAnimee(url);
    scene.scale.setScalar(this.ech.characters);
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    scene.position.set(x, this.solY + y, z); scene.rotation.y = rotDeg * RAD;
    const mixer = new THREE.AnimationMixer(scene);
    const clip = animations.find((a) => a.name === anim) || animations.find((a) => a.name === 'idle');
    const action = mixer.clipAction(clip); action.play(); action.time = Math.random() * clip.duration;
    const p = { objet: scene, mixer, animations, nom, phrase };
    this.groupeGens.add(scene); this.gens.push(p);
    return p;
  }

  // Les personnes présentes dépendent du jeu : techniciens à l'agence, technicien en mission sur le site.
  peupler() {
    if (!this.groupe) return;
    if (this.groupeGens) { this.groupe.remove(this.groupeGens); }
    this.groupeGens = new THREE.Group(); this.groupe.add(this.groupeGens); this.gens = [];
    const def = this.def, j = this.jeu;
    const enMission = new Map(j.enMission().map((a) => [a.tech, a]));
    if (this.id === 'agence') {
      const presents = j.e.equipe.filter((t) => !enMission.has(t.id));
      presents.forEach((t, i) => {
        const pl = def.places[i % def.places.length];
        const p = this.personne(t.modele, pl.x, pl.z, pl.rot, pl.anim, pl.y || 0, t.prenom, t.phrase || null);
        if (p) p.tech = t;
      });
      const G = def.gerard, M = this.D.techniciens.mentor;
      this.personne(M.modele, G.x, G.z, G.rot, G.anim, 0, M.prenom, M.phrase);
    }
    for (const o of def.ouvriers || []) this.personne(o.modele, o.x, o.z, o.rot, o.anim);
    for (const v of def.vaEtVient || []) {
      const p = this.personne(v.modele, v.de[0], v.de[1], 0, 'walk');
      if (p) Object.assign(p, { de: new THREE.Vector3(v.de[0], 0, v.de[1]), a: new THREE.Vector3(v.a[0], 0, v.a[1]), k: Math.random(), sens: 1, vitesse: v.vitesse || 1.4 });
    }
    // Mission en cours ici : notre technicien et les pompes déjà posées.
    const a = j.enMission().find((x) => j.client(x.client).batiment === this.id);
    if (a && def.technicien) {
      const t = j.e.equipe.find((x) => x.id === a.tech) || j.e.equipe[0];
      const T = def.technicien;
      const p = this.personne(t.modele, T.x, T.z, T.rot, T.anim, 0, t.prenom, null);
      if (p) p.tech = t;
      const n = Math.min(a.poses || 0, (def.postes || []).length);
      for (let i = 0; i < n; i++) this.groupeGens.add(pompe(def.postes[i][0], this.solY, def.postes[i][1], this.geos));
      this.affaire = a; this.posesVues = n;
    } else { this.affaire = null; this.posesVues = 0; }
  }

  // Après une amélioration : on reconstruit la vue (nouveau décor).
  reconstruire() { const id = this.id; if (!id) return; this.fermer(); this.ouvrir(id); }

  fermer() {
    if (!this.groupe) return;
    this.m.scene.remove(this.groupe);
    for (const geo of this.geos) geo.dispose();
    for (const c of this.cache) c.visible = true;
    if (this.ville.appliquerLocal) this.ville.appliquerLocal(); // un bâtiment pas encore construit reste caché
    this.cache = []; this.groupe = null; this.id = null; this.gens = []; this.lueurs = []; this.groupeGens = null;
  }

  animer(dt, t) {
    if (!this.groupe) return;
    for (const p of this.gens) {
      p.mixer.update(dt);
      if (p.de) {
        const L = p.de.distanceTo(p.a);
        p.k += p.sens * dt * p.vitesse / L;
        if (p.k > 1 || p.k < 0) { p.sens *= -1; p.k = Math.max(0, Math.min(1, p.k)); }
        p.objet.position.x = p.de.x + (p.a.x - p.de.x) * p.k; p.objet.position.z = p.de.z + (p.a.z - p.de.z) * p.k;
        p.objet.rotation.y = Math.atan2((p.a.x - p.de.x) * p.sens, (p.a.z - p.de.z) * p.sens);
      }
    }
    for (const m of this.lueurs) m.emissiveIntensity = 0.75 + Math.sin(t * 3.1) * 0.2 + Math.sin(t * 7.3) * 0.08;
    // Pompes posées pendant la mission : on les voit apparaître.
    if (this.affaire && (this.affaire.poses || 0) !== this.posesVues) this.peupler();
    if (this.affaire && this.affaire.etape !== 'mission') this.peupler();
    // De temps en temps, quelqu'un parle.
    if ((this.prochaineParole -= dt) <= 0) {
      this.prochaineParole = 6 + Math.random() * 6;
      const qui = this.gens.filter((p) => p.phrase);
      if (qui.length && this.surParole) { const p = qui[Math.floor(Math.random() * qui.length)]; this.surParole(p, p.phrase); }
    }
  }

  // Position d'une personne au-dessus de sa tête (pour la bulle de parole).
  tete(p) { const v = new THREE.Vector3(); p.objet.getWorldPosition(v); v.y += 1.9; return v; }
}

function pompe(x, y, z, geos) {
  const g = new THREE.Group();
  const corps = new RoundedBoxGeometry(0.34, 0.42, 0.22, 2, 0.06); geos.push(corps);
  const pied = new THREE.CylinderGeometry(0.035, 0.035, 1.3, 6); geos.push(pied);
  const m1 = new THREE.MeshStandardMaterial({ color: '#2F7DF6', roughness: 0.5 });
  const m2 = new THREE.MeshStandardMaterial({ color: '#59606b', roughness: 0.6 });
  const b = new THREE.Mesh(corps, m1); b.position.y = 1.45; b.castShadow = true;
  for (const [dx, dz] of [[0.25, 0], [-0.13, 0.22], [-0.13, -0.22]]) { const p = new THREE.Mesh(pied, m2); p.position.set(dx * 0.5, 0.62, dz * 0.5); p.rotation.set(dz * 0.4, 0, -dx * 0.4); p.castShadow = true; g.add(p); }
  g.add(b); g.position.set(x, y, z);
  return g;
}
