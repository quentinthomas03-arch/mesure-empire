// 1.5 : le bandeau de Gérard, en haut de l'écran. Il dit quoi faire maintenant et t'y emmène ; « Plus tard » passe à la suite.
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
// Ce qu'il faut toucher une fois le bon menu ouvert.
const CIBLES = { technicien: '[data-emb], [data-canal]', pasEquipe: '[data-emb], [data-canal]', habilitation: '[data-dip]', moral: '[data-attention]', gerant: '[data-ger]', coffre: '[data-coffre]', clients: '[data-tab="demarcher"]', pasDeco: '[data-tab="style"]', demandes: '[data-e="appel"] .b-petit', ao: '[data-ao]', aoResultat: '[data-ao]', cadres: '[data-cadres]', region: '.b-ouvrir-region' };

export const EcransGuide = {
  // Le pas du moment, texte et menu compris.
  guideCourant() {
    const j = this.jeu, D = this.D.guide; if (j.tutoriel || !D) return null; const h = Date.now(), L = j.guide().filter((x) => !(x.id === 'invit' && this._invitTard > h) && !(x.id === 'atelier' && this._atelierTard > h)), g = L[0]; if (!g) return null;
    const dire = (x, k) => { const v = { ...x.v }; if (v.but) v.nom = this.texteBut(v.but); return x.id === 'invit' && k === 'texte' ? D.invitations[x.invit.type] || D.pas.invit.texte : remplir(D.pas[x.id][k], v); };
    const m = g.prime === 'pas' ? null : D.pas[g.id].menu; return { ...g, texte: dire(g, 'texte'), menu: m && j.menuOuvert(m) ? m : null, suite: L[1] && L[1].id !== 'attendre' ? dire(L[1], 'court') : '' };
  },
  majGuide() {
    const s = this.suivi, D = this.D.guide.ui, x = this.guideCourant();
    this.rail.querySelectorAll('.carre').forEach((b) => b.classList.toggle('gu-menu', !!x && x.id !== 'attendre' && x.menu === b.dataset.k && !this.feuille.classList.contains('ouverte')));
    if (!x || this.feuille.classList.contains('ouverte') || this.modale.classList.contains('vu')) return void s.classList.add('cache');
    let bas = '';
    if (x.id === 'attendre') { const o = this.suiviObjectif(); if (o) x.texte = this.D.guide.pas.attendre.avancer; const d = this.jeu.prochaineDecision(); bas = (d != null ? `<small>${esc(remplir(this.jeu.enReel(d) < 3600 ? this.U.action.suite : this.U.action.prochaine, { h: this.quandCourt(d) }))}</small>` : '') + (o ? `<small>${esc(o.texte)}</small><span class="s-barre"><i style="width:${Math.round((o.k || 0) * 100)}%"></i></span>` : d == null ? `<small>${esc(D.seul)}</small>` : ''); }
    else bas = `<span class="gu-ou" data-k="${x.menu || 'ville'}">${esc(x.menu ? remplir(D.menu, { m: this.U.rail[x.menu] }) : D.ville)}</span>${x.k != null ? `<span class="s-barre"><i style="width:${Math.round(x.k * 100)}%"></i></span>` : x.suite ? `<small>${esc(remplir(D.ensuite, { t: x.suite }))}</small>` : ''}`;
    const html = `<button class="gu-aller"><span class="gu-tete">${this.img('gerard', 'portrait')}</span><span class="s-col"><b>${esc(x.texte)}</b>${bas}</span><i class="gu-fleche">›</i></button>${x.id === 'attendre' ? '' : `<button class="gu-tard">${esc(D.tard)}</button>`}`;
    if (html !== this._suivi) {
      const neuf = this._guideCle !== x.cle; s.innerHTML = html; this._suivi = html; this._guideCle = x.cle; if (neuf) { s.classList.remove('neuf'); void s.offsetWidth; s.classList.add('neuf'); }
      s.querySelector('.gu-aller').onclick = () => this.allerGuide(); const t = s.querySelector('.gu-tard'); if (t) t.onclick = () => { const g = this.guideCourant(); if (g && this.jeu.guidePlusTard(g)) { this.montrerToast(D.note); this.majBulles(); this.majGuide(); } };
    }
    s.classList.toggle('pret', x.id === 'prime' || x.id === 'encaisser'); s.classList.remove('cache');
  },
  // Toucher Gérard ouvre le menu où ça se passe et montre la ligne : le joueur apprend le chemin et garde le choix.
  allerGuide() {
    const g = this.guideCourant(); if (!g) return; if (g.menu) return this.ouvrirMenu(g.menu);
    if (g.id === 'scene') return this.montrerScene(); if (g.id === 'coup') return this.montrerCoup(); if (g.id === 'atelier') return this.entrerAtelier(); if (g.id === 'caisse') return this.recolterAgence();
    if (g.id === 'invit') return this.ouvrirInvitation(g.invit); if (g.id === 'pasPoussiere') return this.toucherPas({ ecran: null }); if (g.id === 'prime') return this.prendrePrime(g); if (g.id === 'quartier') return this.ouvrirQuartier(g.sur);
    if (g.id === 'pasDeco') return this.ouvrirDeco(); if (g.id === 'region') return this.ouvrirRegions(); if (g.affaire) return this.agirSur(g.affaire); this.ouvrirAgence('equipe', true); if (CIBLES[g.id]) this.montrerDuDoigt(CIBLES[g.id]);
  },
  // Les menus du bas. Celui dont parle Gérard s'ouvre avec la bonne ligne qui brille.
  ouvrirMenu(k) {
    const g = this.guideCourant(), oui = g && g.menu === k && g.id !== 'attendre' ? g : null; let sel = oui && (CIBLES[oui.id] || (oui.affaire ? `[data-a="${oui.affaire.id}"] .b-petit` : oui.poste ? '[data-tab="ameliorer"]' : oui.prime === 'but' ? '[data-but]' : oui.prime === 'defi' ? `[data-defi="${oui.cible}"]` : oui.prime === 'obj' ? `[data-obj="${oui.cible}"]` : oui.prime === 'semaine' ? '.b-semaine' : null));
    this._posteVoulu = oui && oui.poste || null;
    if (k === 'missions') this.ouvrirMissions(oui ? 'liste' : undefined); else if (k === 'objectifs') this.ouvrirObjectifs(); else if (k === 'perso') this.toucherBatiment('agence', 'equipe'); else if (k === 'carte') this.ouvrirRegions(); else if (oui && oui.id === 'coffre') this.ouvrirAgence('ameliorer', true); else this.toucherBatiment('agence');
    this.marquerOnglet(k); if (sel) this.montrerDuDoigt(sel);
  },
  // La liste des missions montre aussi l'appel d'offres et les contrats réguliers : tout le travail est au même endroit.
  cleAussi() { const ao = this.jeu.tutoriel ? null : this.jeu.aoActuel(); return (ao ? ao.etat : '') + (this.jeu.tutoriel ? 0 : this.jeu.offresCadre().length); },
  missionsAussi(zone) {
    zone.innerHTML = ''; const j = this.jeu, U = this.D.guide.ui; if (j.tutoriel) return 0; const ao = j.aoActuel(), n = j.offresCadre().length;
    const ligne = (attr, icone, t, x, b, f) => { zone.insertAdjacentHTML('beforeend', `<div class="rangee aussi">${this.img(icone, 'mini')}<div class="large"><b>${esc(t)}</b><small>${esc(x)}</small></div><button class="b-petit" ${attr}>${esc(b)}</button></div>`); zone.lastElementChild.querySelector('button').onclick = f; };
    if (ao && (ao.etat === 'ouvert' || ao.etat === 'resultat')) ligne('data-ao', 'missions', U.ao.titre, U.ao[ao.etat], U.ao.voir, () => this.ouvrirAO());
    if (n) ligne('data-cadres', 'client', U.cadres.titre, remplir(U.cadres.texte, { n }), U.cadres.voir, () => this.ouvrirDemandes()); return zone.children.length;
  },
  // Où en est la mission : Devis, Mission, Rapport, Paiement.
  chaineMission(zone, k) { zone.insertAdjacentHTML('afterbegin', `<div class="gu-chaine">${this.D.guide.ui.chaine.map((t, i) => `<i class="${i < k ? 'fait' : i === k ? 'ici' : ''}">${esc(t)}</i>`).join('')}</div>`); },
  // « Conseillé » : seulement pendant les premières missions, ensuite le joueur sait choisir.
  conseille() { return !this.jeu.tutoriel && this.jeu.e.stats.missions < this.D.guide.conseilsJusqua && !(this.jeu.e.reseau || []).length; },
  marquerConseil(el) { if (el) { el.classList.add('conseil'); el.dataset.conseil = this.D.guide.ui.conseille; } },
  prendrePrime(g) {
    const j = this.jeu; if (g.prime === 'pas') return this.toucherPas({ pret: true }); if (g.prime === 'semaine') return this.ouvrirObjectifs();
    const n = g.prime === 'but' ? this.prendreBut(this.suivi) : g.prime === 'defi' ? j.recupererDefi(g.cible) : j.recupererObjectif(g.cible);
    if (n && g.prime !== 'but') { this.confettis(this.suivi); this.pluieDePieces(this.suivi, 8); this.flotter(`+${formatArgent(n)}`, 'gainvol'); this.montrerToast(this.U.suivi.bravo); } this.majBulles(); this.majGuide();
  },
  // La feuille s'ouvre à la bonne page, et le bon bouton brille quelques secondes (même si la liste se redessine).
  montrerDuDoigt(sel) {
    const t0 = performance.now(); let page = false, cherche = false; clearInterval(this._tDoigt);
    const pas = () => {
      const L = [...this.feuille.querySelectorAll(sel)], el = L.find((b) => !b.disabled) || L[0]; if (performance.now() - t0 > 9000 || !this.feuille.classList.contains('ouverte')) { clearInterval(this._tDoigt); for (const b of L) b.classList.remove('gu-ici'); return; }
      if (!el) { if (!cherche && this._versSel) { cherche = true; this._versSel(sel); } return; } if (!page && this.pages) { page = true; this.pages.vers(el); el.addEventListener('click', () => { clearInterval(this._tDoigt); }, { once: true }); } if (!el.classList.contains('gu-ici')) el.classList.add('gu-ici');
    };
    this._tDoigt = setInterval(pas, 200); pas();
  }
};
