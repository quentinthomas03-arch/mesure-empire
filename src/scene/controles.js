// Contrôles au doigt : glisser pour se déplacer, pincer pour zoomer, toucher pour choisir.
import * as THREE from 'three';

export class Controles {
  constructor(moteur, { zoomMin = 0.6, zoomMax = 3, limite = 40, auToucher } = {}) {
    this.m = moteur; this.zoomMin = zoomMin; this.zoomMax = zoomMax; this.limite = limite; this.auToucher = auToucher;
    this.pointeurs = new Map();
    this.inertie = new THREE.Vector2();
    const el = moteur.renderer.domElement;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', (e) => this.bas(e));
    el.addEventListener('pointermove', (e) => this.bouge(e));
    el.addEventListener('pointerup', (e) => this.haut(e));
    el.addEventListener('pointercancel', (e) => this.haut(e));
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomer(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });
    this.ray = new THREE.Raycaster();
  }

  // Déplacement écran (pixels) -> déplacement au sol (mètres).
  deplacer(dx, dy) {
    const m = this.m; const c = m.camera;
    const parPixel = (c.top - c.bottom) / m.hauteur;
    const droite = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0); droite.y = 0; droite.normalize();
    const haut = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1); haut.y = 0; haut.normalize();
    // l'axe vertical de l'écran est raccourci au sol par l'inclinaison
    const k = 1 / Math.max(0.3, m.dir.y);
    m.cible.addScaledVector(droite, -dx * parPixel);
    m.cible.addScaledVector(haut, dy * parPixel * k);
    const L = this.limite, B = typeof L === 'number' ? { x0: -L, x1: L, z0: -L, z1: L } : L;
    m.cible.x = THREE.MathUtils.clamp(m.cible.x, B.x0, B.x1);
    m.cible.z = THREE.MathUtils.clamp(m.cible.z, B.z0, B.z1);
    m.majCamera();
  }

  zoomer(f) { if (this.verrou && this.verrou()) return; const m = this.m; m.zoom = THREE.MathUtils.clamp(m.zoom * f, this.zoomMin, this.zoomMax); m.majCamera(); }

  bas(e) {
    this.m.renderer.domElement.setPointerCapture(e.pointerId);
    this.pointeurs.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now() });
    this.inertie.set(0, 0);
    if (this.visee && this.visee.survol) this.visee = null; // toucher l'écran arrête le survol
    if (this.prise && this.pointeurs.size === 1 && this.prise.bas(e)) { this.saisi = e.pointerId; return; } // déco : on tient un meuble
    if (this.pointeurs.size === 2) this.distance = this.ecart();
  }

  ecart() { const [a, b] = [...this.pointeurs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }

  bouge(e) {
    const p = this.pointeurs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (this.saisi === e.pointerId) { if (this.prise) this.prise.bouge(e); return; }
    if (this.saisi != null || (this.verrou && this.verrou())) return; // vue cadrée exprès (améliorer, décorer…) : elle ne glisse pas
    if (this.pointeurs.size === 1) { this.deplacer(dx, dy); this.inertie.set(dx, dy); }
    else if (this.pointeurs.size === 2) {
      const d = this.ecart(); if (this.distance) this.zoomer(d / this.distance); this.distance = d;
      this.deplacer(dx / 2, dy / 2);
    }
  }

  haut(e) {
    const p = this.pointeurs.get(e.pointerId); if (!p) return;
    this.pointeurs.delete(e.pointerId);
    if (this.saisi === e.pointerId) { this.saisi = null; if (this.prise) this.prise.haut(e); return; }
    const bouge = Math.hypot(e.clientX - p.x0, e.clientY - p.y0);
    if (bouge < 9 && performance.now() - p.t0 < 450 && this.pointeurs.size === 0) { this.inertie.set(0, 0); if (this.prise) this.prise.vide(e); else this.toucher(e.clientX, e.clientY); }
    if (this.pointeurs.size < 2) this.distance = null;
  }

  toucher(x, y) {
    const m = this.m; const r = m.renderer.domElement.getBoundingClientRect();
    const v = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    this.ray.setFromCamera(v, m.camera);
    const res = this.ray.intersectObjects(this.cibles || [], false);
    if (this.auToucher) this.auToucher(res.length ? res[0].object.userData.id : null, res[0], x, y);
  }

  // Glissé qui continue un peu (inertie douce).
  animer() {
    if (this.verrou && this.verrou()) this.inertie.set(0, 0);
    if (this.pointeurs.size === 0 && this.inertie.lengthSq() > 0.05) { this.deplacer(this.inertie.x, this.inertie.y); this.inertie.multiplyScalar(0.9); }
  }

  // Centre la caméra doucement sur un point.
  viser(v, zoom) { this.visee = { de: this.m.cible.clone(), a: v.clone().setY(0), z0: this.m.zoom, z1: zoom || this.m.zoom, t: 0 }; }
  animerVisee(dt) {
    const s = this.visee; if (!s) return;
    s.t = Math.min(1, s.t + dt * (s.vitesse || 1.8)); const k = s.t * s.t * (3 - 2 * s.t);
    this.m.cible.lerpVectors(s.de, s.a, k); this.m.zoom = s.z0 + (s.z1 - s.z0) * k; this.m.majCamera();
    if (s.t >= 1) { this.visee = null; if (s.suite) s.suite(); }
  }
  // Survol : une suite de plans [point, zoom, vitesse] enchaînés.
  survol(plans) {
    const [p, ...reste] = plans; if (!p) return;
    this.viser(p[0], p[1]); Object.assign(this.visee, { vitesse: p[2], survol: true, suite: () => this.survol(reste) });
  }
}
