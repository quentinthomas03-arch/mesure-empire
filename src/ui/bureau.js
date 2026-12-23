// 1.1 : écrans du bureau (règles : src/logic/bureau.js, contenu : data/bureau.json, textes : ui.bureau).
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const insec = (s) => String(s).replace(/« /g, '«\u00a0').replace(/ ([»?!:;])/g, '\u00a0$1');
const auHasard = (L) => L[Math.floor(Math.random() * L.length)];
const RAYON = { curseur: [0.13, 0.045], visee: [0.12, 0.04], maintien: [0.1, 0.035] }; // demi-largeur de la zone verte, puis du parfait

export const EcransBureau = {
  ouvrirBureau(x) {
    if (x.type === 'defi') { this.jeu.proposerDefi(); this.montrerDefi(); return true; }
    if (x.type === 'gazette') { this.montrerGazette(this.jeu.composerGazette()); return true; }
    if (x.type === 'impossible') { this.montrerImpossible(x.sujet); return true; } return false;
  },
  _modaleBureau(html) { this._vieOuverte = true; this.modale.innerHTML = html; this.modale.classList.add('vu'); return this.modale.querySelector('.modale'); },
  _fermerBureau() { this.modale.classList.remove('vu'); this._vieOuverte = false; this.majBulles(); },

  // ---------- Le geste : cinq secondes, un doigt. fini(note) avec 'parfait', 'bien', 'rate' ou null (passé). ----------
  jouerGeste(G, fini, sur, dur = 1) { // dur < 1 : zone plus étroite, ou moins de temps
    const U = this.U.bureau.geste, [zone, top] = (RAYON[G.type] || [0, 0]).map((x) => x * dur), c = G.type === 'maintien' ? 0.62 : 0.5; let v = 0, t = 0, der = performance.now(), actif = true, appui = false, coups = 0, debut = G.type !== 'tapoter';
    const dessin = { curseur: `<div class="ge-jauge"><u style="left:${(c - zone) * 100}%;width:${zone * 200}%"></u><i></i></div><div class="ge-bornes"><span>${esc(G.bas)}</span><b>${esc(G.cible)}</b><span>${esc(G.haut)}</span></div>`,
      visee: `<div class="ge-ciel"><div class="ge-chem"><u></u></div><i class="ge-perche"></i></div><div class="ge-bornes"><b>${esc(G.cible)}</b></div>`,
      maintien: `<div class="ge-jauge"><u style="left:${(c - zone) * 100}%;width:${zone * 200}%"></u><s></s><i></i></div><div class="ge-bornes"><span>${esc(G.bas)}</span><b style="left:${c * 100}%">${esc(G.cible)}</b><span>${esc(G.haut)}</span></div>`,
      tapoter: `<div class="ge-sol"><s></s><i></i></div><div class="ge-bornes"><b>${esc(G.cible)}</b></div>` }[G.type];
    const m = this._modaleBureau(`<div class="modale geste g-${G.type}"><small class="vi-sur">${esc(sur || U.sur)}</small><div class="m-titre">${esc(G.titre)}</div><p>${esc(insec(G.texte))}</p><div class="ge-scene">${dessin}</div>${G.bouton ? `<button class="b-jaune ge-bouton">${esc(G.bouton)}</button>` : ''}<button class="vi-tard">${esc(U.passer)}</button></div>`), aig = m.querySelector('.ge-scene i'), rempli = m.querySelector('.ge-scene s'), bouton = m.querySelector('.ge-bouton');
    const clore = (note) => { actif = false; removeEventListener('blur', perdu); this._fermerBureau(); fini(note); };
    const juger = (note) => {
      if (!actif) return; actif = false; navigator.vibrate && navigator.vibrate(note === 'rate' ? [30, 40, 30] : 18); m.classList.add('n-' + note); if (bouton) bouton.disabled = true; m.querySelector('.vi-tard').style.visibility = 'hidden';
      m.querySelector('p').innerHTML = `<b class="${note === 'rate' ? 'vi-rate' : 'vi-bravo'}">${esc(insec(U[note]))}</b>`; if (note === 'parfait') this.confettis(m.querySelector('.ge-scene')); setTimeout(() => clore(note), 950);
    };
    const mesure = () => { const d = Math.abs(v - c); juger(d <= top ? 'parfait' : d <= zone ? 'bien' : 'rate'); }, perdu = () => { if (appui) { appui = false; v = 0; } };
    m.querySelector('.vi-tard').onclick = () => { if (actif) clore(null); };
    if (G.type === 'curseur' || G.type === 'visee') m.querySelector('.ge-scene').onpointerdown = (e) => { e.preventDefault(); if (t > 0.35) mesure(); };
    if (G.type === 'maintien') { bouton.onpointerdown = (e) => { e.preventDefault(); try { bouton.setPointerCapture(e.pointerId); } catch { /* sans importance */ } appui = true; }; bouton.onpointerup = () => { if (appui) { appui = false; mesure(); } }; bouton.onpointercancel = perdu; bouton.oncontextmenu = (e) => e.preventDefault(); addEventListener('blur', perdu); }
    if (G.type === 'tapoter') bouton.onpointerdown = (e) => { e.preventDefault(); if (!actif) return; debut = true; coups++; v = Math.min(1, v + 0.065); navigator.vibrate && navigator.vibrate(6); if (v >= 1) juger(t < 3.4 * dur ? 'parfait' : 'bien'); };
    const boucle = (n) => {
      if (!m.isConnected || !actif) { if (m.isConnected) peindre(); return; } const dt = Math.min(0.05, (n - der) / 1000); der = n; if (debut) t += dt;
      if (G.type === 'curseur' || G.type === 'visee') v = 0.5 - 0.5 * Math.cos(t * (G.type === 'visee' ? 2.3 : 2.6)); else if (G.type === 'maintien') { if (appui) { v += dt * (0.28 + v * 0.55); if (v >= 1) { v = 1; appui = false; juger('rate'); } } } else if (debut) { v = Math.max(0, v - dt * 0.05); if (t > 6.5 * dur) juger('rate'); }
      peindre(); requestAnimationFrame(boucle);
    }, peindre = () => { if (G.type === 'tapoter') { rempli.style.height = `${v * 82}%`; aig.style.top = `${v * 82}%`; } else { aig.style.left = `${v * 100}%`; if (rempli) rempli.style.width = `${v * 100}%`; } };
    peindre(); requestAnimationFrame(boucle);
  },
  gesteMission(a) {
    const j = this.jeu, G = j.gestePossible(a), U = this.U.bureau.geste; if (!G || this.modale.classList.contains('vu') || this._vieOuverte) return false; this.gerard.classList.add('cache');
    this.jouerGeste(G, (note) => { if (!note) return j.passerGeste(a); const n = j.finirGeste(a, note); this.montrerToast(auHasard(G[{ parfait: 'oui', bien: 'bien', rate: 'non' }[note]]) + (n ? ' ' + remplir(U.gain, { n: formatArgent(n) }) : '')); this.majBulles(); }); return true;
  },

  // ---------- Clients impossibles ----------
  montrerImpossible(id) {
    const j = this.jeu, U = this.U.bureau.impossible, x = this.D.bureau.impossibles.find((y) => y.id === id), G = this.D.bureau.gestes[x.geste], tete = { sur: U.sur, titre: x.titre, portrait: 'gerard' };
    this.carteVie({ ...tete, texte: `${x.client} : « ${x.texte} »`, choix: x.choix.map((c, i) => ({ texte: c, sous: U.risque[i], f: () => { setTimeout(() => this.jouerGeste(G, (note) => {
      const r = j.finirImpossible(id, note || 'rate', i === 1); if (!r) return this.majBulles(); this.resultatVie(tete, { titre: r.ok ? U.oui : U.non, rate: !r.ok, fete: r.ok, texte: r.ok ? x.oui : x.non, gains: [[`+${formatArgent(r.argent)} €`, r.coeurs && `+${r.coeurs} ♥`].filter(Boolean).join(' · '), remplir(U.compte, { n: r.n, t: this.D.bureau.impossibles.length }), r.meuble && remplir(U.cadeau, { m: r.meuble.nom })] });
    }, x.titre, i ? 0.62 : 1), 60); } })) });
  },

  // ---------- Défi du jour ----------
  montrerDefi() {
    const j = this.jeu, U = this.U.bureau.defi, D = j.defiJour(), b = j.aBattre(); if (D && D.score != null) return this.ouvrirClassement();
    this.carteVie({ sur: remplir(U.sur, { n: j.numeroDefi() }), titre: U.titre, portrait: 'p-fabre', texte: (b ? remplir(U.attend, { nom: b.nom, s: b.score }) + ' ' : '') + U.texte, choix: [{ texte: D ? U.reprendre : U.jouer, f: () => { setTimeout(() => this.jouerDefi(), 60); } }] });
  },
  jouerDefi() {
    const j = this.jeu, D = j.commencerDefi(); if (D.score != null) return this.ouvrirClassement(); if (this.feuille.classList.contains('ouverte')) this.fermerFeuille(); this.fermerInterieur && this.interieur.id && this.fermerInterieur();
    if (D.enq.etat === 'ouverte') { j._defiActif = true; return this.lancerEnquete(); } this.alerteDefi();
  },
  resultatEnqueteDefi(r, cas) {
    const U = this.U.bureau.defi, V = this.U.vie.enquete, j = this.jeu, nom = j.nomSuspect(r.coupable), cause = cas.suspects.find((s) => s.id === r.coupable).cause;
    this.resultatVie({ sur: remplir(U.sur, { n: j.e.defi.n }), titre: cas.titre, portrait: 'p-fabre' }, { titre: r.ok ? V.bravo : V.rate, rate: !r.ok, texte: `${nom}. ${cause}`, gains: [`${j.e.defi.enq.carres}  ${r.points} points`, U.suite], puis: () => this.alerteDefi() });
  },
  alerteDefi() { const j = this.jeu, th = this.D.monde.alertes[j.e.defi.theme] || this.D.monde.alertes[0]; this._ciel = { k: 0.8, melange: 0.55, teinte: th.ciel, v: 5 }; this.jouerAlerte(th, (L) => { const r = j.finirDefi(L); if (r) this.resultatDefi(r); }); },
  resultatDefi(r) {
    const j = this.jeu, D = j.e.defi, U = this.U.bureau.defi, m = this._modaleBureau(`<div class="modale finale defi-fin"><small class="vi-sur">${esc(remplir(U.sur, { n: D.n }))}</small><div class="df-score"><b>${r.score}</b><small>/ 100</small></div><div class="df-lignes"><div><span>${esc(U.enquete)}</span><i>${D.enq.carres}</i><b>${D.enq.points}</b></div><div><span>${esc(U.alerte)}</span><i>${D.alerte.carres}</i><b>${D.alerte.points}</b></div></div><p>${esc(insec(U.fins[r.score >= 100 ? 3 : r.score >= 75 ? 2 : r.score >= 45 ? 1 : 0]))}</p><em>+${formatArgent(r.argent)} € · +${r.coeurs} ♥</em><button class="b-jaune">${esc(U.envoyer)}</button><button class="b-ligne">${esc(U.voir)}</button></div>`);
    if (r.score >= 75) this.confettis(m.querySelector('.df-score')); m.querySelector('.b-jaune').onclick = () => { if (j.pseudo()) return void this.envoyerScore(); this._fermerBureau(); this.ouvrirClassement(true); }; m.querySelector('.b-ligne').onclick = () => { this._fermerBureau(); this.ouvrirClassement(); };
  },
  envoyerScore() { const j = this.jeu, D = j.defiJour(); if (!D || D.score == null) return; return this.partager(remplir(this.U.bureau.defi.message, { n: D.n, s: D.score, e: D.enq.carres, a: D.alerte.carres }), '#s=' + j.codeScore()); },
  // Carte de l'écran Objectifs.
  vueBureau() {
    const j = this.jeu, U = this.U.bureau; if (!j.defiOuvert()) return ''; const s = j.scoreDuJour(), L = j.classement(), moi = L.find((x) => x.moi), rang = moi && L.length > 1 ? (moi.rang === 1 ? U.classement.rang[0] : remplir(U.classement.rang[1], { n: moi.rang })) : U.defi.demain, g = (j.e.gazette || {}).numero;
    return `<button class="carte-vie" data-classement><b>${esc(U.classement.titre)} <span class="cv-n">${s ?? '›'}</span></b><small>${esc(s == null ? U.classement.carte : remplir(U.classement.carteFait, { s, r: rang }))}</small></button>${g ? `<button class="b-ligne" data-gazette>${this.img('livre', 'in')} ${esc(U.gazette.carte)}</button>` : ''}${this.vueVoisins()}`;
  },
  brancherBureau(corps) { const c = corps.querySelector('[data-classement]'), g = corps.querySelector('[data-gazette]'), vo = corps.querySelector('[data-voisins]'); if (vo) vo.onclick = () => this.ouvrirVoisins(); if (c) c.onclick = () => this.ouvrirClassement(); if (g) g.onclick = () => { this.fermerFeuille(); this.montrerGazette(this.jeu.e.gazette.numero); }; },
  ouvrirClassement(nomDabord = false) {
    const j = this.jeu, U = this.U.bureau.classement, V = this.U.bureau.defi, corps = document.createElement('div'); corps.className = 'classement'; let sem = false;
    const maj = () => {
      const s = j.scoreDuJour(), L = j.classement(sem);
      corps.innerHTML = `<button class="b-jaune cl-jouer">${esc(s == null ? (j.defiJour() ? V.reprendre : V.jouer) : V.envoyer)}</button><label class="champ"><small>${esc(U.nom)}</small><input class="cl-nom" maxlength="16" autocomplete="off" value="${esc(j.pseudo())}"></label>
        <div class="segment">${[[false, U.jour], [true, U.semaine]].map(([k, t]) => `<button data-s="${k ? 1 : 0}" class="${k === sem ? 'choisi' : ''}">${esc(t)}</button>`).join('')}</div>
        <div class="cl-liste">${L.map((x) => `<div class="${x.moi ? 'moi' : ''}"><i>${x.rang === 1 ? '👑' : x.rang}</i><b>${esc(x.nom || U.toi)}${x.moi && x.nom ? ` <small>(${esc(U.toi)})</small>` : ''}${sem ? `<small>${esc(remplir(U.defis[x.n > 1 ? 1 : 0], { n: x.n }))}</small>` : ''}</b><strong>${x.score}</strong>${x.id ? `<button data-x="${x.id}" aria-label="${esc(remplir(U.retirer, { nom: x.nom }))}">✕</button>` : '<span></span>'}</div>`).join('') || `<p class="petit">${esc(U.vide)}</p>`}</div>${Object.keys(j.e.collegues || {}).length ? '' : `<p class="petit">${esc(U.seul)}</p>`}
        <div class="cl-ajout"><b>${esc(U.ajouter)}</b><textarea rows="2" placeholder="${esc(U.aide)}"></textarea><button class="b-ligne">${esc(U.coller)}</button></div>${this.vueVoisins()}`; { const vo = corps.querySelector('[data-voisins]'); if (vo) vo.onclick = () => this.ouvrirVoisins(); }
      const nom = corps.querySelector('.cl-nom'); nom.oninput = () => j.nommer(nom.value); nom.onchange = () => { nom.value = j.pseudo(); maj(); };
      corps.querySelector('.cl-jouer').onclick = () => { if (s == null) return this.jouerDefi(); if (!j.pseudo()) { this.montrerToast(U.nomVide); return nom.focus(); } this.envoyerScore(); };
      corps.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { sem = b.dataset.s === '1'; maj(); }; }); corps.querySelectorAll('[data-x]').forEach((b) => { b.onclick = () => { if (!b.classList.contains('sur')) return b.classList.add('sur'); j.oublierCollegue(b.dataset.x); maj(); }; });
      const z = corps.querySelector('textarea'), lire = (t) => { const r = j.lireScore(t); this.montrerToast(!r ? U.non : r.moi ? U.moi : remplir(r.score == null ? U.okSans : U.ok, { nom: r.nom, s: r.score })); if (r && !r.moi) maj(); return r; };
      z.oninput = () => { if (/s=[\w-]{20,}/.test(z.value)) lire(z.value); }; corps.querySelector('.cl-ajout button').onclick = async () => { let t = z.value; if (!t.trim()) { try { t = await navigator.clipboard.readText(); } catch { /* refusé : on colle à la main */ } } if (!t.trim()) return z.focus(); lire(t); };
    };
    maj(); this.ouvrirFeuille({ icone: 'trophee', titre: U.titre, sousTitre: esc(remplir(V.sur, { n: j.numeroDefi() })), corps }); if (nomDabord) { this.montrerToast(U.nomVide); setTimeout(() => { const n = corps.querySelector('.cl-nom'); n && n.focus(); }, 450); }
  },
  // Un lien reçu d'un collègue : le score est dans l'adresse (après le #, jamais envoyé au serveur).
  recevoirLien() {
    if (this.recevoirVoisin()) return; if (!/^#s=/.test(location.hash)) return; const r = this.jeu.lireScore(location.hash); history.replaceState(null, '', location.pathname + location.search); if (!r || r.moi) return; const U = this.U.bureau.classement, app = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const essai = () => { if (this.jeu.tutoriel || !this.ecranLibre()) return setTimeout(essai, 4000); this.resultatVie({ sur: U.titre, titre: U.recu, portrait: 'p-fabre' }, { texte: remplir(r.score == null ? U.recuSans : U.recuTexte, { nom: r.nom, s: r.score, n: r.n }) + (ios && !app ? ' ' + U.safari : '') }); }; setTimeout(essai, 2500);
  },

  // ---------- Tes collègues dans le jeu ----------
  puceBureau(t) { const m = this.jeu.manie(t); return this.jeu.bureauActif() && !t.interim ? `<div class="ligne-diplomes">${m ? `<span class="vi-puce">${esc(m.nom)}</span>` : ''}<button class="b-perso" data-perso="${esc(t.id)}">✎ ${esc(this.U.bureau.perso.bouton)}</button></div>` : ''; },
  personnaliser(id, fini) {
    const j = this.jeu, t = j.e.equipe.find((x) => x.id === id), U = this.U.bureau.perso, B = this.D.bureau; if (!t) return; let look = t.modele, manie = t.manie || null; const m = this._modaleBureau(`<div class="modale vie perso"><div class="m-titre">${esc(insec(t.joueur ? U.titreToi : U.titre))}</div><div class="pe-looks">${B.looks.map((l) => `<button data-l="${l}">${this.img(this.portraitDe(l), 'portrait')}</button>`).join('')}</div><label class="champ"><small>${esc(t.joueur ? this.U.bureau.classement.nom : U.nom)}</small><input maxlength="16" autocomplete="off" value="${esc(t.joueur ? j.pseudo() : t.prenom)}"></label>${t.joueur ? '' : `<small class="pe-t">${esc(U.manie)}</small><div class="ma-noms">${B.manies.map((x) => `<button data-m="${x.id}">${esc(x.nom)}</button>`).join('')}</div>`}<p class="petit">${esc(t.joueur ? U.texteToi : U.texte)}</p><button class="b-jaune">${esc(U.garder)}</button><button class="vi-tard">${esc(this.U.logo.annuler)}</button></div>`);
    const maj = () => { m.querySelectorAll('[data-l]').forEach((b) => b.classList.toggle('on', b.dataset.l === look)); m.querySelectorAll('[data-m]').forEach((b) => b.classList.toggle('on', b.dataset.m === manie)); }; maj();
    m.querySelectorAll('[data-l]').forEach((b) => { b.onclick = () => { look = b.dataset.l; maj(); }; }); m.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { manie = b.dataset.m; maj(); }; });
    m.querySelector('.vi-tard').onclick = () => this._fermerBureau();
    m.querySelector('.b-jaune').onclick = () => { j.personnaliser(id, { prenom: m.querySelector('input').value, modele: look, manie }); this._fermerBureau(); if (this.interieur && this.interieur.id) this.interieur.peupler(); this.montrerToast(remplir(U.fait, { p: t.joueur ? j.pseudo() || t.prenom : t.prenom })); fini && fini(); };
  },

  // ---------- La Gazette ----------
  montrerGazette(N) {
    if (!N) return; const U = this.U.bureau.gazette, c = this.moteur.photo(), k = document.createElement('canvas'); k.width = 680; k.height = 400; { const x = k.getContext('2d'), w = Math.min(c.width * 0.92, c.height * 0.92 * 680 / 400), h = w * 400 / 680; x.drawImage(c, (c.width - w) / 2, (c.height - h) / 2, w, h, 0, 0, 680, 400); }
    const nom = remplir(U.nom, { v: N.ville }), m = this._modaleBureau(`<div class="modale gazette"><header><small>${esc(remplir(U.numero, { n: N.n }))}</small><small>${esc(new Date(N.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }))}</small><small>${esc(U.prix)}</small><h2>${esc(nom)}</h2></header><div class="gz-pages"><section><h3>${esc(insec(N.une.titre))}</h3>${N.une.texte ? `<p class="ga-chapo">${esc(insec(N.une.texte))}</p>` : ''}<figure><img src="${k.toDataURL('image/jpeg', 0.82)}" alt=""><figcaption>${esc(U.legende)}</figcaption></figure></section><section><h4>${esc(U.breves)}</h4>${N.breves.map((b) => `<p>${esc(insec(b))}</p>`).join('')}<div class="ga-bas"><div><h4>${esc(U.annonce)}</h4><p>${esc(insec(N.annonce))}</p></div><div><h4>${esc(U.horoscope)}</h4><p>${esc(insec(N.horoscope))}</p></div></div><p class="ga-ch">${esc(remplir(U.chiffres, { m: formatArgent(N.m), c: formatArgent(N.c) }))}</p></section></div><button class="b-jaune gz-tourner">${esc(U.tourner)}</button><button class="b-jaune gz-fin">${esc(U.fermer)}</button><button class="vi-tard">${esc(U.envoyer)}</button></div>`);
    m.querySelector('.gz-tourner').onclick = (e) => { e.target.closest('.gazette').classList.add('p2'); }; m.querySelector('.gz-fin').onclick = () => this._fermerBureau(); m.querySelector('.vi-tard').onclick = () => this.partager(remplir(U.message, { t: N.une.titre, v: N.ville }));
  },

  // ---------- Carte postale ----------
  modePhoto() {
    if (this._enquete || this._photo) return; const U = this.U.bureau.photo, P = document.createElement('div'); let style = 'carte'; this._photo = true; this._enquete = { placer() {}, libre: true, fermer: () => quitter() }; this.gerard.classList.add('cache'); this.fermerVues(); this.racine.classList.add('en-enquete', 'en-photo'); this.ancres.classList.add('cachees'); P.className = 'photo-ui';
    P.innerHTML = `<div class="ph-haut"><b>${esc(U.titre)}</b><button class="fermer" aria-label="${esc(this.U.fermer)}">✕</button></div><div class="ph-cadre"></div><div class="ph-bas"><div class="ph-styles">${Object.entries(U.styles).map(([k, t]) => `<button data-k="${k}">${esc(t)}</button>`).join('')}</div><button class="ph-prendre" aria-label="${esc(U.prendre)}"></button></div>`; this.racine.appendChild(P);
    const cadre = P.querySelector('.ph-cadre'), maj = () => P.querySelectorAll('[data-k]').forEach((b) => b.classList.toggle('on', b.dataset.k === style)), quitter = () => { P.remove(); this._photo = false; this._enquete = null; this.racine.classList.remove('en-enquete', 'en-photo'); this.ancres.classList.remove('cachees'); this.majBulles(); }; maj();
    P.querySelectorAll('[data-k]').forEach((b) => { b.onclick = () => { style = b.dataset.k; maj(); }; }); P.querySelector('.fermer').onclick = quitter;
    P.querySelector('.ph-prendre').onclick = async () => {
      const r = cadre.getBoundingClientRect(), c = this.moteur.photo(), e = this.moteur.renderer.domElement.getBoundingClientRect(), k = c.width / e.width; P.classList.add('flash'); navigator.vibrate && navigator.vibrate(12);
      const image = await this.composerPhoto(c, [(r.left - e.left) * k, (r.top - e.top) * k, r.width * k, r.height * k], style); setTimeout(() => { quitter(); this.montrerPhoto(image); }, 260);
    };
  },
  async composerPhoto(src, [sx, sy, sw, sh], style) {
    const U = this.U.bureau.photo, W = 1080, Hh = 1350, k = document.createElement('canvas'), x = k.getContext('2d'), ville = this.jeu.e.ville, soc = this.jeu.nomSociete(), main = '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive', sans = '-apple-system, "Segoe UI", system-ui, sans-serif'; k.width = W; k.height = Hh;
    const taille = (t, police, max, px) => { do { x.font = police.replace('%', px); px -= 4; } while (x.measureText(t).width > max && px > 24); }, photo = (dx, dy, dw, dh) => { const r = dw / dh, w = Math.min(sw, sh * r), h = w / r; x.filter = 'saturate(1.12) contrast(1.04)'; x.drawImage(src, sx + (sw - w) / 2, sy + (sh - h) / 2, w, h, dx, dy, dw, dh); x.filter = 'none'; };
    if (style === 'polaroid') { x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, W, Hh); photo(60, 60, W - 120, 1010); x.fillStyle = '#26324a'; x.textAlign = 'center'; const t = `${ville}, ${new Date(this.jeu.horloge()).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`; taille(t, `%px ${main}`, W - 140, 74); x.fillText(t, W / 2, 1195); x.font = `600 30px ${sans}`; x.fillStyle = '#66738a'; x.fillText(soc, W / 2, 1268); }
    else if (style === 'affiche') { x.fillStyle = '#12305f'; x.fillRect(0, 0, W, Hh); photo(0, 0, W, 1080); x.fillStyle = '#f7c948'; x.fillRect(0, 1066, W, 14); x.textAlign = 'center'; x.fillStyle = '#fff'; const t = ville.toUpperCase(); taille(t, `800 %px ${sans}`, W - 120, 132); x.fillText(t, W / 2, 1212); x.font = `600 38px ${sans}`; x.fillStyle = '#f7c948'; x.fillText(`${U.slogan} · ${soc}`, W / 2, 1290); }
    else {
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, Hh); photo(44, 44, W - 88, Hh - 88); const g = x.createLinearGradient(0, 880, 0, Hh - 44); g.addColorStop(0, 'rgba(10,25,60,0)'); g.addColorStop(1, 'rgba(10,25,60,.78)'); x.fillStyle = g; x.fillRect(44, 880, W - 88, Hh - 924); x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = `72px ${main}`; x.fillText(U.baisers, 92, 1110); taille(ville, `800 %px ${sans}`, W - 190, 128); x.fillText(ville, 88, 1238);
      const m = this.jeu.e.mascotte; let im = null; try { const I = m ? (await this.imagesMonde([m.espece], true))[m.espece] : (await this.imagesMonde(['copeau'])).copeau; im = new Image(); im.src = I; await im.decode(); } catch { im = null; }
      x.save(); x.translate(W - 268, 88); x.rotate(0.05); x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 16; x.fillRect(0, 0, 178, 214); x.shadowBlur = 0; x.fillStyle = '#d7e6ff'; x.fillRect(13, 13, 152, 188); if (im) x.drawImage(im, 19, 22, 140, 140); x.fillStyle = '#1f4fa8'; x.textAlign = 'center'; taille(soc, `700 %px ${sans}`, 140, 26); x.fillText(soc, 89, 188); x.restore();
    }
    return k;
  },
  async montrerPhoto(k) {
    const U = this.U.bureau.photo, blob = await new Promise((r) => k.toBlob(r, 'image/jpeg', 0.92)), url = URL.createObjectURL(blob), f = new File([blob], 'mesure-empire.jpg', { type: 'image/jpeg' }), peut = !!(navigator.canShare && navigator.canShare({ files: [f] }));
    const m = this._modaleBureau(`<div class="modale photo-prete"><div class="m-titre">${esc(U.prete)}</div><img src="${url}" alt=""><div class="pp-boutons">${peut ? `<button class="b-jaune">${esc(U.envoyer)}</button>` : ''}<a class="${peut ? 'b-ligne' : 'b-jaune'}" href="${url}" download="mesure-empire.jpg">${esc(U.enregistrer)}</a></div><button class="vi-tard">${esc(this.U.fermer)}</button></div>`);
    if (peut) m.querySelector('button.b-jaune').onclick = async () => { try { await navigator.share({ files: [f], text: remplir(U.message, { v: this.jeu.e.ville }) }); } catch (e) { if (!e || e.name !== 'AbortError') this.montrerToast(U.erreur); } };
    m.querySelector('.vi-tard').onclick = () => { URL.revokeObjectURL(url); this._fermerBureau(); };
  }
};
