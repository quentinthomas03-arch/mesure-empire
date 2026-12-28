// 1.4 : « Entre chez le client » : l'atelier en coupe, trois personnes, une seule à équiper. Textes : data/ateliers.json.
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

export const EcransAteliers = {
  async entrerAtelier() {
    const j = this.jeu, D = this.D.ateliers, U = D.ui; if (this._enquete || !j.atelier()) return this.majBulles();
    const M3 = await import('../scene/ateliers.js'), S = await import('../scene/interieur.js'), A = j.ouvrirAtelier(); if (!A || this._enquete) return this.majBulles();
    const th = D.themes[A.theme], a = j.affaire(A.affaire), c = j.client(a.client), b = this.ville.batiments.get(c.batiment), I = this.interieur, M = this.moteur; if (!b) { A.etat = 'passe'; return this.majBulles(); }
    this.fermerFeuille(); const avant = { cible: M.cible.clone(), zoom: M.zoom }; if (this.fermerVues) this.fermerVues(); M.vueNormale(true);
    const def = M3.decorAtelier(th, A.gens), devant = [...this.ville.batiments].filter(([id, x]) => { const dx = x.def.x - b.def.x, dz = x.def.z - b.def.z; const t = x.taille || { x: 8, z: 8 }, m = (t.x + t.z) / 4; return id !== c.batiment && x.objet.visible && ((Math.abs(dx) < M3.TAILLE[0] / 2 + m && Math.abs(dz) < M3.TAILLE[1] / 2 + m) || (dx + dz > -4 && dx + dz < 14 + (t.y || 10) * 2 && Math.abs(dx - dz) < 22)); }).map(([id]) => id);
    I.perso = { id: c.batiment, def: { ...def, masquer: devant } }; if (I.id) I.fermer(); this.ville.selectionner(null); I.ouvrir(c.batiment);
    const fumees = this.ville.fumees.filter((f) => !f.cache && Math.hypot(f.position.x - b.def.x, f.position.z - b.def.z) < 26); for (const f of fumees) f.cache = true;
    // Les arbres posés dans la pièce ou juste devant la caméra s'effacent le temps de la visite.
    const [LX, LZ] = M3.TAILLE, gene = (x, z) => { const dx = x - b.def.x, dz = z - b.def.z; return (Math.abs(dx) < LX / 2 + 0.8 && Math.abs(dz) < LZ / 2 + 0.8) || (dx + dz > 0 && dx + dz < 24 && Math.abs(dx - dz) < 14); };
    for (const p of this.ville.plantations || []) p.degager(gene);
    const gens = I.gens.slice(0, 3), air = new M3.Air(th, A.gens, I.groupe, I.solY), els = [];
    this.gerard.classList.add('cache'); this.racine.classList.add('en-enquete', 'en-atelier'); this.ancres.classList.add('cachees');
    const div = (tag, cl, h = '') => { const e = document.createElement(tag); e.className = cl; e.innerHTML = h; this.racine.appendChild(e); els.push(e); return e; };
    const haut = div('div', 'enq-haut at-haut', `<div><small>${esc(remplir(U.sur, { nom: c.nom }))}</small><b>${esc(th.question)}</b></div><button class="fermer" aria-label="${esc(U.plusTard)}">✕</button>`), bas = div('div', 'enq-bas at-bas', `<small>${esc(U.regle)}</small>`);
    const P = A.gens.map((id, i) => { const p = th.personnes.find((x) => x.id === id), e = div('button', 'enq-suspect at-qui', `<span>${esc(p.role)}</span>`); return { e, p, v: gens[i] ? I.tete(gens[i]) : new THREE.Vector3(b.def.x + M3.POSTES[i][0], 3, b.def.z + M3.POSTES[i][1]) }; });
    for (const x of P) x.v.y += 0.35;
    const t0 = performance.now(); let fini = false;
    const placer = () => { if (!fini && !j.atelier()) return sortir(); this.ville.scenario?.montrerRepere(a.id, false); for (const o of I.cache) o.visible = false; air.animer((performance.now() - t0) / 1000); const Z = P.map((x) => { const q = M.versEcran(x.v, {}), l = (x.l ||= x.e.offsetWidth / 2), h = (x.h ||= x.e.offsetHeight); return { x, l, h, px: Math.max(l + 4, Math.min(innerWidth - l - 4, q.x)), py: q.y }; }).sort((u, v) => v.py - u.py);
      Z.forEach((z, i) => { for (let k = 0; k < i; k++) { const o = Z[k]; if (Math.abs(z.px - o.px) < z.l + o.l - 6 && z.py > o.py - o.h + 4) z.py = o.py - o.h + 4; } z.x.e.style.transform = `translate(${z.px}px, ${z.py}px) translate(-50%, -100%)`; }); };
    const sortir = () => { this._enquete = null; this.ville.scenario?.montrerRepere(a.id, true); air.fermer(); els.forEach((e) => e.remove()); this.racine.classList.remove('en-enquete', 'en-atelier'); this.ancres.classList.remove('cachees'); I.fermer(); I.perso = null; for (const f of fumees) f.cache = false; for (const p of this.ville.plantations || []) p.degager(null); this.ville._nFriche = null; this.ctrl.zoomMax = zMax; this.ctrl.viser(avant.cible, avant.zoom); this.majBulles(); };
    haut.querySelector('.fermer').onclick = () => { if (!fini) j.quitterAtelier(); this._atelierTard = Date.now() + 20000; sortir(); };
    P.forEach((x, i) => { x.e.onclick = () => {
      if (fini) return; const r = j.equiperAtelier(x.p.id); if (!r) return sortir(); fini = true;
      P.forEach((y) => { y.e.classList.add(y.p.note === 2 ? 'at-bon' : y.p.note ? 'at-moyen' : 'at-non'); y.e.disabled = true; }); x.e.classList.add('at-choisi');
      const o = S.instrument(c.metier, M3.POSTES[i][0] + 0.8, I.solY, M3.POSTES[i][1] + 0.8, I.geos); o.scale.setScalar(1.15); I.groupe.add(o);
      if (gens[i]) { const G = gens[i], clip = G.animations.find((k) => k.name === (r.note ? 'emote-yes' : 'emote-no')); if (clip && x.p.anim !== 'sit') { G.mixer.stopAllAction(); G.mixer.clipAction(clip).play(); } G.objet.rotation.y = Math.PI / 5; }
      bas.innerHTML = `<b class="l${2 - r.note}">${esc(U.titres[r.note])}</b><p>${esc(x.p.reponse)}</p>${r.note < 2 ? `<small>${esc(remplir(U.meilleur, { r: r.meilleur.role.charAt(0).toLowerCase() + r.meilleur.role.slice(1) }))}</small>` : ''}<span class="vi-puce ${r.note ? 'or' : ''}">${esc(remplir(U.gains[r.note], { g: formatArgent(r.gain) }))}</span><button class="b-jaune">${esc(U.continuer)}</button>`;
      bas.querySelector('.b-jaune').onclick = sortir; if (r.note === 2) this.confettis(x.e); cadrer();
    }; });
    // La pièce entière, entre les deux bandeaux.
    const zMax = this.ctrl.zoomMax, cadrer = () => {
      const h0 = haut.getBoundingClientRect().bottom + 44, h1 = bas.getBoundingClientRect().top - 12, z = Math.min(innerWidth / 13.7, (h1 - h0) / 12) * M.vueHauteur / innerHeight; this.ctrl.zoomMax = Math.max(zMax, z);
      this.ctrl.viser(this.cibleQuiMontre(new THREE.Vector3(b.def.x, 1.6, b.def.z), innerWidth / 2, (h0 + h1) / 2, z), z);
    };
    this._enquete = { placer, interieur: true, fermer: () => { if (!fini) j.quitterAtelier(); sortir(); }, toucher: (x, y) => { const q = !fini && this.plusProche(P, x, y, 100); if (q) q.e.click(); } }; cadrer(); placer();
  }
};
