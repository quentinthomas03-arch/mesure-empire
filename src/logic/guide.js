// 1.5 : le bandeau de Gérard. « Que faire maintenant, et dans quel ordre ? » Textes et pauses : data/guide.json.

const MANQUES = { vehicule: 'vehicule', pompes: 'pompe', kit: 'kit_rejets' };

export const Guide = {
  // Tout ce qu'il y a à faire, du plus pressé au plus lointain : [{ id, cle, v, … }]. Le dernier est toujours « attendre ».
  guideListe() {
    if (this.tutoriel) return []; const e = this.e, R = this.R, A = this.affairesActives(), L = [], nom = (a) => (this.client(a.client) || {}).nom || '';
    const plus = (id, x = {}) => L.push({ id, cle: id + (x.affaire ? ':' + x.affaire.id : x.sur ? ':' + x.sur : ''), v: {}, ...x }), sur = (id, a) => plus(id, { affaire: a, v: { nom: nom(a) } });
    // 1. Ce qui bloque ou qui passe vite.
    if (e.scene) plus('scene'); if (this.coup()) plus('coup');
    // 2. La vie des missions, en partant de la fin : l'argent d'abord, puis ce qui le fera venir.
    for (const a of A) if (a.etape === 'aEncaisser') sur('encaisser', a);
    for (const a of A) if (a.etape === 'rapport') sur('rapport', a);
    for (const a of A) if (this.posePossible(a)) sur('pose', a);
    for (const a of A) if (a.etape === 'aPlanifier' && !this.manque(a) && !this.techDeFile(a.id)) sur(this.cleEnAttente(a) ? 'cle' : 'planifier', a);
    const D = this.demandes(); if (D.length > 1) plus('demandes', { v: { n: D.length } }); else if (D.length) sur('appel', D[0]);
    if (this.atelier()) plus('atelier');
    const ao = this.aoActuel(); if (ao && ao.etat === 'resultat') plus('aoResultat'); else if (ao && ao.etat === 'ouvert') plus('ao');
    if (this.offresCadre().length && this.cadresActifs().length < this.cadresMax()) plus('cadres');
    // 3. Les primes gagnées.
    const pas = this.premierPas(), but = this.butVisite(), defi = this.defisDuJour().find((x) => x.fait && !x.recupere), obj = this.objectifsVisibles().find((o) => o.fini), sem = this.etatSemaine();
    if (pas && pas.fait) plus('prime', { prime: 'pas', sur: 'pas', v: { nom: pas.texte } }); if (but && but.fait && !but.clos && !but.pris) plus('prime', { prime: 'but', sur: 'but', v: { but } });
    if (defi) plus('prime', { prime: 'defi', cible: defi.id, sur: defi.id, v: { nom: defi.texte } }); if (obj) plus('prime', { prime: 'obj', cible: obj.id, sur: obj.id, v: { nom: obj.texte } });
    if (sem && sem.fait && !sem.recupere) plus('prime', { prime: 'semaine', sur: 'semaine', v: { nom: sem.nom } });
    // 4. Ce qui freine l'agence.
    // 1.10 : Gérard ne réclame que ce qui peut se faire tout de suite. Sinon il se tait, plutôt que de répéter.
    const d = this.diagnostic(), frein = d && !['rapports', 'demandes', 'fluide', 'clients', 'moral'].includes(d.id) ? d.id : null;
    if (frein && this.freinFaisable(frein)) {
      const objet = MANQUES[frein], prix = objet ? (R.equipement[objet] || {}).prix : frein === 'local' ? (R.locaux[this.localSuivant()] || {}).prix : 0;
      if (!(prix > e.argent)) plus(frein, objet ? { poste: 'materiel#' + objet } : frein === 'local' ? { poste: 'local' } : {});
    }
    if (this.seuilBulleAgence() > 0 && e.caisseAgence >= this.seuilBulleAgence()) plus('caisse');
    if (d && d.id === 'moral' && this.moralFaisable()) plus('moral'); // 1.6.1 : plus de rappel « améliorer » ni « démarcher »
    // 5. Les premiers pas, puis ce qui se passe en ville.
    if (pas && !pas.fait) { if (pas.stat === 'poussieres' && this.poussieresE().libres[0]) plus('pasPoussiere', { sur: pas.id }); else if (pas.stat === 'equipe' && !frein) plus(this.placesLibres() > 0 ? 'pasEquipe' : 'local', this.placesLibres() > 0 ? {} : { poste: 'local' }); else if (pas.stat === 'meubles') plus('pasDeco'); }
    const inv = this.invitation() || (this.mondeActif() && this.poussieresE().libres[0] ? { type: 'poussiere', id: this.poussieresE().libres[0].id } : null); if (inv && !(inv.type === 'poussiere' && L.some((x) => x.id === 'pasPoussiere'))) plus('invit', { invit: inv, sur: inv.type });
    // 6. Grandir, une fois le menu correspondant ouvert.
    const G = this.menuOuvert('perso') && ((R.gerants || {}).liste || []).find((x) => !this.aGerant(x.id) && e.stats.missions >= this.missionsMinGerant(x) && e.argent >= 3 * (x.salaireMensuel || 0)); if (G) plus('gerant', { sur: G.id, v: { prenom: G.prenom } });
    const q = ((this.D.ville || {}).quartiers || []).find((x) => this.quartierOuvrable(x.id) && x.prix <= e.argent); if (q) plus('quartier', { sur: q.id, v: { nom: q.nom } });
    const c = this.prochainCoffre(); if (c && e.argent >= c.prix && e.derniereAbsencePerdu > 0) plus('coffre');
    const r = (this.D.regions.regions || []).find((x) => this.etatRegion(x.id) === 'possible'); if (r) plus('region', { sur: r.id, v: { nom: r.nom } });
    plus('attendre'); return this.equipePleine() ? L.filter((x) => !['local', 'pasEquipe', 'technicien', 'economiser'].includes(x.id)) : L;
  },
  // Une formation ne se propose que si personne n'a (ou ne prépare) le diplôme et que quelqu'un peut le passer maintenant.
  freinFaisable(frein) {
    if (frein !== 'habilitation') return true;
    return this.affairesActives().some((a) => {
      if (a.etape !== 'aPlanifier' || this.manque(a) !== 'habilitation') return false;
      const m = this.metierDe(a).id;
      return !this.e.equipe.some((t) => this.aDiplome(t, m) || t.diplomeEnCours === m) && this.e.equipe.some((t) => this.peutDiplomer(t, m));
    });
  },
  moralFaisable() { return this.attentions('equipe').some((x) => this.attentionDispo(x.id) <= 0 && this.e.argent >= x.prix) || this.etatTache('cafe').etat === 'dispo'; },
  // Les prochaines choses à faire, sans celles que le joueur a repoussées.
  guide() {
    const h = this.horloge(), T = this._guideTard || (this._guideTard = {}); return this.guideListe().filter((x) => !(T[x.cle] > h));
  },
  guidePlusTard(g) { const K = this.D.guide.pas[g.id]; if (g.id === 'attendre') return false; (this._guideTard || (this._guideTard = {}))[g.cle] = this.horloge() + (K.pause || 15) * 60000; return true; }
};
