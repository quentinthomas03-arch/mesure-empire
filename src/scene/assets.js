// Chargement des modèles 3D (packs Kenney CC0, voir docs/CREDITS.md).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Modèles allégés (sommets quantifiés et compressés, voir outils/optimiser-modeles.mjs).
THREE.Cache.enabled = true; // la même image de couleurs sert à des dizaines de modèles : une seule lecture, un seul décodage
export const oublierLectures = () => THREE.Cache.clear();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
const prets = new Map();
import { matiere } from './matiere.js';
const GENRE = { commercial: 'commercial', industrial: 'industrial', suburban: 'suburban', roads: 'sol' };
let envMap = null;

export function setEnvMap(tex) { envMap = tex; }

// Matériaux un peu plus « mats et doux » que ceux d'origine.
function adoucir(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || m.userData.adouci) continue;
      m.userData.adouci = true;
      if ('roughness' in m) {
        m.roughness = m.name.includes('specular') ? 0.35 : 0.72;
        m.metalness = 0;
      }
      if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.anisotropy = 4; }
      if (envMap) { m.envMap = envMap; m.envMapIntensity = 0.55; }
    }
  });
}

const texturesPack = new Map();
const PACKS_FENETRES = new Set(['commercial', 'industrial', 'suburban']);
const emissives = new Map();
export const materiauxFenetres = new Set();
function texFenetres(pack, tex) {
  if (emissives.has(pack)) return emissives.get(pack);
  const img = tex.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    const vitre = b > 170 && b > r + 25 && g > r + 14 && b > g + 8;
    p[i] = vitre ? 255 : 0; p[i + 1] = vitre ? 168 : 0; p[i + 2] = vitre ? 70 : 0; p[i + 3] = 255;
  }
  x.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = tex.flipY;
  emissives.set(pack, t); return t;
}
// La nuit, k de 0 (jour) à 1 (pleine nuit).
export function allumerFenetres(k) { for (const m of materiauxFenetres) m.emissiveIntensity = k * 1.1; }
function partagerTextures(root, url) {
  const pack = url.split('/').slice(-2, -1)[0];
  root.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !m.map || !m.map.image) continue;
      const k = pack + '|' + (m.map.name || '') + '|' + m.map.image.width;
      if (!texturesPack.has(k)) texturesPack.set(k, m.map);
      else if (texturesPack.get(k) !== m.map) { m.map.dispose(); m.map = texturesPack.get(k); }
      if (PACKS_FENETRES.has(pack) && /building/.test(url) && m.isMeshStandardMaterial) { m.emissiveMap = texFenetres(pack, m.map); m.emissive.set('#ffffff'); m.emissiveIntensity = 0; materiauxFenetres.add(m); }
    }
  });
}

export function chemin(pack, nom) { return `assets/models/${pack}/${nom}.glb`; }

export async function charger(url) {
  if (!cache.has(url)) {
    cache.set(url, loader.loadAsync(url).then((g) => { partagerTextures(g.scene, url); adoucir(g.scene); const G = GENRE[url.split('/').slice(-2, -1)[0]]; if (G) g.scene.traverse((o) => { if (o.isMesh) matiere(o.material, G); }); prets.set(url, g); return g; }));
  }
  return cache.get(url);
}

export async function chargerTout(urls, onProgress) {
  let n = 0;
  await Promise.all(urls.map((u) => charger(u).then(() => onProgress && onProgress(++n / urls.length))
    .catch((e) => { console.warn('Modèle introuvable', u, e); })));
}

// Copie d'un modèle statique (géométries et matériaux partagés).
export function copie(url) {
  const g = prets.get(url);
  if (!g) throw new Error('Modèle non chargé : ' + url);
  return g.scene.clone(true);
}

// Copie d'un modèle animé (personnages).
export function copieAnimee(url) {
  const g = prets.get(url);
  return { scene: SkeletonUtils.clone(g.scene), animations: g.animations };
}

export function estCharge(url) { return prets.has(url); }

// Retourne une liste {geometry, material, matrix} des maillages d'un modèle (pour l'instanciation).
export function morceaux(url) {
  const g = prets.get(url);
  const res = [];
  g.scene.updateMatrixWorld(true);
  g.scene.traverse((o) => { if (o.isMesh) res.push({ geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone() }); });
  return res;
}

const texCache = new Map();

// Une palette compte peu de couleurs, en larges aplats : on retient une fois ses plages, puis on ne recalcule que les couleurs.
const plages = new WeakMap(), PETIT = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
function lirePlages(img) {
  if (plages.has(img)) return plages.get(img);
  const c = document.createElement('canvas'), l = c.width = img.width, h = c.height = img.height, x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const p = new Uint32Array(x.getImageData(0, 0, l, h).data.buffer), fin = [], coul = [], n = p.length; let v = p[0];
  for (let i = 1; i < n; i++) if (p[i] !== v) { fin.push(i); coul.push(v); v = p[i]; }
  fin.push(n); coul.push(v); const L = { l, h, fin, coul }; plages.set(img, L); return L;
}
function recolorier(img, fn) {
  const { l, h, fin, coul } = lirePlages(img), S = new Uint32Array(l * h), vu = new Map();
  for (let k = 0, i = 0; k < fin.length; i = fin[k++]) {
    const v = coul[k]; let r = vu.get(v);
    if (r === undefined) { const a = PETIT ? [v & 255, (v >> 8) & 255, (v >> 16) & 255] : [v >>> 24, (v >> 16) & 255, (v >> 8) & 255], q = fn(...a); r = !q ? v : PETIT ? (((v >>> 24) << 24) | (q[2] << 16) | (q[1] << 8) | q[0]) >>> 0 : ((q[0] << 24) | (q[1] << 16) | (q[2] << 8) | (v & 255)) >>> 0; vu.set(v, r); }
    S.fill(r, i, fin[k]);
  }
  const c = document.createElement('canvas'); c.width = l; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(S.buffer), l, h), 0, 0); return c;
}

// Retexture une copie avec une fonction pixel (r,g,b) -> [r,g,b]. Les textures produites sont partagées par clé.
export function retexturer(objet, cle, fn) {
  objet.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const nouv = mats.map((m) => {
      if (!m.map || !m.map.image) return m;
      const k = cle + '|' + m.map.uuid + '|' + m.name;
      if (!texCache.has(k)) {
        const kt = cle + '|' + m.map.uuid;
        if (texCache.has(kt)) { const m2 = m.clone(); m2.map = texCache.get(kt); m2.userData.adouci = true; matiere(m2, m.userData.matiere); if (m2.emissiveMap) materiauxFenetres.add(m2); texCache.set(k, m2); return m2; }
        const img = m.map.image;
        const c = recolorier(img, fn);
        const t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace; t.flipY = m.map.flipY; t.anisotropy = 4;
        t.magFilter = m.map.magFilter; t.minFilter = m.map.minFilter; t.wrapS = m.map.wrapS; t.wrapT = m.map.wrapT;
        texCache.set(kt, t);
        const m2 = m.clone(); m2.map = t; m2.userData.adouci = true; matiere(m2, m.userData.matiere); if (m2.emissiveMap) materiauxFenetres.add(m2);
        texCache.set(k, m2);
      }
      return texCache.get(k);
    });
    o.material = Array.isArray(o.material) ? nouv : nouv[0];
  });
}

// Fonction pixel qui remplace des couleurs de palette proches (« de ») par d'autres (« vers »), en gardant le dégradé.
export function fonctionPalette(regles, tolerance = 26) {
  const rs = regles.map((r) => ({ de: hex(r.de), vers: hex(r.vers) }));
  return (R, G, B) => {
    for (const r of rs) {
      const d = Math.abs(R - r.de[0]) + Math.abs(G - r.de[1]) + Math.abs(B - r.de[2]);
      if (d <= tolerance) return [clamp(R + r.vers[0] - r.de[0]), clamp(G + r.vers[1] - r.de[1]), clamp(B + r.vers[2] - r.de[2])];
    }
    return null;
  };
}
export function hex(h) { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function clamp(v) { return Math.max(0, Math.min(255, Math.round(v))); }

