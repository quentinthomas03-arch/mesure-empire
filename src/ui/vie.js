// 1.7 : écrans de la vie de la ville et de l'équipe (règles : src/logic/vie.js, contenu : data/vie.json).
import * as THREE from 'three';
import { formatArgent } from '../logic/regles.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const remplir = (s, v) => String(s).replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const insec = (s) => s.replace(/« /g, '«\u00a0').replace(/ ([»?!:;])/g, '\u00a0$1');
const enPhrase = (n) => n.replace(/^(La |Le |Les |L’|L')/, (x) => x.toLowerCase());
const auHasard = (L) => L[Math.floor(Math.random() * L.length)];
const COULEURS = ['#8d99ab', '#ff9f2e', '#ff3b3b'];

export const EcransVie = {
  portraitDe(modele) { const H = this.D.histoire.personnages, k = Object.keys(H).find((x) => H[x].modele === modele), g = ((this.D.reglages.gerants || {}).liste || []).find((x) => x.modele === modele), d = (this.D.reglages.direction || {}).modele === modele; return ['m-' + modele, k, g && 'g-' + g.id, d && 'direction'].filter(Boolean).map((x) => 'p-' + x).find((x) => this.I[x]) || 'client'; },
  // Une fenêtre simple : visage, texte, deux ou trois choix. Chaque choix renvoie { titre, texte, fete } à afficher, ou rien pour fermer.
  carteVie({ sur, titre, portrait, image, texte, choix, plusTard = true }) {
    const U = this.U.vie, M = this.modale, fermer = () => { M.classList.remove('vu'); this._vieOuverte = false; this.majBulles(); }; this._vieOuverte = true;
    M.innerHTML = `<div class="modale vie"><div class="vi-tete">${image || (portrait ? this.img(portrait, 'portrait') : '')}<div><small>${esc(sur)}</small><div class="m-titre">${esc(insec(titre))}</div></div></div><p class="vi-texte">${esc(insec(texte))}</p><div class="vi-choix${choix.length === 1 ? ' seul' : ''}">${choix.map((c, i) => `<button data-i="${i}" ${c.off ? 'disabled' : ''}><b>${esc(insec(c.texte))}</b>${c.sous ? `<small>${esc(c.sous)}</small>` : ''}</button>`).join('')}</div>${plusTard ? `<button class="vi-tard">${esc(U.plusTard)}</button>` : ''}</div>`;
    M.classList.add('vu'); const t = M.querySelector('.vi-tard'); if (t) t.onclick = () => { this._invitTard = Date.now() + 20 * 60000; fermer(); };
    M.querySelectorAll('.vi-choix [data-i]').forEach((b) => { b.onclick = () => { const r = choix[+b.dataset.i].f(); if (!r) return fermer(); this.suiteVie(r, fermer); }; });
  },
  suiteVie(r, fermer) {
    const M = this.modale, m = M.querySelector('.modale'); for (const s of ['.vi-choix', '.vi-tard']) { const x = m.querySelector(s); if (x) x.remove(); }
    m.querySelector('.vi-texte').innerHTML = `${r.titre ? `<b class="${r.rate ? 'vi-rate' : 'vi-bravo'}">${esc(insec(r.titre))}</b>` : ''}<span>${esc(insec(r.texte || ''))}</span>${(r.gains || []).filter(Boolean).map((g) => `<em${/^−/.test(g) ? ' class="neutre"' : ''}>${esc(g)}</em>`).join('')}`;
    const b = document.createElement('button'); b.className = 'b-jaune'; b.textContent = this.U.vie.continuer; b.onclick = () => { fermer(); if (r.puis) r.puis(); }; m.appendChild(b); if (r.fete) this.confettis(b);
  },
  // Un résultat seul, sans choix avant.
  resultatVie(tete, r) { this.carteVie({ ...tete, texte: '', choix: [], plusTard: false }); this.suiteVie(r, () => { this.modale.classList.remove('vu'); this._vieOuverte = false; this.majBulles(); }); if (r.fete) this.pluieDePieces(this.modale.querySelector('.b-jaune'), 10); },
  effetsVie(c) { return [c.argent ? `${c.argent > 0 ? '+' : '−'}${formatArgent(Math.abs(c.argent))} €` : '', c.moral ? `Moral +${c.moral}` : '', c.coeurs ? `+${c.coeurs} ♥` : ''].filter(Boolean).join(' · '); },

  ouvrirInvitation(x = this.jeu.invitation()) {
    if (!x) return this.majBulles(); if (this.ouvrirMonde(x) || this.ouvrirBureau(x)) return; const j = this.jeu, V = this.D.vie, U = this.U.vie;
    if (x.type === 'enquete') { if (j.e.enquete && j.e.enquete.etat === 'ouverte') return this.lancerEnquete(); j.ouvrirEnquete(); const c = j.casEnquete(); return this.carteVie({ sur: U.enquete.sur, titre: c.titre, portrait: 'p-fabre', texte: `« ${c.plainte} »`, choix: [{ texte: U.enquete.ouvrir, f: () => { setTimeout(() => this.lancerEnquete(), 60); } }] }); }
    if (x.type === 'drone') return this.inviterDrone(); if (x.type === 'medaille') return this.montrerMedaille();
    if (x.type === 'vie') return this.montrerVie(x);
    if (x.type === 'chantier') return this.montrerChantier(x);
    if (x.type === 'duel') return this.montrerDuel();
    const f = j.fete(); this.survoler(this.ville.projets.lieu('fete'), 1.6);
    this.carteVie({ sur: f.nom, titre: f.titre, portrait: 'p-fabre', texte: f.texte, choix: f.choix.map((c, i) => ({ texte: c.texte, sous: this.effetsVie(c), off: c.argent < 0 && j.e.argent < -c.argent, f: () => { const r = j.repondreFete(i); return { texte: r.reponse, gains: [this.effetsVie(r), r.meuble && remplir(U.fete.cadeau, { m: r.meuble.nom })], fete: true }; } })) });
  },

  // ---------- Équipe ----------
  montrerVie(x) {
    const j = this.jeu, U = this.U.vie.equipe, V = this.D.vie, t = j.e.equipe.find((y) => y.id === x.tech), R = j.reve(t), v = { p: t.prenom, c: formatArgent(R.cout) }, portrait = this.portraitDe(t.modele);
    if (x.sujet === 'confidence') return this.carteVie({ sur: U.sur.confidence, titre: t.prenom, portrait, texte: `« ${R.dit} »`, choix: U.confidence.map((c, i) => ({ texte: c, f: () => { j.repondreVie(x, i); return { texte: remplir(U.confidenceRep[i], v) }; } })) });
    if (x.sujet === 'reve') return this.carteVie({ sur: U.sur.reve, titre: t.prenom, portrait, texte: `« ${R.demande} »`, choix: U.reve.map((c, i) => ({ texte: remplir(c, v), sous: i ? '' : U.reveSous, off: i === 0 && j.e.argent < R.cout, f: () => { j.repondreVie(x, i); return i ? { texte: remplir(U.reveNon, v) } : { titre: R.nom, texte: R.oui, gains: [remplir(U.fidele, v)], fete: true }; } })) });
    const y = j.e.equipe.find((z) => z.id === t.duo.avec), q = { ...v, q: y.prenom, t: V.rivalites[(t.prenom.length + y.prenom.length) % V.rivalites.length] };
    this.carteVie({ sur: U.sur.rivaux, titre: `${t.prenom} et ${y.prenom}`, portrait, texte: remplir(U.rivaux, q), choix: U.rivauxChoix.map((c, i) => ({ texte: c, f: () => { const r = j.repondreVie(x, i); return { texte: r.separes ? U.rivauxRep.separes : r.ok ? U.rivauxRep.ok : U.rivauxRep.non, rate: !r.ok, fete: r.ok }; } })) });
  },
  // Ligne « vie » sous un technicien, dans l'écran L'équipe.
  ligneVie(t) {
    if (t.joueur || t.interim || !this.jeu.vieActive()) return ''; const U = this.U.vie.equipe, L = [], y = t.duo && this.jeu.e.equipe.find((z) => z.id === t.duo.avec);
    if (t.fidele) L.push(`<span class="vi-puce or">♥ ${esc(U.fideleCourt)}</span>`); else if (t.confie) L.push(`<span class="vi-puce">${esc(remplir(U.reveLigne, { r: this.jeu.reve(t).nom.toLowerCase() }))}</span>`);
    if (y) L.push(`<span class="vi-puce ${t.duo.type === 'rival' ? 'rouge' : ''}">${esc(remplir(t.duo.type === 'rival' ? U.rival : U.ami, { q: y.prenom }))}</span>`); return L.length ? `<div class="ligne-diplomes">${L.join('')}</div>` : '';
  },
  texteSouvenir(s) {
    const U = this.U.vie.album.types, V = this.D.vie, v = { ...s.vars }, R = V.reves.find((r) => r.id === v.r), P = V.projets.find((p) => p.id === v.b), F = V.fetes.find((f) => f.id === v.f);
    if (s.type === 'confidence' && R) v.r = R.nom.toLowerCase(); if (s.type === 'reve' && R) return remplir(U.reve, { p: v.p, r: R.nom.toLowerCase(), t: R.oui }); if (P) { v.b = P.nom; v.t = P.fin; } if (F) { v.f = F.nom; v.t = (F.choix[v.i] || {}).reponse || ''; } if (s.type === 'amis') v.t = V.amities[v.k] || ''; if (s.type === 'respect') v.t = V.sylvie.respect; return remplir(U[s.type] || '', v);
  },
  ouvrirSouvenirs() {
    const L = [...(this.jeu.e.souvenirs || [])].reverse(), U = this.U.vie.album, corps = document.createElement('div');
    corps.innerHTML = L.length ? `<div class="album-vie">${L.map((s) => `<div class="av ${s.type}">${s.m ? this.img(this.portraitDe(s.m), 'portrait') : `<i>${{ chantier: '★', fete: '✦', respect: '♥', mascotte: '♥', alerte: '!', finale: '★' }[s.type] || '•'}</i>`}<div><p>${esc(insec(this.texteSouvenir(s)))}</p><small>${esc(new Date(s.le).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }))}${s.v ? ' · ' + esc(s.v) : ''}</small></div></div>`).join('')}</div>` : `<p class="texte">${esc(U.vide)}</p>`;
    this.ouvrirFeuille({ icone: 'livre', titre: U.titre, sousTitre: esc(remplir(U.n, { n: L.length })), corps });
  },

  // ---------- Grand chantier ----------
  montrerChantier(x) {
    const j = this.jeu, V = this.D.vie, U = this.U.vie.chantier, C = j.e.chantierVille; this.survoler(this.ville.projets.lieu('projet'), 1.4);
    if (x.sujet === 'projet') return this.carteVie({ sur: U.sur, titre: U.projet, portrait: 'p-fabre', texte: U.projetTexte, choix: V.projets.map((p) => ({ texte: p.nom, sous: p.texte, f: () => { j.choisirProjet(p.id); setTimeout(() => this.montrerChantier({ sujet: 'phase' }), 60); } })) });
    const F = V.phases[C.phase], cout = j.coutPhase(C.phase), P = V.projets.find((p) => p.id === C.projet);
    this.carteVie({ sur: P.nom, titre: F.nom, portrait: 'p-fabre', texte: F.texte, choix: [{ texte: F.soigner, sous: remplir(U.soigner, { c: formatArgent(cout) }), off: j.e.argent < cout, f: () => { j.choisirPhase(true); } }, { texte: F.vite, sous: U.vite, f: () => { j.choisirPhase(false); } }] });
  },
  feterChantier() {
    const j = this.jeu, C = j.e.chantierVille; if (!C || !C.fete) return false; C.fete = false; const K = this.D.reglages.vie.chantier, U = this.U.vie.chantier, P = this.D.vie.projets.find((p) => p.id === C.projet); this._annonce = true;
    this.survoler(this.ville.projets.lieu('projet'), 1.7); setTimeout(() => { this.ville.eclat(this.ville.projets.lieu('projet'), 6, true); this.confettis(); this.banniere(U.inaug + ' ' + '★'.repeat(C.qualite), P.nom, `${P.fin} ${remplir(U.gain, { p: formatArgent(K.prime[C.qualite]), c: K.coeurs[C.qualite] })}`, () => { this._annonce = false; }); }, 900); return true;
  },

  // ---------- Duel ----------
  montrerDuel() {
    const j = this.jeu, U = this.U.vie.duel, S = this.D.vie.sylvie, K = this.D.reglages.vie.duel, D = j.e.duel || {};
    if (D.etat === 'fini') { const r = j.finirDuel(); return this.resultatVie({ sur: U.sur, titre: 'Sylvie', portrait: 'p-sylvie' }, { titre: r.gagne ? U.gagne : U.perdu, rate: !r.gagne, fete: r.gagne, texte: `« ${r.gagne && r.victoires === K.respect ? S.respect : auHasard(r.gagne ? S.gagne : S.perdu)} »`, gains: [`${U.toi} ${r.toi}, ${U.elle} ${r.elle} (${U.stats[D.stat]})`, r.gain ? remplir(U.gain, { p: formatArgent(r.gain) }) : '', remplir(U.score, { v: r.victoires, d: r.defaites })] }); }
    this.carteVie({ sur: U.sur, titre: 'Sylvie', portrait: 'p-sylvie', texte: remplir(U.texte, { q: auHasard((D.victoires || 0) >= K.respect ? S.defiRespect : S.defi), s: U.stats[j.typeDuel()], n: j.cibleDuel() }), choix: K.mises.map((m, i) => ({ texte: m ? remplir(U.mises[1], { m: formatArgent(m) }) : U.mises[0], sous: remplir(U.siGagne, { p: formatArgent(m * 2 + K.prime) }), off: j.e.argent < m, f: () => { j.lancerDuel(m); } })) });
  },
  // Cartes de l'écran Objectifs : duel et chantier en cours.
  vueVie() {
    const j = this.jeu, U = this.U.vie; if (!j.vieActive()) return ''; let h = ''; const D = j.e.duel, C = j.e.chantierVille;
    if (D && D.etat === 'cours') { const d = j.etatDuel(), m = Math.max(d.cible, d.toi, 1); h += `<div class="carte-vie"><b>${esc(U.duel.carte)} · ${esc(U.duel.stats[d.stat])}</b>${[[U.duel.toi, d.toi, '#2F7DF6'], [U.duel.elle, d.elle, '#E3B23C']].map(([n, v, c]) => `<div class="cv-ligne"><span>${esc(n)}</span><div class="barre"><i style="width:${Math.round(v / m * 100)}%;background:${c}"></i></div><strong>${v}</strong></div>`).join('')}<small>${esc(remplir(U.duel.reste, { t: this.quandReel(d.resteS) }))}</small></div>`; }
    if (C) { const P = this.D.vie.projets.find((p) => p.id === C.projet); h += `<div class="carte-vie"><b>${esc(P.nom)} <span class="etoiles">${'★'.repeat(C.qualite)}</span></b>${C.etat === 'travaux' ? `<div class="barre"><i style="width:${Math.round((C.phase + C.faites / C.n) / 3 * 100)}%"></i></div>` : ''}<small>${esc(C.etat === 'fini' ? U.chantier.fini : C.etat === 'choix' ? U.chantier.pret : `${this.D.vie.phases[C.phase].nom} · ${remplir(U.chantier.travaux, { f: C.faites, n: C.n })}`)}</small></div>`; }
    return h;
  },

  // ---------- Enquête : la ville devient le plateau de jeu ----------
  async lancerEnquete() {
    const j = this.jeu, E = j.enqueteC(), defi = !!j._defiActif, K = this.D.reglages.vie.enquete, U = this.U.vie.enquete, V = this.D.vie, cas = j.casEnquete(); if (!E || E.etat !== 'ouverte' || this._enquete) return;
    const P3 = await import('../scene/projets.js'), M = this.moteur, avant = { cible: M.cible.clone(), zoom: M.zoom }; this.fermerFeuille && this.feuille.classList.contains('ouverte') && this.fermerFeuille(); this.gerard.classList.add('cache');
    const Q = this._enquete = { g: new THREE.Group(), els: [] }; this.ville.groupe.add(Q.g); this.racine.classList.add('en-enquete'); this.ancres.classList.add('cachees');
    const div = (c, h = '') => { const e = document.createElement(c.startsWith('b:') ? 'button' : 'div'); e.className = c.replace('b:', ''); e.innerHTML = h; this.racine.appendChild(e); Q.els.push(e); return e; };
    const haut = div('enq-haut'), bas = div('enq-bas'), pts = V.points.map((p, i) => { const e = div('b:enq-point', '+'); e.setAttribute('aria-label', U.reste); return { e, i, v: new THREE.Vector3(p[0], 0.3, p[1]) }; });
    const sus = cas.suspects.map((s) => { const b = this.ville.batiments.get(s.id), e = div('b:enq-suspect', `<span>${esc(j.nomSuspect(s.id))}</span>`); return { e, id: s.id, v: b ? b.ancre.clone() : new THREE.Vector3(...j.lieuSuspect(s.id).flatMap((x, i) => i ? [8, x] : [x])) }; });
    // Cadrage : tous les suspects et tous les points doivent tenir entre les deux bandeaux.
    const tous = [...pts, ...sus].map((x) => x.v), y0 = 150, y1 = innerHeight - 250; let z = 1.3, c = new THREE.Vector3(2, 0, 2);
    for (; z > 0.3; z -= 0.01) { M.zoom = z; M.cible.copy(c); M.majCamera(); let L = tous.map((v) => M.versEcran(v, {})), b = [Math.min(...L.map((p) => p.x)), Math.max(...L.map((p) => p.x)), Math.min(...L.map((p) => p.y)), Math.max(...L.map((p) => p.y))]; M.cible.copy(avant.cible); M.zoom = avant.zoom; M.majCamera(); if (b[1] - b[0] < innerWidth - 44 && b[3] - b[2] < y1 - y0) { const o = this.cibleQuiMontre(c, innerWidth / 2 + (innerWidth / 2 - (b[0] + b[1]) / 2) , innerHeight / 2 + ((y0 + y1) / 2 - (b[2] + b[3]) / 2), z); c = o; break; } }
    this.ctrl.viser(c, z);
    const cone = (k, anime) => { const p = V.points[k.i], m = P3.construireCone(k.vent, K.demiAngle, k.n === 2 ? K.pres : 48, k.n ? COULEURS[k.n] : '#3fae6a'); m.position.set(p[0], 0.4, p[1]); const o = P3.construireCapteur(); o.position.set(p[0], 0.12, p[1]); o.scale.setScalar(2.6); Q.g.add(m, o); if (anime) { m.scale.setScalar(0.01); const t0 = performance.now(), f = () => { const u = Math.min(1, (performance.now() - t0) / 650), s = 1 - (1 - u) ** 3; m.scale.setScalar(s || 0.01); if (u < 1 && this._enquete === Q) requestAnimationFrame(f); }; f(); } };
    for (const k of E.capteurs) cone(k, false);
    let vise = null;
    const dirEcran = (a) => { const o = M.versEcran(new THREE.Vector3(0, 0, 0), {}), p = M.versEcran(new THREE.Vector3(Math.cos(a) * 10, 0, Math.sin(a) * 10), {}); return Math.atan2(p.y - o.y, p.x - o.x) * 180 / Math.PI; };
    const maj = (dernier) => {
      const reste = K.capteurs - E.capteurs.length, R = j.suspectsRestants();
      haut.innerHTML = `<div><small>${esc(U.sur)}</small><b>${esc(cas.titre)}</b></div>${reste ? `<div class="enq-vent"><i style="transform:rotate(${dirEcran(j.ventEnquete())}deg)">➤</i><span>${esc(U.vent)}</span></div>` : ''}<button class="fermer" aria-label="${esc(U.quitter)}">✕</button>`; haut.querySelector('.fermer').onclick = () => { this._invitTard = Date.now() + 20 * 60000; fin(); };
      pts.forEach((p) => { p.e.style.display = !reste || vise || E.capteurs.some((k) => k.i === p.i) ? 'none' : ''; }); sus.forEach((s) => { s.e.classList.toggle('exclu', !R.includes(s.id)); s.e.classList.toggle('vise', vise === s.id); s.e.classList.toggle('pret', R.length === 1 && R[0] === s.id); });
      const nom = vise && j.nomSuspect(vise); bas.innerHTML = vise ? `<b>${esc(insec(remplir(U.accuser, { nom: enPhrase(nom) })))}</b><div class="enq-deux"><button class="douter">${esc(U.non)}</button><button class="oui">${esc(insec(U.oui))}</button></div>`
        : `<b class="l${dernier ? dernier.n : ''}">${esc(insec(dernier ? U.lectures[dernier.n] : reste ? U.regle : U.choisir))}</b><small>${esc(reste ? `${remplir(reste > 1 ? U.reste : U.resteUn, { n: reste })}, ${U.ouChoisir}` : U.accuserQui)}</small>`;
      if (vise) { bas.querySelector('.douter').onclick = () => { vise = null; maj(); }; bas.querySelector('.oui').onclick = () => { const r = j.accuser(vise); fin(); if (defi) this.resultatEnqueteDefi(r, cas); else this.resultatEnquete(r, cas); }; }
    };
    pts.forEach((p) => { p.e.onclick = () => { const k = j.poserCapteur(p.i); if (!k) return; cone(k, true); setTimeout(() => { if (this._enquete === Q) maj(k); }, 350); p.e.style.display = 'none'; }; });
    sus.forEach((s) => { s.e.onclick = () => { vise = s.id; maj(); }; });
    Q.placer = () => { for (const x of [...pts, ...sus]) { const p = M.versEcran(x.v, {}), d = x.id ? (x.l ||= x.e.offsetWidth / 2) : 0; if (x.id && Q.dy) p.y += Q.dy[x.id] || 0; const X = x.id ? Math.max(d + 6, Math.min(innerWidth - d - 6, p.x)) : p.x; x.e.style.transform = `translate(${X}px, ${p.y}px) translate(-50%, -50%)`; } };
    // Étiquettes : décalées pour ne couvrir ni un emplacement ni une autre étiquette.
    const ranger = () => { const pris = pts.map((p) => { const q = M.versEcran(p.v, {}); return [q.x - 17, q.x + 17, q.y - 17, q.y + 17]; }); Q.dy = {}; for (const s of sus) { const q = M.versEcran(s.v, {}), l = s.e.offsetWidth / 2, x = Math.max(l + 6, Math.min(innerWidth - l - 6, q.x)); let best = 0, bo = 1e9; for (const d of [0, -14, -28, 14, -42, -56, 28, -70, -84]) { const y = q.y + d, r = [x - l, x + l, y - 17, y + 17], o = pris.reduce((a, b) => a + Math.max(0, Math.min(r[1], b[1]) - Math.max(r[0], b[0])) * Math.max(0, Math.min(r[3], b[3]) - Math.max(r[2], b[2])), 0) + Math.abs(d) * 0.5; if (o < bo) { bo = o; best = d; } } Q.dy[s.id] = best; pris.push([x - l, x + l, q.y + best - 17, q.y + best + 17]); } };
    setTimeout(() => { if (this._enquete === Q) ranger(); }, 900);
    const fin = () => { this._enquete = null; j._defiActif = false; this.racine.classList.remove('en-enquete'); this.ancres.classList.remove('cachees'); Q.els.forEach((e) => e.remove()); Q.g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); Q.g.removeFromParent(); this.ctrl.viser(avant.cible, avant.zoom); this.majBulles(); };
    Q.fermer = fin; Q.toucher = (x, y) => { const q = this.plusProche([...pts, ...sus].filter((k) => k.e.style.display !== 'none'), x, y, 46); if (q) q.e.click(); };
    maj(); Q.placer();
  },
  resultatEnquete(r, cas) {
    const j = this.jeu, U = this.U.vie.enquete, cause = cas.suspects.find((s) => s.id === r.coupable).cause, nom = j.nomSuspect(r.coupable);
    this.resultatVie({ sur: U.sur, titre: cas.titre, portrait: 'p-fabre' }, { titre: r.ok ? U.bravo : U.rate, rate: !r.ok, fete: r.ok, texte: (r.ok ? `${nom}. ` : remplir(U.rateTexte, { a: enPhrase(j.nomSuspect(r.accuse)), c: enPhrase(nom) }) + ' ') + cause, gains: r.ok ? [`${remplir(U.gain, { p: formatArgent(r.prime) })} · +${r.coeurs} ♥`, r.reste ? remplir(r.reste > 1 ? U.ecos : U.eco, { n: r.reste }) : '', r.serie > 1 ? remplir(U.serie, { n: r.serie }) : ''] : [] });
  }
};
