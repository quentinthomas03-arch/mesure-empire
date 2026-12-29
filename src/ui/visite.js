// 1.6 : écrans du rythme (but de la visite, moment décisif, fin de visite), annonces de la ville qui s'embellit, menus progressifs.
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

export const EcransVisite = {
  // ---------- Barre du bas : les boutons arrivent quand ils servent ----------
  majMenus() {
    const j = this.jeu, vus = this._menus; let n = 0; this._menus = new Set();
    this.rail.querySelectorAll('.carre').forEach((b) => { const k = b.dataset.k, on = j.menuOuvert(k); b.classList.toggle('ferme', !on); if (!on) return; n++; this._menus.add(k); if (vus && !vus.has(k) && !j.tutoriel) { b.classList.add('nouveau'); this.montrerToast(remplir(this.U.menuNouveau, { nom: this.U.rail[k] })); } });
    this.rail.style.setProperty('--n', n);
  },
  ecranLibre() { return !(this.jeu.absence || document.hidden || this.jeu.e.scene || this._deco || this._enquete || this._vieOuverte || this._annonce || (this.recit && this.recit.actif) || this.modale.classList.contains('vu') || this.feuille.classList.contains('ouverte') || this._reponseOuverte); },
  // Une chose à la fois, quand l'écran est libre : d'abord la ville, ensuite la fin de visite. Renvoie true si quelque chose s'affiche.
  verifierVisite() {
    const j = this.jeu; if (j.tutoriel || !this.ecranLibre()) return false;
    const n = j.etapesEmbellie(); if (this.embellir && n > this.ville.embellie.n) { this.annoncerEmbellie(n); return true; }
    if (this.feterChantier()) return true;
    if (j.visiteFinie()) { const r = j.cloreVisite(); if (r && r.actif) { this.montrerFinVisite(r); return true; } }
    return false;
  },
  async annoncerEmbellie(n) {
    const x = this.D.reglages.embellie.etapes[n - 1], U = this.U.embellie, [titre, texte] = U.etapes[x.id]; this._annonce = true;
    this.survoler(this.ville.embellie.lieu(x.id)); await pause(900);
    this.embellir(n); this.ville.eclat(this.ville.embellie.lieu(x.id), 5, true); this.banniere(U.grace, titre, texte, () => { this._annonce = false; });
  },
  survoler(p, zoom = 1.5) { const z = Math.min(this.ctrl.zoomMax, zoom); this.ctrl.viser(this.cibleQuiMontre(p, innerWidth / 2, innerHeight * 0.5, z), z); },
  banniere(sur, titre, texte, fini) {
    const el = document.createElement('button'); el.className = 'banniere'; el.innerHTML = `<i>♥</i><span><small>${esc(sur)}</small><b>${esc(titre)}</b><em>${esc(texte)}</em></span>`; this.racine.appendChild(el); this.gerard.classList.add('cache');
    let ok = false; const fermer = () => { if (ok) return; ok = true; el.classList.remove('vu'); setTimeout(() => el.remove(), 350); fini && fini(); }; el.onclick = fermer; requestAnimationFrame(() => el.classList.add('vu')); setTimeout(fermer, 5200);
  },

  // ---------- But de la visite ----------
  texteBut(b) { return remplir(this.U.visite.buts[b.id], { n: formatArgent(b.n) }); },
  vueBut() {
    const b = this.jeu.butVisite(), U = this.U.visite; if (!b || b.clos) return '';
    return `<div class="but-visite ${b.fait ? 'fait' : ''}"><small>${esc(U.titre)}</small><b>${esc(this.texteBut(b))}</b><div class="barre"><i style="width:${Math.round(b.valeur / b.n * 100)}%"></i></div><div class="bv-bas"><span>${formatArgent(b.valeur)} / ${formatArgent(b.n)}</span><span>${esc(b.pris ? U.fait : remplir(U.prime, { p: formatArgent(b.prime) }))}</span></div>${b.fait && !b.pris ? `<button class="b-acheter vert-fond" data-but>${esc(U.prendre)}</button>` : ''}</div>`;
  },
  prendreBut(el) { const g = this.jeu.prendreButVisite(); if (g) { this.confettis(el); this.pluieDePieces(el, 8); this.flotter(`+${formatArgent(g)}`, 'gainvol'); this.montrerToast(this.U.suivi.bravo); } return g; },
  vueEmbellie() {
    const j = this.jeu, U = this.U.embellie, p = j.prochaineEmbellie(), t = this.D.reglages.embellie.etapes.length, n = j.etapesEmbellie(); if (j.tutoriel) return '';
    return `<div class="carte-embellie"><div class="ce-tete"><i>♥</i><div><b>${esc(U.titre)}</b><small>${esc(remplir(U.resume, { n, t }))}</small></div><strong>${j.coeurs()}</strong></div><div class="barre"><i style="width:${p ? Math.round(p.k * 100) : 100}%"></i></div><small>${esc(p ? remplir(U.reste, { n: p.reste, nom: U.etapes[p.id][0].replace(/^./, (c) => c.toLowerCase()) }) : U.complet)}</small><small class="ce-aide">${esc(U.aide)}</small></div>`;
  },
  vueJournal() {
    const H = this.D.histoire, h = this.jeu.histoireE(), C = h.choix || {}, L = H.chapitres.filter((c) => C[c.id]).reverse(); if (!L.length) return `<p class="petit">${esc(this.U.journal.vide)}</p>`;
    return L.map((c) => { const suite = H.chapitres.find((x) => x.condition.suiteDe === c.id && !h.vus.includes(x.id) && (this.jeu.e.traces || {})[x.condition.trace]); return `<div class="jo-ligne"><small>${esc(c.titre)}</small><b>${esc(C[c.id])}</b>${suite ? `<em>${esc(this.U.journal.suite)}</em>` : ''}</div>`; }).join('');
  },
  // Rubrique repliable, qui garde son état pendant les mises à jour.
  repli(id, titre, contenu, ouvert) { if (!contenu) return ''; const O = this._replis || (this._replis = {}), on = O[id] ?? ouvert; return `<details class="repli" data-repli="${id}" ${on ? 'open' : ''}><summary>${esc(titre)}</summary>${contenu}</details>`; },
  brancherReplis(z) { z.querySelectorAll('[data-repli]').forEach((d) => { d.ontoggle = () => { (this._replis || (this._replis = {}))[d.dataset.repli] = d.open; }; }); },
  segmentObjectifs(actif) { const U = this.U.onglets2; return this.jeu.tutoriel ? '' : `<div class="segment">${['objectifs', 'progres', 'bilan'].map((k) => `<button data-seg="${k}" class="${k === actif ? 'choisi' : ''}">${esc(U[k])}</button>`).join('')}</div>`; },
  brancherSegment(z) { z.querySelectorAll('[data-seg]').forEach((b) => { b.onclick = () => { if (b.classList.contains('choisi')) return; b.dataset.seg === 'bilan' ? this.ouvrirStats() : this.ouvrirObjectifs(b.dataset.seg); this.marquerOnglet('objectifs'); }; }); },

  // ---------- Fin de visite ----------
  montrerFinVisite(r) {
    const U = this.U.visite, E = Object.entries(r.etoiles), quand = (s) => (s < 30 ? U.maintenant : this.duree ? this.quandReel(s) : '');
    this.modale.innerHTML = `<div class="modale fin-visite"><div class="m-titre">${esc(U.fin)}</div><p class="m-sous">${esc(U.sous[r.n])}</p>
      <div class="fv-etoiles">${[0, 1, 2].map((i) => `<span class="${i < r.n ? 'on' : ''}" style="--d:${0.25 + i * 0.28}s">★</span>`).join('')}</div>
      <div class="fv-criteres">${E.map(([k, ok]) => `<span class="${ok ? 'on' : ''}">${ok ? '✓' : '·'} ${esc(U.etoiles[k])}</span>`).join('')}</div>
      <p class="fv-chiffres">${esc(Object.entries(U.compte).filter(([k]) => r.c[k]).map(([k, [un, des]]) => remplir(r.c[k] > 1 ? des : un, { n: formatArgent(r.c[k]) })).join(' · '))}</p>
      ${r.coeurs ? `<p class="fv-coeurs">♥ ${esc(remplir(U.gagne, { n: '+' + r.coeurs }))}</p>` : ''}
      ${r.retours.length ? `<div class="fv-retour"><small>${esc(U.retour)}</small>${r.retours.map((x) => `<div><span>${esc(remplir(U.retours[x.id], { c: x.client }))}</span><b>${esc(quand(x.s))}</b></div>`).join('')}</div>` : ''}
      ${this.texteCaisse() ? `<div class="ligne-meteo"><i>⏳</i><p>${esc(this.texteCaisse())}</p></div>` : ''}<button class="b-jaune">${esc(U.fermer)}</button></div>`;
    this.modale.classList.add('vu'); this.modale.querySelector('.b-jaune').onclick = () => { this.modale.classList.remove('vu'); this.majBulles(); };
    if (r.n === 3) setTimeout(() => this.confettis(this.modale.querySelector('.fv-etoiles')), 1100);
  },
  quandReel(s) { const m = Math.max(1, Math.round(s / 60)); return m < 60 ? m + ' min' : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; },

  // ---------- Moment décisif ----------
  montrerCoup() {
    const j = this.jeu, C = j.ouvrirCoup(), U = this.U.coup; if (!C) return this.majBulles();
    const a = j.affaire(C.affaire), T = U.themes[j.metierDe(a).id] || U.themes.defaut, c = j.client(a.client), P = this.D.reglages.coup.paliers;
    // Cadran : à droite, la zone rouge a exactement la taille du risque. L'aiguille s'arrête sur le vrai tirage.
    const arc = (d, f) => { const p = (k) => { const g = Math.PI * (1 - k); return `${100 + Math.cos(g) * 80} ${100 - Math.sin(g) * 80}`; }; return `M ${p(d)} A 80 80 0 0 1 ${p(f)}`; };
    this.modale.innerHTML = `<div class="modale coup"><small class="co-sur">${esc(U.titre)}</small><div class="m-titre">${esc(c.nom)}</div><p class="co-texte">${esc(T.texte)}</p>
      <svg class="co-cadran" viewBox="0 0 200 112"><path class="ok"/><path class="non"/><g class="co-aiguille"><path d="M97 100 100 30 103 100z"/><circle cx="100" cy="100" r="8"/></g></svg>
      <div class="co-paliers">${P.map((_, i) => `<span data-p="${i}">+${formatArgent(j.gainCoup(i + 1))} €</span>`).join('')}</div>
      <p class="co-question"></p><div class="co-actions"><button class="co-stop"></button><button class="co-va"></button></div></div>`;
    const m = this.modale.querySelector('.coup'), $ = (s) => m.querySelector(s), aig = $('.co-aiguille'), tourner = (k, ms, douce) => { aig.style.transition = `transform ${ms}ms ${douce ? 'cubic-bezier(.2,.9,.25,1)' : 'ease-in-out'}`; aig.style.transform = `rotate(${(k - 0.5) * 180}deg)`; };
    const fermer = () => { this.modale.classList.remove('vu'); this.majBulles(); };
    const fin = (gagne, titre, texte) => { m.classList.add(gagne ? 'gagne' : 'rate'); $('.co-question').innerHTML = `<b>${esc(titre)}</b>${esc(texte)}`; $('.co-actions').innerHTML = `<button class="co-va seul">${esc(U.fermer)}</button>`; $('.co-va').onclick = fermer; if (gagne) { this.confettis($('.co-cadran')); this.pluieDePieces($('.co-cadran'), 10); } };
    const maj = () => {
      if (!m.isConnected || !$('.co-stop')) return; // la fenêtre s'est conclue pendant que l'aiguille tournait
      const r = j.risqueCoup(), n = C.niveau; $('.ok').setAttribute('d', arc(0, 1 - r)); $('.non').setAttribute('d', arc(1 - r + 0.004, 1)); tourner(0.04, 350);
      m.querySelectorAll('[data-p]').forEach((s, i) => { s.className = i < n ? 'fait' : i === n ? 'vise' : ''; });
      $('.co-question').textContent = T.paliers[n]; $('.co-stop').innerHTML = `<b>${esc(n ? remplir(U.arreter, { g: formatArgent(j.gainCoup(n)) }) : U.partir)}</b>`; $('.co-va').innerHTML = `<b>${esc(U.continuer)}</b><small>${esc(remplir(U.risque, { r: Math.round(r * 100) }))}</small>`;
      m.querySelectorAll('.co-actions button').forEach((b) => (b.disabled = false));
    };
    $('.co-stop').onclick = () => { const g = j.arreterCoup(); if (g) fin(true, U.ok, remplir(U.gagne, { g: formatArgent(g) })); else fermer(); };
    $('.co-va').onclick = async () => {
      m.querySelectorAll('.co-actions button').forEach((b) => (b.disabled = true)); const x = j.tenterCoup(); if (!x) return fermer();
      const but = 1 - x.tirage; tourner(0.97, 420); await pause(430); tourner(0.05, 420); await pause(430); tourner(Math.min(0.98, Math.max(0.02, but)), 1100, true); await pause(1200);
      if (!x.ok) { m.classList.add('secoue'); return fin(false, U.rate, `${T.rate} ${remplir(U.perte, { p: formatArgent(x.perte) })}`); }
      if (x.fini) return fin(true, remplir(U.max, { g: formatArgent(x.gain) }), ''); $('.co-question').innerHTML = `<b>${esc(U.ok)}</b>`; m.classList.add('bat'); await pause(650); m.classList.remove('bat'); maj();
    };
    maj(); this.modale.classList.add('vu');
  }
};
