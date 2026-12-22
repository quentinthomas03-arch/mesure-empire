// Outil de mesure (jamais chargé par le jeu) : temps de préparation réel de chaque programme graphique.
// Le navigateur garde les programmes déjà vus : on change une constante pour mesurer un premier lancement.
// Dans la console : (await import('/outils/mesure-shaders.js')).mesurer()
export function mesurer(max = 40) {
  const r = window.__moteur.renderer, gl0 = r.getContext(), gl = document.createElement('canvas').getContext('webgl2'); gl.getExtension('KHR_parallel_shader_compile');
  const L = r.info.programs.map((p) => ({ nom: (p.name || '') + ' ' + p.type + ' ' + String(p.cacheKey).split(',').filter((x) => /matiere/.test(x)).join(), v: gl0.getShaderSource(p.vertexShader), f: gl0.getShaderSource(p.fragmentShader) }));
  const res = []; const t00 = performance.now();
  for (const p of L) {
    if ((performance.now() - t00) / 1000 > max) break;
    const k = (Math.random() * 1e4 + 5e3).toFixed(4), f = p.f.replace(/void main\(\)\s*\{/, (m) => m + ` if (gl_FragCoord.x < -${k}) discard; `), t0 = performance.now(), pr = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, p.v], [gl.FRAGMENT_SHADER, f]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(pr, sh); }
    gl.linkProgram(pr); const ok = gl.getProgramParameter(pr, gl.LINK_STATUS); res.push([Math.round(performance.now() - t0), p.nom.trim(), ok]); gl.deleteProgram(pr);
  }
  return { programmes: L.length, mesures: res.length, total: res.reduce((a, x) => a + x[0], 0), detail: res.sort((a, b) => b[0] - a[0]).slice(0, 45).map((x) => x.join(' ')) };
}
