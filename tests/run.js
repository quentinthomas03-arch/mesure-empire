// Tests automatiques : node tests/run.js
// Argent, planning (enchaînement des étapes) et sauvegarde.
import { readFileSync, readdirSync } from 'node:fs';
import { FICHIERS } from '../src/data.js';
import { Jeu, nouvelEtat, VERSION_SAUVEGARDE } from '../src/logic/jeu.js';
import * as R from '../src/logic/regles.js';
import { meilleureRoute } from '../src/logic/drone.js';
import { empreinte, placeLibre, chercherPlace, meilleurePlace } from '../src/logic/style.js';
import { serialiser, deserialiser, MIGRATIONS, exporterCode, importerCode } from '../src/logic/sauvegarde.js';
globalThis.__moisReel = 10; // les tests ne dépendent pas du vrai mois (sapin de Noël)

const D = {};
for (const f of FICHIERS) D[f] = JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url), 'utf8'));

D.reglages.cadenceImprevus.ecartScenesReel = 0; // les tests enchaînent les scènes ; la pause a son propre test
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
  egal(Math.round(eleve * 100), 55, 'élevé + client pressé :');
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
  egal(jeu.e.affaires.length, 1, 'premier lundi : un seul client, simple :');
  const a = jeu.e.affaires[0];
  vrai(a && a.etape === 'appel', 'il appelle');
  vrai(jeu.envoyerDevis(a.id, 'eleve'), 'devis envoyé');
  avancer(jeu, D.reglages.devis.reponseClientSecondes + 0.5);
  egal(a.etape, 'aPlanifier', 'premier devis toujours accepté :');
  vrai(jeu.lancerMission(a.id), 'mission lancée');
  vrai(!jeu.lancerMission(a.id), 'pas deux fois');
  avancer(jeu, D.reglages.tutoriel.dureeMissionSecondes * 0.5);
  egal(jeu.e.scene && jeu.e.scene.id, 'imprevu_menuiserie', 'imprévu à la menuiserie :');
  const fin = a.fin; avancer(jeu, 3); egal(Math.round(a.fin - fin), 3, 'mission en pause pendant la scène :');
  vrai(jeu.choisir('revenir'), 'choix'); egal(jeu.e.scene, null);
  avancer(jeu, D.reglages.tutoriel.dureeMissionSecondes * 0.5 + 23.5);
  egal(a.etape, 'labo');
  avancer(jeu, D.reglages.tutoriel.dureeLaboSecondes + 0.5);
  egal(a.etape, 'rapport');
  vrai(jeu.rediger(a.id, 'standard'), 'rédaction');
  avancer(jeu, a.duree + 0.5);
  egal(a.etape, 'attentePaiement');
  avancer(jeu, D.reglages.tutoriel.delaiPaiementSecondes + 0.5);
  egal(a.etape, 'aEncaisser');
  const avant = jeu.e.argent;
  const paye = jeu.encaisser(a.id); egal(paye, a.prix); vrai(paye > 1300, 'prix élevé payé');
  egal(jeu.e.argent, avant + paye);
  egal(jeu.e.argent, avant + paye, 'solde final :');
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
test('absence : gains au coffre, plafonnés (réglage absenceMaxHeuresReelles)', () => {
  const jeu = new Jeu(D, nouvelEtat(D));
  avancer(jeu, 9); const a = jeu.e.affaires[0], prix = a.prix || jeu.client(a.client).prix;
  jeu.envoyerDevis(a.id, 'normal'); avancer(jeu, 7); jeu.lancerMission(a.id); avancer(jeu, 15); jeu.choisir('revenir'); avancer(jeu, 60); jeu.rediger(a.id, 'express'); avancer(jeu, a.duree + 0.5);
  egal(a.etape, 'attentePaiement');
  const argent = jeu.e.argent;
  const r = jeu.simulerAbsence(100 * 3600);
  egal(r.secondes, D.reglages.temps.absenceMaxHeuresReelles * 3600, 'plafond (heures réelles) :'); const net = Math.round(prix * (D.reglages.temps.rendementAbsence || 1)) - jeu.e.stats.charges; vrai(jeu.e.stats.charges > 0, 'charges prélevées');
  vrai(r.gain >= 0 && r.gain <= Math.max(0, net) + Math.round(prix * (D.reglages.temps.rendementAbsence || 1)), 'jeu fermé : jamais de dette'); vrai(jeu.e.coffre >= 0); egal(jeu.e.argent, argent, 'argent inchangé avant Récolter :');
  egal(jeu.recolter(), r.gain); egal(jeu.e.argent, argent + r.gain); egal(jeu.e.coffre, 0);
});

console.log('Rythme et agence');
// Pas d'événement de la semaine (temps réel) dans les tests, sauf ceux qui règlent leur propre horloge.
Jeu.prototype._horloge = () => null;
const finTuto = () => { const jeu = new Jeu(D, nouvelEtat(D)); jeu.choisirDepart({ region: 'grand_est', ville: 'Metz', nomEntreprise: 'Test' }); jeu.e.drapeaux.tutorielFini = true; jeu.e.prochainAppel = -1; return jeu; };
test('1.0 : plus de pompe à poser à la main, la mission va à son rythme', () => {
  const jeu = finTuto(); jeu.e.prochainAppel = 0; jeu.tick(0.1);
  const a = jeu.e.affaires[0]; jeu.envoyerDevis(a.id, 'bas'); jeu.e.graine = 1; avancer(jeu, 7);
  if (a.etape !== 'aPlanifier') { a.etape = 'aPlanifier'; }
  vrai(jeu.lancerMission(a.id), 'lancée'); const fin0 = a.fin; avancer(jeu, 2);
  vrai(!jeu.poserPompe(a.id), 'pas de pose'); egal(a.fin, fin0, 'fin inchangée :');
});
test('1.0 : temps réel — échelle 60 après le tutoriel, 1 pendant ; une mission dure des heures', () => {
  const t = new Jeu(D, nouvelEtat(D)); egal(t.echelle(), 1, 'tutoriel :'); egal(t.tempsReel(), false);
  const jeu = finTuto(); egal(jeu.echelle(), D.reglages.temps.echelle); vrai(jeu.tempsReel(), 'temps réel');
  const h = R.dureeMissionSecondes(D.reglages, kessler, false) * jeu.echelle() / 3600; vrai(h >= 2 && h <= 6, 'mission en heures : ' + h);
  egal(R.dureeTexte(150 * 60), '2 h 30'); egal(R.dureeTexte(45 * 60), '45 min'); egal(R.dureeTexte(40), '40 s'); egal(R.dureeTexte(3 * 86400), '3 j');
});
test('1.0 : le client paie et l’argent arrive seul, sans toucher', () => {
  const jeu = finTuto(); jeu.verifierScenes = () => {}; const a = { id: 'p', client: 'fonderie_kessler', etape: 'attentePaiement', prix: 2600, fin: jeu.e.t + 1, duree: 1 }; jeu.e.affaires.push(a);
  const a0 = jeu.e.argent; jeu.tick(1.5); egal(a.etape, 'fini'); vrai(jeu.e.argent >= a0 + 2600 - 50, 'encaissé');
});
test('1.0 : jeu fermé, l’agence tourne au même rendement que jeu ouvert', () => {
  const jeu = finTuto(); egal(jeu.rendementAbsence(), 1); vrai(jeu.capaciteCoffre() > 0, 'la caisse a une capacité (1.1)');
});
test('prestations de l’agence : elles tombent seules sur le compte', () => {
  const jeu = finTuto(); avancer(jeu, 30);
  const recu = jeu.e.encaissements.reduce((x, y) => x + y.montant, 0) + jeu.e.caisseAgence;
  egal(Math.round(recu), 15, '30 €/min pendant 30 s :'); vrai(jeu.e.caisseAgence < jeu.seuilBulleAgence(), 'rien à récolter');
});
test('petite tâche : lancer, finir (récupérée seule), recharge', () => {
  const jeu = finTuto(); const av = jeu.e.argent;
  vrai(jeu.lancerTache('ranger')); egal(jeu.etatTache('ranger').etat, 'enCours'); avancer(jeu, 5.2);
  vrai(jeu.e.argent >= av + 80, 'argent de la tâche, récupéré seul'); egal(jeu.etatTache('ranger').etat, 'recharge');
  vrai(!jeu.lancerTache('ranger'), 'pas pendant la recharge');
});
test('acheter une pompe, une voiture ; embaucher ; deux missions à la fois', () => {
  const jeu = finTuto(); jeu.e.argent = 20000;
  vrai(jeu.acheter('pompe'), 'pompe'); egal(jeu.e.pompes, 3); egal(jeu.e.argent, 19500);
  vrai(jeu.acheter('voiture'), 'voiture'); egal(jeu.e.vehicules, 2);
  jeu.e.argent = 0; vrai(!jeu.acheter('pompe'), 'pas sans argent');
  jeu.e.argent = 20000; jeu.acheter('pompe');
  const c = jeu.candidats()[0]; vrai(jeu.embaucher(c.id), 'embauche'); egal(jeu.e.equipe.length, 2);
  vrai(jeu.chargesParJour() > 0, 'salaire compté');
  for (const id of ['fonderie_kessler', 'menuiserie_dubois']) jeu.e.affaires.push({ id, client: id, etape: 'aPlanifier', prix: 1000 });
  vrai(jeu.lancerMission('fonderie_kessler'), 'mission 1'); vrai(jeu.lancerMission('menuiserie_dubois'), 'mission 2');
  egal(jeu.manque(), 'technicien');
});
test('après le tutoriel, les appels arrivent vite', () => {
  const jeu = finTuto(); jeu.planifierAppel(); vrai(jeu.e.prochainAppel - jeu.e.t <= D.reglages.rythme.appelApresTutorielSecondes[1], 'moins d’une minute');
});
test('le paiement arrive en minutes réelles', () => {
  egal(R.delaiPaiementSecondes(D.reglages, kessler, false), 180);
});

console.log('Objectifs, pièces, boost');
test('3 objectifs au choix, prime récupérée une seule fois', () => {
  const jeu = finTuto(); const v = jeu.objectifsVisibles(); egal(v.length, 3);
  egal(v.filter((o) => o.fini).length, 0);
  jeu.e.argent = 5000; jeu.acheter('pompe'); jeu.acheter('pompe');
  const m = jeu.objectifsVisibles().find((o) => o.id === 'm2'); vrai(!m, 'm1 passe avant m2');
  jeu.e.pieces.bureaux = 2; const m1 = jeu.objectifsVisibles().find((o) => o.id === 'm1'); vrai(m1 && m1.fini, 'm1 fini');
  const av = jeu.e.argent; egal(jeu.recupererObjectif('m1'), 500); egal(jeu.e.argent, av + 500);
  egal(jeu.recupererObjectif('m1'), 0, 'deux fois :');
  egal(jeu.objectifsVisibles().find((o) => o.famille === 'materiel').id, 'm2');
  egal(jeu.prochaineAction().etape, 'objectif', 'm2 (4 pompes) déjà atteint :');
});
test('pièce à étoiles : prix croissant, effet, plafond 5', () => {
  const jeu = finTuto(); jeu.e.argent = 100000;
  egal(jeu.prixPiece('bureaux'), 600); vrai(jeu.ameliorerPiece('bureaux')); egal(jeu.prixPiece('bureaux'), Math.round(600 * D.pieces.facteurPrix / 10) * 10);
  egal(Math.round(jeu.bonus('redaction') * 100), 15);
  for (let i = 0; i < 5; i++) jeu.ameliorerPiece('bureaux'); egal(jeu.e.pieces.bureaux, 5);
  const a = { id: 'r', client: 'fonderie_kessler', etape: 'rapport' }; jeu.e.affaires.push(a);
  jeu.rediger('r', 'standard'); const red = jeu.e.equipe.find((t) => t.id === a.redacteur); egal(Math.round(a.duree * 10) / 10, Math.round(D.reglages.rapport.styles.find((s) => s.id === 'standard').dureeSecondes * 0.4 / (D.reglages.etoiles[red.etoiles].vitesse || 1) * 10) / 10, 'durée − 60 % :');
});
test('1.0 : plus de boost à toucher', () => {
  const jeu = finTuto(); vrai(!jeu.activerBoost(), 'boost retiré'); vrai(!jeu.boostActif());
});

console.log('Départ et scénario');
test('départ rejets : à deux, camion, kit ; trois clients rejets', () => {
  const jeu = new Jeu(D, nouvelEtat(D));
  jeu.choisirDepart({ region: 'grand_est', ville: 'Metz', nomEntreprise: 'T', metier: 'rejets' });
  egal(jeu.e.equipe.length, 2); egal(jeu.e.kitsRejets, 1);
  avancer(jeu, 9);
  egal(jeu.e.affaires.map((a) => jeu.client(a.client).metier).join(), 'rejets');
  const a = jeu.e.affaires[0]; jeu.envoyerDevis(a.id, 'normal'); avancer(jeu, 7);
  egal(jeu.manque(a), null); vrai(jeu.lancerMission(a.id)); egal(a.techs.length, 2, 'deux techniciens :');
  egal(jeu.techniciensLibres().length, 0); egal(jeu.kitsLibres(), 0);
});
test('rapport incomplet : scène, puis paiement retardé si honnête', () => {
  const jeu = finTuto();
  const a = { id: 'i', client: 'menuiserie_dubois', etape: 'rapport', prix: 1300, incomplet: true }; jeu.e.affaires.push(a);
  jeu.tick(0.1); egal(jeu.e.scene && jeu.e.scene.id, 'rapport_incomplet');
  jeu.choisir('ecrire'); jeu.hasard = () => 0.99; jeu.rediger('i', 'express'); avancer(jeu, jeu.affaire('i').duree + 0.5);
  egal(a.etape, 'attentePaiement'); egal(Math.round(a.duree), 120 * 2, 'paiement deux fois plus long :');
  egal(jeu.e.plusTard.length, 1, 'conséquence plus tard');
});
test('première recrue après 2 missions, puis sa bourde', () => {
  const jeu = finTuto(); jeu.e.stats.missions = 2; jeu.tick(0.1);
  egal(jeu.e.scene.id, 'premiere_recrue'); jeu.choisir('lucas'); vrai(jeu.e.equipe.some((t) => t.id === 'lucas'));
  jeu.e.drapeaux.missionFaite_lucas = true; jeu.tick(0.1); egal(jeu.e.scene.id, 'bourde_lucas');
  jeu.choisir('binome'); egal(jeu.e.equipe.find((t) => t.id === 'lucas').etoiles, 3);
});
test('guerre des prix : contrat payé en continu', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push('premiere_recrue'); jeu.e.stats.missions = 4; jeu.tick(0.1);
  egal(jeu.e.scene.id, 'guerre_des_prix'); const r0 = jeu.revenuPassifParMinute(); jeu.choisir('aligner');
  egal(jeu.revenuPassifParMinute() - r0, Math.round(6500 / 30), 'contrat sur 30 min :');
});
test('deuxième métier : pas de bouton « se lancer » sans argent', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push('premiere_recrue', 'guerre_des_prix'); jeu.e.stats.missions = 6; jeu.e.argent = 1000; jeu.tick(0.1);
  egal(jeu.e.scene.id, 'deuxieme_metier_rejets'); egal(jeu.choisir('lancer'), null); jeu.choisir('verts'); egal(jeu.e.argent, 1600);
});

test('scènes 8 et 9 : équipe de trois, puis l’argent', () => {
  const jeu = finTuto(); jeu.e.argent = 20000; jeu.tick(0.1);
  egal(jeu.e.scene.id, 'l_argent'); jeu.choisir('local');
  egal(jeu.e.argent, 16000); egal(jeu.e.local, 'petit_local');
  jeu.embaucher('sonia', true); jeu.embaucher('lucas', true); jeu.tick(0.1);
  egal(jeu.e.scene.id, 'qui_monte'); jeu.choisir('confirme'); egal(jeu.e.scene, null);
});

console.log('Parts de marché et fin du chapitre 1');
test('parts : total 100, client signé pris surtout aux Jaunes, client perdu chez eux', () => {
  const jeu = finTuto(); const p = jeu.e.parts; const somme = () => Object.values(p).reduce((s, x) => s + x, 0);
  egal(Math.round(somme()), 100); const b = p.bleus, ja = p.jaunes;
  jeu.clientSigne({ client: 'fonderie_kessler' });
  vrai(p.bleus > b && p.jaunes < ja, 'Bleus montent, Jaunes baissent'); egal(Math.round(somme()), 100);
  const ja2 = p.jaunes; jeu.clientPerdu({}); vrai(p.jaunes > ja2, 'client perdu chez les Jaunes'); egal(Math.round(somme() * 1000), 100000);
});
test('1.0 : jeu fermé, les Jaunes ne reprennent rien en cachette (seulement devis perdus et offensives)', () => {
  const jeu = finTuto(); jeu.e.offensiveDans = 1e9; const ja = jeu.e.parts.jaunes; jeu.e.parts.bleus = 30; jeu.e.parts.jaunes = ja - 25;
  jeu.simulerAbsence(8 * 3600); const repris = jeu.e.parts.jaunes - (ja - 25);
  vrai(repris <= 0, 'repris ' + repris.toFixed(2));
});
test('Jaunes sous 15 % : rachat, puis Gégé, puis fin du chapitre', () => {
  const jeu = finTuto(); D.scenes.scenes.forEach((s) => { if (s.declencheur.type === 'missions' || s.declencheur.type === 'argent') jeu.e.scenesVues.push(s.id); });
  jeu.e.scenesReport.rumeur_jaunes = 1e9; jeu.e.scenesVues.push('debauchage_jaunes');
  jeu.e.parts.jaunes = 14; jeu.e.parts.bleus = 36; jeu.e.argent = 5000; jeu.tick(0.1);
  egal(jeu.e.scene.id, 'rachat_jaunes'); egal(jeu.choisir('racheter'), null, 'pas assez d’argent :');
  jeu.choisir('attendre'); egal(jeu.e.scene, null); jeu.tick(10); egal(jeu.e.scene, null, 'reportée :');
  jeu.e.argent = 9000; avancer(jeu, 240); egal(jeu.e.scene && jeu.e.scene.id, 'rachat_jaunes', 'revient :');
  const v = jeu.e.vehicules; jeu.choisir('racheter');
  egal(Math.round(jeu.e.parts.jaunes), 0); egal(Math.round(jeu.e.parts.bleus), 50); egal(jeu.e.vehicules, v + 1);
  jeu.tick(0.1); egal(jeu.e.scene.id, 'fin_gege'); const r = jeu.choisir('garder');
  vrai(r.fin, 'écran de fin'); egal(jeu.e.chapitre, 2); vrai(jeu.e.equipe.some((t) => t.id === 'gege'));
  jeu.tick(0.1); vrai(!jeu.e.scene || jeu.e.scene.id !== 'rachat_jaunes', 'plus de rachat');
});

console.log('Annulation et sapin de Noël');
test('annulation : affaire signée annulée, 30 % facturés', () => {
  const jeu = finTuto(); jeu.e.drapeaux.premierDevis = true; D.scenes.scenes.forEach((s) => { if (!['annulation'].includes(s.id)) jeu.e.scenesVues.push(s.id); });
  const a = { id: 'x', client: 'menuiserie_dubois', etape: 'aPlanifier', prix: 1300, signe: jeu.e.t }; jeu.e.affaires.push(a);
  jeu.hasard = () => 0; jeu.tick(5); egal(jeu.e.scene, null, 'pas avant 15 s :');
  jeu.tick(11); egal(jeu.e.scene && jeu.e.scene.id, 'annulation'); const ar = jeu.e.argent;
  jeu.choisir('facturer'); egal(a.etape, 'perdu'); egal(jeu.e.argent - ar, 390);
  jeu.tick(30); egal(jeu.e.scene, null, 'une seule fois par affaire :');
});
test('annulation : pas tirée si le hasard dit non, ni deux fois', () => {
  const jeu = finTuto(); jeu.e.drapeaux.premierDevis = true; D.scenes.scenes.forEach((s) => jeu.e.scenesVues.push(s.id));
  jeu.e.scenesVues = jeu.e.scenesVues.filter((x) => x !== 'annulation');
  const a = { id: 'y', client: 'menuiserie_dubois', etape: 'aPlanifier', prix: 1300, signe: jeu.e.t }; jeu.e.affaires.push(a);
  jeu.hasard = () => 0.99; jeu.tick(20); jeu.hasard = () => 0; jeu.tick(20); egal(jeu.e.scene, null); egal(a.etape, 'aPlanifier');
});
test('sapin : seulement en décembre, la mission attend', () => {
  const jeu = finTuto(); jeu.e.drapeaux.premierDevis = true; jeu.hasard = () => 0;
  D.scenes.scenes.forEach((s) => { if (s.id !== 'sapin') jeu.e.scenesVues.push(s.id); });
  for (const s of D.scenes.scenes) if (s.repetable && s.id !== 'sapin') jeu.e.scenesReport[s.id] = 1e12;
  const a = { id: 'z', client: 'boulangerie_industrielle', etape: 'mission', prix: 1100, debutMission: jeu.e.t, duree: 100, fin: jeu.e.t + 100, tech: 'toi', techs: ['toi'], poses: 0, posesMax: 3 };
  jeu.e.affaires.push(a); jeu.tick(40); egal(jeu.e.scene, null, 'pas en octobre :');
  a.debutMission = jeu.e.t; a.fin = jeu.e.t + 100; delete a.tires;
  globalThis.__moisReel = 12; jeu.tick(40); globalThis.__moisReel = 10;
  egal(jeu.e.scene && jeu.e.scene.id, 'sapin'); const fin = a.fin; jeu.choisir('aider');
  egal(a.fin - fin, 15); vrai(jeu.e.drapeaux.sapin_sauve, 'trophée sapin sauvé');
});

console.log('Local et contestation');
test('bureau de 12 m² : 4 places, embauche bloquée, déménagement', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push(...D.scenes.scenes.map((s) => s.id)); jeu.e.argent = 50000;
  for (const id of ['sonia', 'lucas', 'karim']) jeu.embaucher(id, true);
  egal(jeu.placesLibres(), 0); const c = jeu.candidats()[0]; egal(jeu.embaucher(c.id), false, 'bureau plein :');
  const v = jeu.e.vehicules; vrai(jeu.demenager()); egal(jeu.e.local, 'petit_local'); egal(jeu.e.vehicules, v + 1); egal(jeu.e.argent, 46000);
  vrai(jeu.embaucher(c.id), 'embauche possible'); vrai(jeu.chargesParJour() > 0);
  vrai(jeu.demenager()); egal(jeu.e.local, 'agence'); egal(jeu.demenager(), false, 'pas plus grand :');
});
test('bureau saturé : la scène propose de déménager', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push(...D.scenes.scenes.filter((s) => s.id !== 'bureau_sature').map((s) => s.id));
  for (const id of ['sonia', 'lucas', 'karim']) jeu.embaucher(id, true); jeu.e.argent = 5000; jeu.tick(0.1);
  egal(jeu.e.scene && jeu.e.scene.id, 'bureau_sature'); jeu.choisir('demenager'); egal(jeu.e.local, 'petit_local'); egal(jeu.e.argent, 1000);
});
test('contestation : réputation en baisse et paiement plus lent', () => {
  const jeu = finTuto(); const rep = jeu.e.reputation = 2;
  const a = { id: 'c', client: 'menuiserie_dubois', etape: 'redaction', prix: 1300, style: 'express', tech: 'toi', fin: jeu.e.t, duree: 1 }; jeu.e.affaires.push(a);
  jeu.hasard = () => 0; jeu.tick(0.1); vrai(a.conteste, 'contesté'); egal(jeu.e.reputation, 1.92); egal(a.paiementFacteur, 1.5);
});
test('réputation : de plus en plus dure à gagner', () => {
  const jeu = finTuto(); jeu.e.reputation = 1; const f1 = jeu.freinReputation(); jeu.e.reputation = 4.5; const f2 = jeu.freinReputation();
  egal(f1, 1); egal(f2, 0.2);
});

console.log('Formation, audits et frais de gestion');
test('progression : 3 missions pour une étoile, mentorat compte double', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push(...D.scenes.scenes.map((s) => s.id)); jeu.embaucher('lucas', true);
  const toi = jeu.e.equipe[0], lucas = jeu.e.equipe.find((x) => x.id === 'lucas'); toi.etoiles = 3; lucas.etoiles = 1; lucas.xp = 1;
  jeu.progresser({ techs: ['toi', 'lucas'] }); lucas.xp = 6; jeu.progresser({ techs: ['toi', 'lucas'] }); egal(lucas.xp, 7.5, 'mentorat :'); jeu.progresser({ techs: ['lucas'] }); egal(lucas.etoiles, 2); egal(lucas.xp, 0);
});
test('formation : technicien absent, puis une étoile', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push(...D.scenes.scenes.map((s) => s.id)); jeu.embaucher('lucas', true); jeu.e.argent = 5000;
  const l = jeu.e.equipe.find((x) => x.id === 'lucas'), n = l.etoiles, prix = jeu.prixFormation(l);
  vrai(jeu.former('lucas')); egal(jeu.e.argent, 5000 - prix); vrai(!jeu.techniciensLibres().includes(l), 'absent');
  egal(jeu.former('lucas'), false, 'pas deux fois :'); avancer(jeu, D.reglages.formation.dureeSecondes + 1); egal(l.etoiles, n + 1); vrai(jeu.techniciensLibres().includes(l));
});
test('audit COFRAC : conforme si étalonné, écarts sinon', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push(...D.scenes.scenes.filter((s) => !s.repetable).map((s) => s.id)); jeu.hasard = () => 0.5;
  jeu.e.periodiques = { audit_securite: 1e9, audit_qualite: 1e9, frais_gestion: 1e9, audit_cofrac: 0 };
  jeu.e.etalonneJusqua = jeu.e.t + 100; jeu.tick(0.1); egal(jeu.e.scene.id, 'audit_cofrac'); egal(jeu.sceneJouee().choix[0].id, 'cafe'); jeu.choisir('cafe');
  jeu.e.etalonneJusqua = 0; jeu.e.periodiques.audit_cofrac = 0; jeu.tick(0.1); egal(jeu.sceneJouee().choix[0].id, 'corriger');
  const ar = jeu.e.argent; jeu.choisir('corriger'); egal(ar - jeu.e.argent, 1200); vrai(jeu.etalonne(), 'étalonné après correction');
});
test('frais de gestion : fixe + 6 % du chiffre depuis la dernière facture', () => {
  const jeu = finTuto(); jeu.e.stats.chiffre = 10000; jeu.e.chiffreFacture = 0; egal(jeu.montantFraisGestion(), 950);
  jeu.e.scenesVues.push(...D.scenes.scenes.filter((s) => !s.repetable).map((s) => s.id)); jeu.e.periodiques = { audit_securite: 1e9, audit_qualite: 1e9, audit_cofrac: 1e9, frais_gestion: 0 };
  jeu.tick(0.1); egal(jeu.e.scene.id, 'frais_gestion'); const ar = jeu.e.argent; jeu.choisir('payer'); egal(ar - jeu.e.argent, 950); egal(jeu.montantFraisGestion(), 350);
});

console.log('Appels d’offres et Jaunes');
const sansScenes = (jeu) => { jeu.e.scenesVues.push(...D.scenes.scenes.map((s) => s.id)); jeu.e.periodiques = { audit_cofrac: 1e9, audit_securite: 1e9, audit_qualite: 1e9, frais_gestion: 1e9 }; };
test('appel d’offres : arrive après 6 missions, offre déposée, plis ouverts', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.stats.missions = 6; jeu.e.reputation = 4.5; jeu.e.drapeaux.cofrac_ok = true; jeu.e.etalonneJusqua = 1e9;
  avancer(jeu, 70); const ao = jeu.aoActuel(); vrai(ao && ao.etat === 'ouvert', 'ouvert');
  egal(jeu.prochaineAction().etape, 'ao');
  vrai(jeu.deposerOffre('serre', true)); egal(jeu.aoActuel().etat, 'depose');
  avancer(jeu, D.appelsOffres.ouvertureSecondes + 1); const r = jeu.aoActuel(); egal(r.etat, 'resultat'); vrai(r.classement.length >= 2, 'des concurrents');
  vrai(r.classement.every((x, i) => i === 0 || x.score <= r.classement[i - 1].score), 'classé par score');
});
test('appel d’offres gagné : missions créées, pénalité si retard, bonus si fini', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.stats.missions = 6; jeu.hasard = () => 0.5;
  const S = jeu.aoEtat(); const lot = D.appelsOffres.lots.find((l) => l.client === 'fonderie_kessler');
  S.actuel = { lot: lot.id, etat: 'depose', offre: 'serre', memoire: true, fin: jeu.e.t };
  jeu.e.reputation = 5; jeu.e.drapeaux.cofrac_ok = true; jeu.e.etalonneJusqua = 1e9; jeu.e.drapeaux.jaunes_absorbes = true;
  jeu.ouvrirPlis(); vrai(S.actuel.gagne, 'gagné'); const A = jeu.e.affaires.filter((a) => a.contrat); egal(A.length, lot.missions);
  vrai(A.every((a) => a.etape === 'aPlanifier'));
  const prix = A[0].prix, rep = jeu.e.reputation; jeu.e.t = S.contrats[0].fin + 1; jeu.majAppelsOffres();
  vrai(S.contrats[0].retard); egal(A[0].prix, Math.round(prix * 0.75 / 10) * 10); vrai(jeu.e.reputation < rep);
  for (const a of A) { a.etape = 'aEncaisser'; jeu.encaisser(a.id); } vrai(S.contrats[0].clos, 'contrat clos');
});
test('les Jaunes cassent davantage leurs prix quand les Bleus montent', () => {
  const C = D.appelsOffres.concurrents.jaunes; const f = (p) => Math.max(C.prixMin, C.prixFacteur - C.agressiviteParPart * Math.max(0, p - 5));
  vrai(f(30) < f(5), 'plus agressifs'); vrai(f(200) >= C.prixMin, 'plancher');
});
test('débauchage : augmenter le meilleur technicien, ou le perdre', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push(...D.scenes.scenes.filter((s) => s.id !== 'debauchage_jaunes').map((s) => s.id)); jeu.e.scenesReport.rumeur_jaunes = 1e9;
  jeu.e.periodiques = { audit_cofrac: 1e9, audit_securite: 1e9, audit_qualite: 1e9, frais_gestion: 1e9 }; jeu.embaucher('sonia', true);
  const s = jeu.e.equipe.find((x) => x.id === 'sonia'); const sal = jeu.salaire(s); jeu.e.parts.bleus = 20; jeu.tick(0.1);
  egal(jeu.e.scene && jeu.e.scene.id, 'debauchage_jaunes'); jeu.choisir('augmenter'); egal(jeu.salaire(s), Math.round(sal * 1.2 / 10) * 10);
  jeu.appliquer({ perdreMeilleur: true }); vrai(!jeu.e.equipe.includes(s), 'parti');
});
test('contre-offre des Jaunes sur un devis en attente', () => {
  const jeu = finTuto(); jeu.e.scenesVues.push(...D.scenes.scenes.filter((s) => s.id !== 'contre_offre_jaunes').map((s) => s.id)); jeu.e.scenesReport.rumeur_jaunes = 1e9;
  jeu.e.periodiques = { audit_cofrac: 1e9, audit_securite: 1e9, audit_qualite: 1e9, frais_gestion: 1e9 }; jeu.e.stats.missions = 6; jeu.hasard = () => 0.01;
  jeu.e.prochainAppel = 0; jeu.tick(0.1); const a = jeu.e.affaires.find((x) => x.etape === 'appel'); jeu.envoyerDevis(a.id, 'normal'); const p = a.prix; jeu.tick(0.1);
  egal(jeu.e.scene && jeu.e.scene.id, 'contre_offre_jaunes'); jeu.choisir('aligner'); egal(a.prix, Math.round(p * 0.8 / 10) * 10);
});

console.log('La ville grandit');
test('quartier : fermé, puis ouvert contre paiement, entreprises après leur chantier', () => {
  const jeu = finTuto(); sansScenes(jeu); const q = jeu.quartier('nord');
  const c = D.clients.clients.find((x) => x.id === 'plasturgie_ried');
  vrai(!jeu.clientInstalle(c), 'pas encore là'); vrai(!jeu.quartierOuvrable('nord'), 'conditions');
  jeu.e.stats.missions = q.conditions.missions; jeu.e.reputation = q.conditions.reputation; jeu.e.argent = q.prix + 100;
  vrai(jeu.quartierOuvrable('nord')); const a0 = jeu.e.argent; vrai(jeu.ouvrirQuartier('nord')); egal(jeu.e.argent, a0 - q.prix);
  const b = D.ville.batiments.find((x) => x.id === c.batiment); egal(jeu.etatBatiment(b)[0], 'chantier');
  vrai(!jeu.clientInstalle(c), 'chantier'); jeu.e.t = jeu.chantiersE()[b.id].fin + 1; vrai(jeu.clientInstalle(c), 'installé'); egal(jeu.etatBatiment(b)[0], 'visible');
  vrai(!jeu.ouvrirQuartier('nord'), 'pas deux fois');
});
test('les clients des quartiers fermés n’appellent jamais', () => {
  const jeu = finTuto(); sansScenes(jeu); const fermes = new Set(D.clients.clients.filter((c) => (D.ville.batiments.find((b) => b.id === c.batiment) || {}).quartier).map((c) => c.id));
  for (let i = 0; i < 40; i++) { const c = jeu.prochainClient(); vrai(!c || !fermes.has(c.id), 'client fermé'); }
});
test('déménagement : chantier des nouveaux bâtiments de l’agence', () => {
  const jeu = finTuto(); jeu.e.argent = 1e6; jeu.demenager(); const b = D.ville.batiments.find((x) => x.local === jeu.e.local); egal(jeu.etatBatiment(b)[0], 'chantier');
});
test('rachat des Jaunes proposé par le joueur sous le seuil', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.parts.jaunes = 30; vrai(!jeu.rachatPossible()); jeu.e.parts.jaunes = 10; vrai(jeu.rachatPossible());
  vrai(jeu.proposerRachat()); egal(jeu.e.scene.id, 'rachat_jaunes'); jeu.e.argent = 1e5; jeu.choisir('racheter'); vrai(jeu.e.drapeaux.jaunes_absorbes); vrai(!jeu.rachatPossible());
});

console.log('Économie et équipe');
test('charges continues : salaires chargés, loyer, véhicules, frais fixes', () => {
  const jeu = finTuto(); sansScenes(jeu); const d = jeu.detailCharges(); egal(d.total, d.salaires + d.loyer + d.vehicules + d.fixes);
  vrai(jeu.chargesParMinute() > 0); const a0 = jeu.e.argent; const c = jeu.chargesParMinute(); avancer(jeu, 60.5);
  vrai(Math.abs((a0 - jeu.e.argent) - c) <= 2 + jeu.revenuParMinute(), 'une minute de charges');
});
test('rédaction confiée : rédacteur occupé, relecture plus longue mais plus sûre', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.embaucher('sonia', true); const s = jeu.e.equipe.find((x) => x.id === 'sonia'); const moi = jeu.e.equipe.find((x) => x.joueur);
  s.etoiles = 1; moi.etoiles = 3;
  const a = { id: 'r1', client: 'fonderie_kessler', etape: 'rapport', tech: 'sonia' }; jeu.e.affaires.push(a);
  const seul = jeu.dureeRedaction('standard', 'sonia', null), relu = jeu.dureeRedaction('standard', 'sonia', moi.id); vrai(relu > seul, 'relecture plus longue');
  jeu.rediger('r1', 'standard', 'sonia', moi.id); vrai(!jeu.techniciensLibres().some((x) => x.id === 'sonia' || x.id === moi.id), 'occupés');
  jeu.hasard = () => 0.99; const xp = s.xp || 0; avancer(jeu, a.duree + 0.5); egal(a.etape, 'attentePaiement'); vrai((s.xp || 0) > xp, 'tutorat : le rédacteur progresse');
});
test('demande d’augmentation à l’étoile : salaire gelé jusqu’à la réponse', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.scenesVues = jeu.e.scenesVues.filter((x) => x !== 'demande_augmentation'); jeu.embaucher('sonia', true);
  const s = jeu.e.equipe.find((x) => x.id === 'sonia'); s.etoiles = 2; const avant = jeu.salaire(s); jeu.gagnerEtoile(s, 'test');
  egal(jeu.salaire(s), avant, 'gelé'); jeu.tick(0.1); egal(jeu.e.scene && jeu.e.scene.id, 'demande_augmentation');
  jeu.choisir('non'); egal(jeu.salaire(s), avant); egal(s.mecontent, 1);
  jeu.gagnerEtoile(s, 'test'); jeu.tick(0.1); jeu.choisir('oui'); egal(jeu.salaire(s), Math.round(D.reglages.salaires.technicien[s.etoiles] / 10) * 10);
});
test('démission : retenir ou laisser partir', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.scenesVues = jeu.e.scenesVues.filter((x) => x !== 'demission'); jeu.embaucher('sonia', true);
  const s = jeu.e.equipe.find((x) => x.id === 'sonia'); s.veutPartir = true; jeu.tick(0.1); egal(jeu.e.scene && jeu.e.scene.id, 'demission');
  const sal = jeu.salaire(s); jeu.choisir('retenir'); vrai(jeu.salaire(s) > sal); vrai(!s.veutPartir);
  s.veutPartir = true; jeu.tick(0.1); jeu.choisir('laisser'); vrai(!jeu.e.equipe.includes(s), 'parti');
});
test('client fâché : part chez les Jaunes un moment, puis revient', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.humeur('menuiserie_dubois', -1); jeu.humeur('menuiserie_dubois', -2);
  vrai(jeu.clientFache('menuiserie_dubois')); for (let i = 0; i < 20; i++) { const c = jeu.prochainClient(); vrai(!c || c.id !== 'menuiserie_dubois'); }
  jeu.e.t += D.reglages.humeur.departSecondes + 1; vrai(!jeu.clientFache('menuiserie_dubois'));
});
test('panne : garage et véhicule immobilisé', () => {
  const jeu = finTuto(); sansScenes(jeu); const v = jeu.vehiculesLibres(); jeu.e.pannes = [{ fin: jeu.e.t + 100 }]; egal(jeu.vehiculesLibres(), v - 1); jeu.e.t += 101; egal(jeu.vehiculesLibres(), v);
});

console.log('Planning de l’équipe');
test('file d’un technicien : départ automatique, puis la suivante en tournée', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.vehicules = 3; jeu.e.pompes = 10; const moi = jeu.e.equipe[0];
  const A = ['fonderie_kessler', 'menuiserie_dubois'].map((c, i) => { const a = { id: 'F' + i, client: c, etape: 'aPlanifier', prix: 1000, niveau: 'normal', debut: 0, fin: null }; jeu.e.affaires.push(a); return a; });
  vrai(jeu.mettreEnFile('F0', moi.id)); vrai(jeu.mettreEnFile('F1', moi.id)); egal(jeu.frise(moi.id).filter((b) => b.type === 'file').length, 2);
  jeu.tick(0.1); egal(A[0].etape, 'mission'); egal(jeu.fileDe(moi.id).join(), 'F1');
  egal(jeu.frise(moi.id)[1].tournee, true, 'fonderie et menuiserie sont à l’est');
  avancer(jeu, A[0].duree + 0.5); egal(A[1].etape, 'mission'); vrai(A[1].tournee, 'tournée'); 
});
test('retirer une mission de la file', () => {
  const jeu = finTuto(); sansScenes(jeu); const a = { id: 'G', client: 'hopital_mirabelles', etape: 'aPlanifier', prix: 900, debut: 0, fin: null }; jeu.e.affaires.push(a);
  jeu.e.vehicules = 0; jeu.mettreEnFile('G', jeu.e.equipe[0].id); jeu.tick(0.1); egal(a.etape, 'aPlanifier', 'pas de voiture : elle attend');
  jeu.retirerDeFile('G'); egal(jeu.techDeFile('G'), null);
});

console.log('Imprévus et concurrents');
test('imprévu sur le chantier : effet sur la mission et sur l’humeur du client', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.drapeaux.premierDevis = true;
  jeu.e.scenesVues = jeu.e.scenesVues.filter((x) => x !== 'chantier_absent');
  for (const s of D.scenes.scenes) if (s.id !== 'chantier_absent') jeu.e.scenesVues.push(s.id);
  const a = { id: 'X', client: 'menuiserie_dubois', etape: 'mission', prix: 1000, debutMission: jeu.e.t - 100, duree: 150, fin: jeu.e.t + 50 }; jeu.e.affaires.push(a);
  jeu.hasard = () => 0.01; jeu.verifierScenes(); egal(jeu.e.scene && jeu.e.scene.id, 'chantier_absent');
  const fin = a.fin; jeu.choisir('directeur'); egal(a.fin, fin + 5); egal(jeu.humeurDe('menuiserie_dubois'), -1);
});
test('les Rouges n’attaquent qu’après le rachat des Jaunes', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.scenesVues = jeu.e.scenesVues.filter((x) => x !== 'rouges_prix');
  jeu.e.periodiques = { rouges_prix: 0 }; jeu.verifierScenes(); vrai(!jeu.e.scene || jeu.e.scene.id !== 'rouges_prix', 'pas avant');
  jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.periodiques.rouges_prix = 0; jeu.verifierScenes(); egal(jeu.e.scene && jeu.e.scene.id, 'rouges_prix');
});

console.log('Matériel, prospection, saisons, intérim');
test('équipement spécial : acheté une fois, raccourcit le labo', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.argent = 50000; const b0 = jeu.bonus('labo');
  vrai(jeu.acheterAmelioration('analyseur_portable')); vrai(!jeu.acheterAmelioration('analyseur_portable'), 'une seule fois');
  vrai(Math.abs(jeu.bonus('labo') - b0 - 0.45) < 1e-9);
  vrai(jeu.acheterAmelioration('pompes_haut_debit')); egal(jeu.bonus('mission', 'rejets'), jeu.bonus('mission', 'rejets'));
  vrai(jeu.bonus('mission', 'vlep') > jeu.bonus('mission', 'rejets'), 'pompes : VLEP seulement');
});
test('mailing : les clients du secteur visé appellent en priorité', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.argent = 50000; vrai(jeu.prospecter('mailing', 'est'));
  for (let i = 0; i < 5; i++) { const c = jeu.prochainClient(); if (c) egal(c.secteur, 'est'); }
  vrai(!jeu.prospecter('mailing', 'ouest'), 'pas deux fois en même temps');
});
test('salon et saison : appels plus fréquents', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.hasard = () => 0.5; jeu.e.argent = 50000;
  jeu.planifierAppel(); const d0 = jeu.e.prochainAppel - jeu.e.t; jeu.prospecter('salon'); const d1 = jeu.e.prochainAppel - jeu.e.t;
  vrai(d1 < d0 * 0.7, 'salon : ' + d0 + ' -> ' + d1);
});
test('intérimaire : payé d’avance, repart à la fin', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.argent = 50000; const n = jeu.e.equipe.length; const c0 = jeu.chargesParMinute();
  const t = jeu.appelerInterim(); vrai(t); egal(jeu.e.equipe.length, n + 1); egal(jeu.salaire(t), 0); egal(jeu.chargesParMinute(), c0);
  vrai(!jeu.appelerInterim(), 'un à la fois'); jeu.e.t = t.interim + 1; jeu.tick(0.1); egal(jeu.e.equipe.length, n);
});

console.log('Défis du jour et bilan');
test('trois défis par jour, de types différents, réussis puis récupérés', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.tick(0.1);
  const L = jeu.defisDuJour(); egal(L.length, 3); egal(new Set(L.map((d) => d.type)).size, 3);
  jeu.e.defis.liste = [{ id: 'missions3', fait: false, recupere: false }];
  jeu.e.stats.missions += 3; jeu.tick(0.1); vrai(jeu.e.defis.liste[0].fait, 'réussi');
  const a0 = jeu.e.argent; egal(jeu.recupererDefi('missions3'), 600); egal(jeu.recupererDefi('missions3'), 0, 'une fois');
  vrai(jeu.e.argent >= a0 + 600 - 50);
});
test('sans retard : un retard dans la journée fait échouer le défi', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.tick(0.1); jeu.e.defis.liste = [{ id: 'sansRetard', fait: false, recupere: false }];
  jeu.e.stats.missions += 3; jeu.e.stats.retards = (jeu.e.stats.retards || 0) + 1; jeu.tick(0.1); vrai(!jeu.e.defis.liste[0].fait);
});
test('fin de journée : bilan, prime si les trois défis sont réussis, nouveaux défis', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.tick(0.1); for (const x of jeu.e.defis.liste) x.fait = true;
  jeu.e.stats.chiffre += 4000; const j0 = jeu.e.defis.jour; const h0 = Date.now();
  jeu._horloge = () => h0 + 86400000; jeu.e.t += 30; jeu.tick(0.1); // 1.0 : les défis changent à minuit (vraie date)
  vrai(jeu.e.bilanJour && jeu.e.bilanJour.bonus, 'bilan'); vrai(jeu.e.bilanJour.depenses > 0, 'charges comptées'); egal(jeu.e.bilanJour.reussis, 3); vrai(jeu.e.defis.jour > j0, 'nouveaux défis');
  const a0 = jeu.e.argent; egal(jeu.fermerBilan(), D.defis.bonusTroisDefis.argent); egal(jeu.e.argent, a0 + D.defis.bonusTroisDefis.argent); egal(jeu.e.bilanJour, null);
});

console.log('Accréditations');
test('accréditation : verrouillée puis achetée, ses clients appellent et la mission se lance', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.argent = 50000;
  jeu.e.reputation = 2; vrai(!jeu.acheterAccreditation('aeration'), 'réputation trop basse');
  jeu.e.reputation = 4.5; jeu.e.stats.missions = 40; vrai(jeu.acheterAccreditation('aeration')); vrai(!jeu.acheterAccreditation('aeration'), 'une fois');
  vrai(jeu.e.metiers.includes('aeration'));
  const vus = new Set(); for (let i = 0; i < 40; i++) { const c = jeu.prochainClient(); if (c) { vus.add(c.metier); jeu.e.indexClient++; } }
  vrai(vus.has('aeration'), 'clients aération : ' + [...vus]);
  const c = D.clients.clients.find((x) => x.metier === 'aeration'); const a = { client: c.id };
  egal(jeu.metierDe(a).id, 'aeration'); egal(jeu.manque(a), null);
  const af = { id: 'Z1', client: c.id, etape: 'mission', prix: 900, techs: [] }; jeu.e.affaires.push(af); const ar0 = jeu.e.argent; jeu.finMission(af); egal(af.etape, 'labo'); egal(af.duree, 1, 'pas de labo'); vrai(jeu.e.argent >= ar0 - 1000);
});
test('chaque bâtiment a une position et une échelle (sinon il est invisible)', () => {
  for (const b of D.ville.batiments) vrai(Number.isFinite(b.x) && Number.isFinite(b.z) && b.echelle > 0 && b.modele, b.id);
});
test('chaque client a un bâtiment qui existe et un métier connu', () => {
  for (const c of D.clients.clients) { vrai(D.ville.batiments.some((b) => b.id === c.batiment), c.id + ' bâtiment'); vrai(D.metiers.metiers.some((m) => m.id === c.metier && m.actionPose), c.id + ' métier'); }
  egal(new Set(D.clients.clients.map((c) => c.batiment)).size, D.clients.clients.length, 'un client par bâtiment');
});

console.log('Pièces ajoutées après la création de la partie');
test('une pièce absente de la sauvegarde monte bien d’une étoile', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.argent = 50000; delete jeu.e.pieces.stock;
  vrai(jeu.ameliorerPiece('stock')); egal(jeu.e.pieces.stock, 2); vrai(jeu.ameliorerPiece('stock')); egal(jeu.e.pieces.stock, 3);
  jeu.e.pieces.labo = NaN; vrai(Number.isFinite(jeu.valeur('etoilesPieces')), 'objectif étoiles des pièces calculable');
});
test('sauvegarde ancienne : pièces manquantes complétées, achat perdu (NaN) rendu', () => {
  const jeu = finTuto(); delete jeu.e.pieces.reunion; jeu.e.pieces.labo = NaN;
  const s = JSON.parse(serialiser(jeu.e)); const r = deserialiser(JSON.stringify(s), D);
  egal(r.pieces.reunion, 1); egal(r.pieces.labo, 2);
});

console.log('Conseils de Gérard');
test('chaque onglet de l’agence a son conseil', () => {
  for (const k of Object.keys(D.textes.ui.agence.onglets)) vrai(D.textes.conseils['agence_' + k], 'conseil agence_' + k);
  for (const k of ['objectifs', 'missions', 'devis', 'rapport', 'planning']) vrai(D.textes.conseils[k], 'conseil ' + k);
});

console.log('Gérants et absence');
test('sans gérant tout s’arrête ; avec les trois premiers, l’agence gagne en ton absence', () => {
  const fait = (gerants) => {
    const jeu = finTuto(); sansScenes(jeu); for (const s of D.scenes.scenes) jeu.e.scenesReport[s.id] = 1e12;
    jeu.e.stats.missions = 5; jeu.e.prochainAppel = 0; for (const g of gerants) vrai(jeu.embaucherGerant(g), g);
    const a0 = jeu.e.argent; const r = jeu.simulerAbsence(48 * 3600);
    egal(jeu.e.argent, a0, 'rien ne bouge sur le compte avant Récolter');
    egal(r.encaisse - r.charges - r.frais, r.gain, 'bilan juste');
    return r;
  };
  const sans = fait([]), avec = fait(['secretaire', 'chefProjet', 'qualite']);
  egal(sans.missions, 0); vrai(avec.missions > 8, 'missions : ' + avec.missions); vrai(avec.gain > 0, 'gain : ' + JSON.stringify(avec));
});
test('gérant : débloqué au nombre de missions, sans frais, salaire dans les charges', () => {
  const jeu = finTuto(); jeu.e.stats.missions = 0; vrai(!jeu.embaucherGerant('secretaire'), 'verrouillé');
  jeu.e.stats.missions = 3; const a0 = jeu.e.argent, c0 = jeu.chargesParMinute();
  vrai(jeu.embaucherGerant('secretaire')); egal(jeu.e.argent, a0, 'sans frais'); vrai(jeu.chargesParMinute() > c0, 'salaire compté');
});
test('quand tu joues, la secrétaire te laisse le temps de répondre', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.stats.missions = 3; jeu.embaucherGerant('secretaire');
  jeu.nouvelAppel(); const a = jeu.e.affaires.find((x) => x.etape === 'appel'); vrai(a);
  jeu.tick(5); egal(a.etape, 'appel', 'pas tout de suite'); for (let i = 0; i < 30; i++) jeu.tick(1); vrai(a.etape !== 'appel', 'devis envoyé par Martine');
});

console.log('Jalons et formation des gérants');
test('jalon : à 10 missions du métier, missions plus rapides et devis plus chers', () => {
  const jeu = finTuto(); const c = D.clients.clients.find((x) => x.metier === 'vlep');
  const p0 = jeu.prixDevis(c, 'normal'), b0 = jeu.bonus('mission', 'vlep');
  jeu.e.parMetier = { vlep: 10 }; egal(jeu.niveauJalon('vlep'), 1);
  vrai(jeu.prixDevis(c, 'normal') > p0, 'prix'); vrai(jeu.bonus('mission', 'vlep') > b0, 'vitesse');
  egal(jeu.niveauJalon('rejets'), 0, 'chaque métier a ses jalons');
});
test('jalon : compté à la fin de chaque mission, annoncé au passage du seuil', () => {
  const jeu = finTuto(); let annonce = null; jeu.on('jalon', (x) => { annonce = x; });
  const c = D.clients.clients.find((x) => x.metier === 'vlep'); jeu.e.parMetier = { vlep: 9 };
  const a = { id: 'J1', client: c.id, etape: 'mission', prix: 1000 }; jeu.e.affaires.push(a); jeu.finMission(a);
  egal(jeu.e.parMetier.vlep, 10); vrai(annonce && annonce.metier === 'vlep', 'annonce');
});
test('former un gérant : jusqu’au niveau 3', () => {
  const jeu = finTuto(); jeu.e.stats.missions = 5; jeu.e.argent = 100000; jeu.embaucherGerant('secretaire');
  vrai(jeu.formerGerant('secretaire')); egal(jeu.niveauGerant('secretaire'), 2);
  vrai(jeu.formerGerant('secretaire')); vrai(!jeu.formerGerant('secretaire'), 'niveau max');
  vrai(!jeu.formerGerant('qualite'), 'pas embauchée');
});

console.log('Prestige');
test('prestige : verrouillé avant le rachat des Jaunes, puis il faut le prix de la région', () => {
  const jeu = finTuto(); const r = D.regions.regions.find((x) => x.id !== jeu.e.region);
  egal(jeu.etatRegion(jeu.e.region), 'ouverte'); egal(jeu.etatRegion(r.id), 'avantRachat'); egal(jeu.ouvrirRegion(r.id), null);
  jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.argent = r.prix - 1; egal(jeu.etatRegion(r.id), 'pasAssez');
  jeu.e.argent = r.prix; egal(jeu.etatRegion(r.id), 'possible');
});
test('prestige : nouvelle ville, on garde nom, métiers, jalons ; bonus pour toujours', () => {
  const jeu = finTuto(); const r = D.regions.regions.find((x) => x.id !== jeu.e.region);
  jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.argent = r.prix + 99999; jeu.e.metiers = ['vlep', 'aeration']; jeu.e.parMetier = { vlep: 30 }; jeu.e.stats.missions = 120; jeu.e.scenesVues = ['l_argent', 'premiere_recrue', 'rachat_jaunes']; jeu.e.drapeaux.matelas = true;
  const c = D.clients.clients.find((x) => x.metier === 'vlep'); const p0 = jeu.prixDevis(c, 'normal');
  const n = jeu.ouvrirRegion(r.id); vrai(n, 'ouverte');
  egal(n.region, r.id); egal(n.ville, r.villes[0]); egal(n.nomEntreprise, 'Test'); egal(n.reseau.length, 1); egal(n.reseau[0].missions, 120);
  egal(n.metiers.join(), 'vlep,aeration'); egal(n.parMetier.vlep, 30); egal(n.stats.missions, 0); vrai(!n.drapeaux.jaunes_absorbes, 'Jaunes à racheter');
  egal(n.argent, D.reglages.depart.argent + D.reglages.prestige.argentParAgence);
  const j2 = new Jeu(D, n); vrai(j2.prixDevis(c, 'normal') > p0, 'devis plus chers'); vrai(!j2.tutoriel, 'pas de tutoriel');
  j2.e.stats.missions = 1; vrai(j2.embaucherGerant('comptable'), 'gérants dès la 1re mission');
  egal(j2.etatRegion(jeu.e.region), 'ouverte', 'ancienne région dans le réseau');
  egal(n.scenesVues.join(), 'l_argent', 'histoire gardée, recrues et rachat rejoués'); egal(n.drapeaux.matelas, true);
});
test('prestige : la sauvegarde garde le réseau', () => {
  const jeu = finTuto(); const r = D.regions.regions.find((x) => x.id !== jeu.e.region);
  jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.argent = r.prix; const n = jeu.ouvrirRegion(r.id);
  const s = deserialiser(serialiser(n), D); egal(s.reseau.length, 1); egal(s.region, r.id);
});

console.log('Règles des régions');
test('règles : région de départ neutre ; Normandie devis +25 %, signature −8 points', () => {
  const jeu = finTuto(); const c = D.clients.clients.find((x) => x.metier === 'vlep');
  egal((jeu.reglesRegion() || {}).atout, undefined, 'départ sans atout :'); const p0 = jeu.prixDevis(c, 'normal');
  jeu.e.region = 'normandie'; vrai(Math.abs(jeu.prixDevis(c, 'normal') / p0 - 1.25) < 0.02, 'prix'); egal(jeu.regle('chance', 0), -0.08);
});
test('règles : Corse cumule durée et appels ; Provence change les saisons ; Île-de-France les charges', () => {
  const jeu = finTuto(); jeu.e.region = 'corse'; egal(jeu.regle('duree', 1), 1.15); egal(jeu.regle('appels', 1), 0.7);
  jeu.e.region = 'paca'; const s = jeu.regle('saisons', null); egal(s[7], 1.5); egal(s[1], 0.75);
  jeu.e.region = 'grand_est'; const c0 = jeu.chargesParMinute(); jeu.e.region = 'ile_de_france'; vrai(jeu.chargesParMinute() > c0 * 1.25, 'charges');
});
test('règles : chaque région a sa règle du jeu ; sauf le départ, un atout et une contrainte expliqués', () => {
  for (const r of D.regions.regions) { vrai(r.regles && r.regles.mecanique && r.regles.mecanique.texte, 'règle du jeu : ' + r.id); if (r.id === D.regions.regionDepart) { vrai(!r.regles.atout, r.id); continue; } vrai(r.regles.atout.texte && r.regles.contrainte.texte, r.id); }
});

console.log('Combos');
const missionPrete = (jeu, clientId) => { const c = D.clients.clients.find((x) => x.id === clientId); const a = { id: 'C' + Math.random(), client: c.id, etape: 'aPlanifier', prix: 2000, niveau: 'normal' }; jeu.e.affaires.push(a); return a; };
test('combo trait : un travailleur pour une collectivité touche une prime, annoncée une fois', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.pompes = 10; jeu.e.vehicules = 3; let annonces = 0; jeu.on('combo', () => annonces++);
  const a = missionPrete(jeu, 'lycee_metiers_bois'); jeu.e.equipe[0].traits = ['travailleur'];
  const c = D.clients.clients.find((x) => x.id === 'lycee_metiers_bois'); if (c.metier !== jeu.e.metier && !jeu.e.metiers.includes(c.metier)) jeu.e.metiers.push(c.metier);
  vrai(jeu.lancerMission(a.id), 'lancée'); vrai((a.combos || []).includes('mairie'), 'combo'); egal(a.prix, 2160); egal(jeu.e.combos.mairie, 1); egal(annonces, 1);
});
test('combo habitué : au 4e passage chez le même client, mission plus courte', () => {
  const jeu = finTuto(); const t = jeu.e.equipe[0]; t.traits = [];
  const a1 = missionPrete(jeu, 'fonderie_kessler'); const sans = jeu.combosPour(a1, [t]).map((k) => k.id);
  vrai(!sans.includes('habitue'));
  for (let i = 0; i < 3; i++) jeu.compterAffinites({ client: 'fonderie_kessler', tech: t.id, techs: [t.id] });
  vrai(jeu.combosPour(a1, [t]).some((k) => k.id === 'habitue'), 'habitué');
});
test('combo binôme : deux techniciens qui ont fait 3 missions ensemble', () => {
  const jeu = finTuto(); const t = jeu.e.equipe[0]; t.traits = []; const b = { id: 'bob', prenom: 'Bob', etoiles: 2, traits: [] }; jeu.e.equipe.push(b);
  for (let i = 0; i < 3; i++) jeu.compterAffinites({ client: 'incinerateur', techs: [t.id, b.id] });
  const a = missionPrete(jeu, 'incinerateur'); vrai(jeu.combosPour(a, [t, b]).some((k) => k.id === 'binome'));
  vrai(!jeu.combosPour(a, [t]).some((k) => k.id === 'binome'), 'seul : pas de binôme');
});

console.log('Point du jour');
test('point du jour : 3 priorités au plus, la secrétaire proposée dès 3 missions, rien pendant le tutoriel', () => {
  const jeu = finTuto(); jeu.e.stats.missions = 3; jeu.e.argent = 0;
  const L = jeu.prioritesDuJour(); vrai(L.length >= 1 && L.length <= 3); vrai(L.some((p) => p.id === 'gerant' && p.v.prenom === 'Martine'), JSON.stringify(L));
  for (const p of L) vrai(D.textes.ui.pointJour[p.id], 'texte ' + p.id);
  const t0 = new Jeu(D, nouvelEtat(D)); egal(t0.prioritesDuJour().length, 0);
});
test('point du jour : région ouvrable et formation abordable remontent', () => {
  const jeu = finTuto(); jeu.e.stats.missions = 20; jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.argent = 100000;
  for (const g of D.reglages.gerants.liste) jeu.embaucherGerant(g.id);
  const ids = jeu.prioritesDuJour().map((p) => p.id); vrai(ids.includes('region') || ids.includes('formation'), ids.join());
});

test('pastille /min : 10 min de jeu et 5 000 € encaissés donnent ~500 €/min, pas 83', () => {
  const jeu = finTuto(); jeu.e.t = 5000; jeu.debutSession = 4400; jeu.e.encaissements = [{ t: 4500, montant: 2500 }, { t: 4900, montant: 2500 }];
  const r = jeu.revenuParMinute() - Math.round(jeu.revenuPassifParMinute()); vrai(r >= 495 && r <= 505, 'r=' + r);
});

console.log('Étoiles de la ville');
test('étoiles de ville : rachat puis chiffre, gardées pour toujours et après un prestige, devis plus chers', () => {
  const jeu = finTuto(); sansScenes(jeu); const c = D.clients.clients.find((x) => x.metier === 'vlep'); const p0 = jeu.prixDevis(c, 'normal');
  let n = 0; jeu.on('etoileVille', () => n++);
  jeu.e.drapeaux.jaunes_absorbes = true; jeu.majEtoilesVille(); egal(n, 1);
  jeu.e.stats.chiffre = 300000; jeu.majEtoilesVille(); egal(n, 2); jeu.majEtoilesVille(); egal(n, 2, 'une seule fois');
  egal(jeu.etoilesReseau(), 2); vrai(jeu.prixDevis(c, 'normal') > p0, 'prix');
  jeu.e.stats.chiffre = 0; vrai(jeu.etoilesVille()[1].fait, 'gardée');
  const r = D.regions.regions.find((x) => x.id !== jeu.e.region); jeu.e.argent = r.prix; const nv = jeu.ouvrirRegion(r.id);
  const j2 = new Jeu(D, nv); egal(j2.etoilesReseau(), 2); egal(j2.etoilesVille().filter((x) => x.fait).length, 0, 'nouvelle ville à zéro');
});

console.log('Événement de la semaine');
test('semaine : change chaque lundi, objectif compté depuis le début, prime une seule fois', () => {
  const jeu = finTuto(); sansScenes(jeu); const L = D.reglages.semaines.liste;
  let now = Date.UTC(2026, 11, 14, 9); jeu._horloge = () => now; // lundi
  const ev = jeu.semaine(); vrai(!!ev); now += 6 * 86400000; egal(jeu.semaine().id, ev.id, 'dimanche = même semaine'); now -= 6 * 86400000;
  let annonces = 0, finies = 0; jeu.on('semaine', () => annonces++); jeu.on('semaineFinie', () => finies++);
  jeu.majSemaine(); egal(annonces, 1);
  const o = ev.objectif; const plus = (k) => { if (o.stat.startsWith('metier:')) jeu.e.parMetier[o.stat.slice(7)] = (jeu.e.parMetier[o.stat.slice(7)] || 0) + k; else jeu.e.stats[o.stat] = (jeu.e.stats[o.stat] || 0) + k; };
  plus(o.n - 1); jeu.majSemaine(); egal(jeu.recupererSemaine(), 0, 'pas encore');
  plus(1); jeu.majSemaine(); egal(finies, 1); const a0 = jeu.e.argent; egal(jeu.recupererSemaine(), ev.prime); egal(jeu.e.argent, a0 + ev.prime); egal(jeu.recupererSemaine(), 0, 'une fois');
  now += 7 * 86400000; jeu.majSemaine(); vrai(jeu.semaine().id !== ev.id, 'nouvelle'); egal(jeu.etatSemaine().valeur, 0); egal(annonces, 2); vrai(L.length >= 4);
});
test('semaine : son effet passe par les règles (appels, prix)', () => {
  const jeu = finTuto(); const ev = D.reglages.semaines.liste.find((x) => x.effet.prix); const i = D.reglages.semaines.liste.indexOf(ev);
  jeu._horloge = () => ((i + D.reglages.semaines.liste.length * 4000) * 7 - 3) * 86400000 + 1000; egal(jeu.semaine().id, ev.id);
  const c = D.clients.clients[0]; const p = jeu.prixDevis(c, 'normal'); jeu._horloge = () => null;
  egal(jeu.semaine(), null); vrai(p > jeu.prixDevis(c, 'normal'), 'canicule plus chère');
});

console.log('Album des clients');
test('fidélité : étoiles à 3 / 8 / 15 missions, devis plus chers, annoncé, gardé au prestige', () => {
  const jeu = finTuto(); sansScenes(jeu); const c = D.clients.clients.find((x) => x.metier === 'vlep'); const p0 = jeu.prixDevis(c, 'normal');
  let ann = []; jeu.on('fidelite', (f) => ann.push(f.etoiles));
  jeu.compterClient(c.id); jeu.compterClient(c.id); egal(jeu.etoilesClient(c.id), 0); jeu.compterClient(c.id); egal(jeu.etoilesClient(c.id), 1);
  vrai(jeu.prixDevis(c, 'normal') > p0, 'prix'); for (let i = 0; i < 12; i++) jeu.compterClient(c.id); egal(jeu.etoilesClient(c.id), 3);
  egal(ann.join(','), '1,2,3'); jeu.compterClient(c.id); egal(ann.length, 3, 'plus rien au-delà');
  const r = D.regions.regions.find((x) => x.id !== jeu.e.region); jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.argent = r.prix; const nv = jeu.ouvrirRegion(r.id); vrai(!!nv, 'prestige'); const j2 = new Jeu(D, nv); egal(j2.etoilesClient(c.id), 3);
});

console.log('Déco de l’agence');
test('déco : achetée une fois, relève le moral au repos, missions plus rapides au calme', () => {
  const jeu = finTuto(); sansScenes(jeu); const r0 = jeu.reposMoral(); jeu.e.argent = 1e6;
  for (const x of jeu.decoListe()) { vrai(jeu.acheterDeco(x.id), x.id); vrai(!jeu.acheterDeco(x.id), 'une fois'); }
  vrai(jeu.reposMoral() >= D.reglages.moral.haut + 5, 'repos ' + jeu.reposMoral()); vrai(jeu.reposMoral() > r0);
  jeu.e.moral = 50; for (let i = 0; i < 40; i++) jeu.tick(60); egal(Math.round(jeu.e.moral), jeu.reposMoral()); egal(jeu.etatMoral(), 'haut');
  const pauvre = finTuto(); pauvre.e.argent = 0; vrai(!pauvre.acheterDeco('radio'));
});

console.log('Diplômes des techniciens');
test('diplôme : payé, technicien absent, puis missions du métier plus courtes ; places selon les étoiles', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.argent = 1e6; const t = jeu.e.equipe[0]; const m = 'aeration'; jeu.e.metiers.push(m); t.diplomes = [];
  t.etoiles = 1; egal(jeu.placesDiplome(t), 1); t.etoiles = 4; egal(jeu.placesDiplome(t), 3);
  t.etoiles = 1; vrai(jeu.passerDiplome(t.id, m)); vrai(!jeu.peutDiplomer(t, m), 'absent'); vrai(t.formationFin > jeu.e.t);
  let fini = 0; jeu.on('diplome', () => fini++); avancer(jeu, D.reglages.diplomes.dureeSecondes + 2); egal(fini, 1); vrai(jeu.aDiplome(t, m)); egal(t.etoiles, 1, 'pas d’étoile en plus');
  vrai(!jeu.peutDiplomer(t, m), 'déjà'); egal(jeu.placesDiplome(t), 1);
});

test('habilitation : un expert du métier (assez de missions) va 15 % plus vite qu’un simple habilité', () => {
  const duree = (avec) => {
    const jeu = finTuto(); sansScenes(jeu); jeu.e.moral = 60; jeu.e.prochainAppel = 0; jeu.tick(0.1);
    const a = jeu.e.affaires[0]; const t = jeu.e.equipe[0]; const m = jeu.metierDe(a).id; vrai(jeu.aDiplome(t, m), 'habilité au départ'); if (avec) t.xpMetier = { [m]: D.reglages.diplomes.expertMissions };
    a.etape = 'aPlanifier'; vrai(jeu.lancerMission(a.id), 'lancée'); return [a.duree, !!a.diplome];
  };
  const [d0, f0] = duree(false), [d1, f1] = duree(true); vrai(!f0 && f1); vrai(Math.abs(d1 / d0 - D.reglages.diplomes.duree) < 0.01, d1 / d0);
});

test('étoiles de ville : une ancienne agence du réseau reçoit l’étoile du rachat, sans annonce', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.reseau = [{ region: 'bretagne', ville: 'Rennes', missions: 40 }];
  let n = 0; jeu.on('etoileVille', () => n++); jeu.majEtoilesVille(); egal(n, 0); egal(jeu.etoilesReseau(), 1);
});

test('fin : treize régions ouvertes et Jaunes rachetés dans la dernière → scène empire complet', () => {
  let j = finTuto(); sansScenes(j);
  for (const r of D.regions.regions) { if (j.etatRegion(r.id) === 'ouverte') continue; j.e.drapeaux.jaunes_absorbes = true; j.e.argent = 1e9; j = new Jeu(D, j.ouvrirRegion(r.id)); j.e.drapeaux.tutorielFini = true; }
  vrai(j.empireComplet()); j.majEtoilesVille(); vrai(!j.e.drapeaux.empire_complet, 'pas avant le rachat');
  j.e.drapeaux.jaunes_absorbes = true; j.majEtoilesVille(); vrai(j.e.drapeaux.empire_complet); vrai(D.scenes.scenes.some((s) => s.id === 'empire_complet'));
});

console.log('Code de partie');
test('code de partie : aller-retour fidèle (accents compris), dernière visite remise à maintenant, codes faux refusés', () => {
  const jeu = finTuto(); jeu.e.nomEntreprise = 'Les Bleus d’Épinal'; jeu.e.argent = 123456; jeu.e.derniereVisite = 1;
  const code = exporterCode(jeu.e); vrai(code.startsWith('ME1.'));
  const e2 = importerCode(' ' + code + '\n', D, 999); vrai(!!e2); egal(e2.nomEntreprise, 'Les Bleus d’Épinal'); egal(e2.argent, 123456); egal(e2.derniereVisite, 999);
  egal(importerCode('bonjour', D), null); egal(importerCode('ME1.abc', D), null); egal(importerCode('ME1.' + btoa('{"a":1}'), D), null);
  egal(importerCode(code.slice(0, -10), D), null, 'tronqué');
});

console.log('Coffre et prix des régions');
test('coffre (anciennes parties sans temps réel) : plafonné ; agrandir coûte et augmente ; gardé au prestige', () => {
  const jeu = finTuto(); jeu.tempsReel = () => false; sansScenes(jeu); const cap = jeu.capaciteCoffre(); vrai(cap > 0);
  jeu.e.coffre = 0; jeu.absence = true; jeu.e.coffre = cap * 3; jeu.absence = false;
  const r = jeu.simulerAbsence(60); vrai(jeu.e.coffre <= cap, 'plafonné'); vrai(r.perdu > 0, 'perdu signalé');
  jeu.e.argent = 1e7; const p = jeu.prochainCoffre(); vrai(jeu.agrandirCoffre()); egal(jeu.capaciteCoffre(), p.capacite);
  jeu.e.drapeaux.jaunes_absorbes = true; const reg = D.regions.regions.find((x) => jeu.etatRegion(x.id) === 'possible'); const j2 = new Jeu(D, jeu.ouvrirRegion(reg.id)); j2.tempsReel = () => false; egal(j2.capaciteCoffre(), p.capacite);
});
test('prix des régions : grandit avec le réseau', () => {
  const jeu = finTuto(); const r = D.regions.regions.find((x) => x.prix > 0); const p0 = jeu.prixRegion(r);
  jeu.e.reseau = [{ region: 'a' }, { region: 'b' }]; vrai(jeu.prixRegion(r) > p0 * 2);
});

console.log('Offensives des rivaux');
test('offensive : se déclenche, gagnée avec assez de missions (prime + points), perdue sinon ; le chrono tourne aussi jeu fermé', () => {
  const F = D.reglages.offensives;
  const jeu = finTuto(); sansScenes(jeu); jeu.e.parts.jaunes = 40; jeu.e.offensiveDans = 1; jeu.hasard = () => 0;
  let ev = []; jeu.on('offensive', (x) => ev.push(x.fin));
  jeu.majOffensive(2); const O = jeu.offensive(); vrai(!!O, 'démarrée'); egal(O.camp, 'jaunes'); egal(ev[0], null);
  jeu.absence = true; jeu.tick(5); jeu.absence = false; egal(jeu.offensive().reste, O.duree - 5, 'tourne jeu fermé :');
  const a0 = jeu.e.argent, b0 = jeu.e.parts.bleus; jeu.e.stats.missions += O.missions; jeu.majOffensive(1);
  egal(jeu.offensive(), null); egal(ev[1], 'gagnee'); vrai(jeu.e.argent >= a0 + O.prime, 'prime'); vrai(jeu.e.parts.bleus > b0, 'points');
  const j2 = finTuto(); sansScenes(j2); j2.e.parts.jaunes = 40; j2.e.parts.bleus = 20; j2.e.offensiveDans = 1; j2.hasard = () => 0; j2.majOffensive(2);
  const b1 = j2.e.parts.bleus; j2.majOffensive(F.liste[0].duree + 1); egal(j2.offensive(), null); vrai(j2.e.parts.bleus < b1, 'perdue');
});
test('un camp racheté ne reprend plus de parts', () => {
  const jeu = finTuto(); jeu.e.drapeaux.jaunes_absorbes = true; const j0 = jeu.e.parts.jaunes; egal(jeu.deplacerParts('jaunes', { bleus: 1 }, 5), 0); egal(jeu.e.parts.jaunes, j0);
});

test('clients servis dans la ville : comptés, remis à zéro dans une nouvelle région (l’album, lui, reste)', () => {
  const jeu = finTuto(); const c = D.clients.clients[0]; jeu.compterClient(c.id); egal(jeu.e.servisVille[c.id], 1);
  jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.argent = 1e7; const reg = D.regions.regions.find((x) => jeu.etatRegion(x.id) === 'possible');
  const n = jeu.ouvrirRegion(reg.id); egal(Object.keys(n.servisVille || {}).length, 0); egal(n.parClient[c.id], 1);
});

test('jeu fermé sans gains : le coffre reste à zéro (plus de dette) ; ancienne dette effacée une seule fois', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.coffre = 0; jeu.e.affaires = []; jeu.e.prochainAppel = -1;
  jeu.e.clientsFideles = []; jeu.simulerAbsence(8 * 3600); vrai(jeu.e.coffre >= 0, 'coffre jamais négatif');
  jeu.e.argent = -158000; jeu.e.coffre = -5000; vrai(jeu.effacerDetteBug()); egal(jeu.e.argent, 0); egal(jeu.e.coffre, 0);
  jeu.e.argent = -10; egal(jeu.effacerDetteBug(), false); egal(jeu.e.argent, -10);
});

console.log('Tableau des demandes (1.0)');
test('demandes : triées par urgence, expirent au bout de 5 h réelles (chez les Jaunes), on peut en laisser une', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.prochainAppel = -1;
  jeu.nouvelAppel(); jeu.e.t += 10; jeu.nouvelAppel(); const L = jeu.demandes(); egal(L.length, 2); vrai(jeu.expireDans(L[0]) <= jeu.expireDans(L[1]), 'tri');
  egal(Math.round(jeu.expireDans(L[1]) * jeu.echelle() / 3600), 5, 'heures :');
  const ja = jeu.e.parts.jaunes; vrai(jeu.laisserAppel(L[1].id)); egal(L[1].etape, 'perdu'); vrai(jeu.e.parts.jaunes > ja, 'les Jaunes en profitent');
  let ex = 0; jeu.on('appelExpire', () => ex++); jeu.e.prochainAppel = -1;
  jeu.e.t = L[0].debut + D.reglages.rythme.appelExpireSecondes + 1; jeu.tick(0.1); egal(L[0].etape, 'perdu'); egal(ex, 1);
});
test('demandes : pas d’expiration pendant le tutoriel', () => {
  const jeu = new Jeu(D, nouvelEtat(D)); avancer(jeu, 9); const a = jeu.e.affaires[0]; egal(jeu.expireDans(a), Infinity); vrai(!jeu.laisserAppel(a.id), 'pas de laisser au tutoriel');
});

console.log('Heures de bureau et planning automatique (1.0)');
const aHeure = (h, m = 0) => { const d = new Date(2026, 11, 21, h, m); return d.getTime(); };
test('heures de bureau : pas de départ en mission la nuit, départ à l’ouverture', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.prochainAppel = -1; jeu.e.semaine = { n: -1 };
  const a = { id: 'H1', client: 'fonderie_kessler', etape: 'aPlanifier', prix: 2000 }; jeu.e.affaires.push(a);
  jeu._horloge = () => aHeure(22); egal(jeu.manque(a), 'horaires'); vrai(!jeu.lancerMission(a.id), 'pas la nuit');
  jeu._horloge = () => aHeure(9); egal(jeu.manque(a), null); vrai(jeu.lancerMission(a.id), 'le matin');
});
test('absence de 20 h à 9 h : la mission en file part à 7 h 30, pas avant', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.prochainAppel = -1;
  const a = { id: 'H2', client: 'fonderie_kessler', etape: 'aPlanifier', prix: 2000 }; jeu.e.affaires.push(a);
  const tech = jeu.e.equipe[0]; jeu.mettreEnFile(a.id, tech.id);
  jeu._horloge = () => aHeure(9); jeu.e.semaine = null; const t0 = jeu.e.t;
  jeu.simulerAbsence(13 * 3600);
  egal(a.etape, 'mission', 'en route :');
  const depart = (a.debutMission - t0) * jeu.echelle() / 3600; vrai(depart > 11.4 && depart < 11.7, 'départ vers 7 h 30 : ' + depart.toFixed(2) + ' h après 20 h');
});
test('planning automatique : la mission signée va seule dans une file, même jeu fermé', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.prochainAppel = -1; jeu.e.drapeaux.planningAuto = true;
  jeu._horloge = () => aHeure(23); jeu.e.semaine = null;
  const a = { id: 'H3', client: 'fonderie_kessler', etape: 'reponse', prix: 2000, niveau: 'normal', chance: 1, fin: jeu.e.t + 1 }; jeu.e.affaires.push(a);
  jeu.hasard = () => 0; jeu.tick(1.5); egal(a.etape, 'aPlanifier'); vrai(jeu.techDeFile(a.id), 'en file');
});

console.log('Imprévus jeu fermé (1.0)');
test('imprévu jeu fermé : il arrive, la mission attend, puis Gérard tranche au plus prudent au bout de 3 h', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.prochainAppel = -1; jeu.e.offensiveDans = 1e9;
  const a = { id: 'I1', client: 'fonderie_kessler', etape: 'mission', prix: 2000, fin: jeu.e.t + 500, duree: 500, debutMission: jeu.e.t - 400, techs: [jeu.e.equipe[0].id], tech: jeu.e.equipe[0].id };
  jeu.e.affaires.push(a); jeu.e.scenesVues = jeu.e.scenesVues.filter((x) => x !== 'imprevu_fonderie');
  jeu.e.scene = { id: 'imprevu_fonderie', affaire: a.id, vars: {}, depuis: jeu.e.t };
  egal(jeu.choixParDefaut().id, 'revenir', 'choix prudent :'); vrai(jeu.delaiImprevu() > 0, 'délai');
  const fin0 = a.fin; const r = jeu.simulerAbsence(4 * 3600);
  egal(jeu.e.scene, null, 'tranché :'); egal(r.tranches.length, 1); egal(r.tranches[0].titre, D.scenes.scenes.find((s) => s.id === 'imprevu_fonderie').titre);
  vrai(a.fin > fin0, 'la mission a attendu la réponse');
});
test('imprévu : une scène d’histoire n’est jamais tranchée à ta place', () => {
  const jeu = finTuto(); sansScenes(jeu); const s = D.scenes.scenes.find((x) => x.declencheur.type === 'missions');
  jeu.e.scene = { id: s.id, affaire: null, vars: {}, depuis: jeu.e.t - 1e6 }; egal(jeu.delaiImprevu(), null); egal(jeu.trancherSiOublie(), null); vrai(jeu.e.scene, 'toujours là');
});
test('scenes.json : chaque imprévu concerné a un choix par défaut', () => {
  const T = D.reglages.imprevus.types; for (const s of D.scenes.scenes.filter((x) => T.includes(x.declencheur.type))) vrai(s.choix.filter((c) => c.defaut).length === 1, s.id);
});

console.log('Règles du jeu des régions et réseau (1.0)');
test('région : parts de départ et métier offert, au départ comme à l’ouverture d’une agence', () => {
  const j1 = new Jeu(D, nouvelEtat(D)); j1.choisirDepart({ region: 'bretagne', ville: 'Rennes', nomEntreprise: 'T' });
  vrai(j1.e.metiers.includes('radon'), 'radon offert en Bretagne'); egal(j1.e.drapeaux.metierOffert, 'radon');
  const jeu = finTuto(); jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.argent = 1e7;
  const n = jeu.ouvrirRegion('hauts_de_france'); egal(n.parts.jaunes, 60, 'fief des Jaunes :');
  const n2 = jeu.ouvrirRegion('normandie'); vrai(n2.metiers.includes('rejets'), 'rejets offerts en Normandie');
});
test('région : horaires propres (Île-de-France 6 h – 21 h, départ 7 h 30 – 18 h)', () => {
  const jeu = finTuto(); jeu._horloge = () => new Date(2026, 11, 21, 20, 0).getTime(); jeu.e.semaine = null;
  vrai(!jeu.horairesOuverts(), '20 h fermé dans le Grand Est'); jeu.e.region = 'ile_de_france'; vrai(jeu.horairesOuverts(), '20 h ouvert en Île-de-France');
});
test('région : le radon breton n’appelle qu’en saison ; la VLEP vedette appelle plus', () => {
  const jeu = finTuto(); jeu.e.region = 'bretagne'; jeu.e.metiers = ['vlep', 'radon']; for (const c of D.clients.clients) jeu.e.quartiers = (D.ville.quartiers || []).map((q) => q.id);
  const metiers = (mois) => { globalThis.__moisReel = mois; jeu._horloge = () => new Date(2026, mois - 1, 10, 10).getTime(); jeu.e.semaine = null; const L = []; for (let i = 0; i < 40; i++) { jeu.e.affaires = []; const c = jeu.prochainClient(); if (c) L.push(c.metier); } return L; };
  vrai(!metiers(7).includes('radon'), 'pas de radon en juillet'); vrai(metiers(1).includes('radon'), 'radon en janvier');
  globalThis.__moisReel = 10;
});
test('réseau : les anciennes agences rapportent chaque heure ; un renfort gratuit, puis 3 jours d’attente', () => {
  const jeu = finTuto(); const r0 = jeu.revenuPassifParMinute(); egal(jeu.revenuReseau(), 0); vrai(!jeu.renfortDispo(), 'pas de réseau');
  jeu.e.reseau = [{ region: 'grand_est', ville: 'Metz', missions: 100 }]; egal(jeu.revenuReseau(), 100); vrai(jeu.revenuPassifParMinute() > r0, 'revenu');
  const n = jeu.e.equipe.length; const t = jeu.appelerRenfort(); vrai(t && t.etoiles === 3, 'renfort ★★★'); egal(t.renfort, 'Metz'); egal(jeu.e.equipe.length, n + 1);
  vrai(!jeu.appelerRenfort(), 'un seul à la fois'); egal(jeu.salaire(t), 0, 'gratuit :');
});

console.log('Équilibrage 1.0');
test('planning automatique actif par défaut en temps réel, sauf si le joueur le coupe', () => {
  const jeu = finTuto();
  jeu.tempsReel = () => true; egal(jeu.planningAuto(), true, 'temps réel :'); jeu.e.drapeaux.planningAuto = false; egal(jeu.planningAuto(), false, 'coupé :');
});

console.log('Recrutement 1.1');
test('recrutement : l’annonce remplit le vivier, les candidats partent au bout de 24 h, puis d’autres arrivent', () => {
  const jeu = finTuto(); jeu.tick(0.1); const L = jeu.candidats().filter((c) => c.canal === 'annonce'); egal(L.length, D.reglages.recrutement.vivier.taille);
  for (const c of L) vrai(c.prenom && c.etoiles >= 1 && c.traits.length === 2 && c.modele, 'candidat complet');
  avancer(jeu, D.reglages.recrutement.vivier.dureeSecondes + 1); vrai(!jeu.e.vivier.some((c) => L.includes(c)), 'partis'); egal(jeu.candidats().filter((c) => c.canal === 'annonce').length, 3);
});
test('recrutement : on n’est plus bloqué après les recrues de l’histoire ; postes de la pièce Bureaux', () => {
  const jeu = finTuto(); jeu.e.argent = 1e6; jeu.tick(0.1);
  for (const r of D.techniciens.recrues.filter((x) => !x.horsRecrutement)) jeu.embaucher(r.id, true);
  const p0 = jeu.places(); jeu.e.pieces = { bureaux: 3 }; egal(jeu.places(), p0 + 2, 'Bureaux ★3 :'); jeu.e.pieces = { bureaux: 5 }; egal(jeu.places(), p0 + 4, 'Bureaux ★5 :');
  const c = jeu.candidats().find((x) => x.canal === 'annonce'); vrai(jeu.embaucher(c.id), 'candidat généré embauché'); vrai(!jeu.candidats().includes(c), 'sorti du vivier');
});
test('recrutement : cabinet payant ★3-4, école apprenti qui progresse deux fois plus vite, débauchage chez les Jaunes', () => {
  const jeu = finTuto(); jeu.e.argent = 1e5; jeu.e.pieces = { bureaux: 5 };
  const a0 = jeu.e.argent; const cab = jeu.recruterPar('cabinet'); egal(cab.length, 2); egal(jeu.e.argent, a0 - 2500); vrai(cab.every((c) => c.etoiles >= 3), '★3+');
  egal(jeu.recruterPar('cabinet').length, 0, 'recharge :');
  const [ap] = jeu.recruterPar('ecole'); vrai(ap.apprenti, 'apprenti'); vrai(jeu.embaucher(ap.id)); const t = jeu.e.equipe.find((x) => x.id === ap.id); egal(jeu.salaire(t), 1000);
  const j0 = jeu.e.parts.jaunes; const [ex] = jeu.recruterPar('debauchage'); vrai(ex.etoiles >= 4); jeu.embaucher(ex.id); vrai(jeu.e.parts.jaunes < j0 - 1, 'Jaunes affaiblis');
  t.xp = 0; jeu.e.affaires.push({ id: 'x', techs: [t.id], tech: t.id }); jeu.progresser(jeu.e.affaires.at(-1)); egal(t.xp, 2, 'apprenti ×2 :');
});
test('nouveaux locaux : plateau et siège, loyers comptés', () => {
  egal(D.reglages.locaux.ordre.slice(-2).join(), 'plateau,siege'); vrai(D.reglages.couts.loyerMensuel.siege > 0);
});

console.log('Pièces à paliers 1.1');
test('pièces : chaque pièce débloque quelque chose à ★3 et ★5, avec un texte', () => {
  for (const p of D.pieces.pieces) for (const k of ['3', '5']) vrai(p.paliers && p.paliers[k] && p.paliers[k].texte, p.id + ' ★' + k);
});
test('pièces : labo et réunion rapportent à l’heure ; atelier et stock donnent du matériel une seule fois', () => {
  const jeu = finTuto(); jeu.e.argent = 1e6; const r0 = jeu.revenuPassifParMinute(); const p0 = jeu.e.pompes, v0 = jeu.e.vehicules;
  for (let i = 0; i < 4; i++) { jeu.ameliorerPiece('labo'); jeu.ameliorerPiece('reunion'); jeu.ameliorerPiece('atelier'); jeu.ameliorerPiece('stock'); }
  egal(jeu.revenuPieces(), 600); vrai(jeu.revenuPassifParMinute() >= r0 + 600, 'revenu horaire');
  egal(jeu.e.pompes, p0 + 4, 'pompes :'); egal(jeu.e.vehicules, v0 + 1, 'véhicules :'); vrai(jeu.etalonne(), 'étalonnage permanent');
  const t = { etoiles: 2 }; egal(jeu.prixFormation(t), Math.round(D.reglages.formation.prix[2] / 2), 'formation à moitié prix :');
});
test('pièces : Bureau du chef agrandit la caisse ; salle de pause accélère la récupération', () => {
  const jeu = finTuto(); jeu.e.argent = 1e6; const c0 = jeu.capaciteCoffre(); jeu.ameliorerPiece('chef'); jeu.ameliorerPiece('chef'); egal(jeu.capaciteCoffre(), Math.round(c0 * 1.5));
  egal(jeu.palierPiece('pause').fatigueRecup, undefined); jeu.e.pieces.pause = 5; egal(jeu.palierPiece('pause').fatigueRecup, 3);
});

console.log('Talents 1.1');
test('talents : à chaque étoile, 2 talents proposés, on en choisit 1 ; toi aussi', () => {
  const jeu = finTuto(); const t = jeu.e.equipe[0]; vrai(t.joueur, 'toi'); jeu.gagnerEtoile(t, 'missions');
  egal(t.talentChoix.length, 2); vrai(t.talentChoix[0] !== t.talentChoix[1], 'différents'); egal(jeu.talentsEnAttente().length, 1);
  vrai(!jeu.choisirTalent(t.id, 'inconnu'), 'refus hors liste'); vrai(jeu.choisirTalent(t.id, t.talentChoix[1])); egal(t.talents.length, 1); egal(t.talentChoix, null);
});
test('talents : effets réels sur prix, signature, rapports, fatigue, moral, mentorat', () => {
  const jeu = finTuto(); const t = jeu.e.equipe[0]; const c = D.clients.clients[0];
  const p0 = jeu.prixDevis(c, 'normal'), m0 = jeu.reposMoral(), r0 = jeu.dureeRedaction(D.reglages.rapport.styles[1].id, t.id);
  t.talents = ['negociateur', 'boute_en_train', 'plume', 'commercial'];
  vrai(jeu.prixDevis(c, 'normal') > p0 * 1.03, 'prix +4 %'); egal(jeu.reposMoral(), Math.min(100, m0 + 5)); vrai(Math.abs(jeu.dureeRedaction(D.reglages.rapport.styles[1].id, t.id) / r0 - 0.7) < 0.01, 'rapport −30 %');
  egal(jeu.effetTalent('chance'), 0.03); egal(jeu.effetTalent('fatigue', t, 1), 1);
  t.talents = ['infatigable']; egal(jeu.effetTalent('fatigue', t, 1), 0.6);
});

console.log('Contrats-cadres 1.1');
test('contrat-cadre : un client fidèle le propose ; signé, il paie chaque heure et lance une mission de contrôle', () => {
  const jeu = finTuto(); jeu.tempsReel = () => true; const id = 'fonderie_kessler';
  for (let i = 0; i < 3; i++) jeu.compterClient(id);
  const o = jeu.offresCadre()[0]; vrai(o && o.client === id, 'offre'); egal(jeu.prochaineAction().etape, 'cadres');
  const r0 = jeu.revenuPassifParMinute(); vrai(jeu.signerCadre(o.id)); vrai(jeu.revenuPassifParMinute() > r0, 'revenu horaire'); egal(jeu.offresCadre().length, 0);
  jeu.e.t += 61; jeu.majCadres(); const a = jeu.e.affaires.find((x) => x.cadre === o.id); vrai(a && a.etape === 'aPlanifier' && a.limite, 'mission de contrôle');
});
test('contrat-cadre : une mission de contrôle en retard rompt le contrat ; au bout de 7 jours sans retard, il est reproposé plus cher', () => {
  const jeu = finTuto(); jeu.tempsReel = () => true; const id = 'fonderie_kessler'; for (let i = 0; i < 3; i++) jeu.compterClient(id);
  const o = jeu.offresCadre()[0]; jeu.signerCadre(o.id); const c = jeu.e.cadres[0];
  jeu.verifierCadre({ cadre: c.id, enRetard: true }); vrai(c.rompu, 'rompu'); egal(jeu.cadresActifs().length, 0);
  const j2 = finTuto(); j2.tempsReel = () => true; for (let i = 0; i < 3; i++) j2.compterClient(id); const o2 = j2.offresCadre()[0]; j2.signerCadre(o2.id);
  j2.e.t = j2.e.cadres[0].fin + 1; j2.majCadres(); vrai(j2.e.cadres[0].fini, 'fini'); const o3 = j2.offresCadre()[0]; vrai(o3 && o3.parJour > o2.parJour, 'renouvelé plus cher');
});
test('contrat-cadre : 3 au plus, un de plus avec le Bureau du chef ★3', () => {
  const jeu = finTuto(); egal(jeu.cadresMax(), 3); jeu.e.pieces = { chef: 3 }; egal(jeu.cadresMax(), 4); jeu.e.pieces = { chef: 5 }; egal(jeu.cadresMax(), 5);
});

console.log('Chef d’équipe (1.2)');
test('chef d’équipe : lance seul les tâches de l’agence, après t’avoir laissé le temps', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.stats.missions = 4; vrai(jeu.embaucherGerant('chefEquipe'));
  jeu.tick(2); egal(jeu.etatTache('cafe').etat, 'dispo', 'pas tout de suite');
  for (let i = 0; i < 15; i++) jeu.tick(1);
  vrai(jeu.etatTache('cafe').etat !== 'dispo', 'café lancé par Didier');
  vrai(jeu.etatTache('etalonner').etat !== 'dispo', 'étalonnage lancé');
});

console.log('Campagne (1.2)');
test('campagne : un chapitre se déclenche une fois, ses effets s’appliquent', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.stats.missions = 0;
  egal(jeu.chapitreAJouer(), null, 'rien avant la première mission');
  jeu.e.stats.missions = 1; egal(jeu.chapitreAJouer().id, 'prologue');
  const a = jeu.e.argent, r = jeu.e.reputation;
  vrai(jeu.finirChapitre('prologue', [['argent', '1500'], ['reputation', '0.1'], ['retenir', 'prologue']]));
  egal(jeu.e.argent, a + 1500); vrai(jeu.e.reputation > r); vrai(jeu.e.histoire.retenu.prologue);
  vrai(!jeu.finirChapitre('prologue', [['argent', '1500']]), 'pas deux fois'); egal(jeu.e.argent, a + 1500);
  egal(jeu.chapitreAJouer(), null, 'chapitre 2 pas encore');
  jeu.e.stats.missions = 4; egal(jeu.chapitreAJouer().id, 'visite');
});
test('campagne : les Jaunes perdent des parts, pas pendant une scène', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.stats.missions = 5;
  const j0 = jeu.e.parts.jaunes; jeu.effetHistoire('jaunes', '2'); vrai(jeu.e.parts.jaunes < j0);
  jeu.e.scene = { id: 'x' }; egal(jeu.chapitreAJouer(), null);
});

test('apprentissage : une attente se passe d’un toucher, pas de petits boulots proposés', () => {
  const jeu = new Jeu(D, nouvelEtat(D)); jeu.choisirDepart({ region: 'grand_est', ville: 'Metz', nomEntreprise: 'Test' });
  vrai(jeu.tutoriel, 'en apprentissage');
  for (let i = 0; i < 40 && !jeu.e.affaires.length; i++) jeu.tick(1);
  const a = jeu.e.affaires[0]; vrai(a, 'premier appel'); jeu.envoyerDevis(a.id, 'normal');
  vrai(jeu.prochaineAction().etape !== 'tache', 'pas de petit boulot');
  if (jeu.attenteTutoriel()) vrai(jeu.accelererTutoriel(), 'réponse avancée');
  vrai(a.etape !== 'reponse', 'le client a répondu');
});

test('habilitation : sans habilité la mission attend ; le binôme apprend et finit habilité', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.argent = 1e6;
  for (const t of jeu.e.equipe) vrai(jeu.aDiplome(t, jeu.e.metier), 'habilité au départ dans le métier de l’agence');
  jeu.e.metiers.push('aeration');
  const t = jeu.e.equipe[0];
  const cA = D.clients.clients.find((c) => c.metier === 'aeration'), cV = D.clients.clients.find((c) => c.metier === jeu.e.metier);
  const a = { id: 'ha', client: cA.id, etape: 'aPlanifier', prix: 1000 }; jeu.e.affaires.push(a);
  egal(jeu.manque(a), 'habilitation'); vrai(!jeu.lancerMission(a.id), 'bloquée sans habilité');
  jeu.habiliter(t, 'aeration'); egal(jeu.manque(a), null); vrai(jeu.lancerMission(a.id), 'lancée une fois habilité');
  const b = { id: 'eleve', prenom: 'Élève', etoiles: 2, traits: [], diplomes: [] }; jeu.e.equipe.push(b);
  let dip = 0; jeu.on('diplome', () => dip++);
  for (let i = 0; i < D.reglages.diplomes.apprentissageMissions; i++) { const x = { id: 'x' + i, client: cV.id, etape: 'mission', techs: [t.id, 'eleve'], tech: t.id, prix: 1000, debutMission: jeu.e.t }; jeu.e.affaires.push(x); jeu.finMission(x); }
  vrai(jeu.aDiplome(b, jeu.e.metier), 'habilité après les missions en binôme'); egal(dip, 1);
});

test('prénoms : les recrues de l’histoire changent d’une agence à l’autre, scènes comprises', () => {
  const j1 = new Jeu(D, nouvelEtat(D));
  egal(D.techniciens.recrues.find((r) => r.id === 'sonia').prenom, 'Sonia');
  const e2 = nouvelEtat(D); e2.reseau = [{ region: 'bretagne', ville: 'Rennes', missions: 10 }];
  new Jeu(D, e2);
  egal(D.techniciens.recrues.find((r) => r.id === 'sonia').prenom, D.techniciens.prenomsParAgence.sonia[1]);
  const txt = JSON.stringify(D.scenes); vrai(!/Sonia/.test(txt), 'plus de Sonia dans les scènes'); vrai(txt.includes('"recrue":"sonia"'), 'identifiants intacts');
  new Jeu(D, nouvelEtat(D)); egal(D.techniciens.recrues.find((r) => r.id === 'sonia').prenom, 'Sonia', 'retour à la première agence');
});

test('style de l’agence : le premier est offert, une couleur achetée reste acquise', () => {
  const j = finTuto(); j.e.argent = 20000;
  egal(j.styleAgence().sol.id, D.reglages.style.sols[0].id);
  const x = D.reglages.style.sols[1];
  vrai(j.choisirStyle('sols', x.id)); egal(j.e.argent, 20000 - x.prix); egal(j.styleAgence().sol.id, x.id);
  vrai(j.choisirStyle('sols', D.reglages.style.sols[0].id)); vrai(j.choisirStyle('sols', x.id)); egal(j.e.argent, 20000 - x.prix, 'pas repayé');
  j.e.argent = 0; vrai(!j.choisirStyle('murs', D.reglages.style.murs[4].id), 'trop cher');
});

test('flotte : monter en gamme relève le moral au repos, réduit les pannes, coûte plus à l’entretien', () => {
  const j = finTuto(); j.e.argent = 100000;
  const r0 = j.reposMoral(), c0 = j.detailCharges().vehicules;
  vrai(j.monterFlotte('confort')); egal(j.reposMoral(), Math.min(100, r0 + 4)); vrai(j.detailCharges().vehicules > c0);
  vrai(!j.monterFlotte('base'), 'pas de retour en arrière'); vrai(j.monterFlotte('labo')); egal(j.gammeFlotte().id, 'labo');
});

test('noms de la région : aucun nom alsacien hors du Grand Est, des noms corses en Corse, retour intact', () => {
  const ALS = /Kessler|Keller|Weiss|Roth(?!\p{L})|Ostermann|Schmitt|Ried(?!\p{L})|Kirchwald|Alsace/u, CONT = /Dubois|Lambert|Moreau|Lacroix|Arnaud(?!\p{L})|Roux(?!\p{L})|Mirabelles|péniches/u;
  const partir = (r) => { const j = new Jeu(D, nouvelEtat(D)); j.choisirDepart({ region: r.id, ville: r.villes[0], nomEntreprise: 'X', metier: 'vlep' }); return j; };
  const tout = () => [D.clients, D.scenes, D.textes.lieux, D.vie, D.monde, D.histoire].map((o) => JSON.stringify(o)).join('\n');
  const base = D.regions.regions.find((r) => r.id === 'grand_est'); partir(base); const avant = tout(); vrai(ALS.test(avant));
  for (const r of D.regions.regions) if (r !== base) {
    const j = partir(r), m = ALS.exec(tout()); vrai(!m, r.id + ' : ' + (m && m[0])); vrai(!ALS.test(j.nomLocal('Bonjour. Hélène Kessler, je dirige la fonderie.')), r.id);
    egal(new Set(D.clients.clients.map((c) => c.nom)).size, D.clients.clients.length, r.id + ' : deux clients du même nom');
    for (const v of Object.values(r.nomsLocaux)) vrai(!Object.keys(r.nomsLocaux).includes(v), r.id + ' ' + v);
  }
  const c = partir(D.regions.regions.find((r) => r.id === 'corse')), m = CONT.exec(tout()); vrai(!m, 'corse : ' + (m && m[0])); egal(c.client('fonderie_kessler').nom, 'Fonderie Santoni'); egal(c.client('menuiserie_dubois').contact, 'M. Filippi');
  partir(base); egal(tout(), avant, 'retour au Grand Est');
});

test('clients typiques : en Bretagne la biscuiterie remplace la boulangerie, scènes et références comprises', () => {
  const j = new Jeu(D, nouvelEtat(D)); j.choisirDepart({ region: 'bretagne', ville: 'Rennes', nomEntreprise: 'X', metier: 'vlep' });
  const c = j.client('boulangerie_industrielle'); egal(c.nom, 'Biscuiterie de la Pointe'); vrai(c.local && /66/.test(c.ref));
  egal(j.client('fonderie_kessler').nom, 'Fonderie Le Goff'); vrai(!j.client('fonderie_kessler').refLocale);
  const j2 = new Jeu(D, nouvelEtat(D)); j2.choisirDepart({ region: 'normandie', ville: 'Rouen', nomEntreprise: 'X', metier: 'vlep' });
  egal(j2.client('incinerateur').nom, 'Raffinerie de l’Estuaire'); vrai(!JSON.stringify(D.scenes).includes('Incinérateur du Val'), 'scènes renommées');
  new Jeu(D, nouvelEtat(D)).choisirDepart({ region: 'grand_est', ville: 'Strasbourg', nomEntreprise: 'X', metier: 'vlep' });
  egal(D.clients.clients.find((x) => x.id === 'incinerateur').nom, 'Incinérateur du Val');
});

test('attentions : repas d’équipe (moral), petit-déjeuner clients (humeur), recharge', () => {
  const j = finTuto(); j.e.argent = 20000; j.e.moral = 40;
  vrai(j.offrirAttention('repas')); egal(j.e.moral, 55); vrai(!j.offrirAttention('repas'), 'en recharge');
  j.e.servisVille = { fonderie_kessler: 2 }; vrai(j.offrirAttention('petitdej')); egal(j.humeurDe('fonderie_kessler'), 1);
});

test('direction nationale : objectif de la semaine, prime si atteint, moral en baisse sinon ; entraide', () => {
  const j = finTuto(); let t = Date.UTC(2027, 0, 4, 9); j._horloge = () => t; j.e.stats.missions = 20; j.e.moral = 50;
  j.majDirection(); const c = j.e.direction.cible; egal(c, D.reglages.direction.cibleMin);
  j.e.stats.chiffre = (j.e.stats.chiffre || 0) + c + 1000; const a0 = j.e.argent;
  t += 7 * 86400000; j.majDirection(); vrai(j.e.argent > a0, 'prime'); egal(j.e.moral, 60);
  vrai(j.e.direction.cible >= Math.round((c + 1000) * 1.1 / 1000) * 1000 - 1000, 'cible en hausse');
  t += 7 * 86400000; j.majDirection(); egal(j.e.moral, 50, 'manqué');
  j.e.reseau = [{ region: 'bretagne', ville: 'Rennes', missions: 30 }]; j.e.argent = 10000;
  for (let k = 0; k < 60 && j.meteoAgence('bretagne') !== 'orage'; k++) { t += 7 * 86400000; j.majDirection(); }
  egal(j.meteoAgence('bretagne'), 'orage'); vrai(j.aiderAgence('bretagne')); egal(j.aiderAgence('bretagne'), null, 'une fois par semaine');
});

test('SSP au départ : à deux avec Agathe, clients SSP qui appellent, mission jusqu’au paiement', () => {
  const j = new Jeu(D, nouvelEtat(D)); j.choisirDepart({ region: 'grand_est', ville: 'Metz', nomEntreprise: 'T', metier: 'ssp' });
  j.e.drapeaux.tutorielFini = true; vrai(j.e.equipe.some((t) => t.id === 'agathe'), 'Agathe');
  const c = j.prochainClient(); egal(c && c.metier, 'ssp');
  egal(j.manque({ client: c.id, etape: 'aPlanifier' }) == null || typeof j.manque({ client: c.id, etape: 'aPlanifier' }) === 'string', true);
});

test('façade de l’agence : la première est offerte, une autre se paie une fois', () => {
  const j = finTuto(); j.e.argent = 20000; egal(j.styleAgence().facade.id, 'bleu');
  vrai(j.choisirStyle('facades', 'marine')); egal(j.styleAgence().facade.id, 'marine'); egal(j.e.argent, 20000 - 6000);
});

test('contrat national : offre du directeur, missions créées, prime si tout est fini à temps', () => {
  const j = finTuto(); j.e.stats.missions = 30; j.majDirection(); j.majNational();
  const n = j.etatNational(); vrai(n && n.offre, 'une offre'); vrai(n.offre.sites.length >= 2);
  const avant = j.e.affaires.length; vrai(j.accepterNational());
  egal(j.e.affaires.length, avant + n.offre.sites.length);
  const c = j.etatNational().enCours; vrai(c && c.national);
  const arg = j.e.argent;
  for (const a of j.e.affaires.filter((x) => x.contrat === c.id)) j.missionContratFaite(a);
  vrai(c.clos); egal(j.e.argent, arg + c.prime);
});
test('contrat national : refuser retire l’offre, une seule offre par semaine', () => {
  const j = finTuto(); j.e.stats.missions = 30; j.majDirection(); j.majNational();
  vrai(j.refuserNational()); egal(j.etatNational(), null); j.majNational(); egal(j.etatNational(), null);
});

test('régions : toit-terrasse dessinable, expressions locales, lexique valide', () => {
  const src = readFileSync(new URL('../src/scene/terrasse.js', import.meta.url), 'utf8');
  for (const r of D.regions.regions) {
    vrai((r.terrasse || []).length >= 2, 'terrasse ' + r.id);
    for (const t of r.terrasse) vrai(new RegExp('\\n  ' + t.type + '\\(g').test(src), 'élément inconnu ' + t.type);
    egal((r.expressions || []).length, 3);
  }
  vrai(D.textes.gerard.humour.length >= 10);
  for (const t of D.textes.ui.lexique.termes) { vrai(t.mot && t.def, 'terme'); if (t.motif) new RegExp(t.motif, 'u'); }
});

function partie65(h = 14) { const jeu = new Jeu(D, nouvelEtat(D)); let ms = new Date(2026, 5, 9, h).getTime(); jeu._horloge = () => ms; jeu.avancerHeure = (x) => (ms += x * 3600000); jeu.choisirDepart({ region: 'grand_est', ville: 'Metz', nomEntreprise: 'z', metier: 'vlep' }); jeu.passerTutoriel(); return jeu; }
test('temps rapide : une fois par visite, durées affichées exactes, départs du soir', () => {
  const jeu = partie65(22), E = D.reglages.elan; jeu.e.stats.missions = 5;
  vrai(!jeu.horairesOuverts(), 'le soir, bureaux fermés'); vrai(jeu.debutVisite(), 'démarre'); vrai(!jeu.debutVisite(), 'pas deux fois');
  egal(jeu.echelle(), E.echelle); vrai(jeu.horairesOuverts(), 'on part le soir pendant le temps rapide');
  egal(jeu.enReel(10), 15); egal(jeu.enReel(E.dureeSecondes + 10), E.dureeSecondes * E.echelle + 600);
  for (const s of [5, 100, 600]) vrai(Math.abs(jeu.enJeu(jeu.enReel(s)) - s) < 1e-6, 'aller-retour ' + s);
  jeu.e.t = jeu.e.elan.fin; egal(jeu.echelle(), 60); vrai(!jeu.debutVisite(), 'pas encore rechargé');
  jeu.avancerHeure(E.rechargeHeures); vrai(jeu.debutVisite(), 'rechargé');
});
test('cap du jour : un effet réel, un seul changement par jour', () => {
  const jeu = partie65(), c = D.clients.clients.find((x) => x.metier === 'vlep'), p = jeu.prixDevis(c, 'normal');
  vrai(jeu.choisirCap('marge')); vrai(jeu.prixDevis(c, 'normal') > p, 'prix en hausse'); vrai(!jeu.choisirCap('cadence'), 'verrouillé'); jeu.avancerHeure(24); vrai(jeu.choisirCap('cadence'));
});
test('devis : le prix élevé est toujours un risque ; aperçu de mission = durée réelle', () => {
  const jeu = partie65(); jeu.e.reputation = 5;
  for (const c of D.clients.clients) vrai(jeu.chanceSigner(c, 'eleve') <= jeu.chanceSigner(c, 'normal') - 0.1, 'choix évident chez ' + c.id);
  const c = D.clients.clients.find((x) => x.metier === 'vlep'), a = { id: 'X1', client: c.id, etape: 'aPlanifier', prix: 1000 }; jeu.e.affaires.push(a);
  const t = jeu.e.equipe[0], d = jeu.apercuMission(a, t).duree; vrai(jeu.lancerMission('X1', t.id)); vrai(Math.abs(a.duree - d) < 1e-6, 'durée annoncée tenue');
});
test('diagnostic : chaque cas a son texte et son bouton', () => {
  const jeu = partie65(), T = D.textes.ui.pilotage.diag; jeu.e.affaires = [];
  egal(jeu.diagnostic().id, 'clients');
  const c = D.clients.clients.filter((x) => x.metier === 'vlep'); for (let i = 0; i < 3; i++) jeu.e.affaires.push({ id: 'D' + i, client: c[i].id, etape: 'aPlanifier', prix: 1000 });
  jeu.lancerMission('D0'); const d = jeu.diagnostic(); vrai(['technicien', 'local', 'vehicule', 'pompes'].includes(d.id), d.id); vrai(T[d.id].bouton && d.ecran);
  for (const k of Object.keys(T)) vrai(T[k].titre && T[k].texte && (k === 'fluide' || T[k].bouton), k);
});

test('logo : choix valides, contraste, nom nettoyé, gardé en changeant de région', () => {
  const jeu = partie65(), L = D.reglages.logo; let recu = null; jeu.on('identite', (x) => { recu = x; });
  egal(jeu.logo().forme, L.formes[0].id);
  jeu.choisirIdentite({ nom: '  Air   &  Compagnie très très très longue ', logo: { forme: 'hexagone', motif: 'courbe', fond: L.fonds[1], encre: L.encres[1] } });
  egal(jeu.logo().forme, 'hexagone'); vrai(recu && recu.nom.startsWith('Air & Compagnie') && recu.nom.length <= 24);
  jeu.choisirIdentite({ logo: { forme: 'inconnue', motif: 'x', fond: '#1B2F5B', encre: '#1B2F5B' } });
  vrai(jeu.logo().fond !== jeu.logo().encre, 'symbole lisible'); egal(jeu.logo().forme, L.formes[0].id);
  for (const f of L.formes) vrai(f.id && f.nom && f.trace); for (const m of L.motifs) vrai(m.id && m.nom && (m.initiales || m.plein || m.trait));
});
test('habillage : la ville ne cite que des éléments qui existent', () => {
  const src = readFileSync(new URL('../src/scene/habillage.js', import.meta.url), 'utf8'), ids = new Set(D.ville.batiments.map((b) => b.id));
  for (const [id, x] of Object.entries(D.ville.habillage)) if (id !== '_note') { vrai(ids.has(id), id); for (const t of [...(x.toit || []), ...(x.sol || [])]) vrai(new RegExp('\\b' + t + ': \\{').test(src), t); }
  for (const m of D.ville.mobilier) vrai(new RegExp('\\b' + m[0] + ': \\{').test(src), m[0]);
});

test('0.67 : régions avec une part de neige, véhicules et essences connus, vues nommées', () => {
  for (const r of D.regions.regions) vrai(r.neige >= 0 && r.neige <= 1, r.id);
  const veg = readFileSync(new URL('../src/scene/vegetation.js', import.meta.url), 'utf8');
  for (const r of D.regions.regions) for (const a of (r.decor || {}).arbres || []) vrai(a.startsWith('tree') || new RegExp('\\b' + a + '\\b').test(veg), a);
  for (const k of ['tourner', 'rue', 'clients', 'recettes']) vrai(D.textes.ui.vues[k], k);
});
test('recettes : chaque encaissement est compté chez le bon client', () => {
  const jeu = partie65(), c = D.clients.clients[0].id; jeu.e.recettes = {}; jeu.e.affaires = [{ id: 'R1', client: c, etape: 'aEncaisser', prix: 700 }, { id: 'R2', client: c, etape: 'aEncaisser', prix: 300 }];
  jeu.encaisser('R1'); jeu.encaisser('R2'); egal(jeu.e.recettes[c], 1000);
});

const partie68 = () => { const jeu = partie65(); jeu.e.affaires = []; jeu.e.stats.missions = 20; return jeu; };
const affaire68 = (jeu, c, style, plus = {}) => { const a = { id: 'J' + Math.random(), client: c.id, etape: 'redaction', prix: 2000, style, tech: jeu.e.equipe[0].id, redacteur: jeu.e.equipe[0].id, ...plus }; jeu.e.affaires.push(a); return a; };
test('mission clé : une par visite, trois approches, et elle part seule si on l’ignore', () => {
  const K = D.reglages.missionCle, T = D.textes.ui.cle; for (const k of K.approches) vrai(T.noms[k.id] && T.effets[k.id], k.id);
  const prete = () => { const jeu = partie68(); jeu.absence = false; jeu.tempsReel = () => true; jeu.elanActif = () => jeu._elan; jeu._elan = true; jeu.horairesOuverts = () => true; jeu.e.pompes = 20; jeu.e.vehicules = 5; jeu.e.stats.missions = 9; jeu.e.visite = { but: 'missions', n: 2, prime: 0, c: {}, clos: false };
    if (jeu.e.equipe.length < 2) jeu.e.equipe.push({ ...jeu.e.equipe[0], id: 'zoe', prenom: 'Zoé', etoiles: 1, xp: 0, traits: [], joueur: false }); return jeu; };
  const signer = (jeu) => { const a = missionPrete(jeu, 'fonderie_kessler'); jeu.reserverCle(a); return a; };
  const jeu = prete(), a = signer(jeu), b = signer(jeu); vrai(jeu.cleEnAttente(a)); vrai(!jeu.cleEnAttente(b), 'une seule par visite');
  const L = jeu.approches(a); egal(L.map((x) => x.id).join(), 'rapide,prime,apprendre'); const p0 = a.prix, prime = L[1].gain; vrai(prime > 0); vrai(!jeu.jouerCle(a.id, 'rien'));
  vrai(jeu.jouerCle(a.id, 'prime')); egal(a.etape, 'mission'); egal(a.prix, p0 + prime, 'la prime annoncée est la prime payée'); vrai(!jeu.jouerCle(a.id, 'rapide'), 'une seule fois');
  const j2 = prete(), r = signer(j2), d = j2.approches(r)[0]; j2.jouerCle(r.id, 'rapide'); vrai(Math.abs(r.duree - d.duree) < 1e-6, 'la durée annoncée est la vraie');
  const j3 = prete(), x = signer(j3), ap = j3.approches(x)[2]; ap.tech.xp = 0; const avant = ap.tech.etoiles; j3.jouerCle(x.id, 'apprendre'); j3.progresser(x); vrai(ap.tech.etoiles > avant || ap.tech.xp >= K.approches[2].xp, 'expérience');
  const j4 = prete(), y = signer(j4); j4.libererCle(); vrai(y.cle && !j4.techDeFile(y.id)); j4._elan = false; j4.libererCle(); vrai(!y.cle && j4.techDeFile(y.id), 'part seule');
});

test('météo : chaque temps possible a son icône dessinée', () => {
  const t = readFileSync(new URL('../src/ui/pictos.js', import.meta.url), 'utf8'); for (const S of Object.values(D.reglages.monde.meteo.saisons)) for (const id of Object.keys(S)) vrai(t.includes('m_' + id + ':'), id);
});

test('but de visite : il y en a toujours un, même à la toute première visite', () => {
  for (const missions of [0, 1, 2, 9]) for (const h of [0, 0.5, 0.999, 1]) for (const avant of [null, ...D.reglages.visite.buts.map((b) => b.id)]) {
    const jeu = partie68(); jeu.hasard = () => h; jeu.e.stats.missions = missions; jeu.e.visite = avant ? { but: avant, n: 1, c: {}, clos: true } : null; vrai(jeu.nouvelleVisite().n > 0);
  }
});

test('envies : la série monte quand on tombe juste, tient avec Standard, casse sinon', () => {
  const E = D.envies, styles = D.reglages.rapport.styles.map((s) => s.id).join();
  for (const [t, P] of Object.entries(E.poids)) { egal(Object.keys(P).join(), styles, t); vrai(Math.abs(Object.values(P).reduce((s, x) => s + x, 0) - 1) < 1e-9, t); }
  egal(Object.keys(E.phrases).join(), styles); const T = Object.values(E.phrases).flat(); egal(new Set(T).size, T.length); for (const p of T) vrai(p.length <= 80, p);
  const jeu = partie68(), c = D.clients.clients[7], rendre = (voulu, style, plus = {}) => { const a = affaire68(jeu, c, style, { envie: { style: voulu, i: 0 }, prix: 2000, ...plus }); return [jeu.jugerEnvie(a), a]; };
  for (let i = 1; i <= 7; i++) { const [v, a] = rendre('soigne', 'soigne'); egal(v.serie, i); egal(a.prix, 2000 + Math.round(2000 * E.prime[Math.min(i, E.prime.length) - 1])); }
  egal(rendre('soigne', 'standard')[0].serie, 7); egal(rendre('soigne', 'standard')[1].prix, 2000);
  egal(rendre('soigne', 'express', { auto: true })[0], null); egal(jeu.serieRapports(), 7);
  egal(rendre('soigne', 'express')[0].serie, 0); egal(jeu.e.serieRecord, 7);
  // Hélène n'écrit pas le rapport pendant que tu lis la demande.
  { const j2 = partie68(), a2 = affaire68(j2, c, null); a2.etape = 'rapport'; j2.e.affaires = [a2]; j2.e.gerants = { qualite: true }; j2.absence = false; a2.depuisRapport = j2.e.t - 999; j2.lecture = a2.id; j2.majGerants(); egal(a2.etape, 'rapport'); j2.lecture = null; a2.depuisRapport = j2.e.t - 999; j2.majGerants(); egal(a2.etape, 'redaction'); egal(a2.auto, true); }
  const a = affaire68(jeu, c, null); delete a.envie; const v = jeu.envieDe(a); egal(jeu.envieDe(a), v); vrai(jeu.phraseEnvie(a).length > 5);
});

test('jury : quatre notes, style préféré du client, prime sur les meilleurs rapports', () => {
  const jeu = partie68(), c = D.clients.clients.find((x) => x.type === 'industrie' && x.metier === 'vlep'), t = jeu.e.equipe[0];
  const a = affaire68(jeu, c, 'standard', { diplome: true, envie: { style: 'standard', i: 0 } }); t.etoiles = 5; jeu.hasard = () => 0.5; const J = jeu.juger(a, t, true);
  egal(J.accord, 2); egal(J.total, Object.values(J.notes).reduce((s, x) => s + x, 0)); for (const x of Object.values(J.notes)) vrai(x >= 1 && x <= 10);
  const b = affaire68(jeu, c, 'express', { incomplet: true, conteste: true, envie: { style: 'soigne', i: 0 } }); t.etoiles = 1; const K = jeu.juger(b, t, false);
  vrai(K.total < J.total && b.prix === 2000, 'pas de prime pour un rapport raté'); vrai(a.prix >= 2000);
  for (const type of Object.keys(D.reglages.jury.accords)) { const v = Object.values(D.reglages.jury.accords[type]); egal(Object.keys(D.reglages.jury.accords[type]).join(), D.reglages.rapport.styles.map((x) => x.id).join()); vrai(D.textes.ui.jury.gouts[type]); egal(v.filter((x) => x === 2).length, 1, type); vrai(D.textes.ui.jury.types[type]); }
  for (const m of D.reglages.jury.mentions) vrai(D.textes.ui.jury.mentions[m.id] && D.textes.ui.jury.avis[m.id], m.id);
});
test('Mesures d’or : la première édition arrive vite, le gain n’est versé qu’une fois', () => {
  const jeu = partie68(), c = D.clients.clients.find((x) => x.metier === 'vlep'), n = jeu.tailleEdition(); jeu.e.equipe[0].etoiles = 5;
  for (let i = 0; i < n; i++) jeu.juger(affaire68(jeu, c, 'soigne', { diplome: true }), jeu.e.equipe[0], true);
  const r = jeu.e.jury.remise; vrai(r && r.prix.length === 3); for (const p of r.prix) { egal(p.classement.length, 4); egal(p.gagne, p.classement[0].camp === 'bleus'); }
  r.prix[0].gagne = true; r.prix[0].prime = 2000; const av = jeu.e.argent, g = jeu.recupererConcours(); egal(jeu.e.argent, av + g); vrai(g >= 2000); egal(jeu.recupererConcours(), 0);
  vrai(jeu.e.drapeaux.premierTrophee); vrai(jeu.tailleEdition() > n);
});
test('marché : cours bornés, métier visé, supports qui allègent le labo', () => {
  const jeu = partie68(), M = D.reglages.marche, h0 = Date.UTC(2026, 11, 22, 9); let h = h0; jeu._horloge = () => h;
  let mn = 9, mx = 0, somme = 0; for (let i = 0; i < 600; i++) { h = h0 + i * 3600000; const k = jeu.cours('vlep'); mn = Math.min(mn, k); mx = Math.max(mx, k); somme += k; }
  vrai(mn >= 1 - M.amplitude - 0.01 && mx <= 1 + M.amplitude + 0.01 && mx - mn > M.amplitude, mn + ' ' + mx); vrai(Math.abs(somme / 600 - 1) < 0.02, 'moyenne neutre');
  h = h0; const c = D.clients.clients.find((x) => x.metier === 'vlep' && (x.prelevements || 0) >= 2), plein = jeu.factureLabo(c); jeu.e.argent = 1e5; vrai(jeu.acheterSupports(10)); vrai(jeu.factureLabo(c) < plein);
  egal(jeu.e.supports, 10); jeu.factureLabo(c, true); egal(jeu.e.supports, 10 - c.prelevements); vrai(!jeu.acheterSupports(M.supports.max));
  vrai(!jeu.viser('atex')); vrai(jeu.viser('vlep')); egal(jeu.e.vise, 'vlep'); jeu.viser('vlep'); egal(jeu.e.vise, null);
});
test('histoire : chaque chapitre a son texte ink', () => {
  const ink = readFileSync(new URL('../data/histoire.ink', import.meta.url), 'utf8'); for (const c of D.histoire.chapitres) vrai(ink.includes('=== ' + c.id + ' ==='), c.id);
});

test('relevé du jour : le total égale toujours la variation d’argent, la veille est gardée', () => {
  const jeu = partie68(); let h = new Date(2026, 11, 22, 9).getTime(); jeu._horloge = () => h; jeu.e.registre = null; const d0 = jeu.e.argent; jeu.registre();
  jeu.depenser(500, 'Laboratoire'); jeu.depenser(1200, 'Recrutement'); jeu.e.affaires = [{ id: 'V1', client: D.clients.clients[0].id, etape: 'aEncaisser', prix: 900 }]; jeu.encaisser('V1'); jeu.e.argent += 77;
  const V = jeu.releve(); egal(V.total, jeu.e.argent - d0); egal(V.lignes.reduce((s, x) => s + x.v, 0), V.total); egal(V.lignes[0].id, 'achats'); egal(V.lignes.find((x) => x.id === 'divers').v, 77);
  for (const x of V.lignes) vrai(D.textes.ui.charges.postes[x.id], x.id);
  const t = V.total, av = jeu.e.argent; h += 86400000; jeu.depenser(100, 'Carburant'); egal(jeu.releve().hier, t); egal(jeu.releve().total, -100); egal(jeu.e.argent, av - 100);
});
test('marché : fermé au début, ouvert après quelques missions', () => {
  const jeu = partie68(); jeu.e.stats.missions = 0; vrai(!jeu.marcheActif()); egal(jeu.cours('vlep'), 1); jeu.e.stats.missions = D.reglages.marche.apresMissions; vrai(jeu.marcheActif());
});

const rouge69 = (jeu, metier, type) => { const c = D.clients.clients.find((x) => x.metier === metier && (!type || x.type === type)); for (let i = 0; ; i++) { const a = { id: 'P' + i, client: c.id, etape: 'rapport', prix: 2000, tech: jeu.e.equipe[0].id, debutMission: 10 }; if (jeu.mesure(a).etat === 'rouge') return a; } };
test('mesure : résultat fixe par affaire, trois couleurs, proportions prévues', () => {
  const jeu = partie68(), n = { vert: 0, orange: 0, rouge: 0 };
  for (let i = 0; i < 3000; i++) { const a = { id: 'M' + i, client: 'fonderie_kessler', debutMission: i }, m = jeu.mesure(a); n[m.etat]++; egal(jeu.mesure(a).v, m.v); vrai(m.etat !== 'rouge' || m.v > 1); }
  vrai(Math.abs(n.vert / 3000 - D.reglages.credit.partConforme) < 0.04 && n.rouge / 3000 > 0.14 && n.rouge / 3000 < 0.26, JSON.stringify(n));
});
test('pression : seulement si la limite est dépassée, crédibilité et contrôle suivent le choix', () => {
  const jeu = partie68(); jeu.hasard = () => 0.1; jeu.e.pressionLibre = 0; const s = jeu.scene('pression_atelier'), a = rouge69(jeu, 'vlep'); jeu.e.affaires = [a];
  egal(jeu.affairePression(s.declencheur, s.id), a); vrai(jeu.e.pressionLibre > jeu.e.t, 'pas deux à la suite'); egal(jeu.affairePression(s.declencheur, 'autre'), null);
  const jouer = (id, choix, aff) => { jeu.e.scene = { id, affaire: aff ? aff.id : null, vars: {}, depuis: jeu.e.t }; return jeu.choisir(choix); };
  const c0 = jeu.credit(), g0 = jeu.e.argent; jouer('pression_atelier', 'refuser', a); vrai(jeu.credit() > c0); egal(jeu.e.argent, g0);
  jouer('pression_atelier', 'adoucir', a); egal(jeu.e.argent, g0 + 600); vrai(jeu.credit() < c0); egal(jeu.e.dossiers.length, 1);
  egal(jeu.dossierControle(), null, 'trop tôt'); jeu.e.t = jeu.e.dossiers[0].t + 1; egal(jeu.dossierControle().client, a.client); egal(jeu.e.dossiers.length, 0);
  jeu.e.credit = 10; vrai(jeu.boudeCredit(D.clients.clients.find((x) => x.type === 'hopital').id)); vrai(!jeu.boudeCredit('fonderie_kessler')); vrai(jeu.bonusCreditJury() < 0);
  for (const x of D.scenes.scenes.filter((x) => x.declencheur.type === 'pression')) { egal(x.choix.map((k) => k.id).join(), 'refuser,aider,adoucir'); vrai(x.choix[1].defaut && x.choix[2].effets.dossier && x.choix[0].effets.credit > 0, x.id); for (const m of x.declencheur.metiers) vrai(D.metiers.metiers.some((k) => k.id === m)); }
});

test('colis : fermé au début, collection sans doublon, puis attente', () => {
  const jeu = partie68(), K = D.reglages.colis; let h = new Date(2026, 11, 22, 9).getTime(); jeu._horloge = () => h; jeu.e.stats.missions = 0; vrai(!jeu.colisPret()); jeu.e.stats.missions = K.apresMissions; vrai(jeu.colisPret());
  const vus = new Set();
  for (let i = 0; i < K.objets.length; i++) { const r = jeu.ouvrirColis(); vrai(r && r.nouveau && !vus.has(r.objet.id)); vus.add(r.objet.id); egal(r.complet, i === K.objets.length - 1); vrai(!jeu.colisPret()); egal(jeu.ouvrirColis(), null); h += K.heures * 3600000; }
  const r = jeu.ouvrirColis(); vrai(!r.nouveau && !r.complet); egal(jeu.objetsColis().length, K.objets.length);
  h -= 30 * 86400000; vrai(jeu.colisPret(), 'horloge reculée');
});
test('colis : chaque gain est appliqué, chaque objet a son modèle', () => {
  const K = D.reglages.colis;
  for (const g of K.gains) { const jeu = partie68(); jeu.e.stats.missions = 50; jeu.e.moral = 40; jeu.R = { ...jeu.R, colis: { ...K, gains: [g] } }; const a = jeu.e.argent, s = jeu.e.supports || 0, m = jeu.e.moral; vrai(jeu.ouvrirColis()); egal(g.type === 'argent' ? jeu.e.argent - a : g.type === 'supports' ? jeu.e.supports - s : jeu.e.moral - m, g.n); vrai(D.textes.ui.colis.gains[g.type]); }
  for (const o of K.objets) vrai(readFileSync(new URL('../assets/models/furniture/' + o.modele + '.glb', import.meta.url)).length > 100, o.modele);
  for (const m of D.reglages.jury.mentions) vrai(D.textes.ui.jury.tampons[m.id], m.id);
});

test('garage : essai gratuit, achat groupé, confort livré avec son véhicule', () => {
  const jeu = partie68(), K = D.reglages.garage; jeu.e.argent = 20000; egal(jeu.lookFlotte().modele, 'van'); egal(jeu.prixGarage({}), 0);
  const essai = { modele: 'retro', couleur: 'rose', bande: 'damier' }, p = 15000 + 1800 + 1500; egal(jeu.prixGarage(essai), p); egal(jeu.e.argent, 20000);
  vrai(jeu.validerGarage(essai)); egal(jeu.e.argent, 20000 - p); egal(jeu.lookFlotte().modele, 'retro'); egal(jeu.prixGarage({ modele: 'van' }), 0); vrai(jeu.validerGarage({ modele: 'van' })); egal(jeu.prixGarage({ modele: 'retro' }), 0);
  jeu.e.argent = 0; vrai(!jeu.validerGarage({ modele: 'campingcar' })); vrai(!jeu.validerGarage({ modele: 'truck' })); jeu.e.argent = 1e6; vrai(!jeu.validerGarage({ modele: 'truck' }), 'pas à vendre'); jeu.monterFlotte('confort'); jeu.monterFlotte('labo'); vrai(jeu.validerGarage({ modele: 'truck' }));
  const src = readFileSync(new URL('../src/scene/vehicules.js', import.meta.url), 'utf8'); for (const x of [...K.modeles, ...K.bandes.slice(1), ...K.toits.slice(1)]) vrai(src.includes(x.id), x.id);
});
test('déco : achat, rangement, thèmes et moral plafonné', () => {
  const jeu = partie68(), M = D.reglages.mobilier; jeu.e.argent = 1e6; const r0 = jeu.reposMoral(), t = M.themes[0], L = M.liste.filter((x) => x.theme === t.id); let o;
  for (const x of L) o = jeu.acheterMeuble(x.id, 1, 1, 0); egal(jeu.reposMoral(), Math.min(100, r0 + t.repos)); jeu.rangerMeuble(o); egal(jeu.reposMoral(), r0); jeu.poserMeuble(o, 2, 2, 90); egal(jeu.reposMoral(), Math.min(100, r0 + t.repos)); egal(o.r, 90);
  for (const x of M.liste) jeu.acheterMeuble(x.id, 0, 0, 0); for (const x of jeu.decoListe()) jeu.acheterDeco(x.id); egal(jeu.reposDeco(), M.reposMax); jeu.e.argent = 0; egal(jeu.acheterMeuble('aloes', 0, 0, 0), null);
  for (const x of M.liste) for (const m of [x.modele, x.dessus].filter(Boolean)) vrai(readFileSync(new URL('../assets/models/furniture/' + m + '.glb', import.meta.url)).length > 100, m);
  for (const x of D.reglages.colis.objets) vrai(jeu.meuble(x.meuble), x.id);
});
test('déco : les objets des colis arrivent en réserve, une seule fois', () => {
  const jeu = partie68(); jeu.e.stats.missions = 50; jeu.e.colis = { prochain: 0, vus: ['radio'] }; const r = jeu.ouvrirColis(); vrai(r.nouveau); egal(jeu.mobilier().map((o) => o.id).join(), 'radio,' + r.objet.meuble); vrai(jeu.mobilier().every((o) => !o.p));
});
test('déco : place libre, murs et meubles respectés', () => {
  const S = { x: 3, z: 3 }, O = [{ x: 0, z: 0, hx: 1, hz: 1 }]; vrai(!placeLibre(empreinte(0.5, 0, 0.5, 0.5), O, S)); vrai(placeLibre(empreinte(2, 0, 0.5, 0.5), O, S)); vrai(!placeLibre(empreinte(2.8, 0, 0.5, 0.5), O, S)); const e = empreinte(0, 0, 1, 0.5, 90); vrai(Math.abs(e.hx - 0.5) < 1e-9 && Math.abs(e.hz - 1) < 1e-9);
  const p = chercherPlace(0.5, 0.5, 0, O, S); vrai(p && placeLibre(empreinte(p.x, p.z, 0.5, 0.5), O, S)); egal(chercherPlace(3.5, 1, 0, [], S), null); const m = meilleurePlace(0.5, 0.3, O, S); vrai(m && placeLibre(empreinte(m.x, m.z, 0.5, 0.3, m.r), O, S)); egal(meilleurePlace(3.5, 3.5, [], S), null);
});


// ---------- 1.6 : visite, moment décisif, ville qui s'embellit, menus progressifs, choix à conséquences ----------
const visite73 = () => { const jeu = partie65(10); jeu.nouvelleVisite(); jeu.e.elan = { debut: jeu.horloge(), fin: jeu.horloge() + 6 * 60000 }; return jeu; };
test('visite : un but, une prime versée une seule fois, jamais deux fois le même de suite', () => {
  const jeu = visite73(), b = jeu.butVisite(), e = D.reglages.visite.buts.find((x) => x.id === b.id);
  egal(jeu.prendreButVisite(), 0); jeu.e.visite.c[e.stat] = b.n; const a = jeu.e.argent;
  vrai(jeu.butVisite().fait); egal(jeu.prendreButVisite(), b.prime); egal(jeu.e.argent, a + b.prime); egal(jeu.prendreButVisite(), 0);
  jeu.nouvelleVisite(); vrai(jeu.butVisite().id !== b.id);
});
test('visite : le bilan donne les étoiles, la prime oubliée et les cœurs', () => {
  const jeu = visite73(), b = jeu.butVisite(), e = D.reglages.visite.buts.find((x) => x.id === b.id), c = jeu.coeurs();
  jeu.e.visite.c[e.stat] = b.n; const a = jeu.e.argent, r = jeu.cloreVisite();
  egal(r.n, 2); egal(r.prime, b.prime); egal(jeu.e.argent, a + b.prime); egal(jeu.coeurs(), c + 2); egal(jeu.cloreVisite(), null);
  jeu.nouvelleVisite(); const vide = jeu.cloreVisite(); vrai(!vide.actif); egal(vide.n, 0); egal(jeu.coeurs(), c + 2);
});
const coup73 = (tirage) => { const jeu = visite73(), a = { id: 'X', client: D.clients.clients[0].id, etape: 'mission', prix: 1000, tech: 'toi', techs: ['toi'], duree: 1000, debutMission: jeu.e.t - 500, fin: jeu.e.t + 500 }; jeu.e.affaires = [a]; jeu.majCoup(0); jeu.hasard = () => tirage; return { jeu, a }; };
test('moment décisif : on empoche si on s’arrête, on perd un peu si ça casse', () => {
  let { jeu, a } = coup73(0.99); vrai(jeu.coup()); jeu.ouvrirCoup(); const f = a.fin; jeu.majCoup(5); egal(a.fin, f + 5);
  vrai(jeu.tenterCoup().ok); egal(jeu.arreterCoup(), 100); egal(a.prix, 1100); egal(jeu.coup(), null); egal(jeu.arreterCoup(), 0);
  ({ jeu, a } = coup73(0)); vrai(!jeu.tenterCoup().ok); egal(a.prix, 940); egal(jeu.tenterCoup(), null);
  ({ jeu, a } = coup73(0.99)); for (let i = 0; i < 3; i++) jeu.tenterCoup(); egal(a.prix, 1500); egal(jeu.e.visite.coup.etat, 'reussi');
});
test('moment décisif : prudent = rien ne change, une seule fois par visite', () => {
  const { jeu, a } = coup73(0.5); jeu.ouvrirCoup(); egal(jeu.arreterCoup(), 0); egal(a.prix, 1000); jeu.majCoup(1); egal(jeu.coup(), null);
});
test('ville : les seuils montent, chaque étape a son nom, une partie ancienne garde ses missions', () => {
  const E = D.reglages.embellie.etapes; for (let i = 1; i < E.length; i++) vrai(E[i].coeurs > E[i - 1].coeurs); for (const x of E) vrai(D.textes.ui.embellie.etapes[x.id].length === 2, x.id);
  const jeu = partie65(); delete jeu.e.coeurs; jeu.e.stats.missions = 20; egal(jeu.coeurs(), 20); const vus = []; jeu.on('embellie', (d) => vus.push(d.etape.id)); jeu.gagnerCoeurs(12); egal(vus.join(), 'air,eau2'); jeu.e.coeurs = 999; egal(jeu.prochaineEmbellie(), null);
});
test('menus : ils arrivent au fil des missions, tous là avec un réseau', () => {
  const jeu = partie65(); vrai(jeu.menuOuvert('missions')); vrai(!jeu.menuOuvert('objectifs')); jeu.e.stats.missions = 1; vrai(jeu.menuOuvert('objectifs')); vrai(!jeu.menuOuvert('carte')); vrai(!jeu.menuOuvert('style', 'agence')); jeu.e.reseau = [{}]; vrai(jeu.menuOuvert('carte'));
});
test('histoire : la suite d’un choix attend sa trace et ses missions', () => {
  const jeu = partie65(); jeu.e.stats.missions = 6; const h = jeu.histoireE(); h.vus = D.histoire.chapitres.filter((c) => !['riviere', 'riviere2'].includes(c.id)).map((c) => c.id); h.dernier = -9;
  egal(jeu.chapitreAJouer().id, 'riviere'); let trace; jeu.on('trace', (d) => (trace = d)); jeu.effetHistoire('trace', 'riviere=plage'); jeu.finirChapitre('riviere', []); egal(trace.etat, 'plage'); egal(jeu.e.traces.riviere, 'plage');
  jeu.e.stats.missions = 11; egal(jeu.chapitreAJouer(), null); jeu.e.stats.missions = 12; egal(jeu.chapitreAJouer().id, 'riviere2');
  jeu.e.traces = {}; egal(jeu.chapitreAJouer(), null);
});

// ---------- 1.7 : vie de la ville et de l'équipe ----------
function partieVie(h = Date.UTC(2026, 8, 15, 10)) { const j = partie65(); let ms = h; j._horloge = () => ms; j.avancerHeure = (x) => (ms += x * 3600000); j.e.stats.missions = 20; j.e.argent = 50000; j.e.colis = { prochain: h + 9e9, vus: [] }; return { jeu: j }; }
test('Vie : une seule invitation à la fois, espacée, et rien pendant le tutoriel', () => {
  const { jeu } = partieVie(), K = D.reglages.vie; const x = jeu.invitation(); vrai(x && x.type, 'aucune invitation');
  if (x.type === 'gazette') jeu.composerGazette(); else jeu.noterInvit(x.type); egal(jeu.invitation(), null); jeu.avancerHeure(K.ecartMinutes / 60 + 0.01); const y = jeu.invitation(); vrai(y && y.type !== x.type, 'la même revient');
});
test('Enquête : toutes les affaires sont solubles et les mesures désignent toujours le vrai coupable', () => {
  const { jeu } = partieVie(), P = D.vie.points, K = D.reglages.vie.enquete;
  for (const c of D.vie.enquetes) {
    egal(c.suspects.length, 4); for (const s of c.suspects) { vrai(jeu.lieuSuspect(s.id), s.id); vrai(jeu.nomSuspect(s.id), 'nom ' + s.id); }
    jeu.e.enquete = null; const E = jeu.ouvrirEnquete(); E.cas = c.id; E.coupable = c.suspects[1].id; for (const i of [0, 5, 9]) jeu.poserCapteur(i); egal(E.capteurs.length, K.capteurs); egal(jeu.poserCapteur(3), null); vrai(jeu.suspectsRestants().includes(E.coupable), c.id + ' : coupable éliminé');
  }
  vrai(P.length >= 10, 'trop peu de points');
});
test('Enquête : juste rapporte, faux coûte un peu, et l’affaire suivante attend', () => {
  const { jeu } = partieVie(), E = jeu.ouvrirEnquete(), a = jeu.e.argent; const r = jeu.accuser(E.coupable); vrai(r.ok && r.prime > 0 && jeu.e.argent === a + r.prime, 'prime'); egal(jeu.accuser(E.coupable), null); egal(jeu.invit_enquete(), null);
  jeu.avancerHeure(D.reglages.vie.enquete.heures + 1); vrai(jeu.invit_enquete(), 'pas de nouvelle affaire'); const F = jeu.ouvrirEnquete(), rep = jeu.e.reputation = 3, faux = jeu.casEnquete().suspects.find((s) => s.id !== F.coupable).id; vrai(F.cas !== E.cas || F.vus.length === 2, 'répète'); vrai(!jeu.accuser(faux).ok && jeu.e.reputation < rep, 'erreur sans effet');
});
test('Équipe : confidence, rêve, fidélité, et tout va dans l’album', () => {
  const { jeu } = partieVie(); while (jeu.equipeStable().length < 3) jeu.embaucher(jeu.candidats()[0].id, true); const t = jeu.equipeStable()[0]; t.vieMissions = 5;
  const x = jeu.invit_vie(); egal(x.sujet, 'confidence'); jeu.repondreVie(x, 0); egal(jeu.invit_vie(), null); t.vieMissions += D.reglages.vie.equipe.suiteMissions; const y = jeu.invit_vie(); egal(y.sujet, 'reve'); const a = jeu.e.argent; vrai(jeu.repondreVie(y, 0).ok, 'refus'); egal(jeu.e.argent, a - jeu.reve(t).cout); vrai(t.fidele, 'pas fidèle'); vrai(jeu.e.souvenirs.some((s) => s.type === 'reve'), 'pas de souvenir');
  egal(new Set(jeu.equipeStable().map((z) => jeu.reve(z).id)).size, jeu.equipeStable().length);
});
test('Grand chantier : trois phases, avancées par les missions, une seule fois par ville', () => {
  const { jeu } = partieVie(), K = D.reglages.vie.chantier; vrai(jeu.choisirProjet('serre'), 'projet'); egal(jeu.choisirProjet('stade'), false); const C = jeu.e.chantierVille;
  for (let p = 0; p < 3; p++) { egal(C.etat, 'choix'); vrai(jeu.choisirPhase(p !== 1), 'phase ' + p); egal(C.n, K.missions[p] - (p === 1 ? K.missionsRapide : 0)); for (let i = 0; i < C.n; i++) jeu.avancerChantier(); }
  egal(C.etat, 'fini'); egal(C.qualite, 2); vrai(C.fete, 'pas d’inauguration'); egal(jeu.invit_chantier(), null);
});
test('Duel : compte les bonnes actions, s’adapte au résultat, et n’enlève jamais plus que la mise', () => {
  const { jeu } = partieVie(), K = D.reglages.vie.duel, a = jeu.e.argent, cible = jeu.cibleDuel(); vrai(jeu.lancerDuel(500), 'duel'); egal(jeu.lancerDuel(0), false); egal(jeu.e.argent, a - 500);
  for (let i = 0; i <= cible; i++) jeu.suivreVie('missionFinie', {}); jeu.majDuel(); egal(jeu.e.duel.etat, 'fini'); const r = jeu.finirDuel(); vrai(r.gagne && r.gain === 1000 + K.prime, 'gain'); const n = jeu.e.duel.niveau; vrai(n > K.niveau.depart, 'niveau'); egal(jeu.invit_duel(), null);
  jeu.avancerHeure(K.pauseHeures + 1); vrai(jeu.lancerDuel(0), 'second'); egal(jeu.e.duel.stat, 'rapports'); jeu.avancerHeure(K.heures + 0.1); jeu.majDuel(); const s = jeu.finirDuel(); vrai(!s.gagne && jeu.e.duel.niveau < n, 'défaite');
});
test('Fêtes : aux bonnes dates, une fois par an, avec un cadeau qui existe', () => {
  for (const [m, d, f] of [[11, 24, 'noel'], [0, 3, 'noel'], [1, 17, 'carnaval'], [6, 20, 'ete'], [9, 31, 'halloween'], [4, 5, null]]) { const { jeu } = partieVie(new Date(2026, m, d, 12).getTime()), F = jeu.fete(); egal(F ? F.id : null, f); if (F) { vrai(jeu.meuble(F.meuble), F.meuble); vrai(jeu.repondreFete(0), f); egal(jeu.repondreFete(1), null); egal(jeu.invit_fete(), null); } }
  const a = partieVie(new Date(2026, 11, 26, 12).getTime()).jeu, b = partieVie(new Date(2027, 0, 2, 12).getTime()).jeu; egal(a.fete().cle, b.fete().cle);
});

console.log('Le monde (1.0)');
const partieMonde = () => { const p = partieVie(); p.jeu.e.stats.missions = 40; return p; };
test('poussières : la première est offerte, on l’attrape, elle paie une fois', () => {
  const { jeu } = partieMonde(); const a = { id: 'pp', client: 'menuiserie_dubois' }; jeu.poussieresE().libres = [];
  const o = jeu.croiserPoussiere(a, true); egal(o.id, 'copeau', 'poussière du métier :'); const argent = jeu.e.argent;
  const r = jeu.attraperPoussiere('copeau'); vrai(r.neuve && r.prime > 0); egal(jeu.e.argent, argent + r.prime); egal(jeu.attraperPoussiere('copeau'), null, 'une seule fois :');
  jeu.lacherPoussiere('copeau'); const b = jeu.e.argent, r2 = jeu.attraperPoussiere('copeau'); vrai(!r2.neuve); egal(jeu.e.argent, b, 'un doublon ne paie pas :');
});
test('poussières : toutes attrapables, cadeaux et modèles existants', () => {
  const E = D.monde.especes, agents = new Set(D.clients.clients.map((c) => c.agent)), metiers = new Set(D.clients.clients.map((c) => c.metier)), temps = new Set(Object.values(D.reglages.monde.meteo.saisons).flatMap(Object.keys));
  for (const x of E) { vrai(x.vrai && x.dit && x.corps, x.id); vrai(x.rare === 2 || x.speciale || (x.agents || []).some((a) => agents.has(a)) || metiers.has(x.metier) || (x.meteo || []).some((m) => temps.has(m)), 'introuvable : ' + x.id); }
  egal(new Set(E.map((x) => x.id)).size, E.length); const P = D.reglages.monde.poussieres.paliers; vrai(P[P.length - 1].n <= E.length); const { jeu } = partieMonde(); for (const p of P) if (p.meuble) vrai(jeu.meuble(p.meuble), p.meuble);
});
test('poussières : le hasard de la partie ne bouge pas', () => {
  const { jeu } = partieMonde(); const h = jeu.e.graine; for (let i = 0; i < 40; i++) { jeu.croiserPoussiere({ id: 'x' + i, client: 'menuiserie_dubois' }); jeu.meteo(); } egal(jeu.e.graine, h);
});
test('météo : stable six heures, pas de neige en Corse, prix bornés', () => {
  const { jeu, avancerHeure } = partieMonde(); const m = jeu.meteo().id; egal(jeu.meteo().id, m); vrai(D.monde.cieux);
  for (const t of Object.values(D.reglages.monde.meteo.types)) for (const v of [...Object.values(t.prix || {}), ...Object.values(t.duree || {})]) vrai(v >= 1 && v <= 1.2, 'effet léger');
  jeu.e.region = 'corse'; for (let i = 0; i < 60; i++) { jeu._d = i; const h = jeu.horloge; const t0 = h.call(jeu); jeu.horloge = () => t0 + i * 6 * 3600000; vrai(jeu.meteo().id !== 'neige'); jeu.horloge = h; }
});
test('mascotte : une seule, un câlin toutes les trois heures', () => {
  const { jeu } = partieMonde(); vrai(!jeu.adopterMascotte('dragon', 'X')); vrai(jeu.adopterMascotte('chevre', '')); egal(jeu.e.mascotte.nom, 'Norma'); vrai(!jeu.adopterMascotte('chat', 'B'));
  jeu.e.moral = 50; vrai(jeu.caresser().neuf); const m = jeu.e.moral; vrai(m > 50); vrai(!jeu.caresser().neuf); egal(jeu.e.moral, m);
});
test('saynètes : chaque choix répond, jamais deux fois', () => {
  const { jeu } = partieMonde(); jeu.adopterMascotte('chat', 'M'); jeu.e.reseau = [{ region: 'corse', ville: 'x', missions: 5 }]; jeu.e.argent = 9000;
  for (const s of D.monde.saynetes) { vrai(jeu.repondreSaynete(s.id, 0), s.id); egal(jeu.repondreSaynete(s.id, 1), null); } egal(jeu.invit_saynete(), null);
});
test('alerte : récompense selon les lieux, puis repos', () => {
  const { jeu } = partieMonde(); vrai(jeu.invit_alerte()); const r = jeu.finirAlerte(6, 6); vrai(r.argent > 0 && r.coeurs > 0); egal(jeu.invit_alerte(), null); const a = jeu.e.argent, z = jeu.finirAlerte(0, 6); egal(z.argent, 0); egal(jeu.e.argent, a);
  egal(D.reglages.monde.alerte.passages.length, D.reglages.monde.alerte.lieux);
});
test('finale : trois manches, perdue puis revanche, gagnée une fois', () => {
  const { jeu } = partieMonde(); egal(jeu.invit_finale(), null, 'pas avant la convocation :'); jeu.e.histoire = { ...(jeu.e.histoire || {}), vus: ['convocation'] }; vrai(jeu.invit_finale());
  jeu.e.equipe = jeu.e.equipe.slice(0, 1); jeu.e.reputation = 0; jeu.e.stats.missions = 1; jeu.commencerFinale(); let r; for (let i = 0; i < 3; i++) r = jeu.jouerManche(0); vrai(r.fini && !r.gagne, 'agence débutante : perdue'); egal(jeu.jouerManche(0), null); egal(jeu.invit_finale(), null, 'revanche plus tard :');
  jeu.e.finale.prochain = 0; jeu.e.stats.missions = 300; jeu.e.reputation = 5; jeu.e.moral = 90; for (const t of jeu.e.equipe) t.etoiles = 5; jeu.commencerFinale(); for (let i = 0; i < 3; i++) r = jeu.jouerManche(jeu.forceFinale(D.monde.finale.manches[i].id) >= D.reglages.monde.finale.seuilForce ? 1 : 0); vrai(r.gagne, `agence solide : gagnée (${jeu.e.finale.toi} à ${jeu.e.finale.elle})`); vrai(jeu.e.drapeaux.finaleGagnee); egal(jeu.invit_finale(), null);
  vrai(D.histoire.chapitres.some((c) => c.condition.drapeau === 'finaleGagnee')); vrai(jeu.bilanFinal().missions >= 300);
});
test('premiers pas : dans l’ordre, payés une fois, cadeau de la région', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.pas = 0; const p = jeu.premierPas(); egal(p.stat, 'poussieres'); egal(jeu.prendrePas(), 0, 'pas encore fait :'); jeu.poussieresE().vues.copeau = 1; const a = jeu.e.argent; vrai(jeu.prendrePas() > 0 && jeu.e.argent > a); egal(jeu.premierPas().i, 1);
  for (const r of D.regions.regions) { jeu.e.region = r.id; vrai(jeu.meuble(jeu.meubleRegion()), 'objet de ' + r.id); }
});

test('nouvelle région : collection, mascotte et finale suivent le joueur', () => {
  const { jeu } = partieMonde(); jeu.poussieresE().vues = { copeau: 3 }; jeu.adopterMascotte('chien', 'Rex'); jeu.e.drapeaux.finaleGagnee = true; jeu.etatRegion = () => 'possible';
  const n = jeu.ouvrirRegion('corse'); egal(n.poussieres.vues.copeau, 3); egal(n.mascotte.nom, 'Rex'); vrai(n.drapeaux.finaleGagnee); const s = deserialiser(serialiser(n, 1), D); egal(s.mascotte.nom, 'Rex', 'sauvegardé :');
});

console.log('Le bureau entre collègues (1.1)');
const partieBureau = (t) => { const p = partieVie(t); p.jeu.e.stats.missions = 40; p.jeu.e.argent = 5000; return p; };
test('défi : identique chez tout le monde, soluble, un nouveau chaque jour', () => {
  const vus = new Set(); for (let d = 0; d < 40; d++) {
    const t = new Date(2027, 0, 5 + d, 9).getTime(), a = partieBureau(t).jeu, b = partieBureau(t + 9 * 3600000).jeu; b.e.region = 'corse'; b.e.ville = 'Autre'; b.e.graine = 999;
    const x = a.commencerDefi(), y = b.commencerDefi(); egal(JSON.stringify(x), JSON.stringify(y), 'même défi :'); const cas = D.vie.enquetes.find((q) => q.id === x.enq.cas); vrai(a.enqueteSoluble(cas, x.enq.vents), 'soluble'); vus.add(JSON.stringify(x.enq));
  } vrai(vus.size > 35, 'varié');
});
test('défi : score sur 100, payé une fois, l’enquête de la ville ne bouge pas', () => {
  const { jeu, avancerHeure } = partieBureau(new Date(2027, 0, 5, 9).getTime()); vrai(jeu.invit_defi()); jeu.proposerDefi(); egal(jeu.invit_defi(), null); const ville = JSON.stringify(jeu.e.enquete);
  const x = jeu.commencerDefi(); jeu._defiActif = true; jeu.poserCapteur(0); egal(x.enq.capteurs.length, 1); const r = jeu.accuser(x.enq.coupable); jeu._defiActif = false; vrai(r.ok); egal(r.points, 60); egal(JSON.stringify(jeu.e.enquete), ville);
  const a = jeu.e.argent, f = jeu.finirDefi([true, true, true, true, true, true]); egal(f.score, 100); vrai(jeu.e.argent > a); egal(jeu.finirDefi([true]), null); egal(jeu.commencerDefi().score, 100, 'un seul essai :'); jeu.avancerHeure(24); egal(jeu.scoreDuJour(), null); vrai(jeu.invit_defi());
});
test('classement : le score voyage dans le message, sans rien casser', () => {
  const t = new Date(2027, 0, 5, 9).getTime(), a = partieBureau(t).jeu, b = partieBureau(t).jeu; a.nommer('  Zoé <b>é️ '); const n = a.numeroDefi(); a.e.scores = { [n]: 87, [n - 1]: 40 }; b.nommer('Paul'); b.e.scores = { [n]: 60 };
  const c = a.codeScore(), r = b.lireScore(`Coucou\nTu fais mieux ? https://exemple.test/jeu/#s=${c}`); egal(r.score, 87); vrai(!/[<>]/.test(r.nom)); const L = b.classement(); egal(L[0].score, 87); egal(L[1].moi, true); egal(b.classement(true)[0].score, 127); egal(b.aBattre().score, 87);
  egal(b.lireScore('#s=' + c.slice(0, -1) + (c.endsWith('a') ? 'b' : 'a')), null, 'abîmé :'); egal(b.lireScore('bonjour'), null); egal(b.lireScore(null), null); vrai(a.lireScore('#s=' + c).moi); b.lireScore('#s=' + c); egal(Object.keys(b.e.collegues).length, 1, 'pas de doublon :'); b.oublierCollegue(r.id); egal(b.classement().length, 1);
});
test('geste : de temps en temps, petit bonus, jamais deux fois', () => {
  const { jeu } = partieBureau(); const a = { id: 'g1', client: 'menuiserie_dubois', etape: 'mission', prix: 2000, tech: jeu.e.equipe[0].id }; vrai(jeu.gestePossible(a)); egal(jeu.finirGeste(a, 'parfait'), 80); egal(a.prix, 2080); egal(jeu.finirGeste(a, 'parfait'), 0);
  const b = { ...a, id: 'g2', geste: undefined }; egal(jeu.gestePossible(b), null, 'repos :'); jeu.avancerHeure(1); vrai(jeu.gestePossible(b)); jeu.passerGeste(b); jeu.avancerHeure(1); egal(jeu.gestePossible({ ...b, geste: undefined }), null); for (const m of e_metiersPose()) vrai(D.bureau.gestes[m], 'geste de ' + m);
});
function e_metiersPose() { return D.metiers.metiers.filter((m) => m.actionPose).map((m) => m.id); }
test('clients impossibles : tous jouables, une fois, un cadeau au cinquième', () => {
  const { jeu } = partieBureau(); let n = 0, m = null; for (;;) { const x = jeu.invit_impossible(); if (!x) break; const r = jeu.finirImpossible(x.sujet, n % 3 ? 'bien' : 'rate'); vrai(r.argent > 0, x.sujet); if (r.meuble) m = [r.n, r.meuble.id]; egal(jeu.finirImpossible(x.sujet, 'bien'), null); egal(jeu.invit_impossible(), null, 'repos :'); jeu.avancerHeure(50); n++; }
  egal(n, D.bureau.impossibles.length); egal(m[0], 5); vrai(jeu.mobilier().some((o) => o.id === m[1])); for (const x of D.bureau.impossibles) vrai(D.bureau.gestes[x.geste] && x.choix.length === 2 && x.oui && x.non, x.id);
});
test('collègues : nom, look et manie, le rêve ne change pas', () => {
  const { jeu } = partieBureau(); const t = jeu.e.equipe.find((x) => !x.joueur) || (jeu.e.equipe.push({ id: 'zz', prenom: 'Léa', etoiles: 2, traits: [], modele: 'character-female-a' }), jeu.e.equipe[jeu.e.equipe.length - 1]); const r = jeu.reve(t).id;
  vrai(jeu.personnaliser(t.id, { prenom: 'Martine', modele: D.bureau.looks[2], manie: 'cafe' })); egal(t.prenom, 'Martine'); egal(jeu.reve(t).id, r); egal(t.phrase, jeu.manie(t).dit); jeu.personnaliser(t.id, { prenom: '   ', modele: 'inconnu' }); egal(t.prenom, 'Martine'); egal(t.modele, D.bureau.looks[2]);
  const moi = jeu.e.equipe.find((x) => x.joueur), avant = moi.prenom; jeu.personnaliser(moi.id, { prenom: '', modele: D.bureau.looks[4] }); egal(moi.prenom, avant); egal(moi.modele, D.bureau.looks[4]); jeu.personnaliser(moi.id, { prenom: 'Bob', modele: D.bureau.looks[5] }); egal(moi.prenom, 'Bob'); egal(jeu.pseudo(), 'Bob');
});
test('Gazette : une vraie une, trois brèves, tous les cinq jours', () => {
  const { jeu } = partieBureau(); jeu.e.gazette = undefined; jeu.noterFait('contestation', {}); jeu.noterFait('impossibleOui', { t: 'Le fantôme du manoir' }); vrai(jeu.invit_gazette()); const N = jeu.composerGazette(); vrai(/fantôme/.test(N.une.titre), N.une.titre); vrai(N.breves.length >= 3); vrai(!/\{\w+\}|undefined/.test(JSON.stringify([N.une, N.breves])), 'texte complet'); egal(jeu.invit_gazette(), null); jeu.avancerHeure(24 * 5 + 1); vrai(jeu.invit_gazette());
  const F = { p: 'Léa', n: 4, t: 'X' }; for (const t of Object.keys(D.bureau.gazette.unes)) { jeu.noterFait(t, F); const Z = jeu.composerGazette(); vrai(Z.une.titre && !/\{\w+\}|undefined/.test(JSON.stringify([Z.une, Z.breves])), t); }
});
test('nouvelle région : classement, défi et Gazette suivent', () => {
  const { jeu } = partieBureau(); jeu.nommer('Bob'); jeu.e.scores = { 3: 50 }; jeu.e.collegues = { abcd: { nom: 'Zoé', scores: {} } }; jeu.composerGazette(); jeu.etatRegion = () => 'possible'; const n = deserialiser(serialiser(jeu.ouvrirRegion('corse'), 1), D); egal(n.pseudo, 'Bob'); egal(n.scores[3], 50); egal(n.collegues.abcd.nom, 'Zoé'); egal(n.gazette.n, 1);
});

test('boutons : chacun est relié à une action (« Nom et look » ne l’était pas)', () => {
  const T = readdirSync(new URL('../src/ui/', import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => readFileSync(new URL('../src/ui/' + f, import.meta.url), 'utf8')).join('\n');
  const morts = [...new Set([...T.matchAll(/<button[^>]*?\sdata-([a-z-]+)/g)].map((m) => m[1]))].filter((d) => !T.includes('[data-' + d) && !T.includes('dataset.' + d.replace(/-(.)/g, (_, x) => x.toUpperCase()))); egal(morts.join(', '), '');
});
test('Le pari : trois propositions fixes, des règles vraiment appliquées, une médaille au rachat', () => {
  const { jeu } = partieVie(); for (const r of D.regions.regions) { const L = jeu.parisProposes(r.id).map((p) => p.id); egal(new Set(L).size, 3); egal(JSON.stringify(L), JSON.stringify(jeu.parisProposes(r.id).map((p) => p.id))); }
  for (const p of D.paris.paris) { jeu.e.pari = null; const avant = Object.fromEntries(Object.keys(p.effet).map((k) => [k, jeu.regle(k, k === 'chance' ? 0 : 1)])); jeu.e.pari = { id: p.id, debut: jeu.horloge() }; for (const k of Object.keys(p.effet)) vrai(jeu.regle(k, k === 'chance' ? 0 : 1) !== avant[k], p.id + ' ' + k); if (p.equipeMax) vrai(jeu.places() <= p.equipeMax, 'équipe'); }
  jeu.avancerHeure(24 * 3); jeu.majPari(); egal(jeu.invitation()?.type === 'medaille', false); jeu.e.drapeaux.jaunes_absorbes = true; jeu.majPari(); jeu.majPari(); egal(jeu.e.medailles.length, 1); egal(jeu.e.pari.medaille, 'or'); egal(jeu.invitation().type, 'medaille');
  const a = jeu.e.argent, m = jeu.prendreMedaille(); vrai(m.gain > 0 && jeu.e.argent === a + m.gain); egal(jeu.prendreMedaille(), null);
});
test('La valise : trois objets au plus, payés avec ce qui reste, et l’ancienne agence ne bouge pas', () => {
  const { jeu } = partieVie(); jeu.e.drapeaux.jaunes_absorbes = true; jeu.e.argent = 1e6; jeu.e.equipe.push({ id: 'essai', prenom: 'Nora', etoiles: 4, traits: [] }); const r = D.regions.regions.find((x) => jeu.etatRegion(x.id) === 'possible'), avant = JSON.stringify(jeu.e);
  for (const o of jeu.objetsValise(r)) { const vide = jeu.ouvrirRegion(r.id), n = jeu.ouvrirRegion(r.id, { pari: 'petite', valise: [o.id] }); egal(n.pari.id, 'petite'); vrai(JSON.stringify({ ...n, pari: 0 }) !== JSON.stringify({ ...vide, pari: 0 }), o.id); const s = (P) => Object.values(P).reduce((x, y) => x + y, 0); vrai(Math.abs(s(n.parts) - s(vide.parts)) < 0.01, 'parts'); }
  const tous = jeu.objetsValise(r).map((o) => o.id); egal(jeu.valiseValide(r, tous), false); egal(jeu.valiseValide(r, ['materiel', 'materiel']), false); vrai(jeu.valiseValide(r, tous.slice(0, 3))); egal(JSON.stringify(jeu.e), avant); jeu.e.argent = jeu.prixRegion(r); egal(jeu.valiseValide(r, ['materiel']), false);
});
test('Le drone : il rentre toujours, le meilleur score est possible, une fois par jour', () => {
  const { jeu } = partieVie(); for (let k = 0; k < 25; k++) {
    vrai(jeu.invit_drone(), 'pas de vol'); const A = jeu.ouvrirDrone(), base = jeu.toit('agence'), P = A.arrets.map((a) => ({ ...a, xy: jeu.toit(a.id) })); vrai(P.every((p) => p.xy), 'toit inconnu'); egal(new Set(A.arrets.map((a) => a.id)).size, A.arrets.length);
    const b = meilleureRoute(base, P, A.budget); egal(b.n, A.best); vrai(b.route.length < P.length, 'trop facile'); for (const i of b.route) vrai(jeu.ajouterToit(i), 'route refusée'); egal(jeu.ajouterToit(b.route[0]), false); const E = jeu.etatDrone(); vrai(E.fait + E.retour <= 1.0001, 'batterie');
    if (k % 2) { while (jeu.effacerToit()); egal(jeu.finirDrone(), null); jeu.ajouterToit(jeu.etatDrone().couts.find((c) => c.ok).i); } const a = jeu.e.argent, r = jeu.finirDrone(); vrai(r.gain > 0 && jeu.e.argent === a + r.gain); if (!(k % 2)) egal(r.note, 2); egal(jeu.invit_drone(), null); jeu.avancerHeure(D.drone.heures + 0.1);
  } egal(jeu.ouvrirDrone().arrets.length, D.drone.arrets.max);
  egal(jeu.invitation().type, 'drone'); jeu.avancerHeure(1); const autre = jeu.invitation(); vrai(autre && autre.type !== 'drone', 'le drone laissé de côté bloque le reste');
});
test('mission réservée : elle ne relance plus le joueur', () => {
  const { jeu } = partieBureau(); jeu.e.affaires = []; jeu.nouvelAppel(); const a = jeu.affairesActives()[0]; a.etape = 'aPlanifier';
  vrai(!jeu.reservee(a)); vrai(jeu.mettreEnFile(a.id, jeu.e.equipe[0].id)); egal(jeu.reservee(a), jeu.e.equipe[0].id);
  vrai(!jeu.guideListe().some((x) => x.id === 'planifier' || x.id === 'piece' || x.id === 'clients'));
});
test('1.10 : Gérard ne propose une formation que si elle est possible tout de suite', () => {
  const { jeu } = partieBureau(); jeu.freinFaisable('vehicule'); const t = jeu.e.equipe[0];
  jeu.e.affaires = []; jeu.nouvelAppel(); const a = jeu.affairesActives()[0]; a.etape = 'aPlanifier';
  const m = jeu.metierDe(a).id; jeu.manque = () => 'habilitation'; jeu.e.equipe.forEach((x) => { x.diplomes = []; });
  let possible = false; jeu.peutDiplomer = () => possible; vrai(!jeu.freinFaisable('habilitation'), 'pas les moyens : silence');
  possible = true; vrai(jeu.freinFaisable('habilitation'));
  t.diplomeEnCours = m; vrai(!jeu.freinFaisable('habilitation'), 'déjà en formation');
});
test('1.10.1 : aucun objectif ni défi ne demande une action retirée du jeu', () => {
  if (D.reglages.mission.pose.actif === false) { vrai(!D.defis.defis.some((d) => d.type === 'poses')); vrai(!D.objectifs.objectifs.some((o) => o.type === 'poses')); }
  const { jeu } = partieBureau(); jeu.majDefis(); jeu.e.defis.liste[0] = { id: 'poses4', fait: false, recupere: false }; jeu.majDefis();
  egal(jeu.defisDuJour().length, D.defis.parJour); vrai(!jeu.e.defis.liste.some((x) => x.id === 'poses4'));
});
test('démarcher : jamais de paiement sans appel', () => {
  const { jeu } = partieBureau(); jeu.e.argent = 9e4; const c = D.clients.clients; jeu.e.affaires = [];
  for (let i = 0; i < 12; i++) jeu.e.affaires.push({ id: 'P' + i, client: c[i].id, etape: 'appel', debut: jeu.e.t, prix: 0 });
  vrai(!jeu.appelPossible()); vrai(!jeu.prospecter('dejeuner')); egal(jeu.e.argent, 9e4);
});
test('bandeau de Gérard : toujours une suite, dans l’ordre, textes complets', () => {
  const G = D.guide, { jeu } = partieBureau(), vus = new Set(); egal(new Jeu(D).guide().length, 0);
  const voir = () => { const L = jeu.guide(); vrai(L.length && L[L.length - 1].id === 'attendre'); for (const x of L) { vus.add(x.id); const P = G.pas[x.id]; vrai(P && P.texte && P.court, x.id); const v = { ...x.v }; if (v.but) v.nom = 'but'; for (const k of ['texte', 'court']) vrai(!/\{\w+\}|undefined/.test(P[k].replace(/\{(\w+)\}/g, (m, c) => v[c] ?? m)), x.id + ' ' + k); if (x.id === 'invit') vrai(G.invitations[x.invit.type], x.invit.type); } egal(new Set(L.map((x) => x.cle)).size, L.length); return L; };
  voir(); jeu.e.argent = 5e5; voir(); jeu.e.affaires = []; jeu.nouvelAppel(); const a = jeu.affairesActives()[0]; vrai(voir().some((x) => x.id === 'appel'));
  a.etape = 'aEncaisser'; a.prix = 2000; const L = voir().filter((x) => !['scene', 'coup'].includes(x.id)); egal(L[0].id, 'encaisser'); vrai(jeu.guidePlusTard(L[0])); vrai(!voir().some((x) => x.id === 'encaisser'), 'repoussé');
  for (const f of ['drone', 'medaille', 'enquete', 'vie', 'mascotte', 'chantier', 'alerte', 'duel', 'saynete', 'impossible', 'fete', 'gazette', 'defi', 'finale', 'poussiere']) vrai(G.invitations[f], f);
  for (const [k, P] of Object.entries(G.pas)) { vrai(P.texte.length <= 92, k + ' trop long'); vrai(!P.menu || D.textes.ui.rail[P.menu], k + ' menu inconnu'); }
});
test('calques plein écran : le doigt passe à travers, vers la ville', () => {
  const css = ['style', 'theme-pro', 'theme-jeu'].map((f) => readFileSync(new URL('../src/ui/' + f + '.css', import.meta.url), 'utf8')).join('\n');
  vrai(css.includes(':where(#ui > *) { pointer-events: auto; }') && !/^#ui > \* \{/m.test(css), 'la règle générale ne doit pas écraser celles des calques');
  vrai(css.includes(':where(#ancres button'), 'tout bouton posé sur la ville se touche d’office');
  for (const c of ['bulle', 'pous-cible']) vrai(new RegExp('^\\.' + c + '[^{]*\\{[^}]*pointer-events: auto', 'm').test(css), c + ' se touche (le calque #ancres laisse tout passer)');
  vrai(css.includes('.modale-fond:not(.vu) *') && css.includes('.gerard.cache *') && css.includes('.feuille:not(.ouverte) *'), 'rien d’invisible ne prend un clic');
  for (const c of ['voile-meteo', 'photo-ui', 'doigt', 'bas', 'vues', 'volants']) vrai(new RegExp('^(\\.[\\w-]+, )?\\.' + c + ' \\{[^}]*pointer-events: none', 'm').test(css), c + ' laisse passer le doigt');
});

console.log('Premiers jours (1.2)');
test('première visite : 12 minutes rapides, une seule fois, puis le rythme normal', () => {
  const jeu = partie65(), P = D.reglages.elan.premiere; delete jeu.e.elan; vrai(jeu.debutVisite(), 'lancée');
  egal(jeu.echelle(), P.echelle); vrai(Math.abs(jeu.enReel(P.dureeSecondes) - 720) < 1, '12 minutes réelles'); egal(Math.round(jeu.enJeu(jeu.enReel(400))), 400);
  jeu.e.t = jeu.e.elan.fin; const h = jeu.horloge(); jeu._horloge = () => h + 3 * 3600000; vrai(jeu.debutVisite(), 'deuxième visite'); egal(jeu.echelle(), D.reglages.elan.echelle);
});
test('aménagements : achat sur 3 niveaux, revenu, jamais sans argent', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.stats.missions = 0; vrai(!jeu.amenager('fontaine'), 'trop tôt'); jeu.e.stats.missions = 10; jeu.e.argent = 100; vrai(!jeu.amenager('fontaine'), 'pas assez');
  jeu.e.argent = 100000; const base = jeu.revenuAmenagements(); egal(base, 0);
  for (let i = 1; i <= 3; i++) { vrai(jeu.amenager('fontaine'), 'niveau ' + i); egal(jeu.niveauAm('fontaine'), i); }
  vrai(!jeu.amenager('fontaine'), 'maximum'); egal(jeu.revenuAmenagements(), D.amenagements.revenu[2]); egal(jeu.e.argent, 100000 - D.amenagements.prix.reduce((s, p) => s + p, 0));
});

test('Ton quartier : six terrains, un bâtiment amène ses clients, l’air change les prix, rien ne casse après un rasage', () => {
  const jeu = finTuto(); sansScenes(jeu); const T = D.terrains; vrai(!jeu.construireTerrain('t1', 'usine'), 'quartier fermé'); jeu.e.stats.missions = 6; jeu.e.argent = 200000; vrai(jeu.ouvrirQuartier(T.quartier), 'ouverture');
  const a0 = jeu.e.argent; vrai(jeu.construireTerrain('t1', 'usine')); egal(jeu.e.argent, a0 - jeu.typeTerrain('usine').prix); vrai(!jeu.construireTerrain('t1', 'parc'), 'déjà pris');
  const c = jeu.client('tr-t1-usine-vlep'); vrai(c && c.nom === jeu.terrain('t1').nom, 'client'); vrai(!jeu.clientInstalle(c), 'chantier'); egal(jeu.etatBatiment(jeu.batimentDef('t1'))[0], 'chantier'); const p0 = jeu.prixDevis(c, 'normal');
  jeu.e.chantiers.t1.fin = jeu.e.t; jeu.majQuartiers(); vrai(jeu.clientInstalle(c), 'installé'); egal(jeu.airQuartier().etat, 'mauvais'); vrai(jeu.prixDevis(c, 'normal') < p0, 'air mauvais = devis en baisse');
  for (const a of jeu.affairesActives()) a.etape = 'fini'; egal(jeu.prochainClient().id, c.id, 'le nouveau appelle en premier');
  for (const t of ['t2', 't3']) { vrai(jeu.construireTerrain(t, 'parc')); jeu.e.chantiers[t].fin = jeu.e.t; } jeu.majQuartiers(); egal(jeu.airQuartier().etat, 'bon'); vrai(jeu.prixDevis(c, 'normal') > p0, 'air bon = devis en hausse');
  jeu.e.affaires.push({ id: 999, client: c.id, etape: 'mission' }); vrai(!jeu.raserTerrain('t1'), 'mission en cours'); jeu.e.affaires.at(-1).etape = 'fini'; vrai(jeu.raserTerrain('t1')); vrai(jeu.client(c.id).nom, 'une vieille affaire retrouve son client'); vrai(!D.clients.clients.some((x) => x.batiment === 't1'));
  const j2 = new Jeu(D, deserialiser(serialiser(jeu.e), D)); egal(Object.keys(j2.terrainsE()).length, 2); vrai(D.clients.clients.some((x) => x.batiment === 't2'), 'clients rétablis au chargement');
  for (const t of T.types) { vrai(new Set(t.noms).size === t.noms.length, 'noms'); for (const x of t.clients) vrai(D.metiers.metiers.some((m) => m.id === x.metier), 'métier ' + x.metier); } new Jeu(D);
});
test('Entre chez le client : une bonne réponse au moins, un bonus, jamais de punition, le temps attend', () => {
  const T = D.ateliers; for (const [k, t] of Object.entries(T.themes)) { vrai(t.personnes.length >= 4 && t.personnes.some((p) => p.note === 2) && t.personnes.some((p) => p.note === 0), k); egal(new Set(t.personnes.map((p) => p.id)).size, t.personnes.length); }
  for (const n of [0, 1, 2]) {
    const jeu = finTuto(); sansScenes(jeu); const c = D.clients.clients.find((x) => jeu.themeAtelier(x) === 'bois' && x.batiment); vrai(c, 'client'); egal(jeu.themeAtelier({ metier: 'rejets', agent: 'poussières' }), null);
    const a = { id: 990, client: c.id, etape: 'mission', prix: 3000, debutMission: jeu.e.t, fin: jeu.e.t + 60 }; jeu.e.affaires.push(a); jeu.majAtelier(1); vrai(!jeu.atelier(), 'pas tout de suite'); jeu.e.t += 3; jeu.majAtelier(1); const A = jeu.atelier(); vrai(A && A.gens.length === 3 && new Set(A.gens).size === 3, 'trois personnes');
    const P = T.themes.bois.personnes; vrai(A.gens.some((id) => P.find((p) => p.id === id).note === 2), 'une bonne réponse'); const f = a.fin; jeu.ouvrirAtelier(); jeu.majAtelier(5); egal(a.fin, f + 5, 'le temps attend');
    A.gens[0] = P.find((p) => p.note === n).id; const r = jeu.equiperAtelier(A.gens[0]); egal(r.note, n); egal(a.prix, 3000 + r.gain); vrai(r.gain >= 0 && (n === 0) === (r.gain === 0), 'bonus'); vrai(!jeu.atelier() && !jeu.equiperAtelier(A.gens[0]), 'une seule fois'); vrai(jeu.risqueAtelier(a) <= 1, 'risque');
  }
});
test('Améliorer sur place : chaque pièce a son bouton dans l’agence, sans se marcher dessus', () => {
  const L = D.pieces.surPlace.postes, ids = L.map((x) => x.id); egal(new Set(ids).size, ids.length); for (const p of D.pieces.pieces) vrai(L.some((x) => x.type === 'piece' && x.id === p.id), p.id); for (const t of ['local', 'materiel', 'accreditation', 'special']) vrai(L.some((x) => x.type === t && x.nom && x.picto), t);
  for (const a of L) for (const b of L) if (a !== b) vrai(Math.hypot(((a.x - a.z) - (b.x - b.z)) * 0.7, (a.x + a.z - b.x - b.z) * 0.35 - (a.y - b.y) * 0.85) > 1.1, a.id + ' / ' + b.id);
});
test('Chez un collègue : l’agence et la surprise voyagent dans un lien, rien d’étranger n’entre dans la partie', () => {
  const A = finTuto(), B = finTuto(); for (const j of [A, B]) { j.e.stats.missions = 12; j._horlogeSim = Date.UTC(2026, 11, 22, 10); } A.nommer('Karim'); B.nommer('Lucie'); A.e.pieces = { pause: 4 }; A.e.mobilier = [{ id: D.reglages.mobilier.liste[1].id, x: 1.5, z: -1.25, r: 90, p: 1 }];
  const code = '#v=' + A.codeAgence(); vrai(code.length < 1800, 'lien court : ' + code.length); const v = B.lireAgence('Viens voir ' + code); vrai(v && v.nom === 'Karim' && v.pieces.pause === 4 && v.mobilier.length === 1 && v.missions === 12, 'agence lue');
  vrai(A.lireAgence(code).moi, 'la mienne'); egal(B.lireAgence(code.slice(0, -1) + (code.endsWith('a') ? 'b' : 'a')), null); egal(B.lireAgence('bonjour'), null);
  const avant = JSON.stringify(B.e), P = B.chezCollegue(v); P.styleAgence(); P.mobilier().push({}); P.enMission(); P.e.pieces.pause = 1; egal(JSON.stringify(B.e), avant, 'ma partie intacte'); egal(B.agences().length, 1);
  const m0 = B.e.moral = 50; vrai(B.noterVisite(v) > 0 && B.e.moral > m0 && B.noterVisite(v) === 0, 'une visite par jour');
  const lien = '#c=' + B.codeSurprise(v, 'canard'); vrai(B.recevoirSurprise(lien).autre, 'pas pour moi'); A.e.moral = 50; const s = A.recevoirSurprise(lien); vrai(s && s.nom === 'Lucie' && s.moral > 0 && A.surpriseTable().id === 'canard', 'reçue'); vrai(A.recevoirSurprise(lien).deja, 'une seule fois'); egal(A.e.moral, 50 + s.moral);
  const A2 = new Jeu(D, deserialiser(serialiser(A.e), D)); A2._horlogeSim = A._horlogeSim + 3600000; egal(A2.surpriseTable().id, 'canard'); A2._horlogeSim += 48 * 3600000; egal(A2.surpriseTable(), null); for (const x of D.visites.surprises) vrai(x.nom && x.picto && x.envoi && x.recu, x.id);
});
test('un dilemme à la fois : une pause après chaque choix, puis la suite arrive', () => {
  D.reglages.cadenceImprevus.ecartScenesReel = 90;
  try {
    const jeu = partie65(); jeu.e.stats.missions = 4; jeu.e.scenesVues = []; jeu.e.affaires = []; jeu.e.elan = { debut: jeu.horloge(), fin: jeu.e.t + 9999 }; jeu.verifierScenes(); vrai(jeu.e.scene, 'premier dilemme');
    jeu.choisir(jeu.sceneJouee().choix.find((c) => jeu.choixPossible(c)).id); const libre = jeu.e.sceneLibre; vrai(libre - jeu.e.t >= 59, 'pause de 90 s réelles');
    jeu.verifierScenes(); vrai(!jeu.e.scene && !jeu.chapitreAJouer(), 'rien pendant la pause'); jeu.e.t = libre; jeu.verifierScenes(); vrai(jeu.e.scene || jeu.chapitreAJouer(), 'la suite arrive');
  } finally { D.reglages.cadenceImprevus.ecartScenesReel = 0; }
});

test('1.10 : la tour et les transports se débloquent, coûtent, rapportent et accélèrent', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.stats.missions = 0; jeu.e.argent = 9e6; vrai(!jeu.batirEtage() && !jeu.acheterTransport(), 'trop tôt');
  jeu.e.stats.missions = 200; jeu.e.argent = 10; vrai(!jeu.batirEtage(), 'pas assez');
  jeu.e.argent = 9e6; for (let i = 0; i < D.empire.tour.etages.length; i++) vrai(jeu.batirEtage(), 'étage ' + (i + 1));
  vrai(!jeu.batirEtage(), 'sommet'); egal(jeu.revenuTour(), D.empire.tour.etages.reduce((s, x) => s + x.revenu, 0));
  egal(jeu.facteurFlotte(), 1); for (let i = 0; i < 4; i++) vrai(jeu.acheterTransport(), 'palier ' + (i + 1));
  vrai(!jeu.acheterTransport(), 'maximum'); vrai(jeu.facteurFlotte() < 0.75, 'plus rapide');
});

test('1.11 : à l’embauche on choisit le métier, et on peut revenir en arrière', () => {
  const jeu = finTuto(); sansScenes(jeu); jeu.e.metiers = [...new Set([...jeu.e.metiers, 'rejets'])]; const c = jeu.candidats().find((x) => !x.canal), n = jeu.e.equipe.length;
  vrai(jeu.embaucher(c.id, false, 'rejets'), 'embauché'); const t = jeu.e.equipe.find((x) => x.id === c.id); egal(t.diplomes.join(), 'rejets');
  egal(jeu.annulerEmbauche(c.id), c.prenom); egal(jeu.e.equipe.length, n); vrai(jeu.candidats().some((x) => x.id === c.id), 'de retour');
  jeu.embaucher(c.id); jeu.e.t += 4000; vrai(!jeu.annulerEmbauche(c.id), 'trop tard');
});
test('1.11 : chaque achat du garage donne un bonus qui reste', () => {
  const jeu = finTuto(); jeu.e.argent = 9e6; const c = D.clients.clients[0], p0 = jeu.prixDevis(c, D.reglages.devis.niveaux[0].id), m0 = jeu.reposMoral();
  const K = D.reglages.garage; for (const g of ['modeles', 'couleurs', 'bandes', 'toits']) for (const x of K[g]) if (x.prix && !x.gamme) { vrai(x.bonus, x.nom); vrai(jeu.validerGarage({ [{ modeles: 'modele', couleurs: 'couleur', bandes: 'bande', toits: 'acc' }[g]]: x.id }), x.nom); }
  const b = jeu.bonusGarage(); vrai(b.prix > 20 && b.vitesse >= 10 && b.moral > 10, JSON.stringify(b)); vrai(jeu.prixDevis(c, D.reglages.devis.niveaux[0].id) > p0 * 1.2, 'mieux payé'); vrai(jeu.reposMoral() >= m0, 'moral');
});

{ const S = await import('../src/son.js'), { readdirSync } = await import('node:fs');
  test('1.16 : chaque son est relié à un événement qui existe', () => {
    const code = readdirSync(new URL('../src/logic/', import.meta.url)).map((f) => readFileSync(new URL('../src/logic/' + f, import.meta.url), 'utf8')).join('');
    for (const [e, n] of Object.entries(S.SUR)) { vrai(S.EFFETS[n], n); vrai(code.includes(`emettre('${e}'`), e); }
  }); }
{ const P = await import('../outils/precharger.mjs'), html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  test('précharge : la liste dans index.html est à jour (sinon : node outils/precharger.mjs)', () => { vrai(html.includes(P.bloc()), 'liste périmée'); });
  test('hors ligne : version et liste de sw.js à jour (sinon : node outils/precharger.mjs)', () => { egal(readFileSync(new URL('../sw.js', import.meta.url), 'utf8') === P.sw(), true); }); }

console.log(`\n${ok} réussis, ${ko} en échec`);
process.exit(ko ? 1 : 0);
