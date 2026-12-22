// Ambiance : lumière qui suit l'heure et la saison du jeu, ombres de nuages qui glissent sur la ville.
// Fiche, « Rendu 3D » : « lumière qui change avec l'heure et les saisons (hiver pâle, été chaud) »,
// « nuages dont l'ombre passe sur la carte ». Réglages dans data/ville.json (ambiance).
import * as THREE from 'three';

const c = (h) => new THREE.Color(h);

export class Ambiance {
  constructor(moteur, donnees, taille, qualite) {
    this.m = moteur; this.A = donnees;
    this.cles = donnees.heures.map((k) => ({ h: k.h, soleil: k.soleil, ciel: k.ciel, couleur: c(k.couleur), fond: c(k.fond), cielCouleur: c(k.cielCouleur) }));
    this.base = { soleil: moteur.soleil.intensity, ciel: moteur.hemi.intensity };
    this.tmp = { couleur: new THREE.Color(), fond: new THREE.Color(), ciel: new THREE.Color(), temps: new THREE.Color() };
    if (qualite !== 'economie') this.nuages(taille);
  }

  nuages(taille) {
    const N = this.A.nuages;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256;
    const g = cv.getContext('2d');
    let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    // Taches douces, répétées sur les bords pour que la texture se raccorde.
    for (let i = 0; i < N.taches; i++) {
      const x = r() * 256, y = r() * 256, rad = 26 + r() * 46;
      for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) {
        const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad);
        gr.addColorStop(0, 'rgba(20,30,60,0.55)'); gr.addColorStop(1, 'rgba(20,30,60,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(x + dx, y + dy, rad, 0, Math.PI * 2); g.fill();
      }
    }
    const tex = new THREE.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(N.repetition, N.repetition);
    this.matNuages = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: N.opacite, depthWrite: false, toneMapped: false });
    const plan = new THREE.Mesh(new THREE.PlaneGeometry(taille - 2, taille - 2), this.matNuages);
    plan.rotation.x = -Math.PI / 2; plan.position.y = N.hauteur; plan.renderOrder = 2;
    this.m.scene.add(plan);
    this.plan = plan;
  }

  // heure : 0-24 (décimale) ; saison : hiver, printemps, ete, automne.
  regler(heure, saison) {
    const K = this.cles;
    // Les heures clés vont de 0 à 24 (la première et la dernière sont identiques).
    const hh = ((heure % 24) + 24) % 24;
    let i = 1; while (i < K.length - 1 && K[i].h <= hh) i++;
    const a = K[i - 1], b = K[i];
    const t = THREE.MathUtils.smoothstep((hh - a.h) / (b.h - a.h || 1), 0, 1);
    const S = this.A.saisons[saison] || { soleil: 1, teinte: '#ffffff', melange: 0 };
    const m = this.m, T = this.tmp;
    const jour = a.soleil + (b.soleil - a.soleil) * t;
    this.nuit = 1 - THREE.MathUtils.smoothstep(jour, 0.12, 0.55); // 0 le jour, 1 la nuit
    m.soleil.intensity = this.base.soleil * jour * S.soleil;
    m.hemi.intensity = this.base.ciel * (a.ciel + (b.ciel - a.ciel) * t);
    T.couleur.copy(a.couleur).lerp(b.couleur, t).lerp(c(S.teinte), S.melange);
    m.soleil.color.copy(T.couleur);
    T.ciel.copy(a.cielCouleur).lerp(b.cielCouleur, t);
    m.hemi.color.copy(T.ciel);
    const W = this.temps || (this.temps = { k: 1, melange: 0, teinte: c('#ffffff'), v: 1 }), V = this.voulu || { k: 1, melange: 0, teinte: '#ffffff', v: 1 }; W.k += (V.k - W.k) * 0.12; W.melange += (V.melange - W.melange) * 0.12; W.v = V.v; if (V.melange > 0) W.teinte.lerp(c(V.teinte), 0.15);
    m.soleil.intensity *= W.k; m.hemi.color.lerp(W.teinte, W.melange * 0.7); m.soleil.color.lerp(W.teinte, W.melange * 0.6);
    T.fond.copy(a.fond).lerp(b.fond, t).lerp(c(S.teinte), S.melange * 0.6).lerp(T.temps.copy(W.teinte).multiplyScalar(0.25 + 0.75 * (1 - this.nuit)), W.melange);
    if (m.scene.background && m.scene.background.isColor) m.scene.background.copy(T.fond);
    if (this.matNuages) this.matNuages.opacity = this.A.nuages.opacite * Math.min(1, m.soleil.intensity / this.base.soleil * 1.2);
  }

  animer(dt) {
    if (!this.matNuages) return;
    const v = this.A.nuages.vitesse * ((this.temps || {}).v || 1);
    this.matNuages.map.offset.x += dt * v; this.matNuages.map.offset.y += dt * v * 0.45;
  }
}
