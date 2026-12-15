// Tests automatiques : node tests/run.js
// Argent, planning (enchaînement des étapes) et sauvegarde.
import { readFileSync } from 'node:fs';
import { FICHIERS } from '../src/data.js';
import { Jeu, nouvelEtat, VERSION_SAUVEGARDE } from '../src/logic/jeu.js';
import * as R from '../src/logic/regles.js';
import { serialiser, deserialiser, MIGRATIONS } from '../src/logic/sauvegarde.js';

const D = {};
for (const f of FICHIERS) D[f] = JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));

let ok = 0, ko = 0;
function test(nom, f) {
  try { f(); ok++; console.log('  ok   ' + nom); } catch (e) { ko++; console.log('  ÉCHEC ' + nom + '\n       ' + e.message); }
}
function egal(a, b, msg = '') { if (a !== b) throw new Error(`${msg} attendu ${JSON.stringify(b)}, obtenu ${JSON.stringify(a)}`); }
function vrai(v, msg) { if (!v) throw new Error(msg); }
const avancer = (jeu, s) => { for (let i = 0; i < s * 10; i++) jeu.tick(0.1); };

console.log('Argent');
const kessler = D.clients.clients.find((c) => c.id === 'fonderie_kessler');
test('prix du devis selon le niveau', () => {
  egal(R.prixDevis(D.reglages, kessler, 'normal'), 2600);
  egal(R.prixDevis(D.reglages, kessler, 'bas'), 1820);
  egal(R.prixDevis(D.reglages, kessler, 'eleve'), 3640);
});
test('chance du devis bornée et favorisée par la priorité délai', () => {
  const eleve = R.chanceDevis(D.reglages, kessler, 'eleve', 1, 'normal');
  egal(Math.round(eleve * 100), 70, 'élevé + client pressé :');
  vrai(R.chanceDevis(D.reglages, kessler, 'bas', 5, 'debutant') <= D.reglages.devis.chanceMax, 'plafond');
});
test('coûts de mission : repas + labo par prélèvement', () => {
  const c = R.coutsMission(D.reglages, kessler, 1);
  egal(c.deplacement, 40); egal(c.labo, 600);
});
test('format de l’argent', () => { egal(R.formatArgent(12500), '12 500'); egal(R.formatArgent(-40), '−40'); });

console.log('Planning (tutoriel complet)');
test('appel → devis → mission → labo → rapport → paiement → encaissement', () => {
  const jeu = new Jeu(D, nouvelEtat(D));
  const vus = [];
  jeu.on('*', (n) => vus.push(n));
  avancer(jeu, 9);
  const a = jeu.e.affaires[0];
  vrai(a && a.client === 'fonderie_kessler' && a.etape === 'appel', 'premier appel = fonderie');
  vrai(jeu.envoyerDevis(a.id, 'eleve'), 'devis envoyé');
  avancer(jeu, D.reglages.devis.reponseClientSecondes + 0.5);
  egal(a.etape, 'aPlanifier', 'premier devis toujours accepté :');
  vrai(jeu.lancerMission(a.id), 'mission lancée');
  vrai(!jeu.lancerMission(a.id), 'pas deux fois');
  avancer(jeu, D.reglages.tutoriel.dureeMissionSecondes + 0.5);
  egal(a.etape, 'labo');
  avancer(jeu, D.reglages.tutoriel.dureeLaboSecondes + 0.5);
  egal(a.etape, 'rapport');
  vrai(jeu.rediger(a.id, 'standard'), 'rédaction');
  avancer(jeu, 25.5);
  egal(a.etape, 'attentePaiement');
  avancer(jeu, D.reglages.tutoriel.delaiPaiementSecondes + 0.5);
  egal(a.etape, 'aEncaisser');
  const avant = jeu.e.argent;
  egal(jeu.encaisser(a.id), 3640);
  egal(jeu.e.argent, avant + 3640);
  egal(jeu.e.argent, 5000 - 40 - 600 + 3640, 'solde final :');
  vrai(jeu.e.drapeaux.tutorielFini, 'tutoriel terminé');
  vrai(jeu.e.reputation > 1, 'réputation en hausse');
  vrai(jeu.e.prochainAppel > jeu.e.t, 'prochain appel planifié');
  egal(vus.filter((n) => n === 'paiement').length, 1);
});
test('le client suivant n’est pas un métier indisponible (rejets)', () => {
  const jeu = new Jeu(D, nouvelEtat(D));
  for (let i = 0; i < 6; i++) { const c = jeu.prochainClient(); vrai(c.metier === 'vlep', c.id); }
});
test('aide : encaisser passe avant tout', () => {
  const jeu = new Jeu(D, nouvelEtat(D));
  jeu.e.affaires.push({ id: 'x', client: 'fonderie_kessler', etape: 'labo' }, { id: 'y', client: 'menuiserie_dubois', etape: 'aEncaisser' });
  egal(jeu.prochaineAction().etape, 'aEncaisser');
});

console.log('Sauvegarde');
test('aller-retour sans perte', () => {
  const jeu = new Jeu(D, nouvelEtat(D)); avancer(jeu, 9); jeu.envoyerDevis(jeu.e.affaires[0].id, 'normal');
  const s = deserialiser(serialiser(jeu.e, 123), D);
  egal(s.version, VERSION_SAUVEGARDE); egal(s.affaires[0].etape, 'reponse'); egal(s.derniereVisite, 123); egal(s.argent, jeu.e.argent);
});
test('champ manquant complété, version future refusée, texte abîmé refusé', () => {
  const e = nouvelEtat(D); delete e.coffre;
  egal(deserialiser(JSON.stringify(e), D).coffre, 0);
  egal(deserialiser(JSON.stringify({ ...e, version: VERSION_SAUVEGARDE + 1 }), D), null);
  egal(deserialiser('{abîmé', D), null);
  vrai(typeof MIGRATIONS === 'object', 'table des migrations');
});
test('absence : gains au coffre, plafonnés à 8 h', () => {
  const jeu = new Jeu(D, nouvelEtat(D));
  avancer(jeu, 9); const a = jeu.e.affaires[0];
  jeu.envoyerDevis(a.id, 'normal'); avancer(jeu, 7); jeu.lancerMission(a.id); avancer(jeu, 45); jeu.rediger(a.id, 'express'); avancer(jeu, 11);
  egal(a.etape, 'attentePaiement');
  const argent = jeu.e.argent;
  const r = jeu.simulerAbsence(20 * 3600);
  egal(r.secondes, 8 * 3600, 'plafond :'); egal(r.gain, 2600); egal(jeu.e.argent, argent, 'argent inchangé avant Récolter :');
  egal(jeu.recolter(), 2600); egal(jeu.e.argent, argent + 2600); egal(jeu.e.coffre, 0);
});

console.log(`\n${ok} réussis, ${ko} en échec`);
process.exit(ko ? 1 : 0);
