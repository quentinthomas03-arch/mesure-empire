// Intérieur d'un bâtiment vu en coupe, comme une maison de poupée (fiche : « La vue agence »).
// Quand on touche un bâtiment, son volume s'efface et on voit le sol, deux murs du fond,
// les meubles et les personnes qui travaillent. Tout vient de data/interieurs.json.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as A from './assets.js';
import { construireSurprise } from './surprises.js';
import { construireMascotte } from './monde.js';
import { construireMeuble, modelesMeubles } from './mobilier.js';
import { empreinte } from '../logic/style.js';
import { vetir, tenueEquipe } from './allure.js';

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

const MOBILES = new Set(['pottedPlant', 'coatRackStanding', 'trashcan', 'loungeSofa', 'tableCoffee', 'televisionModern', 'speakerSmall', 'lampRoundFloor', 'loungeChair', 'rugRound', 'rugRectangle']);

export class Interieur {
  constructor({ moteur, ville, donnees, echelles, jeu, D }) {
    this.m = moteur; this.ville = ville; this.I = donnees; this.ech = echelles; this.jeu = jeu; this.D = D;
    this.id = null; this.groupe = null; this.gens = []; this.cache = []; this.lueurs = [];
    this.surParole = null; // (personne, texte) : l'interface affiche une bulle
    this.prochaineParole = 3;
  }

  existe(id) { return !!(this.I.interieurs[id] || (this.perso && this.perso.id === id)); }

  ouvrir(id) {
    if (this.id === id) { this.peupler(); return true; }
    this.fermer();
    let def = (this.perso && this.perso.id === id && this.perso.def) || this.I.interieurs[id]; const b = this.ville.batiments.get(id);
    if (def && id === 'agence' && this.jeu.styleAgence) { const S = this.jeu.styleAgence(); def = { ...def, sol: S.sol ? S.sol.couleur : def.sol, murs: S.murs ? S.murs.couleur : def.murs, plinthe: S.murs && S.murs.plinthe ? S.murs.plinthe : def.plinthe }; }
    if (!def || !b) return false;
    this.id = id; this.def = def; this.bat = b;
    const d = b.def, t = b.taille, rot = (d.rot || 0) * RAD;
    const lx = def.lx || Math.abs(Math.cos(rot)) * t.x + Math.abs(Math.sin(rot)) * t.z;
    const lz = def.lz || Math.abs(Math.sin(rot)) * t.x + Math.abs(Math.cos(rot)) * t.z;
    this.lx = lx; this.lz = lz;
    // Le volume du bâtiment disparaît (on garde la zone de toucher).
    this.cache = [];
    for (const c of b.objet.children) if (c.visible && !c.userData.id) { c.visible = false; this.cache.push(c); }
    // Chez nous : ni étages, ni tour, ni annexes par-dessus la coupe.
    this.ville.dedans = id === 'agence';
    // Bâtiments voisins qui cacheraient la vue.
    for (const v of [...(def.masquer || []), ...(this.enPlus || []), ...(id === 'agence' ? ['annexe_agence', 'garage_agence'] : [])]) { const o = this.ville.batiments.get(v); if (o && o.objet.visible) { o.objet.visible = false; this.cache.push(o.objet); } }
    // Les panneaux des voisins se dressaient devant la pièce : ils s'effacent pendant la visite.
    for (const [k, v] of this.ville.batiments) { if (k === id || Math.hypot(v.def.x - b.def.x, v.def.z - b.def.z) > 34) continue; v.objet.traverse((o) => { if (o.userData.texte && o.visible) { o.visible = false; this.cache.push(o); } }); }
    { const t = this.ville.objetTerrasse; if (id === 'agence' && t && t.visible) { t.visible = false; this.cache.push(t); } }
    const g = new THREE.Group(); g.position.set(d.x, 0.22, d.z);
    this.groupe = g; this.geos = [];
    const boite = (sx, sy, sz, m, r = 0.08) => { const geo = r > 0 ? new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(r, sx / 2, sy / 2, sz / 2)) : new THREE.BoxGeometry(sx, sy, sz); this.geos.push(geo); const o = new THREE.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; return o; };
    const H = def.hauteurMur || 3.5, ep = 0.32, solY = this.solY = 0.35;
    // Sol.
    const sol = boite(lx - 0.2, solY, lz - 0.2, mat(def.sol), 0.14); sol.position.y = solY / 2; g.add(sol);
    // Murs du fond (côtés -z et -x) et murets de devant.
    const mMur = mat('#' + new THREE.Color(def.murs).lerp(new THREE.Color('#fff6e6'), 0.35).getHexString(), { emissive: def.murs, emissiveIntensity: 0.16 }), mPlinthe = mat(def.plinthe), mVitre = mat('#bfe0ff', { roughness: 0.2, emissive: '#5d8fc9', emissiveIntensity: 0.25 });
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
    // Meubles qu'on peut déplacer (déco) et obstacles qui ne bougent pas : postes de travail, personnes.
    this.mobiles = []; this.fixes = []; this.salle = { x: lx / 2 - 0.42, z: lz / 2 - 0.42 }; const deplace = this.jeu.e.placement || {};
    if (id === 'agence') for (const p of [...(def.places || []), def.gerard].filter(Boolean)) this.fixes.push({ x: p.x, z: p.z, hx: 0.3, hz: 0.3 });
    for (const [i, mb] of (def.meubles || []).entries()) {
      if (mb.si && mb.si.piece && (this.jeu.e.pieces?.[mb.si.piece] || 1) < mb.si.min) continue; // décor gagné avec les étoiles
      if (mb.si && mb.si.deco && !(this.jeu.e.deco || {})[mb.si.deco]) continue; // déco achetée
      const url = A.chemin('furniture', mb.m); if (!A.estCharge(url)) continue;
      const o = this.objet(url, (this.I.echelleMeubles || 2.1) * (mb.s || 1), mb.x, solY + (mb.y || 0), mb.z, 0), plat = mb.m.startsWith('rug'), cle = 'b' + i, D = id === 'agence' && !mb.y && MOBILES.has(mb.m) && deplace[cle];
      const m = { o, cle, plat, ...this.demis(o), x: D ? D[0] : mb.x, z: D ? D[1] : mb.z, r: D ? D[2] : mb.rot || 0, y: mb.y || 0 }; m.bon = [m.x, m.z, m.r]; g.add(o); this.placer(m); if (mb.m === 'tableRound') { const bt = new THREE.Box3().setFromObject(o); o.userData.table = bt.max.y - bt.min.y; }
      if (id !== 'agence' || mb.y) continue; if (MOBILES.has(mb.m)) this.mobiles.push(m); else if (!plat) this.fixes.push(empreinte(m.x, m.z, m.hx, m.hz, m.r));
    }
    if (id === 'agence' && this.jeu.mobilier) for (const o of this.jeu.mobilier()) if (o.p) this.ajouter(this.jeu.meuble(o.id), o);
    for (const af of def.affiches || []) {
      if (af.si && !this.jeu.e.drapeaux[af.si]) continue;
      const o = this.affiche(af); if (!o) continue;
      if (af.mur === 'fond') o.position.set(af.x, solY + af.y, -lz / 2 + 0.1 + ep + 0.04);
      else { o.position.set(-lx / 2 + 0.1 + ep + 0.04, solY + af.y, af.z); o.rotation.y = Math.PI / 2; }
      g.add(o);
    }
    for (const x of def.objets || []) { x.g.position.set(x.x, solY, x.z); g.add(x.g); x.g.traverse((o) => { if (o.isMesh) this.geos.push(o.geometry); }); }
    this.m.scene.add(g);
    this.solY = solY;
    if (id === 'agence' && this.jeu.surpriseTable) this.poserSurprise((this.jeu.surpriseTable() || {}).id);
    this.peupler();
    return true;
  }

  // 1.4 : la surprise d'un collègue, au milieu de la table ronde.
  poserSurprise(id) {
    if (this.surprise) { this.surprise.removeFromParent(); this.surprise = null; this.mobiles = (this.mobiles || []).filter((x) => x.cle !== 'surprise'); } if (!id || !this.groupe) return null; const o = construireSurprise(id), T = (this.def.meubles || []).find((m) => m.m === 'tableRound'); if (!o || !T) return null;
    let y = 0.95; for (const c of this.groupe.children) if (Math.abs(c.position.x - T.x) < 0.02 && Math.abs(c.position.z - T.z) < 0.02 && c.userData.table) y = c.userData.table;
    o.position.set(T.x, this.solY + y, T.z); o.rotation.y = Math.PI / 4; o.scale.setScalar(1.05); o.traverse((k) => { if (k.isMesh) this.geos.push(k.geometry); }); this.groupe.add(o); this.surprise = o; const m = { o, cle: 'surprise', plat: true, x: T.x, z: T.z, hx: 0, hz: 0, r: 45, saut: 0 }; this.saute = m; return o;
  }
  // ---------- Déco à placer (src/ui/style.js) ----------
  demis(o) { o.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(o); return { hx: (b.max.x - b.min.x) / 2, hz: (b.max.z - b.min.z) / 2 }; }
  placer(m) { m.o.position.set(m.x, (this.solY || 0.35) + (m.y || 0) + (m.plat ? 0.006 * (1 + this.mobiles.indexOf(m)) : 0), m.z); m.o.rotation.y = m.r * RAD; }
  obstaclesSauf(m) { return [...this.fixes, ...this.mobiles.filter((x) => x !== m && !x.plat).map((x) => empreinte(x.x, x.z, x.hx, x.hz, x.r))]; }
  // Ajoute un meuble du catalogue. Modèle pas encore chargé : on le charge, puis on le pose.
  async ajouter(M, objet) {
    if (!M) return null; const g = this.groupe; let o = construireMeuble(M, this.I);
    if (!o) { try { await A.chargerTout(modelesMeubles([M]).filter((u) => !A.estCharge(u))); } catch { return null; } if (this.groupe !== g) return null; o = construireMeuble(M, this.I); }
    const m = { o, objet, plat: !!M.plat, ...this.demis(o), x: objet ? objet.x : 0, z: objet ? objet.z : 0, r: objet ? objet.r : 0, y: 0 }; m.bon = [m.x, m.z, m.r]; if (M.fait) o.traverse((k) => { if (k.isMesh) this.geos.push(k.geometry); });
    this.mobiles.push(m); g.add(o); this.placer(m); return m;
  }
  retirer(m) { this.mobiles = this.mobiles.filter((x) => x !== m); m.o.removeFromParent(); }

  // Un cadre au mur, dessiné sur une toile : carte de la région, calendrier, mot régional, tableau.
  affiche(af) {
    const e = this.jeu.e, T = this.D.textes.ui.affiches, reg = (this.D.regions.regions || []).find((x) => x.id === e.region) || {};
    const W = 256, Hc = Math.round(256 * af.h / af.l), c = document.createElement('canvas'); c.width = W; c.height = Hc;
    const x = c.getContext('2d'), F = (t, v) => t.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
    const cadre = (fond, bord) => { x.fillStyle = bord; x.fillRect(0, 0, W, Hc); x.fillStyle = fond; x.fillRect(10, 10, W - 20, Hc - 20); };
    const texte = (t, y, taille, coul = '#1d2b4f', poids = 900) => { x.fillStyle = coul; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = taille; x.font = `${poids} ${f}px Nunito, sans-serif`; while (x.measureText(t).width > W - 36 && f > 10) { f -= 2; x.font = `${poids} ${f}px Nunito, sans-serif`; } x.fillText(t, W / 2, y); };
    const lignes = (t, y0, taille, coul) => { const mots = t.split(' '); const out = []; let l = ''; x.font = `800 ${taille}px Nunito, sans-serif`; for (const m of mots) { const k = l ? l + ' ' + m : m; if (x.measureText(k).width > W - 40 && l) { out.push(l); l = m; } else l = k; } out.push(l); out.forEach((li, i) => texte(li, y0 + i * taille * 1.15, taille, coul, 800)); };
    if (af.type === 'carte') {
      cadre('#e9f3e1', '#8a6a46');
      x.fillStyle = '#b9dca4'; x.beginPath(); x.ellipse(W / 2, Hc / 2 + 8, W * 0.36, Hc * 0.3, 0.3, 0, 7); x.fill();
      const n = Object.keys(e.clientsFideles || {}).length + (e.stats.missions || 0);
      const pins = Math.min(14, 1 + Math.floor((e.stats.missions || 0) / 2));
      for (let i = 0; i < pins; i++) { const a = i * 2.4, rr = 18 + (i * 37) % 60; x.fillStyle = i ? '#e0463c' : '#2F7DF6'; x.beginPath(); x.arc(W / 2 + Math.cos(a) * rr * 1.3, Hc / 2 + 8 + Math.sin(a) * rr * 0.6, i ? 6 : 9, 0, 7); x.fill(); }
      texte(F(T.carte, { region: reg.nom || '' }), 34, 28);
      texte(F(T.carteSous, { n: pins - 1 }), Hc - 30, 18, '#4a5a7a', 800);
    } else if (af.type === 'calendrier') {
      cadre('#ffffff', '#c8352c');
      x.fillStyle = '#c8352c'; x.fillRect(10, 10, W - 20, Hc * 0.34);
      lignes(F(T.calendrier, { ville: e.ville || '' }), 34, 24, '#ffffff');
      x.fillStyle = '#d7dce6'; for (let i = 0; i < 5; i++) for (let k = 0; k < 6; k++) x.fillRect(26 + k * 35, Hc * 0.42 + i * 34, 28, 26);
    } else if (af.type === 'souvenir') {
      cadre('#fff6c9', '#e5c84a');
      lignes(reg.souvenir || reg.clin || '', Hc / 2 - 12, 22, '#5b4a10');
    } else if (af.type === 'tableau') {
      cadre('#fbfdff', '#9aa5b8');
      const P = this.D.reglages.parts, part = Math.round((e.parts || {}).bleus || 0);
      texte(F(T.tableau, { cible: 100 - P.seuilAbsorption }), 36, 24, '#2F7DF6');
      x.strokeStyle = '#2F7DF6'; x.lineWidth = 5; x.beginPath(); x.moveTo(30, Hc - 34); x.lineTo(90, Hc - 60); x.lineTo(140, Hc - 52); x.lineTo(220, Hc - 96); x.stroke();
      texte(F(T.tableauSous, { part }), Hc / 2 + 6, 20, '#e0463c', 800);
    } else if (af.type === 'diplome') {
      cadre('#fffaf0', '#c9a23a');
      texte('★', Hc * 0.32, 60, '#c9a23a'); lignes(T.diplome, Hc * 0.66, 22, '#5b4a10');
    } else return null;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const geo = new THREE.BoxGeometry(af.l, af.h, 0.05); this.geos.push(geo);
    const bord = mat('#6b5540'), face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 });
    const o = new THREE.Mesh(geo, [bord, bord, bord, bord, face, bord]);
    o.userData.texture = tex;
    return o;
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
    const url = A.chemin('characters', modele);
    if (!A.estCharge(url)) { const L = (this.enCharge ||= new Set()); if (!L.has(url)) { L.add(url); A.chargerTout([url]).then(() => { if (A.estCharge(url) && this.groupe) this.peupler(); }); } return null; } // look choisi à l'instant : il arrive dès qu'il est chargé
    const { scene, animations } = A.copieAnimee(url);
    scene.scale.setScalar(this.ech.characters);
    scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    scene.position.set(x, this.solY + y, z); scene.rotation.y = rotDeg * RAD;
    const mixer = new THREE.AnimationMixer(scene);
    const clip = animations.find((a) => a.name === anim) || animations.find((a) => a.name === 'idle');
    const action = mixer.clipAction(clip); action.play(); action.time = Math.random() * clip.duration;
    const p = { objet: scene, mixer, animations, nom, phrase, action, modele, libre: clip.name === 'idle', attend: 2 + Math.random() * 7 };
    this.groupeGens.add(scene); this.gens.push(p);
    return p;
  }

  // Les personnes présentes dépendent du jeu : techniciens à l'agence, technicien en mission sur le site.
  peupler() {
    if (!this.groupe) return;
    if (this.groupeGens) { this.groupe.remove(this.groupeGens); }
    this.masc = null; this.groupeGens = new THREE.Group(); this.groupe.add(this.groupeGens); this.gens = [];
    const def = this.def, j = this.jeu;
    const enMission = new Map(j.enMission().map((a) => [a.tech, a]));
    if (this.id === 'agence') {
      // Une place par personne : au-delà, les autres sont « sur le terrain » (plus personne ne se superpose).
      const presents = j.e.equipe.filter((t) => !enMission.has(t.id)).slice(0, def.places.length);
      presents.forEach((t, i) => {
        const pl = def.places[i];
        const p = this.personne(t.modele, pl.x, pl.z, pl.rot, pl.anim, pl.y || 0, t.prenom, t.phrase || null);
        if (p) { p.tech = t; vetir(p.objet, tenueEquipe(false), t.modele); }
      });
      const G = def.gerard, M = this.D.techniciens.mentor;
      this.personne(M.modele, G.x, G.z, G.rot, G.anim, 0, M.prenom, M.phrase);
    }
    if (this.id === 'agence' && j.e.mascotte) this.bete(j.e.mascotte.espece);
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
      if (p) { p.tech = t; vetir(p.objet, tenueEquipe(true, t.joueur), t.modele); }
      const n = Math.min(a.poses || 0, (def.postes || []).length);
      const metier = (j.client(a.client) || {}).metier;
      for (let i = 0; i < n; i++) this.groupeGens.add(instrument(metier, def.postes[i][0], this.solY, def.postes[i][1], this.geos));
      this.affaire = a; this.posesVues = n;
    } else { this.affaire = null; this.posesVues = 0; }
  }

  // Après une amélioration : on reconstruit la vue (nouveau décor).
  reconstruire() { const id = this.id; if (!id) return; this.fermer(); this.ouvrir(id); }

  fermer() {
    if (!this.groupe) return;
    this.m.scene.remove(this.groupe); this.ville.dedans = false;
    for (const geo of this.geos) geo.dispose();
    for (const c of this.cache) c.visible = true;
    if (this.ville.appliquerLocal) this.ville.appliquerLocal(); // un bâtiment pas encore construit reste caché
    this.cache = []; this.groupe = null; this.id = null; this.gens = []; this.lueurs = []; this.groupeGens = null;
  }

  animer(dt, t) {
    if (!this.groupe) return;
    for (const o of this.cache) if (o.visible) o.visible = false; // la ville réaffiche ses bâtiments : pas pendant la visite
    for (const p of this.gens) {
      p.mixer.update(dt); if (p.libre) this.bouger(p, dt);
      if (p.de) {
        const L = p.de.distanceTo(p.a);
        p.k += p.sens * dt * p.vitesse / L;
        if (p.k > 1 || p.k < 0) { p.sens *= -1; p.k = Math.max(0, Math.min(1, p.k)); }
        p.objet.position.x = p.de.x + (p.a.x - p.de.x) * p.k; p.objet.position.z = p.de.z + (p.a.z - p.de.z) * p.k;
        p.objet.rotation.y = Math.atan2((p.a.x - p.de.x) * p.sens, (p.a.z - p.de.z) * p.sens);
      }
    }
    for (const m of [...(this.mobiles || []), ...(this.saute ? [this.saute] : [])]) if (m.saut != null) { m.saut += dt / 0.45; const k = Math.min(1, m.saut), s = 1 + Math.sin(k * Math.PI * 3) * 0.12 * (1 - k); m.o.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); if (k >= 1) m.saut = null; }
    this.animerBete(dt, t);
    for (const m of this.lueurs) m.emissiveIntensity = 0.75 + Math.sin(t * 3.1) * 0.2 + Math.sin(t * 7.3) * 0.08;
    // Pompes posées pendant la mission : on les voit apparaître.
    if (this.affaire && (this.affaire.poses || 0) !== this.posesVues) this.peupler();
    if (this.affaire && this.affaire.etape !== 'mission') this.peupler();
    // De temps en temps, quelqu'un parle.
    if ((this.prochaineParole -= dt) <= 0) {
      this.prochaineParole = 6 + Math.random() * 6;
      const qui = this.gens.filter((p) => p.phrase);
      if (qui.length && this.surParole) { const p = qui[Math.floor(Math.random() * qui.length)]; this.surParole(p, p.phrase); if (p.libre && !p.geste) this.bouger(p, 0, 'emote-yes'); }
    }
  }

  // Personne ne reste figé : un geste de temps en temps, puis on reprend la pose.
  bouger(p, dt, geste) {
    if ((p.attend -= dt) > 0 && !geste) return;
    if (p.geste) { p.action.reset().play(); p.geste.crossFadeTo(p.action, 0.25, false); p.geste = null; p.attend = 4 + Math.random() * 9; return; }
    const n = geste || ['emote-yes', 'interact-right', 'interact-left', 'emote-no', 'emote-yes'][Math.floor(Math.random() * 5)], c = p.animations.find((a) => a.name === n); if (!c) { p.attend = 9; return; }
    p.geste = p.mixer.clipAction(c); p.geste.reset().play(); p.action.crossFadeTo(p.geste, 0.25, false); p.attend = Math.max(1.2, c.duration * Math.ceil(1.4 / c.duration));
  }

  // Position d'une personne au-dessus de sa tête (pour la bulle de parole).
  // La mascotte se promène, s'arrête, repart (jamais dans un meuble).
  bete(espece) {
    const o = construireMascotte(espece); o.scale.setScalar(0.92); const L = this.coinsLibres(0.45), a = L[0] || [1.6, 1.2]; o.position.set(a[0], this.solY, a[1]); o.rotation.y = 0.8; this.groupeGens.add(o); this.masc = { o, L, but: null, pause: 4, t: 0 };
  }
  coinsLibres(r) {
    const X = this.lx / 2 - 1, Z = this.lz / 2 - 1, M = [...(this.mobiles || [])].filter((m) => !m.plat).map((m) => [m.x, m.z, Math.max(m.hx, m.hz)]), F = (this.def.meubles || []).filter((m) => !m.y).map((m) => [m.x, m.z, 0.65]), L = [];
    for (let z = Z; z >= -Z; z -= 0.45) for (let x = X; x >= -X; x -= 0.45) if (![...M, ...F, ...this.gens.filter((g) => !g.de).map((g) => [g.objet.position.x, g.objet.position.z, 0.4])].some(([a, b, d]) => Math.hypot(a - x, b - z) < d + r)) L.push([x, z]);
    return L.sort((a, b) => Math.hypot(a[0] - 1.4, a[1] - 1.4) - Math.hypot(b[0] - 1.4, b[1] - 1.4));
  }
  animerBete(dt, t) {
    const m = this.masc; if (!m || !m.o.parent) return; const o = m.o; m.saut = Math.max(0, (m.saut || 0) - dt * 1.6); m.t += dt;
    if (!m.but) { o.scale.set(0.92, 0.92 * (1 + Math.sin(t * 2.4) * 0.02), 0.92); o.position.y = this.solY + Math.sin(m.saut * Math.PI * 3) ** 2 * 0.35 * (m.saut > 0 ? 1 : 0); if ((m.pause -= dt) < 0) { const L = m.L.filter(([x, z]) => { const d = Math.hypot(x - o.position.x, z - o.position.z); if (d < 0.7 || d > 3) return false; for (let k = 0.2; k < 1; k += 0.2) { const px = o.position.x + (x - o.position.x) * k, pz = o.position.z + (z - o.position.z) * k; if (!m.L.some((q) => Math.hypot(q[0] - px, q[1] - pz) < 0.5)) return false; } return true; }); m.but = L.length ? L[Math.floor(Math.random() * L.length)] : null; if (!m.but) m.pause = 5; } return; }
    const dx = m.but[0] - o.position.x, dz = m.but[1] - o.position.z, d = Math.hypot(dx, dz); if (d < 0.06) { m.but = null; m.pause = 4 + Math.random() * 8; o.position.y = this.solY; return; }
    const v = Math.min(d, dt * 0.95); o.position.x += dx / d * v; o.position.z += dz / d * v; o.position.y = this.solY + Math.abs(Math.sin(m.t * 9)) * 0.09; let r = Math.atan2(dx, dz) - o.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); o.rotation.y += r * Math.min(1, dt * 8);
  }
  tete(p) { const v = new THREE.Vector3(); p.objet.getWorldPosition(v); v.y += 1.9; return v; }
}

// L'appareil posé dépend du métier : pompe (VLEP), sonde de cheminée (rejets), sonomètre (bruit), dosimètre (radon), cône anémomètre (aération).
export function instrument(metier, x, y, z, geos) {
  if (metier === 'vlep' || !metier) return pompe(x, y, z, geos);
  const g = new THREE.Group(), mat = (c, r = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const geo = (G) => { geos.push(G); return G; };
  const ajout = (G, m, px, py, pz) => { const o = new THREE.Mesh(geo(G), m); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
  const trepied = (h) => { const pied = geo(new THREE.CylinderGeometry(0.03, 0.03, h, 6)); for (const [dx, dz] of [[0.25, 0], [-0.13, 0.22], [-0.13, -0.22]]) { const p = new THREE.Mesh(pied, mat('#59606b', 0.6)); p.position.set(dx * 0.5, h / 2 - 0.02, dz * 0.5); p.rotation.set(dz * 0.4, 0, -dx * 0.4); g.add(p); } };
  if (metier === 'bruit') {
    trepied(1.3);
    ajout(new RoundedBoxGeometry(0.12, 0.34, 0.08, 2, 0.03), mat('#2b2f36', 0.4), 0, 1.45, 0);
    ajout(new THREE.CylinderGeometry(0.02, 0.025, 0.16, 8), mat('#9aa3ad', 0.3), 0, 1.7, 0);
    ajout(new THREE.SphereGeometry(0.06, 12, 10), mat('#f2c94c', 0.9), 0, 1.8, 0); // bonnette
  } else if (metier === 'radon') {
    ajout(new RoundedBoxGeometry(0.3, 0.18, 0.3, 2, 0.04), mat('#eef1f5', 0.5), 0, 0.09, 0);
    ajout(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 16), mat('#2F7DF6', 0.4), 0, 0.2, 0);
    ajout(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 6), mat('#e0463c', 0.4), 0.11, 0.29, 0.11); // antenne de la balise
  } else if (metier === 'aeration') {
    trepied(1.1);
    const cone = ajout(new THREE.CylinderGeometry(0.06, 0.26, 0.36, 16, 1, true), mat('#f4f6f8', 0.5), 0, 1.35, 0); cone.material.side = THREE.DoubleSide;
    ajout(new RoundedBoxGeometry(0.16, 0.1, 0.08, 2, 0.02), mat('#2F7DF6', 0.4), 0, 1.6, 0);
  } else if (metier === 'ssp') { // foreuse de sondage : mât jaune, moteur, tarière
    ajout(new RoundedBoxGeometry(0.7, 0.18, 0.5, 2, 0.04), mat('#59606b', 0.6), 0, 0.09, 0);
    ajout(new RoundedBoxGeometry(0.28, 0.24, 0.3, 2, 0.04), mat('#f2b51e', 0.5), -0.18, 0.3, 0);
    ajout(new THREE.BoxGeometry(0.08, 1.7, 0.08), mat('#f2b51e', 0.5), 0.15, 1.03, 0);
    ajout(new THREE.CylinderGeometry(0.035, 0.035, 1.1, 8), mat('#9aa3ad', 0.3), 0.27, 0.45, 0);
    ajout(new RoundedBoxGeometry(0.22, 0.14, 0.2, 2, 0.03), mat('#e0463c', 0.5), 0.2, 1.85, 0);
  } else { // rejets : sonde inox sur pied et boîtier
    ajout(new RoundedBoxGeometry(0.4, 0.3, 0.26, 2, 0.05), mat('#e8833a', 0.5), 0, 0.15, 0);
    const sonde = ajout(new THREE.CylinderGeometry(0.025, 0.025, 1.4, 8), mat('#c9ced6', 0.25), 0, 1.0, 0); sonde.rotation.z = 0.35;
    ajout(new THREE.TorusGeometry(0.05, 0.015, 6, 14), mat('#2b2f36', 0.5), -0.2, 0.32, 0);
  }
  g.position.set(x, y, z); return g;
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
