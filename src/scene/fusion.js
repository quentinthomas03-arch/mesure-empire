// Fluidité : tout ce qui ne bouge pas est dessiné par paquets (même matière = un seul envoi à la carte graphique).
// Rien à déclarer ailleurs : un objet qui bouge, change de couleur ou disparaît sort tout seul de son paquet.
import * as THREE from 'three';
import { matiere } from './matiere.js';

const STABLE = 12, MIN = 2, PLANCHE = 2048; // images sans changement avant de regrouper ; taille minimale d'un paquet
const CARTES = ['map', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'alphaMap', 'envMap', 'lightMap', 'bumpMap'];
const CHAMPS = ['roughness', 'metalness', 'transparent', 'opacity', 'side', 'alphaTest', 'depthWrite', 'depthTest', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits', 'toneMapped', 'flatShading', 'envMapIntensity', 'emissiveIntensity', 'blending', 'fog', 'wireframe'];

const accepte = (o) => {
  const m = o.material;
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(m) || !m || !m.visible || o.customDepthMaterial || o.userData.seul) return false;
  if (!(m.isMeshStandardMaterial || m.isMeshBasicMaterial) || m.isMeshPhysicalMaterial || (m.transparent && m.depthWrite) || m.clippingPlanes) return false;
  if (Object.hasOwn(m, 'onBeforeCompile') && !m.userData.matiere) return false;
  const g = o.geometry; return !!(g && g.attributes.position && g.attributes.normal) && !Object.keys(g.morphAttributes || {}).length && g.drawRange.count === Infinity;
};
// Une image simple (façade, enseigne) peut rejoindre une planche commune ; une image répétée garde son propre paquet.
const bornes = new WeakMap();
const planchable = (o) => {
  const m = o.material, t = m.map, i = t && t.image, u = o.geometry.attributes.uv; if (!t || !i || !u || !(i.width <= 1024 && i.height <= 1024) || t.rotation || t.repeat.x !== 1 || t.repeat.y !== 1 || t.offset.x || t.offset.y || t.isCompressedTexture || i.data) return false;
  if (CARTES.some((k) => m[k] && !/^(map|emissiveMap|envMap)$/.test(k)) || (m.emissiveMap && (m.emissiveMap.image.width !== i.width || m.emissiveMap.flipY !== t.flipY))) return false;
  if (!bornes.has(o.geometry)) { let ok = true; for (let k = 0; k < u.count && ok; k++) { const x = u.getX(k), y = u.getY(k); ok = x > -0.001 && x < 1.001 && y > -0.001 && y < 1.001; } bornes.set(o.geometry, ok); }
  return bornes.get(o.geometry);
};
const cle = (o) => {
  const m = o.material, pl = planchable(o), c = CARTES.map((k) => (m[k] ? (pl && k !== 'envMap' ? 'planche' + m[k].flipY + m[k].colorSpace : m[k].uuid) : '')).join(), d = CHAMPS.map((k) => m[k]).join();
  return [m.type, m.userData.matiere || '', m.emissive ? m.emissive.getHex() : '', c, d, o.castShadow, o.receiveShadow, o.renderOrder].join('|');
};
const instantane = (o, s) => { const m = o.material; s.geo = o.geometry; s.mat = m; s.map = m.map; s.mv = m.map ? m.map.version : 0; s.c = m.color.getHex(); s.op = m.opacity; s.em = m.emissive ? m.emissive.getHex() : 0; s.ei = m.emissiveIntensity; s.mw = s.mw || new Float64Array(16); const e = o.matrixWorld.elements; for (let i = 0; i < 16; i++) s.mw[i] = e[i]; };
const pareil = (o, s) => {
  const m = o.material; if (s.geo !== o.geometry || s.mat !== m || s.map !== m.map || (m.map && s.mv !== m.map.version) || s.c !== m.color.getHex() || s.op !== m.opacity || (m.emissive && s.em !== m.emissive.getHex())) return false;
  const e = o.matrixWorld.elements, w = s.mw; for (let i = 0; i < 16; i++) if (Math.abs(e[i] - w[i]) > 1e-5) return false; return true;
};

export class Fusion {
  constructor(racine) { this.racine = racine; this.suivis = new Map(); this.paquets = new Set(); this.attente = []; this.n = 0; }

  // À l'ouverture : réunit tout de suite ce qui est immobile. `bouger` fait avancer la ville d'un pas, pour écarter ce qui roule ou marche.
  amorcer(bouger) {
    for (let k = 0; k < STABLE + 3; k++) { bouger(k); this.racine.updateMatrixWorld(); this.i = 0; this.suivre(); }
    this.preparer(); while (this.attente.length) this.regrouper(this.attente.shift());
  }
  // Appelée avant chaque image.
  suivre() {
    const R = this.racine; if (!R.visible || (this.i = (this.i || 0) + 1) % 3 !== 1) return; this.n++;
    this.visiter(R, true);
    for (const [o, s] of this.suivis) if (s.vu !== this.n) { this.sortir(o, s, true); this.suivis.delete(o); }
    for (const p of this.paquets) if (p.chef.material.emissiveIntensity !== undefined) p.mesh.material.emissiveIntensity = p.chef.material.emissiveIntensity;
    if (!this.attente.length && this.n % 15 === 0) this.preparer();
    const lot = this.attente.shift(); if (lot) this.regrouper(lot);
  }
  visiter(p, vis) { for (const o of p.children) { if (o.userData.fusion) continue; const v = vis && o.visible; if (o.isMesh) this.examiner(o, v); if (o.children.length) this.visiter(o, v); } }
  examiner(o, v) {
    let s = this.suivis.get(o);
    if (!s) { if (!accepte(o)) return; s = { calme: 0, change: 0, paquet: null, montre: true }; instantane(o, s); this.suivis.set(o, s); }
    s.vu = this.n; s.v = v; if (s.mobile) return;
    if (!pareil(o, s)) { if (s.paquet) { this.sortir(o, s); s.change++; } s.calme = 0; instantane(o, s); if (s.change > 2) s.mobile = true; return; }
    if (!s.paquet) { s.calme++; return; }
    if (s.ei !== undefined && Math.abs(o.material.emissiveIntensity - s.paquet.chef.material.emissiveIntensity) > 0.01) { this.sortir(o, s); s.mobile = true; return; } // lueur propre à cet objet
    if (v !== s.montre) this.montrer(s, v);
  }
  montrer(s, v) {
    s.montre = v; const x = s.paquet.mesh.geometry.index; if (v) x.array.set(s.idx, s.debut); else x.array.fill(0, s.debut, s.debut + s.idx.length);
    x.addUpdateRange(s.debut, s.idx.length); x.needsUpdate = true;
  }
  sortir(o, s) {
    const p = s.paquet; if (!p) return; if (s.montre) this.montrer(s, false); s.paquet = null; s.idx = null; s.calme = 0; o.layers.mask = s.calques;
    p.membres.delete(o); if (p.chef === o) p.chef = p.membres.values().next().value || o;
    if (!p.membres.size) { this.racine.remove(p.mesh); p.mesh.geometry.dispose(); if (p.planche) { p.mesh.material.map.dispose(); if (p.mesh.material.emissiveMap) p.mesh.material.emissiveMap.dispose(); } p.mesh.material.dispose(); this.paquets.delete(p); }
  }
  preparer() {
    const G = new Map();
    for (const [o, s] of this.suivis) if (!s.paquet && !s.mobile && s.calme >= STABLE && accepte(o)) { const k = cle(o); (G.get(k) || G.set(k, []).get(k)).push(o); }
    for (const L of G.values()) if (L.length >= MIN) this.attente.push(L);
  }
  // Range les images différentes d’un lot côte à côte ; celles qui ne tiennent pas attendront le lot suivant.
  placer(L) {
    const T = [...new Set(L.map((o) => o.material.map))]; if (T.length < 2 || !planchable(L[0])) return null;
    T.sort((a, b) => b.image.height - a.image.height); const P = new Map(); let x = 0, y = 0, h = 0, l = 0;
    for (const t of T) { const w = t.image.width, k = t.image.height; if (x + w > PLANCHE) { x = 0; y += h + 4; h = 0; } if (y + k > PLANCHE) continue; P.set(t, { x, y, w, h: k }); x += w + 4; h = Math.max(h, k); l = Math.max(l, x); }
    P.L = l; P.H = y + h; P.emi = new Map(L.map((o) => [o.material.map, o.material.emissiveMap])); return P;
  }
  planche(P, genre) {
    const c = document.createElement('canvas'); c.width = P.L; c.height = P.H; const x = c.getContext('2d'); let ref;
    for (const [t, z] of P) { const s = genre === 'map' ? t : P.emi.get(t); ref = ref || s; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [0, 0]]) { x.save(); x.beginPath(); x.rect(z.x - 2, z.y - 2, z.w + 4, z.h + 4); x.clip(); if (!dx && !dy) x.clearRect(z.x, z.y, z.w, z.h); x.drawImage(s.image, z.x + dx, z.y + dy); x.restore(); } }
    const T = new THREE.CanvasTexture(c); for (const k of ['colorSpace', 'flipY', 'anisotropy', 'minFilter', 'magFilter', 'generateMipmaps', 'premultiplyAlpha', 'channel']) T[k] = ref[k]; return T;
  }
  regrouper(L) {
    L = L.filter((o) => { const s = this.suivis.get(o); return s && !s.paquet && !s.mobile && s.calme >= STABLE; }); if (L.length < MIN) return;
    const place = this.placer(L); if (place) { L = L.filter((o) => place.has(o.material.map)); if (L.length < MIN) return; }
    const inv = this.racine.matrixWorld.clone().invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), chef = L[0], uvs = L.some((o) => o.geometry.attributes.uv);
    let nv = 0, ni = 0; for (const o of L) { const g = o.geometry; nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
    const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), C = new Float32Array(nv * 3), U = uvs ? new Float32Array(nv * 2) : null, X = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let a = 0, d = 0; const p = { chef, membres: new Set() };
    for (const o of L) {
      const s = this.suivis.get(o), g = o.geometry, A = g.attributes, n = A.position.count, m = o.material, c = m.color, vc = m.vertexColors && A.color, z = place && place.get(m.map);
      M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const envers = M.determinant() < 0;
      for (let i = 0; i < n; i++) {
        const k = (a + i) * 3; v.fromBufferAttribute(A.position, i).applyMatrix4(M).toArray(P, k); v.fromBufferAttribute(A.normal, i).applyMatrix3(N).normalize().toArray(Q, k);
        C[k] = c.r * (vc ? vc.getX(i) : 1); C[k + 1] = c.g * (vc ? vc.getY(i) : 1); C[k + 2] = c.b * (vc ? vc.getZ(i) : 1);
        if (U && A.uv) { let x = A.uv.getX(i), y = A.uv.getY(i); if (z) { x = (z.x + x * z.w) / place.L; y = m.map.flipY ? 1 - (z.y + (1 - y) * z.h) / place.H : (z.y + y * z.h) / place.H; } U[(a + i) * 2] = x; U[(a + i) * 2 + 1] = y; }
      }
      const q = g.index ? g.index.count : n; for (let i = 0; i < q; i++) { const j = envers ? i - (i % 3) + [0, 2, 1][i % 3] : i; X[d + i] = a + (g.index ? g.index.getX(j) : j); }
      s.debut = d; s.idx = X.slice(d, d + q); s.montre = true; s.paquet = p; s.calques = o.layers.mask; s.ei = m.emissiveIntensity; o.layers.mask = 0; p.membres.add(o); a += n; d += q;
      if (!s.v) { s.montre = false; X.fill(0, d - q, d); }
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); if (U) G.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    G.setIndex(new THREE.BufferAttribute(X, 1)); const src = chef.material, mat = src.clone(); mat.userData = {}; mat.color.set('#ffffff'); mat.vertexColors = true; if (place) { p.planche = true; mat.map = this.planche(place, 'map'); if (src.emissiveMap) mat.emissiveMap = this.planche(place, 'emissiveMap'); } if (src.userData.matiere) matiere(mat, src.userData.matiere);
    const mesh = p.mesh = new THREE.Mesh(G, mat); mesh.castShadow = chef.castShadow; mesh.receiveShadow = chef.receiveShadow; mesh.renderOrder = chef.renderOrder; mesh.raycast = () => {}; mesh.userData.fusion = true; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
    this.racine.add(mesh); mesh.updateMatrixWorld(true); this.paquets.add(p);
  }
}

// Un personnage : tête et corps suivent le même squelette, un seul envoi suffit.
const unis = new Map();
export function unirPersonnage(scene, nom) {
  const L = []; scene.traverse((o) => { if (o.isSkinnedMesh) L.push(o); }); if (L.length < 2) return;
  const [o] = L, B = o.skeleton.bones;
  if (!L.every((q) => q.material === o.material && q.skeleton.bones.length === B.length && q.skeleton.bones.every((b, i) => b === B[i]) && q.bindMatrix.equals(o.bindMatrix))) return;
  // Les modèles compressés rangent l’échelle de chaque morceau dans ses repères : D ramène un morceau dans ceux du premier.
  const D = L.map((q) => q.skeleton.boneInverses.map((m, i) => o.skeleton.boneInverses[i].clone().invert().multiply(m)));
  if (!D.every((l) => l.every((m) => m.elements.every((e, k) => Math.abs(e - l[0].elements[k]) < 2e-3)))) return;
  if (!unis.has(nom)) {
    const nv = L.reduce((s, q) => s + q.geometry.attributes.position.count, 0), G = new THREE.BufferGeometry(), X = []; let a = 0;
    const T = { position: 3, normal: 3, uv: 2, skinWeight: 4, skinIndex: 4 }, tab = {}; for (const k in T) tab[k] = k === 'skinIndex' ? new Uint16Array(nv * 4) : new Float32Array(nv * T[k]);
    const v = new THREE.Vector3(), N = new THREE.Matrix3();
    for (const q of L) { const g = q.geometry, n = g.attributes.position.count, m = D[L.indexOf(q)][0]; N.getNormalMatrix(m); for (const k in T) { const A = g.attributes[k]; for (let i = 0; i < n; i++) for (let c = 0; c < T[k]; c++) tab[k][(a + i) * T[k] + c] = A.getComponent(i, c); } for (let i = 0; i < g.index.count; i++) X.push(a + g.index.getX(i));
      for (let i = 0; i < n; i++) { v.fromArray(tab.position, (a + i) * 3).applyMatrix4(m).toArray(tab.position, (a + i) * 3); v.fromArray(tab.normal, (a + i) * 3).applyMatrix3(N).normalize().toArray(tab.normal, (a + i) * 3); } a += n; }
    for (const k in T) G.setAttribute(k, new THREE.BufferAttribute(tab[k], T[k])); G.setIndex(X); unis.set(nom, G);
  }
  o.geometry = unis.get(nom); for (const q of L.slice(1)) q.removeFromParent();
}
