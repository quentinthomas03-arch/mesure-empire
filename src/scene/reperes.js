// Décor régional : chaque région a ses couleurs, sa végétation et un ou deux repères construits ici
// (phare, beffroi, éoliennes, tour de château, clocher, coupole, montagne, menhirs).
// Les choix viennent de data/regions.json (champ « decor ») ; ce fichier ne fait que dessiner.
import * as THREE from 'three';

// Prépare une copie de ville.json habillée pour la région (sans toucher l'original).
export function decorRegion(v, region) {
  const d = region && region.decor; if (!d) return region && region.terrasse ? { ...v, terrasse: region.terrasse, toits: region.toits, neige: region.neige } : v;
  const w = JSON.parse(JSON.stringify(v));
  if (d.batiments) w.palettes.batiments = w.palettes.batiments.map((p, i) => ({ de: p.de, vers: d.batiments[i] || p.vers }));
  const petit = (t) => /flower|grass|rock|bush|plant/.test(t);
  if (d.arbres) {
    let k = 0;
    const remplacer = (types) => types.map((t) => (petit(t) ? t : d.arbres[(k++) % d.arbres.length]));
    for (const f of w.decor.foret) f.types = remplacer(f.types);
    for (const a of w.decor.alignements) a.types = remplacer(a.types);
    for (const q of w.quartiers || []) for (const f of q.foret || []) f.types = remplacer(f.types);
  }
  if (d.fleurs) for (const f of w.decor.foret) f.types = f.types.map((t) => (/flower/.test(t) ? d.fleurs : t));
  // Les repères prennent la place des bosquets trop proches.
  const reperes = d.reperes || [];
  w.decor.foret = w.decor.foret.filter((f) => !reperes.some((r) => Math.hypot(r.x - f.x, r.z - f.z) < (r.place || 9) + f.r * 0.5));
  for (const r of reperes) if (r.type === 'vignes' || r.type === 'lavande') {
    const type = r.type === 'vignes' ? 'plant_bushSmall' : 'flower_purpleA';
    const ecart = type === 'plant_bushSmall' ? 3 : 1.8, pas = type === 'plant_bushSmall' ? 1.6 : 0.7;
    for (let i = 0; i < (r.rangs || 5); i++) w.decor.alignements.push({ de: [r.x - (r.l || 12) / 2, r.z - (r.rangs || 5) * ecart / 2 + i * ecart], a: [r.x + (r.l || 12) / 2, r.z - (r.rangs || 5) * ecart / 2 + i * ecart], pas, types: [type] });
  }
  w.reperes = reperes.filter((r) => r.type !== 'vignes' && r.type !== 'lavande');
  w.terrasse = region.terrasse || null; w.toits = region.toits || null; w.neige = region.neige;
  w.teintes = { herbe: d.herbe, feuilles: d.feuilles, automne: d.automne, sombre: d.feuillesSombres };
  return w;
}

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const ombre = (m) => { m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return m; };

// Construit un repère ; renvoie { objet, animer? }.
export function construireRepere(r) {
  const g = new THREE.Group(); let animer = null;
  const pierre = r.couleur || '#e8e1d2', toit = r.toit || '#4b5566';
  const cyl = (rh, rb, h, c, y = 0, seg = 20) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rh, rb, h, seg), typeof c === 'string' ? mat(c) : c); m.position.y = y + h / 2; g.add(m); return m; };
  const boite = (l, h, p, c, y = 0, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), typeof c === 'string' ? mat(c) : c); m.position.set(x, y + h / 2, z); g.add(m); return m; };
  const cone = (rb, h, c, y, seg = 20, x = 0, z = 0) => { const m = new THREE.Mesh(new THREE.ConeGeometry(rb, h, seg), mat(c)); m.position.set(x, y + h / 2, z); g.add(m); return m; };
  switch (r.type) {
    case 'phare': {
      boite(6, 3, 5, '#f4efe6', 0, 3.2, 0); cone(4, 2.2, '#b5452f', 3, 4, 3.2, 0).rotation.y = Math.PI / 4;
      const H = 17, n = 5;
      for (let i = 0; i < n; i++) { const r0 = 2.1 - 0.6 * i / n, r1 = 2.1 - 0.6 * (i + 1) / n; cyl(r1, r0, H / n, i % 2 ? '#d8432f' : '#f7f3ea', i * H / n); }
      cyl(1.7, 1.7, 0.5, '#2f3640', H);
      cyl(1.1, 1.1, 2, mat('#ffe9a3', { emissive: '#ffcf4a', emissiveIntensity: 0.6, roughness: 0.3 }), H + 0.5, 12);
      cone(1.5, 1.6, '#d8432f', H + 2.5, 12);
      break;
    }
    case 'beffroi': {
      const brique = r.couleur || '#b5583e';
      boite(6, 15, 6, brique); boite(7, 1, 7, '#e8dccb', 15);
      boite(6.4, 4, 6.4, brique, 16);
      const horloge = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), mat('#fbf7ee')); horloge.position.set(0, 18, 3.22); g.add(horloge);
      const aig = boite(0.15, 1.1, 0.1, '#333', 17.9, 0, 3.3); aig.rotation.z = 0.6;
      cone(5, 7, toit, 20, 4).rotation.y = Math.PI / 4; cyl(0.12, 0.12, 3, '#c9a43a', 27, 6);
      for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) cone(0.8, 3, toit, 20, 8, x, z);
      break;
    }
    case 'eoliennes': {
      const helices = [];
      for (const [x, z, h] of r.positions || [[0, 0, 22], [9, 6, 19], [-8, 7, 20]]) {
        const e = new THREE.Group(); e.position.set(x, 0, z);
        const mat_ = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, h, 12), mat('#f4f6f8', { roughness: 0.5 })); mat_.position.y = h / 2; e.add(mat_);
        const nac = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.1, 2.6), mat('#f4f6f8', { roughness: 0.5 })); nac.position.set(0, h, 0.2); e.add(nac);
        const rotor = new THREE.Group(); rotor.position.set(0, h, 1.6);
        for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.55, 8.5, 0.15), mat('#ffffff', { roughness: 0.4 })); p.position.y = 4.2; const b = new THREE.Group(); b.rotation.z = k * Math.PI * 2 / 3; b.add(p); rotor.add(b); }
        rotor.rotation.z = Math.random() * 6; e.add(rotor); helices.push(rotor); g.add(e);
      }
      animer = (dt) => { for (const h of helices) h.rotation.z += dt * 1.1; };
      break;
    }
    case 'chateau': {
      boite(12, 8, 5, pierre, 0, 0, 0); cone(7.5, 4, toit, 8, 4).scale.set(1.15, 1, 0.5);
      for (const x of [-6.5, 6.5]) { cyl(2.4, 2.6, 12, pierre, 0, 20).position.x = x; cone(3, 6, toit, 12, 20, x, 0); }
      for (let i = -2; i <= 2; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.6), mat('#36506b')); f.position.set(i * 2.2, 5, 2.52); g.add(f); }
      break;
    }
    case 'tourGenoise': {
      cyl(3.4, 4, 9, pierre, 0, 18); cyl(3.8, 3.8, 1.2, pierre, 9, 18);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; boite(0.9, 1, 0.9, pierre, 10.2, Math.cos(a) * 3.4, Math.sin(a) * 3.4); }
      break;
    }
    case 'clocher': {
      const c = r.couleur || '#d9a07a';
      boite(11, 7, 7, c, 0, 0, 0); cone(8, 4, toit, 7, 4).scale.set(1, 1, 0.6);
      boite(4, 16, 4, c, 0, 6.5, 0); boite(4.4, 0.6, 4.4, '#efe4d2', 16, 6.5, 0);
      for (const [x, z] of [[0, 2.01], [0, -2.01]]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.4), mat('#3a2f2a')); b.position.set(6.5 + x, 13.5, z); if (z < 0) b.rotation.y = Math.PI; g.add(b); }
      cone(3.2, 5, toit, 16.6, 4, 6.5, 0).rotation.y = Math.PI / 4;
      break;
    }
    case 'coupole': {
      cyl(5, 5.4, 8, pierre, 0, 28); cyl(5.6, 5.6, 0.8, '#f3ece0', 8, 28);
      const d = new THREE.Mesh(new THREE.SphereGeometry(4.8, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat('#5d7a8f', { roughness: 0.5, metalness: 0.2 })); d.position.y = 8.8; g.add(d);
      cyl(0.9, 0.9, 2.2, '#f3ece0', 13.4, 10); cone(1.1, 1.6, '#c9a43a', 15.6, 10);
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 7, 8), mat('#f7f2e8')); col.position.set(Math.cos(a) * 5.6, 3.5, Math.sin(a) * 5.6); g.add(col); }
      break;
    }
    case 'montagne': {
      for (const [x, z, rb, h] of r.sommets || [[0, 0, 11, 20], [12, 5, 8, 14], [-10, 6, 7, 12]]) {
        const m = new THREE.Mesh(new THREE.ConeGeometry(rb, h, 7), mat('#7d8590', { flatShading: true })); m.position.set(x, h / 2, z); g.add(m);
        const n = new THREE.Mesh(new THREE.ConeGeometry(rb * 0.36, h * 0.36, 7), mat('#ffffff', { flatShading: true })); n.position.set(x, h - h * 0.18 + 0.05, z); g.add(n);
      }
      break;
    }
    case 'menhirs': {
      const pts = r.pierres || [[0, 0, 5], [3, 2, 3.6], [-3, 1.5, 4.2], [1.5, -3, 3]];
      for (const [x, z, h] of pts) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.3, h, 1), mat('#8e9196', { flatShading: true })); m.position.set(x, h / 2, z); m.rotation.y = x; m.rotation.z = 0.06 * z; g.add(m); }
      break;
    }
    default: return null;
  }
  g.position.set(r.x, 0, r.z); g.rotation.y = (r.rot || 0) * Math.PI / 180; g.scale.setScalar(r.echelle || 1);
  return { objet: ombre(g), animer };
}
