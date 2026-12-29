// Interface : pastilles du haut, colonne de droite, gros bouton, bulles 3D, feuilles du bas, fenêtres.
import { Pages, ajusterFenetre } from './pages.js';
import { picto } from './pictos.js';
import { Effets } from './effets.js';
import { EcransStyle } from './style.js';
import { EcransVisite } from './visite.js';
import { EcransVie } from './vie.js';
import { EcransMonde } from './monde.js';
import { EcransBureau } from './bureau.js';
import { EcransTerrains } from './terrains.js';
import { EcransEmpire } from './empire.js';
import { EcransAmenagements } from './amenagements.js';
import { EcransAteliers } from './ateliers.js';
import { EcransSurPlace } from './surplace.js';
import { EcransVoisins } from './voisins.js';
import { EcransGuide } from './guide.js';
import { EcransParis } from './paris.js';
import { EcransDrone } from './drone.js';
import { svgLogo } from './logo.js';
import * as THREE from 'three';
import { formatArgent, NOMS_SAISONS, prixDevis, chanceDevis, coutsMission, dureeTexte } from '../logic/regles.js';
import { exporterCode, importerCode } from '../logic/sauvegarde.js';

// Met à jour un bloc sans recréer ce qui n'a pas changé : un bouton touché pendant que les chiffres
// bougent reste le même élément, donc le toucher n'est jamais perdu.
const large = () => innerWidth >= 900 && innerWidth > innerHeight; // ordinateur : la feuille se range à droite
const remplacerDoux = (el, html) => {
  const t = document.createElement('template'); t.innerHTML = html;
  const accorder = (a, b) => {
    const ka = [...a.childNodes], kb = [...b.childNodes];
    if (ka.length !== kb.length) { a.replaceChildren(...kb); return; }
    for (let i = 0; i < ka.length; i++) {
      const x = ka[i], y = kb[i];
      if (x.nodeType !== y.nodeType || x.nodeName !== y.nodeName) { a.replaceChild(y, x); continue; }
      if (x.nodeType === 3) { if (x.nodeValue !== y.nodeValue) x.nodeValue = y.nodeValue; continue; }
      if (x.nodeType !== 1) continue;
      for (const at of [...x.attributes]) if (!y.hasAttribute(at.name)) x.removeAttribute(at.name);
      for (const at of [...y.attributes]) if (x.getAttribute(at.name) !== at.value) x.setAttribute(at.name, at.value);
      if (x.disabled !== y.disabled) x.disabled = y.disabled;
      if (x.nodeName === 'INPUT' && x.checked !== y.hasAttribute('checked')) x.checked = y.hasAttribute('checked');
      accorder(x, y);
    }
  };
  accorder(el, t.content);
};
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const SAISON_PICTO = { hiver: '❄️', printemps: '🌱', ete: '☀️', automne: '🍂' };
const ACTIONS = ['scene', 'ao', 'cadres', 'appel', 'aPlanifier', 'rapport', 'aEncaisser', 'pose', 'caisse', 'tache', 'objectif'];

// Argent dans la barre du haut : compact au-delà de 100 000 (« −158,3 k », « 2,45 M ») pour ne jamais déborder.
function argentCourt(n) {
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a < 100000) return formatArgent(n);
  if (a < 1e6) return s + (a / 1000).toFixed(1).replace('.', ',') + '\u00a0k';
  return s + (a / 1e6).toFixed(a < 1e7 ? 2 : 1).replace('.', ',') + '\u00a0M';
}
// Découpe une réplique en morceaux d'environ 110 caractères, sans couper une phrase.
function decouperReplique(t, max = 110) {
  if (t.length <= max * 1.25) return [t];
  const phrases = t.split(/(?<=[.!?…»])\s+/), out = [];
  for (const ph of phrases) { if (out.length && (out[out.length - 1] + ' ' + ph).length <= max) out[out.length - 1] += ' ' + ph; else out.push(ph); }
  return out;
}

function fondModale(racine) {
  const f = h('div', 'modale-fond'); racine.appendChild(f);
  new MutationObserver(() => ajusterFenetre(f)).observe(f, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); addEventListener('resize', () => ajusterFenetre(f));
  return f;
}

export class Interface {
  // Avant la ville : juste de quoi choisir son entreprise. L'interface complète reprend ensuite la même fenêtre (« modale »).
  static avantVille({ jeu, D, version, options }) {
    const ui = Object.create(Interface.prototype), racine = document.getElementById('ui');
    return Object.assign(ui, { jeu, D, T: D.textes, U: D.textes.ui, I: {}, version, options, racine, modale: fondModale(racine) });
  }
  constructor({ jeu, D, moteur, ville, icones, version, options, modale }) {
    this.jeu = jeu; this.D = D; this.T = D.textes; this.U = D.textes.ui; this.moteur = moteur; this.ville = ville; this.I = icones;
    this.version = version; this.options = options; this.modale = modale || null;
    this.ctrl = null; this.interieur = null; // branchés par main.js
    this.racine = document.getElementById('ui'); this.ancres = document.getElementById('ancres');
    this.bulles = new Map(); this.tapsVersion = 0; this.depuisMaj = 0;
    this.construire();
    this.preparerLexique();
    this.suivreDoigt();
    this.brancher();
    this.majHaut(true);
  }

  img(nom, cls = '') { return picto(nom, cls) || `<img class="ico ${cls}" src="${this.I[nom] || ''}" alt="">`; }

  // ---------- Construction ----------
  construire() {
    const R = this.racine;
    this.haut = h('div', 'haut');
    this.haut.innerHTML = `
      <div class="pastille p-argent" data-charges>${this.img('piece')}<div class="p-col"><span class="montant">0</span><span class="gain">+0${this.U.parMinute}</span></div></div>
      <div class="pastille p-date"><div class="p-col"><span class="jour"></span><span class="saison"></span></div></div>
      <div class="pastille p-rep">${this.img('etoile')}<span class="rep"></span></div>
      <button class="rond b-reglages" aria-label="${this.U.reglages.titre}">${this.img('reglages')}</button>`;
    R.appendChild(this.haut);

    // Jauge des parts de marché de la ville (fiche : une jauge aux couleurs des quatre camps).
    this.jauge = h('button', 'jauge-parts');
    this.jauge.innerHTML = `<span class="j-zone">${esc(this.U.parts.court)}</span><span class="j-barre"></span><span class="j-part"></span>`;
    this.elan = h('button', 'elan cache'); this.elan.onclick = () => this.ouvrirStats(); R.appendChild(this.elan);
    this.jauge.onclick = () => (this.jeu.offensive() ? this.ouvrirOffensive() : this.ouvrirParts());
    this.haut.querySelector('[data-charges]').onclick = () => this.ouvrirCharges();
    R.appendChild(this.jauge);
    // Suivi d'objectif permanent (1.2) : le prochain but toujours visible, la récompense se récupère d'un toucher.
    this.suivi = h('div', 'suivi cache'); R.appendChild(this.suivi);

    this.rail = h('div', 'rail');
    for (const k of ['missions', 'objectifs', 'perso', 'batiment', 'carte']) {
      const b = h('button', 'carre', `${this.img(k === 'objectifs' ? 'etoile' : k)}<span>${this.U.rail[k]}</span><i class="badge"></i>`);
      b.dataset.k = k; this.rail.appendChild(b);
    }
    this.boutonBoost = h('button', 'boost', `${this.img('piece')}<b>×2</b><i class="anneau"></i>`);
    if (this.D.reglages.boost.actif !== false) this.rail.appendChild(this.boutonBoost); // 1.0 : plus de boost à toucher
    R.appendChild(this.rail);

    this.bas = h('div', 'bas');
    this.gerard = h('div', 'gerard cache', `${this.img('gerard', 'portrait')}<div class="g-texte"><b>Gérard</b><span></span></div>`);
    this.bouton = h('button', 'avance cache', esc(this.U.action.accelerer)); // apprentissage seulement : faire avancer la montre
    this.bas.append(this.gerard, this.bouton);
    R.appendChild(this.bas);

    this.voile = h('div', 'voile'); R.appendChild(this.voile);
    this.feuille = h('div', 'feuille'); R.appendChild(this.feuille);
    this.modale = this.modale || fondModale(R); // déjà là (et parfois ouverte) au tout premier départ
    addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key]; if (!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && this.feuille.classList.contains('ouverte')) { if (k && this.pages) this.pages.aller(this.pages.n + k); else if (e.key === 'Escape') this.fermerFeuille(); } });
    // Loupe de la vue intérieure : la feuille se range, la caméra s'approche, on peut pincer pour zoomer.
    this.loupe = h('button', 'loupe cache', '<i>🔍</i> <span></span>'); R.appendChild(this.loupe);
    this.loupe.onclick = (ev) => { ev.stopPropagation(); this.basculerLoupe(); };
    this.construireVues();
    // Tutoriel : un doigt montre ce qu'il faut toucher, avec une courte consigne ; « Passer » à tout moment.
    this.doigt = h('div', 'doigt cache', '<i>👆</i><span></span>'); R.appendChild(this.doigt);
    this.passer = h('button', 'passer-tuto cache', esc(this.U.tuto.passer)); R.appendChild(this.passer);
    this.passer.onclick = () => { this.jeu.passerTutoriel(); this.doigt.classList.add('cache'); this.passer.classList.add('cache'); this.direGerard(this.U.tuto.passe, 5); this.majBulles(); };
    this.toast = h('div', 'toast'); R.appendChild(this.toast);
    this.volants = h('div', 'volants'); R.appendChild(this.volants);
    this.parole = h('div', 'parole'); this.ancres.appendChild(this.parole);
  }

  brancher() {
    this.haut.querySelector('.b-reglages').onclick = () => this.ouvrirReglages();
    this.rail.onclick = (ev) => {
      if (ev.target.closest('.boost')) return this.toucherBoost();
      const b = ev.target.closest('.carre'); if (!b) return;
      b.classList.remove('nouveau'); setTimeout(() => this.marquerOnglet(b.dataset.k), 0);
      this.ouvrirMenu(b.dataset.k);
    };
    this.bouton.onclick = () => { if (this.jeu.accelererTutoriel()) { this.direGerard(this.U.tuto.accelere, 5); this.majBulles(); } };
    this.voile.onclick = () => this.fermerFeuille();
    this.gerard.onclick = () => this.pageGerard();
    const j = this.jeu, G = new Proxy(this.T.gerard, { get: (o, k) => (j.e.metier === 'rejets' && o[k + 'Rejets']) || o[k] }); // réplique propre aux rejets si elle existe
    const peupler = () => this.interieur && this.interieur.peupler();
    j.on('appel', () => { this.direGerard(j.tutoriel ? G.premierAppel : G.appelSuivant); this.majBulles(); });
    j.on('devisEnvoye', () => this.direGerard(this.T.aide.attenteReponse, 4));
    j.on('elan', () => { if (!j.e.drapeaux.elanVu) { j.e.drapeaux.elanVu = true; this.direGerard(this.T.gerard.elan, 10, true); } });
    j.on('devisAccepte', (a) => {
      this.majBulles();
      if (a.cle) return this.direGerard(this.U.cle.annonce);
      if (j.planningAuto() && (j.techDeFile(a.id) || j.lancerMission(a.id))) return;
      const m = j.manque(a);
      this.direGerard(m ? remplir(G.bloque, { manque: this.U.manque[m] }) : G.devisAccepte);
    });
    j.on('devisRefuse', () => { this.direGerard(G.devisRefuse); this.majBulles(); });
    j.on('missionLancee', () => { this.direGerard(j.e.drapeaux.poseVue ? G.mission.split('.')[0] + '.' : G.mission, 7); j.e.drapeaux.poseVue = true; this.majBulles(); peupler(); });
    j.on('pose', () => this.majBulles());
    j.on('missionFinie', () => { this.direGerard(j.e.drapeaux.attenteLaboVue ? G.labo : G.attenteLabo, 7); j.e.drapeaux.attenteLaboVue = true; this.majBulles(); peupler(); });
    j.on('resultatsLabo', () => { this.direGerard(G.rapport); this.majBulles(); });
    j.on('redaction', () => this.majBulles());
    j.on('rapportEnvoye', ({ affaire, redacteur }) => { this.direGerard(affaire.conteste && redacteur && !redacteur.joueur ? remplir(G.rapportConteste, { prenom: redacteur.prenom }) : G.rapportEnvoye); this.majBulles(); this.montrerJury(affaire); });
    j.on('encaisse', () => { const D = j.e.drapeaux; if (!j.absence && !D.marcheVu && j.marcheActif()) { D.marcheVu = true; this.direGerard(this.T.gerard.marcheOuvert, 10, true); } });
    j.on('creditBas', () => { if (!j.absence) this.direGerard(this.T.gerard.creditBas, 9, true); });
    j.on('concours', () => { if (!j.absence) this.direGerard(this.T.gerard.concours, 6, true); });
    j.on('vise', (m) => { if (m) this.direGerard(remplir(this.T.gerard.vise, { metier: (this.D.metiers.metiers.find((x) => x.id === m) || {}).nom || m }), 5); });
    j.on('jalon', (x) => { const m = this.D.metiers.metiers.find((y) => y.id === x.metier); this.direGerard(remplir(this.T.gerard.jalon, { metier: m ? m.nom : x.metier, n: x.n }), 7); this.confettis(this.rail || document.body); });
    j.on('absorbe', (camp) => { if (camp === 'jaunes') setTimeout(() => this.direGerard(this.T.gerard.prestigeDispo, 9), 8000); });
    j.on('combo', (k) => setTimeout(() => { this.direGerard(remplir(this.T.gerard.combo, { nom: k.nom, texte: k.texte }), 9); this.confettis(this.rail || document.body); }, 2500));
    j.on('etoileVille', (x) => { this.direGerard(remplir(this.T.gerard.etoileVille, { ville: j.e.ville || '', a: 'à ', texte: x.texte.charAt(0).toLowerCase() + x.texte.slice(1) }), 8, true); this.confettis(this.rail || document.body); });
    j.on('semaine', (ev) => setTimeout(() => this.direGerard(remplir(this.T.gerard.semaine, { nom: ev.nom, texte: ev.texte, objectif: ev.objectifTexte.toLowerCase(), prime: formatArgent(ev.prime) }), 10, true), 4000));
    j.on('semaineFinie', () => { this.direGerard(this.T.gerard.semaineFinie, 7, true); this.confettis(this.rail || document.body); });
    j.on('offensive', ({ O, fin, g }) => {
      const camp = this.U.parts.camps[O.camp], T = this.T.gerard;
      if (!fin) this.direGerard(remplir(T.offensive, { camp, m: O.missions, min: this.duree(O.duree) }), 6, true);
      else if (fin === 'gagnee') { this.direGerard(remplir(T.offensiveGagnee, { camp, p: formatArgent(this.jeu.primeOffensive(O)) }), 6, true); this.confettis(); }
      else this.direGerard(remplir(T.offensivePerdue, { camp, g: (g || 0).toFixed(1).replace('.', ',') }), 6, true);
      this._jauge = null; this.majJauge();
    });
    j.on('fidelite', (f) => { const c = this.D.clients.clients.find((x) => x.id === f.client); if (c) this.direGerard(remplir(this.T.gerard.fidelite, { client: c.nom, n: f.etoiles, s: f.etoiles > 1 ? 's' : '', p: Math.round(f.palier.prix * 100) }), 7, true); });
    j.on('directionNouvelle', (x) => { this.direGerard(remplir(this.T.gerard.directionNouvelle, { c: formatArgent(x.cible) }), 7); });
    j.on('directionAtteint', (x) => { if (!j.absence) { this.direGerard(remplir(this.T.gerard.directionAtteint, { p: formatArgent(x.prime) }), 7, true); this.confettis(); } });
    j.on('directionRate', () => { if (!j.absence) this.direGerard(this.T.gerard.directionRate, 7); });
    j.on('entraide', (x) => { this.direGerard(remplir(x.ok ? this.T.gerard.entraideOk : this.T.gerard.entraideRate, { region: x.region, p: formatArgent(x.gain) }), 7, x.ok); if (x.ok) this.confettis(); });
    j.on('attention', (x) => { this.direGerard(remplir(this.T.gerard.attention, { nom: x.nom }), 5, true); this.confettis(); });
    j.on('flotte', (x) => { this.direGerard(remplir(this.T.gerard.flotte, { nom: x.marque }), 6, true); this.confettis(); });
    j.on('style', (x) => { if (x.prix) this.direGerard(remplir(this.T.gerard.style, { nom: x.nom }), 5, true); this.interieur && this.interieur.reconstruire(); });
    j.on('deco', (x) => { this.direGerard(remplir(this.T.gerard.deco, { nom: x.nom, n: j.reposMoral() }), 6, true); this.confettis(); this.interieur && this.interieur.reconstruire(); });
    const nomMetier = (m) => (this.D.metiers.metiers.find((x) => x.id === m) || {}).nom || m;
    j.on('diplomeDebut', ({ tech, metier }) => this.direGerard(remplir(this.T.gerard[tech.joueur ? 'diplomeDebutToi' : 'diplomeDebut'], { prenom: tech.prenom, metier: nomMetier(metier) }), 5));
    j.on('expert', ({ tech, metier }) => this.direGerard(remplir(this.T.gerard.expert, { prenom: tech.prenom, metier: nomMetier(metier) }), 6));
    j.on('diplome', ({ tech, metier }) => { this.direGerard(remplir(this.T.gerard[tech.joueur ? 'diplomeToi' : 'diplome'], { prenom: tech.prenom, metier: nomMetier(metier) }), 7, true); this.confettis(); this.feuilleMaj && this.feuilleMaj(true); });
    j.on('gerantForme', (x) => this.direGerard(remplir(this.T.gerard.gerantForme, { prenom: x.G.prenom, n: x.n }), 6));
    j.on('gerant', (G) => this.direGerard(remplir(this.T.gerard.gerant, { prenom: G.prenom, role: G.role }), 6));
    j.on('accreditation', (m) => { this.direGerard(remplir(G.accreditation, { nom: m.nom }), 6); });
    j.on('defiFait', (d) => { this.direGerard(remplir(G.defiFait, { texte: d.texte }), 6); this.majBulles(); });
    j.on('bilanJour', () => setTimeout(() => this.montrerBilan(), 400));
    j.on('saison', (m) => { const t = (G.saison || {})[m]; if (t) this.direGerard(t, 7); });
    j.on('prospection', (P) => this.direGerard(remplir(G.prospection, { nom: P.nom }), 4));
    j.on('interimArrive', (t) => this.direGerard(remplir(G.interimArrive, { prenom: t.prenom }), 5));
    j.on('cadreOffre', (o) => { if (!j.absence) this.direGerard(remplir(G.cadreOffre, { client: j.client(o.client).nom }), 6); });
    j.on('cadreRompu', (c) => { if (!j.absence) this.direGerard(remplir(G.cadreRompu, { client: j.client(c.client).nom }), 6); });
    j.on('cadreFini', (c) => { if (!j.absence) this.direGerard(remplir(G.cadreFini, { client: j.client(c.client).nom }), 6); });
    j.on('talentAChoisir', (t) => { if (j.absence || this._reponseOuverte || j.e.scene || this.modale.classList.contains('vu')) return; setTimeout(() => this.montrerTalent(t), 1200); });
    j.on('talent', ({ tech, talent }) => this.direGerard(remplir(tech.joueur ? G.talentToi : G.talent, { prenom: tech.prenom, talent: talent.nom.toLowerCase() }), 5));
    j.on('mobilier', (x) => this._surMobilier && this._surMobilier(x)); j.on('palierPiece', (x) => this.direGerard(remplir(G.palierPiece, { piece: x.piece.nom, n: x.etoiles, t: x.texte }), 6)); j.on('piece', () => this.feter('agence')); j.on('chantierFini', (d) => { if (d.batiment) this.feter(d.batiment, !!d.local); }); j.on('demenagement', () => this.feter('agence'));
    j.on('renfortArrive', (t) => this.direGerard(remplir(G.renfortArrive, { prenom: t.prenom, ville: t.renfort }), 6));
    j.on('interimPart', (t) => this.direGerard(remplir(G.interimPart, { prenom: t.prenom }), 4));
    j.on('decouvert', () => this.direGerard(G.decouvert, 8));
    j.on('panne', (p) => { this.direGerard(remplir(G.panne, p), 7); });
    j.on('clientFache', (c) => { if (c) this.direGerard(remplir(G.clientFache, { client: c.nom }), 8); });
    j.on('veutPartir', (t) => { this.direGerard(remplir(G.veutPartir, { prenom: t.prenom }), 6); });
    j.on('paiement', () => { this.direGerard(G.paiement); this.majBulles(); });
    j.on('encaisse', (d) => {
      if (d.premier) { this.options.apresPremier && setTimeout(this.options.apresPremier, 90000); this.direGerard(G.premierEncaisse, 9); if (j.R.temps.echelle) setTimeout(() => this.direGerard(G.tempsReel, 14, true), 9500); }
      else if (!j.absence && d.montant > 0) { this.montrerToast(remplir(this.U.virement, { c: j.client(d.affaire.client).nom, p: formatArgent(d.montant) })); this.paiementVisible(this.lieuAffaire(d.affaire), d.montant); }
      this.majBulles();
    });
    j.on('caisseAgence', () => { if (!j.e.drapeaux.caisseVue && !j.tutoriel) { j.e.drapeaux.caisseVue = true; this.direGerard(G.caisse, 7); } this.majBulles(); });
    j.on('tacheFinie', () => { if (!j.e.drapeaux.tacheVue) { j.e.drapeaux.tacheVue = true; this.direGerard(G.tache, 5); } this.majBulles(); });
    j.on('tacheLancee', () => this.majBulles());
    j.on('tacheRecoltee', (d) => { this.flotter(d.tache.texte, 'info'); this.majBulles(); });
    j.on('embauche', (r) => { this.direGerard(remplir(G.embauche, r), 7); peupler(); });
    j.on('embaucheAnnulee', () => { peupler(); this.majBulles(); });
    j.on('objectif', () => {});
    this.brancherTerrains(); j.on('atelierPret', () => this.majBulles());
    j.on('quartierDispo', (q) => { this.direGerard(remplir(G.quartierDispo, { nom: q.nom }), 8); this.majBulles(); });
    j.on('quartierOuvert', (q) => { this.ville.ouvrirQuartier(q.id, true); if (q.id !== this.D.terrains.quartier) this.direGerard(remplir(G.quartierOuvert, { nom: q.nom }), 7); this.confettis(); if (this.ville.emprise && q.plaque) this.survolerQuartier(q.plaque); this.majBulles(); });
    j.on('chantierFini', (d) => { this.direGerard(d.client ? remplir(G.chantierFini, { client: d.client.nom }) : G.chantierLocal, 7); this.majBulles(); });
    j.on('aoNouveau', (ao) => { const lot = j.lotAO(ao.lot); this.direGerard(remplir(G.aoNouveau, { client: j.client(lot.client).nom }), 8); this.majBulles(); });
    j.on('aoRate', () => { this.direGerard(G.aoRate, 6); this.majBulles(); });
    j.on('aoResultat', (ao) => { this.direGerard(ao.gagne ? G.aoGagne : remplir(G.aoPerdu, { camp: this.U.ao.camps[ao.classement[0].camp] }), 8); this.majBulles(); if (!this.modale.classList.contains('vu') && !j.e.scene) this.montrerResultatAO(); });
    j.on('contratRetard', ({ contrat }) => { this.direGerard(remplir(G.contratRetard, { client: contrat.national ? (j.groupeNational(contrat.national) || {}).nom : j.client(contrat.client).nom }), 8); });
    j.on('missionFinie', () => this.blague()); j.on('paiement', () => this.blague());
    j.on('nationalOffre', (x) => this.direGerard(remplir(G.nationalOffre, x), 8));
    j.on('nationalRefus', () => this.direGerard(G.nationalRefus, 6));
    j.on('nationalFini', (x) => { if (!j.absence) { this.direGerard(remplir(G.nationalFini, { groupe: x.groupe, p: formatArgent(x.prime) }), 8, true); this.confettis(); } });
    j.on('contratFini', (c) => { this.direGerard(remplir(G.contratFini, { client: j.client(c.client).nom }), 7); this.confettis(); });
    j.on('depart', (t) => { this.direGerard(remplir(G.depart, { prenom: t.prenom }), 7); });
    j.on('etoile', ({ tech, origine, salaire }) => { this.direGerard(origine === 'formation' ? remplir(G.formationFinie, { prenom: tech.prenom, n: tech.etoiles }) : remplir(tech.joueur ? G.etoileToi : G.etoile, { prenom: tech.prenom, n: tech.etoiles, salaire: formatArgent(salaire) }), 7); this.confettis(); this.montrerToast(`${tech.prenom} ${'★'.repeat(tech.etoiles)}`); });
    j.on('demenagement', () => { this.ville.appliquerLocal(j.e.local); this.direGerard(G.demenagement, 6); this.confettis(); this.montrerToast(j.localDef().nom + ' ✓'); if (this.interieur && this.interieur.id) this.interieur.reconstruire(); });
    j.on('contestation', (a) => this.direGerard(remplir(G.contestation, { client: j.client(a.client).nom }), 7));
    j.on('parts', (g) => { if (g > 0.05) setTimeout(() => this.flotter(remplir(this.U.parts.gain, { n: g.toFixed(1).replace('.', ',') }), 'info'), 900); this.jauge.classList.remove('pulse'); void this.jauge.offsetWidth; this.jauge.classList.add('pulse'); });
    j.on('premierLundi', () => setTimeout(() => this.direGerard(G.premierLundi, 7), 300));
    j.on('jaunesPrennent', (liste) => setTimeout(() => this.direGerard(remplir(G.jaunesPrennent, { clients: liste.map((a) => j.client(a.client).nom).join(' et ') }), 7), 1500));
    j.on('plusTard', (p) => { if (p.texte) this.direGerard(remplir(G.plusTard, { texte: p.texte }), 7); });
    j.on('scene', () => { if (this._reponseOuverte || j.absence) return; this.fermerFeuille(); this.montrerScene(); });
    j.on('trancheSansToi', (r) => { if (j.absence) return; if (this.modale.querySelector('.modale.scene')) this.modale.classList.remove('vu'); this.montrerToast(remplir(this.U.tranche.toast, { t: r.scene.titre })); this.majBulles(); });
    j.on('piece', (d) => { this.direGerard(remplir(G.piece, { nom: d.piece.nom, etoiles: d.etoiles }), 4); this.interieur && this.interieur.reconstruire(); this.feuilleMaj && this.feuilleMaj(true); });
    j.on('boost', () => this.direGerard(G.boost, 4));
    j.on('charges', () => {}); // prélevées en continu : visibles dans la pastille (net par minute)
    j.on('argent', (d) => { if (d.delta < 0) this.flotter(`−${formatArgent(-d.delta)}`, 'perte'); });
  }

  // ---------- Haut de l'écran ----------
  majHaut(force) {
    this.majElan();
    const e = this.jeu.e;
    const cible = e.argent;
    this.argentAffiche = force ? cible : (this.argentAffiche ?? cible) + (cible - (this.argentAffiche ?? cible)) * 0.15;
    if (Math.abs(cible - this.argentAffiche) < 1) this.argentAffiche = cible;
    const n = Math.round(this.argentAffiche);
    if (n !== this._n || force) { const mt = this.haut.querySelector('.montant'); mt.textContent = argentCourt(n); mt.classList.toggle('long', mt.textContent.length > 6); this._n = n; }
    const net = this.jeu.revenuParMinute() - (this.jeu.tutoriel ? 0 : this.jeu.chargesParMinute());
    const g = `${net >= 0 ? '+' : '−'}${formatArgent(Math.abs(net))}${this.U.parMinute}`;
    if (g !== this._g) { const el = this.haut.querySelector('.gain'); el.textContent = g; el.classList.toggle('negatif', net < 0); this._g = g; }
    const d = this.jeu.date();
    const jt = d.texte, picto = this.pictoMeteo() || SAISON_PICTO[d.saison], st = innerWidth < 400 ? `${picto} ${d.heureTexte}` : `${picto} ${NOMS_SAISONS[d.saison]} · ${d.heureTexte}`;
    if (jt !== this._jt) { this.haut.querySelector('.jour').textContent = jt; this._jt = jt; }
    if (st !== this._st) { this.haut.querySelector('.saison').innerHTML = st; this._st = st; }
    this.majJauge();
    const r = e.reputation.toFixed(1).replace('.', ',');
    if (r !== this._r) { this.haut.querySelector('.rep').textContent = r; this._r = r; }
    if (!force && cible - (this._cibleAvant ?? cible) >= 50) { const pa = this.haut.querySelector('.p-argent'); pa.classList.remove('gagne'); void pa.offsetWidth; pa.classList.add('gagne'); }
    this._cibleAvant = cible;
    this.majSuivi();
    { const now = performance.now(); if (now - (this._tMenus || 0) > 1000) { this._tMenus = now; this.majMenus(); if (this.verifierVisite()) this._tChap = now + 1500; } }
    this.verifierChapitre();
  }
  // Campagne (1.2) : un chapitre attend et l'écran est libre → on le joue.
  verifierChapitre() {
    const now = performance.now(); if (!this.recit || this.recit.actif || now - (this._tChap || 0) < 1000) return; this._tChap = now;
    const j = this.jeu;
    if (!this.ecranLibre()) return;
    if (j.e.jury && j.e.jury.remise && !j.e.scene) { this.montrerConcours(); return; }
    { const p = j.premierPas(); if (p && p.i === 0 && j.poussieresE().libres.length) return; } // d’abord la toute première poussière
    const ch = j.chapitreAJouer(); if (!ch) return;
    this.gerard.classList.add('cache'); this.doigt.classList.add('cache');
    this.recit.fini = (effets = []) => { this.majBulles(); { const t = effets.find(([k]) => k === 'trace'); if (t) { const p = this.ville.embellie.lieu(t[1].split('=')[0]); this.survoler(p, 1.7); setTimeout(() => this.ville.eclat(p, 4, true), 800); } } this.majHaut(); if (j.e.scene) setTimeout(() => this.montrerScene(), 400); else if (j.talentsEnAttente().length) setTimeout(() => this.montrerTalent(j.talentsEnAttente()[0]), 400); };
    if (ch.id === 'epilogue') { const f = this.recit.fini; this.recit.fini = (x) => { f(x); setTimeout(() => this.montrerBilanFinal(), 600); }; }
    this.recit.jouer(ch);
  }

  // Le but le plus avancé (premiers pas, but de visite, défi ou objectif) : Gérard le rappelle quand rien ne presse.
  suiviObjectif() {
    const j = this.jeu; { const p = this.suiviPas(); if (p) return p; }
    const b = j.butVisite(); if (b && !b.clos && !b.pris) return { texte: this.texteBut(b), k: b.valeur / b.n };
    const c = [...j.defisDuJour().filter((x) => !x.fait).map((x) => ({ texte: x.texte, k: Math.min(1, x.valeur / x.n) })), ...j.objectifsVisibles().map((x) => ({ texte: x.texte, k: Math.min(1, x.valeur / x.cible) }))];
    c.sort((p, q) => q.k - p.k); return c[0] || null;
  }
  majSuivi() { this.majGuide(); }

  majJauge() {
    const p = this.jeu.e.parts; if (!p) return;
    const O = this.jeu.offensive();
    this.jauge.classList.toggle('attaque', !!O);
    this.jauge.querySelector('.j-zone').textContent = O ? remplir(this.U.offensive.court, { n: O.fait, m: O.missions }) : this.U.parts.court;
    const cle = Object.values(p).map((x) => x.toFixed(1)).join('|');
    if (cle === this._jauge) return; this._jauge = cle;
    const C = this.D.reglages.parts.couleurs, ordre = ['bleus', 'jaunes', 'verts', 'rouges', 'independants'];
    this.jauge.querySelector('.j-barre').innerHTML = ordre.map((c) => `<i style="width:${p[c]}%;background:${C[c]}"></i>`).join('');
    this.jauge.querySelector('.j-part').textContent = `${Math.round(p.bleus)} %`;
  }
  ouvrirOffensive() {
    const O = this.jeu.offensive(); if (!O) return this.ouvrirParts();
    const U = this.U.offensive, camp = this.U.parts.camps[O.camp], C = this.D.reglages.parts.couleurs[O.camp];
    this.ouvrirFeuille({ icone: 'stats', titre: '⚔ ' + U.titre, corps: `<div class="carte-offensive" style="--camp:${C}"><b>${esc(O.titre)}</b><p>${esc(O.texte)}</p>
      <div class="rangee"><div class="large"><b>${esc(remplir(U.objectif, { m: O.missions }))}</b><div class="barre"><i style="width:${Math.round(O.fait / O.missions * 100)}%"></i></div><small>${O.fait} / ${O.missions} · ${esc(remplir(U.reste, { t: this.duree(O.reste) }))}</small></div></div>
      <p class="petit">✅ ${esc(remplir(U.gain, { g: String(O.gain).replace('.', ','), p: formatArgent(O.prime) }))}<br>❌ ${esc(remplir(U.perte, { camp, g: String(O.perte).replace('.', ',') }))}<br>⏸ ${esc(U.pause)}</p></div>` });
  }
  // Fiche de l'agence des Jaunes : où en est la conquête, comment avancer, et le rachat quand c'est possible.
  ouvrirJaunes() {
    const j = this.jeu, U = this.U.rachat, L = this.T.lieux.agence_jaunes, seuil = this.D.reglages.parts.seuilAbsorption;
    const corps = h('div');
    const pied = this.boutonJaune(U.bouton, () => { j.proposerRachat('jaunes'); });
    const maj = () => {
      const e = j.e, part = e.parts ? e.parts.jaunes : 100, rach = e.drapeaux.jaunes_absorbes;
      const depart = (e.partsDepart || {}).jaunes || this.D.reglages.parts.depart.jaunes;
      const k = rach ? 1 : Math.max(0, Math.min(1, (depart - part) / Math.max(1, depart - seuil)));
      remplacerDoux(corps, `<p class="texte">${esc(rach ? U.rachetes : L.texte)}</p>
        ${rach ? '' : `<div class="note-ao"><b>${esc(remplir(U.part, { part: Math.round(part), seuil }))}</b><div class="barre"><i style="width:${Math.round(k * 100)}%"></i></div><small>${esc(part < seuil ? U.pret : remplir(U.reste, { n: Math.ceil(part - seuil) }))}</small></div>
        <h4>${U.comment}</h4>${U.astuces.map((a) => `<div class="rangee cond"><i class="cond-non">→</i><div class="large"><small>${esc(a)}</small></div></div>`).join('')}`}`);
      pied.style.display = rach ? 'none' : '';
      pied.disabled = !j.rachatPossible('jaunes');
    };
    maj();
    this.ouvrirFeuille({ icone: 'batiment', titre: L.nom, sousTitre: esc(U.sousTitre), corps, pied, maj });
  }

  // Détail des charges : ce que coûte l'agence chaque mois et chaque minute.
  // Ton argent : la variation du jour en une phrase, les postes du plus lourd au plus léger, puis le rythme par heure.
  ouvrirCharges() {
    this.conseil('charges');
    const j = this.jeu, U = this.U.charges, corps = h('div');
    const maj = () => {
      const V = j.releve(), max = Math.max(1, ...V.lignes.map((x) => Math.abs(x.v))), d = j.detailCharges(), K = this.D.reglages.charges, k = 60 / (K.joursOuvresParMois * K.secondesParJourOuvre);
      const cause = V.lignes.find((x) => (x.v < 0) === (V.total < 0)), sg = (n) => (n < 0 ? '−' : '+') + formatArgent(Math.abs(n)) + ' €';
      const ligne = (nom, m) => `<div class="rangee cond"><div class="large"><b>${esc(nom)}</b><small>${formatArgent(m)} € / mois</small></div><b class="rouge">−${formatArgent(Math.round(m * k))}${U.parMinute}</b></div>`;
      remplacerDoux(corps, `<div class="tr-total ${V.total < 0 ? 'moins' : 'plus'}"><small>${esc(U.aujourdhui)}</small><b>${sg(V.total)}</b><span>${esc(cause ? remplir(V.total < 0 ? U.causeMoins : U.causePlus, { p: U.postes[cause.id].toLowerCase() }) : U.calme)}</span></div>
        ${V.lignes.map((x) => `<div class="tr-ligne ${x.v < 0 ? 'moins' : 'plus'}"><span>${esc(U.postes[x.id])}</span><b>${sg(x.v)}</b><i style="width:${Math.max(2, Math.round(Math.abs(x.v) / max * 100))}%"></i></div>`).join('')}
        ${V.hier != null ? `<p class="petit">${esc(remplir(U.hier, { v: sg(V.hier) }))}</p>` : ''}
        <h4>${esc(U.rythme)}</h4><div class="rangee cond"><div class="large"><b>${esc(U.prestations)}</b></div><b class="vert">+${formatArgent(j.revenuPassifParMinute())}${U.parMinute}</b></div>
        <details class="tr-detail"><summary><b>${esc(U.titreFixe)}</b><b class="rouge">−${formatArgent(j.chargesParMinute())}${U.parMinute}</b></summary>${ligne(U.salaires, d.salaires)}${ligne(U.loyer, d.loyer)}${ligne(U.vehicules, d.vehicules)}${ligne(U.fixes, d.fixes)}<p class="petit">${esc(U.aide)}</p></details>`);
    };
    maj();
    this.ouvrirFeuille({ icone: 'piece', titre: U.titre, corps });
  }

  ouvrirParts() {
    this.conseil('parts');
    const p = this.jeu.e.parts, U = this.U.parts, C = this.D.reglages.parts.couleurs, d = this.jeu.e.drapeaux;
    const ordre = ['bleus', 'jaunes', 'verts', 'rouges', 'independants'];
    const corps = `<p class="petit">${esc(U.zone)}</p>
      <div class="j-grande">${ordre.map((c) => `<i style="width:${p[c]}%;background:${C[c]}"></i>`).join('')}</div>
      <div class="liste-parts">${ordre.map((c) => `<div class="rangee"><span class="pt" style="background:${C[c]}"></span><div><b>${esc(U.camps[c])}</b></div><b class="pc">${c === 'jaunes' && d.jaunes_absorbes ? esc(U.absorbes) : Math.round(p[c]) + ' %'}</b></div>`).join('')}</div>
      <p class="petit">${esc(U.aide)}</p>${d.jaunes_absorbes ? '' : `<p class="petit"><b>${esc(remplir(U.seuil, { seuil: this.D.reglages.parts.seuilAbsorption }))}</b></p>`}`;
    const pied = this.jeu.e.drapeaux.jaunes_absorbes ? null : this.boutonJaune(this.U.rachat.voir, () => { this.fermerFeuille(); this.toucherBatiment('jaunes'); });
    this.ouvrirFeuille({ icone: 'stats', titre: U.titre, corps, pied });
  }

  // ---------- Gros bouton et aide ----------
  majBouton() {
    this.bouton.classList.toggle('cache', !this.jeu.attenteTutoriel());
    const n = this.jeu.affairesActives().filter((a) => ['appel', 'aPlanifier', 'rapport', 'aEncaisser'].includes(a.etape) && !this.jeu.reservee(a)).length;
    const badge = this.rail.querySelector('[data-k="missions"] .badge');
    badge.textContent = n || '';
    const bO = this.rail.querySelector('[data-k="objectifs"] .badge');
    const nObj = this.jeu.objectifsVisibles().filter((o) => o.fini).length;
    bO.textContent = nObj || '';
    if (nObj && !this._objVu) { this._objVu = true; this.direGerard(this.T.gerard.objectif, 6); } else if (!nObj) this._objVu = false;
    const bA = this.rail.querySelector('[data-k="batiment"] .badge');
    const aFaire = this.D.taches.taches.filter((T) => this.jeu.etatTache(T.id).etat === 'finie').length + (this.caissePleine() ? 1 : 0);
    bA.textContent = aFaire || '';
  }

  poussiereLibre() { const L = !this.jeu.tutoriel && this.jeu.mondeActif() ? this.jeu.poussieresE().libres : []; return L.length ? { type: 'poussiere', id: L[0].id } : null; }
  caissePleine() { const s = this.jeu.seuilBulleAgence(); return s > 0 && this.jeu.e.caisseAgence >= s; }

  agirSur(a) {
    if (a.etape === 'appel') this.ouvrirDevis(a);
    else if (a.etape === 'aPlanifier') this.ouvrirPlanning(a);
    else if (a.etape === 'rapport') this.ouvrirRapport(a);
    else if (a.etape === 'aEncaisser') this.encaisser(a);
    else if (a.etape === 'mission') this.toucherBatiment(this.jeu.client(a.client).batiment || 'agence');
    else this.ouvrirMissions();
  }

  // Conseil de Gérard : une seule fois par écran, jamais pendant le tutoriel (textes : data/textes.json → conseils).
  conseil(id) {
    const j = this.jeu, C = this.T.conseils || {}; if (j.tutoriel || !C[id]) return;
    const vus = j.e.drapeaux.conseils || (j.e.drapeaux.conseils = {}); if (vus[id]) return;
    vus[id] = true; this.direGerard(C[id], Math.min(12, 5 + C[id].length / 25));
  }
  // Feuille ouverte : la bulle de Gérard passe juste au-dessus de la feuille (sinon elle serait cachée dessous).
  placerGerard() {
    const g = this.gerard, sur = !g.classList.contains('cache') && this.feuille.classList.contains('ouverte') && !this.modale.classList.contains('vu');
    g.classList.toggle('sur-feuille', sur); g.classList.toggle('mot', !sur && !this.jeu.tutoriel);
    if (sur) { const haut = this.feuille.getBoundingClientRect().top; g.style.top = Math.max(this.haut.offsetTop - 6, Math.round(haut - g.offsetHeight - 16)) + 'px'; } else if (g.style.top) g.style.top = '';
  }
  // important : annonce qui reste au moins quelques secondes ; les phrases ordinaires arrivées pendant ce temps attendent leur tour.
  direGerard(texte, secondes = 6, important = false) {
    if (!texte) return;
    const now = performance.now();
    if (!important && this._gImpJusqua > now) {
      this._fileG = [...(this._fileG || []).slice(-1), [texte, secondes]];
      clearTimeout(this._tFile);
      const vider = () => { const x = (this._fileG || []).shift(); if (!x) return; this.direGerard(x[0], x[1]); if (this._fileG.length) this._tFile = setTimeout(vider, 3500); };
      this._tFile = setTimeout(vider, this._gImpJusqua - now);
      return;
    }
    if (important) this._gImpJusqua = now + Math.min(secondes, 6) * 1000;
    // 1.2 : une longue réplique est découpée en pages courtes, qui s'enchaînent seules ou au toucher.
    const tout = remplir(texte, { nom: this.jeu.e.nomEntreprise || this.U.depart.nomDefaut });
    const pages = decouperReplique(tout);
    this._gDit = performance.now();
    this._pagesG = pages.map((t) => [t, Math.max(3.5, secondes * t.length / tout.length)]);
    this.pageGerard();
  }
  pageGerard() {
    const x = (this._pagesG || []).shift(); clearTimeout(this._tg);
    if (!x) { this.gerard.classList.add('cache'); return; }
    this.gerard.querySelector('span').textContent = x[0];
    this.gerard.classList.toggle('suite', this._pagesG.length > 0);
    this.gerard.classList.remove('cache');
    this._tg = setTimeout(() => this.pageGerard(), x[1] * 1000);
  }

  montrerNouveautes(version) {
    const N = this.D.nouveautes; if (!N) return;
    // Une autre fenêtre est ouverte (le bilan d'absence, avec son bouton Récolter) : les nouveautés passent après.
    if (this.modale.classList.contains('vu')) { this._nouveautesApres = version; return; }
    const v = N.versions.find((x) => x.version === version) || N.versions[0];
    this.modale.innerHTML = `<div class="modale scene nouveautes"><div class="s-tete">${this.img('gerard', 'mini')}<div><small>${esc(N.titre)}</small><div class="m-titre">Version ${esc(v.version)}</div></div></div>
      <ul class="liste-nouveautes">${v.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul><div class="s-choix"></div></div>`;
    this.modale.querySelector('.s-choix').appendChild(this.boutonJaune(N.bouton, () => { this.modale.classList.remove('vu'); if (this._pointApres) { this._pointApres = false; setTimeout(() => this.montrerPointJour(), 500); } }));
    this.modale.classList.add('vu');
  }
  miseAJourDispo(installer) {
    if (this._majDispo) return; this._majDispo = true;
    const b = h('button', 'bandeau-maj', esc(this.D.nouveautes.disponible)); b.onclick = installer;
    this.racine.appendChild(b);
  }

  montrerToast(texte) {
    this.toast.textContent = texte; this.toast.classList.add('vu');
    clearTimeout(this._tt); this._tt = setTimeout(() => this.toast.classList.remove('vu'), 2600);
  }

  // ---------- Bulles au-dessus des bâtiments ----------
  lieuAffaire(a) {
    const c = this.jeu.client(a.client);
    if (['rapport', 'redaction', 'labo'].includes(a.etape)) return 'agence';
    if (c.batiment && (this.ville.batiments.has(c.batiment) || this.ville.parcellesObj?.has(c.batiment))) return c.batiment;
    return 'agence';
  }

  positionLieu(id) {
    const b = this.ville.batiments.get(id);
    if (b) return b.ancre.clone();
    const p = this.ville.parcellesObj?.get(id);
    if (p) return p.ancre.clone();
    return new THREE.Vector3();
  }

  majBulles() {
    if (this.jeu.e.drapeaux.prestigeArrivee && !this.modale.classList.contains('vu')) { this.jeu.e.drapeaux.prestigeArrivee = false; const g = this.jeu.reglesRegion(), M = this.jeu.mecanique(); this.direGerard(g && g.atout ? remplir(this.T.gerard.prestige, { atout: g.atout.texte, contrainte: g.contrainte.texte }) + (M.texte ? ' ' + M.texte : '') : (M.texte || this.T.gerard.prestige.split(' Mais ici')[0]), 16); }
    // Gérard pousse vers les gérants dès qu'ils sont disponibles (une fois, hors fenêtre ouverte).
    { const j = this.jeu, d = j.e.drapeaux, G = (this.D.reglages.gerants || {}).liste || [];
      if (!j.tutoriel && !d.conseilGerants && !Object.keys(j.e.gerants || {}).length && G.some((g) => j.e.stats.missions >= j.missionsMinGerant(g)) && !this.modale.classList.contains('vu') && !j.e.scene) {
        d.conseilGerants = true; this.direGerard(this.T.gerard.premierGerant, 10);
      } }
    this.majPoussieres();
    const vues = new Set();
    const parLieu = new Map();
    const ajoute = (lieu, item) => { if (!parLieu.has(lieu)) parLieu.set(lieu, []); parLieu.get(lieu).push(item); };
    for (const a of this.jeu.affairesActives()) {
      if (a.etape === 'attentePaiement') continue; // le client paiera : rien à faire, pas de bulle
      const at = this.jeu.atelier(); if (at && at.affaire === a.id) ajoute(this.lieuAffaire(a), { cle: 'atelier', type: 'atelier' });
      const cp = this.jeu.coup(); if (cp && cp.affaire === a.id) ajoute(this.lieuAffaire(a), { cle: 'coup', type: 'coup' });
      else ajoute(this.lieuAffaire(a), { cle: a.id, type: 'affaire', affaire: a });
    }
    for (const q of this.D.ville.quartiers || []) if (this.jeu.quartierOuvrable(q.id) && q.prix <= this.jeu.e.argent && this.ville.batiments.has('q_' + q.id)) ajoute('q_' + q.id, { cle: 'q' + q.id, type: 'quartier', q });
    if (this.jeu.rachatPossible('jaunes') && this.ville.batiments.has('jaunes')) ajoute('jaunes', { cle: 'rachat', type: 'rachat' });
    const ao = this.jeu.aoActuel();
    if (ao) { const lot = this.jeu.lotAO(ao.lot), c = this.jeu.client(lot.client); ajoute(c.batiment && this.ville.batiments.has(c.batiment) ? c.batiment : 'agence', { cle: 'ao', type: 'ao', ao }); }
    { const iv = this.jeu.invitation(); if (iv) ajoute(iv.lieu, { cle: 'invit', type: 'invit', iv }); }
    if (this.jeu.colisPret()) ajoute('agence', { cle: 'colis', type: 'colis' });
    if (this.caissePleine()) ajoute('agence', { cle: 'caisse', type: 'caisse' });
    for (const T of this.D.taches.taches) if (this.jeu.etatTache(T.id).etat === 'finie') ajoute('agence', { cle: 'tache-' + T.id, type: 'tache', tache: T });
    // Une seule bulle par lieu : l'action la plus urgente, avec le nombre d'autres actions en pastille.
    // Rien à faire sur place : un petit anneau d'attente, qui ne se touche pas.
    for (const [lieu, liste] of parLieu) {
      const actions = liste.filter((it) => this.priorite(it) < 50).sort((x, y) => this.priorite(x) - this.priorite(y));
      const it = actions[0] || liste[0];
      const cle = 'lieu-' + lieu;
      vues.add(cle);
      let b = this.bulles.get(cle);
      if (!b) {
        b = { el: h('button', 'bulle'), cle };
        let posee = 0;
        b.el.onpointerdown = (ev) => { ev.stopPropagation(); posee = performance.now(); };
        b.el.onpointerup = (ev) => { ev.stopPropagation(); if (posee && performance.now() - posee < 800 && b.actif) { posee = 0; this.toucherBulle(b); } };
        b.el.onclick = (ev) => { ev.stopPropagation(); if (posee && b.actif) { posee = 0; this.toucherBulle(b); } };
        this.ancres.appendChild(b.el); this.bulles.set(cle, b);
        b.el.classList.add('nait');
      }
      for (const k of ['affaire', 'tache', 'ao', 'q']) delete b[k];
      Object.assign(b, it, { cle, pos: this.positionLieu(lieu), decal: 0, autres: Math.max(0, actions.length - 1), actif: actions.length > 0 });
      this.dessinerBulle(b);
    }
    for (const [cle, b] of this.bulles) if (!vues.has(cle)) { b.el.remove(); this.bulles.delete(cle); }
    this.majBouton();
  }

  // Ordre des actions sur un même lieu (moins = plus urgent ; 50 et plus = attente, rien à toucher).
  priorite(it) {
    if (it.type === 'coup') return 0.8;
    if (it.type === 'atelier') return 0.9;
    if (it.type === 'invit') return 5.5;
    if (it.type === 'quartier') return 9;
    if (it.type === 'rachat') return 1.5;
    if (it.type === 'ao') return it.ao.etat === 'depose' ? 55 : 0.5;
    if (it.type === 'colis') return 6.5;
    if (it.type === 'caisse') return 7;
    if (it.type === 'tache') return 6;
    const a = it.affaire;
    if (a.etape === 'aEncaisser') return 1;
    if (a.etape === 'appel') return 2;
    if (a.etape === 'mission' && this.jeu.posePossible(a)) return 3;
    if (a.etape === 'rapport') return 4;
    if (a.etape === 'mission' && this.jeu.missionGeste() === a) return 6;
    if (a.etape === 'aPlanifier') return this.jeu.reservee(a) ? 55 : this.jeu.manque(a) ? 8 : 5; // déjà confiée : plus rien à faire
    return 50 + ['reponse', 'mission', 'labo', 'redaction'].indexOf(a.etape);
  }

  toucherBulle(b) {
    if (b.type === 'coup') return this.montrerCoup();
    if (b.type === 'atelier') return this.entrerAtelier();
    if (b.type === 'invit') return this.ouvrirInvitation(b.iv);
    if (b.type === 'quartier') return this.ouvrirQuartier(b.q.id);
    if (b.type === 'rachat') return this.ouvrirJaunes();
    if (b.type === 'ao') return this.ouvrirAO();
    if (b.type === 'colis') return this.montrerColis();
    if (b.type === 'caisse') return this.recolterAgence(b.el);
    if (b.type === 'tache') return this.recolterTache(b.tache.id, b.el);
    const a = b.affaire;
    if (this.jeu.posePossible(a)) return this.poser(a, b.el);
    if (a.etape === 'mission' && this.jeu.missionGeste() === a && this.gesteMission(a)) return;
    this.agirSur(a);
  }

  dessinerBulle(b) {
    const U = this.U;
    let html = '', cls = 'bulle';
    let enCours = false;
    if (b.type === 'rachat') { html = `${this.img('batiment')}<span>${U.rachat.bulle}</span>`; cls += ' or secoue'; }
    else if (b.type === 'invit') { html = `${this.img({ drone: 'cible', medaille: 'trophee', enquete: 'cible', vie: 'perso', chantier: 'batiment', duel: 'trophee', fete: 'cadeau', mascotte: 'cadeau', saynete: 'gerard', alerte: 'evenement', finale: 'trophee', poussiere: 'cible', defi: 'trophee', gazette: 'livre', impossible: 'evenement' }[b.iv.type])}<span>${esc(U.vie.bulles[b.iv.type])}</span>`; cls += ' invit secoue'; }
    else if (b.type === 'atelier') { html = `${this.img('client')}<span>${esc(this.D.ateliers.ui.bulle)}</span>`; cls += ' decisif secoue'; }
    else if (b.type === 'coup') { html = `${this.img('cible')}<span>${esc(U.coup.bulle)}</span>`; cls += ' decisif secoue'; }
    else if (b.type === 'quartier') { html = this.img('carte'); cls += ' q-pastille'; b.el.setAttribute('aria-label', U.quartier.bulle); }
    else if (b.type === 'ao') { if (b.ao.etat === 'depose') { html = `<i class="anneau"></i>${this.img('missions')}`; cls += ' attente'; enCours = true; } else { html = `${this.img('missions')}<span>${b.ao.etat === 'resultat' ? (b.ao.gagne ? this.img('trophee', 'in') : '✗') : U.ao.bulle}</span>`; cls += ' action ao secoue'; } }
    else if (b.type === 'colis') { html = `${this.img('cadeau')}<span>${esc(this.U.colis.bulle)}</span>`; cls += ' or secoue'; }
    else if (b.type === 'caisse') { html = `${this.img('piece')}<span>+${formatArgent(this.jeu.e.caisseAgence)}</span>`; cls += ' vertb'; }
    else if (b.type === 'tache') { html = `${this.img(b.tache.icone)}<span>${U.bulles.tache}</span>`; cls += ' vertb'; }
    else {
      const a = b.affaire;
      enCours = ['reponse', 'mission', 'labo', 'redaction'].includes(a.etape);
      if (this.jeu.reservee(a)) { html = `<i class="anneau"></i>${this.img('voiture')}<span>${esc(this.U.missions.reservee.bulle)}</span>`; cls += ' attente'; }
      else if (a.etape === 'appel') { html = `${this.img('telephone')}<span>${U.bulles.appel}</span>`; cls += ' action secoue'; }
      else if (a.etape === 'aPlanifier') { const m = this.jeu.manque(a); html = `${this.img('voiture')}<span>${m ? remplir((U.bulles.manques || {})[m] || U.bulles.manque, { h: m === 'horaires' ? this.quandCourt(this.jeu.enJeu((this.jeu.prochaineOuverture() - Date.now()) / 1000)) : '' }) : U.bulles.aPlanifier}</span>`; cls += m ? ' grise' : ' action'; if (this.jeu.cleEnAttente(a) && !m) { html = `${this.img('trophee')}<span>${this.U.cle.bulle}</span>`; cls += ' secoue'; } }
      else if (a.etape === 'rapport') { html = `${this.img('rapport')}<span>${U.bulles.rapport}</span>`; cls += ' action'; }
      else if (a.etape === 'aEncaisser') { html = `${this.img('piece')}<span>+${formatArgent(a.prix)}</span>`; cls += ' or'; }
      else if (a.etape === 'mission' && this.jeu.posePossible(a)) { html = `${this.img('labo')}<span>${this.jeu.metierDe(a).bullePose || U.bulles.pose} ${a.poses + 1}/${a.posesMax}</span>`; cls += ' action'; enCours = false; }
      else if (a.etape === 'mission' && this.jeu.missionGeste() === a) { html = `${this.img('labo')}<span>${esc(this.U.bureau.geste.bulle)}</span>`; cls += ' invit'; enCours = false; }
      else if (enCours) {
        const ico = { reponse: 'telephone', mission: 'perso', labo: 'labo', redaction: 'rapport' }[a.etape];
        html = `<i class="anneau"></i>${this.img(ico)}${this.jeu.tutoriel || a.fin == null ? '' : `<span>${this.quandCourt(a.fin - this.jeu.e.t)}</span>`}`; cls += ' attente' + (this.jeu.tutoriel ? '' : ' minutee');
      }
    }
    if (b.autres) html += `<b class="plus">+${b.autres}</b>`;
    const cle = cls + html.length + html.slice(-24) + (b.autres || 0);
    if (b._cle !== cle) { b.el.className = cls; b.el.innerHTML = html; b._cle = cle; b.largeur = 0; }
    b.enCours = enCours;
  }

  // Où pointer le doigt du tutoriel : le bouton principal de la feuille ouverte, sinon la bulle à toucher.
  majDoigt() {
    const j = this.jeu, U = this.U.tuto;
    const actif = j.tutoriel && j.e.drapeaux.departChoisi && !this.modale.classList.contains('vu');
    this.passer.classList.toggle('cache', !actif); this.racine.classList.toggle('en-tuto', !!this.jeu.tutoriel);
    let cible = null, texte = '';
    if (actif) {
      if (this.feuille.classList.contains('ouverte')) {
        cible = [...this.feuille.querySelectorAll('.f-pied .b-jaune, .b-jaune')].find((b) => !b.disabled && b.offsetParent);
        if (cible && this.pages && this.pages.ailleurs(cible)) cible = this.pages.ap; // le bouton est sur la page suivante
        const etape = j.prochaineAction().etape;
        texte = etape === 'appel' ? U.devis : ''; // ailleurs, le bouton dit déjà quoi faire : l'étiquette cacherait les choix
      } else {
        const b = [...this.bulles.values()].filter((x) => x.actif).sort((x, y) => this.priorite(x) - this.priorite(y))[0];
        if (b) { cible = b.el; texte = U[b.type === 'affaire' ? ({ appel: 'appel', aPlanifier: 'aPlanifier', rapport: 'bulleRapport', aEncaisser: 'bulleEncaisser', mission: 'pose' }[b.affaire.etape] || 'toucher') : 'toucher']; }
      }
    }
    if (!cible) { this.doigt.classList.add('cache'); return; }
    const r = cible.getBoundingClientRect();
    if (!r.width || (this.feuille.classList.contains('ouverte') && !this.feuille.contains(cible))) { this.doigt.classList.add('cache'); return; } // cible cachée par une feuille : rien à montrer
    this.doigt.classList.remove('cache');
    const bas = r.top > innerHeight * 0.6; // près du bas : le doigt vient d'au-dessus
    this.doigt.classList.toggle('dessus', bas);
    this.doigt.style.transform = `translate(${Math.round(r.left + r.width / 2)}px, ${Math.round(bas ? r.top - 8 : r.bottom + 6)}px) translateX(-50%)`;
    const sp = this.doigt.querySelector('span'); if (sp.textContent !== texte) sp.textContent = texte;
    const x = r.left + r.width / 2, d = sp.offsetWidth / 2 + 8; // l'étiquette reste entière dans l'écran
    sp.style.left = Math.round(Math.max(0, d - x) + Math.min(0, innerWidth - d - x)) + 'px';
  }

  // Appelé à chaque image : place les bulles sur l'écran et anime les anneaux de progression.
  // Doigt posé : l'écran ne bouge plus sous lui jusqu'au relâchement (sécurité : 1,5 s au plus).
  suivreDoigt() {
    const bas = (e) => { if (e.isPrimary !== false) { this.doigtPose = performance.now(); } };
    const haut = () => { this.doigtPose = 0; };
    addEventListener('pointerdown', bas, true);
    addEventListener('pointerup', () => setTimeout(haut, 60), true);
    addEventListener('pointercancel', haut, true);
  }
  doigtSurEcran() { return this.doigtPose && performance.now() - this.doigtPose < 1500; }

  animer(dt = 0.016) {
    this.majHaut(false);
    this.placerGerard();
    this.majDoigt();
    this.majLoupe();
    const fige = this.doigtSurEcran();
    if ((this.depuisMaj += dt) > 0.4 && !fige) { this.depuisMaj = 0; this.majBulles(); this._hautBulles = this.suivi.classList.contains('cache') ? 156 : Math.round(this.suivi.getBoundingClientRect().bottom + 62); }
    const t = this.jeu.e.t;
    for (const b of this.bulles.values()) {
      const p = this.moteur.versEcran(b.pos);
      const demi = (b.largeur ||= b.el.offsetWidth || 60) / 2;
      // Plusieurs bulles au même endroit : elles s'empilent vers le haut.
      const x = Math.max(demi + 6, Math.min(innerWidth - demi - 76, p.x));
      const y = Math.max((this._hautBulles || 156) + b.decal * 54, p.y - b.decal * 54); // sous la jauge des parts
      // La pastille d'un quartier reste sur son panneau : elle sort de l'écran avec lui au lieu de coller au bord.
      const fixe = b.type === 'quartier', dedans = p.x > 0 && p.x < innerWidth && p.y > (this._hautBulles || 156) && p.y < innerHeight - 96;
      b.el.style.transform = `translate(${fixe ? p.x : x}px, ${fixe ? p.y : y}px) translate(-50%, -100%)`;
      b.el.style.visibility = (fixe ? dedans : p.visible) ? 'visible' : 'hidden';
      if (b.enCours && b.type === 'ao' && b.ao.etat === 'depose') { const k = Math.max(0, Math.min(1, 1 - (b.ao.fin - t) / this.D.appelsOffres.ouvertureSecondes)); const an = b.el.querySelector('.anneau'); if (an) an.style.setProperty('--k', (k * 360).toFixed(0) + 'deg'); }
      if (b.enCours && b.affaire && b.affaire.fin != null) {
        const k = Math.max(0, Math.min(1, 1 - (b.affaire.fin - t) / (b.affaire.duree || 1)));
        const an = b.el.querySelector('.anneau'); if (an) an.style.setProperty('--k', (k * 360).toFixed(0) + 'deg');
      }
    }
    if (this.paroleDe) {
      const p = this.moteur.versEcran(this.interieur.tete(this.paroleDe));
      this.parole.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
    }
    if (this._enquete && this._enquete.placer) this._enquete.placer();
    this.animerMonde(dt);
    this.majBoost(); this.jouerFetes();
    if (this.feuilleMaj && !fige) this.feuilleMaj();
  }

  // Bouton doré : prêt, actif (anneau qui se vide) ou en recharge (grisé avec minutes).
  majBoost() {
    if (this.D.reglages.boost.actif === false) return;
    const j = this.jeu, b = this.boutonBoost, B = this.D.reglages.boost, e = j.e;
    const etat = j.tutoriel ? 'off' : j.boostActif() ? 'actif' : j.boostPret() ? 'pret' : 'recharge';
    let txt = '×2', k = 1;
    if (etat === 'actif') { const reste = e.boost.fin - e.t; txt = Math.ceil(reste) + ' s'; k = reste / B.dureeSecondes; }
    else if (etat === 'recharge') { const reste = e.boost.pret - e.t; txt = Math.ceil(reste / 60) + ' min'; k = 1 - reste / B.rechargeSecondes; }
    if (etat !== this._be) { b.className = 'boost ' + etat; this._be = etat; if (etat === 'pret' && this._bePrec === 'recharge') this.direGerard(this.T.gerard.boostPret, 4); this._bePrec = etat; }
    const tb = b.querySelector('b'); if (tb.textContent !== txt) tb.textContent = txt;
    b.querySelector('.anneau').style.setProperty('--k', Math.round(Math.max(0, Math.min(1, k)) * 360) + 'deg');
  }

  toucherBoost() {
    const j = this.jeu, U = this.U.boost;
    if (j.tutoriel) return this.montrerToast(U.tuto);
    if (j.activerBoost()) { this.confettis(this.boutonBoost); return; }
    if (j.boostActif()) return this.montrerToast(U.texte);
    this.montrerToast(`${U.bientot} ${Math.ceil((j.e.boost.pret - j.e.t) / 60)} min`);
  }

  // Durée de jeu (secondes du moteur) affichée en temps réel.
  duree(s) { return dureeTexte(this.jeu.enReel(s)); }
  // Heure lisible : « 14 h 20 », « demain 8 h 05 », « jeudi 9 h 00 ».
  heure(ms) {
    const f = new Date(ms), now = new Date(), U = this.U.temps, h = f.getHours() + ' h ' + String(f.getMinutes()).padStart(2, '0');
    const j = Math.round((new Date(f).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86400000);
    return j <= 0 ? h : j === 1 ? remplir(U.demain, { h }) : f.toLocaleDateString('fr-FR', { weekday: 'long' }) + ' ' + h;
  }
  // Fin d'une étape : compte à rebours sous une heure, sinon l'heure de fin.
  quand(s) {
    const x = Math.max(0, this.jeu.enReel(s)); if (x <= 59) return Math.ceil(x) + ' s'; if (x < 3600) return dureeTexte(x);
    return remplir(this.U.temps.vers, { h: this.heure(Math.ceil((Date.now() + x * 1000) / 300000) * 300000) });
  }
  // Même chose en tout petit, pour les bulles de la carte.
  quandCourt(s) { const x = Math.max(0, this.jeu.enReel(s)); if (x <= 59) return Math.ceil(x) + ' s'; if (x < 3600) return dureeTexte(x); const f = new Date(Date.now() + x * 1000); return f.getHours() + ' h ' + String(f.getMinutes()).padStart(2, '0'); }
  // Pastille du coup d'accélérateur : combien de temps il reste, ou quand il revient.
  majElan() {
    const j = this.jeu, U = this.U.elan, on = j.elanActif(), pro = j.elanProchain();
    this.elan.classList.toggle('cache', j.tutoriel || !j.R.elan || (!on && !pro));
    const reste = on ? Math.max(0, Math.round(j.enReel(j.e.elan.fin - j.e.t))) : 0;
    const t = on ? `${Math.floor(reste / 60)}:${String(reste % 60).padStart(2, '0')}` : pro > Date.now() ? this.heure(pro) : '';
    if (t !== this._elanT) { this._elanT = t; this.elan.innerHTML = `<i>${on ? '⏩' : '⏱'}</i><span>${esc(on ? U.actif : U.calme)}</span><b>${esc(t)}</b>`; this.elan.classList.toggle('actif', on); }
    if (this._elanOn && !on && !j.tutoriel && !j.visiteFinie()) this.montrerToast(remplir(U.fini, { h: this.heure(pro) }));
    this._elanOn = on;
  }
  ouvrirEcran(e) {
    if (!e) return; const [k, o] = e.split(':');
    if (k === 'objectifs') this.ouvrirObjectifs(); else if (k === 'regions') this.ouvrirRegions(); else if (k === 'missions') this.ouvrirMissions('liste'); else if (k === 'demandes') this.ouvrirDemandes();
    else if (k === 'agence') this.ouvrirAgence(o); else if (e.startsWith('q_')) this.ouvrirQuartier(e.slice(2));
  }
  // Cap du jour : trois lignes de conduite, un choix par jour.
  vueCap() {
    const j = this.jeu, U = this.U.cap, c = j.cap(), libre = j.capModifiable(), L = (j.R.caps || {}).liste || []; if (j.tutoriel || !L.length || j.e.stats.missions < 6) return '';
    return `<div class="caps"><h4>${esc(U.titre)}</h4><p class="petit">${esc(libre ? U.aide : U.demain)}</p>${L.map((k) => `<button class="cap-choix ${c && c.id === k.id ? 'choisi' : ''}" data-cap="${k.id}" ${libre ? '' : 'disabled'}>${this.img(k.icone, 'mini')}<span><b>${esc(k.nom)}</b><small><em class="plus">${esc(k.plus)}</em><em class="moins">${esc(k.moins)}</em></small></span><i></i></button>`).join('')}</div>`;
  }
  brancherCap(zone, apres) { zone.querySelectorAll('[data-cap]').forEach((b) => { b.onclick = () => { if (this.jeu.choisirCap(b.dataset.cap)) apres(); }; }); }
  // Pilotage : ce qui freine l'agence maintenant, et l'occupation des moyens.
  vuePilotage() {
    const j = this.jeu, U = this.U.pilotage, d = j.diagnostic(); if (!d) return '';
    const T = U.diag[d.id] || U.diag.fluide, n = d.v.n, accord = (t) => remplir(t, { n }).replace(/\(s\)/g, n > 1 ? 's' : '');
    return `<div class="pilotage ${d.id === 'fluide' ? 'bien' : ''}"><small>${esc(d.id === 'fluide' ? U.bien : U.frein)}</small><b>${esc(accord(T.titre))}</b><p>${esc(accord(T.texte))}</p>
      <div class="occ">${j.occupation().map((o) => `<div><span>${esc(U.occ[o.id])}</span><div class="barre"><i style="width:${o.total ? Math.round(o.pris / o.total * 100) : 0}%" class="${o.total && o.pris >= o.total ? 'plein' : ''}"></i></div><b>${o.pris} / ${o.total}</b></div>`).join('')}</div>
      ${d.ecran ? `<button class="b-petit" data-ecran="${d.ecran}">${esc(T.bouton)}</button>` : ''}</div>`;
  }

  // Petite fête : confettis qui partent d'un élément.
  confettis(el) {
    const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 3, width: 0, height: 0 };
    const couleurs = ['#ffc93c', '#2f7df6', '#3fcf6a', '#ff5a4f', '#ffffff'];
    for (let i = 0; i < 26; i++) {
      const c = h('i', 'confetti'); c.style.background = couleurs[i % couleurs.length];
      c.style.left = (r.left + r.width / 2) + 'px'; c.style.top = (r.top + r.height / 2) + 'px';
      const ang = Math.random() * Math.PI * 2, d = 60 + Math.random() * 110;
      c.style.setProperty('--dx', Math.cos(ang) * d + 'px'); c.style.setProperty('--dy', (Math.sin(ang) * d - 40) + 'px'); c.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg');
      this.volants.appendChild(c); setTimeout(() => c.remove(), 1200);
    }
  }

  // ---------- Objectifs ----------
  vueJalons() {
    const j = this.jeu, J = this.D.reglages.jalons, U = this.U.jalons; if (!J || j.tutoriel) return '';
    let html = `<h4>${U.titre}</h4><p class="petit">${esc(U.aide)}</p><div class="liste">`;
    for (const id of j.e.metiers || [j.e.metier]) {
      const m = this.D.metiers.metiers.find((x) => x.id === id); if (!m) continue;
      const n = (j.e.parMetier || {})[id] || 0, niv = j.niveauJalon(id), seuil = J.seuils[niv], prec = J.seuils[niv - 1] || 0;
      const k = seuil ? (n - prec) / (seuil - prec) : 1;
      html += `<div class="rangee objectif">${this.img('etoile', 'mini')}<div class="large"><b>${esc(m.nom)} <span class="etoiles">${'★'.repeat(niv)}</span></b><div class="barre"><i style="width:${Math.round(Math.min(1, k) * 100)}%"></i></div><small>${seuil ? remplir(U.suivant, { n, seuil }) : U.max} · ${!niv ? U.aucun : remplir(U.effet, { v: Math.round(niv * J.vitesseParJalon * 100), p: Math.round(niv * J.prixParJalon * 100) })}</small></div></div>`;
    }
    return html + '</div>';
  }
  vueDirection() {
    const d = this.jeu.etatDirection(), U = this.U.direction, P = this.D.reglages.direction; if (!d) return '';
    const jr = Math.floor(d.resteMs / 86400000), reste = jr >= 1 ? remplir(this.U.semaine.jours, { n: jr }) : this.U.semaine.jour;
    return `<div class="carte-direction"><div class="citation">${this.I['p-direction'] ? this.img('p-direction', 'mini portrait') : this.img('telephone', 'mini')}<div><small>${esc(P.role)} · ${esc(P.prenom)}</small><b>${esc(U.titre)}</b></div></div>
      <div class="barre"><i style="width:${Math.min(100, Math.round(d.valeur / d.cible * 100))}%"></i></div>
      <small>${remplir(U.progres, { v: formatArgent(d.valeur), c: formatArgent(d.cible), j: reste })}</small>
      <p class="petit">${esc(d.fait ? remplir(U.atteint, { p: formatArgent(d.prime) }) : remplir(U.enjeu, { p: formatArgent(d.prime) }))}</p>${this.vueNational()}</div>`;
  }
  vueNational() {
    const n = this.jeu.etatNational(), U = this.U.direction; if (!n || !n.groupe) return '';
    if (n.enCours) { const c = n.enCours; return `<div class="national"><small class="nat-titre">${esc(U.nationalTitre)}</small><b>${esc(c.retard ? remplir(U.nationalRetard, { groupe: n.groupe.nom }) : remplir(U.nationalEnCours, { groupe: n.groupe.nom, f: c.faites, n: c.total, d: this.duree(Math.max(0, n.resteJeu)) }))}</b><div class="barre"><i style="width:${Math.round(c.faites / c.total * 100)}%"></i></div></div>`; }
    const o = n.offre;
    return `<div class="national"><small class="nat-titre">${esc(U.nationalTitre)}</small><b>${esc(n.groupe.nom)}</b><p>${esc(remplir(U.nationalOffre, { groupe: n.groupe.nom, secteur: n.groupe.secteur, n: o.sites.length }))}</p>
      <small>${esc(remplir(U.nationalDetail, { n: o.sites.length, t: formatArgent(o.total), d: this.duree(n.delai) }))}</small><small class="nat-prime">${esc(remplir(U.nationalPrime, { p: formatArgent(o.prime) }))}</small>
      <div class="nat-boutons"><button class="b-acheter" data-national="oui">${esc(U.accepter)}</button><button class="b-gris large-b" data-national="non">${esc(U.refuser)}</button></div></div>`;
  }
  vueSemaine() {
    const s = this.jeu.etatSemaine(), U = this.U.semaine; if (!s) return '';
    const j = Math.floor(s.resteMs / 86400000), reste = j >= 1 ? remplir(U.jours, { n: j }) : U.jour;
    const v = s.objectif.stat === 'chiffre' ? `${formatArgent(s.valeur)} / ${formatArgent(s.objectif.n)} €` : `${s.valeur} / ${s.objectif.n}`;
    const bouton = s.recupere ? `<em class="chrono">${U.fait}</em>` : s.fait ? `<button class="b-acheter vert-fond b-semaine">${U.recuperer}</button>` : '';
    return `<div class="carte-semaine"><div class="cs-tete"><small>${U.titre} · ${remplir(U.reste, { j: reste })}</small><b>${esc(s.nom)}</b></div>
      <p>${esc(s.texte)} <span class="cs-effet">${esc(s.effetTexte)}</span></p>
      <div class="rangee"><div class="large"><b>${esc(s.objectifTexte)}</b><div class="barre"><i style="width:${Math.round(s.valeur / s.objectif.n * 100)}%"></i></div><small>${v} · ${remplir(U.prime, { p: formatArgent(s.prime), r: s.reputation ? remplir(U.rep, { r: String(s.reputation).replace('.', ',') }) : '' })}</small></div>${bouton}</div></div>`;
  }
  vueEtoilesVille() {
    const j = this.jeu, U = this.U.etoilesVille, L = j.etoilesVille(); if (!L.length) return '';
    const n = L.filter((x) => x.fait).length, tot = j.etoilesReseau();
    let html = `<div class="etoiles-ville"><div class="ev-tete"><b>${esc(remplir(U.titre, { ville: j.e.ville || '', de: /^[AEIOUYÉÈH]/i.test(j.e.ville || '') ? 'd’' : 'de ' }))}</b><span class="ev-etoiles">${'★'.repeat(n)}<i>${'★'.repeat(L.length - n)}</i></span></div>`;
    for (const x of L) html += `<div class="ev-ligne ${x.fait ? 'fait' : ''}"><span>${x.fait ? '★' : '☆'}</span><div class="large"><small>${esc(x.texte)}</small>${x.fait ? '' : `<div class="barre"><i style="width:${Math.round(x.v * 100)}%"></i></div>`}</div></div>`;
    return html + `<p class="petit">${esc(U.aide)}${tot ? ' · <b>' + remplir(U.total, { n: tot, p: Math.round(tot * ((this.D.reglages.etoilesVille || {}).prixParEtoile || 0) * 100) }) + '</b>' : ''}</p></div>`;
  }
  // 1.9 : deux pages au lieu d'un long empilement. « Aujourd'hui » : ce qui se joue maintenant et ce qui est à récupérer ; « Progrès » : le long terme.
  ouvrirObjectifs(vue = 'objectifs') {
    this.conseil('objectifs');
    const j = this.jeu, U = this.U.objectifs, O = this.D.objectifs;
    const corps = h('div');
    let derniere = '';
    const maj = (force) => {
      const liste = j.objectifsVisibles(), sem = j.etatSemaine(), nat = j.etatNational();
      const UD = this.U.defis, defis = j.tutoriel ? [] : j.defisDuJour();
      const jour = vue !== 'progres', n = j.e.stats.missions, des = (min, x) => (n >= min ? x : '');
      let html = this.segmentObjectifs(vue) + (j.tutoriel || !jour ? '' : this.vueBut());
      // Chaque section arrive quand elle sert ; une prime à récupérer s'affiche toujours.
      const semPrete = !!(sem && sem.fait && !sem.recupere), natPret = !!(nat && nat.offre && !nat.enCours);
      const blocs = j.tutoriel ? '' : jour
        ? (semPrete ? this.repli('semaine', U.semaine, this.vueSemaine(), true) : des(8, this.repli('semaine', U.semaine, this.vueSemaine(), false))) + (natPret || n >= 10 ? this.repli('siege', U.siege, this.vueDirection(), natPret) : '')
        : des(10, this.repli('ville', U.ville, this.vueEtoilesVille()) + this.repli('metiers', U.metiers, this.vueJalons()));
      if (jour && defis.length) {
        html += `<h4>${UD.titre}</h4><div class="liste">`;
        for (const d of defis) {
          const k = Math.min(1, d.valeur / d.n), v = d.type === 'chiffre' ? `${formatArgent(d.valeur)} / ${formatArgent(d.n)} €` : `${d.valeur} / ${d.n}`;
          html += `<div class="rangee objectif ${d.fait && !d.recupere ? 'fini' : ''} ${d.recupere ? 'recupere' : ''}">${this.img(d.fait ? 'coffre' : 'evenement', 'mini')}<div class="large"><b>${esc(d.texte)}</b><div class="barre"><i style="width:${Math.round(k * 100)}%"></i></div><small>${v} · ${U.prime} ${formatArgent(d.prime)} €</small></div>${d.recupere ? `<em class="chrono">${UD.fait}</em>` : d.fait ? `<button class="b-acheter vert-fond" data-defi="${d.id}">${UD.recuperer}</button>` : ''}</div>`;
        }
        html += '</div>';
      }
      if (!jour && !j.tutoriel) html += des(5, this.vueCollection()) + this.vueEmbellie() + des(5, this.vueBureau());
      if (jour && !j.tutoriel) html += this.vueVie();
      // Aujourd'hui ne garde que les objectifs à récupérer ; les autres sont dans Progrès.
      const voir = liste.filter((o) => (jour ? o.fini : !o.fini));
      if (voir.length) html += '<h4>' + esc(this.U.objectifs.titre || 'Objectifs') + '</h4>';
      html += '<div class="liste">';
      if (!liste.length && !jour) html += `<p class="texte">${esc(U.tousFaits)}</p>`;
      for (const o of voir) {
        const k = Math.min(1, o.valeur / o.cible);
        const v = o.type === 'reputation' ? o.valeur.toFixed(1).replace('.', ',') : formatArgent(Math.min(o.valeur, o.cible));
        html += `<div class="rangee objectif ${o.fini ? 'fini' : ''}">${this.img(o.fini ? 'coffre' : 'etoile', 'mini')}<div class="large"><small>${esc(O.familles[o.famille])}</small><b>${esc(o.texte)}</b><div class="barre"><i style="width:${Math.round(k * 100)}%"></i></div><small>${v} / ${o.type === 'reputation' ? String(o.cible).replace('.', ',') : formatArgent(o.cible)} · ${U.prime} ${formatArgent(o.prime)} €</small></div>${o.fini ? `<button class="b-acheter vert-fond" data-obj="${o.id}">${U.recuperer}</button>` : ''}</div>`;
      }
      html += '</div>' + (blocs ? `<div class="replis">${blocs}</div>` : '');
      if (html === derniere && !force) return;
      derniere = html; remplacerDoux(corps, html); this.brancherReplis(corps); this.brancherSegment(corps);
      { const bb = corps.querySelector('[data-but]'); if (bb) bb.onclick = () => { this.prendreBut(bb); maj(true); }; }
        corps.querySelectorAll('[data-national]').forEach((b) => { b.onclick = () => { if (b.dataset.national === 'oui') { if (j.accepterNational()) this.confettis(b); } else j.refuserNational(); maj(true); }; });
        { const bs = corps.querySelector('.b-semaine'); if (bs) bs.onclick = () => { const g = j.recupererSemaine(); if (g) { this.confettis(bs); this.flotter(`+${formatArgent(g)}`, 'gainvol'); } maj(true); }; }
      this.brancherBureau(corps); { const c = corps.querySelector('[data-collection]'); if (c) c.onclick = () => this.ouvrirCollection(); }
      corps.querySelectorAll('[data-defi]').forEach((b) => b.onclick = () => {
        const g = j.recupererDefi(b.dataset.defi);
        if (g) { this.confettis(b); this.pluieDePieces(b, 6); this.flotter(`+${formatArgent(g)}`, 'gainvol'); this.montrerToast(this.U.defis.bravo); }
        this.majBulles(); maj(true);
      });
      corps.querySelectorAll('[data-obj]').forEach((b) => b.onclick = () => {
        const g = j.recupererObjectif(b.dataset.obj);
        if (g) { this.confettis(b); this.pluieDePieces(b, 8); this.flotter(`+${formatArgent(g)}`, 'gainvol'); this.montrerToast(U.bravo); }
        this.majBulles(); maj(true);
      });
    };
    maj();
    this.ouvrirFeuille({ icone: 'etoile', titre: U.titre, corps, maj });
    // Une récompense à récupérer : on la montre directement (sinon elle est cachée sous les défis et la semaine).
    setTimeout(() => { const c = corps.querySelector('[data-but], .objectif.fini, .b-semaine, [data-defi], [data-obj]'); if (c) this.pages.vers(c.closest('.rangee') || c); }, 400);
  }

  // Bulle de parole d'une personne dans un intérieur.
  parler(personne, texte) {
    this.paroleDe = personne;
    this.parole.innerHTML = `<b>${esc(personne.nom)}</b> ${esc(texte)}`;
    this.parole.classList.add('vu');
    clearTimeout(this._tp); this._tp = setTimeout(() => { this.parole.classList.remove('vu'); this.paroleDe = null; }, 3800);
  }

  flotter(texte, cls = '') {
    const e = h('div', 'flotte ' + cls, esc(texte));
    this.volants.appendChild(e);
    setTimeout(() => e.remove(), 1600);
  }

  encaisser(a) {
    const lieu = this.lieuAffaire(a), montant = this.jeu.encaisser(a.id);
    if (!montant) return;
    this.fermerFeuille();
    if (!this.paiementVisible(lieu, montant)) this.flotter(`+${formatArgent(montant)}`, 'gainvol');
  }

  recolterAgence(el) {
    const g = this.jeu.recolterAgence();
    if (!g) return;
    this.pluieDePieces(el || this.bulles.get('caisse')?.el, 4);
    this.flotter(`+${formatArgent(g)}`, 'gainvol');
    this.majBulles();
  }

  recolterTache(id, el) {
    const T = this.jeu.recolterTache(id);
    if (T && T.effet.argent) this.pluieDePieces(el, 3);
    this.majBulles();
    if (this.feuilleMaj) this.feuilleMaj(true);
  }

  poser(a, el) {
    if (!this.jeu.poserPompe(a.id)) return;
    this.flotter(`${this.jeu.metierDe(a).unitePose || this.U.mission.poses} ${a.poses}/${a.posesMax}`, 'info');
    if (el) { el.classList.remove('nait'); void el.offsetWidth; el.classList.add('nait'); }
    this.majBulles();
  }

  // ---------- Feuille du bas ----------
  ouvrirFeuille({ icone, embleme, titre, sousTitre, corps, pied, maj, garderInterieur }) { this.feuille.dataset.ico = icone || '';
    if (this.modeOuvert()) this.quitterMode();
    // Une réplique plus ancienne ne reste pas posée sur l'écran qu'on vient d'ouvrir (le conseil de cet écran, lui, vient d'être dit).
    if (!this.jeu.tutoriel && performance.now() - (this._gDit || 0) > 400) { this._pagesG = []; this._fileG = []; this.pageGerard(); }
    this.quitterFeuille();
    if (!garderInterieur && this.interieur && this.interieur.id) this.fermerInterieur();
    if (this.enLoupe) { this.ctrl.zoomMax = this.enLoupe.zoomMax; this.enLoupe = null; this.racine.classList.remove('en-loupe'); } // une feuille rouverte met fin à la vue rapprochée
    this.feuille.innerHTML = `<div class="poignee"></div>
      <div class="f-tete">${embleme || (icone ? this.img(icone, 'f-ico') : '')}<div class="f-titres"><div class="f-titre">${esc(titre)}</div>${sousTitre ? `<div class="f-sous">${sousTitre}</div>` : ''}</div><button class="f-fermer" aria-label="${this.U.fermer}">✕</button></div>
      <div class="pg-vue"><div class="f-corps"></div></div><div class="pg-n cache"></div><div class="f-pied"></div>`;
    const c = this.feuille.querySelector('.f-corps');
    if (typeof corps === 'string') c.innerHTML = corps; else if (corps) c.appendChild(corps);
    const p = this.feuille.querySelector('.f-pied');
    if (pied) p.appendChild(pied); else p.remove();
    this.feuille.querySelector('.f-fermer').onclick = () => this.fermerFeuille();
    this.feuille.classList.add('ouverte');
    // 1.3 : les rangées arrivent en cascade à l'ouverture seulement (pas à chaque mise à jour).
    this.feuille.classList.add('arrivee'); clearTimeout(this._arrivee); this._arrivee = setTimeout(() => this.feuille.classList.remove('arrivee'), 700);
    this.voile.classList.toggle('vu', !garderInterieur);
    this.voile.classList.toggle('transparent', !!garderInterieur);
    this.feuilleMaj = maj || null;
    if (this.pages) this.pages.detruire(); this.pages = new Pages(this.feuille.querySelector('.pg-vue'), c, this.feuille.querySelector('.pg-n'), this.U.pages);
    const poignee = this.feuille.querySelector('.poignee');
    let y0 = null;
    const tete = this.feuille.querySelector('.f-tete');
    for (const el of [poignee, tete]) {
      el.onpointerdown = (e) => { y0 = e.clientY; };
      el.onpointerup = (e) => { if (y0 != null && e.clientY - y0 > 40) this.fermerFeuille(); y0 = null; };
    }
    return c;
  }

  marquerOnglet(k) { this.rail.querySelectorAll('.carre').forEach((x) => x.classList.toggle('actif', x.dataset.k === k && this.feuille.classList.contains('ouverte'))); }
  quitterFeuille() { this._versSel = null; this.jeu.lecture = null; const f = this.feuilleFermee; this.feuilleFermee = null; if (f) f(); }
  fermerFeuille() {
    this.quitterFeuille();
    this.marquerOnglet(null);
    this.feuille.classList.remove('ouverte'); this.voile.classList.remove('vu', 'transparent'); this.feuilleMaj = null;
    this.ville.selectionner(null);
    this.fermerInterieur();
  }

  basculerLoupe() {
    const M = this.moteur;
    if (!this.enLoupe) {
      if (!this.interieur || !this.interieur.id) return;
      this.racine.classList.add('en-loupe'); this.enLoupe = { zoom: M.zoom, cible: M.cible.clone(), zoomMax: this.ctrl.zoomMax };
      this.feuille.classList.remove('ouverte'); this.voile.classList.remove('vu', 'transparent');
      const b = this.ville.batiments.get(this.interieur.id).def;
      this.ctrl.zoomMax = this.enLoupe.zoomMax * 2.2;
      const zoom = Math.min(this.ctrl.zoomMax, 52 / Math.max(this.interieur.lx, this.interieur.lz));
      this.ctrl.viser(this.cibleQuiMontre(new THREE.Vector3(b.x, 1.4, b.z), innerWidth / 2, innerHeight * 0.48, zoom), zoom);
    } else {
      const L = this.enLoupe; this.enLoupe = null; this.racine.classList.remove('en-loupe');
      this.ctrl.zoomMax = L.zoomMax; this.ctrl.viser(L.cible, Math.min(L.zoom, L.zoomMax));
      this.feuille.classList.add('ouverte'); this.voile.classList.add('vu', 'transparent');
    }
    this.majLoupe();
  }
  majLoupe() {
    const ouvert = !!(this.interieur && this.interieur.id) && (this.enLoupe || this.feuille.classList.contains('ouverte')) && !this.modale.classList.contains('vu');
    this.loupe.classList.toggle('cache', !ouvert);
    this.loupe.classList.toggle('retour', !!this.enLoupe);
    const t = this.enLoupe ? this.U.loupe.retour : this.U.loupe.regarder, sp = this.loupe.querySelector('span');
    if (sp.textContent !== t) { sp.textContent = t; this.loupe.querySelector('i').textContent = this.enLoupe ? '↩' : '🔍'; }
    // Hors loupe : petite loupe ronde dans l'en-tête de la feuille, à gauche de la croix.
    if (ouvert && !this.enLoupe) { const r = this.feuille.getBoundingClientRect(), x = this.feuille.querySelector('.f-fermer'), c = x && x.getBoundingClientRect(); this.loupe.style.top = Math.round(c && c.height ? c.top + (c.height - this.loupe.offsetHeight) / 2 : r.top + 26) + 'px'; } else this.loupe.style.top = '';
  }

  fermerInterieur() {
    if (this._enquete && this._enquete.interieur) return this.quitterMode(); // la pièce ne se ferme jamais sous un mode encore ouvert
    if (this.enLoupe) { this.ctrl.zoomMax = this.enLoupe.zoomMax; this.enLoupe = null; this.racine.classList.remove('en-loupe'); }
    if (!this.interieur || !this.interieur.id) return;
    this.fermerDeco(); this.interieur.fermer();
    this.parole.classList.remove('vu'); this.paroleDe = null;
    if (this.ctrl && this.vueAvant) this.ctrl.viser(this.vueAvant.cible, this.vueAvant.zoom);
    this.vueAvant = null;
  }

  // Ouvre la vue en coupe d'un bâtiment et cadre la caméra dessus (au-dessus de la feuille).
  ouvrirInterieur(id) {
    if (this.modeOuvert()) this.quitterMode();
    if (!this.interieur || !this.interieur.existe(id)) return false;
    const deja = this.interieur.id === id;
    if (!this.interieur.ouvrir(id)) return false;
    if (!deja && this.ctrl) {
      this.fermerVues && this.fermerVues(); this.moteur.vueNormale(true); // la vue intérieure se lit dans le sens habituel
      if (!this.vueAvant) this.vueAvant = { cible: this.moteur.cible.clone(), zoom: this.moteur.zoom };
      const b = this.ville.batiments.get(id).def;
      const taille = Math.max(this.interieur.lx, this.interieur.lz);
      const zoom = Math.min(this.ctrl.zoomMax, 33 / taille);
      // Le bâtiment se place entre la barre du haut et la feuille du bas.
      const haut = 96, bas = innerHeight * 0.52;
      this.ctrl.viser(this.cibleQuiMontre(new THREE.Vector3(b.x, 1, b.z), large() ? (innerWidth - Math.min(760, innerWidth * 0.6)) / 2 : (innerWidth - 70) / 2, large() ? innerHeight / 2 : (haut + bas) / 2, zoom), zoom);
    }
    return true;
  }

  // Cible de caméra pour que le point p apparaisse en (ex, ey) à l'écran, au zoom donné.
  cibleQuiMontre(p, ex, ey, zoom) {
    const M = this.moteur, c0 = M.cible.clone(), z0 = M.zoom;
    M.zoom = zoom; M.cible.set(p.x, 0, p.z); M.majCamera();
    const s0 = M.versEcran(p.clone());
    M.cible.x += 1; M.majCamera(); const sx = M.versEcran(p.clone());
    M.cible.x -= 1; M.cible.z += 1; M.majCamera(); const sz = M.versEcran(p.clone());
    M.cible.copy(c0); M.zoom = z0; M.majCamera();
    const a = sx.x - s0.x, c = sx.y - s0.y, b = sz.x - s0.x, d = sz.y - s0.y;
    const dx = ex - s0.x, dy = ey - s0.y, det = a * d - b * c;
    return new THREE.Vector3(p.x + (d * dx - b * dy) / det, 0, p.z + (-c * dx + a * dy) / det);
  }

  boutonJaune(texte, f, actif = true) {
    const b = h('button', 'b-jaune', esc(texte)); b.disabled = !actif; b.onclick = f; return b;
  }

  // ---------- Toucher un bâtiment ----------
  // Un seul écran à la fois. Un mode plein écran (améliorer, décorer, chez le client, enquête…) se ferme avant tout autre écran.
  modeOuvert() { return !!(this._enquete || this._deco); }
  quitterMode() { const m = this._enquete; if (m) { if (m.fermer) m.fermer(); this._enquete = null; } if (this._deco) this.fermerDeco(); }
  toucherVille(id, x, y) { if (this.modeOuvert()) { const m = this._enquete; if (m && m.toucher) m.toucher(x, y); return; } this.toucherBatiment(id); }
  // L'étiquette la plus proche du doigt : toucher l'objet dans la pièce vaut toucher son bouton.
  plusProche(L, x, y, max = 90) { let b = null, d0 = max; for (const q of L) { const r = q.e.getBoundingClientRect(), d = Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y); if (d < d0) { d0 = d; b = q; } } return b; }
  // Bâtiments devant une pièce ouverte : ils cacheraient la vue.
  devantDe(id) { const b = this.ville.batiments.get(id); return [...this.ville.batiments].filter(([k, x]) => { const dx = x.def.x - b.def.x, dz = x.def.z - b.def.z, t = x.taille || {}; return k !== id && x.objet.visible && dx + dz > 2 && dx + dz < 24 + (t.y || 10) * 2 && Math.abs(dx - dz) < 24; }).map(([k]) => k); }
  toucherBatiment(id, onglet) {
    if (this._photo) return; if (this.modeOuvert()) this.quitterMode();
    if (!id) return;
    this.ville.selectionner(id); this.ville.rebondir(id, 0.6);
    if (id === 'garage') return this.jeu.tutoriel ? this.ouvrirAgence() : this.ouvrirGarage();
    if (id === 'agence') return this.ouvrirAgence(onglet);
    if (id.startsWith('am-')) return this.ouvrirAmenagement(id.slice(3));
    if (id.startsWith('q_')) return this.ouvrirQuartier(id.slice(2));
    if (this.jeu.terrainDef(id)) { const x = this.jeu.affairesActives().find((y) => this.jeu.client(y.client).batiment === id && ['appel', 'aPlanifier', 'aEncaisser'].includes(y.etape)); return x ? this.agirSur(x) : this.ouvrirTerrain(id); }
    { const cl = this.D.clients.clients.find((c) => c.batiment === id); if (cl && !this.jeu.clientInstalle(cl)) return this.ouvrirFeuille({ icone: 'batiment', titre: cl.nom, sousTitre: esc(this.U.quartier.chantier.replace('{m}', this.duree(Math.max(1, ((this.jeu.chantiersE()[id] || {}).fin - this.jeu.e.t))))), corps: `<p class="texte">${esc(cl.caractere)}</p>` }); }
    if (id === 'jaunes') return this.ouvrirJaunes();
    const lieu = this.T.lieux[id] && { ...this.T.lieux[id], nom: (this.D.clients.clients.find((c) => c.local && c.batiment === id) || this.T.lieux[id]).nom };
    const a = this.jeu.affairesActives().find((x) => this.jeu.client(x.client).batiment === id);
    if (a && ['appel', 'aPlanifier', 'aEncaisser'].includes(a.etape)) return this.agirSur(a);
    const interieur = this.ouvrirInterieur(id);
    if (a) return this.ouvrirAffaire(a, interieur);
    if (lieu && lieu.bientot) return this.ouvrirFeuille({ icone: 'carte', titre: lieu.nom, sousTitre: this.U.bientot, corps: `<p class="texte">${esc(lieu.bientot)}</p>`, garderInterieur: interieur });
    if (lieu) return this.ouvrirFeuille({ icone: 'client', titre: lieu.nom, corps: `<p class="texte">${esc(this.T.aide.rien)}</p>`, garderInterieur: interieur });
    this.ville.selectionner(null);
  }

  ouvrirAffaire(a, interieur = false) {
    const c = this.jeu.client(a.client);
    const corps = h('div');
    let pied = null;
    if (a.etape === 'mission' && this.jeu.R.mission.pose.actif !== false) {
      pied = h('div');
      pied.appendChild(this.boutonJaune(this.jeu.metierDe(a).actionPose || this.U.mission.poser, () => this.poser(a)));
    }
    const maj = () => {
      const reste = a.fin != null ? Math.max(0, Math.ceil(a.fin - this.jeu.e.t)) : null;
      const k = a.fin != null ? 1 - (a.fin - this.jeu.e.t) / (a.duree || 1) : 1;
      let poses = '';
      if (a.etape === 'mission' && this.jeu.R.mission.pose.actif !== false) {
        const attente = Math.max(0, Math.ceil(a.prochainePose - this.jeu.e.t));
        poses = `<div class="pompes">${Array.from({ length: a.posesMax }, (_, i) => `<i class="${i < a.poses ? 'posee' : ''}"></i>`).join('')}<span>${this.jeu.metierDe(a).unitePose || this.U.mission.poses} ${a.poses}/${a.posesMax}${a.poses < a.posesMax && attente > 0 ? ` · ${this.U.mission.attendre} ${this.duree(attente)}` : ''}</span></div>`;
        const b = pied && pied.querySelector('.b-jaune'); if (b) b.disabled = !this.jeu.posePossible(a);
      }
      const L = (this.D.reglages.combos || {}).liste || [];
      const cb = (a.combos || []).map((id) => L.find((k) => k.id === id)).filter(Boolean).map((k) => `<span class="badge-combo">★ ${esc(k.nom)}</span>`).join('');
      corps.innerHTML = (cb ? `<div class="combos-mission">${cb}</div>` : '') + `<div class="ligne-etat"><b>${esc(this.U.etapes[a.etape])}</b>${reste != null ? `<span>${this.quand(a.fin - this.jeu.e.t)}</span>` : ''}</div>
        <div class="barre"><i style="width:${Math.round(Math.max(0, Math.min(1, k)) * 100)}%"></i></div>${poses}
        <p class="texte">${esc(c.besoin || '')}</p>`;
      if (a.etape === 'aEncaisser' || a.etape === 'rapport' || a.etape === 'labo') { this.feuilleMaj = null; }
    };
    maj();
    this.ouvrirFeuille({ icone: 'client', titre: c.nom, sousTitre: `${esc(c.contact)} · ${formatArgent(a.prix)} €${this.jeu.etoilesClient(c.id) ? ' · <span class="fid">' + this.etoilesTexte(c.id) + '</span>' : ''}`, corps, pied, maj, garderInterieur: interieur });
  }

  // ---------- Devis ----------
  ouvrirDevis(a) {
    this.conseil('devis');
    const c = this.jeu.client(a.client); const R = this.D.reglages; const U = this.U.devis;
    this.ville.selectionner(c.batiment && this.ville.batiments.has(c.batiment) ? c.batiment : null);
    let choix = 'normal';
    const corps = h('div');
    if (this.jeu.tutoriel) corps.innerHTML = `<div class="citation">${this.img('client', 'mini')}<p>« ${esc(c.demande)} »</p></div><p class="devis-simple">${esc({ rejets: U.simpleRejets, ssp: U.simpleSsp }[c.metier] || U.simple)}</p><h4>${esc(U.simplePrix)}</h4><div class="choix3"></div><p class="remarque"></p>`;
    else corps.innerHTML = `<div class="citation">${this.img('client', 'mini')}<p>« ${esc(c.demande)} »</p></div><div class="choix3"></div><p class="remarque"></p>${this.ligneMeteo(c.metier)}
      <div class="infos"><div><small>${U.besoin}</small><b>${esc(c.besoin && c.besoin !== c.demande ? c.besoin : ((this.D.metiers.metiers.find((x) => x.id === c.metier) || {}).nomLong || (this.D.metiers.metiers.find((x) => x.id === c.metier) || {}).nom || c.besoin))}</b></div><div><small>${U.delaiVoulu}</small><b>${esc(c.delaiVoulu)}</b></div></div>
      ${c.ref ? `<p class="ref-client">${this.img('livre', 'in')}<span>${c.refLocale ? `<b>${esc(U.local)}</b> · ` : ''}${esc(c.ref)}</span></p>` : ''}
      ${(() => { const m = this.D.metiers.metiers.find((x) => x.id === c.metier); return m && m.simple ? `<details class="cestquoi"><summary>${esc(U.cestQuoi)}</summary><p>${esc(m.simple)}</p>${m.ref ? `<p class="ref">${this.img('livre', 'in')} ${esc(m.ref)}</p>` : ""}</details>` : ""; })()}
      ${this.jeu.humeurDe(c.id) ? `<p class="humeur h${this.jeu.humeurDe(c.id) > 0 ? 'plus' : 'moins'}">${esc(this.U.humeurs[Math.round(this.jeu.humeurDe(c.id)) + 3])}</p>` : ''}
      ${this.jeu.marcheActif() ? `<button class="cours-devis" data-marche>${this.fleche(c.metier)}<span>${esc(remplir(this.U.marche.devis, { m: (this.D.metiers.metiers.find((x) => x.id === c.metier) || {}).nom, v: this.pourCent(this.jeu.cours(c.metier)) }))}</span></button>` : ''}`; // le prix d'abord : c'est la décision, elle reste sur la première page
    { const b = corps.querySelector('[data-marche]'); if (b) b.onclick = () => this.ouvrirMarche(); }
    const zone = corps.querySelector('.choix3');
    const cartes = R.devis.niveaux.map((n) => {
      const ch = this.jeu.chanceSigner(c, n.id), px = this.jeu.prixDevis(c, n.id);
      const tuto = this.jeu.tutoriel && R.tutoriel.premierDevisToujoursAccepte && !this.jeu.e.drapeaux.premierDevis;
      const k = tuto ? 3 : Math.min(3, Math.floor(ch * 4));
      const carte = h('button', 'carte-choix', `<small>${esc(n.nom)}</small><b>${formatArgent(this.jeu.prixDevis(c, n.id))} €</b><span>${esc(this.jeu.tempsReel() && R.planning ? remplir(U.sousDelai, { d: this.duree(R.planning.delaiSecondes[n.id] || 600) }) : n.delaiTexte)}</span>
        <div class="jauge j${k}"><i></i><i></i><i></i><i></i></div><em>${this.jeu.tutoriel ? U.chances[k] : remplir(U.chancePct, { p: Math.round(ch * 100) })}</em>${this.jeu.tutoriel ? '' : `<em class="marge">${esc(remplir(U.marge, { m: formatArgent(this.jeu.margeMission(c, px)) }))}</em>`}`);
      carte.onclick = () => { choix = n.id; maj(); };
      carte.dataset.id = n.id; zone.appendChild(carte); return carte;
    });
    if (this.conseille()) { const val = (n) => this.jeu.chanceSigner(c, n.id) * this.jeu.margeMission(c, this.jeu.prixDevis(c, n.id)), m = R.devis.niveaux.reduce((x, y) => (val(y) > val(x) ? y : x)); this.marquerConseil(cartes.find((x) => x.dataset.id === m.id)); }
    const maj = () => {
      cartes.forEach((x) => x.classList.toggle('choisi', x.dataset.id === choix));
      corps.querySelector('.remarque').textContent = R.devis.niveaux.find((n) => n.id === choix).remarque || this.T.gerard.devis;
    };
    maj();
    const pied = this.boutonJaune(this.T.boutons.envoyerDevis, () => { this.jeu.envoyerDevis(a.id, choix); this.fermerFeuille(); this.majBulles(); if (this.jeu.tempsReel() && this.jeu.demandes().length) setTimeout(() => this.ouvrirMenu('missions'), 380); });
    this.chaineMission(corps, 0);
    this.ouvrirFeuille({ icone: 'telephone', titre: c.nom, sousTitre: esc(c.contact) + (this.jeu.etoilesClient(c.id) ? ' · <span class="fid">' + this.etoilesTexte(c.id) + '</span>' : ''), corps, pied });
  }

  // ---------- Tableau des demandes (1.0) ----------
  ouvrirDemandes() {
    const j = this.jeu, U = this.U.demandes, R = this.D.reglages, SECT = R.planning.secteurs;
    const corps = h('div', 'liste demandes');
    const UC = this.U.cadres;
    const blocCadres = () => {
      const O = j.offresCadre(), A = j.cadresActifs(); let x = '';
      if (O.length) { x += `<h4>${esc(UC.offresTitre)}</h4>`; if (A.length >= j.cadresMax()) x += `<p class="alerte">${esc(remplir(UC.plein, { n: A.length }))}</p>`;
        for (const o of O) { const c = j.client(o.client); x += `<div class="rangee demande cadre">${this.img('client', 'mini')}<div class="large"><b>${esc(c.nom)} <span class="fid">${this.etoilesTexte(c.id)}</span></b><small>${esc(remplir(UC.offre, { p: formatArgent(o.parJour) }))}</small><small class="expire">${this.img('chrono', 'in')} ${esc(remplir(UC.expire, { m: this.duree(o.expire - j.e.t) }))}</small></div><div class="dem-boutons"><button class="b-petit" data-cadre="${o.id}" ${A.length >= j.cadresMax() ? 'disabled' : ''}>${esc(UC.accepter)}</button><button class="b-laisser" data-cadre-non="${o.id}">${esc(UC.refuser)}</button></div></div>`; } }
      if (A.length) { x += `<h4>${esc(UC.enCoursTitre)} · ${A.length}/${j.cadresMax()}</h4>`; for (const k of A) { const c = j.client(k.client); x += `<div class="rangee">${this.img('client', 'mini')}<div class="large"><b>${esc(c.nom)}</b><small>${esc(remplir(UC.enCours, { p: formatArgent(k.parJour), r: this.duree(k.fin - j.e.t), m: this.duree(Math.max(0, k.prochaine - j.e.t)) }))}</small></div></div>`; } }
      return x;
    };
    const maj = () => {
      const L = j.demandes();
      const cleC = j.offresCadre().map((o) => o.id).join() + '|' + j.cadresActifs().map((c) => c.id).join();
      if (!L.length) { if (corps.dataset.cle === '§' + cleC) return; corps.dataset.cle = '§' + cleC; corps.innerHTML = blocCadres() || `<p class="texte">${esc(U.vide)}</p>`; if (blocCadres()) corps.insertAdjacentHTML('afterbegin', `<p class="texte petit">${esc(U.vide)}</p>`); return; }
      const cle = L.map((a) => a.id).join() + '|' + cleC;
      if (corps.dataset.cle === cle) {
        corps.querySelectorAll('[data-dem]').forEach((el) => { const a = j.affaire(el.dataset.dem), s = el.querySelector('.reste'); if (a && s) { const t = this.duree(j.expireDans(a)); if (s.textContent !== t) s.textContent = t; } });
        return;
      }
      corps.dataset.cle = cle;
      const signees = j.affairesActives().filter((a) => a.etape === 'aPlanifier' || a.etape === 'reponse').length;
      corps.innerHTML = `<p class="petit">${esc(remplir(U.equipe, { l: j.techniciensLibres().length, n: j.e.equipe.length, p: signees }))}</p>` + L.map((a) => {
        const c = j.client(a.client), m = j.metierDe(a), ex = j.expireDans(a);
        const urgent = j.enReel(ex) < 3600;
        return `<div class="rangee demande" data-dem="${a.id}">${this.img('client', 'mini')}<div class="large"><b>${esc(c.nom)}${j.etoilesClient(c.id) ? ' <span class="fid">' + this.etoilesTexte(c.id) + '</span>' : ''}</b><small>${this.pastille(m)}${esc(m.nom)} · ${esc((SECT[c.secteur] || {}).nom || '')} · ${this.duree(R.mission.dureeSecondesParDefaut * (c.jours || 1))}</small>${ex < Infinity ? `<small class="expire ${urgent ? 'urgent' : ''}">${this.img('chrono', 'in')} ${esc(U.expire).replace('{d}', `<span class="reste">${this.duree(ex)}</span>`)}</small>` : ''}</div><div class="dem-boutons"><button class="b-acheter" data-devis="${a.id}">${formatArgent(j.prixDevis(c, 'normal'))} €</button><button class="b-laisser" data-laisser="${a.id}">${esc(U.laisser)}</button></div></div>`;
      }).join('') + blocCadres();
    };
    corps.onclick = (ev) => {
      const kc = ev.target.closest('[data-cadre]'); if (kc) { if (j.signerCadre(kc.dataset.cadre)) { this.confettis(kc); this.majBulles(); } corps.dataset.cle = 'x'; maj(); return; }
      const kn = ev.target.closest('[data-cadre-non]'); if (kn) { j.refuserCadre(kn.dataset.cadreNon); corps.dataset.cle = 'x'; maj(); return; }
      const d = ev.target.closest('[data-devis]'); if (d) { const a = j.affaire(d.dataset.devis); if (a) this.ouvrirDevis(a); return; }
      const l = ev.target.closest('[data-laisser]');
      if (l) { const a = j.affaire(l.dataset.laisser); if (a && j.laisserAppel(a.id)) { this.montrerToast(remplir(U.laisse, { c: j.client(a.client).nom })); this.majBulles(); maj(); } }
    };
    maj();
    this.ouvrirFeuille({ icone: 'telephone', titre: U.titre, sousTitre: esc(U.sous), corps, maj });
  }

  etiquetteContrat(a) {
    const c = this.jeu.contrat(a.contrat), U = this.U.ao; if (!c) return '';
    if (c.national) { const g = this.jeu.groupeNational(c.national); if (g) { const reste = c.fin - this.jeu.e.t; return g.nom + ' · ' + remplir(U.contrat, { k: a.numContrat, n: c.total }) + ' · ' + (c.retard ? U.contratRetard : remplir(U.contratReste, { m: this.duree(Math.max(0, reste)) })); } }
    const reste = c.fin - this.jeu.e.t;
    return remplir(U.contrat, { k: a.numContrat, n: c.total }) + ' · ' + (c.retard ? U.contratRetard : remplir(U.contratReste, { m: this.duree(Math.max(0, reste)) }));
  }

  segmentMissions(actif) {
    const U = this.U.planningEquipe;
    if (this.jeu.e.equipe.length < 2 && actif === 'liste') return h('div');
    const seg = h('div', 'segment', `<button data-v="liste" class="${actif === 'liste' ? 'choisi' : ''}">${U.liste}</button><button data-v="planning" class="${actif === 'planning' ? 'choisi' : ''}">${U.planning}</button>`);
    seg.querySelectorAll('button').forEach((b) => b.onclick = () => { if (b.dataset.v !== actif) this.ouvrirMissions(b.dataset.v); });
    return seg;
  }

  // ---------- Planning de l'équipe : une file de missions par technicien ----------
  ouvrirPlanningEquipe() {
    this.conseil('planningEquipe');
    const j = this.jeu, U = this.U.planningEquipe, PL = this.D.reglages.planning, SECT = PL.secteurs;
    let choisie = null;
    const corps = h('div');
    corps.appendChild(this.segmentMissions('planning'));
    const zone = h('div', 'planning-equipe'); corps.appendChild(zone);
    const horizon = PL.horizonSecondes || 480;
    const maj = () => {
      const t0 = j.e.t;
      const libresA = j.affairesActives().filter((a) => a.etape === 'aPlanifier' && !j.techDeFile(a.id));
      if (choisie && !libresA.some((a) => a.id === choisie)) choisie = null;
      const coul = (a) => (SECT[(j.client(a.client) || {}).secteur] || {}).couleur || '#8a94a8';
      const pos = (x) => Math.max(0, Math.min(100, (x - t0) / horizon * 100));
      let html = `<p class="petit">${esc(choisie ? U.aideChoisie : U.aide)}</p>`;
      // Échelle de temps
      html += `<div class="pl-echelle">${[0, 0.25, 0.5, 0.75].map((k) => `<span style="left:${k * 100}%">${k ? '+' + this.duree(horizon * k) : U.maintenant}</span>`).join('')}</div>`;
      for (const t of j.e.equipe) {
        const frise = j.frise(t.id);
        const fat = Math.round(t.fatigue || 0);
        html += `<div class="pl-ligne ${choisie ? 'cible' : ''}" data-tech="${t.id}"><div class="pl-qui"><b>${esc(t.prenom)}</b><span class="etoiles">${'★'.repeat(t.etoiles)}</span>${fat >= PL.fatigueHaute ? `<small class="mecontent">${U.fatigue}</small>` : `<small>${U.forme} ${100 - fat} %</small>`}</div><div class="pl-piste">`;
        for (const b of frise) {
          const g = pos(b.debut), d = pos(b.fin); if (d <= 0 || g >= 100) continue;
          if (b.type === 'formation') { html += `<i class="pl-bloc formation" style="left:${g}%;width:${Math.max(3, d - g)}%">${U.formation}</i>`; continue; }
          const c = j.client(b.affaire.client);
          html += `<i class="pl-bloc ${b.type} ${b.retard ? 'retard' : ''} ${b.tournee ? 'tournee' : ''}" data-a="${b.type === 'file' ? b.affaire.id : ''}" style="left:${g}%;width:${Math.max(4, d - g)}%;--c:${coul(b.affaire)}">${esc(c.nom.split(' ')[0])}${b.tournee ? ' ⟲' : ''}</i>`;
        }
        if (!frise.length) html += `<span class="pl-libre">${U.libre}</span>`;
        html += '</div></div>';
      }
      html += `<h4>${U.aPlanifier} <small class="places">${libresA.length}</small></h4>`;
      html += libresA.length ? `<div class="pl-puces">${libresA.map((a) => {
        const c = j.client(a.client), reste = a.limite ? a.limite - t0 : null;
        return `<button class="pl-puce ${a.id === choisie ? 'choisi' : ''}" data-puce="${a.id}" style="--c:${coul(a)}"><b>${esc(c.nom)}</b><small>${esc((SECT[c.secteur] || {}).nom || '')}${reste != null ? ' · ' + (reste > 0 ? remplir(U.reste, { m: this.duree(reste) }) : U.enRetard) : ''}</small></button>`;
      }).join('')}</div>` : `<p class="texte">${U.rien}</p>`;
      html += `<div class="pl-legende"><span><i class="tournee"></i>${U.tournee}</span><span><i class="retard"></i>${U.retard}</span></div>`;
      remplacerDoux(zone, html);
      zone.querySelectorAll('[data-puce]').forEach((b) => b.onclick = () => { choisie = choisie === b.dataset.puce ? null : b.dataset.puce; maj(); });
      zone.querySelectorAll('[data-tech]').forEach((l) => l.onclick = (ev) => {
        const bloc = ev.target.closest('[data-a]');
        if (!choisie && bloc && bloc.dataset.a) { j.retirerDeFile(bloc.dataset.a); maj(); return; }
        if (choisie) { if (j.mettreEnFile(choisie, l.dataset.tech)) { this.montrerToast(remplir(U.confie, { prenom: j.e.equipe.find((x) => x.id === l.dataset.tech).prenom })); j.lancerFiles(); } choisie = null; maj(); }
      });
    };
    maj();
    this.ouvrirFeuille({ icone: 'missions', titre: U.titre, sousTitre: esc(U.sousTitre), corps, maj });
  }

  // ---------- Quartiers ----------
  ouvrirQuartier(id) {
    this.conseil('quartier');
    const j = this.jeu, q = j.quartier(id), U = this.U.quartier; if (!q) return;
    const b = this.ville.batiments.get('q_' + id);
    if (b) this.ctrl.viser(new THREE.Vector3(b.def.x, 0, b.def.z + 6), Math.max(this.moteur.zoom, 0.8));
    const corps = h('div');
    const clients = this.D.clients.clients.filter((c) => { const d = j.batimentDef(c.batiment); return d && d.quartier === id; });
    const pied = this.boutonJaune(U.ouvrir.replace('{prix}', formatArgent(q.prix)), () => { if (j.ouvrirQuartier(id)) { this.fermerFeuille(); this.majBulles(); } });
    const maj = () => {
      const ouvert = j.quartiersE().includes(id), C = j.conditionsQuartier(id), K = q.conditions || {};
      const ligne = (ok, txt) => `<div class="rangee cond"><i class="${ok ? 'cond-ok' : 'cond-non'}">${ok ? '✓' : '·'}</i><div class="large"><b>${esc(txt)}</b></div></div>`;
      const etatC = (c) => { if (!ouvert) return U.verrou; const ch = j.chantiersE()[c.batiment]; if (ch && j.e.t < ch.fin) return U.chantier.replace('{m}', this.duree(Math.max(1, ch.fin - j.e.t))); return U.pret; };
      remplacerDoux(corps, `<p class="texte">${esc(q.texte)}</p>
        ${ouvert ? '' : `<h4>${U.conditions}</h4>${ligne(C.missions, U.missions.replace('{n}', K.missions || 0))}${ligne(C.reputation, U.reputation.replace('{n}', String(K.reputation || 0).replace('.', ',')))}${ligne(C.argent, U.argent.replace('{prix}', formatArgent(q.prix)))}`}
        ${clients.length ? `<h4>${U.clients}</h4>` : ''}${clients.filter((c) => (j.e.metiers || [j.e.metier]).includes(c.metier) || true).map((c) => `<div class="rangee">${this.img('client', 'mini')}<div class="large"><b>${esc(c.nom)}</b><small>${esc(c.besoin)}</small><small>${esc(etatC(c))}</small></div></div>`).join('')}`);
      pied.disabled = ouvert || !(C.missions && C.reputation && C.argent);
      pied.style.display = ouvert ? 'none' : '';
    };
    maj();
    this.ouvrirFeuille({ icone: 'carte', titre: q.nom, sousTitre: esc(j.quartiersE().includes(id) ? U.ouvert : U.verrou), corps, pied, maj });
  }

  // ---------- Appels d'offres ----------
  ouvrirAO() {
    this.conseil('ao');
    const j = this.jeu, ao = j.aoActuel(); if (!ao) return;
    if (ao.etat === 'resultat') return this.montrerResultatAO();
    const A = this.D.appelsOffres, U = this.U.ao, lot = j.lotAO(ao.lot), c = j.client(lot.client);
    this.ville.selectionner(c.batiment && this.ville.batiments.has(c.batiment) ? c.batiment : null);
    let choix = ao.offre || 'juste', memoire = ao.memoire;
    const corps = h('div');
    const maj = () => {
      const a2 = j.aoActuel(); if (!a2) { this.fermerFeuille(); return; }
      if (a2.etat === 'resultat') { this.fermerFeuille(); this.montrerResultatAO(); return; }
      const reste = Math.max(0, Math.ceil(a2.fin - j.e.t));
      const depose = a2.etat === 'depose';
      const html = `<div class="citation">${this.img('client', 'mini')}<p>« ${esc(lot.titre)} »</p></div>
        <div class="infos"><div><small>${U.titre}</small><b>${remplir(U.missions, { n: lot.missions })}</b></div><div><small>${esc(remplir(U.delai, { m: this.duree(lot.delaiSecondes) }))}</small><b>${esc(depose ? remplir(U.depose, { s: this.duree(reste) }) : remplir(U.reste, { s: this.duree(reste) }))}</b></div></div>
        <h4>${U.choisirOffre}</h4>
        <div class="choix3">${A.offres.map((o) => `<button class="carte-choix ${o.id === choix ? 'choisi' : ''}" data-o="${o.id}" ${depose ? 'disabled' : ''}><small>${esc(o.nom)}</small><b>${formatArgent(j.prixMissionAO(lot, o.facteur) * lot.missions)} €</b><span>${esc(remplir(U.prixMission, { p: formatArgent(j.prixMissionAO(lot, o.facteur)) }))}</span><em>${esc(o.texte)}</em></button>`).join('')}</div>
        <label class="rangee case-ao"><input type="checkbox" ${memoire ? 'checked' : ''} ${depose ? 'disabled' : ''}><div class="large"><b>${esc(A.memoire.nom)} · ${formatArgent(A.memoire.prix)} €</b><small>${esc(A.memoire.texte)}</small></div></label>
        <div class="note-ao"><b>${remplir(U.technique, { n: j.noteTechnique(memoire) })}</b><div class="barre"><i style="width:${Math.min(100, j.noteTechnique(memoire))}%"></i></div></div>
        <p class="petit">${esc(U.aide)}</p>`;
      remplacerDoux(corps, html);
      corps.querySelectorAll('[data-o]').forEach((b) => b.onclick = () => { choix = b.dataset.o; maj(); });
      const cb = corps.querySelector('.case-ao input'); if (cb) cb.onchange = (ev) => { memoire = ev.target.checked; maj(); };
      if (pied) { pied.disabled = depose || (memoire && j.e.argent < A.memoire.prix); pied.querySelector('span') ? null : null; }
    };
    const pied = this.boutonJaune(U.deposer, () => { if (j.deposerOffre(choix, memoire)) { this.direGerard(this.T.gerard.aoDepose || '', 4); this.majBulles(); maj(); } });
    maj();
    this.ouvrirFeuille({ icone: 'missions', titre: c.nom, sousTitre: esc(U.titre), corps, pied, maj });
  }
  montrerResultatAO() {
    const j = this.jeu, ao = j.aoActuel(); if (!ao || ao.etat !== 'resultat') return;
    const U = this.U.ao, lot = j.lotAO(ao.lot), c = j.client(lot.client), gagnant = ao.classement[0];
    const lignes = ao.classement.map((x, i) => `<tr class="${x.camp === 'bleus' ? 'nous' : ''}"><td>${i + 1}</td><td><i class="pt" style="background:${(this.D.reglages.parts.couleurs || {})[x.camp] || '#999'}"></i>${esc(U.camps[x.camp] || x.camp)}</td><td>${formatArgent(x.prix)} €</td><td>${x.technique}</td><td><b>${x.score}</b></td></tr>`).join('');
    this.modale.innerHTML = `<div class="modale scene resultat-ao">
      <div class="s-tete">${this.img('missions', 'mini')}<div><small>${esc(c.nom)}</small><div class="m-titre">${ao.gagne ? U.gagne : U.perdu}</div></div></div>
      <p class="s-texte">${esc(ao.gagne ? remplir(U.gagneTexte, { n: lot.missions, m: this.duree(lot.delaiSecondes) }) : remplir(U.perduTexte, { camp: U.camps[gagnant.camp] }))}</p>
      <table class="classement-ao"><tr><th></th><th></th><th>${U.prix}</th><th>${U.note}</th><th>${U.score}</th></tr>${lignes}</table>
      <div class="s-choix"></div></div>`;
    this.modale.querySelector('.s-choix').appendChild(this.boutonJaune(U.ok, () => { this.modale.classList.remove('vu'); j.fermerResultatAO(); this.majBulles(); }));
    this.modale.classList.add('vu');
    if (ao.gagne) this.confettis();
  }

  // ---------- Planning ----------
  // Mission clé : trois façons de la jouer, un toucher pour choisir, un pour partir.
  ouvrirCle(a) {
    const j = this.jeu, U = this.U.cle, c = j.client(a.client), L = j.approches(a), corps = h('div'); let choix = L[0] && L[0].id;
    const effet = (x) => x.id === 'rapide' ? remplir(U.effets.rapide, { d: this.duree(x.duree) }) : x.id === 'prime' ? remplir(U.effets.prime, { p: formatArgent(x.gain) }) : x.etoile ? U.effets.apprendreUn : remplir(U.effets.apprendre, { n: x.xp });
    this.chaineMission(corps, 1);
    corps.insertAdjacentHTML('beforeend', `<p class="cle-intro">${esc(U.intro)}</p>${L.length ? `<div class="cle-l">${L.map((x) => `<button class="cle-c c-${x.id}" data-a="${x.id}">${this.img(x.icone, 'mini')}<div><b>${esc(U.noms[x.id])}</b><small>${esc(x.tech.joueur ? U.avecToi : remplir(U.avec, { nom: x.tech.prenom }))} <span class="etoiles">${'★'.repeat(x.tech.etoiles)}</span></small></div><strong>${esc(effet(x))}</strong></button>`).join('')}</div>` : `<p class="alerte">${esc(U.vide)}</p>`}`);
    const soir = j.manque(a) === 'horaires', UG = this.D.guide.ui, quand = () => this.quandCourt(j.enJeu((j.prochaineOuverture() - j.horloge()) / 1000));
    const pied = this.boutonJaune(soir ? remplir(UG.depart, { h: quand() }) : U.lancer, () => { const t = soir && remplir(UG.departNote, { h: quand() }); if (j.jouerCle(a.id, choix) && t) this.montrerToast(t); this.fermerFeuille(); this.majBulles(); });
    pied.disabled = !choix || (!!j.manque(a) && !soir);
    const maj = () => corps.querySelectorAll('.cle-c').forEach((b) => b.classList.toggle('choisi', b.dataset.a === choix)); corps.querySelectorAll('.cle-c').forEach((b) => b.onclick = () => { choix = b.dataset.a; maj(); }); maj();
    this.ouvrirFeuille({ icone: 'missions', titre: U.titre, sousTitre: `${esc(c.nom)} · ${formatArgent(a.prix)} €`, corps, pied });
  }
  ouvrirPlanning(a) {
    if (this.jeu.cleEnAttente(a)) return this.ouvrirCle(a);
    this.conseil('planning');
    const c = this.jeu.client(a.client); const U = this.U.planning; const j = this.jeu;
    const couts = coutsMission(this.D.reglages, c, 1);
    const libres = j.techniciensLibres();
    if (!j.tutoriel) libres.sort((x, y) => { const p = j.apercuMission(a, x), q = j.apercuMission(a, y); return q.habilite - p.habilite || p.duree - q.duree; });
    let choix = libres[0] && libres[0].id;
    const corps = h('div');
    const carteTech = (t) => { const p = j.apercuMission(a, t); return `<button class="tech-carte ${t.id === choix ? 'choisi' : ''} ${libres.length > 1 && t === libres[0] && this.conseille() ? 'conseil' : ''}" data-conseil="${esc(this.D.guide.ui.conseille)}" data-t="${t.id}" ${p.habilite ? '' : 'disabled'}><b>${esc(t.prenom)} <span class="etoiles">${'★'.repeat(t.etoiles)}</span></b><span class="tc-d">${this.duree(p.duree)}</span><small>${p.habilite ? esc(remplir(U.erreur, { p: Math.round(p.risque * 100) })) : esc(U.pasHabilite)}${p.fatigue >= 20 ? ` · <em class="${p.fatigueHaute ? 'moins' : ''}">${esc(remplir(U.fatigue, { p: p.fatigue }))}</em>` : ''}${p.prime ? ` · <em class="plus">+${formatArgent(p.prime)} €</em>` : ''}</small></button>`; };
    const UG = this.D.guide.ui, ouvre = () => this.quandCourt(j.enJeu((j.prochaineOuverture() - j.horloge()) / 1000));
    const attend = () => !j.tutoriel && ['technicien', 'vehicule', 'pompes', 'kit'].includes(j.manque(a)) && j.techPourSuite(a);
    const pied = this.boutonJaune(this.T.boutons.lancer, () => { const s = attend(); if (s) { if (j.mettreEnFile(a.id, s.id)) this.montrerToast(remplir(UG.suiteNote, { prenom: s.prenom })); } else if (j.manque(a) === 'horaires') { const t = remplir(UG.departNote, { h: ouvre() }); if (j.mettreEnFile(a.id, choix)) this.montrerToast(t); } else j.lancerMission(a.id, choix); this.fermerFeuille(); this.majBulles(); });
    const maj = () => {
      const voitures = j.vehiculesLibres(), pompes = j.pompesLibres(), m = j.metierDe(a), rejets = !!(m.materielMission || {}).kitsRejets, inclus = m.kitInclus, kits = j.kitsLibres(), nT = m.techniciensParMission || 1;
      const matOk = inclus || (rejets ? kits >= 1 : pompes >= 2);
      const techs = libres.length && !j.tutoriel ? libres.map(carteTech).join('') : libres.length ? libres.map((t) => `<button class="tech ${t.id === choix ? 'choisi' : ''}" data-t="${t.id}">${esc(t.prenom)} <span class="etoiles">${'★'.repeat(t.etoiles)}</span></button>`).join('') : `<i class="non">!</i>`;
      remplacerDoux(corps, `${this.ligneMeteo(m.id, 'duree')}<div class="liste">
        ${j.tutoriel || !libres.length ? `<div class="rangee">${this.img('perso', 'mini')}<div><small>${U.qui}</small><div class="techs">${techs}</div></div></div>` : `<div class="tech-cartes">${techs}</div>`}
        <div class="rangee">${this.img('voiture', 'mini')}<div><small>${U.vehicule}</small><b>${esc(m.nomVehicule || U.voiture)} · ${voitures} ${voitures > 1 ? this.U.agence.libres : this.U.agence.libre}</b></div><i class="${voitures > 0 ? 'ok' : 'non'}">${voitures > 0 ? '✓' : '!'}</i></div>
        <div class="rangee">${this.img('labo', 'mini')}<div><small>${U.materiel}</small><b>${this.pastille(m)}${inclus ? esc(inclus) : rejets ? `${Math.max(0, kits)} ${kits > 1 ? U.kits : U.kit} ${kits > 1 ? this.U.agence.libres : this.U.agence.libre}` : `${Math.max(0, pompes)} ${U.pompes} ${this.U.agence.libres} · 2 ${U.pompes}`}</b></div><i class="${matOk ? 'ok' : 'non'}">${matOk ? '✓' : '!'}</i></div>
        <div class="rangee">${this.img('piece', 'mini')}<div><small>${U.couts}</small><b>${U.repas} ${formatArgent(couts.deplacement)} €${couts.labo ? ` · ${U.labo} ${formatArgent(couts.labo)} €` : ''}</b></div></div>${j.tutoriel ? '' : `<div class="rangee">${this.img('stats', 'mini')}<div><small>${U.reste}</small><b class="vert">${formatArgent(j.margeMission(c, a.prix))} €</b></div></div>`}
      </div>${nT > 1 ? `<p class="petit">${U.deuxTechs}</p>` : ''}${libres.length < nT ? `<p class="alerte">${U.occupe}</p>` : ''}${voitures < 1 ? `<p class="alerte">${U.manqueVehicule}</p>` : ''}${!matOk ? `<p class="alerte">${rejets ? U.manqueKit : U.manquePompes}</p>` : ''}`);
      corps.querySelectorAll('.tech, .tech-carte:not(:disabled)').forEach((b) => b.onclick = () => { choix = b.dataset.t; maj(); });
      const mq = j.manque(a), soir = mq === 'horaires'; pied.textContent = soir ? remplir(UG.depart, { h: ouvre() }) : this.T.boutons.lancer;
      pied.disabled = soir ? !choix || !matOk && !inclus : !!mq;
      const s = attend(); if (s) { pied.textContent = remplir(UG.suite, { prenom: s.prenom }); pied.disabled = false; }
    };
    maj();
    const tout = h('div'); this.chaineMission(tout, 1); tout.appendChild(corps);
    this.ouvrirFeuille({ icone: 'missions', titre: U.titre, sousTitre: `${esc(c.nom)} · ${formatArgent(a.prix)} €`, corps: tout, pied });
  }

  // ---------- Rapport ----------
  ouvrirRapport(a) {
    this.conseil('rapport');
    const j = this.jeu, c = j.client(a.client); const R = this.D.reglages, U = this.U.redaction;
    let choix = 'standard';
    const juge = j.juryActif();
    const libres = j.redacteursLibres();
    let redacteur = (libres.find((t) => t.id === a.tech) || libres[0] || {}).id || null, relecteur = null;
    const corps = h('div', 'choix-liste');
    const zoneQui = h('div', 'qui-redige');
    const EV = this.D.envies.ui, serie = j.serieRapports();
    if (juge) corps.insertAdjacentHTML('beforeend', `<div class="envie"><small>${esc(c.nom)}</small><p>« ${esc(j.phraseEnvie(a))} »</p></div><div class="serie-r"><b>${esc(EV.serie)}</b><span>${this.D.envies.prime.map((_, i) => `<i class="${i < serie ? 'ok' : i === serie ? 'suit' : ''}"></i>`).join('')}</span><em>${esc(remplir(EV.enjeu, { p: Math.round(j.primeSerie() * 100) }))}</em></div>`);
    // Le style du rapport est le vrai choix : trois cartes côte à côte, visibles tout de suite.
    const styles = h('div', 'choix3 styles'), dit = h('p', 'remarque'); corps.append(styles, dit); if (j.creditActif()) corps.insertAdjacentHTML('beforeend', this.vueMesure(a)); corps.append(zoneQui);
    const cartes = R.rapport.styles.map((s) => {
      const x = h('button', 'carte-choix', `<b>${esc(s.nom)}</b><em></em>`);
      x.dataset.id = s.id; x.onclick = () => { choix = s.id; maj(); }; styles.appendChild(x); return x;
    });
    if (this.conseille()) this.marquerConseil(cartes.reduce((x, y) => { const v = (k) => (juge ? j.accordRapport(a, k.dataset.id) : 1) + (k.dataset.id === 'standard' ? 0.5 : 0); return v(y) > v(x) ? y : x; }));
    const risqueDe = () => {
      const t = j.e.equipe.find((x) => x.id === redacteur); if (!t) return 0;
      const s = R.rapport.styles.find((x) => x.id === choix), K = R.rapport.contestation;
      let p = s.risqueContestation + K.partRisqueTechnicien * (R.etoiles[t.etoiles].risqueErreur || 0) + (a.incomplet ? K.siIncomplet : 0);
      if (relecteur) p *= R.equipe.relecture.risqueFacteur; return p;
    };
    const maj = () => {
      const t = j.e.equipe.find((x) => x.id === redacteur);
      const relecteurs = libres.filter((x) => t && x.id !== t.id && x.etoiles > t.etoiles);
      if (relecteur && !relecteurs.some((x) => x.id === relecteur)) relecteur = null;
      const btn = (x, sel, attr) => `<button class="tech ${sel ? 'choisi' : ''}" ${attr}="${x.id}">${esc(x.prenom)} <span class="etoiles">${'★'.repeat(x.etoiles)}</span></button>`;
      const p = risqueDe(), niv = p < 0.08 ? 0 : p < 0.18 ? 1 : p < 0.3 ? 2 : 3;
      remplacerDoux(zoneQui, libres.length ? `<div class="liste">${libres.length < 2 ? '' : `<div class="rangee"><div class="large"><small>${U.qui}</small><div class="techs">${libres.map((x) => btn(x, x.id === redacteur, 'data-red')).join('')}</div></div></div>`}
        ${relecteurs.length ? `<div class="rangee"><div class="large"><small>${U.relire}</small><div class="techs"><button class="tech ${relecteur ? '' : 'choisi'}" data-rel="">${U.personne}</button>${relecteurs.map((x) => btn(x, x.id === relecteur, 'data-rel')).join('')}</div><small class="phrase">${esc(U.relireAide)}</small></div></div>` : ''}
        <div class="rangee cond"><div class="large"><b>${U.risque}</b></div><b class="risque r${niv}">${U.risques[niv]}</b></div></div>` : `<p class="alerte">${U.occupe}</p>`);
      zoneQui.querySelectorAll('[data-red]').forEach((b) => b.onclick = () => { redacteur = b.dataset.red; maj(); });
      zoneQui.querySelectorAll('[data-rel]').forEach((b) => b.onclick = () => { relecteur = b.dataset.rel || null; maj(); });
      cartes.forEach((x) => { x.classList.toggle('choisi', x.dataset.id === choix); x.querySelector('em').textContent = `${Math.round(j.dureeRedaction(x.dataset.id, redacteur, relecteur))} ${this.U.rapport.duree}`; }); dit.textContent = !juge ? R.rapport.styles.find((s) => s.id === choix).texte : choix === this.D.envies.sur ? EV.sur : serie ? EV.risque : EV.risqueDebut;
      pied.disabled = !redacteur;
    };
    const pied = this.boutonJaune(this.T.boutons.rediger, () => { if (redacteur) { j.rediger(a.id, choix, redacteur, relecteur); this.fermerFeuille(); } });
    maj();
    this.chaineMission(corps, 2);
    this.ouvrirFeuille({ icone: 'rapport', titre: this.U.rapport.titre, sousTitre: esc(c.nom), corps, pied });
    j.lecture = a.id;
  }

  // ---------- Agence : À faire, Équipe, Matériel ----------
  // Un quartier s'ouvre : la caméra prend de la hauteur, le traverse, puis se pose.
  survolerQuartier(P) {
    this.fermerFeuille();
    const v = (x, z) => new THREE.Vector3(x, 0, z), cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2 + 4, m = (P.x1 - P.x0) * 0.25;
    this.ctrl.survol([[v(cx, cz), 0.5, 0.9], [v(P.x0 + m, cz), 1.15, 0.7], [v(P.x1 - m, cz), 1.15, 0.35], [v(cx, cz + 4), 0.75, 0.8]]);
  }

  ouvrirAgence(onglet = 'taches', liste = false) {
    if (onglet === 'ameliorer' && !liste && this._posteVoulu) { const p = this._posteVoulu; this._posteVoulu = null; if (this.ameliorerSurPlace(p)) return; }
    const j = this.jeu, e = j.e, U = this.U.agence, L = this.T.lieux.agence, R = this.D.reglages;
    const interieur = this.ouvrirInterieur('agence');
    this.ville.selectionner('agence');
    let tab = onglet;
    let confirme = null; // achat ou embauche en attente de confirmation
    // 1.13 : une rubrique à la fois. rub : rubrique ouverte dans « Améliorer » (null : le choix) ; sous : volet de l'équipe.
    let rub = null, sous = 'equipe';
    const couper = (html) => { const L = {}; for (const m of html.split(/(?=<!--R:)/)) { const x = m.match(/^<!--R:(\w+)-->/); if (x) L[x[1]] = (L[x[1]] || '') + m.slice(x[0].length); } return L; };
    const manqueArgent = (html) => html.replace(/disabled>([^<\d]*)(?:<small>)?([\d\s\u202f\u00a0]+) €(?:<\/small>)?<\/button>/g, (t, avant, prix) => { const p = Number(prix.replace(/\D/g, '')), m = p - e.argent; return m > 0 ? `disabled>${avant.trim() || nb(p) + ' €'}<small>manque ${nb(Math.ceil(m / 10) * 10)} €</small></button>` : t; });
    const corps = h('div');
    corps.addEventListener('click', (ev) => { const b = ev.target.closest('[data-empire]'); if (b) this.ouvrirEmpire(b.dataset.empire); });
    const nb = (n) => formatArgent(n);
    const vueTaches = () => {
      const caisse = Math.floor(e.caisseAgence);
      let html = '';
      html += this.vueEmpire();
      html += '<div class="tuiles">';
      for (const T of this.D.taches.taches) {
        const s = j.etatTache(T.id);
        if (s.etat === 'impossible') continue;
        if (e.stats.missions < 5 && s.etat === 'dispo' && !['cafe', 'demarcher', 'etalonner'].includes(T.id)) continue;
        let droite = '', barre = '';
        if (s.etat === 'dispo') droite = `<button class="b-petit" data-lancer="${T.id}">${U.lancer}</button>`;
        else if (s.etat === 'enCours') { droite = `<em class="chrono">${this.duree(s.reste)}</em>`; barre = `<div class="barre"><i style="width:${Math.round((1 - s.reste / s.duree) * 100)}%"></i></div>`; }
        else if (s.etat === 'finie') droite = `<button class="b-acheter vert-fond" data-recup="${T.id}">${U.recuperer}</button>`;
        else droite = `<em class="chrono gris">${U.pret} ${this.duree(s.reste)}</em>`;
        html += `<div class="rangee tuile-t">${this.img(T.icone, 'mini')}<div class="large"><b>${esc(T.nom)}</b><small>${esc(T.texte)}</small>${barre}</div>${droite}</div>`;
      }
      html += '</div>';
      html += `<div class="rangee">${this.img('piece', 'mini')}<div><b>${U.prestations}</b><small>+${nb(j.revenuPassifParMinute())} €${this.U.parMinute}</small></div>${j.tempsReel() ? '' : `<button class="b-acheter vert-fond" data-recolter ${caisse < 1 ? 'disabled' : ''}>+${nb(caisse)} €</button>`}</div>`;
      const em = j.etatMoral();
      html += `<div class="jauge-moral m-${em}"><div><b>${U.moral}</b><small>${U.moralEtats[em]}</small></div><div class="barre"><i style="width:${Math.round(e.moral)}%"></i><s style="left:${j.reposMoral()}%"></s></div></div>`;
      const et = j.etalonne(), reste = Math.ceil(((e.etalonneJusqua || 0) - e.t) / 60);
      html += `<div class="etat-etal ${et ? 'etal-ok' : 'etal-non'}">${et ? `✓ ${U.etalonne} · ${remplir(U.etalonneReste, { m: this.duree(reste * 60) })}` : `! ${U.nonEtalonne}`}</div>`;
      if (!j.tutoriel && j.attentions('equipe').length) {
        const UA = this.U.attentions;
        html += `<h4>${UA.equipe}</h4><p class="petit">${esc(UA.equipeAide)}</p>`;
        for (const x of j.attentions('equipe')) {
          const att = j.attentionDispo(x.id), eff = [x.moral ? remplir(UA.moral, { n: x.moral }) : '', x.humeur ? remplir(UA.humeur, { n: x.humeur }) : '', x.reputation ? remplir(UA.reputation, { n: String(x.reputation).replace('.', ',') }) : ''].filter(Boolean).join(' · ');
          html += `<div class="rangee">${this.img(x.cible === 'equipe' ? (x.moral > 20 ? 'trophee' : 'cadeau') : (x.reputation ? 'cadeau' : 'client'), 'mini')}<div class="large"><b>${esc(x.nom)}</b><small>${esc(x.texte)}</small><small class="effet-vert">${eff}</small></div>${att > 0 ? `<em class="chrono court">${this.img('chrono', 'in')}${this.duree(att)}</em>` : `<button class="b-acheter" data-attention="${x.id}" ${e.argent < x.prix ? 'disabled' : ''}>${nb(x.prix)} €</button>`}</div>`;
        }
      }
      return html;
    };
    const vueEquipeTout = () => vueEquipe(true), vueEquipe = (tout) => {
      const enMission = new Map(j.enMission().map((a) => [a.tech, a]));
      let html = '', gerants = '';
      html += '<!--R:equipe-->';
      html += `<p class="petit">${U.equipeTexte}</p>`;
      if (j.vieActive() && (e.souvenirs || []).length) html += `<button class="b-ligne" data-souvenirs>${this.img('livre', 'in')} ${esc(this.U.vie.album.bouton)} · ${esc(remplir(this.U.vie.album.n, { n: e.souvenirs.length }).replace(/^1 (\S+)s$/, '1 $1'))}</button>`;
      for (const t of e.equipe) {
        html += '<div class="bloc-tech">';
        const a = [...enMission.values()].find((x) => j.techsDe(x).includes(t.id));
        const enForm = t.formationFin > e.t;
        const max = j.missionsPourEtoile(t);
        const prog = t.etoiles >= 5 ? U.etoileMax : remplir(U.progression, { n: t.xp || 0, max });
        const etat = enForm ? `${U.formation} · ${this.duree(t.formationFin - e.t)}` : a ? `${U.enMission} · ${esc(j.client(a.client).nom)}` : U.dispo;
        const conf = confirme === 'form-' + t.id, prix = j.prixFormation(t);
        const droite = enForm || a ? `<i class="non">…</i>` : t.etoiles >= 5 ? '<i class="ok">✓</i>'
          : conf ? `<div class="confirmer"><button class="b-petit" data-oui-form="${t.id}">${U.confirmer} · ${nb(prix)} €</button><button class="b-gris" data-non>✕</button></div>`
          : `<button class="b-acheter" data-form="${t.id}" ${e.argent < prix ? 'disabled' : ''}>${U.former}<small>${nb(prix)} €</small></button>`;
        html += `<div class="rangee">${this.img(this.I['p-m-' + t.modele] || !t.joueur ? this.portraitDe(t.modele) : 'perso', 'mini portrait')}<div class="large"><b>${esc(t.prenom)} <span class="etoiles">${'★'.repeat(t.etoiles)}</span></b><small>${etat}${t.joueur ? '' : ` · ${nb(j.salaire(t))}${U.parMois}`}${t.mecontent >= 1 || j.sousPaye(t) ? ` · <span class="mecontent">${esc(this.U.equipeHumeur.mecontent)}</span>` : ''}${t.fatigue >= (this.D.reglages.planning || {}).fatigueHaute ? ` · <span class="mecontent">${esc(this.U.equipeHumeur.fatigue)}</span>` : ''}</small><small class="phrase">${prog}</small>${t.etoiles < 5 && !enForm ? `<div class="barre"><i style="width:${Math.round(100 * (t.xp || 0) / max)}%"></i></div>` : ''}</div>${droite}</div>`;
        if (j.embaucheAnnulable(t)) html += `<button class="b-gris annule-emb" data-annule-emb="${t.id}">↩ Annuler l’embauche</button>`;
        html += this.ligneVie(t) + this.puceBureau(t);
        if (!j.tutoriel && this.D.talents) {
          const UT = this.U.talents, tl = (t.talents || []).map((id) => j.talent(id)).filter(Boolean);
          let ligne = tl.map((T) => `<span class="talent" title="${esc(T.texte)}">${T.picto} ${esc(T.nom)}</span>`).join('');
          if ((t.talentChoix || []).length) ligne += `<button class="b-talent" data-talent="${t.id}">${this.img('etoile', 'in')} ${esc(UT.choisir)}</button>`;
          if (ligne) html += `<div class="ligne-diplomes">${ligne}</div>`;
        }
        if (!j.tutoriel && this.D.reglages.diplomes) {
          const UD = this.U.diplomes, dips = t.diplomes || [], places = j.placesDiplome(t), prixD = j.prixDiplome(t), nomM = (m) => (this.D.metiers.metiers.find((x) => x.id === m) || {}).nom || m;
          let ligne = dips.map((m) => `<span class="diplome ${j.habilitationsActives() && j.expert(t, m) ? 'expert' : ''}">${this.img('diplome', 'in')} ${esc(nomM(m))}${j.habilitationsActives() && j.expert(t, m) ? ' · ' + esc(UD.expert) : ''}</span>`).join('') + Object.entries(t.apprentissage || {}).filter(([m]) => !dips.includes(m)).map(([m, n]) => `<span class="diplome encours">${this.img('diplome', 'in')} ${esc(nomM(m))} · ${esc(remplir(UD.apprenti, { n, max: this.D.reglages.diplomes.apprentissageMissions }))}</span>`).join('') + (t.diplomeEnCours ? `<span class="diplome encours">${this.img('diplome', 'in')} ${esc(nomM(t.diplomeEnCours))}…</span>` : '');
          const choix = e.metiers.filter((m) => !dips.includes(m));
          if (dips.length < places && prixD != null && choix.length && !t.diplomeEnCours) ligne += confirme === 'dip-' + t.id ? '' : `<button class="b-diplome" data-dip="${t.id}" ${enForm || a ? 'disabled' : ''}>${UD.ajouter} · ${nb(prixD)} €</button>`;
          else if (dips.length >= places && dips.length < (this.D.reglages.diplomes.placesMax || 3)) ligne += `<small class="diplome-plein">${UD.plein}</small>`;
          if (ligne) html += `<div class="ligne-diplomes">${ligne}</div>`;
          if (confirme === 'dip-' + t.id) {
            html += `<div class="choix-diplome"><small>${esc(t.joueur ? UD.choisirToi : remplir(UD.choisir, { prenom: t.prenom }))} ${esc(UD.effet)}</small><div>${choix.map((m) => `<button class="b-petit" data-oui-dip="${t.id}|${m}" ${j.peutDiplomer(t, m) ? '' : 'disabled'}>${esc(nomM(m))}</button>`).join('')}<button class="b-gris" data-non>✕</button></div>${prixD > e.argent ? `<small class="rouge">Il manque ${nb(Math.ceil(prixD - e.argent))} € pour la formation.</small>` : ''}</div>`;
          }
        }
        html += '</div>';
      }
      const plein = j.placesLibres() <= 0;
      html += '<!--R:recruter-->'; html += `<h4>${U.candidats} <small class="places">${e.equipe.length}/${j.places()} ${U.places}</small></h4>`;
      if (plein) html += `<p class="alerte">${j.equipePleine() ? esc(this.D.paris.ui.equipeMax) : U.plein}</p>`;
      const cands = j.candidats();
      if (!cands.length) html += `<p class="texte">${U.aucunCandidat}</p>`;
      const traits = this.D.traits.traits;
      // 1.10.2 : le métier du nouveau se voit, et se choisit dès que l'agence en pratique plusieurs.
      const nomMetier = (m) => (this.D.metiers.metiers.find((x) => x.id === m) || {}).nom || m, plusieurs = e.metiers.length > 1;
      if (cands.length && !j.tutoriel) html += `<p class="petit">${plusieurs ? 'Touche « Embaucher », puis choisis son métier.' : `Tes recrues arrivent habilitées ${esc(nomMetier(e.metier))}. Autres métiers : Agence › Améliorer › Nouveaux métiers.`}</p>`;
      for (const r of cands) {
        const tr = traits.find((x) => x.id === r.traitVisible) || {}, trait = tr.nom || '';
        const sal = r.salaireFixe ?? R.salaires.technicien[r.etoiles];
        const conf = confirme === 'emb-' + r.id;
        const tag = r.apprenti ? `<em class="tag-cand">${U.apprenti}</em>` : r.canal === 'debauchage' ? `<em class="tag-cand jaune">${U.exJaunes}</em>` : '';
        html += `<div class="rangee candidat">${this.img(this.portraitDe(r.modele), 'mini portrait')}<div class="large"><b>${esc(r.prenom)} <span class="etoiles">${'★'.repeat(r.etoiles)}</span> ${tag}</b><small>${esc(trait)}${tr.avantage ? ` : ${esc(tr.avantage.replace(/^./, (x) => x.toLowerCase()))}` : ''}</small><small>${nb(sal)}${U.parMois}${r.expire ? ' · ' + esc(remplir(U.partDans, { m: this.duree(Math.max(0, r.expire - e.t)) })) : ''}</small><small class="phrase">« ${esc(r.phrase)} »</small></div>
          ${conf ? `<div class="confirmer">${plusieurs ? e.metiers.map((m) => `<button class="b-petit" data-oui-emb="${r.id}|${m}">${esc(nomMetier(m))}</button>`).join('') : `<button class="b-petit" data-oui-emb="${r.id}">${U.confirmerEmbauche}</button>`}<button class="b-gris" data-non>✕</button></div>` : `<button class="b-petit" data-emb="${r.id}" ${plein ? 'disabled' : ''}>${U.embaucher}</button>`}</div>`;
      }
      const KC = (R.recrutement || {}).canaux || [];
      if (KC.length && !j.tutoriel) {
        html += `<h4>${U.canauxTitre}</h4><p class="texte petit">${esc(remplir(U.annonce, { m: this.duree(Math.max(0, (e.vivierProchain || 0) - e.t)) }))}</p>`;
        for (const K of KC) {
          const T = U.canaux[K.id]; if (!T) continue;
          if (K.siJaunes && e.drapeaux.jaunes_absorbes) continue;
          const att = j.canalPret(K.id), ok = j.canalPossible(K.id);
          html += `<div class="rangee">${this.img(K.id === 'ecole' ? 'etoile' : K.id === 'debauchage' ? 'perso' : 'client', 'mini')}<div class="large"><b>${esc(T.nom)}</b><small>${esc(T.texte)}</small><small class="phrase">${esc(T.drole)}</small></div>
            ${att > 0 ? `<em class="chrono">${esc(remplir(U.canalAttente, { m: this.duree(att) }))}</em>` : `<button class="b-acheter" data-canal="${K.id}" ${ok ? '' : 'disabled'}>${K.prix ? nb(K.prix) + ' €' : U.canalChercher}</button>`}</div>`;
        }
      }
      const tous = (R.gerants || {}).liste || [];
      const prochain = tous.filter((G) => !j.aGerant(G.id) && e.stats.missions < j.missionsMinGerant(G)).sort((x, y) => j.missionsMinGerant(x) - j.missionsMinGerant(y))[0];
      const GL = tous.filter((G) => j.aGerant(G.id) || e.stats.missions >= j.missionsMinGerant(G) || G === prochain);
      if (GL.length && !j.tutoriel) {
        gerants += `<!--R:gerants--><p class="petit">${esc(U.gerantsAide)} ${esc(U.gerantPas)}</p>`;
        for (const G of GL) {
          const pris = j.aGerant(G.id), ok = e.stats.missions >= j.missionsMinGerant(G), conf = confirme === 'ger-' + G.id, niv = j.niveauGerant(G.id), pF = j.prixFormationGerant(G.id), confF = confirme === 'gf-' + G.id;
          const sal = remplir(U.gerantSalaire, { s: nb(G.salaireMensuel) });
          gerants += `<div class="rangee ${!pris && !ok ? 'verrou' : ''} ${pris ? 'gerant-pris' : ''}">${(this.I['p-g-' + G.id] ? this.img('p-g-' + G.id, 'mini portrait') : this.img(G.id === 'comptable' ? 'piece' : G.id === 'qualite' ? 'rapport' : G.id === 'chefProjet' ? 'missions' : G.id === 'chefEquipe' ? 'perso' : 'telephone', 'mini'))}<div class="large"><b>${esc(G.prenom)} · ${esc(G.role)}${pris ? ` <span class="etoiles">${'★'.repeat(niv)}</span>` : ''}</b><small>${esc(G.texte)}</small><small class="${!pris && !ok ? 'rouge' : ''}">${pris ? sal : ok ? sal : remplir(U.gerantCondition, { n: G.missionsMin })}</small><small class="phrase">${esc(G.drole)}</small></div>
            ${pris ? (pF == null ? `<em class="chrono">${remplir(U.gerantNiveau, { n: niv })}</em>` : confF ? `<div class="confirmer"><button class="b-petit" data-oui-gf="${G.id}">${U.confirmer} · ${nb(pF)} €</button><button class="b-gris" data-non>✕</button></div>` : `<button class="b-acheter" data-gf="${G.id}" ${e.argent < pF ? 'disabled' : ''}>${U.gerantFormer}<small>${nb(pF)} €</small></button>`) : conf ? `<div class="confirmer"><button class="b-petit" data-oui-ger="${G.id}">${U.confirmer}</button><button class="b-gris" data-non>✕</button></div>` : `<button class="b-petit" data-ger="${G.id}" ${ok ? '' : 'disabled'}>${ok ? U.gerantEmbaucher : this.img('cadenas', 'in')}</button>`}</div>`;
        }
        if (Object.keys(e.gerants || {}).length) gerants += `<p class="petit">${remplir(U.gerantRendement, { r: Math.round(j.rendementAbsence() * 100) })}</p>`;
      }
      html += gerants;
      if (j.tutoriel || tout) return html;
      const V = couper(html), libres = j.placesLibres(), N = { equipe: `Mon équipe <i class="nb">${e.equipe.length}</i>`, recruter: `Recruter${libres > 0 ? ` <i class="nb">${libres} place${libres > 1 ? 's' : ''}</i>` : ''}`, gerants: 'Gérants' }; if (!V[sous]) sous = 'equipe';
      return `<div class="segment volets">${Object.keys(N).filter((k) => V[k]).map((k) => `<button data-sous="${k}" class="${k === sous ? 'choisi' : ''}">${N[k]}</button>`).join('')}</div>${V[sous]}`;
    };
    const vueMaterielTout = () => vueMateriel(true), vueMateriel = (tout) => {
      const L = j.localDef(), suiv = j.localSuivant(), LS = suiv && R.locaux[suiv];
      const confL = confirme === 'local';
      let html = `<!--R:local--><h4>${U.local}</h4><div class="rangee">${this.img('batiment', 'mini')}<div class="large"><b>${esc(L.nom)}</b><small>${e.equipe.length}/${j.places()} ${U.places} · ${esc(L.texte)}</small>${LS ? `<small class="phrase">${U.demenager} : ${esc(LS.nom)}, ${LS.places} ${U.places}</small>` : `<small class="phrase">${U.dernierLocal}</small>`}</div>
        ${!LS ? '' : confL ? `<div class="confirmer"><button class="b-petit" data-oui-local>${U.confirmer} · ${nb(LS.prix)} €</button><button class="b-gris" data-non>✕</button></div>` : `<button class="b-acheter" data-local ${e.argent < LS.prix ? 'disabled' : ''}>${nb(LS.prix)} €</button>`}</div>`;
      html += `<!--R:pieces--><h4>${U.pieces}</h4><p class="texte petit">${esc(U.piecesSous)}</p>`;
      const pa = j.pointsAgence(), prochain = [[3, 'un jardin devant'], [7, 'un store et des drapeaux'], [12, 'un étage vitré'], [18, 'des panneaux solaires'], [24, 'une étoile sur le toit']].find(([s]) => s > pa);
      if (prochain) html += `<p class="texte petit">Encore ${prochain[0] - pa} niveau${prochain[0] - pa > 1 ? 'x' : ''} et ton agence gagne ${prochain[1]}.</p>`;
      for (const p of this.D.pieces.pieces) {
        const n = j.niveauPiece(p.id), prix = j.prixPiece(p.id);
        // Pas encore de bonus (1 étoile) : on montre ce qu'apporte la prochaine, plutôt qu'un « −0 % ».
        const effet = n > 1 ? remplir(p.texte, { p: Math.round((n - 1) * p.parEtoile * 100) }) : remplir(U.pieceProchaine, { effet: remplir(p.texte, { p: Math.round(p.parEtoile * 100) }) });
        html += `<div class="rangee">${p.picto ? `<span class="mini tuile t-${p.id}">${p.picto}</span>` : this.img(p.icone, 'mini')}<div class="large"><b>${esc(p.nom)} <span class="etoiles">${'★'.repeat(n)}<span class="vide">${'★'.repeat(5 - n)}</span></span></b><small>${esc(effet)}</small>${Object.entries(p.paliers || {}).filter(([k]) => n < Number(k)).slice(0, 1).map(([k, v]) => `<small class="palier">${esc(remplir(U.palierProchain, { n: k, t: v.texte }))}</small>`).join('')}</div>${n >= 5 ? `<em class="chrono">${U.max}</em>` : `<button class="b-acheter" data-piece="${p.id}" ${e.argent < prix ? 'disabled' : ''}>${nb(prix)} €</button>`}</div>`;
      }
      if (j.amenagementsOuverts()) {
        html += '<!--R:ville--><h4>Aménagements de la ville</h4><p class="texte petit">Chaque niveau rapporte de l’argent toutes les heures, même quand tu ne joues pas.</p>';
        for (const a of this.D.amenagements.liste) { const n = j.niveauAm(a.id), prix = j.prixAm(a.id); html += `<div class="rangee"><span class="mini tuile">${a.picto}</span><div class="large"><b>${esc(a.nom)} <span class="etoiles">${'★'.repeat(n)}<span class="vide">${'★'.repeat(3 - n)}</span></span></b><small>${n ? `Rapporte +${j.revenuAm(n)} €/h` : esc(a.textes[0])}</small>${prix == null ? '' : `<small class="effet-vert">${n ? 'Niveau suivant : ' : ''}+${j.revenuAm(n + 1) - j.revenuAm(n)} €/h</small>`}</div><button class="b-acheter" data-am="${a.id}">${prix == null ? 'Voir' : nb(prix) + ' €'}</button></div>`; }
      }
      if (this.D.reglages.coffre && j.capaciteCoffre() != null) { // temps réel : le coffre n’a plus de plafond
        const pc = j.prochainCoffre(), confC = confirme === 'coffre';
        html += `<!--R:local--><h4>${U.coffreTitre}</h4><div class="rangee">${this.img('coffre', 'mini')}<div class="large"><b>${U.coffreTitre}</b><small>${remplir(U.coffreTexte, { c: nb(j.capaciteCoffre()) })}${pc ? ' · ' + remplir(U.coffreSuivant, { c: nb(pc.capacite) }) : ''}</small></div>
          ${!pc ? `<em class="chrono">${U.coffreMax}</em>` : confC ? `<div class="confirmer"><button class="b-petit" data-oui-coffre>${U.confirmer} · ${nb(pc.prix)} €</button><button class="b-gris" data-non>✕</button></div>` : `<button class="b-acheter" data-coffre ${e.argent < pc.prix ? 'disabled' : ''}>${nb(pc.prix)} €</button>`}</div>`;
      }
      html += `<!--R:materiel--><h4>${U.materielTitre}</h4>`;
      for (const [id, E] of Object.entries(R.equipement)) {
        if (E.metier && !e.metiers.includes(E.metier)) continue;
        const a = id === 'pompe' ? `${e.pompes} · ${Math.max(0, j.pompesLibres())} ${U.libres}` : id === 'kit_rejets' ? `${e.kitsRejets || 0} · ${Math.max(0, j.kitsLibres())} ${U.libres}` : `${e.vehicules} · ${j.vehiculesLibres()} ${U.libres}`;
        const conf = confirme === 'ach-' + id;
        html += `<div class="rangee">${this.img(id === 'pompe' ? 'labo' : 'voiture', 'mini')}<div class="large"><b>${this.pastille(id === 'pompe' ? 'vlep' : id === 'kit_rejets' ? 'rejets' : '')}${esc(E.nom)}</b><small>${U.tuAs} ${a}</small><small>${esc(E.texte)}</small></div>
          ${conf ? `<div class="confirmer"><button class="b-petit" data-oui-ach="${id}">${U.confirmer} · ${nb(E.prix)} €</button><button class="b-gris" data-non>✕</button></div>` : `<button class="b-acheter" data-ach="${id}" ${e.argent < E.prix ? 'disabled' : ''}>${nb(E.prix)} €</button>`}</div>`;
      }
      const AC = (R.accreditations || {}).liste || [];
      if (AC.length && !j.tutoriel) html += `<!--R:metiers--><h4>${U.accreditationsTitre}</h4><p class="texte petit">Un nouveau métier amène de nouveaux clients. Tes recrues peuvent ensuite s’y spécialiser.</p>`;
      for (const A of j.tutoriel ? [] : AC) {
        const met = this.D.metiers.metiers.find((x) => x.id === A.metier); if (!met) continue;
        const pris = e.metiers.includes(A.metier), manque = j.accreditationManque(A.metier), conf = confirme === 'acc-' + A.metier;
        const verrou = manque.filter((x) => x !== 'argent');
        const cl = (ok, t) => `<span class="${ok ? 'c-ok' : 'c-ko'}">${ok ? '✓' : '✗'} ${t}</span>`, rep = String(A.reputationMin).replace('.', ','), aRep = e.reputation >= A.reputationMin, aMis = e.stats.missions >= A.missionsMin;
        const cond = verrou.length ? `${cl(aRep, `Réputation ${rep}${aRep ? '' : ` (tu as ${e.reputation.toFixed(1).replace('.', ',')})`}`)} ${cl(aMis, `${A.missionsMin} missions${aMis ? '' : ` (${e.stats.missions} faites)`}`)} ${cl(e.argent >= A.prix, nb(A.prix) + ' €')}` : '';
        html += `<div class="rangee ${verrou.length && !pris ? 'verrou' : ''}">${this.img('etoile', 'mini')}<div class="large"><b>${esc(met.nom)}</b><small>${esc((met.simple || A.texte).replace(/^En clair : /, '').replace(/^./, (x) => x.toUpperCase()))}</small>${pris || !cond ? '' : `<small class="conds">${cond}</small>`}</div>
          ${pris ? `<em class="chrono">${U.accreditationObtenue}</em>` : conf ? `<div class="confirmer"><button class="b-petit" data-oui-acc="${A.metier}">${U.confirmer} · ${nb(A.prix)} €</button><button class="b-gris" data-non>✕</button></div>` : `<button class="b-acheter" data-acc="${A.metier}" ${manque.length ? 'disabled' : ''}>${verrou.length ? this.img('cadenas', 'in') : nb(A.prix) + ' €'}</button>`}</div>`;
      }
      const AM = (R.ameliorations || {}).liste || [];
      html += '<!--R:equipement-->'; if (AM.length) html += `<h4>${U.ameliorationsTitre}</h4>`;
      for (const A of AM) {
        if (A.metier && !e.metiers.includes(A.metier)) continue;
        const pris = (e.ameliorations || {})[A.id], conf = confirme === 'amel-' + A.id;
        html += `<div class="rangee">${this.img(A.effet === 'tournee' ? 'voiture' : A.effet === 'redaction' ? 'rapport' : 'labo', 'mini')}<div class="large"><b>${esc(A.nom)}</b><small>${esc(A.texte)}</small><small class="phrase">${esc(A.drole)}</small></div>
          ${pris ? `<em class="chrono">${U.achete}</em>` : conf ? `<div class="confirmer"><button class="b-petit" data-oui-amel="${A.id}">${U.confirmer} · ${nb(A.prix)} €</button><button class="b-gris" data-non>✕</button></div>` : `<button class="b-acheter" data-amel="${A.id}" ${e.argent < A.prix ? 'disabled' : ''}>${nb(A.prix)} €</button>`}</div>`;
      }
      html += `<label class="rangee ligne-inter">${this.img('missions', 'mini')}<div class="large"><b>${U.planningAuto}</b><small>${U.planningAutoTexte}</small></div><span class="inter"><input type="checkbox" ${j.planningAuto() ? 'checked' : ''}><i></i></span></label>`;
      if (j.tutoriel || tout) return html;
      const V = couper(html), M = { local: ['🏠', 'Le local', 'Pour embaucher plus'], pieces: ['🛋️', 'Les pièces', 'Pour travailler plus vite'], materiel: ['🚐', 'Voitures et pompes', 'Plus de missions à la fois'], metiers: ['🎓', 'Nouveaux métiers', 'De nouveaux clients'], equipement: ['⚙️', 'Équipements', 'Missions et rapports plus courts'], ville: ['⛲', 'Embellir la ville', 'De l’argent chaque heure'] };
      if (rub && V[rub]) return `<button class="b-ligne retour-rub" data-rub="" aria-label="Retour aux améliorations"><i>‹</i> ${M[rub][1]}</button>${V[rub].replace(/<h4>[^<]*<\/h4>/, '')}`;
      rub = null;
      const etat = (h) => { const B = h.match(/<button class="b-acheter"[^>]*>/g) || [], n = B.filter((b) => !/disabled/.test(b)).length; if (n) return `<em class="oui">${n} possible${n > 1 ? 's' : ''}</em>`; const P = [...h.matchAll(/disabled>([\d\s\u202f\u00a0]+) €/g)].map((x) => Number(x[1].replace(/\D/g, ''))); return P.length ? `<em>dès ${nb(Math.min(...P))} €</em>` : B.length ? '<em>🔒 bientôt</em>' : '<em>✓ au maximum</em>'; };
      return Object.entries(M).filter(([k]) => V[k]).map(([k, [p, n, t]]) => `<button class="carte-rub" data-rub="${k}"><span class="mini tuile">${p}</span><span class="large"><b>${n}</b><small>${t}</small></span>${etat(V[k])}<i>›</i></button>`).join('') + (this.D.pieces.surPlace ? '<button class="b-ligne" data-toucher>👆 Choisir en touchant l’agence</button>' : '');
    };
    let secteurChoisi = null;
    const vueDemarcher = () => {
      const S = R.saisons ? j.demandeSaison() : 1, niv = S < 0.95 ? 'bas' : S > 1.15 ? 'haut' : 'normal';
      let html = `<div class="rangee cond"><div class="large"><b>${U.saisonTitre} : ${esc(j.date().nomMois)}</b><small>${esc(U.saisonTextes[niv])}</small></div><b class="saison s-${niv}">×${S.toFixed(2).replace('.', ',')}</b></div>`;
      html += `<h4>${U.prospectionTitre}</h4><p class="petit">${esc(j.appelPossible() ? U.prospectionAide : U.prospectionPlein)}</p>`;
      for (const P of (R.prospection || {}).actions || []) {
        const act = j.prospectionActive(P.id), conf = confirme === 'pro-' + P.id;
        let fin = '';
        if (act) fin = `<em class="chrono">${remplir(U.actif, { m: this.duree(act.fin - e.t) })}</em>`;
        else if (conf && P.secteur) fin = `<div class="confirmer secteurs">${Object.entries(R.planning.secteurs).filter(([k]) => k === 'centre' || k === 'ouest' || k === 'est' || j.quartiersE().includes(k)).map(([k, s]) => `<button class="b-petit" style="background:${s.couleur}" data-oui-pro="${P.id}" data-sect="${k}">${esc(s.nom)}</button>`).join('')}<button class="b-gris" data-non>✕</button></div>`;
        else if (conf) fin = `<div class="confirmer"><button class="b-petit" data-oui-pro="${P.id}">${U.confirmer} · ${nb(P.prix)} €</button><button class="b-gris" data-non>✕</button></div>`;
        else fin = `<button class="b-acheter" data-pro="${P.id}" ${e.argent < P.prix || !j.appelPossible() ? 'disabled' : ''}>${nb(P.prix)} €</button>`;
        html += `<div class="rangee ${conf && P.secteur ? 'colonne' : ''}">${this.img(P.id === 'salon' ? 'stats' : P.id === 'mailing' ? 'telephone' : 'client', 'mini')}<div class="large"><b>${esc(P.nom)}</b><small>${esc(P.texte)}</small><small class="phrase">${esc(P.drole)}</small>${conf && P.secteur ? `<small><b>${U.secteurQuestion}</b></small>` : ''}</div>${fin}</div>`;
      }
if (!j.tutoriel && j.attentions('clients').length) {
        const UA = this.U.attentions;
        html += `<h4>${UA.clients}</h4><p class="petit">${esc(UA.clientsAide)}</p>`;
        for (const x of j.attentions('clients')) {
          const att = j.attentionDispo(x.id), eff = [x.moral ? remplir(UA.moral, { n: x.moral }) : '', x.humeur ? remplir(UA.humeur, { n: x.humeur }) : '', x.reputation ? remplir(UA.reputation, { n: String(x.reputation).replace('.', ',') }) : ''].filter(Boolean).join(' · ');
          html += `<div class="rangee">${this.img(x.cible === 'equipe' ? (x.moral > 20 ? 'trophee' : 'cadeau') : (x.reputation ? 'cadeau' : 'client'), 'mini')}<div class="large"><b>${esc(x.nom)}</b><small>${esc(x.texte)}</small><small class="effet-vert">${eff}</small></div>${att > 0 ? `<em class="chrono court">${this.img('chrono', 'in')}${this.duree(att)}</em>` : `<button class="b-acheter" data-attention="${x.id}" ${e.argent < x.prix ? 'disabled' : ''}>${nb(x.prix)} €</button>`}</div>`;
        }
      }
      const KR = (R.prestige || {}).renfort;
      if (KR && (e.reseau || []).length) {
        const rf = e.equipe.find((t) => t.renfort), pret = j.renfortDispo();
        html += `<h4>${U.renfortTitre}</h4><div class="rangee">${this.img('perso', 'mini')}<div class="large"><b>${rf ? esc(rf.prenom) + ' ★★★' : U.renfortTitre}</b><small>${rf ? esc(remplir(U.renfortLa, { v: rf.renfort, m: this.duree(Math.max(0, rf.interim - e.t)) })) : pret ? esc(U.renfortTexte) : esc(remplir(U.renfortAttente, { m: this.duree(Math.max(0, (e.renfortPret || 0) - e.t)) }))}</small></div>${pret ? `<button class="b-acheter" data-renfort>${U.renfortBouton}</button>` : ''}</div>`;
      }
      if (R.interim) {
        const it = e.equipe.find((t) => t.interim && !t.renfort), conf = confirme === 'interim';
        html += `<h4>${U.interimTitre}</h4><div class="rangee">${this.img('perso', 'mini')}<div class="large"><b>${it ? esc(it.prenom) : U.interimTitre}</b><small>${it ? remplir(U.interimLa, { m: this.duree(Math.max(0, it.interim - e.t)) }) : esc(U.interimTexte)}</small></div>
          ${it ? '' : conf ? `<div class="confirmer"><button class="b-petit" data-oui-interim>${U.confirmer} · ${nb(R.interim.prix)} €</button><button class="b-gris" data-non>✕</button></div>` : `<button class="b-acheter" data-interim ${e.argent < R.interim.prix ? 'disabled' : ''}>${nb(R.interim.prix)} €</button>`}</div>`;
      }
      return html;
    };
    let derniere = '';
    const maj = (force) => {
      this.conseil('agence_' + tab);
      const contenu = tab === 'taches' ? vueTaches() : tab === 'equipe' ? vueEquipe() : tab === 'demarcher' ? vueDemarcher() : tab === 'style' ? this.vueStyle(nb) : vueMateriel();
      void 0;
      const ong = tab === 'equipe' ? [] : Object.entries(U.onglets).filter(([k]) => k !== 'equipe' && (k === tab || j.menuOuvert(k, 'agence'))); if (ong.length < 2) ong.length = 0;
      const html = `${tab === 'style' || (tab === 'taches' && j.tutoriel) ? '' : '<i class="f-haute"></i>'}${ong.length < 2 ? '' : '<div class="segment onglets">'}${ong.map(([k, n]) => `<button data-tab="${k}" class="${k === tab ? 'choisi' : ''}">${esc(n)}</button>`).join('')}${ong.length < 2 ? '' : '</div>'}<div class="liste">${manqueArgent(contenu)}</div>`;
      if (html === derniere && !force) return;
      derniere = html; remplacerDoux(corps, html);
      corps.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => { if (b.dataset.tab === 'ameliorer' && this._posteVoulu) { const p = this._posteVoulu; this._posteVoulu = null; if (this.ameliorerSurPlace(p)) return; } tab = b.dataset.tab; rub = null; confirme = null; maj(); });
      corps.querySelectorAll('[data-rub]').forEach((b) => b.onclick = () => { rub = b.dataset.rub || null; confirme = null; maj(true); });
      corps.querySelectorAll('[data-sous]').forEach((b) => b.onclick = () => { sous = b.dataset.sous; confirme = null; maj(true); });
      { const b = corps.querySelector('[data-toucher]'); if (b) b.onclick = () => this.ameliorerSurPlace(); }
      const on = (sel, f) => corps.querySelectorAll(sel).forEach((b) => b.onclick = (ev) => { ev.stopPropagation(); f(b); maj(true); });
      on('[data-recolter]', (b) => this.recolterAgence(b));
      on('[data-lancer]', (b) => j.lancerTache(b.dataset.lancer));
      on('[data-recup]', (b) => this.recolterTache(b.dataset.recup, b));
      on('[data-emb]', (b) => { confirme = 'emb-' + b.dataset.emb; this._embA = performance.now(); });
      on('[data-annule-emb]', (b) => { const n = j.annulerEmbauche(b.dataset.annuleEmb); confirme = null; if (n) this.montrerToast(`${n} retourne dans les candidats.`); });
      on('[data-oui-emb]', (b) => { if (performance.now() - (this._embA || 0) < 450) return; /* un double appui n'embauche pas */ const [id, m] = b.dataset.ouiEmb.split('|'); const c = j.candidats().find((x) => x.id === id); if (j.embaucher(id, false, m) && c) this.montrerToast(`${c.prenom} rejoint l’équipe. Tu peux annuler dans « Mon équipe ».`); confirme = null; });
      on('[data-ach]', (b) => { confirme = 'ach-' + b.dataset.ach; });
      on('[data-oui-ach]', (b) => { if (j.acheter(b.dataset.ouiAch, 1)) this.montrerToast(`${R.equipement[b.dataset.ouiAch].nom} ✓`); confirme = null; });
      on('[data-non]', () => { confirme = null; });
      on('[data-amel]', (b) => { confirme = 'amel-' + b.dataset.amel; });
      on('[data-coffre]', () => { confirme = 'coffre'; });
      on('[data-oui-coffre]', () => { if (j.agrandirCoffre()) { this.montrerToast(remplir(U.coffreTexte, { c: nb(j.capaciteCoffre()) })); this.confettis(); } confirme = null; });
      on('[data-deco]', (b) => { confirme = 'deco-' + b.dataset.deco; });
      on('[data-attention]', (b) => { j.offrirAttention(b.dataset.attention); });
      on('[data-flotte]', (b) => { j.monterFlotte(b.dataset.flotte); });
      on('[data-logo]', () => this.changerIdentite());
      on('[data-garage]', () => setTimeout(() => this.ouvrirGarage()));
      on('[data-souvenirs]', () => setTimeout(() => this.ouvrirSouvenirs()));
      on('[data-perso]', (b) => setTimeout(() => this.personnaliser(b.dataset.perso, () => { if (this.feuilleMaj) this.feuilleMaj(true); })));
      on('[data-meubler]', () => setTimeout(() => this.ouvrirDeco()));
      on('[data-style]', (b) => { const [g, id] = b.dataset.style.split(':'); j.choisirStyle(g, id); });
      on('[data-oui-deco]', (b) => { j.acheterDeco(b.dataset.ouiDeco); confirme = null; });
      on('[data-acc]', (b) => { confirme = 'acc-' + b.dataset.acc; });
      on('[data-oui-acc]', (b) => { const ok = j.acheterAccreditation(b.dataset.ouiAcc); confirme = null; if (ok) { this.confettis(b); } });
      on('[data-oui-amel]', (b) => { if (j.acheterAmelioration(b.dataset.ouiAmel)) this.montrerToast(`${j.amelioration(b.dataset.ouiAmel).nom} ✓`); confirme = null; });
      on('[data-pro]', (b) => { confirme = 'pro-' + b.dataset.pro; });
      on('[data-oui-pro]', (b) => { j.prospecter(b.dataset.ouiPro, b.dataset.sect); confirme = null; });
      on('[data-interim]', () => { confirme = 'interim'; });
      on('[data-canal]', (b) => { j.recruterPar(b.dataset.canal); confirme = null; });
      on('[data-renfort]', () => { j.appelerRenfort(); confirme = null; });
      on('[data-ger]', (b) => { confirme = 'ger-' + b.dataset.ger; });
      on('[data-gf]', (b) => { confirme = 'gf-' + b.dataset.gf; });
      on('[data-oui-gf]', (b) => { if (j.formerGerant(b.dataset.ouiGf)) this.confettis(b); confirme = null; });
      on('[data-oui-ger]', (b) => { if (j.embaucherGerant(b.dataset.ouiGer)) this.confettis(b); confirme = null; });
      on('[data-oui-interim]', () => { j.appelerInterim(); confirme = null; });
      on('[data-form]', (b) => { confirme = 'form-' + b.dataset.form; });
      on('[data-oui-form]', (b) => { j.former(b.dataset.ouiForm); confirme = null; });
      on('[data-talent]', (b) => { const t = j.e.equipe.find((x) => x.id === b.dataset.talent); if (t) { this.fermerFeuille(); setTimeout(() => this.montrerTalent(t), 300); } });
      on('[data-dip]', (b) => { confirme = 'dip-' + b.dataset.dip; });
      on('[data-oui-dip]', (b) => { const [tid, m] = b.dataset.ouiDip.split('|'); j.passerDiplome(tid, m); confirme = null; });
      on('[data-local]', () => { confirme = 'local'; });
      on('[data-oui-local]', () => { j.demenager(); confirme = null; });
      on('[data-am]', (b) => { this.fermerFeuille(); setTimeout(() => this.ouvrirAmenagement(b.dataset.am), 250); });
      on('[data-piece]', (b) => { if (j.ameliorerPiece(b.dataset.piece)) this.confettis(b); });
      const inter = corps.querySelector('.inter input'); if (inter) inter.onchange = (ev) => { e.drapeaux.planningAuto = ev.target.checked; maj(true); };
    };
    maj();
    const nom = e.nomEntreprise ? `${e.nomEntreprise}` : L.nom;
    this.ouvrirFeuille({ icone: onglet === 'equipe' ? 'perso' : 'batiment', embleme: this.logoSociete('f-ico'), titre: onglet === 'equipe' ? U.equipeTitre : nom, sousTitre: `${esc(j.localDef().nom)}${e.ville ? ' · ' + esc(e.ville) : ''}`, corps, maj, garderInterieur: interieur });
    // Gérard montre un bouton rangé dans une autre rubrique : on l'ouvre.
    this._versSel = (sel) => {
      const A = sel.match(/data-[a-z-]+/g) || [], V = tab === 'equipe' ? couper(vueEquipeTout()) : tab === 'ameliorer' ? couper(vueMaterielTout()) : null, k = V && Object.keys(V).find((x) => A.some((a) => V[x].includes(a)));
      if (k) { if (tab === 'equipe') sous = k; else rub = k; maj(true); }
    };
  }

  // ---------- Missions ----------
  voirMission(a) {
    this.fermerFeuille(); const S = this.ville.scenario; if (S && S.suivre(a.id, this.ctrl)) return;
    const b = this.ville.batiments.get(this.jeu.client(a.client).batiment); if (b) this.ctrl.viser(new THREE.Vector3(b.def.x, 0, b.def.z), Math.min(this.ctrl.zoomMax, 2.8));
  }
  ouvrirMissions(vue = this._vueMissions || 'liste') {
    if (vue !== 'planning') this.conseil('missions');
    this._vueMissions = vue;
    if (vue === 'planning' && !this.jeu.tutoriel) return this.ouvrirPlanningEquipe();
    const corps = h('div', 'liste');
    const PICTO = { appel: 'telephone', reponse: 'telephone', aPlanifier: 'missions', mission: 'voiture', labo: 'labo', rapport: 'rapport', redaction: 'rapport', attentePaiement: 'piece', aEncaisser: 'piece' }, ORDRE = ['aEncaisser', 'rapport', 'appel', 'aPlanifier'];
    const maj = () => {
      const rang = (a) => { const k = ORDRE.indexOf(a.etape); return k < 0 ? 9 : k; };
      const A = this.jeu.affairesActives().slice().sort((x, y) => rang(x) - rang(y) || (x.fin || 0) - (y.fin || 0));
      const cle = A.map((a) => a.id + a.etape + (this.jeu.posePossible(a) ? 'p' : '') + (this.jeu.reservee(a) || '')).join() + '§' + this.cleAussi();
      if (cle === corps.dataset.cle) {
        corps.querySelectorAll('[data-a]').forEach((el) => { const a = this.jeu.affaire(el.dataset.a); const i = el.querySelector('.barre i'); if (i && a.fin != null) i.style.width = Math.round(Math.max(0, Math.min(1, 1 - (a.fin - this.jeu.e.t) / (a.duree || 1))) * 100) + '%'; const rs = el.querySelector('.reste'); if (rs && a.fin != null) { const t = this.quand(a.fin - this.jeu.e.t); if (rs.textContent !== t) rs.textContent = t; } });
        return;
      }
      corps.dataset.cle = cle;
      const extra = this.missionsAussi(corps); if (!A.length && !extra) { const J = this.jeu, d = J.e.prochainAppel >= 0 ? J.enReel(J.e.prochainAppel - J.e.t) : -1, dem = !J.tutoriel && J.etatTache('demarcher').etat === 'dispo'; corps.innerHTML = `<p class="texte">Aucune mission en cours. ${d > 60 ? `Prochain appel d’un client dans environ ${esc(this.duree(J.e.prochainAppel - J.e.t))}.` : 'Un client va appeler.'}</p>${dem ? '<button class="b-jaune" data-appeler>Trouver un client maintenant · gratuit</button>' : ''}`; const b = corps.querySelector('[data-appeler]'); if (b) b.onclick = () => { J.lancerTache('demarcher'); corps.dataset.cle = ''; maj(); this.montrerToast('Tu passes quelques coups de fil. Un client va appeler.'); }; }
      for (const a of A) {
        const c = this.jeu.client(a.client);
        const pose = this.jeu.posePossible(a);
        const action = ['appel', 'aPlanifier', 'rapport', 'aEncaisser'].includes(a.etape) || pose;
        const B = this.U.missions.boutons || {}; const tech = this.jeu.reservee(a), qui = tech && (this.jeu.e.equipe.find((t) => t.id === tech) || {}).prenom;
        const lib = tech ? this.U.missions.reservee.changer : pose ? (B.pose || this.U.action.pose) : (B[a.etape] || this.U.action[a.etape]);
        const r = h('div', 'rangee', `${this.img(PICTO[a.etape] || 'client', 'mini')}<div class="large"><b>${esc(c.nom)}</b><small>${a.contrat ? esc(this.etiquetteContrat(a)) + ' · ' : ''}${esc(tech ? remplir(this.U.missions.reservee.texte, { prenom: qui }) : this.U.etapes[a.etape])}${a.fin != null ? ' · <span class="reste">' + this.quand(a.fin - this.jeu.e.t) + '</span>' : ''}${a.prix ? ' · ' + formatArgent(a.prix) + ' €' : ''}</small>${a.etape === 'appel' && this.jeu.tempsReel() && this.jeu.expireDans(a) < Infinity ? `<small class="expire ${this.jeu.enReel(this.jeu.expireDans(a)) < 3600 ? 'urgent' : ''}">${this.img('chrono', 'in')} ${esc(this.U.demandes.expire).replace('{d}', this.duree(this.jeu.expireDans(a)))}</small>` : ''}${a.fin != null ? '<div class="barre"><i></i></div>' : ''}</div>${action ? `<button class="${tech ? 'b-gris' : 'b-petit'}">${esc(lib)}</button>` : a.etape === 'mission' && !this.jeu.tutoriel ? '<button class="b-petit" data-voir>Voir</button>' : ''}`);
        r.dataset.a = a.id; r.dataset.e = a.etape;
        if (action) r.querySelector('button').onclick = () => (pose ? this.poser(a) : this.agirSur(a));
        { const v = r.querySelector('[data-voir]'); if (v) v.onclick = (ev) => { ev.stopPropagation(); this.voirMission(a); }; }
        corps.appendChild(r);
      }
    };
    maj();
    const enveloppe = h('div'); if (!this.jeu.tutoriel) enveloppe.appendChild(this.segmentMissions('liste')); enveloppe.appendChild(corps);
    this.ouvrirFeuille({ icone: 'missions', titre: this.U.missions.titre, corps: enveloppe, maj });
  }

  etoilesTexte(id) { const L = (this.D.reglages.fidelite || {}).paliers || [], k = this.jeu.etoilesClient(id); return L.length ? '★'.repeat(k) + '<i>' + '★'.repeat(L.length - k) + '</i>' : ''; }
  vueAlbum() {
    const j = this.jeu, U = this.U.album, P = j.e.parClient || {}, L = (this.D.reglages.fidelite || {}).paliers || []; if (!L.length) return '';
    const cs = this.D.clients.clients, vus = cs.filter((c) => P[c.id]);
    const tri = [...vus].sort((a, b) => P[b.id] - P[a.id]).concat(cs.filter((c) => !P[c.id]));
    let html = `<h4>${U.titre} <small>${remplir(U.compte, { n: vus.length, total: cs.length })}</small></h4><p class="petit">${esc(U.aide)}</p><div class="liste album">`;
    for (const c of tri) {
      if (!P[c.id]) continue;
      const k = j.etoilesClient(c.id), pal = j.palierClient(c.id), suiv = L[k];
      const info = [remplir(U.missions, { n: P[c.id] }), pal ? remplir(U.effet, { p: Math.round(pal.prix * 100) }) : '', suiv ? remplir(U.prochaine, { n: suiv.n }) : U.max].filter(Boolean).join(' · ');
      html += `<div class="rangee album-client">${this.img('client', 'mini')}<div class="large"><b>${esc(c.nom)}</b><br><small>${info}</small></div><span class="album-etoiles">${'★'.repeat(k)}<i>${'★'.repeat(L.length - k)}</i></span></div>`;
    }
    const reste = cs.length - vus.length;
    return html + (reste ? `<div class="rangee verrou combo-inconnu"><b>${U.inconnu}</b><small>${remplir(U.reste, { n: reste })}</small></div>` : '') + '</div>';
  }
  vueCombos() {
    const L = (this.D.reglages.combos || {}).liste || [], C = this.jeu.e.combos || {}, U = this.U.combos; if (!L.length) return '';
    const effet = (k) => [k.duree ? remplir(U.effetDuree, { p: Math.round((1 - k.duree) * 100) }) : '', k.prime ? remplir(U.effetPrime, { p: Math.round(k.prime * 100) }) : ''].filter(Boolean).join(' · ');
    let html = `<h4>${U.titre} <small>${remplir(U.compte, { n: L.filter((k) => C[k.id]).length, total: L.length })}</small></h4><div class="liste combos">`;
    for (const k of L) html += C[k.id]
      ? `<div class="rangee combo-trouve"><div class="large"><b>${esc(k.nom)}</b> <small class="combo-effet">${effet(k)}</small><br><small>${esc(k.texte)}</small></div><em class="chrono">${remplir(U.fois, { n: C[k.id] })}</em></div>`
      : `<div class="rangee verrou combo-inconnu"><b>${U.inconnu}</b><small>${esc(k.indice)}</small></div>`;
    return html + '</div>';
  }
  ouvrirStats() {
    this.conseil('stats');
    const s = this.jeu.e.stats, U = this.U.stats;
    const html = `<div class="tuiles">
      <div><small>${U.chiffre}</small><b class="vert">${formatArgent(s.chiffre)} €</b></div>
      <div><small>${U.depenses}</small><b class="rouge">${formatArgent(s.depenses + (s.charges || 0))} €</b></div>
      <div><small>${U.missions}</small><b>${s.missions}</b></div>
      <div><small>${U.devis}</small><b>${s.devisGagnes} / ${s.devis}</b></div>
      <div><small>${U.reputation}</small><b>${this.jeu.e.reputation.toFixed(2).replace('.', ',')} ★</b></div>
      <div><small>${this.U.agence.pompes}</small><b>${this.jeu.e.pompes}</b></div></div>` + this.vueCredit() + this.vueJury() + this.vueColis() + this.vueAlbum() + this.vueCombos();
    const corps = h('div'), pil = h('div'), suite = h('div'); suite.innerHTML = html; corps.innerHTML = this.segmentObjectifs('bilan'); corps.append(pil, suite); this.brancherSegment(corps); this.remplirAlbum(suite);
    const maj = () => { const v = this.vuePilotage() + this.vueCap(); if (v === pil._v) return; pil._v = v; pil.innerHTML = v; this.brancherCap(pil, maj); pil.querySelectorAll('[data-ecran]').forEach((b) => { b.onclick = () => this.ouvrirEcran(b.dataset.ecran); }); };
    if (!this.jeu.tutoriel) suite.insertAdjacentHTML('beforeend', `<h4>${esc(this.U.elan.titre)}</h4><p class="petit">${esc(this.U.elan.aide)}</p>`);
    maj();
    this.ouvrirFeuille({ icone: 'stats', titre: U.titre, corps, maj });
  }

  ouvrirEvenement() {
    const tous = this.D.anecdotes.anecdotes;
    const liste = tous.filter((x) => /vlep|général|bureau/i.test(x.theme || ''));
    const source = liste.length ? liste : tous;
    const an = source[Math.floor(Math.random() * source.length)];
    const corps = `<p class="texte">${this.U.evenement.aucun}</p><div class="citation">${this.img('gerard', 'mini')}<p><small>${this.U.evenement.anecdote}</small><br>${esc(an.texte)}</p></div>`;
    this.ouvrirFeuille({ icone: 'evenement', titre: this.U.evenement.titre, corps });
  }

  ouvrirRegions(choisie) {
    this.conseil('regions');
    const j = this.jeu, e = j.e, G = this.D.regions, U = this.U.regions, P = this.D.reglages.prestige;
    const corps = h('div');
    const reseau = e.reseau || [];
    const nomR = (id) => (G.regions.find((x) => x.id === id) || {}).nom || id;
    // Étoiles de ville gagnées dans chaque région du réseau.
    const nEt = ((this.D.reglages.etoilesVille || {}).liste || []).length, etR = (id) => { const k = ((e.etoilesGagnees || {})[id] || []).length; return nEt ? `<span class="et-reseau">${'★'.repeat(k)}<i>${'★'.repeat(nEt - k)}</i></span>` : '★'; };
    corps.innerHTML = `<div class="carte-regions"></div><div class="info-region"></div>${this.lignePari()}
      <h4>${U.reseau}</h4>
      <p class="petit">${reseau.length ? reseau.map((a) => `${etR(a.region)} ${esc(nomR(a.region))}${a.ville ? ' · ' + esc(a.ville) : ''}`).join('<br>') + `<br>${etR(e.region)} <b>${esc(nomR(e.region))}${e.ville ? ' · ' + esc(e.ville) : ''}</b>` : esc(U.reseauVide)}</p>
      ${reseau.length ? `<p class="petit"><b>${remplir(U.bonusActuel, { p: Math.round((j.bonusReseau('prix') - 1) * 100), r: formatArgent(Math.round(j.revenuReseau())) })}</b></p>` : ''}
      ${reseau.length && j.R.direction ? `<h4>${U.meteoTitre || this.U.direction.meteo}</h4><p class="petit">${esc(this.U.direction.meteoAide)}</p><div class="meteo-reseau">${reseau.map((a) => { const m = j.meteoAgence(a.region), aide = ((e.direction || {}).aides || {})[a.region]; return `<div class="rangee meteo m-${m}"><span class="m-ico">${m === 'soleil' ? '☀' : m === 'nuages' ? '⛅' : '⛈'}</span><div class="large"><b>${esc(nomR(a.region))}</b><small>${esc(this.U.direction.etats[m])}${m === 'orage' && !aide ? ' · ' + esc(remplir(this.U.direction.entraideTexte, { p: formatArgent(j.R.direction.entraide.prix) })) : ''}</small></div>${m === 'orage' ? (aide ? `<em class="chrono">${esc(this.U.direction.aidee)}</em>` : `<button class="b-acheter" data-aider="${a.region}" ${e.argent < j.R.direction.entraide.prix ? 'disabled' : ''}>${esc(this.U.direction.aider)}</button>`) : ''}</div>`; }).join('')}</div>` : ''}
      ${j.empireComplet() ? `<p class="empire-complet">${remplir(U.complet, { n: j.etoilesReseau(), total: G.regions.length * nEt })}</p>` : ''}
      ${P ? `<p class="petit">${remplir(U.bonus, { p: Math.round(P.prixParAgence * 100), r: formatArgent((P.dividende || {}).base || 0), a: formatArgent(P.argentParAgence) })}</p>` : ''}`;
    corps.querySelectorAll('[data-aider]').forEach((b) => { b.onclick = () => { if (j.aiderAgence(b.dataset.aider)) { this.fermerFeuille(); setTimeout(() => this.ouvrirRegions(), 400); } }; });
    const z = corps.querySelector('.carte-regions'), info = corps.querySelector('.info-region');
    if (G.carte) {
      const C = G.carte, P = C.projection, K = { ...P, ...C.corse };
      const trace = (pts, p) => 'M' + pts.map(([lon, lat]) => `${(p.x0 + (lon - p.lon0) * p.kx).toFixed(1)},${(p.y0 + (p.lat0 - lat) * p.ky).toFixed(1)}`).join('L') + 'Z';
      z.insertAdjacentHTML('afterbegin', `<svg class="fond-france" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="ombre" d="${trace(C.france, P)}" transform="translate(0.6 1.2)"/><path class="ombre" d="${trace(C.corseContour, K)}" transform="translate(0.6 1.2)"/><path class="terre" d="${trace(C.france, P)}"/><path class="terre" d="${trace(C.corseContour, K)}"/></svg>`);
    }
    const montrer = (r) => {
      const et = j.etatRegion(r.id);
      let bas = '';
      if (et === 'ouverte') bas = `<p class="petit">★ ${r.id === e.region ? U.depart : U.ouverte}</p>`;
      else if (et === 'possible') bas = `<button class="b-acheter b-ouvrir-region">${U.ouvrir}<small>${formatArgent(j.prixRegion(r))} €</small></button>`;
      else bas = `<p class="petit">${this.img('cadenas', 'in')} ${et === 'avantRachat' ? U.avantRachat : remplir(U.pasAssez, { prix: formatArgent(j.prixRegion(r)) })}</p>`;
      const M = (r.regles || {}).mecanique || {};
      const rg = `<div class="regles-region">${M.texte ? `<p><b class="mecanique">${esc(U.mecanique)}</b> ${esc(M.texte)}</p>` : ''}${r.regles && r.regles.atout ? `<p><b class="atout">${U.atout}</b> ${esc(r.regles.atout.texte)}</p><p><b class="contrainte">${U.contrainte}</b> ${esc(r.regles.contrainte.texte)}</p>` : ''}</div>`;
      info.innerHTML = `<div class="rangee"><div class="large"><b>${esc(r.nom)}</b><br><small>${esc(r.clients || '')}${r.difficulte ? ' · ' + esc(remplir(U.difficulte, { d: r.difficulte.toLowerCase() })) : ''}</small>${et === 'possible' ? '' : bas}</div>${et === 'possible' ? bas : ''}</div>${rg}`;
      const b1 = info.querySelector('.b-ouvrir-region'); if (b1) b1.onclick = () => this.preparerDepart(r);
      for (const x of z.children) x.classList.toggle('choisie', x.dataset.r === r.id);
    };
    for (const r of G.regions) {
      const et = j.etatRegion(r.id);
      const b = h('button', 'region' + (et === 'ouverte' ? ' a-moi' : et === 'possible' ? ' possible' : ''), `${et === 'ouverte' ? '★' : et === 'possible' ? '＋' : this.img('cadenas', 'in')}<span>${esc(r.nom)}</span>`);
      b.dataset.r = r.id; b.style.left = r.x + '%'; b.style.top = r.y + '%';
      b.onclick = () => { montrer(r); requestAnimationFrame(() => { const v = corps.closest('.pg-vue'); if (v && this.pages && info.getBoundingClientRect().top > v.getBoundingClientRect().bottom - 20) this.pages.aller(1); }); };
      z.appendChild(b);
    }
    this.ouvrirFeuille({ icone: 'carte', titre: U.titre, corps });
    montrer(G.regions.find((r) => r.id === choisie) || G.regions.find((r) => j.etatRegion(r.id) === 'possible') || G.regions.find((r) => r.id === e.region) || G.regions[0]);
  }

  // 1.3 : de temps en temps, une expression locale de la région ou une blague de métier (pas plus d'une toutes les 6 minutes).
  blague() {
    const j = this.jeu, now = Date.now(); if (j.tutoriel || j.absence || now - (this._tBlague || 0) < 360000 || Math.random() > 0.3) return;
    if (!this.gerard.classList.contains('cache') || this.modale.classList.contains('vu')) return;
    const reg = (this.D.regions.regions || []).find((r) => r.id === j.e.region) || {};
    const vues = this._blaguesVues || (this._blaguesVues = new Set());
    const local = (reg.expressions || []).filter((t) => !vues.has(t)), autres = (this.T.gerard.humour || []).filter((t) => !vues.has(t));
    const liste = local.length && (Math.random() < 0.5 || !autres.length) ? local : autres; if (!liste.length) return;
    const t = liste[Math.floor(Math.random() * liste.length)]; vues.add(t); this._tBlague = now;
    this.direGerard(t, 7);
  }
  // 1.3 : lexique (textes.ui.lexique). Mots soulignés et touchables, posés après coup sur le DOM.
  preparerLexique() {
    const L = this.U.lexique; if (!L || this._lexObs) return;
    const auto = L.termes.map((t, i) => [i, t]).filter(([, t]) => t.auto !== false);
    const motifs = auto.map(([i, t]) => `(?<l${i}>${t.motif || t.mot.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`);
    this._lexRe = new RegExp(`(?<![\\p{L}\\d])(?:${motifs.join('|')})(?![\\p{L}\\d])`, 'gu');
    const zones = '.gerard, .modale, .f-corps';
    const passer = () => { this._lexPrevu = false; for (const z of this.racine.querySelectorAll(zones)) this.lexiquer(z); };
    this._lexObs = new MutationObserver(() => { if (!this._lexPrevu) { this._lexPrevu = true; requestAnimationFrame(passer); } });
    this._lexObs.observe(this.racine, { childList: true, subtree: true });
    // Un tap sur un mot : sa définition, sans déclencher ce qu'il y a dessous (page suivante de Gérard, choix…).
    this.racine.addEventListener('click', (ev) => {
      const m = ev.target.closest && ev.target.closest('.lex');
      const ouverte = this.racine.querySelector('.lex-bulle');
      if (ouverte) ouverte.remove();
      if (!m) return;
      ev.stopPropagation(); ev.preventDefault();
      const t = L.termes[+m.dataset.lex], b = h('div', 'lex-bulle', `<b>${esc(t.mot)}</b><span>${esc(t.def)}</span>`);
      this.racine.appendChild(b);
      const r = m.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, bw = Math.min(300, W - 24);
      b.style.width = bw + 'px'; b.style.left = Math.max(12, Math.min(W - bw - 12, r.left + r.width / 2 - bw / 2)) + 'px';
      const bh = b.offsetHeight; const dessus = r.top > H / 2 && r.top - 8 - bh > 10; b.style.top = (!dessus && r.bottom + 8 + bh < H - 10 ? r.bottom + 8 : Math.max(10, r.top - 8 - bh)) + 'px';
    }, true);
  }
  lexiquer(zone) {
    const re = this._lexRe; if (!re) return;
    const faits = new Set([...zone.querySelectorAll('.lex')].map((x) => x.dataset.lex));
    const w = document.createTreeWalker(zone, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.trim().length > 1 && !n.parentElement.closest('.lex, button, input, textarea, svg, .lex-bulle, .lexique b') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT) });
    const noeuds = []; while (w.nextNode()) noeuds.push(w.currentNode);
    for (const n of noeuds) {
      const v = n.nodeValue; re.lastIndex = 0; let m, pos = 0; const morceaux = [];
      while ((m = re.exec(v))) {
        const k = Object.keys(m.groups).find((g) => m.groups[g] !== undefined); const i = k.slice(1);
        if (faits.has(i)) continue;
        faits.add(i); morceaux.push([m.index, m[0], i]);
      }
      if (!morceaux.length) continue;
      const f = document.createDocumentFragment();
      for (const [ix, mot, i] of morceaux) {
        f.appendChild(document.createTextNode(v.slice(pos, ix)));
        const e = document.createElement('span'); e.className = 'lex'; e.dataset.lex = i; e.textContent = mot; f.appendChild(e);
        pos = ix + mot.length;
      }
      f.appendChild(document.createTextNode(v.slice(pos)));
      n.parentNode.replaceChild(f, n);
    }
  }
  ouvrirLexique() {
    const L = this.U.lexique, corps = h('div', 'lexique');
    corps.innerHTML = `<p class="petit">${esc(L.aide)}</p><div class="liste">${[...L.termes].sort((a, b) => a.mot.localeCompare(b.mot, 'fr')).map((t) => `<div class="rangee"><div class="large"><b>${esc(t.mot)}</b><small>${esc(t.def)}</small></div></div>`).join('')}</div>`;
    this.ouvrirFeuille({ icone: 'livre', titre: L.titre, corps });
  }

  ouvrirReglages() {
    const U = this.U.reglages, e = this.jeu.e, R = this.D.reglages;
    const corps = h('div');
    const son = this.options.son;
    corps.innerHTML = `
      ${son ? `<h4>${U.son}</h4><div class="segment s-son">${Object.entries(U.sons).map(([k, n]) => `<button data-v="${k}" class="${son.niveau === k ? 'choisi' : ''}">${esc(n)}</button>`).join('')}</div>
      <div class="rangee lisib"><div class="large"><b>${esc(U.sonVille)}</b><small>${esc(U.sonVilleAide)}</small></div><div class="segment s-ville">${['1', '0'].map((v) => `<button data-v="${v}" class="${(son.ville ? '1' : '0') === v ? 'choisi' : ''}">${v === '1' ? U.oui : U.non}</button>`).join('')}</div></div>` : ''}
      <h4>${U.difficulte}</h4><div class="segment s-diff">${Object.entries(R.difficulte).map(([k, d]) => `<button data-v="${k}" class="${e.difficulte === k ? 'choisi' : ''}">${esc(d.nom)}</button>`).join('')}</div>
      <p class="petit">${esc(R.difficulte[e.difficulte].texte)}</p>
      <h4>${U.qualite}</h4><div class="segment s-qual">${Object.entries(U.qualites).map(([k, n]) => `<button data-v="${k}" class="${this.options.qualite === k ? 'choisi' : ''}">${esc(n)}</button>`).join('')}</div>
      <h4>${U.lisibilite}</h4>
      ${[['texteGrand', 'me-texte-grand'], ['daltonien', 'me-daltonien']].map(([k, cle]) => `<div class="rangee lisib"><div class="large"><b>${esc(U[k])}</b></div><div class="segment s-lisib" data-cle="${cle}">${['1', '0'].map((v) => `<button data-v="${v}" class="${(localStorage.getItem(cle) === '1' ? '1' : '0') === v ? 'choisi' : ''}">${v === '1' ? U.oui : U.non}</button>`).join('')}</div></div>`).join('')}
      <h4>${U.sauvegardeTitre}</h4><p class="petit">${esc(U.sauvegardeAide)}</p>
      <button class="b-ligne b-export">💾 ${U.exporter}</button>
      <div class="deux"><button class="b-ligne b-import">📥 ${U.importer}</button>
      <button class="b-ligne b-logo">${this.logoSociete('in')} ${this.U.logo.modifier}</button>
      <button class="b-ligne b-partager">${esc(this.U.monde.partage.bouton)}</button>
      <button class="b-ligne b-installer">${this.U.installer.reglages}</button>
      <button class="b-ligne b-lexique">${U.lexique}</button>
      <button class="b-ligne b-conseils">💡 ${U.revoirConseils}</button>
      <button class="b-ligne b-bug">🐞 ${this.U.signaler.bouton}</button>
      <button class="b-ligne b-reco">↺ ${U.recommencer}</button></div><div class="zone-import"></div>
      <p class="version">${U.version} ${esc(this.version)}${this.options.chargement ? ` · ouverture en ${String(this.options.chargement).replace('.', ',')} s` : ''}</p>`;
    const choisir = (b) => b.parentNode.querySelectorAll('button').forEach((x) => x.classList.toggle('choisi', x === b));
    corps.querySelectorAll('.s-son button').forEach((b) => b.onclick = () => { son.regler(b.dataset.v); choisir(b); setTimeout(() => son.jouer('piece'), 120); });
    corps.querySelectorAll('.s-ville button').forEach((b) => b.onclick = () => { son.reglerVille(b.dataset.v === '1'); choisir(b); });
    corps.querySelectorAll('.s-diff button').forEach((b) => b.onclick = () => { e.difficulte = b.dataset.v; this.ouvrirReglages(); });
    corps.querySelectorAll('.s-lisib button').forEach((b) => b.onclick = () => {
      localStorage.setItem(b.parentNode.dataset.cle, b.dataset.v);
      this.options.lisibilite(localStorage.getItem('me-texte-grand') === '1', localStorage.getItem('me-daltonien') === '1');
      this._jauge = null; this.majJauge(); this.ouvrirReglages();
    });
    corps.querySelectorAll('.s-qual button').forEach((b) => b.onclick = () => { this.options.qualite = b.dataset.v; this.options.changerQualite(b.dataset.v); this.ouvrirReglages(); });
    corps.querySelector('.b-bug').onclick = () => this.signaler();
    corps.querySelector('.b-export').onclick = async () => {
      const code = exporterCode(e);
      try { await navigator.clipboard.writeText(code); this.montrerToast(U.exporte); }
      catch { const z = corps.querySelector('.zone-import'); z.innerHTML = ''; const t = h('textarea', 'copie'); t.value = code; t.readOnly = true; z.appendChild(t); t.select(); }
    };
    corps.querySelector('.b-import').onclick = () => {
      const z = corps.querySelector('.zone-import');
      z.innerHTML = `<p class="petit">${esc(U.importerAide)}</p><textarea class="copie" placeholder="ME1.…"></textarea><button class="b-petit b-import-ok">${U.importerOk}</button>`;
      z.querySelector('.b-import-ok').onclick = () => {
        const etat = importerCode(z.querySelector('textarea').value, this.D);
        if (!etat) { this.montrerToast(U.importerFaux); return; }
        if (confirm(U.importerConfirme)) this.options.demenager(etat);
      };
    };
    corps.querySelector('.b-logo').onclick = () => this.changerIdentite();
    corps.querySelector('.b-partager').onclick = () => this.partager();
    corps.querySelector('.b-installer').onclick = () => this.montrerInstallation();
    corps.querySelector('.b-lexique').onclick = () => { this.fermerFeuille(); setTimeout(() => this.ouvrirLexique(), 300); };
    corps.querySelector('.b-conseils').onclick = () => { e.drapeaux.conseils = {}; this.montrerToast(U.conseilsRemis); };
    corps.querySelector('.b-reco').onclick = () => { if (confirm(U.recommencerConfirme)) this.options.recommencer(); };
    corps.querySelector('.version').onclick = () => {
      if (++this.tapsVersion >= 5) { this.tapsVersion = 0; const on = this.options.basculerRapide(); this.montrerToast(on ? U.rapideOn : U.rapideOff); }
    };
    this.ouvrirFeuille({ icone: 'reglages', titre: U.titre, corps });
  }

  // ---------- 1.4 : vues de la ville : tourner, rue, clients, recettes ----------
  construireVues() {
    const U = this.U.vues, T = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    this.vues = h('div', 'vues', `<button class="v-ouvrir" aria-label="${esc(U.titre)}">${T('M12 3 21 8l-9 5-9-5zM3.5 12.3 12 17l8.5-4.7M3.5 16.3 12 21l8.5-4.7')}</button><div class="v-liste">${[['tourner', 'M20 12a8 8 0 1 1-2.6-5.9M20 3v4.5h-4.5'], ['rue', 'M9 21 10.5 4M15 21 13.5 4M12 6v2M12 11v2.5M12 17v3M3 21h18'], ['clients', 'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'], ['recettes', 'M5 20v-6M10 20V9M15 20v-8M20 20V4'], ['marche', 'M3 17l6-6 4 4 8-9M15 6h6v6'], ['photo', 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z']].map(([k, d]) => `<button data-vue="${k}">${T(d)}<span>${esc(U[k])}</span></button>`).join('')}</div>`);
    this.legende = h('div', 'v-legende cache'); this.racine.append(this.vues, this.legende);
    this.vues.querySelector('.v-ouvrir').onclick = () => { if (this.vues.classList.toggle('ouvert')) return; this.fermerVues(); };
    this.vues.querySelectorAll('[data-vue]').forEach((b) => b.onclick = () => {
      const k = b.dataset.vue; if (k === 'tourner') { this.moteur.tourner(1); return; }
      if (k === 'photo') { this.modePhoto(); return; }
      if (k === 'marche') { if (!this.jeu.marcheActif()) { this.montrerToast(remplir(this.U.marche.bientot, { n: this.D.reglages.marche.apresMissions })); return; } this.fermerVues(); this.ouvrirMarche(); return; }
      if (k === 'rue') { const on = b.classList.toggle('on'); this.moteur.vueRue(on); this.ctrl.viser(this.moteur.cible.clone(), on ? 2.3 : 1); return; }
      this.montrerCalque(this._calque === k ? null : k);
    });
  }
  fermerVues() { if (!this.vues) return; this.vues.classList.remove('ouvert'); this.vues.querySelectorAll('.on').forEach((b) => b.classList.remove('on')); this.montrerCalque(null); this.moteur.vueNormale(); }
  montrerCalque(k) {
    this._calque = k; this.racine.classList.toggle('en-calque', !!k); const U = this.U.vues, j = this.jeu; this.vues.querySelectorAll('[data-vue=clients],[data-vue=recettes]').forEach((b) => b.classList.toggle('on', b.dataset.vue === k));
    this.legende.classList.toggle('cache', !k); if (!k) { this.ville.calque(null); return; }
    const L = [], C = { jamais: '#8d97a6', servi: '#5db1ff', fidele: '#1f64f0', or: '#f3b51b', demande: '#ff7a2f' }, vus = new Set(j.affairesActives().map((a) => a.client));
    const cl = this.D.clients.clients.filter((c) => c.batiment && this.ville.batiments.has(c.batiment) && j.clientInstalle(c)), R = j.e.recettes || {}, max = Math.max(1, ...cl.map((c) => R[c.id] || 0));
    for (const c of cl) {
      if (k === 'clients') { const n = j.etoilesClient(c.id); L.push({ id: c.batiment, couleur: C[vus.has(c.id) ? 'demande' : n >= 3 ? 'or' : n ? 'fidele' : (j.e.parClient || {})[c.id] ? 'servi' : 'jamais'] }); }
      else { const v = R[c.id] || 0; L.push({ id: c.batiment, couleur: v ? (v > max * 0.6 ? '#1f9d57' : v > max * 0.25 ? '#6cc04a' : '#f3b51b') : '#8d97a6', hauteur: v ? 1.5 + 11 * v / max : 0 }); }
    }
    this.ville.calque(L);
    this.legende.innerHTML = k === 'clients' ? `<b>${esc(U.clients)}</b>` + Object.keys(C).map((x) => `<span><i style="background:${C[x]}"></i>${esc(U.legende[x])}</span>`).join('')
      : `<b>${esc(U.recettesTitre)}</b>` + (cl.filter((c) => R[c.id]).sort((a, b) => R[b.id] - R[a.id]).slice(0, 3).map((c, i) => `<span>${i + 1}. ${esc(c.nom)} · ${formatArgent(R[c.id])} €</span>`).join('') || `<span>${esc(U.recettesVide)}</span>`);
  }

  // ---------- 1.5 : résultat lisible par tous et crédibilité ----------
  vueMesure(a) {
    const M = this.jeu.mesure(a), U = this.U.credit; if (!M) return '';
    const m = this.jeu.metierDe(a).id, L = 62, x = Math.min(97, M.v * L);
    return `<div class="mesure me-${M.etat}"><div class="me-tete"><span>${esc(U.objets[m] || U.objets.autre)}</span><b>${esc(U.verdicts[M.etat])}</b></div><div class="me-barre"><i style="width:${x}%"></i><s style="left:${L}%"></s></div><small style="margin-left:${L}%">${esc(U.limite)}</small></div>`;
  }
  vueCredit(court) {
    const j = this.jeu, U = this.U.credit, K = this.D.reglages.credit; if (!j.creditActif()) return '';
    const c = Math.round(j.credit()), n = c >= K.seuilHaut ? 'haut' : c < K.seuilBas ? 'bas' : c < K.depart - 5 ? 'fragile' : 'moyen';
    return `${court ? '' : `<h4>${esc(U.titre)}</h4>`}<div class="credit cr-${n} ${court ? 'court' : ''}"><div><b>${esc(court ? U.titre : U.etats[n])}</b><strong>${c}<small> / 100</small></strong></div><div class="cr-barre"><i style="width:${c}%"></i></div></div>${court ? '' : `<p class="petit">${esc(U.aide)}</p>`}`;
  }
  // Ce que chaque réponse va changer, visible avant de choisir.
  pucesEffets(s, c, a) {
    if (!['pression', 'controle'].includes(s.declencheur.type)) return '';
    const f = c.effets || {}, U = this.U.credit.effets, L = [], argent = (f.argent || 0) + (f.argentPart && a ? Math.round(a.prix * f.argentPart / 10) * 10 : 0), sg = (n) => (n > 0 ? '+' : '−') + formatArgent(Math.abs(n));
    if (argent) L.push([argent > 0, sg(argent) + ' €']); if (f.credit) L.push([f.credit > 0, U.credit + ' ' + sg(f.credit)]); if (f.humeur) L.push([f.humeur > 0, U.humeur + ' ' + (f.humeur > 0 ? '▲' : '▼')]);
    if (f.dossier) L.push([false, U.risque]); if (f.hasard) L.push([null, U.hasard]);
    return `<span class="puces">${L.map(([b, t]) => `<em class="${b == null ? 'gris' : b ? 'bon' : 'mal'}">${esc(t)}</em>`).join('')}</span>`;
  }

  // ---------- 1.5 : jury, Mesures d'or, marché ----------
  // Ce que la série est devenue, avec ce que le client voulait vraiment si c'est raté.
  ligneVerdict(a) {
    const V = a.verdict, U = this.D.envies.ui; if (!V || (V.accord === 1 && !V.serie)) return '';
    const nom = this.D.reglages.rapport.styles.find((s) => s.id === V.voulu).nom, t = V.accord === 2 ? U.juste : V.accord === 1 ? U.garde : V.avant ? U.casse : U.rate;
    return `<p class="ju-plus"><em class="ac${V.accord}">${esc(remplir(t, { n: V.serie, style: nom }))}</em>${V.prime ? ` <b class="verdict-prime">+${formatArgent(V.prime)} €</b>` : ''}</p>`;
  }
  montrerJury(a) {
    const J = a.jury, j = this.jeu; if (!J || j.absence || document.hidden || this.modale.classList.contains('vu') || this.feuille.classList.contains('ouverte') || this.racine.classList.contains('en-recit')) return;
    const U = this.U.jury, ordre = ['labo', 'inspection', 'client', 'gerard'], c = j.client(a.client);
    if (this.carteJury) this.carteJury.remove(); clearTimeout(this._jury);
    const el = this.carteJury = h('button', 'jury', `<div class="ju-corps"><div class="ju-tete"><small>${esc(U.titre)}</small><b>${esc(c.nom)}</b></div><div class="ju-notes">${ordre.map((k, i) => `<div style="--i:${i}" class="${J.notes[k] >= 9 ? 'top' : J.notes[k] <= 4 ? 'faible' : ''}"><b>${J.notes[k]}</b><small>${esc(U.juges[k])}</small></div>`).join('')}</div>
      <div class="ju-total m-${J.mention}"><b><span class="ju-n">${J.total}</span><small> / 40</small></b><div><strong>${esc(U.mentions[J.mention])}</strong><span>${esc(U.avis[J.mention])}</span></div></div>
      ${this.ligneVerdict(a)}${J.record ? `<p class="ju-plus">★ ${esc(U.record)}</p>` : ''}${J.prime ? `<p class="ju-plus vert">${esc(U.prime)} : +${formatArgent(J.prime)} €</p>` : ''}</div>`);
    this.tamponner(el.querySelector('.ju-corps'), U.tampons[J.mention], J.mention);
    el.onclick = () => { el.classList.remove('vu'); setTimeout(() => el.remove(), 300); };
    this.racine.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('vu')));
    this.compter(el.querySelector('.ju-n'), J.total, 450, 900);
    if (J.mention === 'reference') setTimeout(() => this.confettis(el), 1500);
    this._jury = setTimeout(() => el.onclick(), 7500);
  }

  vueJury() {
    const j = this.jeu; if (!j.juryActif()) return '';
    const U = this.U.jury, R = this.D.reglages.jury, E = j.juryE(), nT = E.trophees.length;
    const nomM = (m) => (this.D.metiers.metiers.find((x) => x.id === m) || {}).nom || m;
    return `<h4>${esc(this.U.concours.titre)}</h4><p class="petit">${esc(((n) => remplir(n > 1 ? U.prochain : U.prochainUn, { e: E.edition, n }))(Math.max(1, j.tailleEdition() - E.enCours.nb)))}${nT ? ' · <b>' + esc(nT > 1 ? remplir(U.trophees, { n: nT }) : U.trophee) + '</b>' : ''}</p>
      <h4>${esc(U.mur)}</h4>${E.mur.length ? `<div class="mur">${E.mur.map((x) => `<div class="${x.total >= R.mentions[0].min ? 'or' : ''}"><b>${x.total}</b><span>${esc((j.client(x.client) || {}).nom || '')}</span><small>${esc(nomM(x.metier))}</small></div>`).join('')}</div>` : `<p class="petit">${esc(remplir(U.murVide, { n: (R.mentions.filter((x) => x.mur).pop() || {}).min }))}</p>`}`;
  }

  montrerConcours() {
    const j = this.jeu, r = j.e.jury.remise, U = this.U.concours, UJ = this.U.jury; if (!r) return;
    let k = -1; const total = r.prix.reduce((s, p) => s + p.prime, 0), nG = r.prix.filter((p) => p.gagne).length;
    const page = () => {
      const p = r.prix[k]; let html;
      if (k < 0) html = `<div class="co-coupe">${this.img('trophee')}</div><p class="m-texte">${esc(U.intro)}</p><button class="b-jaune">${esc(U.ouvrir)}</button>`;
      else if (p) html = `<h3>${esc(U.prix[p.id])}</h3><div class="co-liste">${p.classement.map((x, i) => `<div class="c-${x.camp}" style="--i:${3 - i}"><i>${i + 1}</i><span>${esc(U.camps[x.camp])}</span><b>${String(x.note.toFixed(1)).replace('.', ',')}</b></div>`).join('')}</div>
        <p class="co-verdict ${p.gagne ? 'gagne' : ''}">${esc(p.gagne ? U.gagne + ' +' + formatArgent(p.prime) + ' €' : remplir(U.perdu, { camp: U.campsDe[p.classement[0].camp] }))}</p><button class="b-jaune">${esc(U.suivant)}</button>`;
      else html = `<div class="co-coupe">${'★'.repeat(nG)}<i>${'★'.repeat(r.prix.length - nG)}</i></div><p class="m-texte">${esc(U.bilan[Math.min(3, nG)])}</p><p class="m-sous">${esc(U.carton[r.edition % U.carton.length])}</p><button class="b-jaune">${esc(total ? remplir(U.finGain, { p: formatArgent(total) }) : U.fin)}</button>`;
      this.modale.innerHTML = `<div class="modale concours"><small class="co-ed">${esc(remplir(U.edition, { n: r.edition }))}</small><div class="m-titre">${esc(U.titre)}</div>${html}</div>`;
      if (p && p.gagne) setTimeout(() => this.confettis(this.modale), 900);
      this.modale.querySelector('.b-jaune').onclick = () => { k++; if (k <= r.prix.length) return page(); this.modale.classList.remove('vu'); j.recupererConcours(); this.majBulles(); this.majHaut(); };
    };
    page(); this.modale.classList.add('vu');
  }

  pourCent(k) { const p = Math.round((k - 1) * 100); return (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p) + ' %'; }
  fleche(m) { const t = this.jeu.tendance(m); return `<i class="fl f${t}" aria-hidden="true">${t > 0 ? '▲' : t < 0 ? '▼' : '■'}</i>`; }
  courbe(L, base) { const a = Math.min(...L, base), b = Math.max(...L, base), y = (v) => (26 - 22 * (v - a) / ((b - a) || 1)).toFixed(1), haut = L[L.length - 1] >= base; return `<svg class="courbe ${haut ? 'h' : 'b'}" viewBox="0 0 92 30" aria-hidden="true"><line x1="0" x2="92" y1="${y(base)}" y2="${y(base)}"/><polyline points="${L.map((v, i) => (2 + 86 * i / (L.length - 1)).toFixed(1) + ',' + y(v)).join(' ')}"/><circle cx="88" cy="${y(L[L.length - 1])}" r="2.6"/></svg>`; }
  ouvrirMarche() {
    const j = this.jeu, U = this.U.marche, S = this.D.reglages.marche.supports, corps = h('div'); if (!j.marcheActif()) return;
    const maj = () => {
      const p = j.prixSupport(), n = j.e.supports || 0, avis = j.avisSupport(), mes = j.e.metiers || [j.e.metier];
      const html = `<p class="petit">${esc(U.aide)}</p><h4>${esc(U.metiers)}</h4>${mes.map((id) => ({ id, k: j.cours(id) })).sort((a, b) => b.k - a.k).map(({ id, k }) => `<div class="rangee cours"><div class="large"><b>${esc((this.D.metiers.metiers.find((x) => x.id === id) || {}).nom || id)}</b><small class="${k >= 1 ? 'vert' : 'rouge'}">${this.fleche(id)} ${this.pourCent(k)}</small></div>${this.courbe(j.historique(id), 1)}${mes.length > 1 ? `<button class="b-acheter ${j.e.vise === id ? 'vise' : ''}" data-vise="${id}">${esc(j.e.vise === id ? U.vise : U.viser)}</button>` : ''}</div>`).join('')}${mes.length > 1 ? `<p class="petit">${esc(U.viseAide)}</p>` : ''}
        <h4>${esc(U.supports)}</h4><p class="petit">${esc(U.supportsAide)}</p><div class="rangee cours"><div class="large"><b>${esc(remplir(U.unite, { p }))}</b><small>${esc(remplir(U.stock, { n, max: S.max }))}</small></div>${this.courbe(j.historique('supports'), S.prix)}</div><p class="avis a-${avis}">${esc(U.avis[avis])}</p>
        <div class="lots">${S.lots.map((l) => `<button class="b-acheter" data-lot="${l}" ${n + l > S.max || j.e.argent < l * p ? 'disabled' : ''}>${esc(n + l > S.max ? U.plein : remplir(U.acheter, { n: l, p: formatArgent(l * p) }))}</button>`).join('')}</div>`;
      if (corps._v === html) return; corps._v = html; corps.innerHTML = html;
      corps.querySelectorAll('[data-vise]').forEach((b) => { b.onclick = () => { j.viser(b.dataset.vise); maj(); }; });
      corps.querySelectorAll('[data-lot]').forEach((b) => { b.onclick = () => { if (j.acheterSupports(Number(b.dataset.lot))) { maj(); this.majHaut(); } }; });
    };
    maj(); this.ouvrirFeuille({ icone: 'stats', titre: U.titre, corps, maj });
  }

  // ---------- 1.4 : logo de la société ----------
  logoSociete(cls) { return svgLogo(this.D.reglages.logo, this.jeu.logo(), this.jeu.nomSociete(), cls); }
  // Fenêtre posée au-dessus de tout (même de l'écran de départ).
  // Un souci : le joueur écrit une phrase, le jeu ajoute de quoi comprendre, et le partage du téléphone l'envoie à qui il veut.
  signaler() {
    const U = this.U.signaler, j = this.jeu, E = JSON.parse(localStorage.getItem('me-erreurs') || '[]'), app = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    const { m, fermer } = this.surModale(`<div class="m-titre">${esc(U.titre)}</div><p class="m-sous">${esc(U.sous)}</p><textarea class="sig-texte" rows="4" maxlength="500" placeholder="${esc(U.exemple)}"></textarea><button class="b-jaune">${esc(U.envoyer)}</button><button class="b-lien sig-non">${esc(this.U.fermer)}</button>`, 'signaler');
    m.querySelector('.sig-non').onclick = fermer;
    m.querySelector('.b-jaune').onclick = async () => {
      const t = m.querySelector('.sig-texte').value.trim() || U.vide, ap = (navigator.userAgent.match(/iPhone OS [\d_]+|iPad|Android [\d.]+(?:; [^;)]+)?|Windows NT|Macintosh/) || ['?'])[0].replace(/_/g, '.');
      const msg = [`${U.entete} : ${t}`, '', `v${this.version} · ${ap} · ${app ? 'app' : 'navigateur'} · ${innerWidth}×${innerHeight} (écran ${screen.width}×${screen.height}, vu ${Math.round((window.visualViewport || {}).height || 0)}) · ${this.moteur.qualiteNom} · ${Math.round(this.moteur.fps || 0)} i/s`, `${j.e.metier} · ${j.e.ville || j.e.region} · ${j.e.stats.missions} missions`, ...E.slice(-3).map((x) => '⚠ ' + x)].join('\n');
      try { if (navigator.share) await navigator.share({ text: msg }); else { await navigator.clipboard.writeText(msg); this.montrerToast(U.copie); } fermer(); }
      catch (x) { if (x && x.name === 'AbortError') return; const z = m.querySelector('.sig-texte'); z.value = msg; z.select(); this.montrerToast(U.aMain); }
    };
  }
  surModale(html, cls) { const f = h('div', 'modale-fond vu sur-modale'); f.innerHTML = `<div class="modale ${cls}">${html}</div>`; this.racine.appendChild(f); const o = new MutationObserver(() => f.isConnected ? ajusterFenetre(f) : o.disconnect()); o.observe(f, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); requestAnimationFrame(() => ajusterFenetre(f)); return { f, m: f.firstElementChild, fermer: () => f.remove() }; }
  // depart = { nom, logo } : réglage avant la partie ; sinon, modification en cours de partie.
  editerLogo(fini, depart) {
    const U = this.U.logo, L = this.D.reglages.logo, j = this.jeu;
    let nom = depart ? depart.nom : j.nomSociete(), l = { ...j.logo(depart ? depart.logo : undefined) };
    const { m, fermer } = this.surModale(`<div class="m-titre">${esc(U.titre)}</div><p class="m-sous">${esc(U.sous)}</p>
      <div class="logo-apercu"></div>
      <div class="logo-corps"><label class="champ"><small>${esc(U.nom)}</small><input class="l-nom" maxlength="24" value="${esc(nom)}" autocomplete="off"></label><div class="logo-choix"></div></div>
      <button class="b-ligne l-hasard">${esc(U.hasard)}</button>
      <div class="l-pied"><button class="b-gris l-non">${esc(U.annuler)}</button><button class="b-jaune l-ok">${esc(U.valider)}</button></div>`, 'logo-atelier');
    const dessin = (x) => svgLogo(L, { ...l, ...x }, nom);
    const apercu = () => { m.querySelector('.logo-apercu').innerHTML = `${dessin({})}<b>${esc(nom || this.U.depart.nomDefaut)}</b>`; };
    const choix = () => {
      const z = m.querySelector('.logo-choix'), pos = [...z.querySelectorAll('.l-rang')].map((x) => x.scrollLeft);
      const rang = (cle, liste, rendu) => `<small class="champ-titre">${esc(U[cle])}</small><div class="l-rang" data-cle="${cle}">${liste.map((x) => rendu(x)).join('')}</div>`;
      const forme = (cle) => (x) => `<button data-v="${x.id}" class="l-dessin ${l[cle] === x.id ? 'choisi' : ''}" aria-label="${esc(x.nom)}">${dessin({ [cle]: x.id })}</button>`;
      const couleur = (cle) => (x) => `<button data-v="${x}" class="l-couleur ${l[cle] === x ? 'choisi' : ''}" style="--c:${x}" aria-label="${x}" ${x === l[cle === 'fond' ? 'encre' : 'fond'] ? 'disabled' : ''}></button>`;
      z.innerHTML = rang('forme', L.formes, forme('forme')) + rang('motif', L.motifs, forme('motif')) + rang('fond', L.fonds, couleur('fond')) + rang('encre', L.encres, couleur('encre'));
      z.querySelectorAll('.l-rang').forEach((x, i) => { x.scrollLeft = pos[i] || 0; });
      z.querySelectorAll('button').forEach((b) => b.onclick = () => { l = { ...l, [b.parentNode.dataset.cle]: b.dataset.v }; apercu(); choix(); });
    };
    apercu(); choix();
    m.querySelector('.l-nom').oninput = (ev) => { nom = ev.target.value.trim(); apercu(); choix(); };
    m.querySelector('.l-hasard').onclick = () => {
      const un = (t) => t[Math.floor(Math.random() * t.length)], lum = (c) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11); };
      const fond = un(L.fonds), lisibles = L.encres.filter((c) => Math.abs(lum(c) - lum(fond)) > 85);
      l = { forme: un(L.formes).id, motif: un(L.motifs).id, fond, encre: un(lisibles.length ? lisibles : L.encres) }; apercu(); choix();
    };
    m.querySelector('.l-non').onclick = fermer;
    m.querySelector('.l-ok').onclick = () => { fermer(); fini({ nom: nom || this.U.depart.nomDefaut, logo: l }); };
  }
  changerIdentite() { this.editerLogo((x) => { this.jeu.choisirIdentite(x); this.montrerToast(this.U.logo.fait); if (this._majFeuille) this._majFeuille(true); this.fermerFeuille(); }); }

  // ---------- 1.4 : mettre le jeu sur l'écran d'accueil (iPhone et Android) ----------
  montrerInstallation(fini) {
    const U = this.U.installer, ua = navigator.userAgent;
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    let sys = ios ? 'iphone' : 'android';
    const trait = (d, plus = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/>${plus}</svg>`;
    const I = { partager: trait('M12 15V3M8 6.5 12 2.8l4 3.7M8 10H6v11h12V10h-2'), plus: trait('M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM12 8v8M8 12h8'), points: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>', appli: '<img src="icons/icon-192.png" alt="">' };
    const { m, fermer } = this.surModale('', 'installation');
    const finir = () => { fermer(); fini && fini(); };
    const rendre = () => {
      const offre = sys === 'android' && this.options.offreInstallation && this.options.offreInstallation(), E = sys === 'iphone' ? U.etapesIphone : U.etapesAndroid;
      m.innerHTML = `<img class="i-icone" src="icons/icon-192.png" alt=""><div class="m-titre">${esc(U.titre)}</div><p class="m-sous">${esc(U.sous)}</p>
        <div class="segment i-sys">${['iphone', 'android'].map((k) => `<button data-v="${k}" class="${sys === k ? 'choisi' : ''}">${esc(U[k])}</button>`).join('')}</div>
        ${offre ? `<button class="b-jaune i-direct">${esc(U.bouton)}</button>` : `<ol class="i-etapes">${E.map((x) => `<li><span class="i-picto ${x.icone}">${I[x.icone]}</span><div><b>${esc(x.titre)}</b><small>${esc(x.texte)}</small></div></li>`).join('')}</ol>`}
        <p class="i-note">${esc(sys === 'iphone' ? U.noteIphone : U.noteAndroid)}</p>
        <button class="b-ligne i-suite">${esc(fini ? U.plusTard : this.U.fermer)}</button>`;
      m.querySelectorAll('.i-sys button').forEach((b) => b.onclick = () => { sys = b.dataset.v; rendre(); });
      m.querySelector('.i-suite').onclick = finir;
      const d = m.querySelector('.i-direct'); if (d) d.onclick = async () => { offre.prompt(); const r = await offre.userChoice.catch(() => null); this.options.oublierOffre(); if (r && r.outcome === 'accepted') finir(); else rendre(); };
    };
    rendre();
  }

  // ---------- Départ : région, ville, nom de l'entreprise ----------
  montrerDepart(fini) {
    const G = this.D.regions, U = this.U.depart, R = this.D.reglages, e = this.jeu.e;
    let region = G.regions.find((r) => r.id === G.regionDepart) || G.regions[0];
    let diff = e.difficulte;
    this.modale.innerHTML = `<div class="modale depart">
      <div class="m-titre">${esc(U.titre)}</div>
      <p class="m-sous">${esc(U.sous)}</p>
      <button class="depart-logo"><span></span><b></b><small>${esc(this.U.logo.creer)}</small></button>
      <label class="champ"><small>${esc(U.nom)}</small><input class="s-nom" maxlength="24" value="${esc(U.nomDefaut)}"></label>
      <small class="champ-titre">${esc(U.metier)}</small>
      <div class="metiers"><button class="metier choisi" data-m="vlep">${this.img('labo')}<b>${esc(U.vlep)}</b><small>${esc(U.vlepTexte)}</small></button><button class="metier" data-m="rejets">${this.img('voiture')}<b>${esc(U.rejets)}</b><small>${esc(U.rejetsTexte)}</small></button><button class="metier" data-m="ssp">${this.img('carte')}<b>${esc(U.ssp)}</b><small>${esc(U.sspTexte)}</small></button></div>
      <details class="repli depart-plus"><summary>${esc(U.lieu)} : <b class="s-lieu"></b><small>${esc(U.plus)}</small></summary>
      <small class="champ-titre">${esc(U.region)}</small><div class="puces defile s-region">${G.regions.map((r) => `<button data-r="${r.id}" class="${r.id === region.id ? 'choisi' : ''}">${esc(r.nom)}</button>`).join('')}</div>
      <small class="champ-titre">${esc(U.ville)}</small><div class="puces s-ville"></div>
      <small class="champ-titre">${esc(U.difficulte)}</small>
      <div class="segment s-diff">${Object.entries(R.difficulte).map(([k, d]) => `<button data-v="${k}" class="${diff === k ? 'choisi' : ''}">${esc(d.nom)}</button>`).join('')}</div>
      <p class="petit diff-texte"></p></details>
      <button class="b-jaune">${esc(U.bouton)}</button></div>`;
    const m = this.modale;
    let logo = this.jeu.logo();
    const champNom = m.querySelector('.s-nom'), majLogo = () => { const n = champNom.value.trim() || U.nomDefaut; m.querySelector('.depart-logo span').innerHTML = svgLogo(R.logo, logo, n); m.querySelector('.depart-logo b').textContent = n; };
    majLogo(); champNom.oninput = majLogo;
    m.querySelector('.depart-logo').onclick = () => this.editerLogo((x) => { logo = x.logo; champNom.value = x.nom; majLogo(); }, { nom: champNom.value.trim() || U.nomDefaut, logo });
    let ville = region.villes[0]; const lieu = () => { m.querySelector('.s-lieu').textContent = ville; };
    const villes = () => {
      lieu(); const z = m.querySelector('.s-ville'); z.innerHTML = region.villes.map((v) => `<button class="${v === ville ? 'choisi' : ''}">${esc(v)}</button>`).join('');
      z.querySelectorAll('button').forEach((b, i) => b.onclick = () => { ville = region.villes[i]; lieu(); z.querySelectorAll('button').forEach((x) => x.classList.toggle('choisi', x === b)); });
    };
    const diffs = () => { m.querySelectorAll('.s-diff button').forEach((b) => b.classList.toggle('choisi', b.dataset.v === diff)); m.querySelector('.diff-texte').textContent = R.difficulte[diff].texte; };
    villes(); diffs();
    m.querySelectorAll('.s-region button').forEach((b) => b.onclick = () => { region = G.regions.find((r) => r.id === b.dataset.r); ville = region.villes[0]; m.querySelectorAll('.s-region button').forEach((x) => x.classList.toggle('choisi', x === b)); villes(); });
    requestAnimationFrame(() => m.querySelector('.s-region .choisi')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
    m.querySelectorAll('.s-diff button').forEach((b) => b.onclick = () => { diff = b.dataset.v; diffs(); });
    let metier = 'vlep';
    m.querySelectorAll('.metier').forEach((b) => b.onclick = () => { metier = b.dataset.m; m.querySelectorAll('.metier').forEach((x) => x.classList.toggle('choisi', x === b)); });
    m.classList.add('vu');
    m.querySelector('.b-jaune').onclick = () => {
      const nom = m.querySelector('.s-nom').value.trim() || U.nomDefaut;
      this.jeu.choisirDepart({ region: region.id, ville, nomEntreprise: nom, difficulte: diff, metier, logo });
      m.classList.remove('vu');
      fini && fini();
    };
  }

  // ---------- Scène à choix : une carte au centre, deux ou trois boutons ----------
  // Choix d'un talent à l'étoile gagnée : deux cartes, une décision.
  montrerTalent(t) {
    const j = this.jeu, U = this.U.talents; if (!(t.talentChoix || []).length || this.modale.classList.contains('vu')) return;
    const sous = remplir(t.joueur ? U.sousToi : U.sous, { prenom: t.prenom, n: t.etoiles });
    this.modale.innerHTML = `<div class="modale scene talents">
      <div class="s-tete">${this.img(t.joueur ? 'perso' : 'client', 'mini')}<div><small>${esc(U.titre)}</small><div class="m-titre">${esc(t.prenom)} <span class="etoiles">${'★'.repeat(t.etoiles)}</span></div></div></div>
      <p class="s-texte">${esc(sous)}</p>
      <div class="s-choix">${t.talentChoix.map((id) => { const T = j.talent(id); return `<button class="b-choix b-talent-carte" data-tc="${id}"><span class="t-picto">${T.picto}</span><b>${esc(T.nom)}</b><small>${esc(T.texte)}</small></button>`; }).join('')}</div>
    </div>`;
    this.modale.classList.add('vu');
    this.modale.querySelectorAll('[data-tc]').forEach((b) => b.onclick = () => { if (j.choisirTalent(t.id, b.dataset.tc)) { this.modale.classList.remove('vu'); this.confettis && this.confettis(b); const n = j.talentsEnAttente()[0]; if (n) setTimeout(() => this.montrerTalent(n), 500); } });
  }
  montrerScene() {
    const j = this.jeu; if (!j.e.scene) return;
    const s = j.sceneJouee(); const U = this.U.scene;
    const a = j.affaire(j.e.scene.affaire);
    const vars = { part: Math.round((j.e.parts || {}).jaunes || 0), client: a ? j.client(a.client).nom : '', part30: a ? formatArgent(Math.round(a.prix * 0.3 / 10) * 10) : '', ...(j.e.scene.vars || {}) };
    if (vars.montant != null) vars.montant = formatArgent(vars.montant);
    this.modale.innerHTML = `<div class="modale scene">
      <div class="s-tete">${this.img(a ? 'client' : 'gerard', 'mini')}<div><small>${esc(a ? U.imprevu : U.decision)}</small><div class="m-titre">${esc(s.titre)}</div></div></div>
      <p class="s-texte">${esc(remplir(s.texte, vars)).replace(/« /g, "«\u00a0").replace(/ ([»?!:;])/g, "\u00a0$1")}</p>
      ${s.declencheur.type === 'pression' && a ? this.vueMesure(a) : ''}
      ${s.gerard ? `<p class="s-gerard"><b>Gérard</b> « ${esc(s.gerard)} »</p>` : ''}
      ${['pression', 'controle'].includes(s.declencheur.type) ? this.vueCredit(true) : ''}
      ${(() => { const d = j.delaiImprevu(), c = d != null && j.choixParDefaut(); if (!c) return ''; const f = new Date(Date.now() + j.enReel(Math.max(0, d)) * 1000); return `<p class="s-delai">${this.img('chrono', 'in')} ${esc(remplir(this.U.tranche.delai, { h: f.getHours() + ' h ' + String(f.getMinutes()).padStart(2, '0'), c: remplir(c.texte, vars) }))}</p>`; })()}
      <div class="s-choix">${s.choix.filter((c) => !(c.condition && (c.condition.pasDansEquipe || c.condition.localEst)) || j.choixPossible(c)).map((c) => `<button class="b-choix" data-c="${c.id}" ${j.choixPossible(c) ? '' : 'disabled'}>${esc(remplir(c.texte, vars))}${j.choixPossible(c) ? '' : `<small>${U.indisponible}</small>`}${this.pucesEffets(s, c, a)}</button>`).join('')}</div></div>`;
    this.modale.classList.add('vu');
    this.modale.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => {
      const r = j.choisir(b.dataset.c); if (!r) return;
      this._reponseOuverte = true;
      const m = this.modale.querySelector('.modale');
      m.querySelector('.s-choix').innerHTML = `<p class="s-reponse">${esc(r.reponse)}</p>${r.resultat ? `<p class="s-resultat">${esc(r.resultat)}</p>` : ''}<button class="b-jaune">${U.continuer}</button>`;
      const g = m.querySelector('.s-gerard'); if (g) g.remove();
      m.querySelector('.b-jaune').onclick = () => {
        this._reponseOuverte = false; this.modale.classList.remove('vu'); this.majBulles(); if (this.interieur) this.interieur.peupler();
        if (r.fin) setTimeout(() => this.montrerFinChapitre(r.fin), 300);
        else if (j.e.scene) setTimeout(() => this.montrerScene(), 400); // scène arrivée pendant la lecture
        else if (j.talentsEnAttente().length) setTimeout(() => this.montrerTalent(j.talentsEnAttente()[0]), 400);
      };
    });
  }

  montrerFinChapitre(f) {
    this.modale.innerHTML = `<div class="modale fin-chapitre">
      <div class="trophee">${this.img('trophee', 'grand')}</div>
      <div class="m-titre">${esc(f.titre)}</div><p class="m-sous">${esc(f.sousTitre)}</p>
      <div class="j-grande">${['bleus', 'jaunes', 'verts', 'rouges', 'independants'].map((c) => `<i style="width:${this.jeu.e.parts[c]}%;background:${this.D.reglages.parts.couleurs[c]}"></i>`).join('')}</div>
      <p class="s-gerard"><b>Gérard</b> « ${esc(f.gerard)} »</p>
      <button class="b-jaune">${esc(f.bouton)}</button></div>`;
    this.modale.classList.add('vu');
    this.confettis(this.modale.querySelector('.trophee'));
    this.modale.querySelector('.b-jaune').onclick = () => this.modale.classList.remove('vu');
  }

  // ---------- Pendant ton absence ----------
  montrerBilan() {
    const j = this.jeu, B = j.e.bilanJour; if (!B) return;
    if (this.modale.classList.contains('vu') || j.e.scene) { setTimeout(() => this.montrerBilan(), 3000); return; }
    const U = this.U.bilan, res = B.chiffre - B.depenses, K = this.D.defis.bonusTroisDefis;
    const ligne = (nom, val, cls = '') => `<div class="bl-ligne"><span>${esc(nom)}</span><b class="${cls}">${val}</b></div>`;
    this.modale.innerHTML = `<div class="modale bilan">
      <div class="m-titre">${esc(U.titre)}</div>
      <div class="bl-etoiles">${[0, 1, 2].map((i) => `<span class="${i < B.reussis ? 'on' : ''}">★</span>`).join('')}</div>
      <p class="m-texte">${esc(U.phrases[Math.min(3, B.reussis)])}</p>
      <div class="bl-liste">${ligne(U.missions, B.missions)}${ligne(U.chiffre, '+' + formatArgent(B.chiffre) + ' €', 'vert')}${ligne(U.depenses, '−' + formatArgent(B.depenses) + ' €', 'rouge')}${ligne(U.benefice, (res >= 0 ? '+' : '−') + formatArgent(Math.abs(res)) + ' €', res >= 0 ? 'vert' : 'rouge')}${ligne(U.retards, B.retards, B.retards ? 'rouge' : '')}${ligne(U.contestations, B.contestations, B.contestations ? 'rouge' : '')}${ligne(U.defis, B.reussis + ' / ' + B.total)}</div>
      ${B.bonus ? `<p class="m-sous">${esc(remplir(U.bonus, { argent: formatArgent(K.argent) }))}</p>` : ''}
      <button class="b-jaune">${esc(B.bonus ? U.boutonBonus : U.bouton)}</button></div>`;
    this.modale.classList.add('vu');
    const b = this.modale.querySelector('.b-jaune');
    b.onclick = () => { const g = j.fermerBilan(); this.modale.classList.remove('vu'); if (g) { this.flotter(`+${formatArgent(g)}`, 'gainvol'); this.pluieDePieces(b, 10); } this.majBulles(); };
  }

  montrerAbsence(secondes, gain, r = {}) {
    if (this.jeu.visiteFinie()) this.jeu.cloreVisite(); // visite finie pendant l'absence : le bilan du retour la remplace
    const T = this.T.absence, UA = this.U.absence;
    const ligne = (nom, val, cls = '') => `<div class="bl-ligne"><span>${esc(nom)}</span><b class="${cls}">${val}</b></div>`;
    const detail = r.charges != null ? `<div class="bl-liste">${ligne(UA.devis, r.devis)}${ligne(UA.missions, r.missions)}${ligne(UA.encaisse, '+' + formatArgent(Math.round(r.encaisse)) + ' €', 'vert')}${ligne(UA.charges, '−' + formatArgent(r.charges) + ' €', 'rouge')}${r.frais ? ligne(UA.frais, '−' + formatArgent(r.frais) + ' €', 'rouge') : ''}${ligne(UA.net, (gain >= 0 ? '+' : '−') + formatArgent(Math.abs(gain)) + ' €', gain >= 0 ? 'vert' : 'rouge')}</div>${r.gerants ? '' : `<p class="alerte">${esc(UA.conseil)}</p>`}${this.jeu.capaciteCoffre() ? (() => { const c = this.jeu.capaciteCoffre(), g = Math.round(this.jeu.e.coffre); return `<div class="caisse-ligne"><small>${esc(remplir(UA.caisse, { g: formatArgent(g), c: formatArgent(c) }))}</small><div class="barre"><i style="width:${Math.round(Math.min(1, g / c) * 100)}%"></i></div></div>`; })() : ''}${r.perdu > 0 ? `<p class="alerte">${esc(remplir(UA.perdu, { p: formatArgent(r.perdu) }))}</p>` : ''}${(r.tranches || []).length ? `<div class="bl-tranches"><b>${esc(this.U.tranche.titre)}</b>${r.tranches.map((x) => `<p><b>${esc(x.titre)}</b> → ${esc(x.choix)}<br><small>${esc(x.reponse)}</small></p>`).join('')}</div>` : ''}` : '';
    const hres = Math.floor(secondes / 3600), min = Math.round((secondes % 3600) / 60);
    const duree = hres ? `${hres} h ${String(min).padStart(2, '0')}` : `${min} min`;
    this.modale.innerHTML = `<div class="modale">
      <div class="m-titre">${esc(T.titre)}</div>
      <p class="m-sous">${this.U.absence.parti} ${duree}</p>
      <img class="m-coffre" src="${this.I.coffre}" alt="">
      <p class="m-texte">${esc(gain > 0 ? T.texte : gain < 0 ? T.perte : T.rien)}</p>
      ${gain > 0 ? `<div class="m-gain">${this.img('piece')}+${formatArgent(gain)}</div>` : ''}
      ${detail}
      ${this.jeu.e.bilanJour ? `<p class="m-sous bilan-veille">${esc(this.U.bilan.titre)} : ${[0, 1, 2].map((i) => `<i class="${i < this.jeu.e.bilanJour.reussis ? 'on' : ''}">★</i>`).join('')} · ${this.jeu.e.bilanJour.missions} ${esc(this.U.bilan.missions.toLowerCase())}</p>` : ''}
      <button class="b-jaune">${esc(gain > 0 ? T.bouton : this.U.fermer)}</button></div>`;
    this.modale.classList.add('vu');
    const recolter = this.modale.querySelector('.b-jaune'), coffre = this.modale.querySelector('.m-coffre'); let pris = false;
    const finir = () => {
      const g = this.jeu.recolter() + (this.jeu.e.bilanJour ? this.jeu.fermerBilan() : 0);
      this.modale.classList.remove('vu');
      if (g > 0) this.flotter(`+${formatArgent(g)}`, 'gainvol');
      if (g > 0) this.feter('agence');
      setTimeout(() => { const v = this._nouveautesApres; if (v) { this._nouveautesApres = null; this._pointApres = true; this.montrerNouveautes(v); } else if (this.jeu.e.scene) this.montrerScene(); else this.montrerPointJour(); }, 700);
    };
    recolter.onclick = () => { if (pris) return; pris = true; if (gain > 0) this.viderCoffre(coffre, finir); else finir(); };
    coffre.onclick = recolter.onclick;
  }

  // Le point de Gérard : trois choses utiles à faire aujourd'hui, et l'heure à laquelle revenir.
  montrerPointJour() {
    this.jeu.debutVisite(); const but = this.vueBut();
    const L = this.jeu.prioritesDuJour().slice(0, this.jeu.capModifiable() ? 1 : 2); if (!L.length || this.modale.classList.contains('vu')) return;
    const U = this.U.pointJour, dj = this.jeu.prochaineDecision();
    const heure = this.heure(Date.now() + (dj == null ? 0 : this.jeu.enReel(dj)) * 1000);
    const icone = (i) => (this.I[i] ? this.img(i, 'mini') : this.img('etoile', 'mini'));
    this.modale.innerHTML = `<div class="modale point-jour">
      <div class="citation">${this.img('gerard', 'mini')}<div><div class="m-titre">${esc(U.titre)}</div><p class="m-sous">${esc(U.sous)}</p></div></div>
      ${but}<div class="liste">${L.map((p, i) => `<button class="rangee pj" data-i="${i}">${icone(p.icone)}<span>${esc(remplir(U[p.id], Object.fromEntries(Object.entries(p.v || {}).map(([k, v]) => [k, typeof v === 'number' ? formatArgent(v) : v]))))}</span><b>›</b></button>`).join('')}</div>
      ${this.jeu.capModifiable() ? this.vueCap() : ''}
      <p class="petit pj-revenir">${this.img('chrono', 'in')} ${esc(this.texteCaisse() || remplir(U.revenir, { heure }))}</p>
      <button class="b-jaune">${esc(U.ok)}</button></div>`;
    this.modale.classList.add('vu');
    const fermer = () => this.modale.classList.remove('vu');
    this.modale.querySelector('.b-jaune').onclick = fermer;
    this.modale.querySelectorAll('.pj').forEach((b) => { b.onclick = () => { fermer(); this.ouvrirEcran(L[+b.dataset.i].ecran); }; });
    this.brancherCap(this.modale, () => { const c = this.jeu.cap(); this.modale.querySelectorAll('[data-cap]').forEach((b) => { b.disabled = true; b.classList.toggle('choisi', b.dataset.cap === c.id); }); });
  }
}

Object.assign(Interface.prototype, Effets, EcransStyle, EcransVisite, EcransVie, EcransMonde, EcransBureau, EcransTerrains, EcransAmenagements, EcransAteliers, EcransSurPlace, EcransVoisins, EcransGuide, EcransParis, EcransDrone, EcransEmpire);
