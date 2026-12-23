// 1.4 : améliorer l'agence en touchant l'objet. Places et textes : data/pieces.json (surPlace). La liste reste accessible.
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

export const EcransSurPlace = {
  // Ce qu'on peut acheter à cet endroit : [{ nom, texte, plus, etoiles, prix, verrou, fait, mot, acheter }]
  offresPoste(P) {
    const j = this.jeu, e = j.e, R = this.D.reglages, U = this.D.pieces.surPlace.ui, UA = this.U.agence;
    if (P.type === 'piece') {
      const p = j.piece(P.id), n = j.niveauPiece(P.id), pal = Object.entries(p.paliers || {}).find(([k]) => n < Number(k));
      return [{ nom: p.nom, etoiles: n, texte: remplir(p.texte, { p: Math.round((n < 5 ? n : n - 1) * p.parEtoile * 100) }), plus: pal ? remplir(U.palier, { n: pal[0], t: pal[1].texte }) : p.drole, prix: n < 5 ? j.prixPiece(P.id) : null, fait: U.max, mot: U.acheter, acheter: () => j.ameliorerPiece(P.id) }];
    }
    if (P.type === 'local') { const L = j.localDef(), S = R.locaux[j.localSuivant()]; return [S ? { nom: S.nom, texte: S.texte, plus: remplir(U.places, { n: S.places }), prix: S.prix, mot: U.demenager, acheter: () => j.demenager() } : { nom: L.nom, texte: U.dernier, prix: null, fait: U.max }]; }
    if (P.type === 'materiel') return Object.entries(R.equipement).filter(([, E]) => !E.metier || e.metiers.includes(E.metier)).map(([id, E]) => { const [n, l] = id === 'pompe' ? [e.pompes, j.pompesLibres()] : id === 'kit_rejets' ? [e.kitsRejets || 0, j.kitsLibres()] : [e.vehicules, j.vehiculesLibres()]; return { id, nom: E.nom, texte: E.texte, plus: remplir(U.tuAs, { n, l: Math.max(0, l) }), prix: E.prix, mot: U.prendre, acheter: () => j.acheter(id, 1) }; });
    if (P.type === 'accreditation') return ((R.accreditations || {}).liste || []).map((A) => { const m = this.D.metiers.metiers.find((x) => x.id === A.metier), pris = e.metiers.includes(A.metier), v = j.accreditationManque(A.metier).some((x) => x !== 'argent'); return m && { nom: m.nom, texte: A.texte, plus: v && !pris ? remplir(U.verrou, { r: String(A.reputationMin).replace('.', ','), m: A.missionsMin }) : A.drole, prix: pris ? null : A.prix, verrou: v, fait: UA.accreditationObtenue, mot: U.ouvrir, acheter: () => j.acheterAccreditation(A.metier) }; }).filter(Boolean).sort((a, b) => (a.prix == null) - (b.prix == null) || a.verrou - b.verrou);
    return ((R.ameliorations || {}).liste || []).filter((A) => !A.metier || e.metiers.includes(A.metier)).map((A) => ({ nom: A.nom, texte: A.texte, plus: A.drole, prix: (e.ameliorations || {})[A.id] ? null : A.prix, fait: U.pris, mot: U.prendre, acheter: () => j.acheterAmelioration(A.id) })).sort((a, b) => (a.prix == null) - (b.prix == null));
  },
  ameliorerSurPlace(voulu) {
    const j = this.jeu, S = this.D.pieces.surPlace; if (!S || j.tutoriel || this._enquete || this._deco || !this.interieur || !this.interieur.existe('agence')) return false;
    this.feuille.classList.remove('ouverte'); this.voile.classList.remove('vu', 'transparent'); this.feuilleMaj = null; this.marquerOnglet(null); this.ville.selectionner(null);
    const I0 = this.interieur; if (I0.id) I0.fermer(); I0.enPlus = this.devantDe('agence'); if (!this.ouvrirInterieur('agence')) { I0.enPlus = null; return false; }
    const U = S.ui, I = this.interieur, M = this.moteur, b = this.ville.batiments.get('agence').def, els = [], image = {};
    this.gerard.classList.add('cache'); this.racine.classList.add('en-enquete', 'en-surplace'); this.ancres.classList.add('cachees');
    const div = (tag, cl, h = '') => { const e = document.createElement(tag); e.className = cl; e.innerHTML = h; this.racine.appendChild(e); els.push(e); return e; };
    const haut = div('div', 'enq-haut sp-haut'), bas = div('div', 'enq-bas sp-bas');
    const L = S.postes.map((P) => { const O = this.offresPoste(P); if (!O.length) return null; const pc = P.type === 'piece' ? j.piece(P.id) : null, e = div('button', 'sp-point', `<i>${P.picto || pc.picto}</i><u></u>`); e.setAttribute('aria-label', P.nom || pc.nom); return { P, e, v: new THREE.Vector3(b.x + P.x, 0.22 + I.solY + P.y, b.z + P.z) }; }).filter(Boolean);
    const possible = (o) => o.prix != null && !o.verrou && o.prix <= j.e.argent, zMax = this.ctrl.zoomMax;
    const [vP, vO] = String(voulu || '').split('#'); let sel = L.find((x) => x.P.id === vP) || L.filter((x) => x.P.type === 'piece').sort((x, y) => (this.offresPoste(x.P)[0].prix ?? 1e12) - (this.offresPoste(y.P)[0].prix ?? 1e12))[0] || L[0], rang = vO ? Math.max(0, this.offresPoste(sel.P).findIndex((o) => o.id === vO)) : 0, cle = '';
    const etat = () => { for (const x of L) { const O = this.offresPoste(x.P); x.e.classList.toggle('sp-ok', O.some(possible)); x.e.classList.toggle('sp-fini', O.every((o) => o.prix == null)); x.e.classList.toggle('sp-choisi', x === sel); } };
    const maj = (force) => {
      const O = this.offresPoste(sel.P); rang = Math.min(rang, O.length - 1); const o = O[rang], assez = possible(o), c = [sel.P.id, rang, O.length, o.nom, o.prix, assez, o.plus, assez ? '' : formatArgent(j.e.argent)].join('|'); if (c === cle && !force) return; cle = c; etat();
      haut.innerHTML = `<div><small>${esc(U.aide)}</small><b>${this.img('piece', 'in')} ${formatArgent(j.e.argent)} €</b></div><button class="sp-liste">${esc(U.liste)}</button><button class="fermer" aria-label="${esc(U.fermer)}">✕</button>`;
      haut.querySelector('.fermer').onclick = () => sortir(); haut.querySelector('.sp-liste').onclick = () => { sortir(true); this.ouvrirAgence('ameliorer', true); };
      const et = o.etoiles ? `<span class="etoiles">${'★'.repeat(o.etoiles)}<span class="vide">${'★'.repeat(5 - o.etoiles)}</span></span>` : '';
      const lib = o.prix == null ? `✓ ${o.fait}` : o.verrou ? `${this.img('cadenas', 'in')} ${esc(remplir(o.mot, { p: formatArgent(o.prix) }))}` : assez ? esc(remplir(o.mot, { p: formatArgent(o.prix) })) : esc(remplir(U.manque, { p: formatArgent(Math.ceil(o.prix - j.e.argent)) }));
      bas.innerHTML = `<div class="sp-tete">${O.length > 1 ? '<button class="sp-g" aria-label="‹">‹</button>' : ''}<div><b>${esc(o.nom)}</b>${et}${O.length > 1 ? `<small>${rang + 1} / ${O.length}</small>` : ''}</div>${O.length > 1 ? '<button class="sp-d" aria-label="›">›</button>' : ''}</div><p>${esc(o.texte)}</p><small>${esc(o.plus || '')}</small><button class="b-jaune" ${assez ? '' : 'disabled'}>${lib}</button>`;
      const tourne = (n) => { rang = (rang + n + O.length) % O.length; maj(); }; if (O.length > 1) { bas.querySelector('.sp-g').onclick = () => tourne(-1); bas.querySelector('.sp-d').onclick = () => tourne(1); }
      bas.querySelector('.b-jaune').onclick = () => {
        if (!o.acheter || !o.acheter()) return; this.confettis(sel.e); sel.e.classList.remove('sp-saut'); void sel.e.offsetWidth; sel.e.classList.add('sp-saut');
        if (sel.P.type === 'piece' || sel.P.type === 'local') { I.fermer(); I.ouvrir('agence'); } maj(true);
      };
    };
    for (const x of L) x.e.onclick = () => { if (x === sel) return; sel = x; rang = 0; maj(); };
    const ecarter = (Q) => { for (let n = 0; n < 14; n++) for (let i = 0; i < Q.length; i++) for (let k = 0; k < i; k++) { const a = Q[i], b = Q[k], dx = a.x - b.x || 0.1, dy = a.y - b.y, d = Math.hypot(dx, dy); if (d < 54) { const f = (54 - d) / 2 / (d || 1); a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f; } } };
    const placer = () => { const Q = L.map((x) => M.versEcran(x.v, {})); ecarter(Q); for (const [i, x] of L.entries()) x.e.style.transform = `translate(${Math.max(30, Math.min(innerWidth - 30, Q[i].x))}px, ${Q[i].y}px) translate(-50%, -50%)`; if (performance.now() - (this._tSp || 0) > 400) { this._tSp = performance.now(); maj(); } };
    const sortir = (garde) => { this._enquete = null; els.forEach((e) => e.remove()); this.racine.classList.remove('en-enquete', 'en-surplace'); this.ancres.classList.remove('cachees'); this.ctrl.zoomMax = zMax; I.enPlus = null; if (garde) { I.fermer(); I.ouvrir('agence'); } else this.fermerInterieur(); this.majBulles(); };
    this._enquete = { placer, interieur: true, fermer: () => sortir(), toucher: (x, y) => { const q = this.plusProche(L, x, y); if (q) q.e.click(); } }; maj(true);
    const h0 = haut.getBoundingClientRect().bottom + 26, h1 = bas.getBoundingClientRect().top - 14, z = Math.min(innerWidth / 12.6, (h1 - h0) / 11) * M.vueHauteur / innerHeight; this.ctrl.zoomMax = Math.max(zMax, z);
    this.ctrl.viser(this.cibleQuiMontre(new THREE.Vector3(b.x, 1.9, b.z), innerWidth / 2, (h0 + h1) / 2, z), z); placer(); return true;
  }
};
