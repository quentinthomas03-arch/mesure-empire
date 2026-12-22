// 1.4 : « Construis ton quartier ». Contenu et chiffres : data/terrains.json.
// Un terrain construit devient un vrai bâtiment client : même chantier, mêmes appels, mêmes missions que les autres.
const ID = /^tr-(\w+)-(\w+)-(\w+)$/;

export const Terrains = {
  terrainsE() { return this.e.terrains || (this.e.terrains = {}); },
  terrainDef(id) { return ((this.D.terrains || {}).terrains || []).find((t) => t.id === id); },
  typeTerrain(id) { return ((this.D.terrains || {}).types || []).find((t) => t.id === id); },
  terrain(id) { return this.terrainsE()[id] || null; },
  terrainFini(id) { const t = this.terrain(id), ch = this.chantiersE()[id]; return !!t && (!ch || this.e.t >= ch.fin); },
  terrainOuvert() { return !!this.D.terrains && this.quartiersE().includes(this.D.terrains.quartier); },
  // Un nom inventé, jamais deux fois le même dans la ville.
  nomTerrain(type) { const pris = new Set(Object.values(this.terrainsE()).map((t) => t.nom)), L = type.noms.filter((n) => !pris.has(n)), P = L.length ? L : type.noms; return P[Math.floor(this.hasard() * P.length)]; },
  construireTerrain(id, typeId) {
    const def = this.terrainDef(id), type = this.typeTerrain(typeId);
    if (!def || !type || !this.terrainOuvert() || this.terrain(id) || this.absence || this.e.argent < type.prix) return false;
    this.depenser(type.prix, type.nom); this.terrainsE()[id] = { type: typeId, nom: this.nomTerrain(type) };
    this.chantiersE()[id] = { debut: this.e.t, fin: this.e.t + this.D.terrains.chantierSecondes };
    this.clientsTerrains(); this.emettre('terrain', { id, type: typeId }); return true;
  },
  terrainOccupe(id) { return this.affairesActives().some((a) => (ID.exec(a.client) || [])[1] === id); },
  rachatTerrain(id) { const t = this.terrain(id); return t ? Math.round(this.typeTerrain(t.type).prix * this.D.terrains.rachat / 100) * 100 : 0; },
  raserTerrain(id) {
    if (!this.terrain(id) || this.terrainOccupe(id)) return false;
    const g = this.rachatTerrain(id); this.e.argent += g; this.emettre('argent', { delta: g, motif: this.terrain(id).nom });
    delete this.terrainsE()[id]; delete this.chantiersE()[id];
    this.e.clientsFideles = (this.e.clientsFideles || []).filter((c) => (ID.exec(c.client) || [])[1] !== id);
    this.clientsTerrains(); this.emettre('terrain', { id }); return true;
  },
  // Les clients des terrains rejoignent la liste des clients de la ville (un par métier et par bâtiment).
  clientTerrain(id, typeId, metier) {
    const type = this.typeTerrain(typeId), c = type && type.clients.find((x) => x.metier === metier); if (!c) return null;
    const t = this.terrain(id); return { ...c, id: `tr-${id}-${typeId}-${metier}`, nom: t && t.type === typeId ? t.nom : type.nom, batiment: id, secteur: 'est', terrain: true };
  },
  clientsTerrains() {
    const C = this.D.clients; if (!this.D.terrains) return; C.clients = C.clients.filter((c) => !c.terrain);
    for (const [id, t] of Object.entries(this.terrainsE())) { const type = this.typeTerrain(t.type); if (type) for (const c of type.clients) C.clients.push(this.clientTerrain(id, t.type, c.metier)); }
  },
  // Une affaire ancienne peut citer un bâtiment rasé depuis : on retrouve quand même son client.
  clientRase(id) { const m = ID.exec(id || ''); return m && this.D.terrains ? this.clientTerrain(m[1], m[2], m[3]) : null; },
  // Un bâtiment tout neuf appelle en premier.
  clientNeuf(dispo, actifs) {
    for (const [id, t] of Object.entries(this.terrainsE())) if (t.fini && !t.appele) {
      const c = this.D.clients.clients.find((x) => x.batiment === id && dispo.has(x.metier) && !actifs.has(x.id)); t.appele = true; if (c) return c;
    }
    return null;
  },
  airQuartier(plus = 0) {
    const A = (this.D.terrains || {}).air; if (!A) return { n: 0, etat: 'moyen', prime: 0 };
    let n = plus; for (const [id, t] of Object.entries(this.terrainsE())) if (this.terrainFini(id)) n += (this.typeTerrain(t.type) || {}).air || 0;
    const etat = n >= A.bon ? 'bon' : n <= A.mauvais ? 'mauvais' : 'moyen'; return { n, etat, prime: A.primes[etat] };
  },
  primeTerrain(c) { return c && c.terrain ? 1 + this.airQuartier().prime : 1; },
  majTerrains() {
    for (const [id, t] of Object.entries(this.terrainsE())) if (!t.fini && this.terrainFini(id)) {
      const avant = this.airQuartier().etat; t.fini = true; const type = this.typeTerrain(t.type), r = type.reputation || 0;
      this.e.reputation = Math.max(0, Math.min(5, Math.round((this.e.reputation + (r > 0 ? r * this.freinReputation() : r)) * 1000) / 1000));
      this.emettre('terrainPret', { id, nom: t.nom, type, air: this.airQuartier(), avant });
    }
  }
};
