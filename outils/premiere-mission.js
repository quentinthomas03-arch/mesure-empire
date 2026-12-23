// Joue le tutoriel jusqu'à la première facture en touchant ce que le doigt montre. Console en local :
//   const m = await import('/outils/premiere-mission.js'); await m.jouer() → feuilles vues (nombre de pages), étapes, erreurs
export async function jouer(secondes = 55) {
  Storage.prototype.setItem = () => {}; const w = (ms) => new Promise((r) => setTimeout(r, ms)), vus = {}, err = [], etapes = new Set(); addEventListener('error', (e) => err.push(e.message));
  const tap = (b) => { const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, t = document.elementFromPoint(x, y); if (!t || !(b === t || b.contains(t))) return false; const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, isPrimary: true, pointerId: 1, button: 0 }; for (const [C, n] of [[PointerEvent, 'pointerdown'], [PointerEvent, 'pointerup'], [MouseEvent, 'click']]) t.dispatchEvent(new C(n, o)); return true; };
  __options.rapide = true; const fin = performance.now() + secondes * 1000; let coince = 0;
  while (performance.now() < fin && __jeu.tutoriel) {
    const F = document.querySelector('.feuille.ouverte'), M = document.querySelector('.modale-fond.vu'), P = __ui.pages; etapes.add((__jeu.prochaineAction() || {}).etape);
    if (F && !M) { const t = F.querySelector('.f-titre').textContent; vus[t] = Math.max(vus[t] || 1, P.coupes.length); }
    const b = M ? [...M.querySelectorAll('.b-jaune'), ...M.querySelectorAll('button')].find((x) => !x.disabled && x.offsetParent) : F ? [...F.querySelectorAll('.b-jaune')].find((x) => !x.disabled && x.offsetParent) : document.querySelector('.bulle.action, .bulle.or') || document.querySelector('.avance:not(.cache)');
    if (b) { if (F && !M && P.ailleurs(b)) tap(P.ap); else if (!tap(b)) coince++; } await w(300);
  }
  __options.rapide = false; return { finTuto: !__jeu.tutoriel, missions: __jeu.e.stats.missions, vus, etapes: [...etapes], coince, err };
}
