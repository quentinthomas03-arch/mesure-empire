// 1.10 : la tour du siège et les transports. Contenu : data/empire.json. Sauvegarde : e.tour (étages), e.flotte (palier).
export const Empire = {
  etagesTour() { return Math.min(this.e.tour || 0, this.D.empire ? this.D.empire.tour.etages.length : 0); },
  palierFlotte() { return Math.min(this.e.flotte || 0, this.D.empire ? this.D.empire.transports.length : 0); },
  prochainEtage() { return this.D.empire && this.D.empire.tour.etages[this.etagesTour()]; },
  prochainTransport() { return this.D.empire && this.D.empire.transports[this.palierFlotte()]; },
  empireOuvert() { return !!this.D.empire && !this.tutoriel && this.e.stats.missions >= this.D.empire.tour.etages[0].missionsMin; },
  peutGrandir(x) { return !!x && this.empireOuvert() && !this.absence && this.e.stats.missions >= x.missionsMin && this.e.argent >= x.prix; },
  batirEtage() {
    const x = this.prochainEtage(); if (!this.peutGrandir(x)) return false;
    this.depenser(x.prix, x.nom); this.e.tour = this.etagesTour() + 1; this.emettre('empire', { quoi: 'tour' }); return true;
  },
  acheterTransport() {
    const x = this.prochainTransport(); if (!this.peutGrandir(x)) return false;
    this.depenser(x.prix, x.nom); this.e.flotte = this.palierFlotte() + 1; this.emettre('empire', { quoi: 'flotte' }); return true;
  },
  revenuTour() { return this.D.empire ? this.D.empire.tour.etages.slice(0, this.etagesTour()).reduce((s, x) => s + x.revenu, 0) : 0; },
  facteurFlotte() { const n = this.palierFlotte(); return n ? 1 - this.D.empire.transports[n - 1].gain : 1; }
};
