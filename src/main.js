// Point d'entrée : charge les données, construit la ville 3D, lance le jeu et l'interface.
import { chargerDonnees } from './data.js';
import { Moteur } from './scene/moteur.js';
import { Fusion } from './scene/fusion.js';
import { EmpireScene, ETAGE } from './scene/empire.js';
import * as A from './scene/assets.js';
import { Ville, listeModeles } from './scene/ville.js';
import { Terrains } from './scene/terrains.js';
import { Controles } from './scene/controles.js';
import { Foule } from './scene/foule.js';
import { Trafic } from './scene/trafic.js';
import { Fumee } from './scene/fumee.js';
import { Scenario } from './scene/scenario.js';
import { Interieur, listeModelesInterieurs } from './scene/interieur.js';
import { Ambiance } from './scene/ambiance.js';
import { decorRegion } from './scene/reperes.js';
import { Jeu, nouvelEtat } from './logic/jeu.js';
import * as Sauvegarde from './logic/sauvegarde.js';
import { genererIcones } from './ui/icones.js';
import { Recit } from './ui/recit.js';
import { Interface } from './ui/interface.js';
import { installerEnAttente, suivreMises } from './maj.js';
import { Son, brancher } from './son.js';

// Android : le navigateur propose l'installation ; on garde l'offre pour notre propre bouton.
let offre = null;
addEventListener('beforeinstallprompt', (ev) => { ev.preventDefault(); offre = ev; });
addEventListener('appinstalled', () => { offre = null; });

const $ = (id) => document.getElementById(id);
const progres = (k, t) => { performance.mark('etape ' + (t || k)); const x = window.__attente; if (x) x.max = Math.max(x.max, k * 100); $('chargement-progres').style.width = Math.round(x ? x.max : k * 100) + '%'; if (t) $('chargement-texte').textContent = t; };
const params = new URLSearchParams(location.search);
// Dernières erreurs, gardées sur le téléphone : jointes au message de « Signaler un problème ».
const noterErreur = (t) => { try { const L = JSON.parse(localStorage.getItem('me-erreurs') || '[]'); if (L[L.length - 1] !== t) { L.push(t); localStorage.setItem('me-erreurs', JSON.stringify(L.slice(-5))); } } catch { /* stockage plein */ } };
addEventListener('error', (e) => { if (e.message) noterErreur(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`.slice(0, 160)); });
addEventListener('unhandledrejection', (e) => noterErreur(String((e.reason && e.reason.message) || e.reason).slice(0, 160)));

async function demarrer() {
  if (await installerEnAttente()) return;
  const v0 = await ((globalThis.__donnees || {}).VERSION || Promise.reject()).catch(() => null), version = (await (v0 && v0.ok ? v0 : await fetch('VERSION', { cache: 'no-cache' })).text()).trim();
  const D = await chargerDonnees();
  progres(0.05, 'Gérard sort les plans de la ville…');
  const mobile = matchMedia('(pointer: coarse)').matches;
  const options = {
    qualite: localStorage.getItem('me-qualite') || 'auto',
    rapide: false
  };
  // Lisibilité (Réglages) : texte agrandi dans les menus, palette pour daltoniens.
  D.reglages.parts.couleursNormales = { ...D.reglages.parts.couleurs };
  options.lisibilite = (texteGrand, daltonien) => {
    document.body.classList.toggle('texte-grand', texteGrand);
    Object.assign(D.reglages.parts.couleurs, daltonien ? D.reglages.parts.couleursDaltonien : D.reglages.parts.couleursNormales);
  };
  options.lisibilite(localStorage.getItem('me-texte-grand') === '1', localStorage.getItem('me-daltonien') === '1');
  // Qualité automatique (par défaut) : on repart du niveau trouvé à la dernière visite.
  const parDefaut = mobile ? D.reglages.affichage.qualiteParDefautMobile : D.reglages.affichage.qualiteParDefautOrdinateur, enAuto = () => { const f = (q) => localStorage.setItem('me-qualite-auto', q); f.max = mobile ? 1 : 0; return f; };
  const niveau = options.qualite === 'auto' ? localStorage.getItem('me-qualite-auto') || parDefaut : options.qualite;
  // La sauvegarde est lue tôt : la ville s'habille aux couleurs de sa région.
  let etat = params.has('nouvelle') ? null : Sauvegarde.charger(D);
  const regionId = (etat && etat.region) || D.regions.regionDepart;
  const v = decorRegion(D.ville, D.regions.regions.find((r) => r.id === regionId));
  // Démarrage rapide : d'abord la ville ; les meubles des bureaux arrivent ensuite, en tâche de fond.
  const modelesVille = [...new Set([...listeModeles(v), ...Object.values((etat && etat.terrains) || {}).map((t) => (D.terrains.types.find((x) => x.id === t.type) || {}).modele).filter(Boolean).map((m) => A.chemin(...m.split('/')))])];
  // Demandés avant de préparer la 3D (les deux avancent ensemble).
  const modelesPrets = A.chargerTout(modelesVille, (k) => progres(0.05 + k * 0.8, 'Les camions arrivent…')); modelesPrets.catch(() => {});
  const moteur = new Moteur($('scene3d'), niveau); if (options.qualite === 'auto') moteur.auto = enAuto();
  // iPhone, app lancée depuis l'écran d'accueil : iOS donne parfois une fenêtre plus courte que l'écran (bande vide en bas) et
  // coupe tout ce qui dépasse. On ne dessine donc jamais plus loin que ce qui est vraiment visible ; la bande prend la couleur du menu.
  // iOS floute aussi le haut de la page sous l'heure : l'interface commence un peu plus bas.
  const pleinEcran = () => {
    const app = navigator.standalone || matchMedia('(display-mode: standalone)').matches, V = window.visualViewport, R = document.documentElement;
    if (/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return; // clavier ouvert : on ne bouge rien
    const portrait = innerHeight >= innerWidth, H = portrait ? Math.max(screen.height, screen.width) : Math.min(screen.height, screen.width);
    const vu = V && Math.abs(V.scale - 1) < 0.01 ? Math.min(innerHeight, Math.round(V.height + V.offsetTop)) : innerHeight, manque = app ? Math.max(0, H - vu) : 0, court = manque > 2 && manque < 140;
    R.classList.toggle('court', court); R.style.setProperty('--manque', (court ? manque : 0) + 'px'); R.style.setProperty('--flou-ios', navigator.standalone && portrait && H > 800 ? '20px' : '0px');
    for (const id of ['scene3d', 'ancres', 'ui']) { const el = $(id); el.style.bottom = vu < innerHeight ? 'auto' : ''; el.style.height = vu < innerHeight ? vu + 'px' : ''; }
    if (moteur.redimensionner && (moteur.hauteur || 0) !== $('scene3d').clientHeight) moteur.redimensionner();
  };
  addEventListener('focusout', () => setTimeout(() => { scrollTo(0, 0); pleinEcran(); }, 120));
  pleinEcran(); addEventListener('resize', pleinEcran); addEventListener('orientationchange', () => setTimeout(pleinEcran, 300)); setInterval(pleinEcran, 2000);
  moteur.vueHauteur = v.camera.vueHauteur;
  moteur.cible.set(...v.camera.cible);
  const absence = etat && etat.derniereVisite ? (Date.now() - etat.derniereVisite) / 1000 : 0;
  const jeu = new Jeu(D, etat || nouvelEtat(D));
  // Tout premier départ : le nom et le métier se choisissent tout de suite, pendant que la ville se télécharge et se construit.
  const ecran = $('chargement'), nouveau = !jeu.e.drapeaux.departChoisi; let pret = false, choisi = false, ui = null, avant = null;
  options.offreInstallation = () => offre; options.oublierOffre = () => { offre = null; };
  if (nouveau) {
    avant = Interface.avantVille({ jeu, D, version, options });
    const depart = () => avant.montrerDepart(() => { choisi = true; if (!pret) ecran.classList.remove('fini'); Sauvegarde.enregistrer(jeu.e); if (ui) intro(); });
    // iPhone : la partie de Safari ne suit pas dans l'appli installée, donc on propose avant de jouer. Ailleurs, après la première réussite.
    const installee = navigator.standalone || matchMedia('(display-mode: standalone)').matches, ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    if (mobile && !installee && ios) avant.montrerInstallation(depart); else { depart(); if (mobile && !installee) options.apresPremier = () => { const essai = () => (ui.ecranLibre() ? ui.montrerInstallation() : setTimeout(essai, 15000)); essai(); }; }
    ecran.classList.add('fini'); performance.mark('depart-visible'); await new Promise((r) => setTimeout(r, 60));
  }
  await modelesPrets;
  progres(0.88, 'On range les pompes…');
  v.amenagements = D.amenagements;
  const ville = new Ville(moteur, v);
 ville.construire();
  ville.terrains = new Terrains(ville, D.terrains);
 moteur.fusion = new Fusion(ville.groupe);
 const foule = new Foule(moteur, ville, v, v.pietons.nombre[niveau] || 12);
  const trafic = new Trafic(moteur, ville, v);
  const ambiance = new Ambiance(moteur, v.ambiance, v.taille, niveau);
  const fumee = new Fumee(moteur, ville.fumees, /economie|legere/.test(niveau) ? 12 : 22);
 for (let k = 0; k < 120; k++) trafic.animer(0.25); // la ville est déjà animée à l'ouverture

  // ---------- Jeu et sauvegarde ----------
  const scenario = new Scenario({ jeu, ville, trafic, moteur, donnees: v });
  window.__scenario = scenario; ville.scenario = scenario;
  const enseignesLocales = () => { for (const c of D.clients.clients) if (c.local && c.batiment) ville.renommerEnseigne(c.batiment, c.nom.toUpperCase()); };
  enseignesLocales(); jeu.on('clientsLocaux', enseignesLocales);
  const facade = () => { const f = jeu.styleAgence && jeu.styleAgence().facade; if (f) ville.teinterAgence(f.couleur); };
  facade(); jeu.on('style', (x) => { if (x.genre === 'facades') facade(); });
  const flotte = () => ville.habillerFlotte(jeu.lookFlotte()); flotte(); jeu.on('garage', flotte); jeu.on('flotte', flotte); const masc = () => ville.mascotte((jeu.e.mascotte || {}).espece); masc(); for (const x of ['mascotte', 'garage', 'flotte']) jeu.on(x, masc);
  // La ville s'embellit (reglages.embellie) et garde la trace des choix de l'histoire.
  v.embellieTextes = D.textes.ui.embellie.affiches;
  ui_embellie(); jeu.on('trace', () => ville.embellie.tracer(jeu.e.traces));
  function ui_embellie(n = jeu.etapesEmbellie()) { ville.embellie.regler(D.reglages.embellie.etapes.map((x) => x.id), n); ville.embellie.tracer(jeu.e.traces); fumee.intensite = ville.embellie.air; }
  window.__embellir = ui_embellie;
  const identite = () => ville.identite(D.reglages.logo, jeu.logo(), jeu.nomSociete());
  identite(); jeu.on('identite', identite);
  // Portraits : personnages de l'histoire + gérants (1.3 : des visages plutôt que des pictos).
  const persos = { ...((D.histoire || {}).personnages || {}) };
  for (const g of (D.reglages.gerants || {}).liste || []) if (g.modele) persos['g-' + g.id] = { modele: g.modele };
  { const connus = new Set(Object.values(persos).map((p) => p.modele)); for (const m of ['female-a', 'female-b', 'female-c', 'female-d', 'female-e', 'male-a', 'male-b', 'male-c', 'male-d', 'male-e'].map((x) => 'character-' + x)) if (!connus.has(m)) persos['m-' + m] = { modele: m }; }
  if ((D.reglages.direction || {}).modele) persos.direction = { modele: D.reglages.direction.modele };
 const icones = { ...D.icones };
  // Portraits et pictos sont livrés tout faits (data/icones.json, outils/dessiner-icones.py) ; un nouveau venu est dessiné ici.
  { const base = ['piece', 'cadenas', 'livre', 'trophee', 'gerard'], manque = Object.fromEntries(Object.entries(persos).filter(([k]) => !icones['p-' + k])); if (base.some((k) => !icones[k]) || Object.keys(manque).length) Object.assign(icones, genererIcones(manque, base.some((k) => !icones[k]))); }
  try { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k.startsWith('me-icones-')) localStorage.removeItem(k); } } catch { /* stockage bloqué */ }
  window.__persos = persos;
 ui = new Interface({
    jeu, D, moteur, ville, icones, version, modale: avant && avant.modale,
    options: Object.assign(options, {
      changerQualite: (q) => { const a = q === 'auto'; if (a) { localStorage.removeItem('me-qualite'); localStorage.removeItem('me-qualite-auto'); } else localStorage.setItem('me-qualite', q); moteur.auto = a ? enAuto() : null; moteur.appliquerQualite(a ? parDefaut : q); },
      recommencer: () => { Sauvegarde.effacer(); enregistrerBloque = true; location.reload(); },
      demenager: (etat) => { Sauvegarde.enregistrer(etat); enregistrerBloque = true; location.reload(); },
      basculerRapide: () => (options.rapide = !options.rapide)
    })
  });
  const interieur = new Interieur({ moteur, ville, donnees: D.interieurs, echelles: v.echelles, jeu, D });
  interieur.surParole = (p, texte) => ui.parler(p, texte);
  ui.interieur = interieur;
  const son = options.son = new Son(); son.ecouter(); brancher(son, jeu, ui); window.__son = son;
  const monde = () => {
    let camionnette = 0, chantier = 0; const pres = Math.max(0, Math.min(1, (moteur.zoom - 0.9) / 1.2));
    for (const E of scenario.equipes.values()) { const d = Math.hypot(E.o.position.x - moteur.cible.x, E.o.position.z - moteur.cible.z), k = Math.max(0, 1 - d / 18) * pres; if (E.etat === 'site') chantier = Math.max(chantier, k); else camionnette = Math.max(camionnette, k); }
    return { nuit: ambiance.nuit || 0, saison: jeu.date().saison, meteo: ville.meteo, zoom: moteur.zoom, dedans: !!interieur.id, feuille: ui.feuille.classList.contains('ouverte'), camionnette, chantier };
  };
  // Campagne (1.2) : chapitres de data/histoire.ink.
  ui.recit = new Recit({ jeu, D, icones, racine: document.getElementById('ui'), source: () => fetch('data/histoire.ink', { cache: 'no-cache' }).then((r) => r.text()) });
  ui.embellir = ui_embellie;
  // Grand chantier et décor de fête (1.7).
  const majProjets = () => ville.projets.regler(jeu.e.chantierVille, jeu.fete()); majProjets(); jeu.on('chantierVille', majProjets); setInterval(majProjets, 60000);
  let enregistrerBloque = false;
  const enregistrer = () => { if (!enregistrerBloque) Sauvegarde.enregistrer(jeu.e); };

  const ctrl = new Controles(moteur, { zoomMin: v.camera.zoomMin, zoomMax: v.camera.zoomMax, limite: (() => { const e = ville.emprise(); return { x0: e.x0 + 8, x1: e.x1 - 8, z0: e.z0 + 8, z1: e.z1 - 8 }; })(), auToucher: (id, h, x, y) => ui.toucherVille(id, x, y) });
  ctrl.cibles = ville.cliquables; ctrl.verrou = () => ui.modeOuvert() && !(ui._enquete && ui._enquete.libre);
  ui.ctrl = ctrl;

  ville.appliquerLocal(jeu.e.local, D.reglages.locaux.ordre);
  // La ville grandit : quartiers déjà ouverts, puis à chaque instant l'état des chantiers.
  for (const q of jeu.quartiersE()) ville.ouvrirQuartier(q, false);
  const aSuivre = v.batiments.filter((b) => b.quartier || b.local);
  const majChantiers = () => {
    for (const b of aSuivre) {
      const [etat, k] = jeu.etatBatiment(b);
      if (b.local && etat === 'visible') { if (ville.chantiers.has(b.id)) ville.regler(b.id, 'visible'); continue; } // visibilité gérée par le local
      ville.regler(b.id, etat, k);
    }
    if (jeu.terrainOuvert()) { ville.terrains.ouvrir(); ville.terrains.regler(jeu.terrainsE()); for (const id of Object.keys(jeu.terrainsE())) ville.terrains.avancer(id, ...jeu.etatBatiment(jeu.batimentDef(id))); }
  };
  majChantiers();
  let depuisChantiers = 0;
  // Agence des Jaunes rachetée : elle passe aux couleurs des Bleus.
  const repeindre = () => { if (jeu.e.drapeaux.jaunes_absorbes) ville.repeindre('jaunes', 'bleus', D.textes.ui.parts.enseigneRachat.replace('{nom}', jeu.nomSociete().toUpperCase())); };
  repeindre(); jeu.on('absorbe', repeindre); jeu.on('identite', repeindre);
  if (jeu.effacerDetteBug()) setTimeout(() => ui.direGerard(D.textes.gerard.detteEffacee, 8, true), 4000);
  // La ville bleuit avec nos clients : fanions sur les toits (voir ville.majFanions).
  const vol = new EmpireScene(ville); ville.empire = vol;
  const majFanions = () => {
    const n = new Map();
    for (const c of D.clients.clients) if (((jeu.e.servisVille || {})[c.id] || 0) > 0 && c.batiment && jeu.clientInstalle(c)) n.set(c.batiment, jeu.etoilesClient(c.id) + (jeu.cadresActifs().some((x) => x.client === c.id) ? 10 : 0));
    ville.majFanions(n);
    const et = {}; for (const c of D.clients.clients) if (c.batiment && jeu.clientInstalle(c)) et[c.batiment] = jeu.etoilesClient(c.id);
    ville.majEtoiles(et);
    ville.hauteurTour = jeu.etagesTour() * ETAGE;
    ville.majAgence(jeu.pointsAgence());
    majEmpire(false);
  };
  // 1.10 : la tour et la flotte ; l'hélicoptère vise les clients de la ville.
  function majEmpire(anime) {
    ville.hauteurTour = jeu.etagesTour() * ETAGE;
    vol.cibles = D.clients.clients.filter((c) => c.batiment && jeu.clientInstalle(c)).map((c) => ville.batiments.get(c.batiment)).filter(Boolean).map((b) => [b.def.x, b.def.z]);
    vol.regler(jeu.etagesTour(), D.empire.tour.etages.length, jeu.palierFlotte(), anime);
  }
  jeu.on('empire', () => { ville.hauteurTour = jeu.etagesTour() * ETAGE; ville.majAgence(jeu.pointsAgence()); majEmpire(true); });
  majFanions(); jeu.on('encaisse', () => setTimeout(majFanions, 300)); jeu.on('chantierFini', () => setTimeout(majFanions, 300)); jeu.on('fidelite', () => setTimeout(majFanions, 300)); jeu.on('piece', () => setTimeout(majFanions, 300)); for (const ev of ['cadreSigne', 'cadreRompu', 'cadreFini']) jeu.on(ev, () => setTimeout(majFanions, 300));
  // 1.7 : aménagements de la ville.
  const majAm = (anime) => ville.amenagements && ville.amenagements.regler(jeu.amenagementsE(), jeu.amenagementsOuverts(), anime);
  majAm(false); jeu.on('amenagement', () => majAm(true)); jeu.on('encaisse', () => setTimeout(() => majAm(false), 300)); setInterval(() => majAm(false), 5000);
  if (jeu.e.scene) setTimeout(() => ui.montrerScene(), 800);
  else if (jeu.e.bilanJour) setTimeout(() => { if (!document.querySelector('.bilan-veille')) ui.montrerBilan(); }, 1200);
  // Reprise d'une partie : la voiture retourne sur le site d'une mission en cours.
  for (const a of jeu.affairesActives()) if (a.etape === 'mission') scenario.partir(a);

  // ---------- Boucle ----------
  let depuisSauvegarde = 0, depuisAmbiance = 1;
  moteur.miseAJour.push((dt, t) => {
    const vitesse = options.rapide ? D.reglages.temps.vitesseModeRapide : 1;
    if (jeu.e.drapeaux.departChoisi) jeu.tick(dt * vitesse / jeu.echelle()); // temps réel : 1 s de jeu = echelle s réelles
    ctrl.animer(); ctrl.animerVisee(dt); moteur.animerVue(dt);
    ville.animer(dt, t); foule.animer(dt); trafic.animer(dt); fumee.animer(dt); scenario.animer(dt); interieur.animer(dt, t); scenario.cacherPres(interieur.id ? interieur.bat.def : null); ville.terrains.animer(t); ambiance.animer(dt);
    if ((depuisAmbiance += dt) > 0.5) { depuisAmbiance = 0; const d = jeu.date(); ambiance.voulu = ui.majMeteo(); ambiance.regler(d.heure + d.minute / 60, d.saison); ville.saison(d.saison); foule.habiller(d.saison, ville.meteo); ville.eclairer(ambiance.nuit || 0); moteur.nuit(ambiance.nuit || 0); }
    ui.animer(dt); son.animer(dt, monde);
    if ((depuisChantiers += dt) > 0.2) { depuisChantiers = 0; majChantiers(); }
    if ((depuisSauvegarde += dt) > 5) { depuisSauvegarde = 0; if (!document.hidden) jeu.debutVisite(); enregistrer(); }
  });

  // Retour dans l'appli après une absence : gains de la période, plafonnés.
  const revenir = (secondes) => {
    if (secondes < 60) return;
    const r = jeu.simulerAbsence(secondes); // secondes réelles
    ui.majBulles();
    if (secondes >= (D.reglages.temps.bilanApresMinutes || 1) * 60) ui.montrerAbsence(r.secondes, r.gain, r);
    else if (r.gain) jeu.recolter();
  };
  let cache = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cache = Date.now(); enregistrer(); }
    else if (cache) { revenir((Date.now() - cache) / 1000); cache = null; }
  });
  addEventListener('pagehide', enregistrer);

  moteur.couvert = () => ui.feuille.classList.contains('ouverte') || ui.modale.classList.contains('vu');
  moteur.majCamera();
  progres(0.95, 'On allume la lumière…');
  function intro() { if (!jeu.e.drapeaux.introVue) { ui.direGerard(D.textes.intro.gerard + ' ' + (jeu.e.metier === 'rejets' ? D.textes.intro.choixRejets : D.textes.intro.choixVlep), 9); jeu.e.drapeaux.introVue = true; } }
  if (nouveau && choisi) { intro(); enregistrer(); }
  // Les objets immobiles sont réunis avant (la ville bouge un peu pour distinguer ce qui roule).
  moteur.fusion.amorcer((k) => { ville.animer(0.15, k * 0.15); foule.animer(0.15); trafic.animer(0.15); });
  // On prépare les effets pour la vraie cible du rendu (le post-traitement), sinon tout est préparé deux fois.
  try { await moteur.preparer(); } catch { /* compilé au premier rendu */ }
 moteur.demarrer();
  ui.majBulles();
  progres(1); performance.mark('jeu-pret');
  pret = true; ecran.classList.add('fini'); setTimeout(() => moteur.preparerReste(), 4000);
  performance.mark('ville-visible'); const chargement = Math.round(performance.now() / 100) / 10; options.chargement = chargement;
  const villeSet = new Set(modelesVille);
  A.chargerTout(listeModelesInterieurs(D.interieurs, D.techniciens).filter((u) => !villeSet.has(u))).then(() => { A.oublierLectures(); if (interieur.id) interieur.reconstruire(); });
  if (nouveau) { /* déjà affiché */ }
  else if (absence > 60) revenir(absence);
  else intro();
  // Score envoyé par un collègue, dans le lien.
  ui.recevoirLien(); addEventListener('hashchange', () => ui.recevoirLien());
  // Après une mise à jour : les nouveautés, une seule fois (pas pour une toute nouvelle partie).
  // Demande au navigateur de ne pas effacer la partie quand il manque de place (sans effet si refusé).
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* rien */ }
  const vue = localStorage.getItem('me-version-vue');
  if (vue && vue !== version && jeu.e.drapeaux.departChoisi) ui.montrerNouveautes(version);
  localStorage.setItem('me-version-vue', version);
  suivreMises(version, enregistrer, (installer) => ui.miseAJourDispo(installer)).catch(() => {});

  window.__interieur = interieur; window.__ambiance = ambiance; window.__jeu = jeu; window.__ui = ui; window.__moteur = moteur; window.__ville = ville; window.__options = options;
}

demarrer().catch((e) => {
  console.error(e); noterErreur('Démarrage : ' + e.message); if (window.__attente) clearInterval(__attente.id);
  $('chargement-texte').innerHTML = 'Le jeu n’a pas pu démarrer. Vérifie ta connexion.<br><small></small><br><button class="b-relancer">Réessayer</button>';
  $('chargement-texte').querySelector('small').textContent = e.message; $('chargement-texte').querySelector('button').onclick = () => location.reload();
});
