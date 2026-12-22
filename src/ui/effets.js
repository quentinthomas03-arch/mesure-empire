// Gestes qui font plaisir : pièces, tampon, coffre et colis. Mouvement et opacité seulement, pour rester fluide.
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const creer = (balise, classe, html = '') => { const e = document.createElement(balise); e.className = classe; e.innerHTML = html; return e; };
// Le centre d'un élément, ou un point { x, y } donné tel quel.
const centre = (d) => {
  if (d && d.x != null && !d.getBoundingClientRect) return { x: d.x, y: d.y };
  const r = d ? d.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight / 2, width: 0, height: 0 };
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

export const Effets = {
  // Les pièces jaillissent, hésitent, puis filent vers le compteur, qui encaisse chaque choc.
  pluieDePieces(depart, n = 8) {
    const ico = this.haut.querySelector('.p-argent .ico'), c = centre(ico), o = centre(depart); if (calme()) return;
    for (let i = 0; i < n; i++) {
      const p = creer('img', 'piece-vol'); p.src = this.I.piece; p.style.left = o.x + 'px'; p.style.top = o.y + 'px'; this.volants.appendChild(p);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.6, d = 34 + Math.random() * 34, bx = Math.cos(a) * d, by = Math.sin(a) * d * 0.7 - 34;
      const vol = p.animate([
        { transform: 'translate(0,0) scale(.2)', opacity: 0, easing: 'cubic-bezier(.1,.8,.3,1)' },
        { transform: `translate(${bx}px,${by}px) scale(1.05) rotate(${bx * 2}deg)`, opacity: 1, offset: 0.38, easing: 'cubic-bezier(.6,-.15,.85,.5)' },
        { transform: `translate(${c.x - o.x}px,${c.y - o.y}px) scale(.55) rotate(360deg)`, opacity: 1 }
      ], { duration: 820 + Math.random() * 120, delay: i * 45, fill: 'both' });
      const fin = () => { p.remove(); if (i % 2 === 0) ico.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.32)' }, { transform: 'scale(1)' }], { duration: 170 }); };
      vol.onfinish = fin; setTimeout(() => p.isConnected && fin(), 1800 + i * 45);
    }
  },

  // Un paiement arrive : le bâtiment du client rebondit et les pièces en sortent. Hors écran : elles partent du bouton.
  paiementVisible(lieu, montant) {
    const b = this.ville.batiments.get(lieu), libre = !this.feuille.classList.contains('ouverte') && !this.modale.classList.contains('vu') && !(this.interieur && this.interieur.id);
    const p = libre && b && b.objet.visible ? this.moteur.versEcran(this.positionLieu(lieu)) : null;
    if (!p || p.x < 20 || p.x > innerWidth - 20 || p.y < 130 || p.y > innerHeight - 170) { this.pluieDePieces(this.bouton, 6); return false; }
    this.ville.rebondir(lieu); this.pluieDePieces(p, 9);
    const t = creer('div', 'gain-lieu', `+${formatArgent(montant)} €`); t.style.left = Math.max(60, Math.min(innerWidth - 60, p.x)) + 'px'; t.style.top = p.y + 'px';
    this.volants.appendChild(t); setTimeout(() => t.remove(), 1700); return true;
  },

  // Fête sur un bâtiment. Si un écran le cache, elle attend qu'il soit refermé.
  feter(lieu, or = true) { (this._fetes || (this._fetes = new Map())).set(lieu, or); },
  jouerFetes() {
    if (!this._fetes || !this._fetes.size || this.feuille.classList.contains('ouverte') || this.modale.classList.contains('vu') || this.racine.classList.contains('en-recit') || (this.interieur && this.interieur.id)) return;
    for (const [lieu, or] of this._fetes) this.ville.feter(lieu, or); this._fetes.clear();
  },

  // Le tampon s'abat sur la carte, qui encaisse le coup.
  tamponner(el, texte, ton, delai = 1450) {
    const t = creer('i', 'tampon t-' + ton, esc(texte)); el.appendChild(t);
    if (calme()) { t.style.opacity = 1; return; }
    t.animate([{ opacity: 0, transform: 'rotate(4deg) scale(2.6)' }, { opacity: 1, transform: 'rotate(-9deg) scale(.92)', offset: 0.7 }, { opacity: 1, transform: 'rotate(-9deg) scale(1)' }], { duration: 260, delay: delai, fill: 'both', easing: 'cubic-bezier(.5,0,.9,.4)' });
    const corps = el.querySelector('.ju-corps') || el;
    corps.animate([{ transform: 'none' }, { transform: 'translate(2px,4px) rotate(-.7deg)' }, { transform: 'translate(-1px,-1px) rotate(.3deg)' }, { transform: 'none' }], { duration: 240, delay: delai + 180 });
  },
  // Compte de 0 à n dans un élément.
  compter(el, n, delai = 0, duree = 700) {
    if (calme()) return; const d = performance.now() + delai; el.textContent = 0;
    const pas = (t) => { if (!el.isConnected) return; const k = Math.max(0, Math.min(1, (t - d) / duree)); el.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(pas); };
    requestAnimationFrame(pas);
  },

  // Le coffre de l'absence : il tremble, s'ouvre en grand et tout file dans le compteur.
  viderCoffre(img, fin) {
    if (calme() || !img) return fin();
    img.style.animation = 'none';
    img.animate([{ transform: 'none' }, { transform: 'rotate(-7deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-7deg) scale(.94)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 480 });
    setTimeout(() => this.pluieDePieces(img, 16), 330); setTimeout(fin, 1250);
  },

  // ---------- Le colis (reglages.colis) ----------
  // Trois touches : le carton tremble de plus en plus fort, puis s'ouvre.
  async montrerColis() {
    const j = this.jeu, U = this.U.colis, images = await this.imagesObjets(); if (!j.colisPret() || this.modale.classList.contains('vu')) return;
    this.modale.innerHTML = `<div class="modale colis"><div class="m-titre">${esc(U.titre)}</div><p class="m-sous">${esc(U.sous)}</p>
      <button class="co-scene" aria-label="${esc(U.ouvrir)}"><i class="co-rayons"></i><img class="co-carton" src="${images.ferme || this.I.cadeau}" alt=""></button>
      <div class="co-texte"><p class="m-texte">${esc(U.touche)}</p></div><button class="b-jaune">${esc(U.ouvrir)}</button></div>`;
    this.modale.classList.add('vu');
    const m = this.modale.querySelector('.modale'), scene = m.querySelector('.co-scene'), carton = m.querySelector('.co-carton'), bouton = m.querySelector('.b-jaune'), ids = j.R.colis.objets.map((o) => o.id);
    let coups = calme() ? 2 : 0, ouvert = false;
    const toucher = () => {
      if (ouvert) return; coups++;
      if (coups < 3) {
        const f = 4 + coups * 4; carton.animate([{ transform: 'none' }, { transform: `rotate(-${f}deg) translateY(-${f}px)` }, { transform: `rotate(${f}deg)` }, { transform: `rotate(-${f / 2}deg) scale(1.0${coups * 3})` }, { transform: 'none' }], { duration: 320 });
        m.querySelector('.co-texte p').textContent = U.encore[coups - 1]; return;
      }
      ouvert = true; const r = j.ouvrirColis(); if (!r) { this.modale.classList.remove('vu'); return; }
      const img = images[r.objet.id];
      if (images.ouvert) carton.src = images.ouvert; m.classList.add('ouvert'); this.confettis(scene);
      const o = creer('img', 'co-objet'); o.src = img || this.I.cadeau; o.alt = ''; scene.appendChild(o);
      m.querySelector('.co-texte').innerHTML = `<b class="co-nom">${esc(r.objet.nom)}</b><p class="m-texte">${esc(r.objet.texte)}</p><p class="co-gain">${esc(remplir(U.gains[r.gain.type], { n: r.gain.type === 'argent' ? formatArgent(r.gain.n) : r.gain.n }))}</p><p class="m-sous">${esc(remplir(r.nouveau ? U.collection : U.double, { n: j.objetsColis().length, t: ids.length }))}</p>`;
      bouton.textContent = U.merci;
      bouton.onclick = () => { if (r.gain.type === 'argent') this.pluieDePieces(o, 10); this.modale.classList.remove('vu'); this.majBulles(); if (r.complet) { this.confettis(); this.direGerard(this.T.gerard.colisComplet, 8, true); } };
    };
    scene.onclick = toucher; bouton.onclick = toucher;
  },
  // Les images des objets ne sont dessinées qu'au premier besoin : rien de plus au démarrage.
  imagesObjets() { return this._objets || (this._objets = import('./icones.js').then((m) => m.rendreObjets([...this.D.reglages.colis.objets, { id: 'ferme', modele: 'cardboardBoxClosed' }, { id: 'ouvert', modele: 'cardboardBoxOpen' }])).catch((e) => { console.warn('Objets', e); return {}; })); },
  vueColis() {
    const j = this.jeu, K = j.R.colis, U = this.U.colis; if (!K || j.tutoriel) return ''; const vus = j.objetsColis();
    return `<h4>${esc(U.album)} <small>${vus.length} / ${K.objets.length}</small></h4><div class="co-album">${K.objets.map((o) => vus.includes(o.id) ? `<div class="vu"><img data-objet="${o.id}" alt=""><small>${esc(o.nom)}</small></div>` : '<div><b>?</b></div>').join('')}</div>`;
  },
  remplirAlbum(corps) { const L = corps.querySelectorAll('[data-objet]'); if (L.length) this.imagesObjets().then((R) => { for (const i of L) if (R[i.dataset.objet]) i.src = R[i.dataset.objet]; }); }
};
