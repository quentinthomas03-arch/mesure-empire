// Refonte 1.0 : simulation en temps réel d’un joueur qui passe 3 ou 4 fois par jour, 5 min à chaque visite.
// node tests/simulation-semaine.mjs . [jours=14] [graine=7] [visitesParJour=4]
// Affiche une ligne par jour, les ouvertures de régions, et d’où viennent les points de parts de marché.
import { pathToFileURL } from 'url';
import fs from 'fs';
const racine = process.argv[2], JOURS = Number(process.argv[3] || 14);
const { Jeu, nouvelEtat } = await import(pathToFileURL(racine + '/src/logic/jeu.js'));
const D = {}; for (const f of fs.readdirSync(racine + '/data').filter((x) => x.endsWith('.json'))) D[f.slice(0, -5)] = JSON.parse(fs.readFileSync(racine + '/data/' + f, 'utf8'));
let graine = Number(process.argv[4] || 7); const hasard = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
const HEURES = Number(process.argv[5] || 4) === 3 ? [8, 12.5, 19] : [8, 12.5, 18, 21.5];
let reel = new Date(2026, 0, 5, 8).getTime(); // lundi 5 janvier, 8 h
globalThis.__moisReel = 1; globalThis.CAUSES={}; { const o=Jeu.prototype.deplacerParts; Jeu.prototype.deplacerParts=function(v,d,p){ const r=o.call(this,v,d,p); const st=new Error().stack.split('\n')[2].trim().split(' ')[1]; const k=st+(v==='jaunes'||d.jaunes?(v==='jaunes'?'→J':'J→'+v):''); CAUSES[k]=(CAUSES[k]||0)+(r||0); return r; }; }
let jeu = new Jeu(D, nouvelEtat(D)); const brancher = (j) => { j.hasard = hasard; j._horloge = () => reel; }; brancher(jeu);
jeu.choisirDepart({ region: 'grand_est', ville: 'Metz', nomEntreprise: 'z', metier: 'vlep' }); jeu.passerTutoriel && jeu.passerTutoriel(); jeu.e.drapeaux.tutorielFini = true;
const journal = []; const cpt = { devis: 0, expire: 0, tranche: 0, scenes: 0, gestes: 0 };
const ecoute = (j) => { j.on('appelExpire', () => cpt.expire++); j.on('trancheSansToi', () => cpt.tranche++); }; ecoute(jeu);
function visite(minutes) {
  for (let s = 0; s < minutes * 60; s += 5) {
    jeu.debutVisite(); jeu.tick(5 / jeu.echelle()); reel += 5000; const e = jeu.e;
    if (e.scene) { const c = (jeu.delaiImprevu() != null && jeu.choixParDefaut()) || jeu.sceneJouee().choix.find((x) => jeu.choixPossible(x)); jeu.choisir(c.id); cpt.scenes++; cpt.gestes++; }
    for (const a of jeu.demandes ? jeu.demandes() : []) { if (a.etape === 'appel' && jeu.envoyerDevis(a.id, 'normal')) { cpt.devis++; cpt.gestes++; } }
    for (const a of jeu.affairesActives()) {
      if (jeu.cleEnAttente(a)) { const m = process.env.CLE || 'tour', L = jeu.approches(a); cpt.cles = (cpt.cles || 0) + 1; if (m !== 'aucune' && L.length) { jeu.jouerCle(a.id, (m === 'tour' ? L[(cpt.jouees || 0) % L.length] : L.find((x) => x.id === m) || L[0]).id); cpt.jouees = (cpt.jouees || 0) + 1; cpt.gestes++; } }
      else if (a.etape === 'aPlanifier' && !jeu.manque(a)) { jeu.lancerMission(a.id); cpt.gestes++; }
      else if (a.etape === 'rapport') { { const m = process.env.RAPPORT || 'lit', voulu = jeu.tutoriel ? 'standard' : jeu.envieDe(a).style, L = D.reglages.rapport.styles; cpt.vus = (cpt.vus || 0) + 1; jeu.rediger(a.id, m === 'lit' ? (cpt.vus % 5 ? voulu : L[cpt.vus % 3].id) : m === 'hasard' ? L[cpt.vus * 7 % 3].id : m); } cpt.gestes++; }
      else if (a.etape === 'aEncaisser') jeu.encaisser(a.id);
    }
    if (s % 60) continue;
    for (const d of jeu.defisDuJour()) if (d.fait && !d.recupere) jeu.recupererDefi(d.id);
    for (const o of jeu.objectifsVisibles()) if (o.fini) jeu.recupererObjectif(o.id);
    jeu.recupererSemaine && jeu.recupererSemaine();
    for (const g of D.reglages.gerants.liste) if (!jeu.aGerant(g.id) && e.stats.missions >= jeu.missionsMinGerant(g) && e.argent > 8000) jeu.embaucherGerant(g.id);
    const cands = jeu.candidats().slice().sort((x, y) => y.etoiles - x.etoiles); if (cands.length && e.argent > 12000 && e.equipe.length < Number(process.env.EQUIPE_MAX || 12) && jeu.placesLibres() > 0) jeu.embaucher(cands[0].id);
    if (jeu.placesLibres() > 0 && e.argent > 40000) for (const k of ['cabinet', 'ecole']) jeu.recruterPar(k);
    for (const o of jeu.offresCadre()) jeu.signerCadre(o.id);
    for (const t of jeu.talentsEnAttente()) jeu.choisirTalent(t.id, t.talentChoix[0]);
    for (const pc of ['bureaux', 'labo', 'reunion', 'chef', 'atelier', 'pause', 'stock']) if (e.argent > jeu.prixPiece(pc) * 2.5) jeu.ameliorerPiece(pc);
    { const pc = jeu.prochainCoffre(); if (pc && e.argent > pc.prix * 2) jeu.agrandirCoffre(); };
    if (jeu.placesLibres() <= 0 && e.argent > 9000) jeu.demenager();
    if (e.argent > 15000 && jeu.pompesLibres() < 2) jeu.acheter('pompe', 2);
    if (e.argent > 15000 && jeu.vehiculesLibres() < 1) jeu.acheter('voiture', 1);
    if (!jeu.etalonne() && jeu.etalonner) jeu.etalonner();
    if (jeu.renfortDispo()) jeu.appelerRenfort();
    if (jeu.invit_drone() && !process.env.SANS_DRONE) { jeu.ouvrirDrone(); for (;;) { const c = jeu.etatDrone().couts.filter((x) => x.ok).sort((x, y) => x.cout - y.cout)[0]; if (!c) break; jeu.ajouterToit(c.i); } const x = jeu.finirDrone(); if (x) { cpt.drone = (cpt.drone || 0) + x.gain; cpt.vols = (cpt.vols || 0) + 1; cpt.parfaits = (cpt.parfaits || 0) + (x.note === 2); } } jeu.prendreMedaille();
    const r = D.regions.regions.find((x) => jeu.etatRegion(x.id) === 'possible');
    if (r) { const valise = (process.env.VALISE || '').split(',').filter(Boolean), pris = []; for (const v of valise) if (jeu.valiseValide(r, [...pris, v])) pris.push(v); const med = (jeu.e.pari || {}).jours; const n = jeu.ouvrirRegion(r.id, { pari: process.env.PARI || null, valise: pris }); if (n) { journal.push(`   valise : ${pris.join(', ') || 'vide'} · région précédente en ${med || '?'} j`); journal.push(`   → J${jour} : nouvelle agence en ${r.id}`); jeu = new Jeu(D, n); brancher(jeu); ecoute(jeu); jeu.e.drapeaux.tutorielFini = true; } }
  }
}
let jour = 0;
for (jour = 1; jour <= JOURS; jour++) {
  const a0 = jeu.e.argent, m0 = jeu.e.stats.missions; const g0 = cpt.gestes;
  for (let i = 0; i < HEURES.length; i++) {
    const d = new Date(reel); d.setHours(Math.floor(HEURES[i]), (HEURES[i] % 1) * 60, 0, 0); if (d.getTime() > reel) { const s = (d.getTime() - reel) / 1000; jeu.simulerAbsence(s); reel = d.getTime(); jeu.recolter && jeu.recolter(); }
    visite(5);
  }
  // nuit jusqu'au lendemain 8 h
  const d = new Date(reel); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); const s = (d.getTime() - reel) / 1000;
  // simulerAbsence est plafonné à 48 h : la nuit fait < 11 h
  const rn = jeu.simulerAbsence(s - 1); reel = d.getTime() - 1000; const nuit = jeu.recolter ? jeu.recolter() : 0; cpt.nuit = nuit; cpt.perduNuit = (cpt.perduNuit || 0) + (rn.perdu || 0);
  const e = jeu.e;
  journal.push(`J${String(jour).padStart(2)} ${e.region.padEnd(22)} argent ${String(Math.round(e.argent)).padStart(7)} (${Math.round(e.argent - a0) >= 0 ? '+' : ''}${Math.round(e.argent - a0)}) missions +${e.stats.missions - m0} (${e.stats.missions}) gestes ${cpt.gestes - g0} équipe ${e.equipe.length} gérants ${Object.keys(e.gerants || {}).length} rép ${e.reputation.toFixed(2)} bleus ${e.parts.bleus.toFixed(0)} jaunes ${e.parts.jaunes.toFixed(0)}${e.drapeaux.jaunes_absorbes ? ' RACHAT' : ''} métiers ${e.metiers.join('+')} | nuit +${cpt.nuit} perdu ${rn.perdu || 0} caisse ${jeu.capaciteCoffre()} passif ${jeu.revenuPassifParMinute()}/h cadres ${jeu.cadresActifs().length} pièces ${Object.values(e.pieces || {}).join('')}`);
}
console.log(journal.join('\n')); console.log(JSON.stringify(cpt)); console.log(Object.entries(CAUSES).map(([k,v])=>k+' '+v.toFixed(1)).join('\n'));
