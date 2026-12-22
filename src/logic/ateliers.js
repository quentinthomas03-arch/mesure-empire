// 1.4 : « Entre chez le client ». Contenu et chiffres : data/ateliers.json. Se tromper n'enlève rien : c'est un bonus, jamais une punition.
export const Ateliers = {
  themeAtelier(c) {
    const D = this.D.ateliers; if (!D || !c) return null; if (D.metiers[c.metier]) return D.metiers[c.metier];
    if (c.metier !== 'vlep') return null; const k = Object.keys(D.agents).find((x) => String(c.agent || '').includes(x)); return k ? D.agents[k] : null;
  },
  atelier() { const A = this.e.atelier; return A && (A.etat === 'pret' || A.etat === 'ouvert') ? A : null; },
  majAtelier(dt) {
    const D = this.D.ateliers, A = this.e.atelier; if (!D || this.tutoriel) return;
    if (this.atelier()) {
      const a = this.affaire(A.affaire); if (!a || a.etape !== 'mission') A.etat = 'passe';
      else if (A.etat === 'ouvert') { if (this.absence) A.etat = 'passe'; else if (a.fin != null) a.fin += dt; } // le temps attend le joueur
      return;
    }
    if (this.absence || this.e.scene) return; const R = D.regles, C = this.coup && this.coup();
    for (const a of this.e.affaires) {
      if (a.etape !== 'mission' || a.atelierVu || a.fin == null || (C && C.affaire === a.id) || this.e.t - a.debutMission < R.debutMin || a.fin - this.e.t < R.resteMin) continue;
      const c = this.client(a.client), th = this.themeAtelier(c); if (!th || !c.batiment) continue; a.atelierVu = true;
      if (this.e.atelier && this.hasard() >= R.chance) continue; // la première fois, on entre toujours
      const P = D.themes[th].personnes.map((p) => p.id), mel = (L) => { for (let i = L.length - 1; i > 0; i--) { const k = Math.floor(this.hasard() * (i + 1)); [L[i], L[k]] = [L[k], L[i]]; } return L; };
      const bons = mel(D.themes[th].personnes.filter((p) => p.note === 2).map((p) => p.id)), reste = mel(P.filter((x) => x !== bons[0] && !bons.slice(1).includes(x)));
      this.e.atelier = { affaire: a.id, theme: th, gens: mel([bons[0], ...reste.slice(0, 2)]), etat: 'pret' }; this.emettre('atelierPret', a); return;
    }
  },
  ouvrirAtelier() { const A = this.atelier(); if (A) A.etat = 'ouvert'; return A; },
  quitterAtelier() { const A = this.atelier(); if (A) A.etat = 'pret'; },
  equiperAtelier(id) {
    const A = this.atelier(), D = this.D.ateliers, p = A && A.gens.includes(id) && D.themes[A.theme].personnes.find((x) => x.id === id), a = A && this.affaire(A.affaire); if (!p || !a) return null;
    const gain = Math.round(a.prix * D.regles.bonus[p.note] / 10) * 10; a.prix += gain; a.atelier = p.note; A.etat = 'fait'; A.note = p.note;
    const S = this.e.stats; S.ateliers = (S.ateliers || 0) + 1; if (p.note === 2) S.ateliersBons = (S.ateliersBons || 0) + 1;
    const b = D.themes[A.theme].personnes.find((x) => x.note === 2 && A.gens.includes(x.id)); this.emettre('atelier', { affaire: a, note: p.note }); return { note: p.note, gain, personne: p, meilleur: b };
  },
  risqueAtelier(a) { const D = this.D.ateliers; return D && a.atelier != null ? D.regles.risque[a.atelier] : 1; }
};
