// 1.16 : le son. Tout est fabriqué par le téléphone (aucun fichier à télécharger) : petits bruits de l'interface et
// ambiance de la ville selon l'heure, la saison, la météo et la distance de la caméra.
// Rien ne démarre avant un premier toucher (règle des navigateurs). « ambient » : le bouton silence de l'iPhone coupe
// le jeu, et la musique de l'utilisateur continue.
const NIVEAUX = { coupe: 0, doux: 0.4, normal: 0.85 };
const lire = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, garder = (k, v) => { try { localStorage.setItem(k, v); } catch { /* stockage bloqué */ } };
const DO = 523.25, note = (n) => DO * 2 ** (n / 12);

export class Son {
  constructor() { this.niveau = NIVEAUX[lire('me-son', 'doux')] === undefined ? 'doux' : lire('me-son', 'doux'); this.ville = lire('me-son-ville', '1') === '1'; this.dernier = {}; this.lits = {}; this.t = 0; this.prochain = {}; }

  // ---------- Mise en route ----------
  ecouter() {
    const reveil = () => { if (this.niveau === 'coupe' || document.hidden) return; if (!this.c) this.demarrer(); if (this.c && this.c.state !== 'running') this.c.resume().catch(() => {}); };
    for (const e of ['pointerup', 'touchend', 'keydown']) addEventListener(e, reveil, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (this.c && document.hidden) this.c.suspend().catch(() => {}); else if (this.c && this.niveau !== 'coupe') this.c.resume().catch(() => {}); });
    document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button, .carre, .bulle, .carte-rub'); if (b && !b.disabled) this.jouer('clic'); }, true);
  }
  demarrer(contexte) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* pas géré */ }
    const K = window.AudioContext || window.webkitAudioContext; if (!contexte && !K) return;
    const c = this.c = contexte || new K({ latencyHint: 'interactive' });
    this.sortie = c.createDynamicsCompressor(); this.sortie.threshold.value = -14; this.sortie.ratio.value = 6; this.maitre = c.createGain(); this.maitre.gain.value = NIVEAUX[this.niveau]; this.sortie.connect(this.maitre).connect(c.destination);
    // Sous 90 Hz un haut-parleur de téléphone ne rend rien : on l'enlève, sinon ces graves inaudibles étouffent le reste.
    const passeHaut = (hz) => { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hz; f.connect(this.sortie); return f; };
    this.effets = c.createGain(); this.effets.gain.value = 2.1; this.effets.connect(passeHaut(90));
    // L'ambiance passe par un filtre : dehors tout s'entend, à l'intérieur la ville est étouffée.
    this.murs = c.createBiquadFilter(); this.murs.type = 'lowpass'; this.murs.frequency.value = 12000; this.fond = c.createGain(); this.fond.gain.value = 0; this.murs.connect(this.fond).connect(passeHaut(150));
    // Bruit rose, bouclé sans raccord audible.
    const n = Math.floor(c.sampleRate * 3), B = c.createBuffer(1, n, c.sampleRate), d = B.getChannelData(0); let a = 0, b = 0, e = 0;
    for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = 0.997 * a + w * 0.03; b = 0.96 * b + w * 0.1; e = 0.6 * e + w * 0.25; d[i] = (a * 2.2 + b + e) * 0.5; }
    const f = Math.floor(c.sampleRate * 0.2); for (let i = 0; i < f; i++) { const k = i / f; d[i] = d[i] * Math.sqrt(k) + d[n - f + i] * Math.sqrt(1 - k); }
    this.bruit = B; this.finBoucle = (n - f) / c.sampleRate;
    this.lit('rumeur', 'bandpass', 330, 0.5); this.lit('pluie', 'highpass', 1700, 0.4); this.lit('vent', 'bandpass', 420, 0.9); this.lit('moteur', 'bandpass', 210, 2.2);
  }
  lit(nom, type, hz, q) {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.bruit; s.loop = true; s.loopEnd = this.finBoucle; f.type = type; f.frequency.value = hz; f.Q.value = q; g.gain.value = 0;
    s.connect(f).connect(g).connect(this.murs); s.start(0, Math.random()); this.lits[nom] = { g, f };
  }

  // ---------- Réglages ----------
  regler(niveau) { this.niveau = niveau; garder('me-son', niveau); if (niveau !== 'coupe' && !this.c) this.demarrer(); if (!this.c) return; this.maitre.gain.setTargetAtTime(NIVEAUX[niveau], this.c.currentTime, 0.05); if (niveau === 'coupe') setTimeout(() => this.niveau === 'coupe' && this.c.suspend().catch(() => {}), 300); else this.c.resume().catch(() => {}); }
  reglerVille(oui) { this.ville = oui; garder('me-son-ville', oui ? '1' : '0'); }

  // ---------- Briques ----------
  ton(hz, { t = 0, d = 0.18, v = 0.2, type = 'sine', vers = 0, attaque = 0.006, sortie = this.effets } = {}) {
    const c = this.c, o = c.createOscillator(), g = c.createGain(), a = c.currentTime + t; o.type = type; o.frequency.setValueAtTime(hz, a); if (vers) o.frequency.exponentialRampToValueAtTime(vers, a + d);
    g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(v, a + attaque); g.gain.exponentialRampToValueAtTime(0.0001, a + d); o.connect(g).connect(sortie); o.start(a); o.stop(a + d + 0.03);
  }
  souffle({ t = 0, d = 0.12, v = 0.2, type = 'bandpass', hz = 1500, vers = 0, q = 1, attaque = 0.004, sortie = this.effets } = {}) {
    const c = this.c, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), a = c.currentTime + t; s.buffer = this.bruit; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(hz, a); if (vers) f.frequency.exponentialRampToValueAtTime(vers, a + d);
    g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(v, a + attaque); g.gain.exponentialRampToValueAtTime(0.0001, a + d); s.connect(f).connect(g).connect(sortie); s.start(a, Math.random() * 2); s.stop(a + d + 0.03);
  }
  cloche(n, t, v = 0.16, d = 0.5) { this.ton(note(n), { t, d, v }); this.ton(note(n) * 2, { t, d: d * 0.6, v: v * 0.35 }); this.ton(note(n) * 3.01, { t, d: d * 0.25, v: v * 0.15 }); }

  // Un effet par son nom ; le même ne se répète pas en rafale.
  jouer(nom, ecart = 0) {
    if (!this.c || this.c.state === 'suspended' || this.niveau === 'coupe' || !EFFETS[nom]) return false;
    const [f, min] = EFFETS[nom], a = this.c.currentTime; if (a - (this.dernier[nom] ?? -9) < Math.max(min, ecart)) return false; this.dernier[nom] = a; f(this); return true;
  }

  // ---------- Ambiance ----------
  // m : { nuit 0..1, saison, meteo, zoom, dedans, feuille, camionnette 0..1, chantier 0..1 }
  animer(dt, lireMonde) {
    if (!this.c || this.c.state !== 'running') return; this.t += dt; if (this.t < 0.25) return; const pas = this.t; this.t = 0;
    const m = lireMonde(), c = this.c, a = c.currentTime, doux = (p, v, k = 0.6) => p.setTargetAtTime(v, a, k), L = this.lits;
    doux(this.fond.gain, this.ville ? (m.feuille ? 0.45 : 1) * (m.dedans ? 0.6 : 1) : 0, 0.4); doux(this.murs.frequency, m.dedans ? 650 : 12000, 0.3); if (!this.ville) return;
    const eau = m.meteo === 'pluie' ? 1 : m.meteo === 'orage' ? 1.3 : 0, pres = Math.max(0, Math.min(1, (m.zoom - 0.7) / 2)), calme = m.meteo === 'neige' ? 0.55 : 1;
    doux(L.rumeur.g.gain, (0.12 - 0.075 * m.nuit) * (0.6 + 0.4 * pres) * calme); doux(L.pluie.g.gain, eau * 0.13);
    doux(L.vent.g.gain, ({ neige: 0.13, orage: 0.18, vent: 0.24, brouillard: 0.06 }[m.meteo] || (m.saison === 'hiver' ? 0.05 : 0.025)) * (0.7 + 0.5 * Math.sin(a * 0.31) * Math.sin(a * 0.13 + 1)) * (1.2 - 0.5 * pres)); doux(L.vent.f.frequency, 420 + 160 * Math.sin(a * 0.23), 1);
    doux(L.moteur.g.gain, m.camionnette * 0.42, 0.25); doux(L.moteur.f.frequency, 190 + 50 * m.camionnette, 0.3);
    const hasard = (cle, parMinute, f) => { if (parMinute > 0 && Math.random() < pas * parMinute / 60) f(); }, S = this.murs;
    const jour = 1 - m.nuit, beau = !eau && m.meteo !== 'neige';
    if (beau && !m.dedans) hasard('oiseau', jour * ({ printemps: 14, ete: 10, automne: 5, hiver: 2.5 }[m.saison] || 5), () => this.oiseau(S));
    if (beau && m.saison === 'ete' && !m.dedans) hasard('grillon', m.nuit * 40, () => { for (let i = 0; i < 3; i++) this.ton(4300, { t: i * 0.055, d: 0.04, v: 0.012, type: 'triangle', sortie: S }); });
    if (!m.dedans) hasard('voiture', (1 - 0.7 * m.nuit) * 5 * (0.4 + pres), () => this.souffle({ d: 2.6, attaque: 1.1, v: 0.1, type: 'bandpass', hz: 600, vers: 300, sortie: S }));
    if (!m.dedans && m.nuit < 0.5) hasard('klaxon', 0.5, () => { for (const t of [0, 0.17]) { this.ton(392, { t, d: 0.12, v: 0.02, type: 'triangle', sortie: S }); this.ton(494, { t, d: 0.12, v: 0.02, type: 'triangle', sortie: S }); } });
    if (m.meteo === 'orage') hasard('tonnerre', 2.5, () => { this.souffle({ d: 3.6, attaque: 0.12, v: 0.6, type: 'lowpass', hz: 420, vers: 150, sortie: S }); this.souffle({ t: 0.5, d: 2.6, attaque: 0.3, v: 0.4, type: 'lowpass', hz: 300, vers: 130, sortie: S }); });
    if (m.dedans) hasard('clavier', 26, () => { const n = 3 + Math.floor(Math.random() * 6); let t = 0; for (let i = 0; i < n; i++) { t += 0.07 + Math.random() * 0.09; this.souffle({ t, d: 0.03, v: 0.035, hz: 2600 + Math.random() * 900, q: 2 }); } });
    if (m.chantier > 0) hasard('chantier', 22 * m.chantier, () => { const n = 2 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) { this.ton(880 + Math.random() * 60, { t: i * 0.24, d: 0.07, v: 0.035, type: 'triangle', sortie: S }); this.souffle({ t: i * 0.24, d: 0.05, v: 0.06, hz: 2100, sortie: S }); } });
  }
  oiseau(sortie) { const b = 2300 + Math.random() * 1500, n = 2 + Math.floor(Math.random() * 4); let t = 0; for (let i = 0; i < n; i++) { const d = 0.05 + Math.random() * 0.07; this.ton(b * (0.9 + Math.random() * 0.3), { t, d, v: 0.022, vers: b * (1 + Math.random() * 0.4), attaque: 0.012, sortie }); t += d + 0.03 + Math.random() * 0.06; } }
}

// [fabrique, écart minimum en secondes]
export const EFFETS = {
  clic: [(s) => { s.ton(760, { d: 0.055, v: 0.13, vers: 480, type: 'triangle', attaque: 0.002 }); s.souffle({ d: 0.025, v: 0.16, hz: 2400, attaque: 0.002 }); }, 0.04],
  piece: [(s) => { [0, 5, 9, 14].forEach((n, i) => s.cloche(12 + n, i * 0.065, 0.1, 0.32)); s.souffle({ t: 0.02, d: 0.16, v: 0.05, type: 'highpass', hz: 5200 }); }, 0.9],
  appel: [(s) => { for (const t of [0, 0.42]) for (let i = 0; i < 4; i++) s.ton(i % 2 ? 1175 : 988, { t: t + i * 0.055, d: 0.07, v: 0.12, type: 'triangle' }); }, 6],
  accord: [(s) => { s.cloche(0, 0, 0.13, 0.35); s.cloche(7, 0.1, 0.13, 0.55); }, 0.8],
  refus: [(s) => { s.ton(note(-5), { d: 0.2, v: 0.12, type: 'triangle' }); s.ton(note(-9), { t: 0.16, d: 0.34, v: 0.12, type: 'triangle' }); }, 0.8],
  portiere: [(s) => { s.souffle({ d: 0.12, v: 0.5, type: 'lowpass', hz: 620, vers: 200 }); s.ton(190, { d: 0.12, v: 0.2, vers: 105 }); s.souffle({ t: 0.32, d: 0.7, attaque: 0.18, v: 0.4, hz: 200, vers: 380, q: 1.4 }); }, 1.5],
  tampon: [(s) => { for (const t of [0, 0.09]) s.souffle({ t, d: 0.08, v: 0.11, hz: 3600, vers: 2300, q: 0.7 }); s.ton(210, { t: 0.27, d: 0.12, v: 0.3, vers: 105 }); s.souffle({ t: 0.27, d: 0.06, v: 0.25, type: 'lowpass', hz: 700 }); }, 0.8],
  achat: [(s) => { s.ton(note(-5), { d: 0.13, v: 0.16, vers: note(5), type: 'triangle' }); s.cloche(12, 0.11, 0.11, 0.38); }, 0.3],
  arrivee: [(s) => { [0, 4, 7].forEach((n, i) => s.cloche(n, i * 0.09, 0.12, 0.4)); }, 0.8],
  fete: [(s) => { [[0, 0], [4, 0.1], [7, 0.2], [12, 0.3]].forEach(([n, t]) => s.cloche(n, t, 0.13, 0.4)); for (const n of [4, 7, 12, 16]) s.cloche(n, 0.46, 0.08, 1); s.souffle({ t: 0.46, d: 0.8, v: 0.04, type: 'highpass', hz: 6000 }); }, 2.5],
  chantier: [(s) => { for (let i = 0; i < 3; i++) { s.ton(210, { t: i * 0.17, d: 0.07, v: 0.22, vers: 120, type: 'triangle' }); s.souffle({ t: i * 0.17, d: 0.05, v: 0.22, hz: 1900 }); } s.cloche(12, 0.56, 0.1, 0.4); }, 1.5]
};

// Quel événement du jeu fait quel bruit. Rien pendant le calcul d'une absence.
export const SUR = {
  encaisse: 'piece', contratFini: 'piece', caisseAgence: 'piece', coffre: 'achat', appel: 'appel', devisAccepte: 'accord', devisRefuse: 'refus', cadreSigne: 'accord', cadreRompu: 'refus',
  missionLancee: 'portiere', missionFinie: 'accord', rapportEnvoye: 'tampon', contestation: 'refus', clientFache: 'refus', appelExpire: 'refus', embauche: 'arrivee', achat: 'achat', piece: 'achat', amelioration: 'achat',
  deco: 'achat', mobilier: 'achat', style: 'achat', garage: 'achat', flotte: 'achat', gerant: 'arrivee', accreditation: 'fete', empire: 'chantier', demenagement: 'fete', amenagement: 'chantier', terrain: 'chantier', embellie: 'chantier', chantierFini: 'fete', quartierOuvert: 'fete', diplome: 'fete', etoile: 'fete'
};
export function brancher(son, jeu, ui) {
  for (const [e, n] of Object.entries(SUR)) jeu.on(e, () => { if (!jeu.absence) son.jouer(n); });
  const apres = (nom, effet) => { const f = ui[nom]; ui[nom] = function (...a) { son.jouer(effet); return f.apply(this, a); }; }; apres('confettis', 'fete'); apres('pluieDePieces', 'piece');
}
