// 1.7 : aménagements de la ville. Contenu et chiffres : data/amenagements.json. Sauvegarde : e.amenagements = { id: niveau }.
export const Amenagements = {
  amenagementsE() { return this.e.amenagements || (this.e.amenagements = {}); },
  amenagement(id) { return ((this.D.amenagements || {}).liste || []).find((a) => a.id === id); },
  niveauAm(id) { return this.amenagementsE()[id] || 0; },
  prixAm(id) { return (this.D.amenagements.prix || [])[this.niveauAm(id)]; },
  amenagementsOuverts() { return !!this.D.amenagements && !this.tutoriel && this.e.stats.missions >= this.D.amenagements.missionsMin; },
  revenuAm(n) { return n ? this.D.amenagements.revenu[n - 1] : 0; },
  amenager(id) {
    const a = this.amenagement(id), n = this.niveauAm(id), prix = a && this.prixAm(id);
    if (!a || !this.amenagementsOuverts() || this.absence || prix == null || this.e.argent < prix) return false;
    this.depenser(prix, a.nom); this.amenagementsE()[id] = n + 1; this.emettre('amenagement', { id, niveau: n + 1 }); return true;
  },
  revenuAmenagements() { return Object.values(this.amenagementsE()).reduce((s, n) => s + (this.revenuAm(n) || 0), 0); }
};
