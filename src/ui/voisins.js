// 1.4 : les agences des collègues : la liste, la visite, la surprise laissée et la surprise reçue. Textes : data/visites.json.
import * as THREE from 'three';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

export const EcransVoisins = {
  vueVoisins() { const j = this.jeu, U = this.D.visites.ui; return j.visitesActives() ? `<button class="carte-vie" data-voisins><b>${esc(U.carte)} <span class="cv-n">${j.agences().length || '›'}</span></b><small>${esc(U.carteAide)}</small></button>` : ''; },
  ouvrirVoisins() {
    const j = this.jeu, U = this.D.visites.ui, corps = document.createElement('div'); corps.className = 'classement voisins';
    const maj = () => {
      const L = j.agences();
      corps.innerHTML = `<label class="champ"><small>${esc(U.nom)}</small><input class="cl-nom" maxlength="16" autocomplete="off" value="${esc(j.pseudo())}"></label><button class="b-jaune">${esc(U.inviter)}</button>
        ${L.length ? `<div class="cl-liste">${L.map((v) => `<div><i>${this.img('batiment', 'in')}</i><b>${esc(v.nom)}<small>${esc(remplir(U.infos, { s: v.societe, m: v.missions }))}</small></b><button class="vo-entrer" data-v="${v.id}">${esc(U.entrer)}</button></div>`).join('')}</div>` : `<p class="petit">${esc(U.vide)}</p>`}
        <div class="cl-ajout"><b>${esc(U.coller)}</b><textarea rows="2" placeholder="${esc(U.aide)}"></textarea></div>`;
      const nom = corps.querySelector('.cl-nom'); nom.oninput = () => j.nommer(nom.value); nom.onchange = () => { nom.value = j.pseudo(); };
      corps.querySelector('.b-jaune').onclick = () => { if (!j.pseudo()) { this.montrerToast(U.nomVide); return nom.focus(); } this.partager(remplir(U.message, { s: j.nomSociete(), m: j.e.stats.missions }), '#v=' + j.codeAgence()); };
      corps.querySelectorAll('[data-v]').forEach((b) => { b.onclick = () => this.visiterAgence(j.e.agences[b.dataset.v]); });
      const z = corps.querySelector('textarea'); z.oninput = () => {
        if (z.value.length < 24) return; if (/[#&?]c=/.test(z.value)) { const s = j.recevoirSurprise(z.value); if (s && !s.autre) { z.value = ''; this.fermerFeuille(); return void setTimeout(() => this.montrerSurprise(s), 350); } }
        const v = j.lireAgence(z.value); if (!v) return this.montrerToast(U.non); if (v.moi) return this.montrerToast(U.moi); this.montrerToast(remplir(U.ajoutee, { nom: v.nom })); maj();
      };
    };
    maj(); this.ouvrirFeuille({ icone: 'batiment', titre: U.titre, corps });
  },
  // On se promène chez lui : son équipe, ses meubles, sa mascotte. On touche les gens, on laisse une surprise.
  visiterAgence(v) {
    const j = this.jeu, D = this.D.visites, U = D.ui, I = this.interieur, M = this.moteur; if (!v || this._enquete || this._deco || !I) return;
    this.feuille.classList.remove('ouverte'); this.voile.classList.remove('vu', 'transparent'); this.feuilleMaj = null; this.marquerOnglet(null); this.ville.selectionner(null); if (I.id) this.fermerInterieur();
    const chez = j.chezCollegue(v), vrai = I.jeu, zMax = this.ctrl.zoomMax, els = []; I.jeu = chez; if (!this.ouvrirInterieur('agence')) { I.jeu = vrai; return; }
    this.gerard.classList.add('cache'); this.racine.classList.add('en-enquete', 'en-visite'); this.ancres.classList.add('cachees');
    const div = (tag, cl, h = '') => { const e = document.createElement(tag); e.className = cl; e.innerHTML = h; this.racine.appendChild(e); els.push(e); return e; };
    const haut = div('div', 'enq-haut vo-haut', `<div><small>${esc(remplir(U.infos, { s: v.societe, m: v.missions }))}</small><b>${esc(remplir(U.chez, { nom: v.nom }))}</b></div><button class="fermer" aria-label="${esc(U.sortir)}">✕</button>`), bas = div('div', 'enq-bas vo-bas'), bulle = div('div', 'vo-bulle'); bulle.hidden = true;
    const b = this.ville.batiments.get('agence').def, G = I.gens.map((p) => { const e = div('button', 'vo-tete', `<span>${esc(p.nom || '')}</span>`); e.onclick = () => parler(p); return { p, e }; }); let dit = null, choix = null, t0 = 0;
    const parler = (p) => { dit = p; t0 = performance.now(); bulle.textContent = p.phrase || D.paroles[0]; bulle.hidden = false; };
    const maj = () => {
      const x = D.surprises.find((y) => y.id === choix); bas.innerHTML = `<small>${esc(x ? x.envoi : U.question)}</small><div class="vo-choix">${D.surprises.map((y) => `<button data-s="${y.id}" class="${y.id === choix ? 'on' : ''}" aria-label="${esc(y.nom)}">${y.picto}</button>`).join('')}</div><button class="b-jaune" ${x ? '' : 'disabled'}>${esc(x ? remplir(U.envoyer, { nom: v.nom }) : U.choisir)}</button>`;
      bas.querySelectorAll('[data-s]').forEach((e) => { e.onclick = () => { choix = e.dataset.s; I.poserSurprise(choix); maj(); }; });
      bas.querySelector('.b-jaune').onclick = () => { if (!j.pseudo()) return demander(); this.partager(U.messageSurprise, '#c=' + j.codeSurprise(v, choix)); };
    };
    const demander = () => { bas.innerHTML = `<label class="champ"><small>${esc(U.nomVide)}</small><input maxlength="16" autocomplete="off"></label><button class="b-jaune">OK</button>`; const i = bas.querySelector('input'); bas.querySelector('button').onclick = () => { if (j.nommer(i.value)) maj(); else i.focus(); }; i.focus(); };
    const versE = (e, w, dy) => { const q = M.versEcran(w, {}), l = e.offsetWidth / 2; e.style.transform = `translate(${Math.max(l + 6, Math.min(innerWidth - l - 6, q.x))}px, ${q.y + dy}px) translate(-50%, -100%)`; };
    const placer = () => { for (const g of G) versE(g.e, I.tete(g.p), 2); if (dit) { if (performance.now() - t0 > 3600) { dit = null; bulle.hidden = true; } else versE(bulle, I.tete(dit), -30); } };
    const sortir = () => { this._enquete = null; els.forEach((e) => e.remove()); this.racine.classList.remove('en-enquete', 'en-visite'); this.ancres.classList.remove('cachees'); this.ctrl.zoomMax = zMax; I.poserSurprise(null); this.fermerInterieur(); I.jeu = vrai; const m = j.noterVisite(v); if (m) this.montrerToast(remplir(U.visite, { n: m })); this.majBulles(); };
    haut.querySelector('.fermer').onclick = sortir; maj(); this._enquete = { placer, interieur: true, fermer: sortir, toucher: (x, y) => { const q = this.plusProche(G, x, y, 100); if (q) parler(q.p); } };
    const h0 = haut.getBoundingClientRect().bottom + 20, h1 = bas.getBoundingClientRect().top - 12, z = Math.min(innerWidth / 12.8, (h1 - h0) / 11) * M.vueHauteur / innerHeight; this.ctrl.zoomMax = Math.max(zMax, z);
    this.ctrl.viser(this.cibleQuiMontre(new THREE.Vector3(b.x, 1.6, b.z), innerWidth / 2, (h0 + h1) / 2, z), z); placer(); setTimeout(() => { if (this._enquete && I.gens[0]) parler(I.gens[0]); }, 1300);
  },
  montrerSurprise(s) {
    const U = this.D.visites.ui; this.resultatVie({ sur: U.recuSur, titre: remplir(U.recuTitre, { nom: s.nom }), portrait: 'p-fabre' }, { texte: `${s.x.picto} ${s.deja ? U.recuVu : s.x.recu}`, gains: s.moral ? [remplir(U.recuGain, { n: s.moral })] : [], fete: !s.deja, puis: s.deja ? undefined : () => { this.ouvrirInterieur('agence'); setTimeout(() => { if (!this._enquete && !this._deco && !this.feuille.classList.contains('ouverte')) this.fermerInterieur(); }, 5000); } });
  },
  // Un lien #v= (une agence) ou #c= (une surprise) reçu d'un collègue. Renvoie true s'il a été reconnu.
  recevoirVoisin() {
    const h = location.hash; if (!/^#[vc]=/.test(h) || !this.D.visites) return false; const U = this.D.visites.ui, j = this.jeu; history.replaceState(null, '', location.pathname + location.search);
    const attendre = (f) => { const essai = () => { if (j.tutoriel || !this.ecranLibre()) return setTimeout(essai, 4000); f(); }; setTimeout(essai, 2500); };
    if (h[1] === 'c') { attendre(() => { const s = j.recevoirSurprise(h); if (s && !s.autre) this.montrerSurprise(s); }); return true; }
    const v = j.lireAgence(h); if (!v || v.moi) return true; const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    attendre(() => this.carteVie({ sur: U.titre, titre: remplir(U.invite, { nom: v.nom }), portrait: 'p-fabre', texte: remplir(U.inviteTexte, { s: v.societe, m: v.missions }) + (ios && !app ? ' ' + U.safari : ''), choix: [{ texte: U.entrerChez, f: () => { this.modale.classList.remove('vu'); this._vieOuverte = false; setTimeout(() => this.visiterAgence(v), 80); } }] })); return true;
  }
};
