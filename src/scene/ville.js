// Construction de la ville à partir de data/ville.json.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as A from './assets.js';
import { Amenagements, embellirClient } from './amenagements.js';
import { Alentours, PORTEE } from './alentours.js';
import { Vie } from './vie.js';
import { decorQuartier } from './quartiers.js';
import { creerEau } from './eau.js';
import { construireRepere } from './reperes.js';
import { construireTerrasse } from './terrasse.js';
import { majAgence } from './agence.js';
import { habiller, passages, massif, detaillerVehicule, allumerPhares, logoAuto, cibles, tirer } from './habillage.js';
import { dessinerLogo } from '../ui/logo.js';
import { matiere, SAISON } from './matiere.js';
import { Plantation, creerFlocons } from './vegetation.js';
import { creerPluie, creerFeuilles, construireMascotte } from './monde.js';
import { Embellie } from './embellie.js';
import { Projets } from './projets.js';
import { construireVehicule, peindreVehicule, estVehicule, rhabiller } from './vehicules.js';
let TEINTES = {}; // couleurs de la région (herbe, feuillages), voir reperes.js

const RAD = Math.PI / 180;
const COULEURS_EQUIPES = { bleus: '#2F7DF6', jaunes: '#E3B23C', verts: '#8CC63F', rouges: '#B5452F' };

// Générateur pseudo-aléatoire stable (la ville est identique à chaque ouverture).
function alea(graine) { let s = graine >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function listeModeles(v) {
  const s = new Set();
  const ajoute = (m) => { const [p, n] = m.split('/'); s.add(A.chemin(p, n)); };
  for (const b of v.batiments) ajoute(b.modele);
  for (const o of v.decor.objets) ajoute(o.modele);
  ajoute(v.decor.lampadaires.modele);
  for (const r of ['construction-fence', 'construction-cone']) s.add(A.chemin('roads', r));
  for (const r of ['road-straight', 'road-bend', 'road-intersection', 'road-crossroad', 'road-end-round', 'road-bridge']) s.add(A.chemin('roads', r));
  for (const m of v.pietons.modeles) s.add(A.chemin('characters', m));
  return [...s];
}

export class Ville {
  constructor(moteur, donnees) {
    this.m = moteur; this.v = donnees;
    this.groupe = new THREE.Group();
    moteur.scene.add(this.groupe);
    this.batiments = new Map();   // id -> { objet, def, boite }
    this.cliquables = [];         // maillages invisibles pour le toucher
    this.fumees = [];             // { position, teinte }
    this.occupe = [];             // rectangles occupés {x0,x1,z0,z1}
    this.voitures = new Map();
    this.rand = alea(1234);
    TEINTES = donnees.teintes || {}; this.teinteHerbe = TEINTES.herbe || '#ffffff';
    this.paletteBat = A.fonctionPalette(donnees.palettes.batiments);
    this.palettesFacades = (donnees.palettes.facades || [[]]).map((v) => A.fonctionPalette([...v, ...donnees.palettes.batiments])).map((f, i) => {
      // Les murs des modèles sont un dégradé de gris lavande : on garde le dégradé, dans la couleur du bâtiment.
      const m = (donnees.palettes.murs || [])[i]; if (!m) return f; const M = A.hex(m);
      return (r, g, b) => (r > 200 && r < 250 && Math.abs(r - g) < 8 && b - r > 2 && b - r < 24 ? M.map((c) => Math.min(255, Math.round(c * r / 228))) : f(r, g, b));
    });
    this.paletteRoute = A.fonctionPalette(donnees.palettes.routes);
  }

  construire() {
    this.sol();
    this.alentours = new Alentours(this);
    this.quartiersOuverts = new Set();
    this.plaques();
    this.routes();
    this.lots();
    for (const b of this.v.batiments) this.batiment(b);
    this.parcelles();
    this.vehiculesGares();
    this.reperes();
    this.terrasse();
    habiller(this);
    this.amenagements = this.v.amenagements ? new Amenagements(this, this.v.amenagements) : null; // réserve ses places avant les arbres
    const n0 = this.occupe.length;
    this.projets = new Projets(this);
    this.embellie = new Embellie(this); // réserve ses emplacements avant les arbres
    for (const r of this.occupe.slice(n0)) r.friche = true; // en attendant le projet, un pré fleuri y pousse (voir semis)
    this.decor();
    this.lampadaires();
    this.drapeaux = [];
    for (const b of this.v.batiments) if (b.drapeau) this.drapeau(b);
    this.contourSelection();
    this.chantiers = new Map();
  }

  // ---------- Sol de la ville, rivière creusée (la campagne autour : alentours.js) ----------
  berge(z) {
    const r = this.v.riviere;
    const pont = this.v.routes.pont[1] * this.v.tuile;
    const f = THREE.MathUtils.smoothstep(Math.abs(z - pont), 5, 18);
    return r.x + r.ondulation * Math.sin(z * 0.075 + 0.8) * f;
  }

  sol() {
    const H = this.v.taille / 2, R = 5;
    const r = this.v.riviere, demi = r.largeur / 2;
    const zs = []; for (let z = -H; z <= H + 0.01; z += 1.5) zs.push(z);
    const cote = (x, z) => new THREE.Vector2(x, -z); // forme 2D -> monde (x,z)

    const ouest = new THREE.Shape();
    ouest.moveTo(-H + R, -(-H));
    ouest.lineTo(this.berge(-H) - demi, H);
    zs.forEach((z) => ouest.lineTo(this.berge(z) - demi, -z));
    ouest.lineTo(-H + R, -H);
    ouest.quadraticCurveTo(-H, -H, -H, -H + R);
    ouest.lineTo(-H, H - R);
    ouest.quadraticCurveTo(-H, H, -H + R, H);

    const est = new THREE.Shape();
    est.moveTo(this.berge(-H) + demi, H);
    est.lineTo(H - R, H);
    est.quadraticCurveTo(H, H, H, H - R);
    est.lineTo(H, -H + R);
    est.quadraticCurveTo(H, -H, H - R, -H);
    [...zs].reverse().forEach((z) => est.lineTo(this.berge(z) + demi, -z));

    const herbe = matiere(new THREE.MeshStandardMaterial({ roughness: 0.97, envMapIntensity: 0.25 }), 'herbe');
    herbe.color.set(this.teinteHerbe);
    const terre = matTerre();
    const epaisseurHerbe = 1.4;
    for (const s of [ouest, est]) {
      const g = new THREE.ExtrudeGeometry(s, { depth: epaisseurHerbe - 0.35, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 3, curveSegments: 6 });
      g.rotateX(-Math.PI / 2); // forme (x,-z) -> monde ; profondeur -> +y
      g.translate(0, -epaisseurHerbe, 0);
      const mesh = new THREE.Mesh(g, [herbe, terre]);
      mesh.receiveShadow = true;
      this.groupe.add(mesh);
    }
    // Rivière.
    this.eau = creerEau(this, PORTEE, epaisseurHerbe);
    this.groupe.add(this.eau);
    this.occupe.push({ x0: r.x - demi - r.ondulation - 2, x1: r.x + demi + r.ondulation + 2, z0: -H, z1: H, riviere: true });
  }

  // ---------- Quartiers : plaques de terrain collées au diorama, sous la brume tant qu'elles sont fermées ----------
  plaques() {
    this.quartiers = new Map();
    const H = this.v.taille / 2, ep = 1.4;
    for (const q of this.v.quartiers || []) {
      const { x0, x1, z0, z1 } = q.plaque, R = 5;
      // Coins arrondis seulement à l'extérieur du diorama.
      const dedans = (x, z) => Math.abs(x) <= H + 0.01 && Math.abs(z) <= H + 0.01;
      const coins = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => (dedans(x, z) || Math.abs(x) === H && Math.abs(z) <= H || Math.abs(z) === H && Math.abs(x) <= H) ? 0 : R);
      const forme = (gonfle = 0) => {
        const a = x0 - gonfle, b = x1 + gonfle, c = z0 - gonfle, d = z1 + gonfle;
        const sh = new THREE.Shape(); const [r0, r1, r2, r3] = coins;
        sh.moveTo(a + r0, -c); sh.lineTo(b - r1, -c); if (r1) sh.quadraticCurveTo(b, -c, b, -c - r1);
        sh.lineTo(b, -d + r2); if (r2) sh.quadraticCurveTo(b, -d, b - r2, -d);
        sh.lineTo(a + r3, -d); if (r3) sh.quadraticCurveTo(a, -d, a, -d + r3);
        sh.lineTo(a, -c - r0); if (r0) sh.quadraticCurveTo(a, -c, a + r0, -c);
        return sh;
      };
      const groupe = new THREE.Group(); groupe.visible = false; this.groupe.add(groupe);
      const herbe = matiere(new THREE.MeshStandardMaterial({ roughness: 0.97, envMapIntensity: 0.25 }), 'herbe');
      const terre = matTerre();
      const gH = new THREE.ExtrudeGeometry(forme(), { depth: ep - 0.35, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 3, curveSegments: 6 });
      gH.rotateX(-Math.PI / 2); gH.translate(0, -ep, 0);
      const sol = new THREE.Mesh(gH, [herbe, terre]); sol.receiveShadow = true; this.groupe.add(sol);
      // Brume : nuages ronds posés sur le terrain fermé, et un panneau « BIENTÔT ».
      const brume = new THREE.Group(); this.groupe.add(brume);
      const matN = new THREE.MeshStandardMaterial({ color: '#dfe9fa', emissive: '#a9c4f5', emissiveIntensity: 0.22, roughness: 0.95, transparent: true, opacity: 0.96 }); // 1.3 : nuages doux et lumineux, plus des rochers à facettes
      const alea2 = alea(q.id.length * 977);
      const n = Math.round((x1 - x0) * (z1 - z0) / 70), boules = [], mN = new THREE.Matrix4(), bN = new THREE.Matrix4(), droit = new THREE.Quaternion();
      for (let k = 0; k < n; k++) {
        const R0 = 3.2 + alea2() * 3;
        mN.compose(new THREE.Vector3(x0 + 3 + alea2() * (x1 - x0 - 6), 1.2 + alea2() * 2.2, z0 + 3 + alea2() * (z1 - z0 - 6)), droit, new THREE.Vector3(1.3, 0.62, 1.1)); alea2();
        // Un nuage = trois boules qui se chevauchent : silhouette gonflée de dessin animé.
        for (const [dx, dy, dz, g] of [[0, 0, 0, 1], [R0 * 0.8, -R0 * 0.15, R0 * 0.2, 0.7], [-R0 * 0.75, -R0 * 0.2, -R0 * 0.15, 0.65]]) boules.push(bN.compose(new THREE.Vector3(dx, dy, dz), droit, new THREE.Vector3(R0 * g, R0 * g, R0 * g)).premultiply(mN).clone());
      }
      const nuees = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 12), matN, boules.length); boules.forEach((b, i) => nuees.setMatrixAt(i, b)); nuees.raycast = () => {}; brume.add(nuees); brume.userData.mat = matN; brume.userData.ph = alea2() * 6;
      const [px, pz] = q.panneauPos;
      const panneau = new THREE.Group(); panneau.position.set(px, 0.2, pz);
      const e = enseigne(q.panneau, '#2F7DF6', new THREE.Vector3(12, 3.2, 1)); panneau.add(e);
      const zone = new THREE.Mesh(new THREE.BoxGeometry(14, 9, 8), new THREE.MeshBasicMaterial({ visible: false }));
      zone.position.y = 4; zone.userData.id = 'q_' + q.id; panneau.add(zone); this.cliquables.push(zone);
      this.groupe.add(panneau);
      this.batiments.set('q_' + q.id, { objet: panneau, def: { id: 'q_' + q.id, x: px, z: pz, quartierPanneau: q.id }, taille: new THREE.Vector3(12, 6, 2), ancre: new THREE.Vector3(px, 9.5, pz) });
      this.quartiers.set(q.id, { def: q, groupe, brume, panneau, zone, sol, herbe, ouverture: null });
      // Le terrain fermé est grisé.
      herbe.color.set('#c3ccd4');
    }
  }

  ouvrirQuartier(id, anime = true) {
    const Q = this.quartiers.get(id); if (!Q || this.quartiersOuverts.has(id)) return;
    this.quartiersOuverts.add(id);
    Q.groupe.visible = true;
    Q.panneau.visible = false; { const i = this.cliquables.indexOf(Q.zone); if (i >= 0) this.cliquables.splice(i, 1); }
    this.batiments.delete('q_' + id);
    this.routes();
    if (anime) Q.ouverture = 0; else { Q.brume.visible = false; Q.herbe.color.set(this.teinteHerbe); }
  }

  // État des bâtiments qui se construisent : cache, chantier (k de 0 à 1) ou visible.
  regler(id, etat, k = 0) {
    const b = this.batiments.get(id); if (!b) return;
    const o = b.objet;
    let ch = this.chantiers.get(id);
    if (etat === 'chantier') {
      if (!ch) { ch = this.creerChantier(b); this.chantiers.set(id, ch); }
      o.visible = k > 0.02;
      o.scale.y = 0.06 + 0.94 * k;
      ch.k = k;
    } else {
      if (ch) { this.groupe.remove(ch.groupe); this.chantiers.delete(id); if (etat === 'visible') o.userData.rebond = 0; }
      o.visible = etat === 'visible';
      if (o.userData.rebond == null) o.scale.y = 1;
    }
    for (const f of this.fumees) if (f.id === id) f.cache = etat !== 'visible';
  }

  creerChantier(b) {
    const d = b.def, t = b.taille, rot = (d.rot || 0) * RAD;
    const lx = Math.abs(Math.cos(rot)) * t.x + Math.abs(Math.sin(rot)) * t.z + 3, lz = Math.abs(Math.sin(rot)) * t.x + Math.abs(Math.cos(rot)) * t.z + 3;
    const g = new THREE.Group(); g.position.set(d.x, 0.2, d.z); this.groupe.add(g);
    // Barrières de chantier tout autour.
    const pas = 3.2, E = this.v.echelles.roads * 0.55;
    const poserB = (x, z, r) => { const o = A.copie(A.chemin('roads', 'construction-fence')); o.scale.setScalar(E); o.position.set(x, 0, z); o.rotation.y = r; g.add(o); };
    for (let x = -lx / 2 + pas / 2; x < lx / 2; x += pas) { poserB(x, -lz / 2, 0); poserB(x, lz / 2, 0); }
    for (let z = -lz / 2 + pas / 2; z < lz / 2; z += pas) { poserB(-lx / 2, z, Math.PI / 2); poserB(lx / 2, z, Math.PI / 2); }
    for (const [x, z] of [[-lx / 2 - 1, lz / 2 + 1], [lx / 2 + 1, lz / 2 + 1]]) { const c = A.copie(A.chemin('roads', 'construction-cone')); c.scale.setScalar(E); c.position.set(x, 0, z); g.add(c); }
    // Échafaudage : arêtes de la boîte finale.
    const echaf = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(lx - 2, t.y, lz - 2)), new THREE.LineBasicMaterial({ color: '#e08a1e' }));
    echaf.position.y = t.y / 2; g.add(echaf);
    // Grue jaune.
    const jaune = new THREE.MeshStandardMaterial({ color: '#f2b417', roughness: 0.6 }), gris = new THREE.MeshStandardMaterial({ color: '#59606b', roughness: 0.8 });
    const hM = t.y + 7;
    const grue = new THREE.Group(); grue.position.set(lx / 2 - 1.5, 0, -lz / 2 + 1.5); g.add(grue);
    const mat = new THREE.Mesh(new THREE.BoxGeometry(0.8, hM, 0.8), jaune); mat.position.y = hM / 2; mat.castShadow = true; grue.add(mat);
    const fleche = new THREE.Group(); fleche.position.y = hM; grue.add(fleche);
    const bras = new THREE.Mesh(new THREE.BoxGeometry(Math.max(10, lx), 0.6, 0.6), jaune); bras.position.x = -Math.max(10, lx) / 2 + 2; bras.castShadow = true; fleche.add(bras);
    const contre = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.2), gris); contre.position.set(3.2, -0.3, 0); fleche.add(contre);
    const cabine = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 1.1), gris); cabine.position.set(0.4, -0.9, 0.8); fleche.add(cabine);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 4), gris); fleche.add(cable);
    const charge = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.4), new THREE.MeshStandardMaterial({ color: '#b5452f' })); fleche.add(charge);
    return { groupe: g, fleche, cable, charge, hM, portee: Math.max(10, lx) - 3, k: 0 };
  }

  animerChantiers(dt, t) {
    this.alentours.animer(dt);
    if (this.vie) this.vie.animer(dt, t);
    if (this.empire) this.empire.animer(dt, t);
    // Vue intérieure : tout ce qu'on a ajouté au-dessus de l'agence s'efface.
    const dehors = !this.dedans, E = this.empire;
    for (const o of [this.decorAgence, E && E.tour, E && E.helico]) if (o) o.visible = dehors;
    if (this.amenagements) this.amenagements.animer(dt, t);
    for (const ch of this.chantiers.values()) {
      ch.fleche.rotation.y = Math.sin(t * 0.35) * 1.1;
      const x = -ch.portee * (0.45 + 0.35 * Math.sin(t * 0.6)), y = 2 + (Math.sin(t * 0.9) * 0.5 + 0.5) * (ch.hM - 4);
      ch.cable.position.set(x, -(ch.hM - y) / 2, 0); ch.cable.scale.y = Math.max(0.1, ch.hM - y);
      ch.charge.position.set(x, -(ch.hM - y), 0);
    }
    // Rebond d'un bâtiment qui vient d'être fini.
    for (const b of this.batiments.values()) {
      const o = b.objet; if (o.userData.rebond == null) continue;
      o.userData.rebond += dt; const k = o.userData.rebond / 0.6;
      if (k >= 1) { o.scale.y = 1; o.userData.rebond = null; } else o.scale.y = 1 + Math.sin(k * Math.PI) * 0.12 * (1 - k);
    }
    // Ouverture d'un quartier : la brume se lève, l'herbe reprend ses couleurs.
    for (const Q of this.quartiers.values()) {
      if (Q.ouverture == null) { if (Q.brume.visible) Q.brume.position.y = Math.sin(t * 0.6 + Q.brume.userData.ph) * 0.3; continue; }
      Q.ouverture += dt / 1.8; const k = Math.min(1, Q.ouverture);
      Q.brume.position.y = k * 14; Q.brume.scale.y = 1 - k * 0.5; Q.brume.userData.mat.opacity = 0.96 * (1 - k);
      Q.herbe.color.set('#c3ccd4').lerp(new THREE.Color(this.teinteHerbe), k);
      Q.groupe.scale.y = Math.max(0.01, k);
      if (k >= 1) { Q.ouverture = null; Q.brume.visible = false; Q.groupe.scale.y = 1; }
    }
  }

  // Emprise totale (diorama + quartiers), pour borner la caméra.
  emprise() {
    const H = this.v.taille / 2; const e = { x0: -H, x1: H, z0: -H, z1: H };
    for (const q of this.v.quartiers || []) { e.x0 = Math.min(e.x0, q.plaque.x0); e.x1 = Math.max(e.x1, q.plaque.x1); e.z0 = Math.min(e.z0, q.plaque.z0); e.z1 = Math.max(e.z1, q.plaque.z1); }
    return e;
  }

  // ---------- Routes : tuiles Kenney choisies selon les voisines ----------
  routes() {
    const T = this.v.tuile, E = this.v.echelles.roads;
    if (!this.groupeRoutes) {
      this.groupeRoutes = new THREE.Group(); this.groupe.add(this.groupeRoutes);
      // Les routes des quartiers à venir sont réservées : ni arbre ni lampadaire dessus.
      for (const q of this.v.quartiers || []) for (const [i, j] of q.routes) this.occupe.push({ x0: i * T - T / 2 - 0.5, x1: i * T + T / 2 + 0.5, z0: j * T - T / 2 - 0.5, z1: j * T + T / 2 + 0.5 });
    }
    this.groupeRoutes.clear();
    const cellules = [...this.v.routes.cellules, ...(this.v.quartiers || []).filter((q) => this.quartiersOuverts.has(q.id)).flatMap((q) => q.routes)];
    const cles = new Set(cellules.map(([i, j]) => i + ',' + j));
    const ouvert = new Map(this.v.routes.bordsOuverts.map(([i, j, d]) => [i + ',' + j, d]));
    const a = (i, j) => cles.has(i + ',' + j);
    // ouvertures de base de chaque modèle (N = -z, E = +x, S = +z, O = -x)
    const bases = [
      ['road-crossroad', ['N', 'E', 'S', 'O']],
      ['road-intersection', ['E', 'O', 'S']],
      ['road-straight', ['N', 'S']],
      ['road-bend', ['S', 'O']],
      ['road-end-round', ['E']]
    ];
    const vec = { N: [0, -1], E: [1, 0], S: [0, 1], O: [-1, 0] };
    const nom = (x, z) => Object.keys(vec).find((k) => vec[k][0] === Math.round(x) && vec[k][1] === Math.round(z));
    const tourner = (d, q) => { let [x, z] = vec[d]; for (let k = 0; k < q; k++) { [x, z] = [z, -x]; } return nom(x, z); };
    const pont = this.v.routes.pont.join(',');
    for (const c of cellules) {
      const [i, j] = c, k = i + ',' + j;
      const m = new Set();
      if (a(i, j - 1)) m.add('N'); if (a(i + 1, j)) m.add('E'); if (a(i, j + 1)) m.add('S'); if (a(i - 1, j)) m.add('O');
      if (ouvert.has(k)) m.add(ouvert.get(k));
      let choix = null;
      for (const [modele, ouv] of bases) {
        if (ouv.length !== m.size) continue;
        for (let q = 0; q < 4; q++) {
          const r = ouv.map((d) => tourner(d, q));
          if (r.every((d) => m.has(d))) { choix = [modele, q]; break; }
        }
        if (choix) break;
      }
      if (!choix) continue;
      let [modele, q] = choix;
      if (k === pont) modele = 'road-bridge';
      const o = A.copie(A.chemin('roads', modele));
      A.retexturer(o, 'route', this.paletteRoute);
      o.scale.setScalar(E);
      o.rotation.y = q * Math.PI / 2;
      o.position.set(i * T, 0.02, j * T);
      o.traverse((n) => { if (n.isMesh) { n.castShadow = modele === 'road-bridge'; n.receiveShadow = true; } });
      this.groupeRoutes.add(o);
      this.occupe.push({ x0: i * T - T / 2 - 0.5, x1: i * T + T / 2 + 0.5, z0: j * T - T / 2 - 0.5, z1: j * T + T / 2 + 0.5 });
    }
    this.groupeRoutes.add(passages(cellules, T, 0.17));
  }

  // ---------- Dalles, parkings, places ----------
  lots() {
    this.lotsParId = new Map();
    for (const l of this.v.lots) {
      const tex = l.type === 'parking' ? texParking(l) : l.type === 'pave' ? texPave() : l.type === 'beton' ? texBeton() : texDalle();
      const g = new RoundedBoxGeometry(l.l, 0.3, l.p, 2, 0.12);
      const mat = matiere(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, envMapIntensity: 0.3 }), 'sol');
      const mesh = new THREE.Mesh(g, mat);
      mesh.position.set(l.x, 0.08, l.z);
      mesh.receiveShadow = true;
      this.groupe.add(mesh);
      this.lotsParId.set(l.id, l);
      this.occupe.push({ x0: l.x - l.l / 2 - 0.6, x1: l.x + l.l / 2 + 0.6, z0: l.z - l.p / 2 - 0.6, z1: l.z + l.p / 2 + 0.6, lot: l.type });
    }
  }

  placeParking(lot, n) {
    const l = this.lotsParId.get(lot);
    const k = l.places;
    if (l.sens === 'x') { const pas = l.l / k; return { x: l.x - l.l / 2 + pas * (n + 0.5), z: l.z, rot: 180 }; }
    const pas = l.p / k; return { x: l.x, z: l.z - l.p / 2 + pas * (n + 0.5), rot: 90 };
  }

  // ---------- Local de l'agence : les bâtiments marqués « local » n'apparaissent qu'à partir de ce local ----------
  appliquerLocal(local, ordre) {
    if (local) { this.local = local; this.ordreLocaux = ordre || this.ordreLocaux; }
    const o = this.ordreLocaux || []; const n = o.indexOf(this.local);
    for (const b of this.batiments.values()) if (b.def.local) b.objet.visible = n >= o.indexOf(b.def.local);
  }

  majAgence(points) { majAgence(this, points); }

  // 1.3 : enseigne d'un client typique de la région.
  renommerEnseigne(id, texte) {
    const b = this.batiments.get(id); if (!b) return; const ancienne = b.objet.userData.enseigne; if (!ancienne || ancienne.userData.texte === texte) return;
    const e = enseigne(texte, b.def.equipe ? COULEURS_EQUIPES[b.def.equipe] : teinteEnseigne(id), b.taille); e.userData.texte = texte;
    e.position.copy(ancienne.position); e.rotation.copy(ancienne.rotation); e.scale.copy(ancienne.scale);
    ancienne.parent.add(e); ancienne.parent.remove(ancienne); b.objet.userData.enseigne = e;
  }
  // 1.4 : nom et logo de la société : enseigne, drapeau et voitures.
  identite(L, logo, nom) {
    this.ident = { L, logo, nom };
    const c = document.createElement('canvas'); c.width = c.height = 128; dessinerLogo(c.getContext('2d'), L, logo, nom, 8, 8, 112, '#ffffff'); logoAuto(c);
    const b = this.batiments.get('agence'), a = b && b.objet.userData.enseigne;
    if (a) { const e = enseigne(nom.toUpperCase(), this._teinteAgence || COULEURS_EQUIPES.bleus, b.taille, this.ident); e.position.copy(a.position); e.rotation.copy(a.rotation); e.scale.copy(a.scale); a.parent.add(e); a.parent.remove(a); b.objet.userData.enseigne = e; }
    if (this.matDrapeau) { this.matDrapeau.map.dispose(); this.matDrapeau.map = texDrapeau(logo.fond === '#F6F3EA' ? COULEURS_EQUIPES.bleus : logo.fond, this.ident); }
  }
  // 1.3 : couleur de façade de l'agence (reglages.style.facades) : murs et enseigne.
  teinterAgence(couleur) {
    if (!couleur || this._teinteAgence === couleur) return; this._teinteAgence = couleur;
    const teinte = equipeFn(A.hex(couleur));
    for (const id of ['agence', 'annexe_agence', 'garage_agence']) {
      const b = this.batiments.get(id); if (!b) continue;
      b.objet.traverse((o) => { if (o.isMesh && o.userData.matAvantEquipe && !o.userData.enseigne) { o.material = o.userData.matAvantEquipe; A.retexturer(o, 'agence-' + couleur, teinte); } });
      const ancienne = b.objet.userData.enseigne, texte = this.ident ? this.ident.nom.toUpperCase() : b.def.enseigne;
      if (ancienne && b.def.enseigne) { const e = enseigne(texte, couleur, b.taille, this.ident); e.position.copy(ancienne.position); e.rotation.copy(ancienne.rotation); e.scale.copy(ancienne.scale); ancienne.parent.add(e); ancienne.parent.remove(ancienne); b.objet.userData.enseigne = e; }
    }
  }
  // Un concurrent racheté passe aux couleurs des Bleus : murs, enseigne et voitures de son parking.
  repeindre(camp, vers = 'bleus', texte) {
    const coul = A.hex(COULEURS_EQUIPES[vers]), teinte = equipeFn(coul);
    for (const b of this.batiments.values()) {
      if (b.def.equipe !== camp) continue;
      b.objet.traverse((o) => { if (o.isMesh && o.userData.matAvantEquipe) { o.material = o.userData.matAvantEquipe; A.retexturer(o, 'equipe-' + vers, teinte); } });
      const ancienne = b.objet.userData.enseigne;
      if (ancienne && texte) {
        const e = enseigne(texte, COULEURS_EQUIPES[vers], b.taille);
        e.position.copy(ancienne.position); e.rotation.copy(ancienne.rotation); e.scale.copy(ancienne.scale);
        b.objet.remove(ancienne); b.objet.add(e); b.objet.userData.enseigne = e;
      }
    }
    for (const { g, v } of this.garees || []) if (g.equipe === camp) {
      peindreVehicule(v, COULEURS_EQUIPES[vers]);
    }
  }

  // Clients fidèles : leurs abords s'embellissent (niveaux : { idBâtiment: étoiles }).
  majEtoiles(niveaux) { for (const [id, b] of this.batiments) if (b.def.modele && !b.def.terrain && id !== 'agence' && !b.def.equipe) embellirClient(b, niveaux[id] || 0); }

  // ---------- Bâtiments ----------
  poser(def, modele, echelle) {
    const [p, n] = modele.split('/'), auto = p === 'cars' && estVehicule(n);
    const o = auto ? construireVehicule(n, def.equipe && COULEURS_EQUIPES[def.equipe]) : A.copie(A.chemin(p, n));
    if (auto) echelle = 1;
    if (!auto && p !== 'characters') {
      // 1.3 : une façade pastel par bâtiment (hors voitures), choisie d'après son identifiant : la ville a des couleurs.
      const F = this.palettesFacades, cle = def.id || (def.x + ',' + def.z);
      let h = 0; for (const ch of String(cle)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
      const k = { bleus: 3, jaunes: 5 }[def.equipe] ?? h % Math.max(1, F.length);
      A.retexturer(o, /building/.test(n) && F[k] ? 'bat-f' + k : 'bat', /building/.test(n) && F[k] ? F[k] : this.paletteBat);
      if (p === 'suburban' && /building/.test(n)) { const T = this.v.toits || TOITS, c = T[h % T.length]; A.retexturer(o, 'toit-' + c, toitFn(A.hex(c))); }
    }
    o.scale.setScalar(echelle);
    // Centrer l'empreinte sur (x,z) et poser au sol.
    const boite = new THREE.Box3().setFromObject(o);
    const c = boite.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    o.position.set(-c.x, -boite.min.y, -c.z);
    pivot.add(o);
    pivot.position.set(def.x, def.y || 0, def.z);
    pivot.rotation.y = (def.rot || 0) * RAD;
    pivot.userData.taille = boite.getSize(new THREE.Vector3());
    if (auto) { const t = pivot.userData.taille; detaillerVehicule(pivot, ombreContact(t.x * 1.5, t.z * 1.2, 0.65, false, -0.1), def.equipe); }
    return pivot;
  }

  batiment(b) {
    const pivot = b.objet ? this.poserObjet(b) : this.poser(b, b.modele, b.echelle);
    const taille = pivot.userData.taille;
    pivot.add(ombreContact(taille.x * 1.3 + 2, taille.z * 1.3 + 2, 0.6, false, -0.19));
    if (b.equipe) {
      const coul = A.hex(COULEURS_EQUIPES[b.equipe]);
      const teinte = equipeFn(coul);
      pivot.traverse((o) => { if (o.isMesh) { o.userData.matAvantEquipe = o.material; A.retexturer(o, 'equipe-' + b.equipe, teinte); } });
    }
    pivot.position.y += 0.22;
    this.groupe.add(pivot);
    if (b.quartier) pivot.visible = false;
    if (b.enseigne) {
      const e = enseigne(b.enseigne, b.equipe ? COULEURS_EQUIPES[b.equipe] : teinteEnseigne(b.id), taille);
      // enseigneRot : direction (en degrés, repère du monde) vers laquelle l'enseigne regarde.
      if (b.enseigneRot != null) e.rotation.y = (b.enseigneRot - (b.rot || 0)) * RAD;
      e.userData.texte = b.enseigne; pivot.add(e); pivot.userData.enseigne = e;
    }
    if (b.fumee) for (const f of b.fumee) {
      const p = new THREE.Vector3(...f); p.applyAxisAngle(new THREE.Vector3(0, 1, 0), (b.rot || 0) * RAD);
      this.fumees.push({ position: p.add(pivot.position), teinte: b.fumeeTeinte || '#eeeeee', id: b.id, cache: !!b.quartier });
    }
    const ancre = new THREE.Vector3(...(b.ancre || [0, taille.y + 2, 0])).add(pivot.position);
    this.batiments.set(b.id, { objet: pivot, def: b, taille, ancre });
    // Boîte de toucher.
    if (b.interactif) {
      const zone = new THREE.Mesh(new THREE.BoxGeometry(taille.x + 2, taille.y + 2, taille.z + 2), new THREE.MeshBasicMaterial({ visible: false }));
      zone.position.y = taille.y / 2;
      zone.userData.id = b.id;
      pivot.add(zone);
      this.cliquables.push(zone);
    }
    const dx = (Math.abs(Math.cos((b.rot || 0) * RAD)) * taille.x + Math.abs(Math.sin((b.rot || 0) * RAD)) * taille.z) / 2;
    const dz = (Math.abs(Math.sin((b.rot || 0) * RAD)) * taille.x + Math.abs(Math.cos((b.rot || 0) * RAD)) * taille.z) / 2;
    this.occupe.push({ x0: b.x - dx - 1, x1: b.x + dx + 1, z0: b.z - dz - 1, z1: b.z + dz + 1 });
  }

  // Un bâtiment dessiné par le jeu (parc) plutôt que tiré d'un modèle.
  poserObjet(b) { const g = new THREE.Group(); g.add(b.objet()); g.userData.taille = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3()); g.position.set(b.x, 0, b.z); g.rotation.y = (b.rot || 0) * RAD; return g; }

  // ---------- Parcelles à venir : contour bleu en pointillés ----------
  parcelles() {
    this.parcellesObj = new Map();
    for (const p of this.v.parcelles) {
      const g = pointilles(p.l, p.p, '#3d8bff');
      g.position.set(p.x, 0.12, p.z);
      this.groupe.add(g);
      const zone = new THREE.Mesh(new THREE.BoxGeometry(p.l, 3, p.p), new THREE.MeshBasicMaterial({ visible: false }));
      zone.position.set(p.x, 1.5, p.z); zone.userData.id = p.id; zone.userData.parcelle = true;
      this.groupe.add(zone); this.cliquables.push(zone);
      this.parcellesObj.set(p.id, { def: p, ancre: new THREE.Vector3(p.x, 2.5, p.z) });
      this.occupe.push({ x0: p.x - p.l / 2, x1: p.x + p.l / 2, z0: p.z - p.p / 2, z1: p.z + p.p / 2 });
    }
  }

  // ---------- Vues de gestion : un voile de couleur sur chaque bâtiment (et une colonne pour les recettes) ----------
  calque(liste) {
    if (this.groupeCalque) { this.groupe.remove(this.groupeCalque); this.groupeCalque.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); this.groupeCalque = null; }
    if (!liste) return;
    const g = this.groupeCalque = new THREE.Group(); this.groupe.add(g);
    for (const { id, couleur, hauteur } of liste) {
      const b = this.batiments.get(id); if (!b || !b.objet.visible) continue;
      const t = b.taille, y = b.objet.position.y, mk = (geo, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); m.raycast = () => {}; m.renderOrder = 3; g.add(m); return m; };
      const v = mk(new THREE.BoxGeometry(t.x + 0.5, t.y + 0.4, t.z + 0.5), 0.55); v.position.set(b.def.x, y + t.y / 2, b.def.z); v.rotation.y = (b.def.rot || 0) * RAD;
      const s = mk(new THREE.BoxGeometry(t.x + 3, 0.06, t.z + 3), 0.75); s.position.set(b.def.x, 0.36, b.def.z); s.rotation.y = v.rotation.y;
      if (hauteur) { const c = mk(new THREE.CylinderGeometry(1.5, 1.5, hauteur, 24), 1); c.material.dispose(); c.material = new THREE.MeshStandardMaterial({ color: couleur, roughness: 0.55, emissive: couleur, emissiveIntensity: 0.15 }); c.castShadow = true; c.position.set(b.def.x, y + t.y + hauteur / 2 + 0.3, b.def.z); }
    }
  }

  // ---------- Contour de sélection : bleu épais ----------
  contourSelection() {
    this.selection = new THREE.Group();
    this.selection.visible = false;
    this.groupe.add(this.selection);
  }

  selectionner(id) {
    this.selection.clear();
    const b = this.batiments.get(id);
    if (!b) { this.selection.visible = false; return; }
    const d = b.def; const t = b.taille;
    const rot = (d.rot || 0) * RAD;
    const lx = Math.abs(Math.cos(rot)) * t.x + Math.abs(Math.sin(rot)) * t.z + 3;
    const lz = Math.abs(Math.sin(rot)) * t.x + Math.abs(Math.cos(rot)) * t.z + 3;
    const anneau = cadre(lx, lz, 0.75, '#2F7DF6');
    anneau.position.set(d.x, 0.32, d.z);
    this.selection.add(anneau);
    this.selection.visible = true;
    this.selection.userData.t0 = performance.now();
  }

  // ---------- Véhicules garés ----------
  // Véhicule de mission supplémentaire, aux couleurs d'une équipe (pas garé : la mise en scène le pose et l'enlève).
  voitureEquipe(modele, equipe) {
    const v = this.poser({ x: 0, z: 0, rot: 0, equipe }, modele, this.v.echelles.cars);
    v.position.y = 0.24;
    if (equipe === 'bleus' && this.look) rhabiller(v, this.look);
    return v;
  }
  // Ce qui tombe ou vole selon la météo du jour.
  tomber(id) {
    const veut = { pluie: 'pluie', orage: 'pluie', vent: 'feuilles', neige: 'flocons' }[id], F = { pluie: creerPluie, feuilles: creerFeuilles, flocons: creerFlocons };
    if (veut && !this[veut]) { this[veut] = F[veut](); this.groupe.add(this[veut]); } for (const k of Object.keys(F)) if (this[k]) this[k].visible = k === veut;
  }
  // La mascotte monte sur le toit de la voiture de service.
  mascotte(espece) {
    const s = this.voitures.get('voiture_service'); if (!s) return; if (this._masc) this._masc.removeFromParent(); this._masc = null; if (!espece) return; s.objet.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(s.objet), k = s.objet.getWorldScale(new THREE.Vector3()).x, o = construireMascotte(espece), p = s.objet.worldToLocal(b.getCenter(new THREE.Vector3()).setY(b.max.y)); o.position.copy(p); o.scale.setScalar(1.15 / k); o.traverse((x) => { x.raycast = () => {}; }); s.objet.add(o); this._masc = o;
  }
  // Le véhicule des Bleus prend le style choisi au garage ; le toucher ouvre le garage.
  habillerFlotte(look) {
    this.look = look; const s = this.voitures.get('voiture_service'); if (!s) return; rhabiller(s.objet, look);
    s.objet.traverse((o) => { if (o.isMesh && !o.userData.id) { o.userData.id = 'garage'; this.cliquables.push(o); } });
  }

  vehiculesGares() {
    for (const g of this.v.vehiculesGares) {
      const p = this.placeParking(g.lot, g.place);
      const v = this.poser({ x: p.x, z: p.z, rot: p.rot + (this.rand() - 0.5) * 6, equipe: g.equipe }, g.modele, this.v.echelles.cars);
      v.position.y = 0.24;
      (this.garees || (this.garees = [])).push({ g, v });
      this.groupe.add(v);
      if (g.id) this.voitures.set(g.id, { objet: v, place: p });
      this.occupe.push({ x0: p.x - 2, x1: p.x + 2, z0: p.z - 2, z1: p.z + 2 });
    }
  }

  // ---------- Décor instancié (arbres, buissons, fleurs) ----------
  libre(x, z, marge = 0) {
    const H = this.v.taille / 2 - 2.5;
    if (Math.abs(x) > H || Math.abs(z) > H) return false;
    for (const r of this.occupe) if (x > r.x0 - marge && x < r.x1 + marge && z > r.z0 - marge && z < r.z1 + marge) return false;
    return true;
  }

  // Forêts d'un quartier : instanciées à part, dans le groupe du quartier.
  foretsQuartier(q) {
    const parType = new Map(); const ech = this.v.echelles.nature;
    for (const f of q.foret || []) {
      let n = 0, essais = 0;
      while (n < f.n && essais++ < f.n * 12) {
        const a = this.rand() * Math.PI * 2, d = Math.sqrt(this.rand()) * f.r;
        const x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
        if (this.occupe.some((o) => x > o.x0 - 1.2 && x < o.x1 + 1.2 && z > o.z0 - 1.2 && z < o.z1 + 1.2)) continue;
        const type = f.types[Math.floor(this.rand() * f.types.length)];
        if (!parType.has(type)) parType.set(type, []);
        parType.get(type).push({ x, z, s: ech * (0.75 + this.rand() * 0.55), r: this.rand() * Math.PI * 2 });
        this.occupe.push({ x0: x - 1.4, x1: x + 1.4, z0: z - 1.4, z1: z + 1.4 }); n++;
      }
    }
    this.planter(parType, this.quartiers.get(q.id).groupe);
  }
  planter(parType, parent) { (this.plantations || (this.plantations = [])).push(new Plantation(parType, parent, TEINTES.feuilles)); }

  // 1.11 : plus de grands terrains vides. Bosquets, buissons, fleurs et rochers poussent partout où rien n'est prévu.
  semis(ajoute, ech) {
    const H = this.v.taille / 2 - 3, E = this.v.embellie || {}, r = alea(5077), bruit = (x, z) => Math.sin(x * 0.17 + 1.3) * Math.cos(z * 0.14 - 0.6) + 0.5 * Math.sin(x * 0.31 - z * 0.27);
    const reserves = Object.values(E).filter((p) => Array.isArray(p) && p.length === 2), friche = new Map(), pre = ['plant_bush', 'grass_large', 'flower_redA', 'flower_yellowA', 'flower_purpleA', 'plant_bushSmall'];
    const enFriche = (x, z) => { const L = this.occupe.filter((o) => x > o.x0 - 0.4 && x < o.x1 + 0.4 && z > o.z0 - 0.4 && z < o.z1 + 0.4); return L.length > 0 && L.every((o) => o.friche); };
    const feuillus = ['tree_oak', 'tree_default', 'tree_fat', 'tree_detailed', 'tree_small'], pins = ['tree_pineRoundA', 'tree_pineRoundC'], bas = ['plant_bush', 'plant_bushSmall', 'grass_large', 'flower_redA', 'flower_yellowA', 'flower_purpleA', 'rock_smallA'];
    for (let x = -H; x <= H; x += 3.4) for (let z = -H; z <= H; z += 3.4) {
      const px = x + (r() - 0.5) * 2.8, pz = z + (r() - 0.5) * 2.8, b = bruit(px, pz), k = r(), t = r(), a = r() * 6.28, e = r();
      if (k > 0.2 && enFriche(px, pz)) {
        const T = pre[Math.floor(t * pre.length)]; if (!friche.has(T)) friche.set(T, []);
        for (let i = 0; i < 3; i++) { const qx = px + (r() - 0.5) * 2.4 * (i > 0), qz = pz + (r() - 0.5) * 2.4 * (i > 0); if (enFriche(qx, qz)) friche.get(T).push({ x: qx, z: qz, s: ech * (0.6 + r() * 0.5), r: r() * 6.28 }); }
        continue;
      }
      if (reserves.some((p) => Math.hypot(p[0] - px, p[1] - pz) < 5)) continue;
      if (b > 0.35 && k < 0.6 && this.libre(px, pz, 2)) {
        const L = bruit(px * 0.5 + 9, pz * 0.5) > 0.15 ? pins : feuillus; ajoute(L[Math.floor(t * L.length)], px, pz, ech * (0.7 + e * 0.6), a); this.occupe.push({ x0: px - 1.4, x1: px + 1.4, z0: pz - 1.4, z1: pz + 1.4 });
      } else if (k > (b > 0 ? 0.35 : 0.6) && this.libre(px, pz, 0.5)) {
        const T = bas[Math.floor(t * bas.length)]; ajoute(T, px, pz, ech * (0.7 + e * 0.5), a);
        if (/flower|grass/.test(T)) for (let i = 0; i < 2; i++) { const qx = px + (r() - 0.5) * 2, qz = pz + (r() - 0.5) * 2; if (this.libre(qx, qz, 0.3)) ajoute(T, qx, qz, ech * (0.6 + r() * 0.4), r() * 6.28); }
      }
    }
    if (friche.size) { this.planter(friche, this.groupe); this.friche = this.plantations[this.plantations.length - 1]; }
  }

  // Là où un projet vient de se construire, le pré s'efface.
  nettoyerFriche() {
    const G = [this.projets && this.projets.g, this.embellie && this.embellie.g].filter(Boolean); let n = 0; for (const g of G) g.traverse(() => n++);
    if (!this.friche || n === this._nFriche) return; this._nFriche = n; const B = [], b = new THREE.Box3();
    for (const g of G) { g.updateMatrixWorld(true); g.traverse((o) => { if (!o.isMesh || o.isInstancedMesh) return; b.setFromObject(o); if (b.max.x - b.min.x < 24 && b.max.z - b.min.z < 24) B.push([b.min.x - 0.8, b.max.x + 0.8, b.min.z - 0.8, b.max.z + 0.8]); }); }
    this.friche.degager((x, z) => B.some((r) => x > r[0] && x < r[1] && z > r[2] && z < r[3]));
  }

  decor() {
    for (const q of this.v.quartiers || []) decorQuartier(this, q.id, this.quartiers.get(q.id).groupe);
    for (const q of this.v.quartiers || []) this.foretsQuartier(q);
    this.vie = new Vie(this);
    for (const o of this.v.decor.objets) { const p = this.poser(o, o.modele, o.echelle); p.position.y += 0.2 + (o.y || 0); this.groupe.add(p); }
    const parType = new Map();
    const ajoute = (type, x, z, s, r) => { if (!parType.has(type)) parType.set(type, []); parType.get(type).push({ x, z, s, r }); };
    const ech = this.v.echelles.nature;
    for (const f of this.v.decor.foret) {
      let n = 0, essais = 0;
      while (n < f.n && essais++ < f.n * 12) {
        const a = this.rand() * Math.PI * 2, d = Math.sqrt(this.rand()) * f.r;
        const x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
        const type = f.types[Math.floor(this.rand() * f.types.length)];
        const petit = /flower|grass|rock_small|bushSmall/.test(type);
        if (!this.libre(x, z, petit ? 0 : 1.2)) continue;
        ajoute(type, x, z, ech * (0.75 + this.rand() * 0.55) * (petit ? 0.8 : 1), this.rand() * Math.PI * 2);
        if (!petit) this.occupe.push({ x0: x - 1.4, x1: x + 1.4, z0: z - 1.4, z1: z + 1.4 });
        n++;
      }
    }
    this.semis(ajoute, ech);
    for (const al of this.v.decor.alignements) {
      const [x0, z0] = al.de, [x1, z1] = al.a; const L = Math.hypot(x1 - x0, z1 - z0); const n = Math.floor(L / al.pas);
      for (let k = 0; k <= n; k++) {
        const x = x0 + (x1 - x0) * k / n, z = z0 + (z1 - z0) * k / n;
        ajoute(al.types[k % al.types.length], x, z, ech * (0.85 + this.rand() * 0.25), this.rand() * Math.PI * 2);
      }
    }
    // Touffes d'herbe et fleurs semées un peu partout, hors des routes et des bâtiments.
    const S = this.v.taille - 6, semis = ['grass', 'grass_large', 'grass', 'flower_yellowA', 'grass', 'flower_redA'];
    for (let k = 0; k < 260; k++) { const x = (this.rand() - 0.5) * S, z = (this.rand() - 0.5) * S; if (this.libre(x, z, 0)) ajoute(semis[k % 6], x, z, ech * (0.7 + this.rand() * 0.5), this.rand() * 6.28); }
    this.planter(parType, this.groupe);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    // Une tache d'ombre douce au pied de chaque arbre (ils ne flottent plus).
    const pieds = []; for (const [type, liste] of parType) if (!/flower|grass|rock|Small/.test(type)) pieds.push(...liste);
    if (pieds.length) {
      const tache = ombreContact(1, 1, 0.5, true, 0);
      const im = new THREE.InstancedMesh(tache.geometry, tache.material, pieds.length);
      pieds.forEach((it, i) => { const d = it.s / ech * 2.6; m.compose(p.set(it.x, 0.07, it.z), q.identity(), s.set(d, 1, d)); im.setMatrixAt(i, m); });
      im.renderOrder = -1; this.groupe.add(im);
    }
  }

  lampadaires() {
    const L = this.v.decor.lampadaires; const T = this.v.tuile;
    const pos = [];
    for (let x = -42; x <= 42; x += L.pas) {
      if (Math.abs(x - this.v.riviere.x) < 6) continue;
      pos.push([x, T - 3.55, 0]); pos.push([x + L.pas / 2, T + 3.55, 180]);
    }
    for (let z = -28; z <= 0; z += L.pas) pos.push([T + 3.55, z, 270]);
    const [pk, n] = L.modele.split('/');
    const morceaux = A.morceaux(A.chemin(pk, n));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(L.echelle, L.echelle, L.echelle), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    for (const mo of morceaux) {
      const mat = Array.isArray(mo.material) ? mo.material.map((x) => x) : mo.material;
      const im = new THREE.InstancedMesh(mo.geometry, mat, pos.length);
      pos.forEach(([x, z, r], i) => { q.setFromAxisAngle(Y, r * RAD); p.set(x, 0.1, z); m.compose(p, q, s).multiply(mo.matrix); im.setMatrixAt(i, m); });
      im.castShadow = true; this.groupe.add(im);
    }
    // La nuit : une flaque de lumière chaude au pied de chaque lampadaire.
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, 'rgba(255,214,140,1)'); g.addColorStop(0.5, 'rgba(255,190,110,.45)'); g.addColorStop(1, 'rgba(255,170,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    const geo = new THREE.PlaneGeometry(7, 7); geo.rotateX(-Math.PI / 2);
    this.matHalos = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const halos = new THREE.InstancedMesh(geo, this.matHalos, pos.length);
    const dec = 1.6; // la tête du lampadaire dépasse vers la route
    pos.forEach(([px, pz, r], i) => { const a = r * RAD; m.compose(p.set(px + Math.sin(a) * dec, 0.16, pz + Math.cos(a) * dec), q.identity(), s.set(1, 1, 1)); halos.setMatrixAt(i, m); });
    halos.renderOrder = 1; halos.raycast = () => {}; this.groupe.add(halos);
  }

  // La nuit tombe (k de 0 à 1) : fenêtres et lampadaires s'allument.
  eclairer(k) {
    if (this._nuit !== undefined && Math.abs(this._nuit - k) < 0.01) return;
    this._nuit = k;
    A.allumerFenetres(k);
    if (this.matHalos) this.matHalos.opacity = k * 0.42;
    allumerPhares(k); if (TERRE) TERRE.emissiveIntensity = 0.3 * (1 - 0.8 * k);
    ENSEIGNES.nuit = k * 0.75; for (const m of ENSEIGNES) m.emissiveIntensity = ENSEIGNES.nuit;
    // Les reflets du ciel baissent avec le jour : sinon murs et carrosseries restent blancs la nuit.
    const vus = new Set();
    this.m.scene.traverse((o) => { if (o.isMesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m && m.envMapIntensity != null && !vus.has(m)) { vus.add(m); if (m.userData.reflet == null) m.userData.reflet = m.envMapIntensity; m.envMapIntensity = m.userData.reflet * (1 - 0.55 * k); } });
  }

  // La saison du jeu habille la ville : herbe, feuillages, neige selon la région (regions.json, neige).
  saison(nom) {
    if (this._saison === nom) return; this._saison = nom;
    const H = { printemps: ['#83bd58', '#acd46f', '#63a54b'], ete: ['#8cbf6c', '#b3d488', '#6aa75f'], automne: ['#a9b365', '#cdbb6c', '#8a9a55'], hiver: ['#8fb583', '#b3cb9a', '#74a071'] }[nom] || ['#7fb45a', '#a3c96c', '#5f9a4c'];
    SAISON.herbeA.value.set(H[0]); SAISON.herbeB.value.set(H[1]); SAISON.herbeC.value.set(H[2]);
    const n = nom === 'hiver' ? (this.v.neige ?? 0.6) : 0; SAISON.neige.value = n;
    for (const p of this.plantations || []) p.saison(nom);
    this.alentours.saison(nom);
    if (n >= 0.5 && !this.flocons) { this.flocons = creerFlocons(); this.groupe.add(this.flocons); }
    if (this.flocons) this.flocons.visible = this.meteo ? this.meteo === 'neige' : n >= 0.5;
  }

  drapeau(b) {
    const piv = this.batiments.get(b.id).objet; const t = this.batiments.get(b.id).taille;
    const mat = new THREE.MeshStandardMaterial({ color: '#dfe4ea', roughness: 0.4, metalness: 0.3 });
    const matDrapeau = new THREE.MeshStandardMaterial({ map: texDrapeau(COULEURS_EQUIPES[b.drapeau]), side: THREE.DoubleSide, roughness: 0.8 });
    const poteau = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 9, 8), mat);
    poteau.position.set(t.x / 2 + 2.2, 4.5, t.z / 2 + 0.6);
    poteau.castShadow = true;
    piv.add(poteau);
    const geo = new THREE.PlaneGeometry(3.6, 2.2, 12, 4);
    geo.translate(1.8, 0, 0);
    if (b.drapeau === 'bleus') this.matDrapeau = matDrapeau;
    const toile = new THREE.Mesh(geo, matDrapeau);
    toile.position.set(t.x / 2 + 2.2, 7.8, t.z / 2 + 0.6);
    toile.castShadow = true;
    piv.add(toile);
    const base = geo.attributes.position.array.slice();
    this.drapeaux.push({ geo, base });
  }

  // Repères de la région (phare, beffroi, éoliennes…).
  // 1.3 : toit-terrasse de l'agence selon la région (regions.json, terrasse).
  terrasse() {
    const b = this.batiments.get('agence'); if (!b || !(this.v.terrasse || []).length) return;
    b.objet.updateMatrixWorld(true);
    // Le toit plat est mesuré au rayon : on cherche l'altitude la plus fréquente, puis son emprise.
    const l = cibles(b), bb = new THREE.Box3().setFromObject(b.objet), pts = [];
    for (let x = bb.min.x; x <= bb.max.x; x += 0.5) for (let z = bb.min.z; z <= bb.max.z; z += 0.5) {
      const h = tirer(l, x, 80, z, 0, -1, 0); if (h) pts.push([x, z, Math.round(h.point.y * 10) / 10]);
    }
    const n = {}; for (const q of pts) n[q[2]] = (n[q[2]] || 0) + 1;
    const y = +Object.keys(n).sort((u, v) => n[v] - n[u])[0]; if (!Number.isFinite(y)) return;
    const plat = pts.filter((q) => q[2] === y), xs = plat.map((q) => q[0]), zs = plat.map((q) => q[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    this.toitAgence = { x0, x1, z0, z1, y };
    const t = construireTerrasse(this.v.terrasse, { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, hx: (x1 - x0) / 2 - 1.4, hz: (z1 - z0) / 2 - 1.4, y });
    this.groupe.add(t); this.objetTerrasse = t;
  }
  reperes() {
    this.animReperes = [];
    for (const r of this.v.reperes || []) { const R = construireRepere(r); if (!R) continue; this.groupe.add(R.objet); if (R.animer) this.animReperes.push(R.animer); this.occupe.push({ x0: r.x - 6, x1: r.x + 6, z0: r.z - 6, z1: r.z + 6 }); }
  }
  // La ville bleuit (1.2) : chaque client gagné change d'allure, palier par palier.
  //  servi : fanion bleu sur le toit ; ★1 : halo bleu au sol ; ★2 : station de mesure sur le toit (anémomètre qui tourne) ;
  //  ★3 : boule dorée et halo doré ; contrat-cadre : gyrophare bleu qui clignote. Chaque palier franchi fait rebondir le bâtiment.
  // niveaux : Map id -> etoiles + (contrat-cadre ? 10 : 0)
  majFanions(niveaux) {
    this.fanions = this.fanions || new Map(); this.rebonds = this.rebonds || [];
    if (!this._fanionGeo) {
      this._fanionGeo = { mat: new THREE.CylinderGeometry(0.07, 0.07, 3, 6), toile: new THREE.PlaneGeometry(1.7, 1, 4, 1), boule: new THREE.SphereGeometry(0.22, 10, 8),
        halo: new THREE.RingGeometry(0.66, 0.7, 64), boite: new THREE.BoxGeometry(1.2, 0.8, 1.2), bande: new THREE.BoxGeometry(1.22, 0.18, 1.22),
        axe: new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), bras: new THREE.BoxGeometry(1.1, 0.05, 0.05), coupe: new THREE.SphereGeometry(0.13, 8, 6), phare: new THREE.SphereGeometry(0.2, 12, 8) };
      this._fanionMat = { mat: new THREE.MeshStandardMaterial({ color: '#d9dde3', roughness: 0.4 }), toile: new THREE.MeshStandardMaterial({ color: '#2F7DF6', roughness: 0.6, side: THREE.DoubleSide }),
        or: new THREE.MeshStandardMaterial({ color: '#F5B700', roughness: 0.3, emissive: '#7a5a00', emissiveIntensity: 0.4 }),
        haloBleu: new THREE.MeshBasicMaterial({ color: '#4d9bff', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
        haloOr: new THREE.MeshBasicMaterial({ color: '#ffcc33', transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
        blanc: new THREE.MeshStandardMaterial({ color: '#f4f6fa', roughness: 0.5 }), bleu: new THREE.MeshStandardMaterial({ color: '#2F7DF6', roughness: 0.5 }),
        phare: new THREE.MeshStandardMaterial({ color: '#7fb6ff', emissive: '#2F7DF6', emissiveIntensity: 1.2 }) };
    }
    const G = this._fanionGeo, M = this._fanionMat;
    const retirer = (f) => { this.groupe.remove(f.o); if (f.halo) this.groupe.remove(f.halo); if (f.jardin) this.groupe.remove(f.jardin); };
    for (const [id, f] of this.fanions) if (!niveaux.has(id)) { retirer(f); this.fanions.delete(id); }
    for (const [id, v] of niveaux) {
      const b = this.batiments.get(id); if (!b || !b.objet.visible) continue;
      let f = this.fanions.get(id);
      if (f && f.v === v) continue;
      const monte = f && v > f.v;
      if (f) retirer(f);
      const n = v % 10, cadre = v >= 10;
      const o = new THREE.Group(), p = b.objet.position, h = (b.taille ? b.taille.y : 6) + 0.2;
      const mat = new THREE.Mesh(G.mat, M.mat); mat.position.y = 1.5; o.add(mat);
      const toile = new THREE.Mesh(G.toile, M.toile); toile.position.set(0.87, 2.45, 0); o.add(toile);
      if (n >= 3) { const boule = new THREE.Mesh(G.boule, M.or); boule.position.y = 3.1; o.add(boule); }
      if (n >= 2) { // station de mesure sur le toit
        const st = new THREE.Group(); st.position.set(-1.4, 0, 0.6); st.scale.setScalar(1.5);
        const bx = new THREE.Mesh(G.boite, M.blanc); bx.position.y = 0.4; bx.castShadow = true; st.add(bx);
        const bd = new THREE.Mesh(G.bande, M.bleu); bd.position.y = 0.55; st.add(bd);
        const ax = new THREE.Mesh(G.axe, M.mat); ax.position.y = 1.35; st.add(ax);
        const rot = new THREE.Group(); rot.position.y = 1.9;
        for (const a of [0, Math.PI / 2]) { const br = new THREE.Mesh(G.bras, M.mat); br.rotation.y = a; rot.add(br); }
        for (const [x, z] of [[0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55]]) { const c = new THREE.Mesh(G.coupe, M.bleu); c.position.set(x, 0, z); rot.add(c); }
        st.add(rot); o.userData.tourne = rot;
        if (cadre) { const ph = new THREE.Mesh(G.phare, M.phare.clone()); ph.position.y = 0.95; st.add(ph); o.userData.phare = ph; }
        o.add(st);
      } else if (cadre) { const ph = new THREE.Mesh(G.phare, M.phare.clone()); ph.position.set(-0.8, 0.25, 0); o.add(ph); o.userData.phare = ph; }
      o.position.set(p.x, p.y + h, p.z); o.scale.setScalar(1.8); o.userData.toile = toile;
      this.groupe.add(o);
      let halo = null;
      if (n >= 3) {
        const r = Math.max(b.taille.x, b.taille.z) * 0.85 + 2;
        halo = new THREE.Mesh(G.halo, n >= 3 ? M.haloOr : M.haloBleu); halo.rotation.x = -Math.PI / 2; halo.scale.setScalar(r);
        halo.position.set(p.x, 0.32, p.z); halo.renderOrder = 2; this.groupe.add(halo);
      }
      const jardin = this.jardin(b, n);
      this.fanions.set(id, { o, v, halo, jardin });
      if (monte) { this.rebonds.push({ b: b.objet, o, t: 0 }); this.eclat(p, Math.max(b.taille.x, b.taille.z), n >= 3); }
    }
  }
  // Rebond d'un bâtiment qui passe un palier (et de son équipement sur le toit).
  // 1.3 : un client fidèle soigne ses abords. ★1 : massif de fleurs au pied de la façade ; ★2 : buissons de part et d'autre ;
  // ★3 : une seconde rangée de fleurs. Toujours au pied du mur, pour ne pas mordre sur la route.
  jardin(b, n) {
    if (n < 1 || !b.taille) return null;
    const r = ((b.def.rot || 0) * Math.PI) / 180, d = b.taille.z / 2 + 0.6, p = b.objet.position, g = new THREE.Group();
    const cote = b.taille.x * 0.3; // deux massifs, la porte reste libre
    for (const s of [-1, 1]) { const m = massif(cote, n); m.position.set(p.x + Math.sin(r) * d + Math.cos(r) * s * b.taille.x * 0.32, 0.2, p.z + Math.cos(r) * d - Math.sin(r) * s * b.taille.x * 0.32); m.rotation.y = r; g.add(m); }
    this.groupe.add(g); return g;
  }
  // 1.3 : palier de fidélité franchi : onde de choc au sol, colonne de lumière et étincelles qui jaillissent du toit.
  eclat(p, taille, or) {
    const coul = or ? '#ffc93c' : '#4c9bff', H = taille * 1.2 + 6;
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); this.groupe.add(g);
    const onde = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), new THREE.MeshBasicMaterial({ color: coul, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    onde.rotation.x = -Math.PI / 2; onde.position.y = 0.4; g.add(onde);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(taille * 0.45, taille * 0.6, H, 28, 1, true), new THREE.MeshBasicMaterial({ color: coul, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }));
    col.position.y = H / 2; g.add(col);
    const geo = new THREE.OctahedronGeometry(0.35), mat = new THREE.MeshBasicMaterial({ color: or ? '#ffe28a' : '#bfe0ff' });
    const bits = [];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(geo, mat), a = (i / 18) * Math.PI * 2;
      m.position.set(0, H * 0.55, 0); g.add(m);
      bits.push({ m, v: new THREE.Vector3(Math.cos(a) * (4 + (i % 3) * 2), 9 + (i % 4) * 2.5, Math.sin(a) * (4 + (i % 3) * 2)) });
    }
    (this.eclats || (this.eclats = [])).push({ g, onde, col, bits, t: 0, taille });
  }
  animerEclats(dt) {
    if (!this.eclats || !this.eclats.length) return;
    for (const e of this.eclats) {
      e.t += dt; const k = Math.min(1, e.t / 1.6);
      e.onde.scale.setScalar(1 + k * e.taille * 1.6); e.onde.material.opacity = 0.9 * (1 - k);
      e.col.material.opacity = 0.35 * Math.max(0, 1 - e.t / 0.9); e.col.scale.set(1 - k * 0.5, 1, 1 - k * 0.5);
      for (const b of e.bits) { b.v.y -= 22 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 6; b.m.rotation.y += dt * 4; b.m.scale.setScalar(Math.max(0.01, 1 - k)); }
    }
    this.eclats = this.eclats.filter((e) => {
      if (e.t < 1.6) return true;
      this.groupe.remove(e.g); e.g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return false;
    });
  }
  // Rebond d'un bâtiment : touché, ou client qui paie. Fête : rebond, onde et étincelles.
  rebondir(id, force = 1) {
    const b = this.batiments.get(id); if (!b || !b.objet.visible || this.chantiers.has(id) || b.objet.userData.rebond != null) return;
    this.rebonds = (this.rebonds || []).filter((r) => r.b !== b.objet || r.o); if (this.rebonds.some((r) => r.b === b.objet)) return;
    this.rebonds.push({ b: b.objet, o: null, t: 0, force });
  }
  feter(id, or = true) { const b = this.batiments.get(id); if (!b || !b.objet.visible) return; this.rebondir(id, 1.3); this.eclat(b.objet.position, Math.max(b.taille.x, b.taille.z), or); }
  animerRebonds(dt) {
    this.animerEclats(dt);
    if (!this.rebonds || !this.rebonds.length) return;
    for (const r of this.rebonds) {
      r.t += dt; const k = Math.min(1, r.t / 0.9), s = 1 + Math.sin(k * Math.PI * 3) * 0.08 * (r.force || 1) * (1 - k);
      r.b.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)); if (r.o) r.o.scale.setScalar(1.8 * (1 + (1 - k) * 0.4 * Math.sin(k * Math.PI)));
    }
    this.rebonds = this.rebonds.filter((r) => { if (r.t < 0.9) return true; r.b.scale.set(1, 1, 1); if (r.o) r.o.scale.setScalar(1.8); return false; });
  }
  animer(dt, t) {
    if (this.fanions) for (const { o } of this.fanions.values()) {
      const k = o.userData.toile; k.rotation.y = Math.sin(t * 2.2 + o.position.x) * 0.25;
      if (o.userData.tourne) o.userData.tourne.rotation.y += dt * 3;
      if (o.userData.phare) o.userData.phare.material.emissiveIntensity = Math.sin(t * 6 + o.position.z) > 0.2 ? 2.2 : 0.15;
    }
    this.animerRebonds(dt); if (this.embellie) this.embellie.animer(dt, t); if ((this._tFriche = (this._tFriche || 0) + dt) > 1) { this._tFriche = 0; this.nettoyerFriche(); }
    for (const f of this.animReperes || []) f(dt);
    this.animerChantiers(dt, t);
    for (const d of this.drapeaux) {
      const a = d.geo.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = d.base[i * 3], y = d.base[i * 3 + 1];
        a.array[i * 3 + 2] = Math.sin(x * 1.6 - t * 5 + y * 0.3) * 0.18 * (x / 3.6);
      }
      a.needsUpdate = true; d.geo.computeVertexNormals();
    }
    if (this.selection.visible) {
      const k = 1 + Math.sin((performance.now() - this.selection.userData.t0) / 220) * 0.015;
      this.selection.scale.set(k, 1, k);
    }
    SAISON.temps.value = t;
    for (const o of [this.flocons, this.pluie, this.feuilles]) if (o && o.visible) o.userData.animer(dt, t, this.m.cible);
    if (this.eau) this.eau.material.uniforms.temps.value = t;
  }
}

// ---------- Fonctions de teinte ----------
function equipeFn(coul) {
  // Les gris foncés (toits, bandeaux) prennent la couleur d'équipe.
  return (r, g, b) => {
    const l = (r + g + b) / 3; const sat = Math.max(r, g, b) - Math.min(r, g, b);
    if (sat < 40 && l > 55 && l < 120) { const k = 0.55 + l / 255 * 0.8; return [coul[0] * k, coul[1] * k, coul[2] * k].map((v) => Math.min(255, v)); }
    return null;
  };
}
// Toits des maisons : tuiles, ardoises… selon la région (regions.json, toits), au lieu du vert d'origine.
const TOITS = ['#b5573f', '#8f4a3c', '#6b6f7d'];
function toitFn(c) { const l0 = 118; return (r, g, b) => { if (g < r + 35 || g < b + 8 || g < 90) return null; const k = 0.35 + 0.65 * ((r + g + b) / 3) / l0; return c.map((v) => Math.min(255, v * k)); }; }
// ---------- Géométries d'interface au sol ----------
function rectArrondi(l, p, r) {
  const s = new THREE.Shape(); const x = -l / 2, y = -p / 2;
  s.moveTo(x + r, y); s.lineTo(x + l - r, y); s.quadraticCurveTo(x + l, y, x + l, y + r); s.lineTo(x + l, y + p - r);
  s.quadraticCurveTo(x + l, y + p, x + l - r, y + p); s.lineTo(x + r, y + p); s.quadraticCurveTo(x, y + p, x, y + p - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function cadre(l, p, e, couleur) {
  const ext = rectArrondi(l, p, 2.2);
  const int = rectArrondi(l - e * 2, p - e * 2, Math.max(0.5, 2.2 - e));
  ext.holes.push(int);
  const g = new THREE.ExtrudeGeometry(ext, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 8 });
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: couleur, emissive: couleur, emissiveIntensity: 0.35, roughness: 0.5 }));
  return m;
}
function pointilles(l, p, couleur) {
  const s = rectArrondi(l, p, 2.4);
  const pts = s.getSpacedPoints(Math.round((l + p) * 2 / 1.6));
  const g = new THREE.Group();
  const geo = new RoundedBoxGeometry(0.9, 0.12, 0.34, 2, 0.06);
  const mat = new THREE.MeshStandardMaterial({ color: couleur, emissive: couleur, emissiveIntensity: 0.25, roughness: 0.6 });
  const im = new THREE.InstancedMesh(geo, mat, pts.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    q.setFromAxisAngle(Y, -Math.atan2(-(b.y - a.y), b.x - a.x));
    m.compose(new THREE.Vector3(a.x, 0, -a.y), q, one);
    im.setMatrixAt(i, m);
  }
  im.receiveShadow = true;
  g.add(im);
  // voile très léger à l'intérieur
  const voile = new THREE.Mesh(new THREE.ShapeGeometry(rectArrondi(l - 0.6, p - 0.6, 2)), new THREE.MeshBasicMaterial({ color: couleur, transparent: true, opacity: 0.08, depthWrite: false }));
  voile.rotation.x = -Math.PI / 2; voile.position.y = 0.02;
  g.add(voile);
  return g;
}

// ---------- Enseigne ----------
// Chaque commerce a sa couleur d'enseigne, toujours la même pour un même bâtiment.
const ENSEIGNES = new Set(); ENSEIGNES.nuit = 0;
const TEINTES_ENSEIGNES = ['#2d5f8f', '#2f7d5b', '#a8483a', '#7a4f8f', '#b07a22', '#2c7f86'];
function teinteEnseigne(id) { let h = 0; for (const c of String(id)) h = (h * 33 + c.charCodeAt(0)) >>> 0; return TEINTES_ENSEIGNES[h % TEINTES_ENSEIGNES.length]; }
function enseigne(texte, couleur, taille, ident) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const x = c.getContext('2d');
  x.fillStyle = couleur; x.fillRect(0, 0, 512, 128);
  x.fillStyle = 'rgba(255,255,255,0.18)'; arrondi(x, 8, 8, 496, 56, 30); x.fill();
  x.fillStyle = '#fff'; x.font = '900 70px Nunito, Arial Rounded MT Bold, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const g0 = ident ? 118 : 0; // place du logo à gauche
  let fs = 70; while (x.measureText(texte).width > 460 - g0 && fs > 30) { fs -= 4; x.font = `900 ${fs}px Nunito, sans-serif`; }
  x.fillText(texte, 256 + g0 / 2 - (ident ? 6 : 0), 68);
  if (ident) dessinerLogo(x, ident.L, ident.logo, ident.nom, 20, 14, 100, '#ffffff');
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const larg = Math.min(taille.x * 0.9, Math.max(6, texte.length * 0.62));
  const geo = new RoundedBoxGeometry(larg, larg / 4, 0.4, 3, 0.18);
  const mats = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissiveMap: tex, emissive: '#c8c8c8', emissiveIntensity: Math.max(0, ENSEIGNES.nuit) }); // enseigne lumineuse la nuit
  ENSEIGNES.add(mats);
  // RoundedBox : groupes de faces dans l'ordre +x,-x,+y,-y,+z,-z. Les quatre premiers et les pieds : couleur unie.
  const uni = (a, i0, i1) => { for (let i = i0; i < i1; i++) a.setXY(i, 0.5, 0.03); }, b = geo.index ? geo.toNonIndexed() : geo, f = geo.groups[4]; uni(b.attributes.uv, 0, f.start); b.clearGroups(); b.translate(0, taille.y + larg / 8 + 0.4, taille.z / 2 - 0.6);
  const pieds = [-1, 1].map((s) => { const p = new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6).toNonIndexed(); uni(p.attributes.uv, 0, p.attributes.uv.count); p.clearGroups(); return p.translate(s * larg * 0.3, taille.y + 0.2, taille.z / 2 - 0.6); });
  const m = new THREE.Mesh(mergeGeometries([b, ...pieds]), mats); m.castShadow = true;
  const g = new THREE.Group(); g.add(m);
  return g;
}
function arrondi(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

// ---------- Textures procédurales ----------
function canvasTex(w, h, dessin, rep = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; dessin(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  return t;
}
// Tranche du terrain : couches de terre ondulées, cailloux ; légèrement éclairée pour ne pas virer au noir à l'ombre.
let TERRE = null;
function matTerre() {
  if (TERRE) return TERRE;
  const t = canvasTex(512, 256, (x, w, h) => {
    const r = alea(3), C = ['#8d6a49', '#a98660', '#94704e', '#bb9a72', '#86664a', '#a07a54'];
    x.fillStyle = C[0]; x.fillRect(0, 0, w, h);
    for (let i = 1; i < 6; i++) { const y0 = h * i / 6; x.fillStyle = C[i]; x.beginPath(); x.moveTo(0, h); for (let u = 0; u <= w; u += 8) x.lineTo(u, y0 + 7 * Math.sin(u / w * 6.283 * (1 + i % 3) + i * 2) + 3 * Math.sin(u / w * 6.283 * 5 + i)); x.lineTo(w, h); x.fill(); }
    for (let i = 0; i < 260; i++) { x.fillStyle = r() < 0.5 ? 'rgba(60,40,25,.16)' : 'rgba(235,215,180,.22)'; x.beginPath(); x.ellipse(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2.4, 0, 0, 7); x.fill(); }
  });
  t.repeat.set(1 / 13, 1 / 6.3);
  return (TERRE = new THREE.MeshStandardMaterial({ map: t, roughness: 1, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.3 }));
}
function texDalle() {
  const t = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#e9dcc5'; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(150,130,100,0.35)'; x.lineWidth = 2;
    for (let i = 0; i <= w; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(w, i); x.stroke(); }
  }); t.repeat.set(2, 2); return t;
}
function texPave() {
  const t = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#d9c3a3'; x.fillRect(0, 0, w, h); const r = alea(11);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(${170 + r() * 40},${140 + r() * 30},${110 + r() * 20},0.5)`; x.fillRect(i * 16 + (j % 2) * 8 + 1, j * 16 + 1, 14, 14); }
  }); t.repeat.set(2, 2); return t;
}
function texBeton() {
  const t = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#c9c4bc'; x.fillRect(0, 0, w, h); const r = alea(5);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(90,80,70,${r() * 0.08})`; x.fillRect(r() * w, r() * h, 3, 3); }
    x.strokeStyle = 'rgba(110,100,90,0.25)'; x.lineWidth = 2; x.strokeRect(0, 0, w, h);
  }); t.repeat.set(2, 4); return t;
}
function texParking(l) {
  return canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#6b6d78'; x.fillRect(0, 0, w, h);
    const r = alea(9); for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(255,255,255,${r() * 0.05})`; x.fillRect(r() * w, r() * h, 2, 2); }
    x.strokeStyle = '#f4f1ea'; x.lineWidth = 7;
    const k = l.places;
    for (let i = 0; i <= k; i++) {
      if (l.sens === 'x') { const px = i * w / k; x.beginPath(); x.moveTo(px, 40); x.lineTo(px, h * 0.72); x.stroke(); }
      else { const py = i * h / k; x.beginPath(); x.moveTo(40, py); x.lineTo(w * 0.72, py); x.stroke(); }
    }
  }, false);
}
function texDrapeau(couleur, ident) {
  return canvasTex(256, 160, (x, w, h) => {
    x.fillStyle = couleur; x.fillRect(0, 0, w, h);
    if (ident) { dessinerLogo(x, ident.L, ident.logo, ident.nom, w / 2 - 58, h / 2 - 58, 116, '#ffffff'); return; }
    x.fillStyle = 'rgba(255,255,255,0.95)'; x.beginPath(); x.arc(w * 0.42, h / 2, 46, 0, 7); x.fill();
    x.fillStyle = couleur; x.font = '900 64px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('B', w * 0.42, h / 2 + 4);
  }, false);
}

// Ombre de contact : tache sombre et floue posée au sol (rectangle arrondi ou disque).
const texOmbres = {};
function texOmbre(rond) {
  const k = rond ? 'rond' : 'rect';
  if (texOmbres[k]) return texOmbres[k];
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  if (rond) {
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(22,34,52,1)'); g.addColorStop(0.45, 'rgba(22,34,52,.6)'); g.addColorStop(1, 'rgba(22,34,52,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  } else {
    x.filter = 'blur(9px)'; x.fillStyle = '#162234'; x.fillRect(22, 22, 84, 84);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (texOmbres[k] = t);
}
function ombreContact(lx, lz, opacite, rond, y) {
  const geo = new THREE.PlaneGeometry(lx, lz); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: texOmbre(rond), transparent: true, opacity: opacite, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const o = new THREE.Mesh(geo, mat); o.position.y = y + 0.03; o.renderOrder = -1; o.raycast = () => {};
  return o;
}
