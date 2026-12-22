// 1.4 : les terrains à bâtir de « Ton quartier » (data/terrains.json) : panneau « + », aperçu grandeur nature, bâtiment et dessins maison.
import * as THREE from 'three';
import * as A from './assets.js';
import { Pate } from './mobilier.js';
import { habiller } from './habillage.js';
import { matiere } from './matiere.js';

// En hiver, la neige se pose aussi sur les dessins maison.
const MAT = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), 'objet');
const dehors = (g) => { g.traverse((o) => { if (o.isMesh) o.material = MAT; }); return g; };

const FER = '#dfe5ec';
const arbre = (P, x, z, k = 1, c = '#4f9b4a') => P.cyl(0.16 * k, 0.24 * k, 1.5 * k, '#7a5537', x, 0.1, z).boule(1.05 * k, c, x, 2.2 * k, z, [1, 0.95, 1], 9).boule(0.72 * k, '#63b058', x + 0.45 * k, 2.9 * k, z + 0.2 * k, [1, 0.9, 1], 8).boule(0.6 * k, c, x - 0.5 * k, 2.8 * k, z - 0.1, [1, 0.9, 1], 8);
const banc = (P, x, z, r = 0) => { const p = new Pate().boite(1.7, 0.12, 0.5, '#a8693c', 0, 0.45).boite(1.7, 0.5, 0.1, '#a8693c', 0, 0.6, -0.25).boite(0.12, 0.45, 0.45, '#5b6472', -0.65, 0, 0).boite(0.12, 0.45, 0.45, '#5b6472', 0.65, 0, 0); for (const g of p.l) { g.rotateY(r); g.translate(x, 0.12, z); P.l.push(g); } return P; };

const DESSINS = {
  // Un vrai petit parc : allées, mare, arbres, jeux.
  parc() {
    const P = new Pate().boite(9.2, 0.16, 10.8, '#7cba5c').boite(1.5, 0.04, 10.8, '#e6d3a8', -0.6, 0.15).boite(9.2, 0.04, 1.4, '#e6d3a8', 0, 0.151, 1.2);
    for (const z of [-5.3, 5.3]) for (let i = 0; i < 9; i++) if (Math.abs(-4.4 + i * 1.1 + 0.6) > 0.9) P.boite(0.95, 0.5, 0.35, '#4c9448', -4.4 + i * 1.1, 0.14, z);
    for (let i = 0; i < 10; i++) if (i !== 6) for (const x of [-4.5, 4.5]) P.boite(0.35, 0.5, 0.95, '#4c9448', x, 0.14, -4.8 + i * 1.07);
    P.cyl(1.75, 1.75, 0.1, '#e9ddc0', 2.5, 0.14, -2.1).cyl(1.5, 1.5, 0.05, '#4fb7dd', 2.5, 0.21, -2.1).boule(0.17, '#ffffff', 2.2, 0.36, -1.7, [1.4, 0.9, 1], 8).boule(0.1, '#ffb52e', 2.42, 0.5, -1.65, [1, 1, 1], 6).boule(0.17, '#ffffff', 2.9, 0.36, -2.5, [1.4, 0.9, 1], 8);
    for (let i = 0; i < 9; i++) P.boule(0.2, i % 2 ? '#a9adb3' : '#c4c8cd', 2.5 + Math.cos(i * 0.7) * 1.75, 0.22, -2.1 + Math.sin(i * 0.7) * 1.75, [1.3, 0.8, 1], 6);
    arbre(P, -3.3, -3.8, 1.15); arbre(P, -2.9, -1, 0.85, '#58a552'); arbre(P, 3.6, 3.9, 1.05); arbre(P, 3.8, -4.5, 0.85, '#58a552'); arbre(P, -3.7, 4.2, 0.95);
    // Toboggan et balançoire.
    P.boite(0.12, 1.9, 0.12, '#2F7DF6', 1, 0.14, 2.9).boite(0.12, 1.9, 0.12, '#2F7DF6', 1.9, 0.14, 2.9).boite(1.1, 0.1, 0.9, '#ffce2e', 1.45, 1.6, 3.2);
    { const g = new THREE.BoxGeometry(0.85, 0.1, 2.3); g.rotateX(0.7); g.translate(1.45, 0.92, 4.4); P.met(g, '#ff6b5e'); }
    P.boite(0.1, 1.8, 0.1, FER, -3.6, 0.14, 2.3).boite(0.1, 1.8, 0.1, FER, -1.7, 0.14, 2.3).boite(2, 0.1, 0.1, FER, -2.65, 1.9, 2.3); for (const x of [-3.1, -2.2]) P.boite(0.04, 1.2, 0.04, '#7c8594', x - 0.18, 0.75, 2.3).boite(0.04, 1.2, 0.04, '#7c8594', x + 0.18, 0.75, 2.3).boite(0.5, 0.06, 0.28, '#ffce2e', x, 0.72, 2.3);
    banc(P, 0.8, -0.2, 0); banc(P, -2, -4.6, 0.9); for (let i = 0; i < 16; i++) P.boule(0.16, ['#ff7fb0', '#ffce2e', '#ffffff', '#b48cff'][i % 4], (i < 8 ? -1.75 : 0.55) + (i % 2) * 0.22, 0.32, -4.6 + (i % 8) * 0.62, [1, 0.8, 1], 6);
    return P.fin();
  },
  // Bassin extérieur devant la piscine.
  bassin(t) {
    const z = t.z / 2 + 2.1, P = new Pate().boite(8.6, 0.14, 3.7, '#f0ead9', 0, 0, z).boite(7.2, 0.06, 2.5, '#38b6e6', 0, 0.12, z).boite(7.5, 0.12, 0.14, '#ffffff', 0, 0.13, z - 1.32).boite(7.5, 0.12, 0.14, '#ffffff', 0, 0.13, z + 1.32).boite(0.14, 0.12, 2.7, '#ffffff', -3.68, 0.13, z).boite(0.14, 0.12, 2.7, '#ffffff', 3.68, 0.13, z);
    for (const k of [-0.42, 0.42]) for (let i = 0; i < 13; i++) P.boule(0.09, i % 2 ? '#ff6b5e' : '#ffffff', -3.4 + i * 0.57, 0.22, z + k, [1.4, 1, 1], 6);
    P.tore(0.36, 0.13, '#ff6b5e', 2.2, 0.26, z - 0.85, Math.PI / 2).boite(0.5, 1.1, 0.5, '#e9edf2', -3.9, 0.1, z - 1.5).boite(0.4, 0.07, 1.5, '#2F7DF6', -3.9, 1.2, z - 1.1); return P.fin();
  },
  // Grande cheminée rayée de l'usine.
  cheminee(t, x, y, z) { const P = new Pate(); for (let i = 0; i < 7; i++) P.cyl(0.62 - i * 0.035, 0.66 - i * 0.035, y / 7, i % 2 ? '#e2574c' : '#f4f1ea', x, i * y / 7, z); return P.cyl(0.9, 1, 0.5, '#8f98a5', x, 0, z).fin(); }
};

export class Terrains {
  constructor(ville, D) {
    this.v = ville; this.D = D; this.Q = ville.quartiers.get(D.quartier); this.etats = new Map(); this.lots = new Map(); this.roues = []; if (!this.Q) return;
    for (const t of D.terrains) {
      const g = new THREE.Group(); g.position.set(t.x, 0, t.z); this.Q.groupe.add(g);
      const P = new Pate().boite(t.l, 0.1, t.p, '#c79c68', 0, 0.02).boite(t.l - 1, 0.03, t.p - 1, '#d6af7c', 0, 0.1); for (const s of [-1, 1]) for (const u of [-1, 1]) P.boite(0.3, 0.9, 0.3, '#f4f6f9', s * t.l / 2, 0, u * t.p / 2).boite(0.32, 0.22, 0.32, '#2F7DF6', s * t.l / 2, 0.68, u * t.p / 2);
      for (const u of [-1, 1]) P.boite(t.l, 0.08, 0.08, '#2F7DF6', 0, 0.55, u * t.p / 2).boite(0.08, 0.08, t.p, '#2F7DF6', u * t.l / 2, 0.55, 0); for (let i = 0; i < 7; i++) P.boule(0.22, i % 2 ? '#8b9a58' : '#a9845a', -3.4 + (i * 2.7) % 7, 0.18, -4 + (i * 3.7) % 8, [1.3, 0.7, 1], 6);
      g.add(dehors(P.fin()));
      // Le « + » qui tourne : touche-moi.
      const R = new Pate().cyl(1.5, 1.5, 0.34, '#2F7DF6', 0, 0, 0, 'z').tore(1.5, 0.13, '#ffffff', 0, 0, 0).boite(1.7, 0.42, 0.5, '#ffffff', 0, -0.21).boite(0.42, 1.7, 0.5, '#ffffff', 0, -0.85).fin(); R.position.y = 3; g.add(R); this.roues.push(R);
      const zone = new THREE.Mesh(new THREE.BoxGeometry(t.l, 4.6, t.p), new THREE.MeshBasicMaterial({ visible: false })); zone.position.y = 2.3; zone.userData.id = t.id; g.add(zone);
      const lot = { t, g, zone, fiche: { objet: g, def: { id: t.id, x: t.x, z: t.z, rot: t.rot, quartier: D.quartier }, taille: new THREE.Vector3(t.l, 4, t.p), ancre: new THREE.Vector3(t.x, 5.6, t.z) } };
      lot.fumee = { position: new THREE.Vector3(t.x, 10, t.z), teinte: '#d3d6db', id: 'x-' + t.id, cache: true }; ville.fumees.push(lot.fumee);
      this.lots.set(t.id, lot); ville.occupe.push({ x0: t.x - t.l / 2, x1: t.x + t.l / 2, z0: t.z - t.p / 2, z1: t.z + t.p / 2 });
    }
  }
  modeles(types) { return [...new Set(types.map((id) => this.D.types.find((t) => t.id === id)).filter((t) => t && t.modele).map((t) => A.chemin(...t.modele.split('/'))))]; }
  ouvrir() { if (this.ouvert || !this.Q) return; this.ouvert = true; for (const [id, l] of this.lots) if (!this.etats.has(id)) this.libre(l); }
  libre(l) { l.g.visible = true; this.v.batiments.set(l.t.id, l.fiche); if (!this.v.cliquables.includes(l.zone)) this.v.cliquables.push(l.zone); }

  // Dessine le bâtiment d'un type sur un terrain (vrai chantier ou simple aperçu).
  dresser(l, type, nom) {
    const V = this.v, t = l.t, n0 = V.occupe.length;
    const def = { id: t.id, x: t.x, z: t.z, rot: t.rot, modele: type.modele, echelle: type.echelle, interactif: true, quartier: this.D.quartier, enseigne: type.modele && nom ? nom.toUpperCase() : null, habillage: type.habillage };
    if (type.dessin === 'bassin') def.z -= Math.cos(t.rot * Math.PI / 180) * 2;
    if (!type.modele) def.objet = () => dehors(DESSINS[type.dessin]());
    V.batiment(def); const b = V.batiments.get(t.id); V.occupe.length = n0;
    if (type.modele && type.dessin) { const [x, y, z] = type.fumee || []; b.objet.add(dehors(type.fumee ? DESSINS[type.dessin](b.taille, b.taille.x / 2 - 0.2, y, z) : DESSINS[type.dessin](b.taille))); }
    if (type.modele) habiller(V, new Map([[t.id, b]]), { x0: t.x - t.l / 2, x1: t.x + t.l / 2, z0: t.z - t.p / 2, z1: t.z + t.p / 2 });
    if (type.fumee) { const [, y, z] = type.fumee; l.fumee.position.set(b.taille.x / 2 - 0.2, y + 0.4, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), t.rot * Math.PI / 180).add(b.objet.position); }
    return b;
  }
  enlever(l) {
    const V = this.v, b = V.batiments.get(l.t.id); if (!b || b === l.fiche) return; V.groupe.remove(b.objet); l.fumee.cache = true;
    const ch = V.chantiers.get(l.t.id); if (ch) { V.groupe.remove(ch.groupe); V.chantiers.delete(l.t.id); }
    b.objet.traverse((o) => { const i = V.cliquables.indexOf(o); if (i >= 0) V.cliquables.splice(i, 1); }); V.batiments.delete(l.t.id);
  }
  // Met la scène d'accord avec la partie : E = jeu.e.terrains.
  async regler(E) {
    if (!this.ouvert) return;
    for (const [id, l] of this.lots) {
      const e = E[id], cle = e ? e.type + '|' + e.nom : ''; if ((this.etats.get(id) || '') === cle) continue; this.etats.set(id, cle);
      this.effacerApercu(id); this.enlever(l); if (!e) { this.libre(l); continue; }
      const type = this.D.types.find((x) => x.id === e.type); await A.chargerTout(this.modeles([e.type]).filter((u) => !A.estCharge(u))); if (this.etats.get(id) !== cle) continue;
      l.g.visible = false; { const i = this.v.cliquables.indexOf(l.zone); if (i >= 0) this.v.cliquables.splice(i, 1); }
      this.dresser(l, type, e.nom); if (this.surPose) this.surPose(id);
    }
  }
  // État d'avancement (chantier, fini), à chaque instant.
  avancer(id, etat, k) { const l = this.lots.get(id), b = this.v.batiments.get(id); if (!l || !b || b === l.fiche || (this.apercuDe && this.apercuDe.id === id)) return; this.v.regler(id, etat, k); const type = this.D.types.find((x) => (this.etats.get(id) || '').startsWith(x.id + '|')); l.fumee.cache = !(type && type.fumee && etat === 'visible'); }

  async apercu(id, typeId) {
    const l = this.lots.get(id), type = this.D.types.find((x) => x.id === typeId); if (!l || this.etats.get(id)) return; const jeton = this.jeton = {};
    await A.chargerTout(this.modeles([typeId]).filter((u) => !A.estCharge(u))); if (this.jeton !== jeton || this.etats.get(id)) return;
    this.effacerApercu(); this.jeton = jeton; this.apercuDe = { id }; const b = this.dresser(l, type, type.nom); b.objet.visible = true; b.objet.userData.rebond = 0; l.g.children[1].visible = false; l.fumee.cache = !type.fumee;
  }
  effacerApercu(id) {
    this.jeton = null; const a = this.apercuDe; if (!a || (id && a.id !== id)) return; this.apercuDe = null; const l = this.lots.get(a.id); l.g.children[1].visible = true; this.enlever(l); if (!this.etats.get(a.id)) this.libre(l);
  }
  animer(t) { if (this.ouvert) this.roues.forEach((r, i) => { r.rotation.y = 0.75 + Math.sin(t * 1.3 + i) * 0.5; r.position.y = 3 + Math.sin(t * 2 + i * 0.8) * 0.25; }); }
}

// Vignettes des cartes de construction.
export function maquette(type, ville) {
  if (!type.modele) return DESSINS[type.dessin]();
  const g = new THREE.Group(), o = ville.poser({ id: 't1', x: 0, z: 0 }, type.modele, type.echelle), t = o.userData.taille; g.add(o);
  if (type.dessin) { const [, y, z] = type.fumee || []; g.add(type.fumee ? DESSINS[type.dessin](t, t.x / 2 - 0.2, y, z) : DESSINS[type.dessin](t)); } return g;
}
