// 1.5 : rayons rapides. La ville cherche où poser fenêtres, climatiseurs et enseignes en « tirant » sur les façades.
// Tous ces rayons sont parallèles aux axes : les triangles sont rangés une fois dans une grille, et chaque rayon
// n'en teste que quelques-uns au lieu de tous. Même résultat que THREE.Raycaster, environ cent fois moins de calcul.
import * as THREE from 'three';

const PAS = 0.5;
export class Rayons {
  constructor(maillages) {
    const T = [], D = [], v = new THREE.Vector3(); this.grilles = [];
    for (const o of maillages) {
      const g = o.geometry, p = g.attributes.position, n = p.count, P = new Float32Array(n * 3), ix = g.index, mats = Array.isArray(o.material) ? o.material : [o.material];
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; }
      const double = mats.some((m) => m && m.side === THREE.DoubleSide), N = ix ? ix.count : n, I = ix ? ix.array : null;
      for (let i = 0; i < N; i += 3) { for (let k = 0; k < 3; k++) { const j = (I ? I[i + k] : i + k) * 3; T.push(P[j], P[j + 1], P[j + 2]); } D.push(double); }
    }
    this.T = new Float32Array(T); this.D = D;
  }
  // Grille des triangles vus le long de l'axe a (0 = x, 1 = y, 2 = z).
  grille(a) {
    if (this.grilles[a]) return this.grilles[a];
    const { T, D } = this, b = (a + 1) % 3, c = (a + 2) % 3, n = D.length, G = { b, c, cases: new Map(), sens: new Int8Array(n) };
    for (let i = 0; i < n; i++) {
      const o = i * 9, ub = T[o + 3 + b] - T[o + b], uc = T[o + 3 + c] - T[o + c], vb = T[o + 6 + b] - T[o + b], vc = T[o + 6 + c] - T[o + c], s = ub * vc - uc * vb;
      if (Math.abs(s) < 1e-9) continue; // vu par la tranche : aucun rayon ne le touche
      G.sens[i] = D[i] ? 2 : s > 0 ? 1 : -1;
      const b0 = Math.floor(Math.min(T[o + b], T[o + 3 + b], T[o + 6 + b]) / PAS), b1 = Math.floor(Math.max(T[o + b], T[o + 3 + b], T[o + 6 + b]) / PAS), c0 = Math.floor(Math.min(T[o + c], T[o + 3 + c], T[o + 6 + c]) / PAS), c1 = Math.floor(Math.max(T[o + c], T[o + 3 + c], T[o + 6 + c]) / PAS);
      for (let x = b0; x <= b1; x++) for (let y = c0; y <= c1; y++) { const k = x * 4096 + y, l = G.cases.get(k); if (l) l.push(i); else G.cases.set(k, [i]); }
    }
    return (this.grilles[a] = G);
  }
  // Premier point touché depuis (x, y, z) dans la direction d'un axe, ou null.
  tirer(x, y, z, dx, dy, dz) {
    const a = Math.abs(dx) > 0.5 ? 0 : Math.abs(dy) > 0.5 ? 1 : 2, O = [x, y, z], s = [dx, dy, dz][a] > 0 ? 1 : -1, { T } = this, G = this.grille(a), { b, c } = G;
    const l = G.cases.get(Math.floor(O[b] / PAS) * 4096 + Math.floor(O[c] / PAS)); if (!l) return null;
    let mieux = Infinity;
    for (const i of l) {
      if (G.sens[i] === s) continue; // face arrière
      const o = i * 9, pb = O[b] - T[o + b], pc = O[c] - T[o + c], ub = T[o + 3 + b] - T[o + b], uc = T[o + 3 + c] - T[o + c], vb = T[o + 6 + b] - T[o + b], vc = T[o + 6 + c] - T[o + c], q = ub * vc - uc * vb;
      const u = (pb * vc - pc * vb) / q, w = (ub * pc - uc * pb) / q; if (u < -1e-6 || w < -1e-6 || u + w > 1 + 1e-6) continue;
      const t = (T[o + a] + u * (T[o + 3 + a] - T[o + a]) + w * (T[o + 6 + a] - T[o + a]) - O[a]) * s; if (t >= 0 && t < mieux) mieux = t;
    }
    if (mieux === Infinity) return null; O[a] += s * mieux;
    return { distance: mieux, point: { x: O[0], y: O[1], z: O[2] } };
  }
}
