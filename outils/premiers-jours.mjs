// Premiers jours d'un débutant : à quelle heure et à quelle mission arrive chaque nouveauté.
// node outils/premiers-jours.mjs [graine=7] [jours=3] — 12 min à la première visite, puis 5 min à 12 h 30, 18 h, 21 h 30 (et 8 h).
import fs from 'fs';
import { Jeu, nouvelEtat } from '../src/logic/jeu.js';
const lire = (f) => JSON.parse(fs.readFileSync(new URL('../data/' + f, import.meta.url), 'utf8'));
const D = {}; for (const f of fs.readdirSync(new URL('../data/', import.meta.url)).filter((x) => x.endsWith('.json'))) D[f.slice(0, -5)] = lire(f);
let g = Number(process.argv[2] || 7); const JOURS = Number(process.argv[3] || 3);
let reel = new Date(2027, 0, 11, 8).getTime();
const j = new Jeu(D, nouvelEtat(D)); j.hasard = () => (g = (g * 16807) % 2147483647) / 2147483647; j._horloge = () => reel;
j.choisirDepart({ region: 'grand_est', ville: 'Metz', nomEntreprise: 'z', metier: 'vlep' });
const vus = new Set(); let visite = '', debut = 0;
const noter = (quoi, unique = true) => { if (unique && vus.has(quoi)) return; vus.add(quoi); console.log(`${visite} +${String(Math.floor((reel - debut) / 60000)).padStart(2)} min  mission ${String(j.e.stats.missions).padStart(2)}  ${quoi}`); };
function jouer(min) {
  debut = reel; for (let s = 0; s < min * 60; s += 5) {
    const e = j.e; j.debutVisite(); j.tick(5 / j.echelle()); reel += 5000;
    if (e.scene) { noter('dilemme ' + e.scene.id, false); const c = (j.delaiImprevu() != null && j.choixParDefaut()) || j.sceneJouee().choix.find((x) => j.choixPossible(x)); j.choisir(c.id); }
    else { const c = j.chapitreAJouer(); if (c) { noter('CHAPITRE ' + c.id); j.finirChapitre(c.id); } }
    for (const k of ['objectifs', 'perso', 'carte']) if (j.menuOuvert(k)) noter('menu ' + k);
    for (const k of ['ameliorer', 'style', 'demarcher']) if (j.menuOuvert(k, 'agence')) noter('onglet ' + k);
    const iv = j.invitation(); if (iv && s % 60 === 0) { noter('INVITATION ' + iv.type, false); if (iv.type === 'defi') e.defiPropose = j.numeroDefi(); if (iv.type === 'gazette') j.composerGazette(); if (iv.type === 'enquete' && !e.enquete) e.enquete = { etat: 'finie', prochain: reel + 40 * 3600000 }; if (iv.type === 'alerte') e.alerte = { prochain: reel + 40 * 3600000 }; j.noterInvit(iv.type); }
    if (j.missionGeste()) noter('coup de main'); if (j.colisPret()) noter('colis'); if (j.meteoCompte()) noter('météo');
    if (e.mascotte) noter('mascotte'); if (j.offensive && j.offensive()) noter('attaque des Jaunes');
    for (const a of j.affairesActives()) {
      if (a.etape === 'appel') { noter('appel ' + a.client); j.envoyerDevis(a.id, 'normal'); } else if (a.etape === 'aPlanifier' && !j.manque(a)) j.lancerMission(a.id);
      else if (a.etape === 'rapport') j.rediger(a.id, D.reglages.rapport.styles[1].id); else if (a.etape === 'aEncaisser') j.encaisser(a.id);
    }
    if (s % 60 === 0) { for (const o of j.objectifsVisibles()) if (o.fini) j.recupererObjectif(o.id); const c = j.candidats(); if (e.stats.missions >= 2 && c.length && e.argent > 7000 && j.placesLibres() > 0) { j.embaucher(c[0].id); noter('embauche'); } }
  }
}
for (let d = 0; d < JOURS; d++) for (const [h, min] of [[8, d ? 5 : 12], [12.5, 5], [18, 5], [21.5, 5]]) {
  const t = new Date(2027, 0, 11 + d, Math.floor(h), (h % 1) * 60).getTime(); if (t > reel) { j.simulerAbsence((t - reel) / 1000); reel = t; j.recolter && j.recolter(); }
  visite = `J${d + 1} ${String(Math.floor(h)).padStart(2)} h`; jouer(min);
}
console.log(`fin : ${j.e.stats.missions} missions, ${Math.round(j.e.argent)} €, équipe ${j.e.equipe.length}`);
