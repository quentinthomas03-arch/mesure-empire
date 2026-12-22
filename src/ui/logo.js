// 1.4 : logo de la société. Une forme, un symbole, deux couleurs : le même dessin sert à l'écran (SVG) et dans la ville (canvas).
// Les formes, symboles et couleurs proposés sont dans data/reglages.json (logo). Repère : carré de 100 × 100.
const MOTS_VIDES = /^(les?|la|l|des?|du|d|et|aux?|à|en)$/i;
export function initiales(nom) {
  const m = String(nom || '').split(/[\s'’\-.&]+/).filter((x) => x && !MOTS_VIDES.test(x));
  return ((m.length ? m : [String(nom || '?')]).slice(0, 2).map((x) => x[0]).join('') || '?').toUpperCase();
}
const trouver = (l, id) => (l || []).find((x) => x.id === id) || (l || [])[0] || {};
const echap = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function svgLogo(L, logo, nom, cls = '') {
  const F = trouver(L.formes, logo.forme), M = trouver(L.motifs, logo.motif), k = F.motif || 1, dy = F.dy || 0;
  const t = initiales(nom);
  const motif = M.initiales
    ? `<text x="50" y="51" text-anchor="middle" dominant-baseline="central" font-family="Nunito, sans-serif" font-weight="900" font-size="${t.length > 1 ? 40 : 54}">${echap(t)}</text>`
    : (M.plein ? `<path d="${M.plein}" fill-rule="evenodd"/>` : '') + (M.trait ? `<path d="${M.trait}" fill="none" stroke="${logo.encre}" stroke-width="${M.ep || 7}" stroke-linecap="round" stroke-linejoin="round"/>` : '');
  return `<svg class="logo-societe ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${F.trace}" fill="${logo.fond}"/><g fill="${logo.encre}" transform="translate(50 ${50 + dy}) scale(${k}) translate(-50 -50)">${motif}</g></svg>`;
}

// Dessine le logo dans un canvas, dans un carré de côté t dont le coin est en (x, y). bord : liseré clair pour le détacher du fond.
export function dessinerLogo(c, L, logo, nom, x, y, t, bord) {
  const F = trouver(L.formes, logo.forme), M = trouver(L.motifs, logo.motif), k = F.motif || 1, dy = F.dy || 0;
  c.save(); c.translate(x, y); c.scale(t / 100, t / 100);
  const forme = new Path2D(F.trace);
  if (bord) { c.strokeStyle = bord; c.lineWidth = 12; c.lineJoin = 'round'; c.stroke(forme); }
  c.fillStyle = logo.fond; c.fill(forme);
  c.translate(50, 50 + dy); c.scale(k, k); c.translate(-50, -50); c.fillStyle = c.strokeStyle = logo.encre;
  if (M.initiales) { const i = initiales(nom); c.font = `900 ${i.length > 1 ? 40 : 54}px Nunito, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i, 50, 53); }
  if (M.plein) c.fill(new Path2D(M.plein), 'evenodd');
  if (M.trait) { c.lineWidth = M.ep || 7; c.lineCap = c.lineJoin = 'round'; c.stroke(new Path2D(M.trait)); }
  c.restore();
}
