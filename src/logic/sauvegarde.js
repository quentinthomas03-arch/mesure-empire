// Sauvegarde locale, avec numéro de version et migrations.
import { VERSION_SAUVEGARDE, nouvelEtat } from './jeu.js';

export const CLE = 'mesure-empire-sauvegarde';

// Chaque migration fait passer une sauvegarde de la version n à n+1.
export const MIGRATIONS = {
  // v2 : équipe, véhicules, petites tâches, caisse de l'agence, choix du départ.
  1: (s) => { s.version = 2; return s; },
  // v3 : pièces à étoiles, objectifs, coup de boost, compteurs de poses et de petits boulots.
  2: (s) => { s.stats = { poses: 0, taches: 0, ...s.stats }; s.version = 3; return s; },
  // v4 : scènes du chapitre 1, deuxième métier, kits rejets, contrats.
  3: (s) => { s.metiers = s.metiers || [s.metier || 'vlep']; s.version = 4; return s; },
  // v5 : parts de marché de la ville, scènes reportées, chapitre.
  4: (s, D) => { s.parts = s.parts || { ...D.reglages.parts.depart }; s.scenesReport = s.scenesReport || {}; s.chapitre = s.chapitre || 1; s.version = 5; return s; }
};

export function migrer(s, D) {
  if (!s || typeof s !== 'object') return null;
  let v = s.version || 0;
  if (v > VERSION_SAUVEGARDE) return null; // sauvegarde d'une version plus récente : on n'y touche pas
  while (v < VERSION_SAUVEGARDE) {
    const m = MIGRATIONS[v];
    if (!m) return null;
    s = m(s, D); v = s.version;
  }
  // Champs ajoutés sans changer de version : on complète avec les valeurs de départ.
  const base = nouvelEtat(D);
  for (const k of Object.keys(base)) if (s[k] === undefined) s[k] = base[k];
  // Pièces ajoutées après la création de la partie. « null » (NaN enregistré) = un achat payé mais perdu (ancien défaut) : on rend l'étoile.
  s.pieces = s.pieces || {};
  for (const k of Object.keys(base.pieces || {})) { const n = s.pieces[k]; if (n === undefined) s.pieces[k] = 1; else if (!Number.isFinite(n)) s.pieces[k] = 2; }
  return s;
}

export function serialiser(etat, maintenant = Date.now()) {
  return JSON.stringify({ ...etat, derniereVisite: maintenant });
}

export function deserialiser(texte, D) {
  try { return migrer(JSON.parse(texte), D); } catch { return null; }
}

// Accès au stockage (navigateur). Le paramètre stockage permet de tester avec un faux stockage.
export function charger(D, stockage = globalThis.localStorage) {
  const t = stockage && stockage.getItem(CLE);
  return t ? deserialiser(t, D) : null;
}
export function enregistrer(etat, stockage = globalThis.localStorage) {
  try { stockage.setItem(CLE, serialiser(etat)); return true; } catch { return false; }
}
export function effacer(stockage = globalThis.localStorage) { stockage.removeItem(CLE); }

// Code de partie (copier-coller) : protège la partie si le navigateur efface ses données.
// « ME1. » + JSON en base64 (UTF-8). À l'import, la dernière visite est remise à maintenant :
// un vieux code ne donne pas de gains d'absence.
const PREFIXE = 'ME1.';
export function exporterCode(etat) {
  const octets = new TextEncoder().encode(JSON.stringify(etat));
  let bin = ''; for (let i = 0; i < octets.length; i += 0x8000) bin += String.fromCharCode(...octets.subarray(i, i + 0x8000));
  return PREFIXE + btoa(bin);
}
export function importerCode(code, D, maintenant = Date.now()) {
  try {
    const t = String(code || '').replace(/\s+/g, '');
    if (!t.startsWith(PREFIXE)) return null;
    const bin = atob(t.slice(PREFIXE.length)), octets = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const brut = JSON.parse(new TextDecoder().decode(octets));
    if (!brut || typeof brut !== 'object' || !Array.isArray(brut.equipe) || !brut.stats) return null;
    const etat = migrer(brut, D); if (!etat) return null;
    etat.derniereVisite = maintenant; return etat;
  } catch { return null; }
}
