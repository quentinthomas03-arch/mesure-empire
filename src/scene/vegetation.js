// 1.4 : végétation dessinée ici (plus de modèles à charger). Chaque essence a un tronc, un feuillage et, pour celles qui
// perdent leurs feuilles, des branches nues. La couleur suit la saison du jeu : vert tendre, vert profond, roux, puis nu.
// Tout est instancié : deux dessins par essence pour toute la ville.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { matiere } from './matiere.js';

const FEUILLES = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.25 }), 'feuillage', 0.02);
const BOIS = matiere(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: 0.25, side: THREE.DoubleSide }), 'objet');
const E = 1 / 5; // les échelles de ville.json (nature : 5) ramènent ces dessins en mètres

let graine = 1; const hz = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
const peindre = (g, c) => { const k = c.isColor ? c : new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const net = (g) => { const r = g.index ? g.toNonIndexed() : g; r.deleteAttribute('uv'); return r; };

// Houppier : boules bosselées, plus claires en haut, éclairées comme une seule masse douce.
function houppier(boules, { seg = 11, bosse = 0.16, bas = 0.72, haut = 1.3 } = {}) {
  const gs = [], c = new THREE.Vector3(), bb = new THREE.Box3();
  boules.forEach(([x, y, z]) => c.add(new THREE.Vector3(x, y, z))); c.divideScalar(boules.length);
  for (const [x, y, z, r, ap = 1] of boules) {
    const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg - 3)), p = g.attributes.position, f = hz() * 9, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + bosse * Math.sin(v.x / r * 4.1 + f) * Math.sin(v.y / r * 3.7 + f * 1.3) * Math.sin(v.z / r * 4.3 + f * 0.7) * 2; p.setXYZ(i, v.x * k, v.y * k * ap, v.z * k); }
    g.computeVertexNormals(); g.translate(x, y, z); gs.push(g);
  }
  const g = mergeGeometries(gs), p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), v = new THREE.Vector3(), m = new THREE.Vector3();
  bb.setFromBufferAttribute(p);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const h = (v.y - bb.min.y) / (bb.max.y - bb.min.y || 1);
    m.copy(v).sub(c).normalize().multiplyScalar(0.7); v.fromBufferAttribute(n, i).add(m).normalize(); n.setXYZ(i, v.x, v.y, v.z);
    const k = bas + (haut - bas) * Math.pow(h, 0.8); col.set([k, k, k * (0.92 + 0.08 * h)], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv'); return net(g);
}
// Résineux : étages en jupe dentelée.
function sapin(H, R, etages, y0) {
  const gs = [];
  for (let e = 0; e < etages; e++) {
    const k = e / etages, r = R * (1 - k * 0.8), h = (H - y0) / etages * 1.75, y = y0 + (H - y0) * k * 0.92, seg = 14;
    const g = new THREE.ConeGeometry(r, h, seg, 2, true), p = g.attributes.position, col = new Float32Array(p.count * 3), a0 = hz() * 6;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), yy = p.getY(i), z = p.getZ(i), t = 0.5 - yy / h, a = Math.atan2(z, x) + a0, d = 1 + 0.17 * Math.sin(a * 7) * t; p.setXYZ(i, x * d, yy - t * t * 0.28 + 0.12 * Math.sin(a * 7) * t, z * d); const c = 1.5 - t * 0.6 + k * 0.15; col.set([c, c, c], i * 3); }
    g.computeVertexNormals(); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.translate(0, y + h / 2, 0); gs.push(net(g));
  }
  return mergeGeometries(gs);
}
const tige = (r0, r1, a, b, c, seg = 7) => { // du point a au point b
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1, false);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); return peindre(net(g), c);
};
function tronc(h, r, c) { const g = tige(r * 1.25, r * 0.75, [0, -0.2, 0], [0, h, 0], c, 8), p = tige(r * 2, r * 1.1, [0, -0.2, 0], [0, 0.35, 0], c, 8); return mergeGeometries([g, p]); }
// Branches nues de l'hiver : fourches de plus en plus fines.
function branches(h0, H, larg, c) {
  const gs = [];
  const pousse = (p, dir, L, r, n) => {
    const b = [p[0] + dir[0] * L, p[1] + dir[1] * L, p[2] + dir[2] * L]; gs.push(tige(r, r * 0.6, p, b, c, n > 1 ? 5 : 4)); if (!n) return;
    const k = n > 1 ? 3 : 2; for (let i = 0; i < k; i++) { const a = hz() * 6.28, o = 0.45 + hz() * 0.35, v = new THREE.Vector3(dir[0] + Math.cos(a) * o * larg, dir[1] + 0.1, dir[2] + Math.sin(a) * o * larg).normalize(); pousse(b, [v.x, v.y, v.z], L * (0.68 + hz() * 0.15), r * 0.62, n - 1); }
  };
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + hz(), v = new THREE.Vector3(Math.cos(a) * 0.62 * larg, 1, Math.sin(a) * 0.62 * larg).normalize(); pousse([0, h0 - i * 0.12, 0], [v.x, v.y, v.z], (H - h0) * 0.4, 0.13, 2); }
  pousse([0, h0, 0], [0.05, 1, 0], (H - h0) * 0.42, 0.14, 2);
  return mergeGeometries(gs);
}

const ECORCE = '#7a5b45', CLAIRE = '#d9d4c8';
// persistant : garde ses feuilles l'hiver ; roux : feuilles sèches gardées (chênes).
const ESSENCES = {
  chene: () => ({ tronc: tronc(2.4, 0.3, ECORCE), feuilles: houppier([[0, 4, 0, 1.75], [1.3, 3.5, 0.3, 1.2], [-1.25, 3.6, 0.2, 1.25], [0.2, 3.4, 1.3, 1.15], [0, 3.5, -1.3, 1.15], [0.3, 5.1, 0.1, 1.15]]), roux: true }),
  tilleul: () => ({ tronc: tronc(2.3, 0.23, ECORCE), feuilles: houppier([[0, 3.5, 0, 1.4], [0.55, 4.3, 0.3, 1.15], [-0.5, 4.4, -0.2, 1.15], [0, 5.3, 0, 0.95], [0.3, 3, -0.7, 0.9], [-0.4, 3, 0.7, 0.9]]), branches: branches(2, 5.6, 0.8, ECORCE) }),
  rond: () => ({ tronc: tronc(2, 0.24, ECORCE), feuilles: houppier([[0, 3.5, 0, 1.6], [0.95, 3.3, 0.6, 1.1], [-0.9, 3.4, -0.4, 1.15], [-0.2, 3.1, 0.95, 1.05], [0.3, 4.5, -0.2, 1.05]]), branches: branches(1.8, 5, 1, ECORCE) }),
  bouleau: () => ({ tronc: tronc(3.4, 0.14, CLAIRE), feuilles: houppier([[0.1, 4.6, 0, 0.95], [-0.45, 3.8, 0.3, 0.85], [0.5, 3.6, -0.2, 0.85], [0, 5.5, 0, 0.7], [0.1, 3, 0.4, 0.65]]), branches: branches(2.6, 6, 0.65, CLAIRE) }),
  peuplier: () => ({ tronc: tronc(2, 0.2, ECORCE), feuilles: houppier([[0, 2.8, 0, 0.85, 1.3], [0.1, 4.2, 0, 0.9, 1.4], [-0.08, 5.7, 0, 0.75, 1.4], [0, 7, 0, 0.5, 1.5]]), branches: branches(1.6, 7, 0.3, ECORCE) }),
  jeune: () => ({ tronc: tronc(1.7, 0.12, ECORCE), feuilles: houppier([[0, 2.5, 0, 0.85], [0.35, 3.1, 0.1, 0.65], [-0.35, 2.9, -0.1, 0.65]]), branches: branches(1.4, 3.4, 0.8, ECORCE) }),
  sapin: () => ({ tronc: tronc(1.4, 0.2, '#6b4d3a'), feuilles: sapin(7.2, 1.75, 5, 1), persistant: true, teinte: '#3f7a4c' }),
  epicea: () => ({ tronc: tronc(1.2, 0.18, '#6b4d3a'), feuilles: sapin(6.4, 1.35, 5, 0.7), persistant: true, teinte: '#4a8455' }),
  parasol: () => ({ tronc: mergeGeometries([tronc(4.4, 0.24, '#8f6146'), tige(0.13, 0.08, [0, 3.6, 0], [1.1, 4.9, 0.3], '#8f6146'), tige(0.13, 0.08, [0, 3.5, 0], [-1, 4.9, -0.4], '#8f6146')]), feuilles: houppier([[0, 5.3, 0, 1.6, 0.5], [1.3, 5.1, 0.4, 1.15, 0.5], [-1.3, 5.1, -0.4, 1.15, 0.5], [0.2, 5.1, -1.2, 1.1, 0.5], [-0.3, 5.1, 1.2, 1.1, 0.5]]), persistant: true, teinte: '#5b8a48' }),
  cypres: () => ({ tronc: tronc(0.8, 0.16, '#6b4d3a'), feuilles: houppier([[0, 1.6, 0, 0.6, 1.6], [0, 3.1, 0, 0.62, 1.8], [0, 4.8, 0, 0.45, 1.9], [0, 6, 0, 0.26, 2]], { bosse: 0.1 }), persistant: true, teinte: '#3f6b40' }),
  olivier: () => ({ tronc: mergeGeometries([tronc(1.5, 0.28, '#8a7a68'), tige(0.16, 0.1, [0, 1.2, 0], [0.7, 2.2, 0.2], '#8a7a68'), tige(0.16, 0.1, [0, 1.2, 0], [-0.7, 2.2, -0.2], '#8a7a68')]), feuilles: houppier([[0.7, 2.7, 0.2, 0.95, 0.8], [-0.7, 2.7, -0.2, 0.95, 0.8], [0, 3.2, 0, 1, 0.8], [0, 2.6, 0.8, 0.75, 0.8]]), persistant: true, teinte: '#92a678' }),
  buisson: () => ({ feuilles: houppier([[0, 0.55, 0, 0.75], [0.6, 0.42, 0.2, 0.55], [-0.6, 0.45, -0.1, 0.55], [0.1, 0.4, 0.55, 0.5]], { seg: 9 }), persistant: true, teinte: '#558f49' }),
  haie: () => ({ feuilles: houppier([[0, 0.45, 0, 0.5], [0.45, 0.4, 0, 0.42], [-0.45, 0.4, 0, 0.42]], { seg: 8 }), persistant: true, teinte: '#5f9a4a' }),
  herbes: () => ({ feuilles: touffe(9, 0.55), persistant: true, teinte: '#7fae58', plat: true }),
  hautes: () => ({ feuilles: touffe(13, 0.95), persistant: true, teinte: '#8fb060', plat: true }),
  rouges: () => ({ tronc: fleurs('#e0483c', '#f4c84a'), ete: true }), jaunes: () => ({ tronc: fleurs('#f2bd2c', '#b8741c'), ete: true }), violettes: () => ({ tronc: lavande(), ete: true }),
  roche: () => ({ tronc: rocher(1), toujours: true }), cailloux: () => ({ tronc: mergeGeometries([rocher(0.5), rocher(0.32).translate(0.65, 0, 0.3), rocher(0.25).translate(-0.4, 0, 0.5)]), toujours: true })
};
function touffe(n, H) {
  const gs = []; for (let i = 0; i < n; i++) { const a = hz() * 6.28, d = hz() * 0.3, h = H * (0.6 + hz() * 0.5), g = new THREE.ConeGeometry(0.05, h, 3, 1, true); g.translate(0, h / 2, 0); g.rotateX(0.5 * (hz() - 0.2)); g.rotateY(a); g.translate(Math.cos(a) * d, 0, Math.sin(a) * d); gs.push(peindre(net(g), new THREE.Color(0.75 + hz() * 0.45, 0.75 + hz() * 0.45, 0.7))); }
  return mergeGeometries(gs);
}
function fleurs(c, coeur) {
  const gs = []; for (let i = 0; i < 7; i++) { const a = i * 0.9 + hz(), d = i ? 0.3 + hz() * 0.35 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.32 + hz() * 0.22; gs.push(tige(0.025, 0.02, [x, 0, z], [x, h, z], '#5b8f45', 4)); const f = new THREE.SphereGeometry(0.12, 7, 5); f.scale(1, 0.55, 1); f.translate(x, h, z); gs.push(peindre(net(f), c)); const k = new THREE.SphereGeometry(0.05, 5, 4); k.translate(x, h + 0.06, z); gs.push(peindre(net(k), coeur)); }
  return mergeGeometries(gs);
}
function lavande() { const gs = []; for (let i = 0; i < 11; i++) { const a = hz() * 6.28, d = 0.1 + hz() * 0.25, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.5 + hz() * 0.2; gs.push(tige(0.03, 0.02, [x * 0.4, 0, z * 0.4], [x, h * 0.6, z], '#7d9a68', 4), tige(0.07, 0.03, [x, h * 0.55, z], [x * 1.2, h, z * 1.2], '#8b6cc9', 5)); } return mergeGeometries(gs); }
function rocher(r) { const g = new THREE.IcosahedronGeometry(r * 0.8, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 5 + r * 9) * Math.cos(z * 4 + y * 3); p.setXYZ(i, x * k * 1.15, Math.max(-0.1, y * k * 0.7 + r * 0.25), z * k); } g.computeVertexNormals(); return peindre(net(g), '#a39e94'); }

// Anciens noms de modèles (ville.json, regions.json) → essences.
const NOMS = { tree_oak: 'chene', tree_oak_fall: 'chene', tree_default: 'tilleul', tree_default_fall: 'tilleul', tree_fat: 'rond', tree_fat_fall: 'rond', tree_detailed: 'bouleau', tree_detailed_fall: 'bouleau', tree_simple: 'peuplier', tree_small: 'jeune', tree_pineRoundA: 'sapin', tree_pineRoundC: 'epicea',
  plant_bush: 'buisson', plant_bushLarge: 'buisson', plant_bushDetailed: 'buisson', plant_bushSmall: 'haie', grass: 'herbes', grass_large: 'hautes', flower_redA: 'rouges', flower_yellowA: 'jaunes', flower_purpleA: 'violettes', rock_largeA: 'roche', rock_smallA: 'cailloux', rock_smallB: 'cailloux', rock_smallC: 'cailloux' };
export const essence = (type) => (ESSENCES[type] ? type : NOMS[type] || 'tilleul');
const cache = new Map();
function dessin(nom) { if (!cache.has(nom)) { graine = 7 + nom.length * 131 + nom.charCodeAt(1) * 17; const d = ESSENCES[nom](); for (const k of ['tronc', 'feuilles', 'branches']) if (d[k]) d[k].scale(E, E, E); cache.set(nom, d); } return cache.get(nom); }

// Une plantation : toutes les plantes d'une essence, dans un groupe. listes : Map type → [{ x, z, s, r }].
export class Plantation {
  constructor(parType, parent, base) {
    this.lots = []; this.base = base || '#639f4d'; const par = new Map();
    for (const [t, l] of parType) { const e = essence(t); if (!par.has(e)) par.set(e, []); for (const it of l) par.get(e).push({ ...it, ocre: /_fall/.test(t) }); }
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    for (const [e, liste] of par) {
      const d = dessin(e), lot = { d, liste };
      for (const [k, mat] of [['tronc', BOIS], ['feuilles', FEUILLES], ['branches', BOIS]]) if (d[k]) {
        const im = new THREE.InstancedMesh(d[k], mat, liste.length);
        liste.forEach((it, i) => { q.setFromAxisAngle(Y, it.r); const h = 0.92 + ((i * 37) % 17) / 100; s.set(it.s, it.s * h, it.s); m.compose(p.set(it.x, 0.05, it.z), q, s); im.setMatrixAt(i, m); });
        im.castShadow = !d.plat && !d.ete; im.receiveShadow = true; im.raycast = () => {}; lot[k] = im; parent.add(im);
      }
      this.lots.push(lot);
    }
  }
  // Efface les plantes qui gênent la vue (test(x, z) vrai) ; degager(null) les remet toutes.
  degager(test) {
    const m = new THREE.Matrix4();
    for (const l of this.lots) for (const k of ['tronc', 'feuilles', 'branches']) if (l[k]) {
      const im = l[k], g = l['_' + k] || (l['_' + k] = im.instanceMatrix.array.slice()); im.instanceMatrix.array.set(g);
      if (test) l.liste.forEach((it, i) => { if (test(it.x, it.z)) im.setMatrixAt(i, m.makeScale(0, 0, 0)); }); im.instanceMatrix.needsUpdate = true;
    }
  }
  saison(nom) {
    const c = new THREE.Color(), b = new THREE.Color(), hsl = {};
    const AUTOMNE = ['#d9822b', '#e0a636', '#b9562c', '#c98f3a', '#a8b04a'];
    for (const l of this.lots) {
      const hiver = nom === 'hiver', d = l.d, nu = hiver && !!d.branches;
      if (l.branches) l.branches.visible = nu;
      if (d.ete && l.tronc) l.tronc.visible = !hiver;
      const f = l.feuilles; if (!f) continue; f.visible = !nu; if (nu) continue;
      l.liste.forEach((it, i) => {
        const v = ((i * 53) % 23) / 23; b.set(d.teinte || this.base);
        if (!d.persistant) { if (nom === 'automne') b.set(AUTOMNE[(i * 7 + (it.ocre ? 1 : 0)) % 5]); else if (hiver) b.set(['#c98a52', '#b8744a', '#d6a05c'][i % 3]); else if (nom === 'printemps') b.lerp(c.set('#b4d464'), 0.35); else if (it.ocre) b.lerp(c.set('#9dae4a'), 0.35); }
        else if (hiver && d.plat) b.lerp(c.set('#b9ab7a'), 0.6);
        b.getHSL(hsl); c.setHSL(hsl.h + (v - 0.5) * 0.035, hsl.s * (0.9 + v * 0.15), hsl.l * (0.88 + v * 0.26)); f.setColorAt(i, c);
      });
      f.instanceColor.needsUpdate = true;
    }
  }
}

// Flocons : quelques points qui tombent sur la zone visible.
export function creerFlocons() {
  const n = 420, a = new Float32Array(n * 3); graine = 77; for (let i = 0; i < n; i++) a.set([hz() * 120 - 60, hz() * 46, hz() * 120 - 60], i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), r = x.createRadialGradient(16, 16, 0, 16, 16, 15); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32);
  const o = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 5, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
  o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 5;
  o.userData.animer = (dt, t, cible) => { for (let i = 0; i < n; i++) { let y = a[i * 3 + 1] - dt * (2.2 + (i % 5) * 0.35); if (y < 0) y += 46; a[i * 3 + 1] = y; a[i * 3] += Math.sin(t * 0.8 + i) * dt * 0.7; } g.attributes.position.needsUpdate = true; o.position.set(cible.x, 0, cible.z); };
  return o;
}
