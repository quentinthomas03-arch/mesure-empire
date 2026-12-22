// Sert le jeu comme une connexion lente : débit partagé, délai par demande, fichiers compressés comme en ligne.
// node outils/serveur-lent.mjs [port] [kbit/s] [délai ms] [dossier] — seulement sur cet ordinateur.
import http from 'http';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
const [port = 8766, kbit = 1600, rtt = 150] = process.argv.slice(2, 5).map(Number), R = path.resolve(process.argv[5] || path.join(import.meta.dirname, '..'));
const TYPES = { html: 'text/html', js: 'text/javascript', json: 'application/json', css: 'text/css', webp: 'image/webp', png: 'image/png', glb: 'model/gltf-binary', webmanifest: 'application/manifest+json', woff2: 'font/woff2' };
const file = []; const PAS = 20, parPas = kbit * 1000 / 8 * PAS / 1000; let reste = 0;
setInterval(() => { reste = Math.min(parPas * 2, reste + parPas); while (reste > 0 && file.length) { const x = file.shift(), n = Math.min(1400, x.b.length - x.i); x.r.write(x.b.subarray(x.i, x.i + n)); x.i += n; reste -= n; if (x.i >= x.b.length) x.r.end(); else file.push(x); } }, PAS);
http.createServer((q, r) => setTimeout(() => {
  let f = path.join(R, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f !== R && !f.startsWith(R + path.sep)) { r.writeHead(403); return r.end(); }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const ext = path.extname(f).slice(1), zip = !/webp|png|woff2/.test(ext), b = zip ? zlib.gzipSync(fs.readFileSync(f)) : fs.readFileSync(f);
  r.writeHead(200, { 'Content-Type': TYPES[ext] || 'text/plain', 'Cache-Control': 'max-age=600', ...(zip ? { 'Content-Encoding': 'gzip' } : {}) }); file.push({ r, b, i: 0 });
}, rtt)).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port} à ${kbit} kbit/s, ${rtt} ms`));
