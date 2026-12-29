// Lecteur de la campagne (1.2) : joue un chapitre de data/histoire.ink avec inkjs (inkle, licence MIT, vendor/inkjs).
// Carton de titre, portraits, texte qui s'écrit, choix en cartes, récapitulatif des effets.
// Le texte et les règles restent dans /data ; ce fichier ne fait que les mettre en scène.
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

export class Recit {
  constructor({ jeu, D, icones, racine, source }) {
    this.jeu = jeu; this.H = D.histoire; this.I = icones; this.racine = racine; this.source = source;
    this.actif = false; this._histoire = null;
  }

  async histoire() {
    if (this._histoire) return this._histoire;
    const { Compiler } = await import('../../vendor/inkjs/ink-full.mjs');
    const texte = await this.source();
    this._histoire = new Compiler(texte).Compile();
    return this._histoire;
  }

  // Remplit les variables ink depuis la partie, puis les relit à la fin (mémoire entre chapitres).
  entrer(st) {
    const j = this.jeu, h = j.histoireE(), mem = h.memoire || {};
    const poser = (k, v) => { try { st.variablesState[k] = v; } catch { /* variable absente du texte */ } };
    poser('nom', j.e.nomEntreprise || 'Les Bleus'); poser('ville', j.e.ville || '');
    poser('etalonne', !!j.etalonne());
    for (const [k, v] of Object.entries(mem)) poser(k, v);
  }
  sortir(st) {
    const h = this.jeu.histoireE(); h.memoire = h.memoire || {};
    for (const k of this.H.memoire || []) { try { const v = st.variablesState[k]; if (v != null) h.memoire[k] = v; } catch { /* ignorée */ } }
  }

  async jouer(ch) {
    if (this.actif) return; this.actif = true;
    let st;
    try { st = await this.histoire(); } catch (e) { console.warn('Histoire', e); this.actif = false; return; }
    st.ResetState(); this.entrer(st); st.ChoosePathString(ch.id);
    const T = this.H.textes;
    const fond = document.createElement('div'); fond.className = 'recit';
    fond.innerHTML = `<div class="r-carton"><small>${esc(ch.etiquette || T.chapitre.replace('{n}', ch.numero))}</small><b>${esc(ch.titre)}</b><i></i></div>
      <div class="r-scene"><button class="r-passer">${esc(T.passer)} ⏩</button><div class="r-boite"><div class="r-portrait"></div><div class="r-nom"><b></b><small></small></div><p class="r-texte"></p><span class="r-suite">▸</span></div><div class="r-choix"></div></div>`;
    this.racine.appendChild(fond); this.racine.classList.add('en-recit');
    requestAnimationFrame(() => fond.classList.add('vu'));
    this.fond = fond; this.passerTout = false;
    fond.querySelector('.r-passer').onclick = (ev) => { ev.stopPropagation(); this.passerTout = true; this._suivant && this._suivant(); };
    // Carton de titre.
    await this.toucherOu(2200, fond.querySelector('.r-carton'));
    fond.classList.add('dialogue');
    const effets = [];
    for (;;) {
      while (st.canContinue) {
        const l = st.Continue().trim().replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); if (!l) continue;
        if (l.startsWith('>>')) { const [k, ...v] = l.slice(2).split(':'); effets.push([k.trim(), v.join(':').trim()]); continue; }
        await this.ligne(l);
      }
      if (!st.currentChoices.length) break;
      this.passerTout = false;
      const i = await this.choisir(st.currentChoices.map((c) => c.text));
      { const h = this.jeu.histoireE(); (h.choix || (h.choix = {}))[ch.id] = st.currentChoices[i].text; }
      st.ChooseChoiceIndex(i);
    }
    this.sortir(st);
    this.jeu.finirChapitre(ch.id, effets);
    await this.bilan(effets);
    fond.classList.remove('vu'); this.racine.classList.remove('en-recit'); await attendre(350); fond.remove();
    this.actif = false;
    this.fini && this.fini(effets);
  }

  // Une réplique : « id: texte » pour un personnage, sinon narration.
  async ligne(l) {
    const f = this.fond, m = l.match(/^([a-z]+):\s*(.*)$/), P = m && this.H.personnages[m[1]];
    const boite = f.querySelector('.r-boite');
    boite.classList.toggle('narration', !P);
    boite.classList.toggle('rival', !!(P && m[1] === 'sylvie'));
    if (P) {
      f.querySelector('.r-portrait').innerHTML = this.I['p-' + m[1]] ? `<img src="${this.I['p-' + m[1]]}" alt="">` : '';
      f.querySelector('.r-portrait').style.setProperty('--c', P.couleur);
      f.querySelector('.r-nom b').textContent = P.nom; f.querySelector('.r-nom small').textContent = P.role;
      boite.style.setProperty('--c', P.couleur);
      if (this._dernier !== m[1]) { boite.classList.remove('entre'); void boite.offsetWidth; boite.classList.add('entre'); this._dernier = m[1]; }
    } else { this._dernier = null; }
    const texte = this.jeu.nomLocal(P ? m[2] : l), p = f.querySelector('.r-texte');
    // Texte qui s'écrit ; un toucher l'affiche d'un coup, le suivant passe à la réplique d'après.
    f.querySelector('.r-suite').classList.remove('vu');
    let fini = false; const finir = () => { fini = true; p.textContent = texte; };
    this._suivant = finir;
    if (this.passerTout) finir();
    for (let i = 1; i <= texte.length && !fini; i += 2) { p.textContent = texte.slice(0, i); await attendre(14); }
    finir();
    f.querySelector('.r-suite').classList.add('vu');
    if (this.passerTout) { await attendre(60); return; }
    await this.toucherOu(0, f.querySelector('.r-scene'));
  }

  // Attend un toucher (et/ou un délai, 0 = toucher seulement).
  toucherOu(ms, el) {
    return new Promise((r) => {
      let ok = false; const go = () => { if (ok) return; ok = true; el.removeEventListener('click', go); this._suivant = null; r(); };
      el.addEventListener('click', go); this._suivant = go;
      if (ms) setTimeout(go, ms);
    });
  }

  choisir(textes) {
    const z = this.fond.querySelector('.r-choix');
    this.fond.querySelector('.r-suite').classList.remove('vu');
    z.innerHTML = textes.map((t, i) => `<button data-i="${i}" style="--d:${i * 70}ms">${esc(t)}</button>`).join('');
    z.classList.add('vu');
    return new Promise((r) => z.querySelectorAll('button').forEach((b) => b.onclick = (ev) => {
      ev.stopPropagation(); b.classList.add('pris'); z.querySelectorAll('button').forEach((x) => (x.disabled = true));
      setTimeout(() => { z.classList.remove('vu'); z.innerHTML = ''; r(Number(b.dataset.i)); }, 260);
    }));
  }

  // Récapitulatif des effets visibles, en pastilles.
  async bilan(effets) {
    const E = this.H.textes.effets, puces = [];
    for (const [k, v] of effets) {
      const n = Number(v); if (!E[k] || (k !== 'appel' && !n)) continue;
      const s = n >= 0 ? '+' : '−', a = Math.abs(n);
      const val = k === 'argent' ? formatArgent(a) : k === 'reputation' ? String(a).replace('.', ',') : a;
      puces.push(`<span class="r-puce ${n < 0 ? 'neg' : ''}">${esc(E[k].replace('{v}', val).replace('{s}', s).replace('+' + val, (n < 0 ? '−' : '+') + val))}</span>`);
    }
    if (!puces.length) return;
    const z = this.fond.querySelector('.r-choix');
    z.innerHTML = `<div class="r-bilan">${puces.join('')}</div>`; z.classList.add('vu');
    await this.toucherOu(2600, this.fond.querySelector('.r-scene'));
  }
}
