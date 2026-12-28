// 1.5 : les écrans du style : le garage (essai libre sur plateau tournant) et la déco à placer au doigt.
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';
import { empreinte, placeLibre, placeProche, meilleurePlace } from '../logic/style.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const creer = (b, c, html = '') => { const e = document.createElement(b); e.className = c; e.innerHTML = html; return e; };
const CLES = { modeles: 'modele', couleurs: 'couleur', bandes: 'bande', toits: 'acc' };

export const EcransStyle = {
  // ---------- Garage ----------
  ouvrirGarage() {
    const j = this.jeu, U = this.U.garage, K = this.D.reglages.garage; if (!K || j.tutoriel) return;
    this.fermerDeco && this.fermerDeco(); let genre = 'modeles', essai = {}, vitrine = null; const vignettes = this._vignettes || (this._vignettes = {});
    const corps = creer('div', 'garage', `<div class="ga-scene"><canvas></canvas><small>${esc(U.tourner)}</small></div><div class="ga-titre"><b></b><span></span></div><div class="segment">${Object.keys(CLES).map((g) => `<button data-g="${g}">${esc(U.genres[g])}</button>`).join('')}</div><div class="ga-grille"></div>`);
    const pied = creer('button', 'b-jaune'), grille = corps.querySelector('.ga-grille');
    const effet = (b) => Object.entries(b || {}).filter(([, v]) => v).map(([k, v]) => remplir(U.bonus[k], { n: String(Math.round(v * 10) / 10).replace('.', ',') })).join(' · ');
    const carte = (x) => {
      const L = j.lookFlotte(essai).ids, on = L[CLES[genre]] === x.id, a = j.garageAcquis(genre, x.id);
      const visuel = genre === 'couleurs' ? `<i class="ga-pot" style="background:${x.couleur}"></i>` : vignettes[genre + x.id] ? `<img src="${vignettes[genre + x.id]}" alt="">` : '<i class="ga-vide"></i>';
      return `<button class="ga-carte ${on ? 'on' : ''}" data-id="${x.id}">${visuel}<b>${esc(x.nom)}</b>${x.bonus ? `<small class="ga-bonus">${esc(effet(x.bonus))}</small>` : ''}<em class="${a ? 'acquis' : ''}">${a ? esc(U.acquis) : x.gamme ? esc(U.avecConfort) : formatArgent(x.prix) + ' €'}</em></button>`;
    };
    const dessiner = async () => {
      const g = genre; if (g === 'couleurs' || K[g].every((x) => vignettes[g + x.id])) return;
      const { rendreLooks } = await import('./icones.js');
      const R = rendreLooks(K[g].map((x) => ({ id: g + x.id, modele: g === 'modeles' ? x.id : g === 'bandes' ? 'van' : 'citadine', couleur: '#2F7DF6', bande: g === 'bandes' ? x.id : null, acc: g === 'toits' ? x.id : null })));
      Object.assign(vignettes, R); if (corps.isConnected) maj();
    };
    const majPied = () => {
      const p = j.prixGarage(essai), L = j.lookFlotte(essai).ids, A = j.lookFlotte().ids, pareil = Object.keys(L).every((k) => L[k] === A[k]);
      pied.disabled = pareil || p > j.e.argent;
      pied.textContent = pareil ? U.actuel : p === Infinity ? U.bloque : p > j.e.argent ? remplir(U.manque, { p: formatArgent(p - j.e.argent) }) : p ? remplir(U.acheter, { p: formatArgent(p) }) : U.rouler;
    };
    const maj = () => {
      const x = j.pieceGarage(genre, j.lookFlotte(essai).ids[CLES[genre]]);
      const total = effet(j.bonusGarage()); { const s = this.feuille.querySelector('.f-sous'), t = total ? remplir(U.total, { b: total }) : U.aide; if (s && corps.isConnected && s.textContent !== t) s.textContent = t; }
      corps.querySelector('.ga-titre b').textContent = x.nom; corps.querySelector('.ga-titre span').textContent = x.texte || '';
      corps.querySelectorAll('[data-g]').forEach((b) => b.classList.toggle('choisi', b.dataset.g === genre)); const y = grille.scrollLeft;
      grille.className = 'ga-grille g-' + genre; grille.innerHTML = K[genre].map(carte).join(''); grille.scrollLeft = y;
      grille.querySelectorAll('button').forEach((b) => { b.onclick = () => { essai = { ...essai, [CLES[genre]]: b.dataset.id }; vitrine && vitrine.montrer(j.lookFlotte(essai)); maj(); }; }); majPied();
    };
    corps.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => { genre = b.dataset.g; grille.scrollLeft = 0; maj(); dessiner(); }; });
    pied.onclick = () => {
      const p = j.prixGarage(essai); if (!j.validerGarage(essai)) return; essai = {}; maj(); vitrine && vitrine.montrer(j.lookFlotte()); this.confettis(corps.querySelector('.ga-scene')); this.montrerToast(p ? U.bravo : U.change);
    };
    maj(); this.ouvrirFeuille({ icone: 'voiture', titre: U.titre, sousTitre: esc(U.aide), corps, pied, maj: majPied }); maj();
    import('./vitrine.js').then((m) => { if (!corps.isConnected) return; vitrine = new m.Vitrine(corps.querySelector('canvas')); vitrine.montrer(j.lookFlotte(essai)); this._vitrine = vitrine; dessiner(); });
  },

  // ---------- Déco : on touche un meuble, on le glisse, on le tourne ----------
  ouvrirDeco() {
    const j = this.jeu, U = this.U.mobilier, K = this.D.reglages.mobilier; if (!K || j.tutoriel || this._deco || !this.interieur) return;
    this.feuille.classList.remove('ouverte'); this.voile.classList.remove('vu', 'transparent'); this.feuilleMaj = null; this.marquerOnglet(null); this.ville.selectionner(null);
    if (this.modeOuvert()) this.quitterMode(); const I0 = this.interieur; if (I0.id) I0.fermer(); I0.enPlus = this.devantDe('agence'); if (!this.ouvrirInterieur('agence')) { I0.enPlus = null; return; }
    const I = this.interieur, zMax = this.ctrl.zoomMax, D = this._deco = { sel: null, theme: null, images: {} }, bas = creer('div', 'deco-bas'); this.racine.appendChild(bas); this.racine.classList.add('en-deco'); this.ancres.classList.add('cachees');
    // La pièce entière, centrée entre le bandeau et le panneau du bas ; elle se recadre quand le panneau change de hauteur.
    let bord = 0; const cadrer = () => {
      const h1 = bas.getBoundingClientRect().top - 10; if (Math.abs(h1 - bord) < 24) return; bord = h1; const M = this.moteur, b = this.ville.batiments.get('agence').def, h0 = this.racine.getBoundingClientRect().top + 96, L = Math.min(innerWidth, 620), z = Math.min(L / (Math.max(I.lx, I.lz) * 1.52), (h1 - h0) / (Math.max(I.lx, I.lz) * 1.22)) * M.vueHauteur / innerHeight;
      this.ctrl.zoomMax = Math.max(zMax, z); this.ctrl.viser(this.cibleQuiMontre(new THREE.Vector3(b.x, 1.3, b.z), innerWidth / 2, (h0 + h1) / 2, z), z);
    };
    // Socle coloré sous le meuble choisi : bleu si la place est bonne, rouge sinon.
    const socle = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#2F7DF6', transparent: true, opacity: 0.5, depthWrite: false })); socle.rotation.x = -Math.PI / 2; socle.visible = false; socle.renderOrder = 3;
    const libre = (m) => m.plat ? placeLibre(empreinte(m.x, m.z, m.hx, m.hz, m.r), [], I.salle) : placeLibre(empreinte(m.x, m.z, m.hx, m.hz, m.r), I.obstaclesSauf(m), I.salle);
    const marquer = () => { const m = D.sel; if (socle.parent !== I.groupe && I.groupe) I.groupe.add(socle); socle.visible = !!m; if (!m) return; const E = empreinte(m.x, m.z, m.hx, m.hz, m.r); socle.position.set(m.x, I.solY + 0.045, m.z); socle.scale.set(E.hx * 2 + 0.25, E.hz * 2 + 0.25, 1); socle.material.color.set(libre(m) ? '#2F7DF6' : '#e0463c'); };
    const enregistrer = (m) => { m.bon = [m.x, m.z, m.r]; if (m.essai) return; if (m.objet) j.poserMeuble(m.objet, m.x, m.z, m.r); else j.deplacerOrigine(m.cle, m.x, m.z, m.r); };
    const choisir = (m) => { if (D.sel && D.sel.essai && D.sel !== m) I.retirer(D.sel); D.sel = m; if (m) m.saut = 0; marquer(); maj(); };
    const aller = (m, x, z, r = m.r) => { Object.assign(m, { x, z, r }); I.placer(m); marquer(); };
    const rayon = new THREE.Raycaster(), sol = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), viser = (e) => { const R = this.moteur.renderer.domElement.getBoundingClientRect(); rayon.setFromCamera(new THREE.Vector2(((e.clientX - R.left) / R.width) * 2 - 1, -((e.clientY - R.top) / R.height) * 2 + 1), this.moteur.camera); };
    const auSol = () => { sol.constant = -(0.22 + I.solY); const p = rayon.ray.intersectPlane(sol, new THREE.Vector3()); return p && I.groupe.worldToLocal(p); };
    const dedans = (m, x, z) => { const E = empreinte(0, 0, m.hx, m.hz, m.r), S = I.salle, k = (v, l, h) => Math.max(-l + h, Math.min(l - h, Math.round(v * 10) / 10)); return [k(x, S.x, E.hx), k(z, S.z, E.hz)]; };
    // Lâché sur un autre meuble : il glisse à la place libre la plus proche ; s'il n'y en a pas, il revient d'où il vient.
    const deposer = (m) => {
      if (!libre(m)) { const p = placeProche(m.x, m.z, m.hx, m.hz, m.r, m.plat ? [] : I.obstaclesSauf(m), I.salle); if (p) aller(m, p.x, p.z); else { if (m.bon) aller(m, m.bon[0], m.bon[1], m.bon[2]); this.montrerToast(U.occupe); } }
      if (libre(m)) enregistrer(m); m.saut = 0; maj();
    };
    let prise = null;
    this.ctrl.prise = {
      bas: (e) => {
        viser(e); const t = I.mobiles.map((m) => ({ m, d: (rayon.intersectObject(m.o, true)[0] || {}).distance })).filter((x) => x.d != null).sort((p, q) => (p.m.plat - q.m.plat) || p.d - q.d)[0], p = auSol();
        const dessus = D.sel && p && Math.abs(p.x - D.sel.x) < D.sel.hx + 0.4 && Math.abs(p.z - D.sel.z) < D.sel.hz + 0.4 ? D.sel : null, m = dessus || (t && t.m); if (!m || !p) return false;
        if (m !== D.sel) choisir(m); prise = { m, dx: m.x - p.x, dz: m.z - p.z }; return true;
      },
      bouge: (e) => { if (!prise) return; viser(e); const p = auSol(); if (!p) return; const m = prise.m; aller(m, ...dedans(m, p.x + prise.dx, p.z + prise.dz)); },
      haut: () => { if (!prise) return; const m = prise.m; prise = null; deposer(m); },
      // Toucher le sol : le meuble choisi y va.
      vide: (e) => { const m = D.sel; if (!m) return; viser(e); const p = auSol(), S = I.salle; if (!p || Math.abs(p.x) > S.x + 0.5 || Math.abs(p.z) > S.z + 0.5) { if (!m.essai) choisir(null); return; } aller(m, ...dedans(m, p.x, p.z)); deposer(m); }
    };
    const proposer = async (M, objet) => {
      if (D.sel && D.sel.essai) I.retirer(D.sel); D.sel = null;
      const m = await I.ajouter(M, objet || null); if (!m || !this._deco) return; const p = m.plat ? { x: 0, z: 0, r: 0 } : meilleurePlace(m.hx, m.hz, I.obstaclesSauf(m), I.salle);
      if (!p) { I.retirer(m); this.montrerToast(U.plein); return maj(); }
      aller(m, p.x, p.z, p.r); m.bon = [m.x, m.z, m.r]; if (objet) { m.essai = null; j.poserMeuble(objet, m.x, m.z, m.r); feterTheme(); } else m.essai = M; choisir(m);
    };
    const feterTheme = () => { const t = D.fete; D.fete = null; if (!t) return; this.confettis(); this.montrerToast(remplir(U.themeFait, { t: t.nom, n: t.repos })); };
    this._surMobilier = (x) => { if (x.theme) D.fete = x.theme; };
    const maj = () => {
      const m = D.sel, T = j.themesMobilier(), L = j.mobilier(), M = m && (m.objet || m.essai) ? (m.essai || j.meuble(m.objet.id)) : null; if (D.liste) D.defile = D.liste.scrollLeft;
      const haut = `<div class="de-tete"><div><b>${esc(U.titre)}</b><small>${esc(remplir(U.moral, { n: j.reposMoral() }))}</small></div><button class="b-petit" data-fin>${esc(U.fini)}</button></div>`;
      if (m) {
        const p = m.essai && m.essai.prix, cher = p > j.e.argent;
        bas.innerHTML = haut + `<div class="de-choix"><div class="de-nom"><b>${esc(M ? M.nom : U.origine)}</b><small>${esc(M && M.texte || U.glisser)}</small></div><div class="de-actions"><button data-tourner>${this.tourneSvg()}<span>${esc(U.tourner)}</span></button>${m.essai ? `<button data-annuler><span>${esc(U.annuler)}</span></button>` : m.objet ? `<button data-ranger><span>${esc(U.ranger)}</span></button>` : ''}<button class="de-ok" data-ok ${cher ? 'disabled' : ''}><span>${m.essai ? (cher ? esc(remplir(U.manque, { p: formatArgent(p - j.e.argent) })) : esc(remplir(U.acheter, { p: formatArgent(p) }))) : esc(U.poser)}</span></button></div></div>`;
        bas.querySelector('[data-tourner]').onclick = () => { const r0 = m.r, x0 = m.x, z0 = m.z; // le premier angle qui tient, quitte à se décaler un peu
          for (let k = 1; k < 8; k++) { const r = (r0 + 45 * k) % 360; aller(m, ...dedans({ ...m, r }, x0, z0), r); if (libre(m) || placeProche(m.x, m.z, m.hx, m.hz, m.r, m.plat ? [] : I.obstaclesSauf(m), I.salle)) return deposer(m); }
          aller(m, x0, z0, r0); this.montrerToast(U.occupe); };
        const an = bas.querySelector('[data-annuler]'); if (an) an.onclick = () => choisir(null);
        const ra = bas.querySelector('[data-ranger]'); if (ra) ra.onclick = () => { j.rangerMeuble(m.objet); I.retirer(m); D.sel = null; choisir(null); };
        bas.querySelector('[data-ok]').onclick = (ev) => { if (!m.essai) return choisir(null); const o = j.acheterMeuble(m.essai.id, m.x, m.z, m.r); if (!o) return this.montrerToast(U.trop); m.objet = o; m.essai = null; this.confettis(ev.currentTarget); feterTheme(); choisir(null); };
      } else {
        const res = new Map(); for (const o of L) if (!o.p) res.set(o.id, (res.get(o.id) || 0) + 1); const liste = K.liste.filter((x) => (!x.cadeau || res.has(x.id)) && (!D.theme || x.theme === D.theme)).sort((x, y) => (res.has(y.id) ? 1 : 0) - (res.has(x.id) ? 1 : 0));
        bas.innerHTML = haut + `<div class="de-themes"><button data-th="" class="${D.theme ? '' : 'on'}">${esc(U.tout)}</button>${T.map((t) => `<button data-th="${t.id}" class="${D.theme === t.id ? 'on' : ''} ${t.fait ? 'fait' : ''}">${esc(t.nom)} ${t.fait ? '✓' : `${t.n}/${t.sur}`}</button>`).join('')}</div><div class="de-liste">${liste.map((x) => { const n = L.filter((o) => o.id === x.id && o.p).length; return `<button data-m="${x.id}" class="${res.has(x.id) ? 'reserve' : ''}">${n ? `<i class="de-n">×${n}</i>` : ''}<img alt="" ${D.images[x.id] ? `src="${D.images[x.id]}"` : ''}><b>${esc(x.nom)}</b><em>${res.has(x.id) ? esc(remplir(U.reserve, { n: res.get(x.id) })) : formatArgent(x.prix) + ' €'}</em></button>`; }).join('')}</div>`;
        bas.querySelectorAll('[data-th]').forEach((x) => { x.onclick = () => { D.theme = x.dataset.th || null; D.defile = 0; maj(); }; });
        D.liste = bas.querySelector('.de-liste'); D.liste.scrollLeft = D.defile || 0;
        bas.querySelectorAll('[data-m]').forEach((x) => { x.onclick = () => proposer(j.meuble(x.dataset.m), L.find((o) => o.id === x.dataset.m && !o.p)); });
      }
      bas.querySelector('[data-fin]').onclick = () => { this.fermerDeco(); this.ouvrirAgence('style'); }; cadrer();
    };
    D.fin = () => { if (D.sel && D.sel.essai) I.retirer(D.sel); socle.removeFromParent(); socle.geometry.dispose(); socle.material.dispose(); bas.remove(); this.racine.classList.remove('en-deco'); this.ancres.classList.remove('cachees'); this.ctrl.prise = null; this._surMobilier = null; this.ctrl.zoomMax = zMax; I.enPlus = null; if (I.id) { I.fermer(); I.ouvrir('agence'); } };
    maj(); this.imagesMeubles().then((R) => { D.images = R; this._imAgence = R.canape; if (this._deco === D && !D.sel) maj(); });
  },
  fermerDeco() { const D = this._deco; if (!D) return; this._deco = null; D.fin(); },
  imagesMeubles() { return this._imMeubles || (this._imMeubles = import('./icones.js').then((m) => m.rendreMeubles(this.D.reglages.mobilier.liste, this.D.interieurs)).catch((e) => { console.warn('Meubles', e); return {}; })); },
  tourneSvg() { return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 6M20 5v6h-6"/></svg>'; },

  // Onglet « Style » de l'agence.
  vueStyle(nb) {
    const j = this.jeu, e = j.e, U = this.U.agence, UD = this.U.deco, UG = this.U.garage, UM = this.U.mobilier, R = this.D.reglages, T = j.themesMobilier();
    const look = j.lookFlotte(), cle = 'moi-' + Object.values(look.ids).join('-'), V = this._vignettes || (this._vignettes = {}), img = V[cle], nV = R.garage.modeles.filter((x) => j.garageAcquis('modeles', x.id)).length;
    if (!img && this._vignetteEnCours !== cle) { this._vignetteEnCours = cle; import('./icones.js').then((m) => { Object.assign(V, m.rendreLooks([{ ...look, id: cle }])); if (this.feuilleMaj) this.feuilleMaj(true); }); }
    let html = `<div class="st-portes"><button data-garage>${img ? `<img src="${img}" alt="">` : this.img('voiture', 'mini')}<b>${esc(UG.titre)}</b><small>${esc(remplir(nV > 1 ? UG.resume : UG.resumeUn, { n: nV, t: R.garage.modeles.length }))}</small></button><button data-meubler>${this._imAgence ? `<img src="${this._imAgence}" alt="">` : this.img('batiment', 'mini')}<b>${esc(UM.bouton)}</b><small>${esc(remplir(UM.resume, { n: T.filter((t) => t.fait).length, t: T.length }))}</small></button></div>`;
    const ST = R.style, cur = j.styleAgence();
    html += `<div class="style-ag"><b>${UD.style}</b><small>${UD.styleAide}</small><button class="b-ligne" data-logo>${this.logoSociete('in')} ${this.U.logo.modifier}</button>`;
    for (const [genre, lib, c] of [['facades', UD.facade, cur.facade], ['sols', UD.sol, cur.sol], ['murs', UD.murs, cur.murs]].filter((x) => ST[x[0]])) {
      html += `<div class="nuancier"><span>${lib}</span>`;
      for (const x of ST[genre]) { const a = j.styleAcquis(genre, x.id), on = c && c.id === x.id; html += `<button class="nuance ${on ? 'on' : ''}" data-style="${genre}:${x.id}" ${!a && e.argent < x.prix ? 'disabled' : ''} title="${esc(x.nom)}"><i style="background:${x.couleur}${x.plinthe ? ';box-shadow:inset 0 -5px 0 ' + x.plinthe : ''}"></i><small>${esc(x.nom)}${x.bonus ? `<br><b class="ga-bonus">${esc(x.bonus.moral ? `moral +${x.bonus.moral}` : `paie +${x.bonus.prix} %`)}</b>` : ''}</small><em>${a ? (on ? '✓' : '') : nb(x.prix) + ' €'}</em></button>`; }
      html += '</div>';
    }
    html += '</div>'; const FL = (R.flotte || {}).gammes;
    if (FL && FL.length) {
      const UF = this.U.flotte, g = j.gammeFlotte(), suiv = FL[FL.indexOf(g) + 1];
      html += `<div class="gamme-flotte"><b>${UF.titre}</b><small>${UF.aide}</small><div class="rangee">${this.img('voiture', 'mini')}<div class="large"><small>${UF.actuel}</small><b>${esc(g.nom)}</b><small>${esc(g.texte)}</small></div></div>`;
      if (suiv) html += `<div class="rangee">${this.img('voiture', 'mini')}<div class="large"><small>${UF.passer}</small><b>${esc(suiv.nom)}</b><small>${esc(suiv.texte)}</small><small class="effet">${remplir(UF.effet, { m: suiv.moral - (g.moral || 0), p: Math.round((1 - suiv.panne / (g.panne || 1)) * 100), c: Math.round((suiv.mensuel / (g.mensuel || 1) - 1) * 100) })}</small></div><button class="b-acheter" data-flotte="${suiv.id}" ${e.argent < suiv.prix ? 'disabled' : ''}>${nb(suiv.prix)} €</button></div>`;
      html += '</div>';
    }
    return html;
  }
};
