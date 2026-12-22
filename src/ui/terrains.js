// 1.4 : l'écran « Terrain à bâtir » : six cartes, un aperçu grandeur nature sur le terrain, un seul bouton. Textes : data/terrains.json (ui).
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const large = () => innerWidth >= 900;

export const EcransTerrains = {
  // Le terrain se place dans la moitié de l'écran que la feuille laisse libre.
  viserTerrain(id) {
    const t = this.jeu.terrainDef(id), z = Math.min(this.ctrl.zoomMax, large() ? 1.7 : 1.25), H = innerHeight - this.feuille.offsetHeight;
    this.ctrl.viser(this.cibleQuiMontre(new THREE.Vector3(t.x, 2.5, t.z), large() ? (innerWidth - this.feuille.offsetWidth) / 2 : innerWidth / 2, large() ? innerHeight * 0.55 : 90 + Math.max(60, (H - 170) / 2) , z), z);
  },
  // plus : ce que le bâtiment choisi ajouterait (le curseur montre déjà le résultat).
  barreAir(plus = 0) {
    const j = this.jeu, U = this.D.terrains.ui, A = j.airQuartier(plus), p = Math.round(Math.abs(A.prime) * 100), k = Math.max(4, Math.min(96, 50 + A.n * 12));
    return `<div class="tr-air ${A.etat}"><b>${esc(U.titreAir)} : ${esc(U.airs[A.etat])}</b><span>${esc(remplir(U.prime[A.etat], { p }))}</span><i><u style="left:${k}%"></u></i></div>`;
  },
  effetAir(n) { const U = this.D.terrains.ui.effetAir; return `<em class="${n > 0 ? 'plus' : n < 0 ? 'moins' : ''}">${esc(remplir(n > 0 ? U.plus : n < 0 ? U.moins : U.zero, { n: Math.abs(n) }))}</em>`; },
  ouvrirTerrain(id) {
    if (this.jeu.terrain(id)) return this.ouvrirTerrainBati(id);
    const j = this.jeu, D = this.D.terrains, U = D.ui, V = this._vuesTerrains || (this._vuesTerrains = {}); let choix = null;
    const corps = document.createElement('div'), pied = document.createElement('button'); corps.className = 'terrain'; pied.className = 'b-jaune';
    const T = () => D.types.find((x) => x.id === choix);
    const maj = () => {
      const t = T();
      corps.innerHTML = `${t ? `<p class="tr-mot">${esc(t.texte)}<br><b>${esc(U.mesure)}</b> ${esc(t.mesures)}.</p>` : ''}<div class="tr-grille">${D.types.map((x) => `<button class="tr-carte ${x.id === choix ? 'on' : ''} ${j.e.argent < x.prix ? 'cher' : ''}" data-t="${x.id}">${V[x.id] ? `<img src="${V[x.id]}" alt="">` : '<i></i>'}<span><b>${esc(x.nom)}</b><small>${formatArgent(x.prix)} €</small></span></button>`).join('')}</div>${this.barreAir(t ? t.air : 0)}`;
      majPied();
    };
    const majPied = () => { const t = T(); pied.hidden = !t; if (!t) return; const ok = j.e.argent >= t.prix; pied.disabled = !ok; pied.textContent = remplir(ok ? U.construire : U.pasAssez, { prix: formatArgent(t.prix) }); };
    corps.onclick = (e) => { const b = e.target.closest('[data-t]'); if (!b) return; choix = b.dataset.t; maj(); this.ville.terrains.apercu(id, choix); requestAnimationFrame(() => this.viserTerrain(id)); };
    pied.onclick = () => { this.ville.terrains.effacerApercu(id); if (j.construireTerrain(id, choix)) this.fermerFeuille(); };
    choix = (D.types.filter((x) => x.prix <= j.e.argent)[0] || D.types[0]).id; maj();
    this.ouvrirFeuille({ icone: 'batiment', titre: U.titreLibre, sousTitre: esc(U.sousLibre), corps, pied, maj: majPied }); this.voile.classList.add('transparent'); this.gerard.classList.add('cache');
    this.feuilleFermee = () => this.ville.terrains.effacerApercu(id); this.ville.terrains.apercu(id, choix);
    requestAnimationFrame(() => this.viserTerrain(id));
    if (!V.pret) { V.pret = true; import('./icones.js').then((m) => m.rendreMaquettes(D.types, this.ville)).then((R) => { Object.assign(V, R); if (corps.isConnected) maj(); }); }
  },
  ouvrirTerrainBati(id) {
    const j = this.jeu, t = j.terrain(id), D = this.D.terrains, U = D.ui, type = j.typeTerrain(t.type), n = type.clients.map((c) => `tr-${id}-${t.type}-${c.metier}`);
    const corps = document.createElement('div'), pied = document.createElement('button'); corps.className = 'terrain'; pied.className = 'b-discret'; let sur = false;
    const maj = () => {
      const ch = j.chantiersE()[id], fini = j.terrainFini(id), S = j.e.servisVille || {}, R = j.e.recettes || {}, som = (o) => n.reduce((s, k) => s + (o[k] || 0), 0);
      corps.innerHTML = `${this.barreAir()}<p class="texte">${esc(fini ? type.texte : remplir(U.chantier, { m: this.duree(Math.max(1, ch.fin - j.e.t)) }))}</p><div class="tuiles"><div><small>${esc(U.missions)}</small><b>${som(S)}</b></div><div><small>${esc(U.encaisse)}</small><b>${formatArgent(som(R))} €</b></div></div><p class="tr-mot"><b>${esc(U.mesure)}</b> ${esc(type.mesures)}. ${this.effetAir(type.air)}</p>`;
      pied.disabled = j.terrainOccupe(id); pied.textContent = pied.disabled ? U.occupe : sur ? U.sur : remplir(U.raser, { prix: formatArgent(j.rachatTerrain(id)) }); pied.classList.toggle('danger', sur);
    };
    pied.onclick = () => { if (!sur) { sur = true; return maj(); } if (j.raserTerrain(id)) { this.fermerFeuille(); } };
    maj(); this.ouvrirFeuille({ icone: 'batiment', titre: t.nom, sousTitre: esc(type.nom), corps, pied, maj }); this.voile.classList.add('transparent'); requestAnimationFrame(() => this.viserTerrain(id));
  },
  brancherTerrains() {
    const j = this.jeu, U = this.D.terrains.ui;
    j.on('quartierOuvert', (q) => { if (q.id === this.D.terrains.quartier) this.direGerard(U.ouvert, 10, true); });
    j.on('terrain', () => { this.ville.terrains.regler(j.terrainsE()); this.majBulles(); });
    j.on('terrainPret', ({ id, nom, type, air, avant }) => {
      this.majBulles(); if (this.jeu.absence) return; const t = j.terrainDef(id), libre = !this.feuille.classList.contains('ouverte') && !this.modale.classList.contains('vu') && !(this.interieur && this.interieur.id);
      if (libre) { this.survoler(new THREE.Vector3(t.x, 3, t.z), 1.2); setTimeout(() => { this.ville.eclat(new THREE.Vector3(t.x, 2, t.z), 6, true); this.confettis(); }, 700); this.banniere(U.titreLibre, remplir(U.pret, { nom }), type.air > 0 ? U.pretParc : U.pretTexte); }
      if (air.etat !== avant && air.etat !== 'moyen') setTimeout(() => this.direGerard(air.etat === 'bon' ? U.propre : U.pollue, 8, true), 5200);
    });
  }
};
