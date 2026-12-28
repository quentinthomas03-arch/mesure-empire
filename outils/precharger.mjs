// Écrit dans index.html la liste des fichiers à demander tout de suite (modules et données).
// Sans elle, le navigateur les découvre en huit vagues successives : plusieurs secondes perdues à la première ouverture.
// node outils/precharger.mjs — à relancer quand un module ou un fichier de données est ajouté (un test le vérifie).
import fs from 'fs';
import path from 'path';
import { FICHIERS } from '../src/data.js';
const R = new URL('../', import.meta.url), lire = (f) => fs.readFileSync(new URL(f, R), 'utf8');
export function modules() {
  const vus = new Set(), file = ['src/main.js'];
  while (file.length) {
    const f = file.shift(); if (vus.has(f)) continue; vus.add(f);
    for (const [, x] of lire(f).matchAll(/(?:^|[;}/])\s*(?:import|export)\b[^;]*?from\s*['"]([^'"]+)['"]/gm)) file.push(x === 'three' ? 'vendor/three/three.module.min.js' : x.startsWith('three/addons/') ? 'vendor/three/addons/' + x.slice(13) : path.posix.join(path.posix.dirname(f), x));
  }
  return [...vus];
}
export function bloc() {
  return `<!-- précharge : écrit par outils/precharger.mjs -->
${modules().map((f) => `  <link rel="modulepreload" href="${f}">`).join('\n')}
  <script>
    window.__donnees = {}; for (const f of ${JSON.stringify(FICHIERS)}) { const p = fetch('data/' + f + '.json', { cache: 'no-cache' }); p.catch(() => {}); __donnees[f] = p; }
    __donnees.VERSION = fetch('VERSION', { cache: 'no-cache' }); __donnees.VERSION.catch(() => {});
  </script>
  <!-- fin précharge -->`;
}
// Tout ce qu'une version doit garder sur l'appareil (assets/, vendor/ et icons/ ont leur propre cache).
export function horsLigne() {
  const L = ['./', 'VERSION', 'manifest.webmanifest'], voir = (d) => { for (const x of fs.readdirSync(new URL(d, R), { withFileTypes: true })) x.isDirectory() ? voir(d + x.name + '/') : L.push(d + x.name); };
  voir('src/'); voir('data/'); return L.slice(0, 3).concat(L.slice(3).sort());
}
export function sw() {
  return lire('sw.js').replace(/const VERSION = '[^']*';/, `const VERSION = '${lire('VERSION').trim()}';`).replace(/const FICHIERS = \[[^\]]*\];/, () => `const FICHIERS = ${JSON.stringify(horsLigne())};`);
}
if (process.argv[1] && process.argv[1].endsWith('precharger.mjs')) {
  let s = lire('index.html').replace(/\r\n/g, '\n').replace(/<!-- précharge[\s\S]*?<!-- fin précharge -->/, '@@'); if (!s.includes('@@')) s = s.replace('</head>', '  @@\n</head>');
  fs.writeFileSync(new URL('index.html', R), s.replace('@@', () => bloc())); console.log('index.html à jour,', modules().length, 'modules');
  fs.writeFileSync(new URL('sw.js', R), sw()); console.log('sw.js à jour,', horsLigne().length, 'fichiers');
}
