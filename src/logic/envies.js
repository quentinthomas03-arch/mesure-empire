// 1.7 : le client dit quel rapport il veut, avec ses mots. Tomber juste fait monter une série qui paie de plus en plus. Contenu : data/envies.json.
const hacher = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

export const Envies = {
  // L'envie d'un client est fixée une fois pour toutes par affaire : rouvrir la feuille ne la change pas.
  envieDe(a) {
    const E = this.D.envies; if (a.envie) return a.envie;
    let x = hacher(`${this.e.graine || 1}:${a.id}:${a.client}`), style = E.sur;
    for (const [s, p] of Object.entries(E.poids[this.typeClient(this.client(a.client))])) { x -= p; if (x < 0) { style = s; break; } }
    const vus = this.e.enviesVues || (this.e.enviesVues = {}), n = vus[style] || 0; vus[style] = n + 1;
    return (a.envie = { style, i: n % E.phrases[style].length });
  },
  phraseEnvie(a) { const v = this.envieDe(a); return this.D.envies.phrases[v.style][v.i]; },
  // 2 : ce qu'il voulait, 1 : le choix sûr, 0 : raté. Un rapport écrit par un gérant suit le goût général du client.
  accordRapport(a, style) {
    if (a.auto) return this.accordStyle(this.typeClient(this.client(a.client)), style);
    return style === this.envieDe(a).style ? 2 : style === this.D.envies.sur ? 1 : 0;
  },
  serieRapports() { return this.e.serieRapports || 0; },
  primeSerie(n = this.serieRapports() + 1) { const P = this.D.envies.prime; return n > 0 ? P[Math.min(n, P.length) - 1] : 0; },
  // Au moment où le rapport part : la série bouge, la prime s'ajoute au prix.
  jugerEnvie(a) {
    if (a.auto || !this.juryActif()) return null;
    const k = this.accordRapport(a, a.style), avant = this.serieRapports(), n = k === 2 ? avant + 1 : k === 1 ? avant : 0;
    this.e.serieRapports = n; this.e.serieRecord = Math.max(this.e.serieRecord || 0, n);
    const prime = k === 2 ? Math.round(a.prix * this.primeSerie(n) / 10) * 10 : 0; a.prix += prime;
    return (a.verdict = { accord: k, avant, serie: n, prime, voulu: a.envie.style });
  }
};
