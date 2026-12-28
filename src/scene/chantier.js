// 1.14 : la mission vue de la rue. L'équipe descend avec sa mallette, installe l'appareil, mesure, remballe et salue le
// client sorti sur le pas de sa porte ; après le rapport, le client dit ce qu'il en pense. Appelé par scenario.js.
import * as THREE from 'three';
import * as A from './assets.js';
import { vetir, tenueEquipe } from './allure.js';

const SOL = 0.15, BRAS = /arm-/;
const mallettes = {};
const mallette = () => {
  const g = new THREE.Group(), m = mallettes.m ||= new THREE.MeshStandardMaterial({ color: '#2f7df6', roughness: 0.5 }), n = mallettes.n ||= new THREE.MeshStandardMaterial({ color: '#ffc22e', roughness: 0.5 });
  const a = new THREE.Mesh(mallettes.a ||= new THREE.BoxGeometry(0.3, 0.19, 0.17), m), b = new THREE.Mesh(mallettes.b ||= new THREE.BoxGeometry(0.31, 0.035, 0.18), n), c = new THREE.Mesh(mallettes.c ||= new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), n);
  c.position.y = 0.095; a.castShadow = true; g.add(a, b, c); g.traverse((o) => { o.frustumCulled = false; o.raycast = () => {}; }); return g;
};

// Un personnage qui sait marcher, porter, travailler et saluer.
export class Acteur {
  constructor(scene, modele, echelle, tenue = []) {
    const url = A.chemin('characters', modele), { scene: o, animations } = A.copieAnimee(url);
    this.o = o; this.echelle = echelle; o.scale.setScalar(echelle); o.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.frustumCulled = false; } }); vetir(o, tenue, modele);
    this.mixer = new THREE.AnimationMixer(o); this.clips = animations; this.actions = {}; scene.add(o); this.scene = scene; this.but = null; this.jouer('idle');
  }
  clip(n) {
    // « porte » : les jambes marchent, les bras tiennent la mallette.
    if (n === 'porte') { const w = this.clips.find((c) => c.name === 'walk'), h = this.clips.find((c) => c.name === 'holding-both'); return w && h ? new THREE.AnimationClip('porte', w.duration, [...w.tracks.filter((t) => !BRAS.test(t.name)), ...h.tracks.filter((t) => BRAS.test(t.name))]) : w; }
    return this.clips.find((c) => c.name === n) || this.clips.find((c) => c.name === 'idle');
  }
  jouer(n) { if (this.nom === n) return; const a = this.actions[n] ||= this.mixer.clipAction(this.clip(n)), b = this.action; this.nom = n; a.reset().play(); if (b) b.crossFadeTo(a, 0.2, false); this.action = a; }
  placer(x, z) { this.o.position.set(x, SOL, z); return this; }
  regarder(p) { this.vers = p; }
  aller(p, charge) { this.but = p; this.jouer(charge ? 'porte' : 'walk'); return new Promise((ok) => { this.arrive = ok; }); }
  porter(oui) { if (oui && !this.mal) { this.mal = mallette(); this.mal.position.set(0, 0.27, 0.2); this.o.add(this.mal); } if (this.mal) this.mal.visible = !!oui; }
  animer(dt) {
    this.mixer.update(dt); let v = this.vers;
    if (this.but) {
      const d = this.but.clone().sub(this.o.position).setY(0), l = d.length(), pas = dt * 2.1; v = this.but;
      if (l <= pas) { this.o.position.set(this.but.x, SOL, this.but.z); this.but = null; this.jouer('idle'); const f = this.arrive; this.arrive = null; if (f) f(); } else this.o.position.addScaledVector(d, pas / l);
    }
    if (v) { let r = Math.atan2(v.x - this.o.position.x, v.z - this.o.position.z) - this.o.rotation.y; r = Math.atan2(Math.sin(r), Math.cos(r)); this.o.rotation.y += r * Math.min(1, dt * 9); }
  }
  retirer() { this.o.removeFromParent(); this.mixer.stopAllAction(); const f = this.arrive; this.arrive = this.but = null; if (f) f(); }
}

// Un visage ou un cœur qui monte au-dessus de quelqu'un.
const images = new Map();
export function emotion(scene, signe, p, taille = 1.5) {
  if (!images.has(signe)) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(64, 58, 52, 0, 7); x.moveTo(48, 100); x.lineTo(64, 126); x.lineTo(80, 100); x.fill(); x.font = '68px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(signe, 64, 63); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; images.set(signe, t); }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: images.get(signe), transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 9; s.raycast = () => {}; s.position.copy(p); s.scale.setScalar(0.01); scene.add(s); s.userData = { t: 0, y: p.y, taille }; return s;
}
export function animerEmotion(s, dt, duree) {
  const u = s.userData; u.t += dt; const k = Math.min(1, u.t / 0.3), r = 1 + Math.sin(k * Math.PI) * 0.25; s.scale.setScalar(u.taille * k * r); s.position.y = u.y + Math.sin(u.t * 2.4) * 0.12; s.material.opacity = Math.min(1, Math.max(0, (duree - u.t) / 0.5));
  if (u.t < duree) return true; s.removeFromParent(); s.material.dispose(); return false;
}

export class Chantier {
  // van, porte : THREE.Vector3 ; appareil : objet déjà posé (il apparaît quand l'équipe l'installe).
  constructor({ scene, techniciens, client, van, facade, porte, appareil, echelle }) {
    Object.assign(this, { scene, van, facade, porte, appareil, echelle, modeleClient: client, attentes: [], fini: false }); this.gens = [];
    const cote = new THREE.Vector3().subVectors(facade, van).setY(0).normalize(), lat = new THREE.Vector3(-cote.z, 0, cote.x); if (lat.x - lat.z < 0) lat.negate(); this.lat = lat; // du côté droit de l'écran : rien ne les cache
    techniciens.forEach((t, i) => { const a = new Acteur(scene, t.modele, echelle, tenueEquipe(true, t.joueur)); a.tech = t; a.placer(van.x + lat.x * i * 0.9, van.z + lat.z * i * 0.9); a.poste = facade.clone().addScaledVector(lat, i ? 1.5 : 0); this.gens.push(a); });
    this.appareil.scale.setScalar(0.001); this.taille = 0; this.voulu = 0; this.installer();
  }
  attendre(s) { return new Promise((ok) => this.attentes.push({ s, ok })); }
  async installer() {
    const [chef, aide] = this.gens; chef.porter(true); if (aide) { this.attendre(0.7).then(() => !this.fini && !this.range && aide.aller(aide.poste)); }
    await chef.aller(chef.poste, true); if (this.fini || this.range) return;
    chef.regarder(this.appareil.position); chef.jouer('pick-up'); await this.attendre(0.8); if (this.fini || this.range) return;
    chef.porter(false); this.voulu = 2.4; chef.jouer('interact-right'); this.pret = true; this.tour = 5;
  }
  // Pendant la mesure : on règle, on note, l'aide va chercher quelque chose à la camionnette.
  travailler(dt) {
    if ((this.tour -= dt) > 0) return; this.tour = 3 + Math.random() * 4; const [chef, aide] = this.gens;
    chef.regarder(this.appareil.position); chef.jouer(['interact-right', 'interact-left', 'idle', 'interact-right'][Math.floor(Math.random() * 4)]);
    if (aide && !aide.but) { if (Math.random() < 0.45) aide.aller(this.van.clone().addScaledVector(this.lat, -0.8)).then(() => { if (this.range || this.fini) return; aide.porter(true); aide.aller(aide.poste, true).then(() => aide.porter(false)); }); else { aide.regarder(this.appareil.position); aide.jouer(Math.random() < 0.5 ? 'interact-left' : 'emote-yes'); } }
  }
  // Mission finie : on remballe, le client sort dire merci, puis tout le monde remonte. Dure quelques secondes.
  async ranger() {
    if (this.range) return; this.range = true; const [chef, aide] = this.gens; this.voulu = 0;
    if (chef.but) chef.but = null; chef.jouer('pick-up'); const client = this.sortirClient(); await this.attendre(0.8); if (this.fini) return; chef.porter(true); if (aide) aide.porter(false);
    await Promise.race([client, this.attendre(3)]); if (this.fini) return;
    if (this.client) { for (const g of this.gens) if (!g.but) g.regarder(this.client.o.position); this.client.jouer('interact-right'); chef.jouer('emote-yes'); await this.attendre(1.7); if (this.fini) return; }
    const L = this.gens.map((g, i) => g.aller(this.van.clone().addScaledVector(this.lat, i * 0.9), i === 0)); this.rentrerClient();
    await Promise.race([Promise.all(L), this.attendre(12)]);
  }
  async sortirClient() { if (!this.modeleClient) return; const c = this.client = new Acteur(this.scene, this.modeleClient, this.echelle); c.placer(this.porte.x, this.porte.z); await c.aller(this.facade.clone().addScaledVector(this.lat, this.gens.length > 1 ? 3 : 1.6)); if (this.client === c) c.regarder(this.gens[0].o.position); }
  rentrerClient() { const c = this.client; if (c) c.aller(this.porte).then(() => { c.retirer(); if (this.client === c) this.client = null; }); }
  objets() { return [...this.gens.map((g) => g.o), ...(this.client ? [this.client.o] : [])]; }
  animer(dt) {
    for (const x of this.attentes) x.s -= dt; const F = this.attentes.filter((x) => x.s <= 0); this.attentes = this.attentes.filter((x) => x.s > 0); for (const x of F) x.ok();
    this.taille += (this.voulu - this.taille) * Math.min(1, dt * 7); this.appareil.scale.setScalar(Math.max(0.001, this.taille));
    for (const g of this.gens) g.animer(dt); if (this.client) this.client.animer(dt); if (this.pret && !this.range) this.travailler(dt);
  }
  fermer() { this.fini = true; for (const x of this.attentes) x.ok(); this.attentes = []; for (const g of this.gens) g.retirer(); if (this.client) this.client.retirer(); this.client = null; this.gens = []; }
}
