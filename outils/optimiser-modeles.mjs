// Usage (une fois, hors du jeu) : npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
//   puis node outils/optimiser-modeles.mjs assets/models   (les modèles déjà traités sont ignorés)
// Allège les modèles Kenney : sans tangentes (inutiles, pas de normal maps), animations non utilisées retirées,
// sommets quantifiés puis compressés (EXT_meshopt_compression). La texture reste partagée (Textures/colormap.png).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import fs from 'fs';
import path from 'path';

const dossier = process.argv[2];
const ANIMS = new Set(['idle', 'walk', 'sit', 'interact-left', 'interact-right', 'pick-up', 'holding-both', 'emote-yes', 'emote-no', 'static']);
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');

await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const fichiers = [];
const parcourir = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) parcourir(p); else if (f.endsWith('.glb')) fichiers.push(p); } };
parcourir(dossier);
let avant = 0, apres = 0;
for (const f of fichiers) {
  const brut = fs.readFileSync(f); avant += brut.length;
  const doc = await io.read(f);
  const root = doc.getRoot();
  if (root.listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) { apres += brut.length; continue; } // déjà fait
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) { const t = p.getAttribute('TANGENT'); if (t) { p.setAttribute('TANGENT', null); } }
  for (const a of root.listAnimations()) if (!ANIMS.has(a.getName())) a.dispose();
  const uris = new Map();
  for (const t of root.listTextures()) { uris.set(t, t.getURI()); t.setImage(PNG1).setMimeType('image/png'); }
  await doc.transform(dedup(), prune({ keepSolidTextures: true }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  let glb = Buffer.from(await io.writeBinary(doc));
  // Remettre la texture externe partagée à la place de l'image incorporée (1 pixel).
  const lj = glb.readUInt32LE(12); const json = JSON.parse(glb.slice(20, 20 + lj).toString('utf8').trim());
  const textures = root.listTextures();
  (json.images || []).forEach((im, i) => { const u = uris.get(textures[i]); if (u) { delete im.bufferView; delete im.mimeType; im.uri = u; } });
  let js = Buffer.from(JSON.stringify(json), 'utf8'); const pad = (4 - js.length % 4) % 4; js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
  const reste = glb.slice(20 + lj);
  const tete = Buffer.alloc(20); tete.writeUInt32LE(0x46546c67, 0); tete.writeUInt32LE(2, 4); tete.writeUInt32LE(20 + js.length + reste.length, 8); tete.writeUInt32LE(js.length, 12); tete.writeUInt32LE(0x4e4f534a, 16);
  glb = Buffer.concat([tete, js, reste]);
  fs.writeFileSync(f, glb); apres += glb.length;
}
console.log(fichiers.length, 'modèles', Math.round(avant / 1024), 'Ko ->', Math.round(apres / 1024), 'Ko');
