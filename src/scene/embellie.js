// 1.6 : la ville s'embellit au fil des missions (reglages.embellie) et garde la trace des choix de l'histoire (>>trace:lieu=etat).
// Chaque étape est construite seulement quand on l'atteint. Emplacements : ville.json, embellie.
import * as THREE from 'three';
import { Pate } from './mobilier.js';
import { Plantation } from './vegetation.js';

const SALE = { clair: '#8f9160', profond: '#66683f', ecume: '#c9c6a0' }, MOYEN = { clair: '#86b79c', profond: '#4a8a80', ecume: '#dfeedd' }, PROPRE = { clair: '#7fe0dc', profond: '#2ba6c4', ecume: '#f4fffb' };
const hz = (g) => () => { g = (g * 16807) % 2147483647; return g / 2147483647; };

export class Embellie {
  constructor(ville) {
    this.v = ville; this.P = ville.v.embellie || {}; this.g = new THREE.Group(); this.faits = new Map(); this.traces = new Map(); this.anim = []; this.n = 0;
    ville.groupe.add(this.g); const o = (p, l, L) => p && ville.occupe.push({ x0: p[0] - l, x1: p[0] + l, z0: p[1] - L, z1: p[1] + L });
    o(this.P.kiosque, 5, 5); o(this.P.plage, 5, 5); o(this.P.affiche, 4, 2.5); o(this.P.coin, 4.5, 4);
    // Devant l'affiche et le coin de Gérard, rien ne doit pousser : on les regarde depuis le coin bas de la carte.
    for (const p of [this.P.affiche, this.P.coin]) if (p) { o([p[0] + 4, p[1] + 4], 3.4, 3.4); o([p[0] + 1, p[1] + 5], 3, 3); }
  }
  // ---------- Étapes ----------
  regler(noms, n) { // noms : ordre des étapes ; n : combien sont acquises
    this.n = n; const a = new Set(noms.slice(0, n));
    this.poser('ordures', !a.has('dechets'), () => this.ordures());
    this.eau(a.has('eau2') ? PROPRE : a.has('eau1') ? MOYEN : SALE);
    for (const s of this.v.fumees || []) { s.origine ??= s.teinte; s.teinte = a.has('air') ? s.origine : '#8d8577'; } this.air = a.has('air') ? 0.7 : 1.45;
    for (const k of ['arbres', 'fleurs', 'kiosque', 'guirlandes', 'parc', 'ballon']) this.poser(k, a.has(k), () => this[k]());
    this.poser('cygnes', a.has('eau2'), () => this.cygnes());
  }
  poser(k, oui, f) {
    let o = this.faits.get(k); if (oui && !o) { o = f(); this.faits.set(k, o); this.g.add(o); if (this.v._saison && o.userData.plantes) o.userData.plantes.saison(this.v._saison); }
    if (o) o.visible = oui;
  }
  // Où regarder quand une étape arrive.
  lieu(k) {
    const T = this.v.v.tuile, P = this.P;
    const L = { dechets: [this.v.berge(17) - 5, 17], eau1: [this.v.berge(17), 17], eau2: [this.v.berge(17), 17], arbres: this.v.berge ? [-13, -2] : null, fleurs: [-9, T], air: [22, -24], kiosque: P.kiosque, guirlandes: [-9, T], parc: P.kiosque, ballon: [-4, 0], riviere: P.plage, coin: P.coin, affiche: P.affiche }[k] || [0, 0];
    return new THREE.Vector3(L[0], 1, L[1]);
  }
  eau(c) {
    const u = this.v.eau.material.uniforms, vers = {}; for (const k of ['clair', 'profond', 'ecume']) vers[k] = new THREE.Color(c[k]);
    if (!this._eau) for (const k in vers) u[k].value.copy(vers[k]); this._eau = vers;
  }
  bord(z, d = 0.9) { return this.v.berge(z) - this.v.v.riviere.largeur / 2 - d; }
  ordures() {
    const P = new Pate(), r = hz(77);
    for (const z of [11.6, 13, 14.6, 16.5, 18.2, 20.4, 22.6, -1, -4, -9]) {
      const x = this.bord(z, 0.6 + r() * 1.3), t = Math.floor(r() * 4);
      if (t === 0) P.tore(0.5, 0.2, '#2c3036', x, 0.42, z, Math.PI / 2 - 0.15); else if (t === 1) P.boule(0.55, '#3b424d', x, 0.55, z, [1, 0.85, 0.9]).boule(0.16, '#3b424d', x, 1.02, z); else if (t === 2) P.boite(0.9, 0.55, 0.7, '#b08a5a', x, 0.2, z, r() * 3); else P.cyl(0.36, 0.36, 0.95, '#a8523a', x, 0.42, z, 'x');
    }
    for (const [z, c] of [[13.6, '#a8523a'], [19.5, '#4f79a8'], [-3, '#a8523a']]) P.cyl(0.4, 0.4, 1.1, c, this.v.berge(z) - 0.8, -0.42, z, 'x');
    return P.fin();
  }
  plantes(par) { const g = new THREE.Group(); g.userData.plantes = new Plantation(par, g, null); (this.v.plantations || (this.v.plantations = [])).push(g.userData.plantes); return g; }
  // Pelouses libres, en partant du centre.
  libres(max, ecart) {
    const L = [], H = this.v.v.taille / 2 - 3; for (let x = -H; x <= H; x += 2) for (let z = -H; z <= H; z += 2) if (!this.pris(x, z)) L.push({ x, z, d: Math.hypot(x + 4, (z - 6) * 0.9) });
    const R = []; for (const p of L.sort((a, b) => a.d - b.d)) { if (R.length >= max) break; if (R.every((q) => Math.hypot(p.x - q.x, p.z - q.z) >= ecart)) R.push(p); } return R;
  }
  arbres() {
    const r = hz(31), s = this.v.v.echelles.nature; this.pArbres = this.libres(38, 4).map((p) => ({ x: p.x + (r() - 0.5) * 0.8, z: p.z + (r() - 0.5) * 0.8, s: s * (0.95 + r() * 0.3), r: r() * 6 }));
    // Un sur trois reste vert l'hiver.
    return this.plantes(new Map([['jeune', this.pArbres.filter((_, i) => i % 3)], ['epicea', this.pArbres.filter((_, i) => i % 3 === 0).map((p) => ({ ...p, s: p.s * 0.62 }))]]));
  }
  // Bacs au bord du trottoir de l'avenue, sauf aux carrefours et sur le pont.
  bacs() { const T = this.v.v.tuile, L = []; for (const s of [-1, 1]) for (let x = -41; x < 44; x += 5.25) if (Math.abs(x - T) > 5.2 && Math.abs(x + 3 * T) > 5.2 && Math.abs(x - this.v.berge(T)) > 6.5) L.push({ x, z: T + s * (T / 2 - 0.45) }); return L; }
  pris(x, z, m = 0.7) { return this.v.occupe.some((o) => !o.riviere && x > o.x0 - m && x < o.x1 + m && z > o.z0 - m && z < o.z1 + m) || Math.abs(x - this.v.berge(z)) < 5; }
  fleurs() {
    const P = new Pate(), par = new Map([['rouges', []], ['jaunes', []]]), r = hz(5), s = this.v.v.echelles.nature;
    this.bacs().forEach(({ x, z }, i) => { P.boite(1.9, 0.42, 0.7, '#c98a5b', x, 0.2, z).boite(1.74, 0.06, 0.54, '#5b3a22', x, 0.6, z); for (const d of [-0.6, -0.2, 0.2, 0.6]) { P.boule(0.24, i % 2 ? '#4f9b4a' : '#63b058', x + d, 0.72, z, [1, 0.7, 1], 7).boule(0.13, i % 3 ? (i % 2 ? '#ff5d6c' : '#ffce2e') : '#ffffff', x + d + 0.08, 0.92, z + 0.1, [1, 1, 1], 5).boule(0.11, i % 2 ? '#ffce2e' : '#ff7fb0', x + d - 0.12, 0.88, z - 0.12, [1, 1, 1], 5); par.get(i % 2 ? 'rouges' : 'jaunes').push({ x: x + d, z: z + (r() - 0.5) * 0.2, s: s * 1.1, r: r() * 6 }); } });
    const g = this.plantes(par); for (const o of g.children) o.position.y = 0.5; g.add(P.fin()); return g;
  }
  cygnes() {
    const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const o = new Pate().boule(0.5, '#ffffff', 0, 0.2, 0, [0.8, 0.62, 1.25]).cyl(0.1, 0.13, 0.75, '#ffffff', 0, 0.3, 0.5).boule(0.17, '#ffffff', 0, 1.1, 0.56).boite(0.1, 0.07, 0.2, '#f0822e', 0, 1.05, 0.72).boule(0.3, '#f3f5f8', 0, 0.36, -0.42, [0.9, 0.7, 1]).fin(); o.scale.setScalar(i > 1 ? 0.6 : 1); g.add(o); }
    this.anim.push((t) => g.children.forEach((o, i) => { const z = 17 + Math.sin(t * 0.09 + i * 0.35) * 7 + i * 1.1, s = Math.cos(t * 0.09 + i * 0.35); o.position.set(this.v.berge(z) + (i % 2 ? 1 : -0.8), -0.5 + Math.sin(t * 1.6 + i) * 0.04, z); o.rotation.y = s > 0 ? 0 : Math.PI; })); return g;
  }
  kiosque() {
    const P = new Pate(); P.cyl(3, 3.2, 0.5, '#d8cdb8').cyl(2.8, 2.8, 0.06, '#c98f5c', 0, 0.5);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39, x = Math.cos(a) * 2.5, z = Math.sin(a) * 2.5; P.cyl(0.11, 0.11, 3, '#f4f6f9', x, 0.5, z); if (i !== 1) { const b = a + 0.39; P.boite(1.7, 0.1, 0.09, '#f4f6f9', Math.cos(b) * 2.32, 1.3, Math.sin(b) * 2.32, Math.PI / 2 - b).boite(1.7, 0.08, 0.07, '#f4f6f9', Math.cos(b) * 2.32, 0.85, Math.sin(b) * 2.32, Math.PI / 2 - b); } }
    P.cyl(2.95, 2.95, 0.2, '#f4f6f9', 0, 3.45); { const c = new THREE.ConeGeometry(3.2, 1.5, 8); c.rotateY(0.39); c.translate(0, 4.4, 0); P.met(c, '#2F7DF6'); } P.cyl(0.05, 0.05, 0.8, '#c9a23a', 0, 5).boule(0.2, '#f5c33b', 0, 5.8, 0);
    const o = P.fin(); o.position.set(this.P.kiosque[0], 0.12, this.P.kiosque[1]); return o;
  }
  guirlandes() {
    const P = new Pate(), C = ['#2F7DF6', '#ffce2e', '#ff6b5e', '#ffffff', '#3fcf8a'], zs = [3.2, 10.9];
    for (const x of [-37, -20, -7.5, 12.4]) { for (const z of zs) P.cyl(0.09, 0.12, 5.6, '#e9edf2', x, 0, z).boule(0.2, '#f5c33b', x, 5.7, z); for (let i = 1; i < 12; i++) { const k = i / 12, z = zs[0] + (zs[1] - zs[0]) * k, y = 5.45 - Math.sin(k * Math.PI) * 0.9; const c = new THREE.ConeGeometry(0.27, 0.62, 3); c.rotateX(Math.PI); c.translate(x, y - 0.3, z); P.met(c, C[i % 5]).boite(0.03, 0.03, 0.66, '#f4f6f9', x, y, z); } }
    return P.fin();
  }
  parc() {
    const [x, z] = this.P.kiosque, P = new Pate(), s = this.v.v.echelles.nature, par = new Map([['violettes', []], ['tilleul', []], ['rouges', []]]);
    P.cyl(4.7, 4.7, 0.07, '#e3d3ae', x, 0.03, z);
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52, X = x + Math.cos(a) * 4, Z = z + Math.sin(a) * 4; if (i % 2) { P.boite(1.5, 0.12, 0.5, '#a8693c', X, 0.5, Z, Math.PI / 2 - a).boite(1.5, 0.4, 0.08, '#a8693c', X + Math.cos(a) * 0.24, 0.66, Z + Math.sin(a) * 0.24, Math.PI / 2 - a).boite(1.3, 0.4, 0.3, '#5b6472', X, 0.1, Z, Math.PI / 2 - a); } else for (let k = 0; k < 4; k++) par.get(i % 4 ? 'rouges' : 'violettes').push({ x: X + Math.cos(k * 1.57) * 0.45, z: Z + Math.sin(k * 1.57) * 0.45, s: s * 1.2, r: k }); }
    for (const [dx, dz] of [[-5.6, -3], [5.4, -3.6], [-5.4, 4]]) if (!this.pris(x + dx, z + dz, -0.8)) par.get('tilleul').push({ x: x + dx, z: z + dz, s: s * 0.9, r: dx });
    const g = this.plantes(par); g.add(P.fin()); return g;
  }
  ballon() {
    const g = new THREE.Group(), geo = new THREE.SphereGeometry(2.6, 24, 18), p = geo.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) { const k = 1 + p.getY(i) * 0.17; p.setXYZ(i, p.getX(i) * k, p.getY(i) * 1.25, p.getZ(i) * k); }
    const b = geo.toNonIndexed(), q = b.attributes.position, c = new Float32Array(q.count * 3), A = new THREE.Color('#2F7DF6'), B = new THREE.Color('#ffffff'), J = new THREE.Color('#ffce2e');
    for (let i = 0; i < q.count; i += 3) { const x = q.getX(i) + q.getX(i + 1) + q.getX(i + 2), z = q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2), y = (q.getY(i) + q.getY(i + 1) + q.getY(i + 2)) / 3, k = Math.abs(y) < 0.42 ? J : Math.floor((Math.atan2(z, x) + Math.PI) / (Math.PI / 6)) % 2 ? A : B; for (let j = 0; j < 3; j++) c.set([k.r, k.g, k.b], (i + j) * 3); }
    b.setAttribute('color', new THREE.BufferAttribute(c, 3)); b.computeVertexNormals(); const m = new THREE.Mesh(b, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })); m.castShadow = true; g.add(m);
    const P = new Pate().boite(0.95, 0.7, 0.95, '#a8693c', 0, -5, 0).boite(1.05, 0.12, 1.05, '#7a4a28', 0, -4.35, 0); for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.boite(0.04, 1.6, 0.04, '#e9e2d0', x * 0.42, -4.4, z * 0.42); g.add(P.fin());
    this.anim.push((t) => { g.position.set(-6 + Math.cos(t * 0.05) * 17, 19 + Math.sin(t * 0.5) * 0.7, 2 + Math.sin(t * 0.05) * 15); g.rotation.y = t * 0.08; }); return g;
  }

  // ---------- Traces des choix ----------
  tracer(T = {}) {
    for (const lieu of ['riviere', 'coin', 'affiche']) {
      const etat = T[lieu], a = this.traces.get(lieu); if (a && a.etat === etat) continue;
      if (a) { a.o.removeFromParent(); a.o.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); this.traces.delete(lieu); }
      if (!etat || !this.P[lieu === 'riviere' ? 'plage' : lieu]) continue;
      const o = lieu === 'riviere' ? this.baignade(etat) : lieu === 'coin' ? this.coin(etat) : this.affiche(etat); const [x, z] = this.P[lieu === 'riviere' ? 'plage' : lieu]; o.position.set(x, 0.12, z); this.g.add(o); this.traces.set(lieu, { etat, o });
    }
  }
  panneau(w, h, dessin, res = 128) { const c = document.createElement('canvas'); c.width = Math.round(w * res); c.height = Math.round(h * res); dessin(c.getContext('2d'), c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55 })); }
  baignade(etat) {
    if (etat === 'plage') {
      const P = new Pate(); { const g = new THREE.CylinderGeometry(4.3, 4.6, 0.12, 28); g.scale(1, 1, 0.95); P.met(g, '#efdba6'); }
      for (const [x, z, a, b] of [[-1.7, -1.6, '#ff6b5e', '#ffffff'], [1.6, 0.4, '#2F7DF6', '#ffffff'], [-1.4, 2.2, '#ffce2e', '#ffffff']]) {
        P.cyl(0.05, 0.05, 2.2, '#f4f6f9', x, 0, z); for (let i = 0; i < 8; i++) { const c = new THREE.ConeGeometry(1.35, 0.6, 3, 1, false, i * 0.785, 0.785); c.translate(x, 2.25, z); P.met(c, i % 2 ? a : b); }
        P.boite(0.75, 0.05, 1.6, a, x + 1.1, 0.07, z + 0.2).boite(0.75, 0.05, 0.3, b, x + 1.1, 0.08, z + 0.2);
      }
      P.boule(0.28, '#ff6b5e', 0.2, 0.33, -2.6).tore(0.42, 0.15, '#ff9f43', 2.4, 0.2, 2.4, Math.PI / 2); return P.fin();
    }
    const g = new THREE.Group(); g.add(new Pate().cyl(0.09, 0.09, 2, '#e9edf2', -1.1).cyl(0.09, 0.09, 2, '#e9edf2', 1.1).boite(3.1, 1.75, 0.1, '#ffffff', 0, 1.6, -0.06).fin());
    const m = this.panneau(2.9, 1.55, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d8362f'; x.lineWidth = h * 0.09; x.beginPath(); x.arc(h * 0.5, h * 0.5, h * 0.34, 0, 7); x.stroke(); x.strokeStyle = '#2b7fd1'; x.lineWidth = h * 0.06; for (const y of [0.45, 0.58]) { x.beginPath(); for (let i = 0; i <= 20; i++) x.lineTo(h * (0.3 + i * 0.02), h * (y + Math.sin(i * 0.9) * 0.03)); x.stroke(); } x.strokeStyle = '#d8362f'; x.lineWidth = h * 0.08; x.beginPath(); x.moveTo(h * 0.27, h * 0.27); x.lineTo(h * 0.73, h * 0.73); x.stroke(); x.fillStyle = '#12213d'; x.font = `800 ${h * 0.2}px system-ui, sans-serif`; x.fillText('BAIGNADE', h * 0.95, h * 0.47); x.fillText('INTERDITE', h * 0.95, h * 0.72); });
    m.position.y = 2.47; g.add(m); g.rotation.y = 0.7; g.scale.setScalar(1.35); return g;
  }
  coin(etat) {
    const P = new Pate(), k = etat.replace(/\d/, ''), deux = /2$/.test(etat);
    if (k === 'petanque') {
      P.boite(6.6, 0.1, 3.6, '#dcc391'); for (const s of [-1, 1]) P.boite(6.9, 0.3, 0.18, '#8a5a34', 0, 0, s * 1.85).boite(0.18, 0.3, 3.8, '#8a5a34', s * 3.4, 0, 0);
      for (const [x, z] of [[1.2, 0.3], [1.7, -0.5], [0.7, -0.3], [2.1, 0.7]]) P.boule(0.2, '#9aa3b0', x, 0.28, z); P.boule(0.1, '#ff6b5e', 1.45, 0.2, 0.05); P.boite(1.9, 0.12, 0.55, '#a8693c', -1.6, 0.5, -2.5).boite(1.6, 0.4, 0.35, '#5b6472', -1.6, 0.1, -2.5);
      if (deux) { for (const s of [-1, 1]) P.cyl(0.07, 0.07, 3, '#f4f6f9', s * 3.2, 0, -2.1); for (let i = 0; i < 9; i++) { const c = new THREE.ConeGeometry(0.28, 0.6, 3); c.rotateX(Math.PI); c.translate(-2.9 + i * 0.72, 2.6 - Math.sin((i / 8) * Math.PI) * 0.4, -2.1); P.met(c, i % 2 ? '#2F7DF6' : '#ffce2e'); } P.cyl(0.35, 0.4, 0.5, '#7d5232', 2.6, 0, -2.5).cyl(0.36, 0.14, 0.55, '#f5b700', 2.6, 0.65, -2.5).cyl(0.07, 0.07, 0.2, '#f5b700', 2.6, 0.5, -2.5); }
    } else if (k === 'jardin') {
      for (const [x, c] of [[-2.3, '#e0463c'], [0, '#7a4bbf'], [2.3, '#f0822e']]) { P.boite(1.8, 0.4, 3.6, '#a8693c', x).boite(1.62, 0.08, 3.42, '#5b3a22', x, 0.36); for (let i = 0; i < 5; i++) { const z = -1.4 + i * 0.7; P.boule(0.33, i % 2 ? '#4f9b4a' : '#63b058', x + (i % 2 ? 0.3 : -0.3), 0.66, z, [1, 0.9, 1]).boule(0.11, c, x + (i % 2 ? 0.45 : -0.15), 0.86, z + 0.14); } }
      P.boite(0.9, 1.5, 0.9, '#7a9cc2', -3.4, 0, -2.6).boite(1.1, 0.12, 1.1, '#4d6a8c', -3.4, 1.5, -2.6);
      if (deux) { for (let i = 0; i < 9; i++) { const a = i * 0.698; P.boule(0.8, i % 2 ? '#f0822e' : '#e5741f', 3 + Math.cos(a) * 0.55, 1.0, 2.6 + Math.sin(a) * 0.55, [0.75, 1, 0.75]); } P.cyl(0.1, 0.16, 0.5, '#4f7a3a', 3, 1.7, 2.6); }
    } else {
      P.boite(2.2, 0.3, 2.2, '#cfd5dd').boite(1.6, 1.5, 1.6, '#e6eaef', 0, 0.3).boite(0.9, 0.3, 0.05, '#c9a23a', 0, 0.95, 0.82); const O = '#c08a35';
      for (const s of [-1, 1]) P.cyl(0.2, 0.24, 1, O, s * 0.24, 1.8).boule(0.16, O, s * 0.6, 2.7, 0.05).cyl(0.13, 0.15, 0.95, O, s * 0.55, 2.65);
      P.cyl(0.46, 0.42, 1.15, O, 0, 2.7).boule(0.46, O, 0, 3.8, 0, [1.05, 0.55, 0.9]).boule(0.4, O, 0, 4.4, 0).boule(0.41, '#a37228', 0, 4.55, -0.05, [1, 0.7, 1]).boite(0.34, 0.08, 0.1, '#a37228', 0, 4.2, 0.36); for (const s of [-1, 1]) P.tore(0.13, 0.03, '#6b4e10', s * 0.16, 4.45, 0.38); P.boite(0.5, 0.65, 0.12, O, 0.3, 2.85, 0.5, 0.3);
      if (deux) for (const [x, y, z] of [[0, 4.88, 0], [-0.62, 3.75, 0.05], [0.62, 3.75, 0], [0.95, 0.35, 0.95], [-1.5, 0.05, 1.3], [1.7, 0.05, 0.2], [0.55, 1.85, 0.6]]) P.boule(0.2, '#8b95a5', x, y + 0.18, z, [0.85, 0.8, 1.3]).boule(0.12, '#5f6b7d', x, y + 0.38, z + 0.2).boite(0.04, 0.04, 0.12, '#f0a63a', x, y + 0.36, z + 0.32);
    }
    return P.fin();
  }
  affiche(etat) {
    const T = (this.v.v.embellieTextes || {})[etat.replace(/\d/, '')] || ['', ''], deux = /2$/.test(etat), g = new THREE.Group();
    const un = (x, fond, encre, l1, l2, r) => {
      const o = new THREE.Group(); o.add(new Pate().cyl(0.14, 0.16, 2.4, '#5b6472', -1.8).cyl(0.14, 0.16, 2.4, '#5b6472', 1.8).boite(5.7, 3.3, 0.18, '#39424f', 0, 1.9, -0.12).fin());
      const m = this.panneau(5.4, 3, (c, w, h) => { c.fillStyle = fond; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(w * 0.92, h * 0.05, h * 0.55, 0, 7); c.fill(); c.fillStyle = encre; c.textAlign = 'center'; let t = h * 0.27; const police = () => (c.font = `800 ${t}px system-ui, sans-serif`); police(); while (Math.max(c.measureText(l1).width, c.measureText(l2).width) > w * 0.9) { t *= 0.95; police(); } c.fillText(l1, w / 2, h * 0.44); c.fillText(l2, w / 2, h * 0.44 + t * 1.15); }, 96);
      m.position.y = 3.55; o.add(m); o.position.x = x; o.rotation.z = r; g.add(o); return o;
    };
    const o = un(0, '#1f64d8', '#ffffff', T[0], T[1], 0.035);
    if (deux && etat === 'pique2') { const j = (this.v.v.embellieTextes || {}).jaunes || ['', '']; const b = un(0, '#ffd23a', '#2b2410', j[0], j[1], -0.02); b.position.set(-6.3, 0, 0.8); b.rotation.y = 0.12; }
    if (deux && etat !== 'pique2') { const P = new Pate(); P.cyl(0.75, 0.75, 0.12, '#f5b700', 2.75, 5.35, 0.12, 'z').cyl(0.52, 0.52, 0.14, '#fff3c4', 2.75, 5.35, 0.14, 'z').boite(0.3, 0.9, 0.08, '#e0463c', 2.5, 4.3, 0.06, 0).boite(0.3, 0.9, 0.08, '#e0463c', 3, 4.3, 0.06, 0); o.add(P.fin()); }
    g.rotation.y = 0.7; g.scale.setScalar(1.18); return g;
  }

  animer(dt, t) {
    const u = this.v.eau && this.v.eau.material.uniforms; if (u && this._eau) for (const k in this._eau) u[k].value.lerp(this._eau[k], Math.min(1, dt * 1.2));
    for (const f of this.anim) f(t);
  }
}
