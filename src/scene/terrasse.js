// 1.3 : toit-terrasse de l'agence aux couleurs de la région (data/regions.json, terrasse).
// Petits éléments dessinés en volumes simples, posés sur le toit de l'agence, bien visible depuis la caméra.
// Ce fichier ne fait que dessiner : le choix des éléments par région est dans les données.
import * as THREE from 'three';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
function aide(g) {
  const ajoute = (geo, c, x, y, z, o = {}) => { const m = new THREE.Mesh(geo, typeof c === 'string' ? mat(c, o) : c); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  return {
    boite: (l, h, p, c, x = 0, y = 0, z = 0) => ajoute(new THREE.BoxGeometry(l, h, p), c, x, y + h / 2, z),
    cyl: (r1, r2, h, c, x = 0, y = 0, z = 0, s = 14) => ajoute(new THREE.CylinderGeometry(r1, r2, h, s), c, x, y + h / 2, z),
    boule: (r, c, x = 0, y = 0, z = 0, s = 10) => ajoute(new THREE.SphereGeometry(r, s, Math.max(6, s - 2)), c, x, y, z),
    cone: (r, h, c, x = 0, y = 0, z = 0, s = 12) => ajoute(new THREE.ConeGeometry(r, h, s), c, x, y + h / 2, z)
  };
}

// Chaque élément tient dans un carré d'environ 2,4 × 2,4, posé à y = 0 (le sol de la terrasse).
const ELEMENTS = {
  // Jardinière de fleurs (géraniums rouges en Alsace, jaunes ailleurs…).
  jardiniere(g, o) {
    const { boite, boule } = aide(g), c = o.couleur || '#d63a3a';
    boite(2.2, 0.45, 0.6, '#8a5a3b');
    for (let i = 0; i < 6; i++) { boule(0.24, '#3f8f45', -0.9 + i * 0.36, 0.55, 0); boule(0.15, c, -0.9 + i * 0.36 + 0.08, 0.78, (i % 2 ? 0.1 : -0.1)); }
  },
  hortensia(g, o) {
    const { cyl, boule } = aide(g), c = o.couleur || '#6f8fe0';
    cyl(0.55, 0.45, 0.6, '#c9b9a6');
    boule(0.55, '#3d7d45', 0, 0.95, 0);
    for (const [x, y, z] of [[-0.3, 1.15, 0.2], [0.28, 1.15, 0.25], [0, 1.15, -0.32], [0.34, 1.05, -0.2], [-0.34, 1.05, -0.18], [0, 1.4, 0]]) boule(0.3, mat(c, { emissive: c, emissiveIntensity: 0.12 }), x, y, z, 9);
  },
  lavande(g) {
    const { boite, cone } = aide(g);
    boite(2.2, 0.35, 1.4, '#a77b52');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { cone(0.13, 0.5, '#8a6fc9', -0.88 + i * 0.44, 0.35, -0.42 + j * 0.42, 6); }
  },
  parasol(g, o) {
    const { cyl, cone, boite } = aide(g), c = o.couleur || '#e8553e';
    cyl(0.05, 0.05, 2.1, '#dddddd');
    const toile = cone(1.15, 0.45, c, 0, 1.9, 0, 8); toile.rotation.y = Math.PI / 8;
    cyl(0.45, 0.45, 0.06, '#f4f1ea', 0, 0.7, 0); cyl(0.06, 0.06, 0.7, '#9aa0a8');
    for (const s of [-1, 1]) { boite(0.4, 0.05, 0.4, '#5a6170', s * 0.85, 0.42, 0); boite(0.4, 0.45, 0.05, '#5a6170', s * 0.85, 0.45, s * 0.2); }
  },
  petanque(g) {
    const { boite, boule } = aide(g);
    boite(2.3, 0.06, 1.4, '#e2cf9e');
    for (const [x, z] of [[-0.5, 0.2], [0.3, -0.3], [0.7, 0.35]]) boule(0.12, mat('#8d949e', { metalness: 0.7, roughness: 0.3 }), x, 0.18, z);
    boule(0.06, '#d6452e', 0.1, 0.12, 0.05, 8);
  },
  pommier(g) {
    const { cyl, boule } = aide(g);
    cyl(0.5, 0.42, 0.45, '#9a6a45'); cyl(0.12, 0.16, 1.0, '#6b4a2f', 0, 0.45);
    boule(0.85, '#4f9a45', 0, 1.9, 0, 12);
    for (const [x, y, z] of [[0.6, 1.9, 0.3], [-0.4, 2.2, 0.55], [0.2, 2.5, -0.5], [-0.6, 1.7, -0.3], [0.35, 1.5, 0.65]]) boule(0.11, '#d33a2c', x, y, z, 8);
  },
  palmier(g) {
    const { cyl, boite } = aide(g);
    cyl(0.5, 0.42, 0.45, '#c79a6b');
    for (let i = 0; i < 5; i++) { const t = cyl(0.12 - i * 0.01, 0.14 - i * 0.01, 0.5, '#8a6a4a', i * 0.06, 0.45 + i * 0.48, 0, 8); t.rotation.z = -0.06 * i; }
    for (let k = 0; k < 6; k++) { const f = boite(1.3, 0.05, 0.32, '#3f9a52', 0, 2.85, 0); f.geometry.translate(0.65, 0, 0); f.position.x = 0.3; f.rotation.set(0, k * Math.PI / 3, -0.35); }
  },
  tonneaux(g) {
    const { cyl } = aide(g);
    for (const [x, z] of [[-0.6, 0], [0.4, -0.25], [0.15, 0.6]]) { cyl(0.38, 0.34, 0.85, '#8b5a33', x, 0, z); cyl(0.395, 0.395, 0.06, '#3d3d3d', x, 0.18, z); cyl(0.395, 0.395, 0.06, '#3d3d3d', x, 0.62, z); }
  },
  sapins(g) {
    const { cyl, cone } = aide(g);
    for (const [x, z, k] of [[-0.6, 0, 1], [0.5, 0.3, 0.8], [0.3, -0.5, 0.65]]) { cyl(0.32 * k, 0.28 * k, 0.4 * k, '#7a5a3c', x, 0, z); cone(0.5 * k, 1.5 * k, '#2f6b45', x, 0.4 * k, z, 8); }
  },
  topiaires(g) {
    const { cyl, boule, cone } = aide(g);
    for (const [x, z, f] of [[-0.7, 0, 0], [0, 0, 1], [0.7, 0, 0]]) { cyl(0.32, 0.26, 0.45, '#ece6da', x, 0, z); if (f) cone(0.32, 1.1, '#3e7d3c', x, 0.45, z, 10); else boule(0.36, '#3e7d3c', x, 0.85, z); }
  },
  potager(g) {
    const { boite, boule } = aide(g);
    boite(2.2, 0.35, 1.4, '#9c6b45'); boite(2.0, 0.05, 1.2, '#5b3f2a', 0, 0.3, 0);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) boule(0.2, j ? '#6fb04d' : '#4e9a3c', -0.75 + i * 0.5, 0.48, -0.28 + j * 0.56, 8);
    boule(0.13, '#e0702e', -0.25, 0.6, 0.28, 8);
  },
  transats(g, o) {
    const { boite } = aide(g), c = o.couleur || '#2f7df6';
    for (const s of [-1, 1]) {
      boite(0.6, 0.06, 1.4, '#b88a5b', s * 0.5, 0.3, 0);
      const d = boite(0.55, 0.05, 0.7, c, s * 0.5, 0.36, -0.25); d.rotation.x = -0.6; d.position.y = 0.6;
      boite(0.55, 0.04, 0.8, c, s * 0.5, 0.36, 0.25);
    }
  },
  colonne(g) {
    const { cyl, boule } = aide(g);
    cyl(0.5, 0.55, 0.2, '#2f5b45'); cyl(0.42, 0.42, 1.9, '#f0e6c8', 0, 0.2); cyl(0.5, 0.5, 0.15, '#2f5b45', 0, 2.1);
    const d = boule(0.48, '#2f5b45', 0, 2.25, 0, 12); d.scale.y = 0.6;
    for (const [a, c] of [[0, '#d64b3a'], [2.1, '#2f7df6'], [4.2, '#e3b23c']]) { const p = cyl(0.425, 0.425, 0.7, c, 0, 0.9); p.geometry = new THREE.CylinderGeometry(0.425, 0.425, 0.7, 12, 1, true, a, 1.4); }
  },
  friterie(g) {
    const { boite } = aide(g);
    boite(1.8, 1.3, 1.1, '#f4efe2');
    for (let i = 0; i < 6; i++) boite(0.3, 0.08, 0.5, i % 2 ? '#ffffff' : '#d43b2f', -0.75 + i * 0.3, 1.25, 0.75);
    boite(1.9, 0.12, 1.2, '#d43b2f', 0, 1.3, 0); boite(1.2, 0.35, 0.08, '#e8b923', 0, 1.42, 0.56);
    boite(1.6, 0.08, 0.3, '#b9b2a2', 0, 0.75, 0.68);
  },
  velos(g, o) {
    const { cyl, boite } = aide(g), c = o.couleur || '#2f7df6';
    for (const [x, z] of [[-0.45, 0], [0.45, 0.15]]) {
      for (const dz of [-0.45, 0.45]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 16), mat('#2b2f36')); r.position.set(x, 0.34, z + dz); r.rotation.y = Math.PI / 2; r.castShadow = true; g.add(r); }
      const b = boite(0.05, 0.05, 0.95, c, x, 0.55, z); b.rotation.x = 0.15; boite(0.05, 0.4, 0.05, c, x, 0.35, z - 0.2); boite(0.35, 0.04, 0.04, '#2b2f36', x, 0.82, z + 0.4);
    }
  },
  vignes(g) {
    const { boite, boule, cyl } = aide(g);
    for (const z of [-0.45, 0.45]) { boite(2.2, 0.25, 0.45, '#8a6440', 0, 0, z); for (let i = 0; i < 4; i++) { cyl(0.04, 0.05, 0.6, '#6b4a2f', -0.8 + i * 0.53, 0.25, z); boule(0.22, '#5d9a3c', -0.8 + i * 0.53, 0.95, z, 8); boule(0.08, '#5b2a5e', -0.75 + i * 0.53, 0.8, z + 0.12, 6); } }
  },
  rochers(g) {
    const { boule } = aide(g);
    for (const [x, z, r] of [[-0.5, 0, 0.5], [0.4, 0.3, 0.35], [0.3, -0.45, 0.28]]) { const m = boule(r, '#b9b1a3', x, r * 0.5, z, 7); m.scale.y = 0.65; }
  }
};

// Emplacements sur le toit (fraction de la demi-largeur / demi-profondeur), du plus visible au moins visible.
const PLACES = [[0.8, -0.6, Math.PI / 2], [-0.6, -0.75, Math.PI], [0.1, -0.05, 0.3], [0.75, 0.7, Math.PI / 4]]; // l'avant gauche est masqué par l'enseigne : en dernier

export function construireTerrasse(liste, toit) {
  const g = new THREE.Group();
  (liste || []).slice(0, PLACES.length).forEach((e, i) => {
    const f = ELEMENTS[e.type]; if (!f) return;
    const sg = new THREE.Group(); f(sg, e);
    const [fx, fz, rot] = PLACES[i];
    sg.position.set(toit.cx + fx * toit.hx, toit.y, toit.cz + fz * toit.hz);
    sg.rotation.y = rot + (e.rot || 0);
    sg.scale.setScalar(e.echelle || 1.15);
    g.add(sg);
  });
  return g;
}
// Le même élément en version de bureau (cadeau régional à placer dans l'agence).
export function construireElement(type) { const g = new THREE.Group(), p = new THREE.Group(); ELEMENTS[type](p, {}); p.scale.setScalar(0.6); g.add(p); return g; }
export const TYPES_TERRASSE = Object.keys(ELEMENTS);
