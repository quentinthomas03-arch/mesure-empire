// Plus rien à faire défiler : un contenu trop haut est découpé en pages, entre deux cartes, jamais au milieu.
// Flèches, glissé du doigt, molette et clavier tournent les pages ; le titre au centre ouvre le sommaire.
const PLEIN = /^(BUTTON|IMG|SVG|CANVAS|P|H1|H2|H3|H4|H5|LI|TR|INPUT|SELECT|TEXTAREA|LABEL|DETAILS|FIGURE)$/i;

const cleRubrique = (t) => t.replace(/[\d/.,\s]+/g, ' ').trim(); // « Candidats 1/4 places » et « 2/4 » : la même

export class Pages {
  constructor(vue, long, barre, textes) {
    Object.assign(this, { vue, long, barre, T: textes, n: 0, coupes: [[0, 0]] });
    barre.innerHTML = `<button class="pg-av" aria-label="${textes.avant}">‹</button><button class="pg-titre"></button><button class="pg-ap" aria-label="${textes.apres}">›</button>`;
    [this.av, this.titre, this.ap] = barre.children; this.av.onclick = () => this.aller(this.n - 1); this.ap.onclick = () => this.aller(this.n + 1); this.titre.onclick = () => this.sommaire();
    const plus = () => { if (!this._r) this._r = requestAnimationFrame(() => { this._r = 0; this.calculer(); }); };
    this.ro = new ResizeObserver(plus); this.ro.observe(long); this.ro.observe(vue.parentElement); this.mo = new MutationObserver(plus); this.mo.observe(long, { childList: true, subtree: true });
    vue.addEventListener('scroll', () => { vue.scrollTop = 0; }); // un champ ou un lien interne ne doit pas décaler la page
    long.addEventListener('click', (e) => { if (e.target.closest('[data-tab], .segment button, .onglets button')) { this.n = 0; this.vu = false; this.fermerSommaire(); plus(); } });
    vue.addEventListener('pointerdown', (e) => { this.p0 = this.coupes.length > 1 && !e.target.closest('input, canvas, .ga-grille') ? { x: e.clientX, y: e.clientY } : null; });
    vue.addEventListener('pointerup', (e) => {
      const p = this.p0; this.p0 = null; if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y, a = Math.abs(dx), b = Math.abs(dy); if (Math.max(a, b) < 38) return;
      this.bloque = performance.now() + 80; this.aller(this.n + ((a > b ? dx : dy) < 0 ? 1 : -1));
    });
    vue.addEventListener('click', (e) => { if (performance.now() < (this.bloque || 0)) { e.stopPropagation(); e.preventDefault(); } }, true);
    vue.addEventListener('wheel', (e) => { if (this.coupes.length < 2) return; e.preventDefault(); const t = performance.now(); if (Math.abs(e.deltaY) < 4 || t < (this.roue || 0)) return; this.roue = t + 320; this.aller(this.n + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });
    this.calculer(); this.fin = setTimeout(plus, 760); // une fois l'animation d'arrivée finie
  }
  detruire() { this.ro.disconnect(); this.mo.disconnect(); clearTimeout(this.fin); cancelAnimationFrame(this._r); }

  // Les morceaux qu'on ne coupe pas, avec leur haut et leur bas dans le contenu.
  morceaux(H) {
    const y0 = this.long.getBoundingClientRect().top, L = [];
    const voir = (el) => {
      const r = el.getBoundingClientRect(); if (r.height < 1) return; const s = getComputedStyle(el); if (s.position === 'absolute' || s.position === 'fixed') return;
      const carte = PLEIN.test(el.tagName) || !el.children.length || /flex/.test(s.display) || s.boxShadow !== 'none' || !/rgba\(0, 0, 0, 0\)|transparent/.test(s.backgroundColor) || s.backgroundImage !== 'none' || parseFloat(s.borderTopWidth) > 0;
      if (carte && (r.height <= H || !el.children.length)) L.push({ h: r.top - y0, b: r.bottom - y0, titre: /^H[1-5]$/.test(el.tagName) ? el.textContent.trim() : '' });
      else for (const c of el.children) voir(c);
    };
    for (const c of this.long.children) voir(c); return L.sort((a, b) => a.h - b.h);
  }
  // Les onglets restent en haut quand on tourne la page.
  onglets() { const o = this.long.querySelector('.segment'), y = this.long.getBoundingClientRect().top, a = o && o.getBoundingClientRect(); this.long.classList.toggle('pg-onglets', !!(o && a.top - y < 14)); return this.tete = o && a.top - y < 14 ? { h: a.bottom - y + 8 } : null; }
  calculer() {
    if (!this.vue.isConnected) return this.detruire();
    // On reste sur la même rubrique quand le contenu change (une embauche ajoute une ligne plus haut : la page 2 n'est plus la même).
    const ici = this.noms && this.noms[this.n], garde = ici && ici.n ? { cle: cleRubrique(ici.n), k: this.n - ici.deb } : null;
    const V = this.vue, L = this.long, b = this.barre; L.style.zoom = ''; L.style.setProperty('--pg-y', '0px'); b.classList.add('cache');
    // Un tout petit dépassement : on resserre un peu plutôt que d'ouvrir une page presque vide.
    let total = L.offsetHeight, H = V.clientHeight; if (total > H + 1 && H / total >= 0.9) { L.style.zoom = Math.floor(H / total * 98) / 100; total = L.getBoundingClientRect().height; }
    if (total <= H + 2) { this.coupes = [[0, total]]; this.noms = []; this.n = 0; V.classList.remove('pages'); this.montrer(); return; }
    b.classList.remove('cache'); V.classList.add('pages'); H = V.clientHeight;
    // On resserre légèrement si cela évite une page ; beaucoup de contenu : on range par rubrique, avec un sommaire.
    let R = null; for (const z of [1, 0.95, 0.9]) { L.style.zoom = z === 1 ? '' : z; const q = this.decouper(H, false); if (!R || q.C.length < R.C.length) R = { ...q, z }; if (R.C.length === 1) break; }
    L.style.zoom = R.z === 1 ? '' : R.z; const T = R.M.filter((m) => m.titre), par = R.C.length > 3 && T.length > 2; if (par) R = this.decouper(H, true);
    const C = R.C; let nom = '', deb = 0; this.rubriques = par; this.sections = []; this.noms = C.map(([d, f], k) => { const t = R.M.filter((m) => m.titre && m.h >= d - 1 && m.h < f - 1); for (const x of t) this.sections.push([x.titre, k]); const n = t.length ? t[0].titre : nom; if (t.length) { nom = t[t.length - 1].titre; deb = k; } return { n, deb }; });
    if (par && this.sections[0][1] > 0) this.sections.unshift([this.T.debut, 0]);
    this.coupes = C; if (garde) { const L2 = this.noms.map((x, k) => [x, k]).filter(([x]) => cleRubrique(x.n) === garde.cle); if (L2.length) this.n = L2[Math.min(garde.k, L2.length - 1)][1]; } this.n = Math.min(this.n, C.length - 1); const ouvert = !!this.som; if (ouvert) this.fermerSommaire(); else this.montrer(); if (par && (ouvert || !this.vu)) this.sommaire(); this.vu = true;
  }
  decouper(H, par) {
    const tete = this.onglets(), M = this.morceaux(H).filter((m) => !tete || m.h >= tete.h - 10), C = [], total = this.long.getBoundingClientRect().height;
    M.forEach((m, i) => { if (m.titre && M[i + 1]) m.b = Math.max(m.b, Math.min(m.h + H, M[i + 1].b)); }); // un titre reste avec ce qu'il annonce
    if (tete) H -= tete.h + 4; for (let d = tete ? tete.h - 8 : 0, k = 0; d < total - 4 && k < 60; k++) {
      let f = Math.min(total, d + H); if (par) { // une rubrique par page, sauf si la suivante tient en entier dessous : pas de page presque vide
        const T = M.filter((m) => m.titre && m.h > d + 30 && m.h < f - 1), i = T.findIndex((t, q) => { const s = M.find((m) => m.titre && m.h > t.h + 1); return (s ? s.h : total) > d + H; }); if (i >= 0) f = T[i].h; }
      if (f < total - 2) for (let bouge = true; bouge;) { bouge = false; for (const m of M) if (m.h < f - 1 && m.b > f + 1 && m.h > d + 1) { f = m.h; bouge = true; } }
      C.push([d, f]); const s = M.find((m) => m.h >= f - 1); d = f >= total - 2 || !s ? total : s.h;
    }
    return { C, M };
  }
  montrer() {
    const [d, f] = this.coupes[this.n], N = this.coupes.length; const t = N > 1 && this.tete, y = t ? d - t.h - 2 : d; const z = parseFloat(this.long.style.zoom) || 1; this.long.style.transform = N > 1 ? `translateY(${-y / z}px)` : ''; this.long.style.setProperty('--pg-y', (t ? y / z : 0) + 'px'); this.vue.style.clipPath = N > 1 ? `inset(0 0 ${Math.max(0, this.vue.clientHeight - (f - y))}px 0)` : '';
    this.barre.dataset.n = N; if (N < 2) return; this.av.disabled = !this.n; this.ap.disabled = this.n === N - 1; const s = this.sections.length > 2, { n: titre, deb } = this.noms[this.n] || {}, suite = this.rubriques ? this.noms.filter((x) => x.deb === deb).length : N;
    this.titre.classList.toggle('somm', s); this.titre.innerHTML = ''; const nom = document.createElement('b'); nom.textContent = titre || ''; const no = document.createElement('small'); no.textContent = this.rubriques ? (suite > 1 ? `${this.n - deb + 1} / ${suite}` : this.T.sommaire) : `${this.n + 1} / ${N}`; if (nom.textContent) this.titre.append(nom); this.titre.append(no);
  }
  aller(k) {
    this.fermerSommaire(); k = Math.max(0, Math.min(this.coupes.length - 1, k)); if (k === this.n) return; const s = k > this.n ? 1 : -1; this.n = k; this.montrer();
    if (this.vue.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) this.vue.animate([{ transform: `translateX(${s * 26}px)`, opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 170, easing: 'ease-out' });
  }
  ailleurs(el) { if (this.coupes.length < 2 || !this.long.contains(el)) return false; const y = el.getBoundingClientRect().top - this.long.getBoundingClientRect().top; return y >= this.coupes[this.n][1] - 2; }
  // Ouvre la page qui contient cet élément.
  vers(el) { this.vu = true; this.fermerSommaire(); const y = el.getBoundingClientRect().top - this.long.getBoundingClientRect().top, k = this.coupes.findIndex(([d, f]) => y >= d - 2 && y < f); if (k >= 0) this.aller(k); }
  sommaire() {
    if (this.som) return this.fermerSommaire(); if (this.sections.length < 3) return; const s = this.som = document.createElement('div'); s.className = 'pg-sommaire';
    for (const [t, k] of this.sections) { const b = document.createElement('button'); b.textContent = t; b.classList.toggle('choisi', k === this.n); b.onclick = () => { this.fermerSommaire(); this.aller(k); }; s.appendChild(b); } s.style.top = (this.tete ? this.tete.h : 0) + 'px'; this.vue.style.clipPath = ''; this.vue.appendChild(s);
  }
  fermerSommaire() { if (this.som) { this.som.remove(); this.som = null; this.montrer(); } }
}

// Une fenêtre un peu trop haute pour l'écran est réduite pour tenir d'un seul regard.
export function ajusterFenetre(fond) {
  const m = fond.querySelector('.modale'); if (!m) return; for (const i of m.querySelectorAll('img')) if (!i.complete && !i.dataset.mes) { i.dataset.mes = 1; i.addEventListener('load', () => ajusterFenetre(fond), { once: true }); } m.style.zoom = ''; const H = fond.clientHeight * 0.965, h = m.scrollHeight + 2; m.style.maxHeight = 'none';
  if (h > H) { const z = Math.max(0.74, H / h); m.style.zoom = z; if (h * z > H + 2) { m.style.maxHeight = H / z + 'px'; m.style.overflowY = 'auto'; } }
}

// À la souris, la molette fait avancer les bandes de vignettes (garage, décoration).
addEventListener('wheel', (e) => { const b = e.target.closest && e.target.closest('.ga-grille, .de-liste, .de-themes'); if (b && b.scrollWidth > b.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { b.scrollLeft += e.deltaY; e.preventDefault(); e.stopPropagation(); } }, { passive: false, capture: true });
