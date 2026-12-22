// Mesure une toute première ouverture : le jeu est lancé dans un cadre, avec des shaders inédits (la carte graphique n'a rien en mémoire).
// Console en local, depuis une page légère (ex. http://localhost:8765/data/ville.json) :
//   const m = await import('/outils/premiere-ouverture.js'); await m.mesurer() → étapes en ms
export async function mesurer(froid = true, page = '/?nouvelle') {
  const cadre = document.createElement('iframe'); cadre.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#fff'; const graine = Math.floor(Math.random() * 1e6) + 7; let n = 0, shaders = 0, compil = 0;
  const avant = (w) => { w.Storage.prototype.setItem = () => {}; if (!froid) return; const P = w.WebGL2RenderingContext.prototype, src = P.shaderSource, lien = P.linkProgram;
    P.shaderSource = function (s, t) { shaders++; const k = `${graine}.${++n}`, i = t.lastIndexOf('}'); const f = /gl_FragColor|pc_fragColor|out highp vec4/.test(t) && !/gl_Position/.test(t); return src.call(this, s, f ? t.slice(0, i) + `\nif (gl_FragCoord.x < -${k}) discard;\n}` : t.slice(0, i) + `\nif (gl_Position.w < -${k}) gl_Position.x += ${k};\n}`); };
    P.linkProgram = function (p) { const a = performance.now(), r = lien.call(this, p); compil += performance.now() - a; return r; }; };
  document.body.appendChild(cadre); let vu = null; const t0 = performance.now(); cadre.src = page + '&f=' + graine;
  const suivi = setInterval(() => { try { const w = cadre.contentWindow; if (w && w.location.pathname !== 'blank' && w !== vu && w.document.documentElement && w.WebGL2RenderingContext && w.location.href !== 'about:blank' && !w.__pret) { w.__pret = 1; avant(w); } } catch { /* pas encore */ } }, 1);
  let w; for (;;) { await new Promise((r) => setTimeout(r, 20)); w = cadre.contentWindow; if (performance.now() - t0 > 60000 || (w.performance.getEntriesByName && w.performance.getEntriesByName('jeu-pret').length)) break; } clearInterval(suivi);
  const etapes = {}; for (const m of w.performance.getEntriesByType('mark')) etapes[m.name.replace('etape ', '')] = Math.round(m.startTime);
  let pire = 0, deb = w.performance.now(), prec = deb; await new Promise((r) => { const f = () => { const t = w.performance.now(); pire = Math.max(pire, t - prec); prec = t; if (t - deb > 5000) r(); else w.requestAnimationFrame(f); }; w.requestAnimationFrame(f); });
  const M = w.__moteur, res = { etapes, shaders, programmes: M && M.renderer.info.programs.length, compil: Math.round(compil), pireImageApres: Math.round(pire) }; cadre.remove(); return res;
}
