// Un débutant qui ne fait que suivre Gérard : bandeau → menu → ligne qui brille → bouton vert. Console du jeu en local :
//   const g = await import('/outils/suivre-guide.js'); await g.suivre(60) → pas suivis, blocages (même pas, rien ne change), erreurs
export async function suivre(secondes = 60) {
  Storage.prototype.setItem = () => {}; const w = (ms) => new Promise((r) => setTimeout(r, ms)), J = window.__jeu, U = window.__ui, $ = (s) => document.querySelector(s), pas = [], bloque = [], err = [], f = (e) => err.push(e.message), f2 = (e) => err.push(String(e.reason && e.reason.stack || e.reason).slice(0, 200));
  addEventListener('error', f); addEventListener('unhandledrejection', f2);
  const tap = (b) => { const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); if (!t || !(b === t || b.contains(t))) return false; const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, isPrimary: true, pointerId: 1, button: 0 }; for (const [C, n] of [[PointerEvent, 'pointerdown'], [PointerEvent, 'pointerup'], [MouseEvent, 'click']]) t.dispatchEvent(new C(n, o)); return true; };
  const voir = (sel, racine = document) => [...racine.querySelectorAll(sel)].find((b) => !b.disabled && b.getBoundingClientRect().height > 8);
  __options.rapide = true; const fin = performance.now() + secondes * 1000; let cle = '', n = 0;
  while (performance.now() < fin) {
    await w(450); const M = $('.modale-fond.vu'), F = $('.feuille.ouverte'), R = $('.recit');
    if (R) { const b = voir('button', R); if (b) tap(b); else tap(R); continue; }
    if (M) { const b = voir('.b-jaune, .cap-choix, .sc-choix button, .b-ligne', M) || voir('button', M); if (b) tap(b); continue; }
    if (U.modeOuvert()) { await w(900); const b = voir('.b-jaune, .de-ok'); if (b && n++ < 2) tap(b); else U.quitterMode(); continue; }
    if (F) { const ici = voir('.gu-ici', F), v = ici || voir('.f-pied .b-jaune', F) || voir('.b-oui, [data-oui]', F); if (v && n++ < 6) { if (U.pages && U.pages.ailleurs(v)) tap(U.pages.ap); else tap(v); await w(500); } else U.fermerFeuille(); continue; }
    const g = U.guideCourant(), b = $('.gu-aller'); if (!g || !b) continue;
    if (g.id === 'attendre') { if (pas[pas.length - 1] !== '… attendre') pas.push('… attendre'); continue; }
    const etat = g.cle + '|' + J.e.stats.missions + '|' + Math.round(J.e.argent / 50); if (etat === cle) { bloque.push(g.cle); J.guidePlusTard(g); } cle = etat; pas.push(g.cle); n = 0; tap(b); await w(500);
  }
  __options.rapide = false; removeEventListener('error', f); removeEventListener('unhandledrejection', f2); return { missions: J.e.stats.missions, argent: Math.round(J.e.argent), equipe: J.e.equipe.length, pas, bloque, err: [...new Set(err)] };
}
