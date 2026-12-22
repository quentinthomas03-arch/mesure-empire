// Cherche les éléments invisibles qui avalent les clics. Console en local :
//   const f = await import('/outils/fantomes.js'); f.chercher() → liste (vide = tout va bien). À lancer après avoir ouvert puis fermé des écrans.
export function chercher(pas = 12) {
  const vus = new Map(), invisible = (e) => { for (let p = e; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if (+c.opacity < 0.05 || c.visibility === 'hidden') return p; } return null; };
  for (let x = pas / 2; x < innerWidth; x += pas) for (let y = pas / 2; y < innerHeight; y += pas) {
    const t = document.elementFromPoint(x, y), i = t && t !== document.body && t.tagName !== 'CANVAS' && invisible(t); if (i) { const k = `${t.tagName}.${t.className} dans ${i.className}`; vus.set(k, (vus.get(k) || 0) + 1); }
  }
  return [...vus].map(([k, n]) => `${k} (${n} points)`);
}
