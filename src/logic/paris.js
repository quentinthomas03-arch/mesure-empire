// 1.6 : ouvrir une région devient un choix : un pari (règle spéciale) et une valise (ce qu'on emmène). Contenu : data/paris.json.
const JOUR = 86400000;

export const Paris = {
  pariDef(id = (this.e.pari || {}).id) { return ((this.D.paris || {}).paris || []).find((p) => p.id === id) || null; },
  effetPari() { const p = this.pariDef(); return p && p.effet; },
  // Un pari peut limiter l'équipe.
  equipeMax() { const p = this.pariDef(); return (p && p.equipeMax) || Infinity; },
  equipePleine() { return this.e.equipe.length >= this.equipeMax(); },
  // Trois paris, toujours les mêmes pour une région donnée : fermer et rouvrir l'écran ne change rien.
  parisProposes(region) {
    const L = [...this.D.paris.paris], deja = (this.e.medailles || []).map((m) => m.pari); if (this.e.pari) deja.push(this.e.pari.id);
    let g = 17 + (this.e.reseau || []).length * 7919; for (const c of region) g = (g * 31 + c.charCodeAt(0)) % 100003;
    for (let i = L.length - 1; i > 0; i--) { g = (g * 16807 + 11) % 100003; const k = g % (i + 1); [L[i], L[k]] = [L[k], L[i]]; }
    return L.sort((a, b) => deja.filter((x) => x === a.id).length - deja.filter((x) => x === b.id).length).slice(0, this.D.paris.tirage);
  },

  // ---------- La valise ----------
  brasDroit() { return this.e.equipe.filter((t) => !t.joueur && !t.interim && !t.renfort).sort((a, b) => b.etoiles - a.etoiles)[0] || null; },
  budgetValise(r) { return Math.max(0, Math.floor(this.e.argent - this.prixRegion(r))); },
  objetsValise(r) {
    const t = this.brasDroit(), P = this.prixRegion(r);
    return this.D.paris.valise.objets.filter((o) => o.id !== 'technicien' || t).map((o) => ({ ...o, prix: Math.round(P * o.part / 100) * 100, v: t ? { p: t.prenom, n: t.etoiles } : {} }));
  },
  valiseValide(r, ids) { const L = this.objetsValise(r).filter((o) => ids.includes(o.id)); return L.length === new Set(ids).size && L.length === ids.length && L.length <= this.D.paris.valise.places && L.reduce((s, o) => s + o.prix, 0) <= this.budgetValise(r); },
  remplirValise(n, r, ids) {
    for (const o of this.objetsValise(r).filter((x) => ids.includes(x.id))) {
      if (o.id === 'technicien') n.equipe.push({ ...JSON.parse(JSON.stringify(this.brasDroit())) });
      if (o.vehicules) n.vehicules += o.vehicules; if (o.pompes) n.pompes += o.pompes;
      if (o.reputation) n.reputation = Math.max(n.reputation, o.reputation);
      if (o.etoiles) for (const k of Object.keys(n.pieces)) n.pieces[k] = Math.max(n.pieces[k], o.etoiles);
      if (o.parts) { const P = n.parts, qui = Object.keys(P).filter((k) => k !== 'bleus').sort((a, b) => P[b] - P[a])[0], d = Math.min(o.parts, P[qui]); P.bleus += d; P[qui] -= d; }
    }
  },

  // ---------- La médaille : au rachat des Jaunes ----------
  majPari() {
    const e = this.e, A = e.pari; if (!A || A.medaille || !e.drapeaux.jaunes_absorbes) return;
    const jours = Math.max(0, (this.horloge() - A.debut) / JOUR), m = this.D.paris.medailles.find((x) => x.jours == null || jours <= x.jours);
    A.medaille = m.id; A.jours = Math.max(1, Math.ceil(jours)); A.aPrendre = true; (e.medailles || (e.medailles = [])).push({ region: e.region, pari: A.id, m: m.id });
  },
  primeMedaille() { const A = this.e.pari, m = A && this.D.paris.medailles.find((x) => x.id === A.medaille), r = this.D.regions.regions.find((x) => this.etatRegion(x.id) !== 'ouverte'); return m ? Math.round((r ? this.prixRegion(r) : 50000) * m.part / 100) * 100 : 0; },
  prendreMedaille() {
    const A = this.e.pari; if (!A || !A.aPrendre) return null; const g = this.primeMedaille(), m = this.D.paris.medailles.find((x) => x.id === A.medaille); A.aPrendre = false;
    this.e.argent += g; this.emettre('argent', { delta: g, motif: m.nom }); return { gain: g, medaille: m, jours: A.jours, pari: this.pariDef() };
  }
};
