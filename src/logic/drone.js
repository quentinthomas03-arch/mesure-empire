// 1.6 : le drone. Une fois par jour, on trace sa route de toit en toit ; il doit rentrer avec sa batterie. Contenu : data/drone.json.
const H = 3600000;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// Meilleure récolte possible avec ce rayon d'action (au plus sept toits : on essaie tout).
export function meilleureRoute(base, P, budget) {
  let best = { n: 0, route: [] };
  const aller = (pos, fait, d, n, route) => {
    if (n > best.n) best = { n, route: [...route] };
    P.forEach((p, i) => { if (fait & (1 << i)) return; const x = d + dist(pos, p.xy); if (x + dist(p.xy, base) <= budget + 1e-6) aller(p.xy, fait | (1 << i), x, n + p.v, [...route, i]); });
  };
  aller(base, 0, 0, 0, []); return best;
}
// Le tour le plus court qui passe par tous les toits.
export function tourComplet(base, P) {
  let best = Infinity; const aller = (pos, fait, d) => { if (d >= best) return; if (fait === (1 << P.length) - 1) { best = Math.min(best, d + dist(pos, base)); return; } P.forEach((p, i) => { if (!(fait & (1 << i))) aller(p.xy, fait | (1 << i), d + dist(pos, p.xy)); }); };
  aller(base, 0, 0); return best;
}
// Ce que ramène quelqu'un qui va toujours au plus proche : la bonne réponse doit faire mieux.
function auPlusProche(base, P, budget) {
  let pos = base, d = 0, n = 0; const R = new Set(P.keys());
  for (;;) { const i = [...R].sort((a, b) => dist(pos, P[a].xy) - dist(pos, P[b].xy))[0]; if (i == null) return n; const x = dist(pos, P[i].xy); if (d + x + dist(P[i].xy, base) > budget) return n; d += x; n += P[i].v; pos = P[i].xy; R.delete(i); }
}

export const Drone = {
  invit_drone() { const K = this.D.drone, A = this.e.drone, h = this.horloge(); if (!K || this.e.stats.missions < K.apresMissions) return null; return !A || A.etat === 'ouvert' || h >= A.prochain || A.prochain - h > K.heures * H ? { lieu: 'agence' } : null; },
  toit(id) { const b = this.D.ville.batiments.find((x) => x.id === id); return b ? [b.x, b.z] : null; },
  ouvrirDrone() {
    const K = this.D.drone, A = this.e.drone; if (A && A.etat === 'ouvert') return A;
    const ok = (A || {}).reussies || 0, n = Math.min(K.arrets.max, K.arrets.debut + Math.floor(ok / K.arrets.parReussites)), base = this.toit('agence'); let x = null;
    for (let essai = 0; essai < 40; essai++) {
      const T = [...K.toits], L = []; while (L.length < n) { const id = T.splice(Math.floor(this.hasard() * T.length), 1)[0]; L.push({ id, v: K.valeurs[Math.floor(this.hasard() * K.valeurs.length)], xy: this.toit(id) }); }
      const budget = tourComplet(base, L) * (K.autonomie[0] + this.hasard() * (K.autonomie[1] - K.autonomie[0])), best = meilleureRoute(base, L, budget);
      x = { arrets: L.map(({ id, v }) => ({ id, v })), budget, best: best.n }; if (best.n > 0 && best.route.length < n && auPlusProche(base, L, budget) < best.n) break;
    }
    this.e.drone = { ...x, etat: 'ouvert', route: [], reussies: ok, vols: (A || {}).vols || 0 }; this.noterInvit('drone'); return this.e.drone;
  },
  // Où en est la route : distance faite, retour compris, et ce que coûterait chaque toit restant (en part de batterie).
  etatDrone() {
    const A = this.e.drone, base = this.toit('agence'), P = A.route.map((i) => this.toit(A.arrets[i].id)); let d = 0, pos = base; for (const p of P) { d += dist(pos, p); pos = p; }
    const couts = A.arrets.map((a, i) => { const p = this.toit(a.id), c = dist(pos, p); return { i, cout: c / A.budget, fait: A.route.includes(i), ok: !A.route.includes(i) && d + c + dist(p, base) <= A.budget + 1e-6 }; });
    return { fait: d / A.budget, retour: dist(pos, base) / A.budget, n: A.route.reduce((s, i) => s + A.arrets[i].v, 0), couts, plein: !couts.some((c) => c.ok) };
  },
  ajouterToit(i) { const A = this.e.drone; if (!A || A.etat !== 'ouvert' || !this.etatDrone().couts[i]?.ok) return false; A.route.push(i); return true; },
  effacerToit() { const A = this.e.drone; if (!A || A.etat !== 'ouvert' || !A.route.length) return false; A.route.pop(); return true; },
  finirDrone() {
    const A = this.e.drone, K = this.D.drone; if (!A || A.etat !== 'ouvert' || !A.route.length) return null;
    const n = this.etatDrone().n, note = n >= A.best ? 2 : n >= A.best * K.bien ? 1 : 0, P = K.prime, plein = Math.min(P.max, P.base + P.parMission * this.e.stats.missions);
    const gain = Math.round(plein * (n / A.best) * (note === 2 ? P.parfait : 1) / 10) * 10;
    A.etat = 'fini'; A.prochain = this.horloge() + K.heures * H; A.vols++; if (note === 2) A.reussies++; this.noterInvit('drone');
    this.e.argent += gain; this.emettre('argent', { delta: gain, motif: K.ui.sur }); if (K.coeurs[note]) this.gagnerCoeurs(K.coeurs[note]);
    return { n, best: A.best, note, gain, coeurs: K.coeurs[note] };
  }
};
