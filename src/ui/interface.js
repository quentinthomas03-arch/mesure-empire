// Interface : pastilles du haut, colonne de droite, gros bouton, bulles 3D, feuilles du bas, fenêtres.
import * as THREE from 'three';
import { formatArgent, dateDeJeu, NOMS_SAISONS, prixDevis, chanceDevis, coutsMission } from '../logic/regles.js';

const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const SAISON_PICTO = { hiver: '❄️', printemps: '🌱', ete: '☀️', automne: '🍂' };

export class Interface {
  constructor({ jeu, D, moteur, ville, icones, version, options }) {
    this.jeu = jeu; this.D = D; this.T = D.textes; this.U = D.textes.ui; this.moteur = moteur; this.ville = ville; this.I = icones;
    this.version = version; this.options = options; // { qualite, changerQualite(q), recommencer(), modeRapide(bool) }
    this.racine = document.getElementById('ui'); this.ancres = document.getElementById('ancres');
    this.bulles = new Map(); this.tapsVersion = 0;
    this.construire();
    this.brancher();
    this.majHaut(true);
  }

  img(nom, cls = '') { return `<img class="ico ${cls}" src="${this.I[nom] || ''}" alt="">`; }

  // ---------- Construction ----------
  construire() {
    const R = this.racine;
    this.haut = h('div', 'haut');
    this.haut.innerHTML = `
      <div class="pastille p-argent">${this.img('piece')}<div class="p-col"><span class="montant">0</span><span class="gain">+0${this.U.parMinute}</span></div></div>
      <div class="pastille p-date"><div class="p-col"><span class="jour"></span><span class="saison"></span></div></div>
      <div class="pastille p-rep">${this.img('etoile')}<span class="rep"></span></div>
      <button class="rond b-reglages" aria-label="${this.U.reglages.titre}">${this.img('reglages')}</button>`;
    R.appendChild(this.haut);

    this.rail = h('div', 'rail');
    for (const k of ['missions', 'evenement', 'stats', 'perso', 'batiment', 'carte']) {
      const b = h('button', 'carre', `${this.img(k)}<span>${this.U.rail[k]}</span><i class="badge"></i>`);
      b.dataset.k = k; this.rail.appendChild(b);
    }
    R.appendChild(this.rail);

    this.bas = h('div', 'bas');
    this.gerard = h('div', 'gerard cache', `${this.img('gerard', 'portrait')}<div class="g-texte"><b>Gérard</b><span></span></div>`);
    this.bouton = h('button', 'gros-bouton', '');
    this.bas.append(this.gerard, this.bouton);
    R.appendChild(this.bas);

    this.voile = h('div', 'voile'); R.appendChild(this.voile);
    this.feuille = h('div', 'feuille'); R.appendChild(this.feuille);
    this.modale = h('div', 'modale-fond'); R.appendChild(this.modale);
    this.toast = h('div', 'toast'); R.appendChild(this.toast);
    this.volants = h('div', 'volants'); R.appendChild(this.volants);
  }

  brancher() {
    this.haut.querySelector('.b-reglages').onclick = () => this.ouvrirReglages();
    this.haut.querySelector('.p-argent').onclick = () => this.ouvrirStats();
    this.rail.onclick = (ev) => {
      const b = ev.target.closest('.carre'); if (!b) return;
      ({ missions: () => this.ouvrirMissions(), evenement: () => this.ouvrirEvenement(), stats: () => this.ouvrirStats(), perso: () => this.ouvrirEquipe(), batiment: () => this.toucherBatiment('agence'), carte: () => this.ouvrirRegions() })[b.dataset.k]();
    };
    this.bouton.onclick = () => this.actionPrincipale();
    this.voile.onclick = () => this.fermerFeuille();
    this.gerard.onclick = () => this.gerard.classList.add('cache');
    const j = this.jeu, G = this.T.gerard;
    j.on('appel', (a) => { this.direGerard(j.tutoriel ? G.premierAppel : G.appelSuivant); this.majBulles(); });
    j.on('devisEnvoye', () => this.direGerard(this.T.aide.attenteReponse, 4));
    j.on('devisAccepte', (a) => { this.direGerard(G.devisAccepte); this.majBulles(); if (j.e.drapeaux.planningAuto) j.lancerMission(a.id); });
    j.on('devisRefuse', () => { this.direGerard(G.devisRefuse); this.majBulles(); });
    j.on('missionLancee', () => { this.direGerard(G.mission); this.majBulles(); });
    j.on('missionFinie', () => { this.direGerard(G.labo); this.majBulles(); });
    j.on('resultatsLabo', () => { this.direGerard(G.rapport); this.majBulles(); });
    j.on('redaction', () => this.majBulles());
    j.on('rapportEnvoye', () => { this.direGerard(G.rapportEnvoye); this.majBulles(); });
    j.on('paiement', () => { this.direGerard(G.paiement); this.majBulles(); });
    j.on('encaisse', (d) => { this.direGerard(G.encaisse); this.majBulles(); });
    j.on('argent', (d) => { if (d.delta < 0) this.flotter(`−${formatArgent(-d.delta)}`, 'perte'); });
  }

  // ---------- Haut de l'écran ----------
  majHaut(force) {
    const e = this.jeu.e;
    const affiche = Math.round(this.argentAffiche ?? e.argent);
    const cible = e.argent;
    this.argentAffiche = force ? cible : (this.argentAffiche ?? cible) + (cible - (this.argentAffiche ?? cible)) * 0.15;
    if (Math.abs(cible - this.argentAffiche) < 1) this.argentAffiche = cible;
    const n = Math.round(this.argentAffiche);
    if (n !== this._n || force) { this.haut.querySelector('.montant').textContent = formatArgent(n); this._n = n; }
    const gain = this.jeu.revenuParMinute();
    const g = `+${formatArgent(gain)}${this.U.parMinute}`;
    if (g !== this._g) { this.haut.querySelector('.gain').textContent = g; this._g = g; }
    const d = this.jeu.date();
    const jt = d.texte, st = `${SAISON_PICTO[d.saison]} ${NOMS_SAISONS[d.saison]} · ${d.heureTexte}`;
    if (jt !== this._jt) { this.haut.querySelector('.jour').textContent = jt; this._jt = jt; }
    if (st !== this._st) { this.haut.querySelector('.saison').textContent = st; this._st = st; }
    const r = e.reputation.toFixed(1).replace('.', ',');
    if (r !== this._r) { this.haut.querySelector('.rep').textContent = r; this._r = r; }
    void affiche;
  }

  // ---------- Gros bouton et aide ----------
  majBouton() {
    const p = this.jeu.prochaineAction();
    const libelle = this.U.action[p.etape] || this.U.action.rien;
    const actif = ['appel', 'aPlanifier', 'rapport', 'aEncaisser'].includes(p.etape);
    const icone = { appel: 'telephone', aPlanifier: 'voiture', rapport: 'rapport', aEncaisser: 'piece' }[p.etape] || 'gerard';
    const cle = libelle + actif;
    if (cle !== this._bouton) {
      this.bouton.innerHTML = `${this.img(icone)}<span>${esc(libelle)}</span>`;
      this.bouton.classList.toggle('pulse', actif);
      this._bouton = cle;
    }
    // Badge sur « Missions » : nombre d'affaires en cours.
    const n = this.jeu.affairesActives().length;
    const badge = this.rail.querySelector('[data-k="missions"] .badge');
    badge.textContent = n || ''; badge.style.display = n ? '' : 'none';
  }

  actionPrincipale() {
    const p = this.jeu.prochaineAction();
    if (p.affaire && ['appel', 'aPlanifier', 'rapport', 'aEncaisser'].includes(p.etape)) return this.agirSur(p.affaire);
    const aide = { reponse: 'attenteReponse', mission: 'enMission', labo: 'labo', redaction: 'redaction', attentePaiement: 'attentePaiement', rien: 'rien' }[p.etape] || 'rien';
    this.direGerard(this.T.aide[aide] + (p.etape === 'rien' ? '' : ''), 5);
  }

  agirSur(a) {
    if (a.etape === 'appel') this.ouvrirDevis(a);
    else if (a.etape === 'aPlanifier') this.ouvrirPlanning(a);
    else if (a.etape === 'rapport') this.ouvrirRapport(a);
    else if (a.etape === 'aEncaisser') this.encaisser(a);
    else this.ouvrirMissions();
  }

  direGerard(texte, secondes = 6) {
    if (!texte) return;
    this.gerard.querySelector('span').textContent = texte;
    this.gerard.classList.remove('cache');
    clearTimeout(this._tg); this._tg = setTimeout(() => this.gerard.classList.add('cache'), secondes * 1000);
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
    const vues = new Set();
    const parLieu = new Map();
    for (const a of this.jeu.affairesActives()) {
      if (a.etape === 'attentePaiement' || a.etape === 'mission' && false) { /* rien */ }
      const lieu = this.lieuAffaire(a);
      if (!parLieu.has(lieu)) parLieu.set(lieu, []);
      parLieu.get(lieu).push(a);
    }
    for (const [lieu, liste] of parLieu) {
      liste.forEach((a, i) => {
        const cle = a.id;
        vues.add(cle);
        let b = this.bulles.get(cle);
        if (!b) {
          b = { el: h('button', 'bulle'), pos: this.positionLieu(lieu), decal: i, affaire: a };
          b.el.onclick = (ev) => { ev.stopPropagation(); this.agirSur(b.affaire); };
          this.ancres.appendChild(b.el); this.bulles.set(cle, b);
          b.el.classList.add('nait');
        }
        b.pos = this.positionLieu(lieu); b.decal = i; b.affaire = a;
        this.dessinerBulle(b);
      });
    }
    for (const [cle, b] of this.bulles) if (!vues.has(cle)) { b.el.remove(); this.bulles.delete(cle); }
    this.majBouton();
  }

  dessinerBulle(b) {
    const a = b.affaire, U = this.U;
    let html = '', cls = 'bulle';
    const enCours = ['reponse', 'mission', 'labo', 'redaction', 'attentePaiement'].includes(a.etape);
    if (a.etape === 'appel') { html = `${this.img('telephone')}<span>${U.bulles.appel}</span>`; cls += ' action secoue'; }
    else if (a.etape === 'aPlanifier') { html = `${this.img('voiture')}<span>${U.bulles.aPlanifier}</span>`; cls += ' action'; }
    else if (a.etape === 'rapport') { html = `${this.img('rapport')}<span>${U.bulles.rapport}</span>`; cls += ' action'; }
    else if (a.etape === 'aEncaisser') { html = `${this.img('piece')}<span>+${formatArgent(a.prix)}</span>`; cls += ' or'; }
    else if (enCours) {
      const ico = { reponse: 'telephone', mission: 'perso', labo: 'labo', redaction: 'rapport', attentePaiement: 'piece' }[a.etape];
      html = `<i class="anneau"></i>${this.img(ico)}`; cls += ' attente';
    }
    const cle = a.etape + cls;
    if (b._cle !== cle) { b.el.className = cls; b.el.innerHTML = html; b._cle = cle; b.largeur = 0; }
    b.enCours = enCours;
  }

  // Appelé à chaque image : place les bulles sur l'écran et anime les anneaux de progression.
  animer() {
    this.majHaut(false);
    const t = this.jeu.e.t;
    for (const b of this.bulles.values()) {
      const p = this.moteur.versEcran(b.pos);
      // Garder la bulle entière à l'écran (et hors de la colonne de boutons à droite).
      const demi = (b.largeur ||= b.el.offsetWidth || 60) / 2;
      const x = Math.max(demi + 6, Math.min(innerWidth - demi - 76, p.x + b.decal * 58));
      const y = Math.max(demi > 30 ? 120 : 110, p.y);
      b.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`;
      b.el.style.visibility = p.visible ? 'visible' : 'hidden';
      if (b.enCours && b.affaire.fin != null) {
        const k = Math.max(0, Math.min(1, 1 - (b.affaire.fin - t) / (b.affaire.duree || this.D.reglages.devis.reponseClientSecondes)));
        const an = b.el.querySelector('.anneau'); if (an) an.style.setProperty('--k', (k * 360).toFixed(0) + 'deg');
      }
    }
    if (this.feuilleMaj) this.feuilleMaj();
  }

  flotter(texte, cls = '') {
    const e = h('div', 'flotte ' + cls, esc(texte));
    this.volants.appendChild(e);
    setTimeout(() => e.remove(), 1600);
  }

  encaisser(a) {
    const b = this.bulles.get(a.id);
    const depart = b ? b.el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
    const montant = this.jeu.encaisser(a.id);
    if (!montant) return;
    // Pièces qui volent jusqu'à la pastille de l'argent.
    const cible = this.haut.querySelector('.p-argent img').getBoundingClientRect();
    for (let i = 0; i < 8; i++) {
      const p = h('img', 'piece-vol'); p.src = this.I.piece;
      const x0 = depart.left + depart.width / 2 + (Math.random() - 0.5) * 60, y0 = depart.top + depart.height / 2 + (Math.random() - 0.5) * 30;
      p.style.left = x0 + 'px'; p.style.top = y0 + 'px';
      this.volants.appendChild(p);
      setTimeout(() => { p.style.transform = `translate(${cible.left - x0}px, ${cible.top - y0}px) scale(.6)`; p.style.opacity = '0.3'; }, 30 + i * 55);
      setTimeout(() => p.remove(), 900 + i * 55);
    }
    this.flotter(`+${formatArgent(montant)}`, 'gainvol');
    this.fermerFeuille();
  }

  // ---------- Feuille du bas ----------
  ouvrirFeuille({ icone, titre, sousTitre, corps, pied, maj }) {
    this.feuille.innerHTML = `<div class="poignee"></div>
      <div class="f-tete">${icone ? this.img(icone, 'f-ico') : ''}<div class="f-titres"><div class="f-titre">${esc(titre)}</div>${sousTitre ? `<div class="f-sous">${sousTitre}</div>` : ''}</div><button class="f-fermer" aria-label="${this.U.fermer}">✕</button></div>
      <div class="f-corps"></div><div class="f-pied"></div>`;
    const c = this.feuille.querySelector('.f-corps');
    if (typeof corps === 'string') c.innerHTML = corps; else if (corps) c.appendChild(corps);
    const p = this.feuille.querySelector('.f-pied');
    if (pied) p.appendChild(pied); else p.remove();
    this.feuille.querySelector('.f-fermer').onclick = () => this.fermerFeuille();
    this.feuille.classList.add('ouverte'); this.voile.classList.add('vu');
    this.feuilleMaj = maj || null;
    // Glisser vers le bas pour fermer.
    const poignee = this.feuille.querySelector('.poignee');
    let y0 = null;
    const tete = this.feuille.querySelector('.f-tete');
    for (const el of [poignee, tete]) {
      el.onpointerdown = (e) => { y0 = e.clientY; };
      el.onpointerup = (e) => { if (y0 != null && e.clientY - y0 > 40) this.fermerFeuille(); y0 = null; };
    }
    return c;
  }

  fermerFeuille() {
    this.feuille.classList.remove('ouverte'); this.voile.classList.remove('vu'); this.feuilleMaj = null;
    this.ville.selectionner(null);
  }

  boutonJaune(texte, f, actif = true) {
    const b = h('button', 'b-jaune', esc(texte)); b.disabled = !actif; b.onclick = f; return b;
  }

  // ---------- Toucher un bâtiment ----------
  toucherBatiment(id) {
    if (!id) return;
    this.ville.selectionner(id);
    if (id === 'agence') return this.ouvrirAgence();
    if (id === 'jaunes') return this.ouvrirFeuille({ icone: 'batiment', titre: this.T.lieux.agence_jaunes.nom, sousTitre: '', corps: `<p class="texte">${esc(this.T.lieux.agence_jaunes.texte)}</p>` });
    const lieu = this.T.lieux[id];
    // Une affaire en cours chez ce client ?
    const a = this.jeu.affairesActives().find((x) => this.jeu.client(x.client).batiment === id);
    if (a) {
      if (['appel', 'aPlanifier', 'rapport', 'aEncaisser'].includes(a.etape)) return this.agirSur(a);
      return this.ouvrirAffaire(a);
    }
    if (lieu && lieu.bientot) return this.ouvrirFeuille({ icone: 'carte', titre: lieu.nom, sousTitre: this.U.bientot, corps: `<p class="texte">${esc(lieu.bientot)}</p>` });
    if (lieu) return this.ouvrirFeuille({ icone: 'client', titre: lieu.nom, corps: `<p class="texte">${esc(this.T.aide.rien)}</p>` });
    this.ville.selectionner(null);
  }

  ouvrirAffaire(a) {
    const c = this.jeu.client(a.client);
    const corps = h('div');
    const maj = () => {
      const reste = a.fin != null ? Math.max(0, Math.ceil(a.fin - this.jeu.e.t)) : null;
      const k = a.fin != null ? 1 - (a.fin - this.jeu.e.t) / (a.duree || 1) : 1;
      corps.innerHTML = `<div class="ligne-etat"><b>${esc(this.U.etapes[a.etape])}</b>${reste != null ? `<span>${reste} s</span>` : ''}</div>
        <div class="barre"><i style="width:${Math.round(Math.max(0, Math.min(1, k)) * 100)}%"></i></div>
        <p class="texte">${esc(c.besoin || '')}</p>`;
    };
    maj();
    this.ouvrirFeuille({ icone: 'client', titre: c.nom, sousTitre: `${esc(c.contact)} · ${formatArgent(a.prix)} €`, corps, maj });
  }

  // ---------- Devis ----------
  ouvrirDevis(a) {
    const c = this.jeu.client(a.client); const R = this.D.reglages; const U = this.U.devis;
    this.ville.selectionner(c.batiment && this.ville.batiments.has(c.batiment) ? c.batiment : null);
    let choix = 'normal';
    const corps = h('div');
    corps.innerHTML = `<div class="citation">${this.img('client', 'mini')}<p>« ${esc(c.demande)} »</p></div>
      <div class="infos"><div><small>${U.besoin}</small><b>${esc(c.besoin)}</b></div><div><small>${U.delaiVoulu}</small><b>${esc(c.delaiVoulu)}</b></div></div>
      <div class="choix3"></div><p class="remarque"></p>`;
    const zone = corps.querySelector('.choix3');
    const cartes = R.devis.niveaux.map((n) => {
      const ch = chanceDevis(R, c, n.id, this.jeu.e.reputation, this.jeu.e.difficulte);
      const tuto = this.jeu.tutoriel && R.tutoriel.premierDevisToujoursAccepte && !this.jeu.e.drapeaux.premierDevis;
      const k = tuto ? 3 : Math.min(3, Math.floor(ch * 4));
      const carte = h('button', 'carte-choix', `<small>${esc(n.nom)}</small><b>${formatArgent(prixDevis(R, c, n.id))} €</b><span>${esc(n.delaiTexte)}</span>
        <div class="jauge j${k}"><i></i><i></i><i></i><i></i></div><em>${U.chances[k]}</em>`);
      carte.onclick = () => { choix = n.id; maj(); };
      carte.dataset.id = n.id; zone.appendChild(carte); return carte;
    });
    const maj = () => {
      cartes.forEach((x) => x.classList.toggle('choisi', x.dataset.id === choix));
      corps.querySelector('.remarque').textContent = R.devis.niveaux.find((n) => n.id === choix).remarque || this.T.gerard.devis;
    };
    maj();
    const pied = this.boutonJaune(this.T.boutons.envoyerDevis, () => { this.jeu.envoyerDevis(a.id, choix); this.fermerFeuille(); this.majBulles(); });
    this.ouvrirFeuille({ icone: 'telephone', titre: c.nom, sousTitre: esc(c.contact), corps, pied });
  }

  // ---------- Planning ----------
  ouvrirPlanning(a) {
    const c = this.jeu.client(a.client); const U = this.U.planning; const e = this.jeu.e;
    const couts = coutsMission(this.D.reglages, c, 1);
    const tech = this.D.techniciens.joueur;
    const libre = this.jeu.equipeLibre(); const pompesOk = e.pompes >= 2;
    const corps = `<div class="liste">
      <div class="rangee">${this.img('perso', 'mini')}<div><small>${U.qui}</small><b>${esc(tech.prenom)} <span class="etoiles">${'★'.repeat(tech.etoiles)}</span></b></div><i class="ok">✓</i></div>
      <div class="rangee">${this.img('voiture', 'mini')}<div><small>${U.vehicule}</small><b>${U.voiture}</b></div><i class="ok">✓</i></div>
      <div class="rangee">${this.img('labo', 'mini')}<div><small>${U.materiel}</small><b>${Math.min(2, e.pompes)} / 2 ${U.pompes}</b></div><i class="${pompesOk ? 'ok' : 'non'}">${pompesOk ? '✓' : '!'}</i></div>
      <div class="rangee">${this.img('piece', 'mini')}<div><small>${U.couts}</small><b>${U.repas} ${formatArgent(couts.deplacement)} € · ${U.labo} ${formatArgent(couts.labo)} €</b></div></div>
    </div>${!libre ? `<p class="alerte">${U.occupe}</p>` : ''}${!pompesOk ? `<p class="alerte">${U.manquePompes}</p>` : ''}`;
    const pied = this.boutonJaune(this.T.boutons.lancer, () => { this.jeu.lancerMission(a.id); this.fermerFeuille(); }, libre && pompesOk);
    this.ouvrirFeuille({ icone: 'missions', titre: U.titre, sousTitre: `${esc(c.nom)} · ${formatArgent(a.prix)} €`, corps, pied });
  }

  // ---------- Rapport ----------
  ouvrirRapport(a) {
    const c = this.jeu.client(a.client); const R = this.D.reglages;
    let choix = 'standard';
    const corps = h('div', 'choix-liste');
    const cartes = R.rapport.styles.map((s) => {
      const x = h('button', 'carte-ligne', `<div><b>${esc(s.nom)}</b><span>${esc(s.texte)}</span></div><em>${s.dureeSecondes} ${this.U.rapport.duree}</em>`);
      x.dataset.id = s.id; x.onclick = () => { choix = s.id; maj(); }; corps.appendChild(x); return x;
    });
    const maj = () => cartes.forEach((x) => x.classList.toggle('choisi', x.dataset.id === choix));
    maj();
    const pied = this.boutonJaune(this.T.boutons.rediger, () => { this.jeu.rediger(a.id, choix); this.fermerFeuille(); });
    this.ouvrirFeuille({ icone: 'rapport', titre: this.U.rapport.titre, sousTitre: esc(c.nom), corps, pied });
  }

  // ---------- Agence ----------
  ouvrirAgence() {
    const e = this.jeu.e, U = this.U.agence, L = this.T.lieux.agence, R = this.D.reglages;
    const tech = this.D.techniciens.joueur;
    let qte = 1;
    const prix = R.couts.materiel.kit_vlep;
    const corps = h('div');
    const maj = () => {
      const max = Math.max(1, Math.floor(e.argent / prix));
      const n = qte === 'max' ? max : qte;
      const progression = Math.min(1, e.stats.chiffre / 20000);
      corps.innerHTML = `
        <div class="niveau"><div><small>${U.niveau} 1 · ${esc(L.niveau)}</small><b>→ ${esc(L.suivant)}</b></div><div class="barre"><i style="width:${Math.round(progression * 100)}%"></i></div></div>
        <div class="infos"><div><small>${U.revenu}</small><b class="vert">+${formatArgent(this.jeu.revenuParMinute())} €${this.U.parMinute}</b></div><div><small>${this.U.agence.pompes}</small><b>${e.pompes}</b></div></div>
        <h4>${U.ameliorations}</h4>
        <div class="segment">${[1, 10, 'max'].map((q) => `<button data-q="${q}" class="${q === qte ? 'choisi' : ''}">${q === 'max' ? U.max : '×' + q}</button>`).join('')}</div>
        <div class="rangee">${this.img('labo', 'mini')}<div><b>${U.pompe}</b><small>${U.pompeTexte}</small></div><button class="b-acheter" ${e.argent < prix * n ? 'disabled' : ''}>${formatArgent(prix * n)} €</button></div>
        <div class="rangee">${this.img('missions', 'mini')}<div><b>${U.planningAuto}</b><small>${U.planningAutoTexte}</small></div><label class="inter"><input type="checkbox" ${e.drapeaux.planningAuto ? 'checked' : ''}><i></i></label></div>
        <h4>${U.technicien}</h4>
        <div class="rangee">${this.img('perso', 'mini')}<div><b>${esc(tech.prenom)} <span class="etoiles">${'★'.repeat(tech.etoiles)}</span></b><small>${this.jeu.equipeLibre() ? U.dispo : U.enMission}</small></div></div>`;
      corps.querySelectorAll('.segment button').forEach((b) => b.onclick = () => { qte = b.dataset.q === 'max' ? 'max' : +b.dataset.q; maj(); });
      corps.querySelector('.b-acheter').onclick = () => { if (e.argent >= prix * n) { this.jeu.depenser(prix * n, U.pompe); e.pompes += n; maj(); } };
      corps.querySelector('.inter input').onchange = (ev) => { e.drapeaux.planningAuto = ev.target.checked; };
    };
    maj();
    this.ouvrirFeuille({ icone: 'batiment', titre: L.nom, sousTitre: esc(this.T.jeu.slogan), corps });
  }

  // ---------- Missions ----------
  ouvrirMissions() {
    const corps = h('div', 'liste');
    const maj = () => {
      const A = this.jeu.affairesActives();
      const cle = A.map((a) => a.id + a.etape).join();
      if (cle === corps.dataset.cle) {
        corps.querySelectorAll('[data-a]').forEach((el) => { const a = this.jeu.affaire(el.dataset.a); const i = el.querySelector('.barre i'); if (i && a.fin != null) i.style.width = Math.round(Math.max(0, Math.min(1, 1 - (a.fin - this.jeu.e.t) / (a.duree || 1))) * 100) + '%'; });
        return;
      }
      corps.dataset.cle = cle;
      corps.innerHTML = A.length ? '' : `<p class="texte">${this.U.missions.vide}</p>`;
      for (const a of A) {
        const c = this.jeu.client(a.client);
        const action = ['appel', 'aPlanifier', 'rapport', 'aEncaisser'].includes(a.etape);
        const r = h('div', 'rangee', `${this.img('client', 'mini')}<div class="large"><b>${esc(c.nom)}</b><small>${esc(this.U.etapes[a.etape])}${a.prix ? ' · ' + formatArgent(a.prix) + ' €' : ''}</small>${a.fin != null ? '<div class="barre"><i></i></div>' : ''}</div>${action ? `<button class="b-petit">${esc(this.U.action[a.etape])}</button>` : ''}`);
        r.dataset.a = a.id;
        if (action) r.querySelector('button').onclick = () => this.agirSur(a);
        corps.appendChild(r);
      }
    };
    maj();
    this.ouvrirFeuille({ icone: 'missions', titre: this.U.missions.titre, corps, maj });
  }

  ouvrirStats() {
    const s = this.jeu.e.stats, U = this.U.stats;
    const corps = `<div class="tuiles">
      <div><small>${U.chiffre}</small><b class="vert">${formatArgent(s.chiffre)} €</b></div>
      <div><small>${U.depenses}</small><b class="rouge">${formatArgent(s.depenses)} €</b></div>
      <div><small>${U.missions}</small><b>${s.missions}</b></div>
      <div><small>${U.devis}</small><b>${s.devisGagnes} / ${s.devis}</b></div>
      <div><small>${U.reputation}</small><b>${this.jeu.e.reputation.toFixed(2).replace('.', ',')} ★</b></div>
      <div><small>${this.U.agence.pompes}</small><b>${this.jeu.e.pompes}</b></div></div>`;
    this.ouvrirFeuille({ icone: 'stats', titre: U.titre, corps });
  }

  ouvrirEvenement() {
    const liste = this.D.anecdotes.anecdotes.filter((x) => /vlep|général|bureau/i.test(x.theme || ''));
    const an = (liste.length ? liste : this.D.anecdotes.anecdotes)[Math.floor(Math.random() * (liste.length || this.D.anecdotes.anecdotes.length))];
    const corps = `<p class="texte">${this.U.evenement.aucun}</p><div class="citation">${this.img('gerard', 'mini')}<p><small>${this.U.evenement.anecdote}</small><br>${esc(an.texte)}</p></div>`;
    this.ouvrirFeuille({ icone: 'evenement', titre: this.U.evenement.titre, corps });
  }

  ouvrirEquipe() {
    const t = this.D.techniciens, traits = this.D.traits.traits;
    const nomTrait = (id) => (traits.find((x) => x.id === id) || {}).nom || id;
    const corps = `<div class="liste">
      <div class="rangee">${this.img('perso', 'mini')}<div><b>${esc(t.joueur.prenom)} <span class="etoiles">${'★'.repeat(t.joueur.etoiles)}</span></b><small>${t.joueur.traits.map(nomTrait).join(', ')} · ${this.jeu.equipeLibre() ? this.U.agence.dispo : this.U.agence.enMission}</small></div></div>
      <div class="rangee">${this.img('gerard', 'mini')}<div><b>${esc(t.mentor.prenom)}</b><small>${this.U.equipe.mentor} · « ${esc(t.mentor.phrase)} »</small></div></div></div>`;
    this.ouvrirFeuille({ icone: 'perso', titre: this.U.equipe.titre, corps });
  }

  ouvrirRegions() {
    const G = this.D.regions; const U = this.U.regions;
    const corps = h('div');
    corps.innerHTML = `<div class="carte-regions"></div><p class="texte info-region"></p>`;
    const z = corps.querySelector('.carte-regions');
    for (const r of G.regions) {
      const depart = r.id === G.regionDepart;
      const b = h('button', 'region' + (depart ? ' a-moi' : ''), `${depart ? '★' : '🔒'}<span>${esc(r.nom)}</span>`);
      b.style.left = r.x + '%'; b.style.top = r.y + '%';
      b.onclick = () => { corps.querySelector('.info-region').innerHTML = `<b>${esc(r.nom)}</b> · ${depart ? U.depart : `${U.verrou} · ${formatArgent(r.prix)} €`}<br><small>${esc(r.clients || '')}</small>`; };
      z.appendChild(b);
    }
    this.ouvrirFeuille({ icone: 'carte', titre: U.titre, corps });
  }

  ouvrirReglages() {
    const U = this.U.reglages, e = this.jeu.e, R = this.D.reglages;
    const corps = h('div');
    corps.innerHTML = `
      <h4>${U.difficulte}</h4><div class="segment s-diff">${Object.entries(R.difficulte).map(([k, d]) => `<button data-v="${k}" class="${e.difficulte === k ? 'choisi' : ''}">${esc(d.nom)}</button>`).join('')}</div>
      <p class="petit">${esc(R.difficulte[e.difficulte].texte)}</p>
      <h4>${U.qualite}</h4><div class="segment s-qual">${Object.entries(U.qualites).map(([k, n]) => `<button data-v="${k}" class="${this.options.qualite === k ? 'choisi' : ''}">${esc(n)}</button>`).join('')}</div>
      <button class="b-ligne b-bug">🐞 ${U.bug}</button>
      <button class="b-ligne b-reco">↺ ${U.recommencer}</button>
      <p class="version">${U.version} ${esc(this.version)}</p>`;
    corps.querySelectorAll('.s-diff button').forEach((b) => b.onclick = () => { e.difficulte = b.dataset.v; this.ouvrirReglages(); });
    corps.querySelectorAll('.s-qual button').forEach((b) => b.onclick = () => { this.options.qualite = b.dataset.v; this.options.changerQualite(b.dataset.v); this.ouvrirReglages(); });
    corps.querySelector('.b-bug').onclick = async () => {
      const rapport = JSON.stringify({ version: this.version, appareil: navigator.userAgent, ecran: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, qualite: this.options.qualite, fps: this.moteur.fps, sauvegarde: e }, null, 1);
      try { await navigator.clipboard.writeText(rapport); this.montrerToast(U.bugCopie); }
      catch { const t = h('textarea', 'copie'); t.value = rapport; corps.appendChild(t); t.select(); }
    };
    corps.querySelector('.b-reco').onclick = () => { if (confirm(U.recommencerConfirme)) this.options.recommencer(); };
    // Mode rapide caché : toucher cinq fois le numéro de version.
    corps.querySelector('.version').onclick = () => {
      if (++this.tapsVersion >= 5) { this.tapsVersion = 0; const on = this.options.basculerRapide(); this.montrerToast(on ? U.rapideOn : U.rapideOff); }
    };
    this.ouvrirFeuille({ icone: 'reglages', titre: U.titre, corps });
  }

  // ---------- Pendant ton absence ----------
  montrerAbsence(secondes, gain) {
    const T = this.T.absence;
    const hres = Math.floor(secondes / 3600), min = Math.round((secondes % 3600) / 60);
    const duree = hres ? `${hres} h ${String(min).padStart(2, '0')}` : `${min} min`;
    this.modale.innerHTML = `<div class="modale">
      <div class="m-titre">${esc(T.titre)}</div>
      <p class="m-sous">${this.U.absence.parti} ${duree}</p>
      <img class="m-coffre" src="${this.I.coffre}" alt="">
      <p class="m-texte">${esc(gain > 0 ? T.texte : T.rien)}</p>
      ${gain > 0 ? `<div class="m-gain">${this.img('piece')}+${formatArgent(gain)}</div>` : ''}
      <button class="b-jaune">${esc(gain > 0 ? T.bouton : this.U.fermer)}</button></div>`;
    this.modale.classList.add('vu');
    this.modale.querySelector('.b-jaune').onclick = () => {
      const g = this.jeu.recolter();
      this.modale.classList.remove('vu');
      if (g > 0) this.flotter(`+${formatArgent(g)}`, 'gainvol');
    };
  }
}
