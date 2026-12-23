// 1.6 : le grand départ, en deux écrans : le pari, puis la valise. Contenu : data/paris.json.
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

export const EcransParis = {
  preparerDepart(r) {
    const j = this.jeu, D = this.D.paris, U = D.ui, corps = document.createElement('div'), L = j.objetsValise(r), budget = j.budgetValise(r), pied = document.createElement('div'); let pari, sac = [];
    corps.className = 'cap-sur';
    const etapes = (k) => `<div class="gu-chaine">${U.etapes.map((t, i) => `<i class="${i < k ? 'fait' : i === k ? 'ici' : ''}">${esc(t)}</i>`).join('')}</div>`;
    const choisirPari = () => {
      corps.innerHTML = `${etapes(0)}<p class="petit">${esc(remplir(U.pariTexte, { j: D.medailles[0].jours }))}</p>${j.parisProposes(r.id).map((p) => `<button class="pa-carte" data-p="${p.id}"><span class="pa-ico">${this.img(p.icone)}</span><span class="large"><b>${esc(p.nom)}</b><span class="pa-oui">${esc(p.atout)}</span><span class="pa-non">${esc(p.contrainte)}</span></span></button>`).join('')}`; pied.innerHTML = `<button class="b-gris pa-sans">${esc(U.sans)}</button>`;
      corps.querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { pari = b.dataset.p; faireValise(); }; }); pied.querySelector('.pa-sans').onclick = () => { pari = null; faireValise(); };
    };
    const faireValise = () => {
      const prix = L.filter((o) => sac.includes(o.id)).reduce((s, o) => s + o.prix, 0), reste = budget - prix, n = D.valise.places;
      corps.innerHTML = `${etapes(1)}<div class="va-tete"><b>${esc(remplir(U.reste, { a: formatArgent(reste) }))}</b><span class="va-places">${Array.from({ length: n }, (_, i) => `<i class="${i < sac.length ? 'plein' : ''}"></i>`).join('')}</span></div><p class="petit">${esc(remplir(U.valiseTexte, { n }))}</p>
        <div class="va-objets">${L.map((o) => { const oui = sac.includes(o.id); return `<button class="va-objet ${oui ? 'choisi' : ''}" data-o="${o.id}" ${!oui && (sac.length >= n || o.prix > reste) ? 'disabled' : ''}>${this.img(o.icone)}<span><b>${esc(remplir(o.nom, o.v))}</b><small>${esc(remplir(o.texte, o.v))}</small></span><em>${formatArgent(o.prix)} €</em></button>`; }).join('')}</div>`; pied.innerHTML = `<button class="b-jaune va-partir">${esc(sac.length ? remplir(U.partir, { v: r.villes[0] }) : U.partirVide)}</button>`;
      corps.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => { const id = b.dataset.o; sac = sac.includes(id) ? sac.filter((x) => x !== id) : [...sac, id]; faireValise(); }; });
      pied.querySelector('.va-partir').onclick = () => { const e = j.ouvrirRegion(r.id, { pari, valise: sac }); if (e && this.options.demenager) this.options.demenager(e); };
      corps.querySelector('.gu-chaine').onclick = choisirPari;
    };
    choisirPari(); this.ouvrirFeuille({ icone: 'carte', titre: remplir(U.titre, { r: r.nom }), corps, pied });
  },
  montrerMedaille() {
    const U = this.D.paris.ui, r = this.jeu.prendreMedaille(); if (!r) return this.majBulles();
    this.resultatVie({ sur: U.sur, titre: r.medaille.nom, image: `<span class="medaille ${r.medaille.id}">★</span>` }, { texte: `${remplir(U.jours, { n: r.jours, p: r.pari.nom })} ${U.conseil}`, gains: [remplir(U.prime, { g: formatArgent(r.gain) })], fete: true });
  },
  // Rappel du pari et des médailles sur l'écran Régions.
  lignePari() {
    const p = this.jeu.pariDef(), M = this.jeu.e.medailles || []; if (!p && !M.length) return '';
    return `${p ? `<div class="pa-carte fixe"><span class="pa-ico">${this.img(p.icone)}</span><span class="large"><small>${esc(this.D.paris.ui.enCours)}</small><b>${esc(p.nom)}</b><span class="pa-oui">${esc(p.atout)}</span><span class="pa-non">${esc(p.contrainte)}</span></span></div>` : ''}${M.length ? `<div class="medailles">${M.map((m) => `<span class="medaille ${m.m}" title="${esc((this.D.regions.regions.find((r) => r.id === m.region) || {}).nom || '')}">★</span>`).join('')}</div>` : ''}`;
  }
};
