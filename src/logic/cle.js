// 1.8 : la mission clé. Une par visite : le joueur choisit comment la jouer. Toutes les autres partent seules. Règles : reglages.missionCle.
export const Cle = {
  // La première mission signée pendant une visite est réservée au joueur (sauf un métier qui demande deux techniciens).
  reserverCle(a) {
    const K = this.R.missionCle, V = this.e.visite; if (!K || this.absence || !this.tempsReel() || !this.elanActif() || !V || V.clos || V.cle || this.e.stats.missions < K.apresMissions) return false;
    if ((this.metierDe(a).techniciensParMission || 1) > 1 || this.e.equipe.length < 2 || a.lot || a.contrat) return false;
    V.cle = a.id; a.cle = true; this.emettre('missionCle', a); return true;
  },
  cleEnAttente(a) { return !!(a && a.cle && !a.approche && a.etape === 'aPlanifier' && !this.absence && this.elanActif()); },
  // Ignorée jusqu'à la fin de la visite : elle redevient une mission comme les autres et part seule.
  libererCle() {
    for (const a of this.e.affaires) if (a.cle && !a.approche && a.etape === 'aPlanifier' && !this.cleEnAttente(a)) { a.cle = false; if (this.planningAuto() && !this.techDeFile(a.id)) this.planifierAuto(a); }
  },
  // Les trois façons de jouer la mission, chacune avec le technicien qui s'y prête le mieux.
  approches(a) {
    const K = this.R.missionCle.approches, m = this.metierDe(a).id, L = this.techniciensLibres().filter((t) => this.habilite(t, m)).map((t) => ({ t, p: this.apercuMission(a, t) })); if (!L.length) return [];
    const frais = (x) => (x.p.fatigueHaute ? 1 : 0), tri = (f) => [...L].sort((x, y) => frais(x) - frais(y) || f(x, y))[0], debutants = L.filter((x) => x.t.etoiles < 5);
    const choix = { rapide: tri((x, y) => x.p.duree - y.p.duree), prime: tri((x, y) => y.p.prime - x.p.prime || y.t.etoiles - x.t.etoiles), apprendre: debutants.sort((x, y) => x.t.etoiles - y.t.etoiles || frais(x) - frais(y) || (y.t.xp || 0) - (x.t.xp || 0))[0] };
    return K.filter((k) => choix[k.id]).map((k) => { const { t, p } = choix[k.id]; return { ...k, tech: t, duree: p.duree * (k.duree || 1), gain: p.prime + (k.prime ? Math.round(a.prix * k.prime / 10) * 10 : 0), etoile: t.etoiles < 5 && (t.xp || 0) + (k.xp || 1) >= this.missionsPourEtoile(t) }; });
  },
  jouerCle(id, approche) {
    const a = this.affaire(id), x = a && this.cleEnAttente(a) && this.approches(a).find((k) => k.id === approche); if (!x) return false;
    a.approche = x.id; // la nuit, elle part à l'ouverture, avec la même approche
    return this.lancerMission(id, x.tech.id) || this.mettreEnFile(id, x.tech.id);
  },
  // Appliqué au départ de la mission, que ce soit tout de suite ou à l'ouverture.
  appliquerApproche(a) {
    const k = a.approche && this.R.missionCle.approches.find((x) => x.id === a.approche); if (!k) return;
    if (k.duree) a.duree *= k.duree; if (k.prime) { const p = Math.round((a.prix - (a.prime || 0)) * k.prime / 10) * 10; a.prime = (a.prime || 0) + p; a.prix += p; }
  },
  xpApproche(a) { const k = a.approche && this.R.missionCle.approches.find((x) => x.id === a.approche); return (k && k.xp) || 1; }
};
