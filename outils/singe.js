// Joueur automatique : touche l'écran là où un doigt toucherait vraiment (l'élément du dessus), au hasard.
// Dans la console du jeu en local : const s = await import('/outils/singe.js'); await s.jouer(50, 7) → erreurs, blocages, boutons couverts.
// N'enregistre rien : la sauvegarde est coupée pendant l'essai.
export async function jouer(secondes = 50, graine = 7, rapide = true) {
  Storage.prototype.setItem = () => {}; window.confirm = () => false; if (navigator.share) navigator.share = async () => {}; window.open = () => null;
  let g = graine; const h = () => (g = (g * 16807) % 2147483647) / 2147483647, w = (ms) => new Promise((r) => setTimeout(r, ms));
  const err = [], blocages = [], couverts = new Set(), ecrans = {}; const f1 = (e) => err.push(e.message + ' ' + (e.filename || '').split('/').pop() + ':' + e.lineno), f2 = (e) => err.push('promesse : ' + ((e.reason && e.reason.stack) || e.reason).toString().slice(0, 260));
  addEventListener('error', f1); addEventListener('unhandledrejection', f2); __options.rapide = rapide;
  const tap = (x, y) => { const t = document.elementFromPoint(x, y); if (!t) return null; const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, pointerType: 'touch', button: 0, buttons: 1 }; t.dispatchEvent(new PointerEvent('pointerdown', o)); t.dispatchEvent(new PointerEvent('pointerup', { ...o, buttons: 0 })); t.dispatchEvent(new MouseEvent('click', o)); return t; };
  const visible = (b) => { const r = b.getBoundingClientRect(); if (r.width < 8 || r.height < 8 || b.disabled) return null; for (let p = b; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if (+c.opacity < 0.2 || c.visibility === 'hidden' || c.display === 'none') return null; } const x = r.x + r.width / 2, y = r.y + r.height / 2; return x > 0 && y > 0 && x < innerWidth && y < innerHeight ? [x, y] : null; };
  const interdits = /b-reco|b-import|b-export|b-partager|b-installer|passer-tuto|b-logo/; let calme = 0, sig = '', depuis = performance.now(), taps = 0; const fin = performance.now() + secondes * 1000;
  while (performance.now() < fin) {
    const L = [...document.querySelectorAll('button, [role=button], .bulle, input[type=range]')].map((b) => [b, visible(b)]).filter(([b, p]) => p && !interdits.test(b.className));
    const libres = L.filter(([b, [x, y]]) => { const t = document.elementFromPoint(x, y); return t && (b === t || b.contains(t)); });
    const dessus = !!document.querySelector(".modale-fond.vu, .recit, .feuille.ouverte, .photo-ui, .deco-bas") || performance.now() < fin - secondes * 1000 + 1500 || calme-- > 0; if (document.querySelector(".modale-fond.vu, .feuille.ouverte")) calme = 6;
    if (!dessus) for (const [b, [x, y]] of L) if (!libres.some(([c]) => c === b)) { const t = document.elementFromPoint(x, y); couverts.add((b.className || b.tagName) + ' ← ' + (t && (t.className.baseVal ?? t.className) || t && t.tagName)); }
    const s = [document.querySelector('.modale-fond.vu')?.textContent.slice(0, 80), document.querySelector('.feuille.ouverte')?.textContent.slice(0, 60), libres.length, __jeu.e.stats.missions, Math.round(__jeu.e.argent)].join('|');
    if (s !== sig) { sig = s; depuis = performance.now(); } else if (performance.now() - depuis > 7000) { blocages.push(s); depuis = performance.now() + 5000; }
    const titre = document.querySelector('.modale-fond.vu .m-titre, .modale-fond.vu b, .feuille.ouverte .f-tete b, .feuille.ouverte h3')?.textContent; if (titre) ecrans[titre.slice(0, 40)] = (ecrans[titre.slice(0, 40)] || 0) + 1;
    const jaunes = libres.filter(([b]) => /b-jaune|gu-aller|gu-ici|gu-menu/.test(b.className)), choix = jaunes.length && h() < 0.7 ? jaunes : libres;
    if (choix.length && h() < 0.92) { const [, [x, y]] = choix[Math.floor(h() * choix.length)]; tap(x, y); } else tap(20 + h() * (innerWidth - 40), 120 + h() * (innerHeight - 240));
    taps++; await w(110);
  }
  removeEventListener('error', f1); removeEventListener('unhandledrejection', f2); __options.rapide = false;
  return { taps, missions: __jeu.e.stats.missions, argent: Math.round(__jeu.e.argent), err: [...new Set(err)], blocages, couverts: [...couverts], ecrans };
}
