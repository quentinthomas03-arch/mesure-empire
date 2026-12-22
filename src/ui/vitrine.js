// Plateau tournant : montre un véhicule de près, dans sa propre petite fenêtre 3D. On peut le faire tourner au doigt.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { construireVehicule, rhabiller } from '../scene/vehicules.js';

export class Vitrine {
  constructor(toile) {
    const r = this.r = new THREE.WebGLRenderer({ canvas: toile, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1)); r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true;
    const s = this.scene = new THREE.Scene(), pm = this.pm = new THREE.PMREMGenerator(r); s.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; s.environmentIntensity = 0.55;
    this.cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
    const l = new THREE.DirectionalLight('#fff6e6', 2.1); l.position.set(4, 7, 5); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4 }); s.add(l);
    this.plateau = new THREE.Group(); s.add(this.plateau);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(3.5, 3.6, 0.16, 64), new THREE.MeshStandardMaterial({ color: '#dfe6f1', roughness: 0.6 })); d.position.y = -0.08; d.receiveShadow = true; this.plateau.add(d);
    const a = new THREE.Mesh(new THREE.TorusGeometry(3.52, 0.05, 8, 80), new THREE.MeshStandardMaterial({ color: '#2F7DF6', roughness: 0.4 })); a.rotation.x = Math.PI / 2; this.plateau.add(a);
    this.angle = -0.75; this.elan = 0; this.saut = 1; this.derniere = 0;
    let x = null; toile.style.touchAction = 'pan-y';
    toile.onpointerdown = (e) => { x = e.clientX; toile.setPointerCapture(e.pointerId); };
    toile.onpointermove = (e) => { if (x == null) return; this.angle += (e.clientX - x) * 0.012; this.repos = 2; x = e.clientX; };
    toile.onpointerup = toile.onpointercancel = () => { x = null; };
    this.toile = toile; this.boucle = this.boucle.bind(this); this.id = requestAnimationFrame(this.boucle);
  }
  montrer(L) {
    if (!this.v) { this.v = new THREE.Group(); this.v.add(construireVehicule(L.modele, L.couleur, L)); this.plateau.add(this.v); }
    rhabiller(this.v, L); this.saut = 0;
    const b = new THREE.Box3().setFromObject(this.v), t = b.getSize(new THREE.Vector3()); this.but = { y: t.y / 2, d: 7.4 + Math.max(t.z, t.y * 1.7) * 1.55 }; if (!this.vue) this.vue = { ...this.but };
  }
  boucle(t) {
    if (!this.toile.isConnected) return this.fermer();
    this.id = requestAnimationFrame(this.boucle); if (t - this.derniere < 30) return; const dt = Math.min(0.1, (t - this.derniere) / 1000); this.derniere = t;
    const w = this.toile.clientWidth, h = this.toile.clientHeight; if (!w || !this.v) return; if (this.w !== w || this.h !== h) { this.w = w; this.h = h; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
    if (this.repos > 0) this.repos -= dt; else this.angle += dt * 0.45;
    this.saut = Math.min(1, this.saut + dt * 2.6); const k = this.saut, e = 1 + Math.sin(k * Math.PI * 3) * 0.09 * (1 - k); this.v.scale.set(1 / Math.sqrt(e), e, 1 / Math.sqrt(e)); this.v.position.y = Math.sin(Math.min(1, k * 1.6) * Math.PI) * 0.22;
    for (const c of ['y', 'd']) this.vue[c] += (this.but[c] - this.vue[c]) * Math.min(1, dt * 6);
    this.plateau.rotation.y = this.angle; this.cam.position.set(0, this.vue.y + this.vue.d * 0.32, this.vue.d); this.cam.lookAt(0, this.vue.y * 0.9, 0); this.r.render(this.scene, this.cam);
  }
  fermer() { cancelAnimationFrame(this.id); if (!this.r) return; this.pm.dispose(); this.r.dispose(); this.r.forceContextLoss(); this.r = null; }
}
