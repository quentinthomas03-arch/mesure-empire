// 1.0 : écrans du monde (règles : src/logic/monde.js, contenu : data/monde.json, textes : ui.monde).
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';
import * as M3 from '../scene/monde.js';
import { picto } from './pictos.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const insec = (s) => String(s).replace(/« /g, '«\u00a0').replace(/ ([»?!:;])/g, '\u00a0$1');
const creer = (n, c, h = '') => { const e = document.createElement(n); e.className = c; e.innerHTML = h; return e; };

export const EcransMonde = {
  // ---------- Images des poussières et des mascottes (dessinées une fois, à la demande) ----------
  async imagesMonde(cles, betes = false) {
    const C = this._imgMonde || (this._imgMonde = {}), L = cles.filter((k) => !C[k]); if (L.length) { const I = await import('./icones.js'); Object.assign(C, betes ? I.rendreMascottes(L) : I.rendrePoussieres(L.map((k) => ({ E: this.jeu.espece(k.replace('*', '')), doree: k.endsWith('*') })))); } return C;
  },
  clePoussiere(id) { return id + ((this.jeu.poussieresE().vues[id] || 0) >= this.D.reglages.monde.poussieres.doree ? '*' : ''); },

  // ---------- Poussières en liberté dans la ville ----------
  majPoussieres() {
    const j = this.jeu, V = this._pous || (this._pous = new Map()), L = j.mondeActif() ? j.poussieresE().libres : [];
    for (const [id, p] of V) if (!L.includes(p.o)) { p.el.remove(); M3.vider(p.g); V.delete(id); }
    for (const o of L) if (!V.has(o.id)) {
      const b = this.ville.batiments.get(o.lieu) || this.ville.batiments.get('agence'); if (!b) continue; const g = new THREE.Group(), c = M3.construirePoussiere(j.espece(o.id)); g.add(c); g.scale.setScalar(2.5); g.rotation.y = Math.PI / 4; this.ville.groupe.add(g);
      const coins = this.placesLibres(b), base = coins[0].clone(), el = creer('button', 'pous-cible'); el.setAttribute('aria-label', this.U.monde.poussiere.attraper); el.onclick = (e) => { e.stopPropagation(); this.toucherPoussiere(o.id); };
      this.ancres.appendChild(el); g.position.copy(base); V.set(o.id, { o, g, c, el, coins, base, vers: base.clone(), n: 0, saut: 0, t: V.size * 1.3, dort: j.espece(o.id).dort });
    }
  },
  // Emplacements dégagés près d'un bâtiment : ni dans un mur, ni caché derrière un voisin (la caméra regarde depuis +x +z).
  placesLibres(b) {
    const R = [...this.ville.batiments.values()].filter((q) => q.objet.visible && q.taille).map((q) => { const m = Math.max(q.taille.x, q.taille.z) / 2 + 0.9; return [q.def.x - m, q.def.x + m, q.def.z - m, q.def.z + m]; }), E = this.ville.emprise(), L = [];
    for (let d = 0; d < 15; d += 1.4) for (let a = 0; a < 16; a++) { const r = Math.max(b.taille.x, b.taille.z) / 2 + 1 + d, x = b.def.x + Math.cos(a / 16 * 6.283) * r, z = b.def.z + Math.sin(a / 16 * 6.283) * r; if (x < E.x0 + 4 || x > E.x1 - 5 || z < E.z0 + 4 || z > E.z1 - 5) continue; let ok = true; for (let k = 0; k <= 7 && ok; k += 1) if (R.some(([x0, x1, z0, z1]) => x + k > x0 && x + k < x1 && z + k > z0 && z + k < z1)) ok = false; if (ok) L.push([d - (Math.cos(a / 16 * 6.283) + Math.sin(a / 16 * 6.283)) * 1.5, new THREE.Vector3(x, 0.15, z)]); }
    L.sort((p, q) => p[0] - q[0]); const C = []; for (const [, v] of L) if (C.every((c) => { const d = c.distanceTo(v); return d > 3.4; }) && (!C.length || C[0].distanceTo(v) < 9)) { C.push(v); if (C.length === 4) break; } return C.length ? C : [new THREE.Vector3(b.def.x + 5, 0.15, b.def.z + 5)];
  },
  animerMonde(dt) {
    if (this._pous) for (const p of this._pous.values()) {
      p.t += dt; const d = p.g.position.distanceTo(p.vers); if (d > 0.05) { const v = Math.min(1, dt * 7); p.g.position.lerp(p.vers, v); } p.saut = Math.max(0, p.saut - dt * 1.9);
      p.c.position.y = p.saut > 0 ? Math.sin(p.saut * Math.PI) * 0.9 : p.dort ? 0 : Math.abs(Math.sin(p.t * 3)) * 0.22; const e = p.dort ? 1 + Math.sin(p.t * 2) * 0.05 : 1 + Math.cos(p.t * 6) * 0.05; p.c.scale.set(2 - e, e, 2 - e); p.c.rotation.y = p.saut > 0 ? p.saut * 6.28 : Math.sin(p.t * 1.1) * 0.3;
      const q = this.moteur.versEcran(p.g.position.clone().setY(1.7)), cache = !q.visible || !!this.interieur.id; p.el.style.display = cache ? 'none' : ''; p.el.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -50%)`; p.g.visible = !this.interieur.id;
    }
    const m = this.interieur.masc, on = !!(m && this.interieur.id === 'agence' && !this._deco && !this.feuille.classList.contains('ouverte')); if (!this._mascEl && on) { this._mascEl = creer('button', 'masc-cible'); this._mascEl.setAttribute('aria-label', this.U.monde.mascotte.caresser); this._mascEl.onclick = (e) => { e.stopPropagation(); this.caresserMascotte(); }; this.racine.insertBefore(this._mascEl, this.feuille.parentNode === this.racine ? this.feuille : null); }
    if (this._mascEl) { this._mascEl.style.display = on ? '' : 'none'; if (on) { const v = m.o.getWorldPosition(new THREE.Vector3()); v.y += 0.6; const q = this.moteur.versEcran(v); this._mascEl.style.transform = `translate(${q.x}px, ${q.y}px) translate(-50%, -50%)`; } }
  },
  toucherPoussiere(id) {
    const p = this._pous.get(id); if (!p || p.saut > 0.45) return; p.n++; p.saut = 1; navigator.vibrate && navigator.vibrate(12);
    if (p.n < p.o.touches) { p.vers = p.coins[p.n % p.coins.length].clone(); this.montrerToast(this.U.monde.poussiere.fuit[p.n % this.U.monde.poussiere.fuit.length]); return; }
    p.el.style.pointerEvents = 'none'; this.ville.eclat(p.g.position.clone().setY(1), 3, true); setTimeout(() => { const r = this.jeu.attraperPoussiere(id); this.majPoussieres(); this.majBulles(); if (r) this.montrerPrise(r); }, 380);
  },
  async montrerPrise(r) {
    const U = this.U.monde.poussiere, x = r.x; if (!r.neuve && !r.doree) return this.montrerToast(remplir(U.encore, { nom: x.nom, n: r.n }));
    this._vieOuverte = true; const k = this.clePoussiere(x.id), I = await this.imagesMonde([k]), P = r.palier; this.modale.innerHTML = this.cartePoussiere(x, I[k], [r.neuve ? U.neuve : U.doree, r.prime ? `+${formatArgent(r.prime)} € · +1 ♥` : '', P ? remplir(P.meuble ? U.palierMeuble : U.palier, { n: P.n, p: formatArgent(P.argent || 0), m: P.meuble ? this.jeu.meuble(P.meuble).nom : '' }) : '']);
    this.modale.classList.add('vu'); const b = this.modale.querySelector('.b-jaune'); b.onclick = () => { this.modale.classList.remove('vu'); this._vieOuverte = false; this.majBulles(); }; if (r.neuve) setTimeout(() => this.confettis(this.modale.querySelector('.po-img')), 250);
  },
  cartePoussiere(x, img, gains = []) {
    const U = this.U.monde.poussiere; return `<div class="modale poussiere r${x.rare}"><small class="po-rare">${esc(U.rarete[x.rare])}</small><div class="po-img" style="--c:${x.c1}"><img src="${img}" alt=""></div><div class="m-titre">${esc(x.nom)}</div><span class="po-quoi">${esc(x.quoi)}</span><p class="po-dit">${esc(insec(`« ${x.dit} »`))}</p><p class="po-vrai"><b>${esc(U.vrai)}</b> ${esc(insec(x.vrai))}</p>${gains.filter(Boolean).map((g) => `<em>${esc(g)}</em>`).join('')}<button class="b-jaune">${esc(this.U.vie.continuer)}</button></div>`;
  },
  vueCollection() { const j = this.jeu, U = this.U.monde.collection; if (!j.mondeActif() || j.tutoriel) return ''; const n = j.nPoussieres(), t = this.D.monde.especes.length, p = this.D.reglages.monde.poussieres.paliers[j.poussieresE().paliers]; return `<button class="carte-vie" data-collection><b>${esc(U.titre)} <span class="cv-n">${n} / ${t}</span></b><div class="barre"><i style="width:${Math.round(n / t * 100)}%"></i></div><small>${esc(p ? remplir(U.prochain, { n: p.n, c: p.meuble ? j.meuble(p.meuble).nom : formatArgent(p.argent) + ' €' }) : U.complet)}</small></button>`; },
  async ouvrirCollection() {
    const j = this.jeu, U = this.U.monde.collection, E = this.D.monde.especes, vues = j.poussieresE().vues, corps = creer('div', 'collection'); const n = j.nPoussieres();
    const maj = (I) => { corps.innerHTML = `<p class="petit">${esc(insec(U.aide))}</p><div class="co-grille">${E.map((x) => { const k = this.clePoussiere(x.id), v = vues[x.id]; return `<button class="co-carte r${x.rare} ${v ? '' : 'inconnue'}" data-e="${x.id}">${I[k] ? `<img src="${I[k]}" alt="">` : '<i></i>'}<b>${esc(v ? x.nom : '???')}</b><small>${esc(v ? '×' + v : x.speciale ? U.alerte : x.rare === 2 ? U.legende : x.meteo ? remplir(U.temps, { m: this.U.monde.meteo.noms[x.meteo[0]].toLowerCase() }) : x.quoi)}</small></button>`; }).join('')}</div>`; corps.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => { const x = j.espece(b.dataset.e), k = this.clePoussiere(x.id); if (!vues[x.id]) return this.montrerToast(U.pasEncore); this.modale.innerHTML = this.cartePoussiere(x, I[k]); this.modale.classList.add('vu'); this.modale.querySelector('.b-jaune').onclick = () => this.modale.classList.remove('vu'); }; }); };
    maj(this._imgMonde || {}); this.ouvrirFeuille({ icone: 'cible', titre: U.titre, sousTitre: `${n} / ${E.length}`, corps }); await new Promise((r) => setTimeout(r, 420)); const I = await this.imagesMonde(E.map((x) => this.clePoussiere(x.id))); if (corps.isConnected) maj(I);
  },

  // ---------- Météo ----------
  majMeteo() {
    const m = this.jeu.meteoCompte() && this.jeu.meteo(), id = m ? m.id : null; if (this.ville.meteo !== id) { this.ville.meteo = id; if (id) this.ville.tomber(id); } if (!this._voile) { this._voile = creer('div', 'voile-meteo'); this.ancres.parentElement.insertBefore(this._voile, this.ancres); }
    const dedans = !!this.interieur.id; if (this._dedans !== dedans) { this._dedans = dedans; if (id) this.ville.tomber(dedans ? '' : id); } const v = dedans ? '' : this._ciel ? 'alerte' : id || ''; if (this._ciel) this._voile.style.setProperty('--ciel', this._ciel.teinte); if (this._voile.dataset.m !== v) this._voile.dataset.m = v; if (!m) return this._ciel || null;
    const U = this.U.monde.meteo; if (this._meteoVue !== id && this.jeu.meteoCompte() && this.ecranLibre && this.ecranLibre()) { const avant = this._meteoVue; this._meteoVue = id; if (avant !== undefined || U.dit[id]) this.direGerard(`${U.dit[id]} ${this.effetsMeteo()}`.trim(), 7); }
    return this._ciel || (this.D.monde.cieux || {})[id] || null;
  },
  effetsMeteo(metier, quoi) {
    const m = this.jeu.meteoCompte() && this.jeu.meteo(), U = this.U.monde.meteo; if (!m) return ''; const nom = (k) => (this.D.metiers.metiers.find((x) => x.id === k) || {}).nom, L = [];
    if (quoi !== 'duree') for (const [k, v] of Object.entries(m.prix || {})) if (!metier || k === metier) L.push(remplir(U.prix, { m: nom(k), p: Math.round((v - 1) * 100) })); for (const [k, v] of Object.entries(m.duree || {})) if ((!metier || k === metier) && (metier || (this.jeu.e.metiers || []).includes(k))) L.push(remplir(U.duree, { m: nom(k), p: Math.round((v - 1) * 100) }));
    return (metier ? L : L.slice(0, 2)).join(' ');
  },
  pictoMeteo() { const m = this.jeu.meteoCompte() && this.jeu.meteo(); return m ? picto('m_' + m.id, 'meteo') : null; },
  ligneMeteo(metier, quoi) { const t = this.effetsMeteo(metier, quoi); return t ? `<div class="ligne-meteo"><i>${this.pictoMeteo()}</i><p>${esc(t)}</p></div>` : ''; },

  // ---------- Invitations du monde ----------
  ouvrirMonde(x) {
    if (x.type === 'poussiere') { this.feuille.classList.contains('ouverte') && this.fermerFeuille(); const p = this._pous && this._pous.get(x.id); if (p) this.survoler(p.g.position.clone(), 1.7); this.montrerToast(this.U.monde.poussiere.touche); return true; }
    if (x.type === 'mascotte') { this.choisirMascotte(); return true; }
    if (x.type === 'saynete') { this.montrerSaynete(x); return true; }
    if (x.type === 'alerte') { this.montrerAlerte(); return true; }
    if (x.type === 'finale') { this.montrerFinale(); return true; } return false;
  },
  texteM(s) { return remplir(s, { m: (this.jeu.e.mascotte || {}).nom || '' }); },
  async montrerSaynete(x) {
    const j = this.jeu, s = this.D.monde.saynetes.find((y) => y.id === x.sujet), m = j.e.mascotte; if (!s) return; this._vieOuverte = true; const image = s.mascotte && m ? `<img class="portrait" src="${(await this.imagesMonde([m.espece], true))[m.espece]}" alt="">` : null;
    this.carteVie({ sur: this.U.monde.saynete[s.agences ? 1 : 0], titre: this.texteM(s.titre), portrait: 'gerard', image, texte: this.texteM(s.texte), choix: s.choix.map((c, i) => ({ texte: this.texteM(c.texte), sous: this.effetsVie(c), off: c.argent < 0 && j.e.argent < -c.argent, f: () => { const r = j.repondreSaynete(s.id, i); return r && { texte: this.texteM(r.reponse), gains: [this.effetsVie(r)] }; } })) });
  },
  async choisirMascotte() {
    const j = this.jeu, U = this.U.monde.mascotte, L = this.D.monde.mascottes; this._vieOuverte = true; const I = await this.imagesMonde(L.map((x) => x.id), true); let e = null, nom = '';
    const fermer = () => { this.modale.classList.remove('vu'); this._vieOuverte = false; this.majBulles(); };
    const maj = () => {
      const x = L.find((y) => y.id === e); this.modale.innerHTML = `<div class="modale vie"><small class="vi-sur">${esc(U.sur)}</small><div class="m-titre">${esc(insec(x ? U.nom : U.titre))}</div><div class="ma-choix">${L.map((y) => `<button data-m="${y.id}" class="${y.id === e ? 'on' : ''}"><img src="${I[y.id]}" alt=""><b>${esc(y.nom)}</b></button>`).join('')}</div><p class="petit">${esc(insec(x ? x.texte : U.texte))}</p>${x ? `<div class="ma-noms">${x.noms.map((n) => `<button data-n="${esc(n)}" class="${n === nom ? 'on' : ''}">${esc(n)}</button>`).join('')}</div><label class="champ"><small>${esc(U.libre)}</small><input maxlength="14" value="${esc(nom)}"></label><button class="b-jaune">${esc(remplir(U.adopter, { n: nom }))}</button>` : ''}</div>`;
      this.modale.classList.add('vu'); this.modale.querySelectorAll('[data-m]').forEach((b) => { b.onclick = () => { e = b.dataset.m; nom = L.find((y) => y.id === e).noms[0]; maj(); }; }); this.modale.querySelectorAll('[data-n]').forEach((b) => { b.onclick = () => { nom = b.dataset.n; maj(); }; });
      const i = this.modale.querySelector('input'), b = this.modale.querySelector('.b-jaune'); if (i) i.oninput = () => { nom = i.value; b.textContent = remplir(U.adopter, { n: nom.trim() || L.find((y) => y.id === e).noms[0] }); }; if (b) b.onclick = () => { this.confettis(b); j.adopterMascotte(e, nom); fermer(); this.direGerard(remplir(U.dit, { m: j.e.mascotte.nom }), 8, true); this.toucherBatiment('agence'); setTimeout(() => { if (!this.enLoupe && this.interieur.id === 'agence') this.basculerLoupe(); }, 900); };
    }; maj();
  },
  caresserMascotte() {
    const m = this.jeu.e.mascotte, r = this.jeu.caresser(), U = this.U.monde.mascotte; if (!r) return; this.interieur.masc.saut = 1; navigator.vibrate && navigator.vibrate(10); const b = this._mascEl.getBoundingClientRect(); for (let i = 0; i < 5; i++) { const c = creer('i', 'coeur-vol', '♥'); c.style.cssText = `left:${b.left + 18 + i * 9}px;top:${b.top + 14}px;animation-delay:${i * 0.09}s;--x:${(i - 2) * 13}px`; this.racine.appendChild(c); setTimeout(() => c.remove(), 1500); }
    this.montrerToast(r.neuf ? remplir(U.calin, { m: m.nom, n: this.D.reglages.monde.mascotte.moral }) : remplir(U.bruits[m.espece], { m: m.nom }));
  },

  // ---------- Grande alerte ----------
  montrerAlerte() {
    const th = this.jeu.themeAlerte(), U = this.U.monde.alerte; this._ciel = { k: 0.8, melange: 0.55, teinte: th.ciel, v: 5 };
    this.carteVie({ sur: U.sur, titre: th.nom, portrait: 'p-fabre', texte: `${th.texte} ${U.regle}`, choix: [{ texte: U.partir, f: () => { setTimeout(() => this.jouerAlerte(th), 60); } }] }); const t = this.modale.querySelector('.vi-tard'); if (t) { const f = t.onclick; t.onclick = () => { this._ciel = null; f(); }; }
  },
  cadrerLieux(L, y0, y1) {
    const M = this.moteur, a = { c: M.cible.clone(), z: M.zoom }, m = L.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / L.length).setY(0); let z = 1.3, c = m;
    for (; z > 0.3; z -= 0.02) { M.cible.copy(m); M.zoom = z; M.majCamera(); const P = L.map((v) => M.versEcran(v, {})), X = P.map((p) => p.x), Y = P.map((p) => p.y), x0 = Math.min(...X), x1 = Math.max(...X), h0 = Math.min(...Y), h1 = Math.max(...Y); if (x1 - x0 < innerWidth - 110 && h1 - h0 < y1 - y0) { c = this.cibleQuiMontre(m, innerWidth / 2 + M.versEcran(m, {}).x - (x0 + x1) / 2, (y0 + y1) / 2 + M.versEcran(m, {}).y - (h0 + h1) / 2, z); break; } }
    M.cible.copy(a.c); M.zoom = a.z; M.majCamera(); this.ctrl.viser(c, z);
  },
  jouerAlerte(th, puis) {
    const j = this.jeu, U = this.U.monde.alerte, K = this.D.reglages.monde.alerte, M = this.moteur, avant = { c: M.cible.clone(), z: M.zoom }; if (this._enquete) return; if (this.feuille.classList.contains('ouverte')) this.fermerFeuille(); this.gerard.classList.add('cache'); this.racine.classList.add('en-enquete'); this.ancres.classList.add('cachees');
    const G = new THREE.Group(), els = []; this.ville.groupe.add(G); const src = this.ville.batiments.get(th.source), S = this.D.monde.lieuxAlerte.filter((x) => this.ville.batiments.has(x.id) && x.id !== th.source).slice(0, K.lieux);
    // Ordre de passage : du plus proche au plus loin du départ.
    let p0 = src ? src.def : { x: 18, z: -10 }; const reste = [...S], L = []; while (reste.length) { reste.sort((a, b) => { const A = this.ville.batiments.get(a.id).def, B = this.ville.batiments.get(b.id).def; return Math.hypot(A.x - p0.x, A.z - p0.z) - Math.hypot(B.x - p0.x, B.z - p0.z); }); const x = reste.shift(), b = this.ville.batiments.get(x.id); L.push({ ...x, b, t: K.passages[L.length], v: new THREE.Vector3(b.def.x, 0, b.def.z), etat: 'attente' }); p0 = b.def; }
    const div = (n, c) => { const e = creer(n, c); this.racine.appendChild(e); els.push(e); return e; }, haut = div('div', 'enq-haut al-haut'), bas = div('div', 'enq-bas al-bas'); haut.innerHTML = `<div><small>${esc(U.sur)}</small><b>${esc(th.nom)}</b></div><strong></strong><button class="fermer" aria-label="${esc(U.quitter)}">✕</button>`;
    for (const l of L) { l.e = div('button', 'al-lieu'); l.e.innerHTML = `<i></i><span>${esc(l.nom)}</span>`; l.e.onclick = () => envoyer(l); } const equipes = Array.from({ length: K.equipes }, (_, i) => ({ i, l: null, fin: 0 }));
    const N = M3.construireNuage(th.couleur); N.scale.setScalar(1.3); N.position.set((src ? src.def.x : 18), 15, (src ? src.def.z : -10)); G.add(N); let t = 0, der = performance.now(), vent = false, fini = false, dit = '';
    const dire = (s) => { dit = s; dessiner(); }, dessiner = () => { bas.innerHTML = `<b>${esc(insec(dit || U.touche))}</b><div class="al-equipes">${equipes.map((q) => `<span class="${q.l ? (q.arrive ? 'place' : 'route') : 'libre'}">${this.img('voiture', 'in')}${esc(q.l ? (q.arrive ? U.place : U.route) : U.libre)}</span>`).join('')}</div>`; };
    const envoyer = (l) => { if (fini || l.etat !== 'attente' || l.eq) return; const q = equipes.find((x) => !x.l); if (!q) return dire(U.occupees); q.l = l; l.eq = q; q.arrive = false; q.quand = t + K.trajet; l.e.classList.add('envoye'); navigator.vibrate && navigator.vibrate(10); dessiner(); };
    const quitter = () => { fini = true; this._enquete = null; this._ciel = null; this.racine.classList.remove('en-enquete'); this.ancres.classList.remove('cachees'); els.forEach((e) => e.remove()); M3.vider(G); this.ctrl.viser(avant.c, avant.z); };
    haut.querySelector('.fermer').onclick = () => { if (puis) { if (!haut.classList.contains('stop')) { haut.classList.add('stop'); return dire(this.U.bureau.defi.stop); } quitter(); return puis(L.map((l) => l.etat === 'sauve')); } quitter(); this._invitTard = Date.now() + 20 * 60000; this.majBulles(); };
    const placer = () => {
      const n = performance.now(), dt = Math.min(0.1, (n - der) / 1000); der = n; if (fini) return; t += dt; N.userData.animer(t);
      if (!vent && t > K.vent) { vent = true; const A = L.filter((l) => l.etat === 'attente' && l.t > t + 5); if (A.length > 1) { const a = A[0], b = A[A.length - 1]; [a.t, b.t] = [b.t, a.t]; dire(U.vent); haut.classList.add('secoue'); } }
      for (const q of equipes) if (q.l && !q.arrive && t >= q.quand) { q.arrive = true; const l = q.l; if (l.etat === 'attente' || l.etat === 'dessus') { l.dome = M3.construireDome(Math.max(l.b.taille.x, l.b.taille.z) * 0.62 + 1.6); l.dome.position.set(l.v.x, 0.2, l.v.z); G.add(l.dome); l.e.classList.add('pret'); } dessiner(); }
      let suivant = null; for (const l of L) {
        if (l.etat === 'attente' && t >= l.t) l.etat = 'dessus'; if (l.etat === 'dessus' && t >= l.t + K.fenetre) { l.etat = l.dome ? 'sauve' : 'rate'; l.e.className = 'al-lieu ' + l.etat; l.e.querySelector('i').textContent = l.dome ? '✓' : '✗'; if (l.dome) { M3.vider(l.dome); this.ville.eclat(l.v.clone().setY(3), 4, true); } if (l.eq) { l.eq.l = null; l.eq = null; } dit = l.etat === 'sauve' ? '' : remplir(U.rate, { l: l.nom }); dessiner(); }
        if ((l.etat === 'attente' || l.etat === 'dessus') && (!suivant || l.t < suivant.t)) suivant = l; if (l.etat === 'attente') { const r = l.t - t, i = l.e.querySelector('i'), s = String(Math.ceil(r)); if (i.textContent !== s) i.textContent = s; l.e.classList.toggle('urgent', r < 5 && !l.eq); } else if (l.etat === 'dessus') { l.e.classList.add('dessus'); l.e.querySelector('i').textContent = '!'; }
        const p = M.versEcran(l.v.clone().setY(4), {}); l.e.style.transform = `translate(${Math.max(46, Math.min(innerWidth - 46, p.x))}px, ${p.y}px) translate(-50%, -50%)`;
      }
      if (suivant) { const c = suivant.v, r = Math.max(0.35, suivant.t - t), k = Math.min(1, dt / r * 1.6); N.position.x += (c.x - N.position.x) * k; N.position.z += (c.z - N.position.z) * k; N.position.y += (13 + Math.sin(t * 1.4) - N.position.y) * 0.05; } else {
        fini = true; const n = L.filter((l) => l.etat === 'sauve').length; setTimeout(() => { quitter(); if (puis) return puis(L.map((l) => l.etat === 'sauve')); const r = j.finirAlerte(n, L.length); this.resultatVie({ sur: U.sur, titre: th.nom, portrait: 'p-fabre' }, { titre: U.fins[r.k === 1 ? 2 : r.k >= 0.5 ? 1 : 0], rate: r.k < 0.5, fete: r.k >= 0.5, texte: `${remplir(U.bilan, { n, t: L.length })} ${th.fin}`, gains: [r.argent && `+${formatArgent(r.argent)} €`, r.coeurs && `+${r.coeurs} ♥`] }); }, 900); }
      const s = `${L.filter((l) => l.etat === 'sauve').length} / ${L.length}`, st = haut.querySelector('strong'); if (st.textContent !== s) st.textContent = s;
    };
    this._enquete = { placer, fermer: () => { quitter(); if (puis) puis(L.map((l) => l.etat === 'sauve')); }, toucher: (x, y) => { const q = this.plusProche(L, x, y, 60); if (q) envoyer(q); } }; this.cadrerLieux(L.map((l) => l.v), 170, innerHeight - 190); dessiner(); placer();
  },

  // ---------- Finale nationale ----------
  montrerFinale() {
    const j = this.jeu, U = this.U.monde.finale, F = this.D.monde.finale, M = F.manches; this._vieOuverte = true; const fermer = () => { this.modale.classList.remove('vu'); this._vieOuverte = false; this.majBulles(); };
    const score = () => { const e = j.finaleE(), m = Math.max(1, e.toi + e.elle); return `<div class="fi-score"><div>${this.logoSociete('fi-logo')}<b>${e.toi || 0}</b></div><div class="fi-barre"><i style="width:${e.toi + e.elle ? Math.round(e.toi / m * 100) : 50}%"></i></div><div><b>${e.elle || 0}</b>${this.img('p-sylvie', 'portrait')}</div></div>`; };
    const intro = () => { this.modale.innerHTML = `<div class="modale finale"><small class="vi-sur">${esc(U.sur)}</small><div class="m-titre">${esc(insec(U.titre))}</div>${score()}<p>${esc(insec(U.texte))}</p><div class="fi-forces">${M.map((m) => { const f = j.forceFinale(m.id); return `<div><span>${esc(m.nom)}</span><div class="barre"><i style="width:${f}%"></i></div><b>${f}</b></div>`; }).join('')}</div><small>${esc(U.forces)}</small><button class="b-jaune">${esc(insec(U.partir))}</button><button class="vi-tard">${esc(U.tard)}</button></div>`; this.modale.classList.add('vu'); this.modale.querySelector('.b-jaune').onclick = () => { j.commencerFinale(); manche(); }; this.modale.querySelector('.vi-tard').onclick = () => { this._invitTard = Date.now() + 20 * 60000; fermer(); }; };
    const manche = () => { const e = j.finaleE(), m = M[e.manche], f = j.forceFinale(m.id), s = this.D.reglages.monde.finale.seuilForce; this.modale.innerHTML = `<div class="modale finale"><small class="vi-sur">${esc(remplir(U.manche, { n: e.manche + 1 }))}</small><div class="m-titre">${esc(m.nom)}</div>${score()}<p>${esc(insec(m.texte))}</p><div class="vi-choix">${m.tactiques.map((t, i) => `<button data-i="${i}"><b>${esc(t.texte)}</b><small>${esc(t.type === 'force' ? remplir(f >= s ? U.forceOui : U.forceNon, { f, s }) : U.risque[t.type])}</small></button>`).join('')}</div></div>`; this.modale.classList.add('vu'); this.modale.querySelectorAll('[data-i]').forEach((b) => { b.onclick = () => { const r = j.jouerManche(+b.dataset.i); if (r) suite(m, r); }; }); };
    const suite = (m, r) => { this.modale.innerHTML = `<div class="modale finale"><small class="vi-sur">${esc(m.nom)}</small><div class="m-titre ${r.toi >= r.elle ? 'vi-bravo' : 'vi-rate'}">${r.toi} – ${r.elle}</div>${score()}<p>${esc(insec(r.texte))}</p>${r.fini ? `<p class="fi-fin">${esc(insec(r.gagne ? F.gagne : F.perdu))}</p>${r.gagne ? `<em>+${formatArgent(this.D.reglages.monde.finale.prime)} € · ${esc(j.meuble('coupe_france').nom)}</em>` : `<small>${esc(U.revanche)}</small>`}` : ''}<button class="b-jaune">${esc(r.fini ? this.U.vie.continuer : U.suite)}</button></div>`; const b = this.modale.querySelector('.b-jaune'); b.onclick = () => (r.fini ? fermer() : manche()); if (r.fini && r.gagne) { this.confettis(b); setTimeout(() => this.confettis(this.modale.querySelector('.fi-score')), 500); this.pluieDePieces(b, 14); } else if (r.toi >= r.elle) this.confettis(b); };
    if (j.finaleE().etat === 'cours') manche(); else intro();
  },
  // Après l'épilogue : tout ce qui a été construit, puis le jeu continue.
  async montrerBilanFinal() {
    this._vieOuverte = true; const I = await import('./icones.js'), C = await I.rendreMeubles([this.jeu.meuble('coupe_france')], this.D.interieurs), b = this.jeu.bilanFinal(), U = this.U.monde.fin; this._vieOuverte = true; this.modale.innerHTML = `<div class="modale finale bilan-final"><div class="bf-coupe"><img src="${C.coupe_france}" alt=""></div><small class="vi-sur">${esc(U.sur)}</small><div class="m-titre">${esc(this.jeu.nomSociete())}</div><div class="bf-grille">${Object.entries(U.lignes).filter(([k]) => b[k]).map(([k, [un, des]]) => `<div><b>${formatArgent(b[k])}</b><small>${esc(b[k] > 1 ? des : un)}</small></div>`).join('')}</div><p>${esc(insec(U.texte))}</p><button class="b-jaune">${esc(U.continuer)}</button><button class="b-ligne bf-partage">${esc(U.partager)}</button></div>`;
    this.modale.classList.add('vu'); setTimeout(() => this.confettis(this.modale.querySelector('.bf-coupe')), 400); this.modale.querySelector('.b-jaune').onclick = () => { this.modale.classList.remove('vu'); this._vieOuverte = false; this.majBulles(); }; this.modale.querySelector('.bf-partage').onclick = () => this.partager(remplir(U.message, b));
  },
  async partager(texte = this.U.monde.partage.message, suite = '') {
    const url = location.origin + location.pathname + suite, U = this.U.monde.partage; try { if (navigator.share) return void await navigator.share({ title: 'Mesure Empire', text: texte, url }); await navigator.clipboard.writeText(`${texte} ${url}`); this.montrerToast(U.copie); } catch (e) { if (!e || e.name !== 'AbortError') this.montrerToast(url); }
  },

  // ---------- Premiers pas (à la place du but de visite) ----------
  suiviPas() { const p = this.jeu.premierPas(); return p ? { t: 'pas', texte: p.texte, pret: p.fait, k: p.valeur / p.n, ecran: p.ecran } : null; },
  toucherPas(x) {
    const j = this.jeu, U = this.U.monde.pas; if (x.pret) { const p = j.premierPas(), g = j.prendrePas(); this.confettis(this.suivi); this.pluieDePieces(this.suivi, 8); this.flotter(`+${formatArgent(g)}`, 'gainvol'); this.montrerToast(p.cadeau ? U.cadeau : j.premierPas() ? U.suite : U.fini); this.majBulles(); this.majSuivi(); return; }
    const P = j.premierPas(); if (P.stat === 'poussieres') { const o = j.poussieresE().libres[0]; if (o) return void this.ouvrirMonde({ type: 'poussiere', id: o.id }); } if (x.ecran === 'equipe') return void this.toucherBatiment('agence', 'equipe'); if (x.ecran === 'deco') { this.toucherBatiment('agence'); return void setTimeout(() => this.ouvrirDeco && this.ouvrirDeco(), 500); } this.montrerToast(U.aide);
  },
  pastille(metier) { const m = typeof metier === 'string' ? this.D.metiers.metiers.find((x) => x.id === metier) : metier; return m && m.couleur ? `<i class="pastille-metier" style="background:${m.couleur}" title="${esc(m.nom)}"></i>` : ''; },
  texteCaisse() { const s = this.jeu.caissePleineDans(), h = s == null ? 99 : s / 3600; return h < this.D.reglages.monde.caisseHeures ? remplir(this.U.monde.caisse, { h: h < 1 ? U0(h) : Math.floor(h) + ' h' }) : ''; }
};
const U0 = (h) => `${Math.max(5, Math.round(h * 12) * 5)} min`;
