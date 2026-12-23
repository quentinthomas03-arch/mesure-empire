// 1.6 : le drone. On touche les toits dans l'ordre, la route se dessine, puis le drone la vole. Règles : src/logic/drone.js.
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

function construireDrone() {
  const g = new THREE.Group(), m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 }), P = (geo, c, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m(c)); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; g.add(o); return o; };
  P(new THREE.BoxGeometry(1.7, 0.6, 1.2), '#ff6a1f', 0, 0, 0); P(new THREE.BoxGeometry(1.3, 0.3, 0.9), '#ffd84d', 0, 0.4, 0); P(new THREE.SphereGeometry(0.32, 12, 10), '#1b2540', 0.7, -0.3, 0);
  for (const s of [1, -1]) P(new THREE.BoxGeometry(3.6, 0.18, 0.3), '#1b2540', 0, 0.1, 0, s * Math.PI / 4);
  g.helices = [[1.27, 1.27], [1.27, -1.27], [-1.27, 1.27], [-1.27, -1.27]].map(([x, z]) => { P(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 8), '#1b2540', x, 0.25, z); return P(new THREE.BoxGeometry(1.7, 0.08, 0.26), '#1f7bf0', x, 0.5, z); });
  g.scale.setScalar(5); return g;
}

export const EcransDrone = {
  inviterDrone() {
    const A = this.jeu.ouvrirDrone(), U = this.D.drone.ui; if (A.route.length || A.vu) return this.lancerDrone(); A.vu = true;
    this.carteVie({ sur: U.sur, titre: U.titre, portrait: 'gerard', texte: U.intro, choix: [{ texte: U.ouvrir, f: () => { setTimeout(() => this.lancerDrone(), 60); } }] });
  },
  lancerDrone() {
    const j = this.jeu, D = this.D.drone, U = D.ui, A = j.e.drone, M = this.moteur, V = this.ville; if (!A || A.etat !== 'ouvert' || this._enquete) return;
    if (this.feuille.classList.contains('ouverte')) this.fermerFeuille(); this.gerard.classList.add('cache'); this.racine.classList.add('en-enquete', 'en-drone'); this.ancres.classList.add('cachees');
    const avant = { cible: M.cible.clone(), zoom: M.zoom }, G = new THREE.Group(), els = []; V.groupe.add(G);
    const div = (tag, c, h = '') => { const e = document.createElement(tag); e.className = c; e.innerHTML = h; this.racine.appendChild(e); els.push(e); return e; };
    const point = (id) => { const b = V.batiments.get(id), p = j.toit(id); return new THREE.Vector3(p[0], (b && b.taille ? b.taille.y : 9) + 2, p[1]); };
    const base = point('agence'), S = A.arrets.map((a, i) => ({ i, v: point(a.id), n: a.v, e: div('button', 'dr-toit') })), drone = construireDrone(); drone.position.copy(base); G.add(drone);
    const maison = { v: base, e: div('div', 'dr-base', this.img('batiment')) };
    const haut = div('div', 'enq-haut', `<div><small>${esc(U.sur)}</small><b>${esc(U.regle)}</b></div><button class="fermer" aria-label="${esc(U.quitter)}">✕</button>`), bas = div('div', 'enq-bas dr-bas');
    const trait = new THREE.Group(); G.add(trait); const lignes = { route: new THREE.MeshBasicMaterial({ color: '#ffc21f', depthTest: false, transparent: true }), retour: new THREE.MeshBasicMaterial({ color: '#1f7bf0', depthTest: false, transparent: true, opacity: 0.85 }) };
    const vider = () => { for (const o of [...trait.children]) { o.geometry.dispose(); trait.remove(o); } };
    const segment = (a, b, mat, r = 0.75) => { const d = b.clone().sub(a), L = d.length(); if (L < 0.1) return; const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 8), mat); o.position.copy(a).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); o.renderOrder = 20; trait.add(o); };
    const pointille = (a, b) => { const L = a.distanceTo(b), n = Math.max(1, Math.round(L / 3)); for (let k = 0; k < n; k++) segment(a.clone().lerp(b, k / n), a.clone().lerp(b, (k + 0.55) / n), lignes.retour, 0.55); };
    let vol = false;
    const dessiner = () => {
      const E = j.etatDrone(); vider(); let p = base; for (const i of A.route) { segment(p, S[i].v, lignes.route); p = S[i].v; } if (A.route.length) pointille(p, base);
      for (const s of S) { const c = E.couts[s.i], k = A.route.indexOf(s.i); s.e.className = `dr-toit ${k >= 0 ? 'fait' : c.ok ? '' : 'loin'}`; s.e.innerHTML = `<b>${'●'.repeat(s.n)}</b><small>${k >= 0 ? `n° ${k + 1}` : `${Math.max(1, Math.round(c.cout * 100))} %`}</small>`; s.e.setAttribute('aria-label', remplir(s.n > 1 ? U.capteurs : U.capteur, { n: s.n })); }
      const libre = Math.max(0, 1 - E.fait - E.retour), pct = (x) => `${Math.max(0, Math.min(100, x * 100)).toFixed(1)}%`;
      bas.innerHTML = `<div class="dr-ligne"><span>${esc(U.batterie)}</span><strong>${esc(E.n ? remplir(E.n > 1 ? U.capteurs : U.capteur, { n: E.n }) : U.aucun)}</strong></div><div class="dr-pile"><i class="libre" style="width:${pct(libre)}"></i><i class="retour" style="width:${pct(E.retour)}"></i></div><small>${esc(!A.route.length ? U.legende : E.plein ? U.plein : U.aide)}</small><div class="enq-deux"><button class="dr-effacer" ${A.route.length ? '' : 'disabled'}>${esc(U.annuler)}</button><button class="b-jaune dr-partir" ${A.route.length ? '' : 'disabled'}>${esc(U.partir)}</button></div>`;
      bas.querySelector('.dr-effacer').onclick = () => { j.effacerToit(); dessiner(); }; bas.querySelector('.dr-partir').onclick = voler;
    };
    const toucher = (s) => { if (vol) return; if (A.route[A.route.length - 1] === s.i) j.effacerToit(); else if (!j.ajouterToit(s.i)) { s.e.classList.remove('non'); void s.e.offsetWidth; s.e.classList.add('non'); return; } dessiner(); };
    S.forEach((s) => { s.e.onclick = () => toucher(s); });
    const voler = () => {
      if (vol || !A.route.length) return; vol = true; haut.querySelector('.fermer').style.display = 'none'; bas.classList.add('en-vol'); haut.querySelector('b').textContent = U.vol; for (const s of S) if (!A.route.includes(s.i)) s.e.style.visibility = 'hidden';
      const R = A.route.map((i) => S[i]), P = [base, ...R.map((s) => s.v), base], L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + P[i].distanceTo(P[i - 1]));
      const T = L[L.length - 1], duree = Math.min(6500, 2200 + T * 22), t0 = performance.now(); let k = 0;
      const pas = () => {
        if (this._enquete !== Q) return; const d = Math.min(1, (performance.now() - t0) / duree) * T; while (k < P.length - 2 && d >= L[k + 1]) { R[k].e.classList.add('pris'); k++; }
        const a = P[k], b = P[k + 1], u = Math.min(1, (d - L[k]) / Math.max(0.01, L[k + 1] - L[k])); drone.position.lerpVectors(a, b, u); drone.position.y += 13 + Math.sin(u * Math.PI) * 1.5; drone.rotation.y = Math.atan2(-(b.z - a.z), b.x - a.x);
        if (d < T) requestAnimationFrame(pas); else bilan();
      }; pas();
    };
    const bilan = () => {
      const r = j.finirDrone(); if (!r) return fin(); fin(); const gains = [`+${formatArgent(r.gain)} €`, r.coeurs ? `+${r.coeurs} ♥` : ''];
      this.resultatVie({ sur: U.sur, titre: U.titres[r.note], image: `<span class="dr-note">${[0, 1, 2].map((i) => `<i class="${i <= r.note ? 'oui' : ''}">★</i>`).join('')}</span>` }, { texte: `${remplir(U.bilan, { n: r.n, b: r.best })} ${r.note === 2 ? U.parfait : remplir(U.mieux, { b: r.best })}`, gains, fete: r.note === 2 });
    };
    // Cadrage : l'agence et tous les toits entre les deux bandeaux.
    const cadrer = () => {
      const tous = [maison, ...S].map((x) => x.v), y0 = haut.getBoundingClientRect().bottom + 34, y1 = bas.getBoundingClientRect().top - 34, c = new THREE.Vector3(2, 0, 2);
      for (let z = 1.6; z > 0.25; z -= 0.01) { const g = { c: M.cible.clone(), z: M.zoom }; M.zoom = z; M.cible.copy(c); M.majCamera(); const L = tous.map((v) => { const q = M.versEcran(v, {}); return [q.x, q.y]; }), X = L.map((p) => p[0]), Y = L.map((p) => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), a = Math.min(...Y), b = Math.max(...Y); M.cible.copy(g.c); M.zoom = g.z; M.majCamera(); if (x1 - x0 < innerWidth - 70 && b - a < y1 - y0) return this.ctrl.viser(this.cibleQuiMontre(c, innerWidth / 2 + (innerWidth / 2 - (x0 + x1) / 2), innerHeight / 2 + ((y0 + y1) / 2 - (a + b) / 2), z), z); }
    };
    const u0 = new THREE.Vector3(0, 0, 0), u1 = new THREE.Vector3(10, 0, -10);
    const placer = () => { drone.scale.setScalar(64 / (3.6 * Math.max(0.5, (M.versEcran(u1, {}).x - M.versEcran(u0, {}).x) / 14.14))); for (const h of drone.helices) h.rotation.y += 0.9; if (!vol) drone.position.y = base.y + 13 + Math.sin(performance.now() / 380) * 0.4; const vus = []; for (const x of [maison, ...S]) { const p = M.versEcran(x.v, {}); if (x === maison) p.y += 40; for (const q of vus) if (Math.abs(q.x - p.x) < 58 && Math.abs(q.y - p.y) < 52) p.y = q.y + (p.y >= q.y ? 52 : -52); vus.push(p); x.e.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`; } };
    const fin = () => { this._enquete = null; this.racine.classList.remove('en-enquete', 'en-drone'); this.ancres.classList.remove('cachees'); els.forEach((e) => e.remove()); G.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); G.removeFromParent(); this.ctrl.viser(avant.cible, avant.zoom); this.majBulles(); };
    haut.querySelector('.fermer').onclick = () => { this._invitTard = Date.now() + 20 * 60000; fin(); };
    const Q = this._enquete = { placer, fermer: fin, toucher: (x, y) => { const q = this.plusProche(S, x, y, 46); if (q) toucher(q); } };
    dessiner(); cadrer(); placer();
  }
};
