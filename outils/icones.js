// Génère les icônes de l'appli (PNG) sans dépendance : node outils/icones.js
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function chunk(type, data) {
  const t = Buffer.from(type), len = Buffer.alloc(4), c = Buffer.alloc(4);
  len.writeUInt32BE(data.length); c.writeUInt32BE(crc(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, c]);
}
function png(n, pixel) {
  const raw = Buffer.alloc(n * (n * 4 + 1));
  for (let y = 0; y < n; y++) {
    raw[y * (n * 4 + 1)] = 0;
    for (let x = 0; x < n; x++) {
      // suréchantillonnage 4×4 pour des bords lisses
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) { const p = pixel((x + (sx + 0.5) / 4) / n, (y + (sy + 0.5) / 4) / n); r += p[0]; g += p[1]; b += p[2]; }
      const o = y * (n * 4 + 1) + 1 + x * 4;
      raw[o] = r / 16; raw[o + 1] = g / 16; raw[o + 2] = b / 16; raw[o + 3] = 255;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(n, 0); ihdr.writeUInt32BE(n, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

// Lettre M en polygone (coordonnées 0-1), dessinée avec un trait épais arrondi.
const M = [[0.27, 0.74], [0.27, 0.32], [0.48, 0.56], [0.69, 0.32], [0.69, 0.74]];
function distSeg(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay; const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const surM = (x, y, dy = 0) => { for (let i = 1; i < M.length; i++) if (distSeg(x, y - dy, M[i - 1], M[i]) < 0.075) return true; return false; };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

function pixel(x, y) {
  let c = mix([90, 160, 255], [36, 104, 216], y);                                   // dégradé bleu
  const e = ((x - 0.5) / 0.7) ** 2 + ((y - 0.1) / 0.32) ** 2; if (e < 1) c = mix(c, [255, 255, 255], 0.16); // reflet
  const dp = Math.hypot(x - 0.77, y - 0.77);
  if (dp < 0.13) c = dp < 0.085 ? [232, 168, 0] : [255, 201, 60];                       // pièce
  if (surM(x, y, 0.03)) c = [26, 82, 176];                                             // ombre du M
  if (surM(x, y)) c = [255, 255, 255];
  return c;
}

mkdirSync(new URL('../icons/', import.meta.url), { recursive: true });
for (const n of [180, 192, 512]) writeFileSync(new URL(`../icons/icon-${n}.png`, import.meta.url), png(n, pixel));
console.log('icônes écrites');
