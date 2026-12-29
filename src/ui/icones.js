// Icônes 3D colorées, rendues une seule fois avec three.js puis utilisées comme images dans l'interface.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as A from '../scene/assets.js';
import { construireVehicule, rhabiller } from '../scene/vehicules.js';
import { construireMeuble, modelesMeubles } from '../scene/mobilier.js';
import { construirePoussiere, construireMascotte } from '../scene/monde.js';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.45, metalness: 0, ...o });
const boite = (l, h, p, r, c, o) => new THREE.Mesh(new RoundedBoxGeometry(l, h, p, 4, r), typeof c === 'string' ? mat(c, o) : c);

function piece() {
  const g = new THREE.Group();
  const prof = [[0, -0.18], [0.92, -0.18], [1, -0.1], [1, 0.1], [0.92, 0.18], [0, 0.18]].map(([x, y]) => new THREE.Vector2(x, y));
  const or = mat('#ffc93c', { metalness: 0.35, roughness: 0.3 });
  const m = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), or);
  m.rotation.x = Math.PI / 2; g.add(m);
  const anneau = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.07, 12, 48), mat('#f0a800', { metalness: 0.4, roughness: 0.3 }));
  anneau.position.z = 0.17; g.add(anneau);
  const e = etoileForme(0.38, 0.17);
  const s = new THREE.Mesh(new THREE.ExtrudeGeometry(e, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), mat('#f0a800', { metalness: 0.4, roughness: 0.3 }));
  s.position.z = 0.16; g.add(s);
  g.rotation.set(-0.25, 0.45, 0);
  return g;
}

function etoileForme(R1, R2) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? R2 : R1; const a = Math.PI / 2 + i * Math.PI / 5; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  s.closePath(); return s;
}
function etoile() {
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(etoileForme(1, 0.48), { depth: 0.25, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 5 }), mat('#ffc93c', { roughness: 0.3 }));
  m.geometry.center(); m.rotation.set(-0.2, 0.4, 0); return m;
}

function coffre() {
  const g = new THREE.Group();
  const bois = '#b0673a';
  g.add(boite(2, 1.1, 1.3, 0.15, bois));
  const couvercle = boite(2, 0.5, 1.3, 0.2, '#c27443'); couvercle.position.set(0, 0.85, -0.25); couvercle.rotation.x = -0.55; g.add(couvercle);
  for (const x of [-0.7, 0.7]) { const b = boite(0.22, 1.16, 1.36, 0.05, '#ffc93c', { metalness: 0.4, roughness: 0.3 }); b.position.x = x; g.add(b); }
  const serrure = boite(0.3, 0.36, 0.1, 0.05, '#ffc93c', { metalness: 0.4 }); serrure.position.set(0, 0.25, 0.68); g.add(serrure);
  const or = mat('#ffd34d', { metalness: 0.4, roughness: 0.3 });
  for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.07, 20), or); p.position.set(-0.6 + (i % 5) * 0.3, 0.6 + Math.floor(i / 5) * 0.08 + (i % 2) * 0.05, -0.1 + (i % 3) * 0.12); p.rotation.set(0.3 * (i % 3), 0, 0.2 * (i % 2)); g.add(p); }
  g.rotation.set(0.35, -0.5, 0); return g;
}

function presse() {
  const g = new THREE.Group();
  g.add(boite(1.5, 1.9, 0.18, 0.12, '#c27443'));
  const papier = boite(1.25, 1.55, 0.05, 0.04, '#ffffff'); papier.position.set(0, -0.08, 0.11); g.add(papier);
  const pince = boite(0.7, 0.28, 0.2, 0.08, '#9aa3b5', { metalness: 0.5, roughness: 0.3 }); pince.position.set(0, 0.88, 0.12); g.add(pince);
  const couleurs = ['#2f7df6', '#3fcf6a', '#2f7df6', '#ffb02e'];
  couleurs.forEach((c, i) => {
    const coche = boite(0.18, 0.18, 0.05, 0.04, c); coche.position.set(-0.4, 0.35 - i * 0.33, 0.15); g.add(coche);
    const l = boite(0.62, 0.09, 0.04, 0.03, '#c8d2e6'); l.position.set(0.15, 0.35 - i * 0.33, 0.15); g.add(l);
  });
  g.rotation.set(-0.15, 0.45, 0.06); return g;
}

function calendrier() {
  const g = new THREE.Group();
  g.add(boite(1.7, 1.7, 0.35, 0.22, '#ffffff'));
  const haut = boite(1.7, 0.5, 0.38, 0.2, '#ff5a4f'); haut.position.y = 0.62; g.add(haut);
  for (const x of [-0.45, 0.45]) { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.4, 10), mat('#5c6578')); a.position.set(x, 0.95, 0); g.add(a); }
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 128, 128); x.fillStyle = '#1d3a6e'; x.font = '900 92px Nunito, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.0), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); face.position.set(0, -0.2, 0.18); g.add(face);
  g.rotation.set(-0.1, 0.45, 0); return g;
}

function stats() {
  const g = new THREE.Group();
  const socle = boite(2.1, 0.22, 1.2, 0.1, '#dfe6f3'); socle.position.y = -0.95; g.add(socle);
  [['#3fcf6a', 0.9], ['#2f7df6', 1.35], ['#ffb02e', 1.85]].forEach(([c, h], i) => { const b = boite(0.5, h, 0.55, 0.14, c); b.position.set(-0.62 + i * 0.62, -0.85 + h / 2, 0); g.add(b); });
  g.rotation.set(0.25, -0.55, 0); return g;
}

function epingle() {
  const g = new THREE.Group();
  const carte = boite(2.1, 0.2, 1.6, 0.12, '#7bd36b'); carte.position.y = -0.7; g.add(carte);
  const lac = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 24), mat('#5ab8f0')); lac.position.set(-0.55, -0.58, 0.3); g.add(lac);
  const tete = new THREE.Mesh(new THREE.SphereGeometry(0.48, 32, 20), mat('#ff5a4f', { roughness: 0.35 })); tete.position.y = 0.55; g.add(tete);
  const pointe = new THREE.Mesh(new THREE.ConeGeometry(0.33, 0.9, 24), mat('#ff5a4f', { roughness: 0.35 })); pointe.rotation.x = Math.PI; pointe.position.y = -0.05; g.add(pointe);
  const point = new THREE.Mesh(new THREE.SphereGeometry(0.17, 20, 12), mat('#ffffff')); point.position.set(0, 0.6, 0.38); g.add(point);
  g.rotation.set(0.35, -0.5, 0); return g;
}

function engrenage() {
  const s = new THREE.Shape(); const n = 8;
  for (let i = 0; i < n * 4; i++) { const a = (i / (n * 4)) * Math.PI * 2; const r = (i % 4 < 2) ? 1 : 0.78; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const trou = new THREE.Path(); trou.absarc(0, 0, 0.32, 0, Math.PI * 2, true); s.holes.push(trou);
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 3, curveSegments: 24 }), mat('#8fa6c8', { metalness: 0.3, roughness: 0.35 }));
  m.geometry.center(); m.rotation.set(-0.3, 0.5, 0); return m;
}

function telephone() {
  const g = new THREE.Group();
  g.add(boite(1.05, 1.9, 0.22, 0.2, '#1d3a6e'));
  const ecran = boite(0.88, 1.55, 0.05, 0.08, '#5aa0ff', { emissive: '#2f7df6', emissiveIntensity: 0.35 }); ecran.position.z = 0.11; g.add(ecran);
  const bulle = boite(0.55, 0.32, 0.06, 0.1, '#ffffff'); bulle.position.set(-0.05, 0.3, 0.16); g.add(bulle);
  const bulle2 = boite(0.45, 0.28, 0.06, 0.1, '#3fcf6a'); bulle2.position.set(0.12, -0.15, 0.16); g.add(bulle2);
  g.rotation.set(-0.1, 0.28, -0.12); return g;
}

function fiole() {
  const g = new THREE.Group();
  const prof = [[0, -0.9], [0.75, -0.9], [0.85, -0.8], [0.3, 0.25], [0.28, 0.8], [0.36, 0.9], [0, 0.9]].map(([x, y]) => new THREE.Vector2(x, y));
  const verre = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', roughness: 0.1, transmission: 0.0, transparent: true, opacity: 0.55 })); g.add(verre);
  const liq = [[0, -0.85], [0.72, -0.85], [0.78, -0.78], [0.52, -0.2], [0, -0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(liq, 40), mat('#3fcf6a', { roughness: 0.25 })));
  const bouchon = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.3, 20), mat('#c27443')); bouchon.position.y = 0.98; g.add(bouchon);
  g.rotation.set(0.1, 0, -0.18); return g;
}

function rapport() {
  const g = new THREE.Group();
  const feuille = boite(1.45, 1.85, 0.12, 0.08, '#ffffff'); g.add(feuille);
  const bande = boite(1.45, 0.35, 0.13, 0.08, '#2f7df6'); bande.position.y = 0.75; g.add(bande);
  for (let i = 0; i < 4; i++) { const l = boite(i === 3 ? 0.6 : 1.0, 0.09, 0.04, 0.03, '#c8d2e6'); l.position.set(i === 3 ? -0.2 : 0, 0.3 - i * 0.28, 0.07); g.add(l); }
  const crayon = new THREE.Group();
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.5, 6), mat('#ffc93c')); crayon.add(corps);
  const mine = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 6), mat('#f2d2a9')); mine.position.y = -0.9; crayon.add(mine);
  const gomme = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.2, 12), mat('#ff8aa0')); gomme.position.y = 0.85; crayon.add(gomme);
  crayon.position.set(0.55, -0.2, 0.3); crayon.rotation.z = 0.6; g.add(crayon);
  g.rotation.set(-0.15, 0.45, 0); return g;
}

// ---------- 1.3 : icônes qui remplacent les emojis de l'interface ----------
function cadenas() {
  const g = new THREE.Group();
  g.add(boite(1.5, 1.2, 0.55, 0.18, '#ffc93c', { metalness: 0.35, roughness: 0.3 }));
  const anse = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.13, 14, 32, Math.PI), mat('#b8c4d8', { metalness: 0.6, roughness: 0.25 })); anse.position.y = 0.6; g.add(anse);
  for (const x of [-0.48, 0.48]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 14), anse.material); t.position.set(x, 0.55, 0); g.add(t); }
  const trou = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 16), mat('#7a5200')); trou.rotation.x = Math.PI / 2; trou.position.set(0, 0.05, 0.28); g.add(trou);
  g.position.y = -0.25; g.rotation.set(-0.15, 0.45, 0); return g;
}
function chrono() {
  const g = new THREE.Group();
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.35, 40), mat('#2f7df6')); corps.rotation.x = Math.PI / 2; g.add(corps);
  const cadran = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.1, 40), mat('#ffffff')); cadran.rotation.x = Math.PI / 2; cadran.position.z = 0.15; g.add(cadran);
  const ai = boite(0.1, 0.62, 0.06, 0.03, '#1d3a6e'); ai.position.set(0.12, 0.22, 0.22); ai.rotation.z = -0.5; g.add(ai);
  const bouton = boite(0.32, 0.25, 0.25, 0.06, '#ffc93c'); bouton.position.y = 1.1; g.add(bouton);
  g.rotation.set(-0.15, 0.4, 0); return g;
}
function diplome() {
  const g = new THREE.Group();
  const plateau = boite(2, 0.14, 2, 0.04, '#1d3a6e'); plateau.rotation.y = Math.PI / 4; plateau.position.y = 0.35; g.add(plateau);
  const calotte = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.6, 28), mat('#1d3a6e')); g.add(calotte);
  const pompon = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), mat('#ffc93c')); pompon.position.set(0, 0.47, 0); g.add(pompon);
  const fil = boite(0.06, 0.75, 0.06, 0.02, '#ffc93c'); fil.position.set(0.75, 0.05, 0.3); g.add(fil);
  g.rotation.set(0.45, 0.3, 0); g.position.y = 0.1; return g;
}
function cible() {
  const g = new THREE.Group();
  [['#e8463c', 1], ['#ffffff', 0.72], ['#e8463c', 0.46], ['#ffffff', 0.22]].forEach(([c, r], i) => { const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.2, 40), mat(c)); d.rotation.x = Math.PI / 2; d.position.z = i * 0.04; g.add(d); });
  const fl = boite(0.08, 0.08, 1.4, 0.03, '#1d3a6e'); fl.position.set(0.3, 0.3, 0.6); fl.rotation.set(0.5, 0.5, 0); g.add(fl);
  g.rotation.set(-0.2, 0.45, 0); return g;
}
function cadeau() {
  const g = new THREE.Group();
  g.add(boite(1.5, 1.15, 1.5, 0.08, '#2f7df6'));
  const c1 = boite(0.3, 1.18, 1.53, 0.04, '#ffc93c'), c2 = boite(1.53, 1.18, 0.3, 0.04, '#ffc93c'); g.add(c1, c2);
  const couv = boite(1.62, 0.3, 1.62, 0.08, '#4c93ff'); couv.position.y = 0.66; g.add(couv);
  for (const r of [-0.6, 0.6]) { const n = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.09, 10, 24), mat('#ffc93c')); n.position.set(r * 0.5, 1.0, 0); n.rotation.set(0, Math.PI / 2, r); g.add(n); }
  g.position.y = -0.35; g.rotation.set(0.35, 0.6, 0); return g;
}
function trophee() {
  const g = new THREE.Group(), or = mat('#ffc93c', { metalness: 0.45, roughness: 0.28 });
  const coupe = new THREE.Mesh(new THREE.LatheGeometry([[0, -0.1], [0.3, -0.05], [0.75, 0.4], [0.85, 1.0], [0, 1.0]].map(([x, y]) => new THREE.Vector2(x, y)), 36), or); g.add(coupe);
  const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.5, 16), or); pied.position.y = -0.35; g.add(pied);
  const socle = boite(1, 0.3, 0.6, 0.06, '#1d3a6e'); socle.position.y = -0.72; g.add(socle);
  for (const x of [-0.85, 0.85]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.07, 10, 20), or); a.position.set(x, 0.6, 0); g.add(a); }
  g.position.y = -0.1; g.rotation.set(0.25, 0.4, 0); return g;
}
function livre() {
  const g = new THREE.Group();
  g.add(boite(1.4, 1.8, 0.4, 0.06, '#2f7df6'));
  const pages = boite(1.25, 1.7, 0.32, 0.03, '#fffaf0'); pages.position.x = 0.1; g.add(pages);
  const dos = boite(0.2, 1.82, 0.42, 0.06, '#1d4fa8'); dos.position.x = -0.65; g.add(dos);
  const lab = boite(0.8, 0.3, 0.05, 0.04, '#ffc93c'); lab.position.set(0.05, 0.4, 0.21); g.add(lab);
  g.rotation.set(-0.1, 0.55, 0.08); return g;
}

function modele(pack, nom, teinte) {
  const o = A.copie(A.chemin(pack, nom));
  if (teinte) A.retexturer(o, 'icone-' + nom, teinte);
  const b = new THREE.Box3().setFromObject(o); const c = b.getCenter(new THREE.Vector3()); const s = b.getSize(new THREE.Vector3());
  const k = 2.1 / Math.max(s.x, s.y, s.z);
  o.position.sub(c); const g = new THREE.Group(); g.add(o); g.scale.setScalar(k);
  return g;
}

// Tête et buste d'un personnage, pour les portraits.
function portrait(nom) {
  const o = A.copieAnimee(A.chemin('characters', nom)).scene; // squelette cloné, sinon le maillage ignore l'échelle
  const b = new THREE.Box3().setFromObject(o); const s = b.getSize(new THREE.Vector3());
  const g = new THREE.Group(); g.add(o);
  const k = 5.0 / s.y; g.scale.setScalar(k);
  o.position.y = -b.max.y + s.y * 0.27;
  g.rotation.y = -0.35;
  return g;
}

function atelier(taille = 160, expo = 1.05) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(taille, taille); r.setPixelRatio(1);
  r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = expo * 0.8; r.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(r);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight('#ffffff', '#b6c4dd', 1.2));
  const sol = new THREE.DirectionalLight('#fff4e0', 2.2); sol.position.set(2, 4, 5); scene.add(sol);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0, 7.2); cam.lookAt(0, 0, 0);
  const rendre = (fabriques) => {
    const res = {};
    for (const [nom, f] of Object.entries(fabriques)) {
      try {
        const o = f(); scene.add(o);
        r.render(scene, cam);
        const w = r.domElement.toDataURL('image/webp', 0.9);
        res[nom] = w.startsWith('data:image/webp') ? w : r.domElement.toDataURL('image/png');
        scene.remove(o);
      } catch (e) { console.warn('Icône', nom, e); }
    }
    pm.dispose(); r.dispose(); r.forceContextLoss();
    return res;
  };
  return rendre;
}

// Objets trouvés dans les colis : modèles chargés et dessinés au premier besoin.
export async function rendreObjets(objets) {
  await A.chargerTout([...new Set(objets.map((o) => A.chemin('furniture', o.modele)))].filter((u) => !A.estCharge(u)));
  return atelier(220)(Object.fromEntries(objets.map((o) => [o.id, () => { const g = modele('furniture', o.modele); g.rotation.set(0.3, -0.6, 0); g.scale.multiplyScalar(1.3); return g; }])));
}

// Vignettes du garage et de la déco : dessinées à l'ouverture de l'écran, jamais au démarrage.
const cadrer = (o, k0 = 2.35) => { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), g = new THREE.Group(); o.position.sub(c); g.add(o); g.scale.setScalar(k0 / Math.max(s.x, s.y, s.z)); g.rotation.set(0.32, -0.7, 0); return g; };
export function rendreLooks(L) { return atelier(200)(Object.fromEntries(L.map((x) => [x.id, () => { const v = new THREE.Group(); v.add(construireVehicule(x.modele, x.couleur, x)); rhabiller(v, x); return cadrer(v, 2.75); }]))); }
export function rendrePoussieres(L) { return atelier(240, 0.52)(Object.fromEntries(L.map(({ E, doree }) => [E.id + (doree ? '*' : ''), () => { const g = cadrer(construirePoussiere(E, doree), 3); g.rotation.set(0.12, 0.32, 0); return g; }]))); }
export function rendreMascottes(L) { return atelier(240, 0.55)(Object.fromEntries(L.map((id) => [id, () => { const g = cadrer(construireMascotte(id), 3); g.rotation.set(0.12, 0.45, 0); return g; }]))); }
export async function rendreMaquettes(types, ville) {
  const { maquette } = await import('../scene/terrains.js');
  await A.chargerTout(types.filter((t) => t.modele).map((t) => A.chemin(...t.modele.split('/'))).filter((u) => !A.estCharge(u)));
  return atelier(200, 1.75)(Object.fromEntries(types.map((t) => [t.id, () => { const g = cadrer(maquette(t, ville), 2.9); g.rotation.set(0.5, -0.65, 0); return g; }])));
}
export async function rendreMeubles(liste, I) {
  await A.chargerTout(modelesMeubles(liste).filter((u) => !A.estCharge(u)));
  return atelier(180)(Object.fromEntries(liste.map((M) => [M.id, () => cadrer(construireMeuble(M, I))])));
}

export function genererIcones(personnages = {}, tout = true) {
  const rendre = atelier();
  const bleu = A.hex('#2F7DF6');
  const teinteBleue = (R, G, B) => { const m = (R + G + B) / 3; if ((Math.abs(R - G) < 14 && Math.abs(G - B) < 22 && m > 70 && m < 175) || (R > G + 60 && R > B + 60)) { const k = Math.max(m, R * 0.55) / 140; return [bleu[0] * k, bleu[1] * k, bleu[2] * k]; } return null; };
  const fabriques = !tout ? {} : {
    piece, etoile, coffre, cadenas, chrono, diplome, cible, cadeau, trophee, livre, missions: presse, evenement: calendrier, stats, carte: epingle, reglages: engrenage, telephone, labo: fiole, rapport,
    batiment: () => { const g = modele('commercial', 'building-c', teinteBleue); g.rotation.set(0.32, -0.6, 0); return g; },
    voiture: () => { const g = new THREE.Group(); { const o = construireVehicule('sedan', '#2F7DF6'); o.position.y = -0.75; g.add(o); g.scale.setScalar(0.56); } g.rotation.set(0.35, -0.7, 0); return g; },
    perso: () => portrait('character-worker'),
    gerard: () => portrait('character-male-e'),
    client: () => portrait('character-male-c')
  };
  for (const [id, P] of Object.entries(personnages)) if (P.modele) fabriques['p-' + id] = () => portrait(P.modele); // campagne (1.2)
  return rendre(fabriques);
}
