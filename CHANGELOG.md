# Journal des versions

## 1.16.0 — Du son

- `src/son.js` : effets (pièces, appel, devis, camionnette, rapport, achats, fêtes…) et ambiance de ville selon l'heure, la saison, la météo, le zoom et l'intérieur. Tout est synthétisé, aucun fichier à télécharger.
- Réglages › Son : Coupé, Doux (par défaut), Normal ; « Bruits de la ville » à part. Le bouton silence de l'iPhone est respecté, la musique de l'utilisateur continue.

## 1.15.0 — De vrais choix, et une ville bien visible

Réunit deux travaux menés en parallèle : celui publié jusqu'à la 1.14.0, et celui préparé à part sous les numéros provisoires 1.7.0, 1.8.0 et 1.8.1 (voir les commits).

- **Ce que veut le client** : il le dit avec ses mots (30 phrases), sans nommer le rapport. Tomber juste fait monter une série : +3, 6, 10, 15 puis 20 %. Standard la garde, se tromper la remet à zéro. `data/envies.json`, `src/logic/envies.js`.
- **La mission clé** : la première mission signée d'une visite attend le joueur, qui choisit entre aller vite (durée × 0,6), soigner le client (+35 % du prix) ou apprendre (expérience × 4). Ignorée, elle part seule à la fin de la visite. `src/logic/cle.js`, `reglages.missionCle`.
- **Hélène** (responsable qualité) attend 60 s au lieu de 20, et jamais pendant que la feuille est ouverte.
- **Le jury** : l'inspection note le bon choix, plus seulement le rapport le plus long.
- **Brouillard** : la ville reste nette, la brume ne tient plus que les bords.
- **Quartier à ouvrir** : une pastille ronde sur son panneau, seulement si l'agence a l'argent, au lieu d'une bulle collée au bord de l'écran.
- **Icônes météo** dessinées pour le jeu ; bandeau de Gérard sans phrase coupée ; but de visite protégé contre un cas limite.

## 1.14.0 — Les missions se regardent

- Sur place (`src/scene/chantier.js`) : un ou deux techniciens descendent, portent la mallette, installent l'appareil, mesurent, remballent et saluent le client sorti sur le pas de sa porte.
- Après le rapport, le client sort et donne son avis, d'après sa note du jury.
- Missions › « Voir » : la caméra suit la camionnette puis se pose devant le client.
- La colonne bleue des missions s'efface quand on regarde de près.

## 1.13.0 — On s'y retrouve

- « Améliorer » : un menu de six rubriques avec ce qu'elles apportent et ce qui est achetable, au lieu de onze pages à la suite. Le mode « toucher l'agence » reste accessible en bas.
- Équipe : trois volets (Mon équipe, Recruter, Gérants) ; le trait des candidats est expliqué.
- Boutons grisés : « manque X € ». Métiers verrouillés : conditions cochées une à une, avec où tu en es.
- Aménagements : gain par heure affiché avant l'achat. Pièces : prochain palier seulement.
- Missions vides : heure du prochain appel et bouton pour trouver un client.
- Gérard ouvre la bonne rubrique avant de montrer un bouton.

## 1.12.0 — Démarrage rapide, passants vivants

- Chargement : le code et les données sont servis depuis l'appareil ; une nouvelle version se télécharge en tâche de fond (`src/maj.js`, `sw.js` écrit par `outils/precharger.mjs`).
- Portraits et pictos livrés tout faits (`data/icones.json`, `outils/dessiner-icones.py`) ; modèles demandés dès les données reçues ; une seule lecture par image ; effets préparés seulement pour ce qui se voit.
- Personnages (`src/scene/allure.js`) : tenues de saison, parapluies sous la pluie, saluts entre passants, gestes à l'agence, techniciens en gilet et casque, et le bon technicien devant le client.
- Réglages : le temps d'ouverture s'affiche à côté de la version.

## 1.11.0 — En couleurs

- Rendu : couleurs franches (tonalité neutre), façades colorées par bâtiment (`palettes.murs`), Bleus en bleu et Jaunes en jaune, neige claire en plaques, eau plus bleue, nuages ombrés.
- Terrains vides : bosquets, buissons et prés fleuris (`Ville.semis`) ; un pré s'efface quand un projet s'y construit (`nettoyerFriche`).
- Garage et style de l'agence : chaque achat donne un bonus définitif (paie, vitesse ou moral). `bonusAchats` ; les achats déjà faits comptent.
- Embauche : choix du métier, garde contre le double appui, annulation possible pendant une heure tant que la recrue n'a pas servi.
- Pages : on reste sur la même rubrique quand le contenu change ; plus de page presque vide.
- Intérieur de l'agence : la tour et les panneaux des voisins s'effacent pendant la visite.

## 1.10.1

- Défi et objectifs « poser le matériel » retirés (la pose à la main n’existe plus) ; l’objectif bloquait toute la famille « Équipe ».
- « Rapports soignés » précise le style à choisir.

## 1.10.0 — Voir grand

- La tour du siège : huit étages au-dessus de l'agence, chacun rapporte par heure. `data/empire.json`, `src/logic/empire.js`, `src/scene/empire.js`
- Transports en quatre paliers (missions plus rapides), visibles sur la carte.
- Clients fidèles : parvis coloré, store rayé et fanions (bien placés sur les bâtiments tournés).
- Gérard : formation et moral ne sont rappelés que s’ils sont possibles tout de suite ; plus de rappel « il manque de l’argent ». Le choix d’habilitation dit combien il manque.

## 1.9.0 — Le grand ménage

- Objectifs : « Aujourd’hui » (but, défis, semaine, siège, primes à récupérer) et « Progrès » (long terme).
- Équipe : techniciens et candidats d’abord ; seuls les gérants embauchés, disponibles et le prochain sont montrés.
- Débuts allégés : trois tâches avant 5 missions, Démarcher à 6, cap du jour à 6, semaine à 8, drone à 8, siège et carrière à 10, planning à partir de deux techniciens.

## 1.8.0 — La carte vit

- Voitures sur les routes de campagne et des nouveaux quartiers, passants dans les quartiers, péniches qui naviguent, grues qui travaillent, vols d’oiseaux. `src/scene/vie.js`, `src/scene/foule.js`
- La nuit, le port et le technopôle ont leurs réverbères.
- Survol de la caméra à l’ouverture d’un quartier (un toucher l’arrête).

## 1.7.1 — Ton agence grandit

- L’agence change d’aspect quand tu l’améliores : jardin, store et drapeaux, étage vitré, panneaux solaires et bornes, étoile sur le toit. `src/scene/agence.js`

## 1.7.0 — La carte en grand

- **Paysage** : la ville n'est plus un plateau dans le vide. Champs, forêts, collines, étang, hameaux, éoliennes, routes et rivière jusqu'au bord de l'écran. `src/scene/alentours.js`
- **Aménagements** : huit emplacements à construire et agrandir sur 3 niveaux, avec un revenu par heure. `data/amenagements.json`, `src/logic/amenagements.js`, `src/scene/amenagements.js`, `src/ui/amenagements.js`
- **Clients fidèles** : les abords de leur bâtiment s'embellissent avec leurs étoiles.
- **Trois quartiers** : vieille ville, port fluvial, technopôle, 12 nouveaux clients. `src/scene/quartiers.js`
- **Noms par région** : plus de noms alsaciens hors du Grand Est (clients, enseignes, scènes, histoire) ; la Corse a des noms corses partout. `regions.json`, `nomsLocaux`
- **Lisibilité** : cartes de talent (blanc sur fond clair), onglets, boutons verts, planning.

## 1.6.1 — Retours du réveillon

- **Corrigé** : une mission réservée restait « À planifier » et comptée dans la pastille. Elle affiche « Départ prévu » avec le nom, et un bouton « Changer ».
- **Corrigé** : les tâches de l'agence comptaient en secondes de jeu (« 4 s » duraient 4 minutes). Elles affichent le temps réel. Même chose pour l'attente entre deux pompes.
- **Corrigé** : « Rapide à … » passait sous la jauge Ville ; icône vide du point d'équipe.
- **Planifier** : quand tout le monde est pris ou qu’il manque une voiture, la mission se confie « pour la suite » au lieu d’un bouton grisé.
- **Démarcher** : plus de paiement sans effet (déjeuner payé alors que les demandes étaient pleines), annoncé comme facultatif.
- **Moins de rappels** : plus de clignotement, plus de bandeau pour « améliorer » ni « démarcher ».

## 1.6.0 — Des régions qui ne se ressemblent plus

Constat, sur un mois simulé (4 visites par jour) : 12 à 20 gestes par visite, la durée est bonne ; mais l'agence était au maximum dès le troisième ou quatrième jour, l'argent restant était perdu au départ et chaque région rejouait la même semaine.

- **Le pari** : à l'ouverture d'une région, trois règles spéciales au choix parmi six (ou aucune). Racheter les Jaunes donne une médaille et une prime. `src/logic/paris.js`, `src/ui/paris.js`, `data/paris.json`. Durée simulée d'une région : 3 à 7 jours selon le pari.
- **La valise** : l'argent qui reste achète jusqu'à trois choses à emmener (bras droit, voitures et pompes, réputation, meubles, publicité).
- **Le drone** : un casse-tête par jour dans la ville, dès la troisième mission. On touche les toits dans l'ordre ; le drone doit pouvoir rentrer. Le meilleur score est toujours atteignable. `src/logic/drone.js`, `src/ui/drone.js`, `data/drone.json`.
- **Écran Régions** : la région touchée et le bouton « Ouvrir » sont visibles sous la carte (avant : sur la page suivante).

## 1.5.0 — Savoir quoi faire

- **Le bandeau de Gérard** : une seule chose à faire à la fois, dans l'ordre, avec la suivante annoncée et « Plus tard » pour la repousser. Le menu concerné s'allume, la bonne ligne brille. `src/logic/guide.js`, `src/ui/guide.js`, `data/guide.json`.
- **Plus de gros bouton** : il jouait à la place du joueur. On passe par les menus, et la ville a plus de place. « Répondre » ouvre directement le devis ; la liste des missions montre aussi l'appel d'offres et les contrats réguliers.
- **Écrans de décision** : les étapes Devis, Mission, Rapport, Paiement en haut ; le prix et le style du rapport toujours sur la première page ; « Conseillé » pendant les huit premières missions. Le soir, on réserve le départ du lendemain au lieu d'un bouton gris.
- **Corrigé** : « Nom et look » n'était relié à rien depuis la 1.1.0. Un test repère désormais les boutons sans action.
- **Corrigé** : boutons coupés en bas de l'iPhone, écrans qui restaient les uns sur les autres, bulles de la ville visibles derrière une feuille, vieilles répliques qui couvraient l'écran suivant.
- **Décoration** : pièce entière à l'écran ; un meuble lâché sur un autre glisse à la place libre la plus proche ; tourner cherche le premier angle qui tient.
- **Image** : contours lissés, finesse adaptée à l'iPhone, soirées moins mauves. **Couleurs** : une teinte par menu. `src/ui/theme-jeu.css`.
- **Outils** : `outils/iphone.html` (faux iPhone : encoche, barre d'accueil, fenêtre courte), `outils/suivre-guide.js` (un débutant qui ne suit que Gérard).

## 1.4.1 — Le premier écran d'abord

- **Première ouverture** : le choix du nom et du métier s'affiche dès que le code est là ; la ville se télécharge et se construit derrière. En connexion lente simulée (1,6 Mbit/s, 150 ms) : 7,4 s au lieu de 16,1 s ; la ville est prête en 17 s dans les deux cas.
- **Outil** : `outils/serveur-lent.mjs` sert le jeu comme une connexion lente.

## 1.4.0 — Ton quartier, tes clients, tes collègues

- **Démarrage** : premier écran en une seconde environ sur ordinateur, sans réseau (effets préparés une seule fois, three.js compact, choix du métier pendant la préparation).
- **Ton quartier** : six terrains à bâtir (boulangerie, parc, école, piscine, clinique, usine). Chaque bâtiment amène ses clients ; l'air du quartier fait monter ou baisser les devis. `src/logic/terrains.js`, `data/terrains.json`.
- **Entre chez le client** : pendant certaines missions, l'atelier en 3D et une seule personne à équiper. Bonne réponse : facture en hausse et rapport plus solide. Jamais de punition. `src/logic/ateliers.js`, `data/ateliers.json` (dix ateliers).
- **Améliorer sur place** : onze boutons posés sur les objets de l'agence. La liste reste accessible. `src/ui/surplace.js`, `data/pieces.json` (surPlace).
- **Agences des collègues** : l'agence voyage dans un lien (après le #, aucun serveur). On s'y promène et on laisse une surprise sur la table. `src/logic/voisins.js`, `data/visites.json`.
- **Outils** : `outils/essai.js` (parties prêtes pour les captures), `outils/premiere-ouverture.js` (temps de chargement).

## 1.3.0 — Tout se touche, rien ne défile

- **Corrigé** : les poussières ne prenaient aucun clic depuis la 1.0 (le calque des bulles laisse passer le doigt, et leur bouton n'était pas rétabli).
- **Corrigé** : une fenêtre fermée gardait ses mots du lexique cliquables ; invisibles, ils avalaient des clics au centre de l'écran.
- **Fluidité** : `src/scene/fusion.js` réunit les objets immobiles de la ville et les morceaux de chaque personnage (environ 480 appels de dessin → 175). Flou plus léger. Sur ordinateur, la finesse baisse avant les effets.
- **Plus de défilement** : `src/ui/pages.js` découpe les écrans trop hauts en pages, entre deux cartes, avec un sommaire par rubrique. Les fenêtres trop hautes sont réduites pour tenir. Logo, Gazette et garage remis en page.
- **Ordinateur** : panneau à droite, cartes sur deux colonnes, molette et flèches du clavier.
- **Ouverture des écrans** : le contenu est lisible tout de suite, sans fondu.
- **Outils** : `outils/debords.js` (écrans trop hauts), `outils/fantomes.js` (éléments invisibles qui prennent les clics), `outils/premiere-mission.js` (tutoriel joué de bout en bout).

## 1.2.0 — Répétition générale

Aucune nouvelle activité : tout pour qu'une première visite se passe bien.

- **Corrigé** : la main du tutoriel bloquait la bulle qu'elle montrait. La règle générale « tout est touchable » n'écrase plus celle des calques.
- **Première visite** : douze minutes plus rapides (`reglages.elan.premiere`), environ sept missions au lieu de deux. Premier rapport et premier paiement plus courts.
- **Une chose à la fois** : 90 secondes réelles entre deux dilemmes ou chapitres (`cadenceImprevus.ecartScenesReel`). Nouveautés mieux étalées : coup de main 3, enquête 4, défi 6, météo 7, Gazette 8, mascotte 9, fêtes 10.
- **Chargement** : modules et données demandés d'un coup (`outils/precharger.mjs`), barre qui avance tout de suite, première ouverture annoncée, bouton « Réessayer » si le réseau manque.
- **Signaler un problème** : une phrase du joueur, la version, l'appareil et les dernières erreurs, envoyés par le partage du téléphone.
- **Petits écrans** : « C'est parti ! » toujours visible ; étiquettes du tutoriel jamais coupées.
- **Outils** : `outils/premiers-jours.mjs` (arrivée des nouveautés), `outils/singe.js` (joueur automatique).

## 1.1.0 — Entre collègues

Règles : `src/logic/bureau.js`. Contenu : `data/bureau.json`. Chiffres : `reglages.bureau`.

- **Le défi du jour** : la même enquête et la même alerte pour tout le monde, un seul essai, un score sur 100 à envoyer.
- **Le classement** : aucun serveur. Le score voyage dans le lien envoyé (après le #) ; on l'ouvre ou on colle le message. Vues « Aujourd'hui » et « 7 jours ».
- **Tes collègues dans le jeu** : prénom, look et manie de chaque technicien. Tout reste sur le téléphone.
- **Le coup de main** : un geste de cinq secondes sur une mission en cours, toujours facultatif. Six gestes selon le métier, petit bonus sur la facture.
- **Dix clients impossibles** : fantôme, dragon, soucoupe mal garée… Un cadeau au cinquième.
- **La Gazette** : un journal tous les cinq jours, écrit avec ce qui s'est vraiment passé.
- **La carte postale** : mode photo dans les vues de la ville, trois styles.
- **Corrigé** : le voile de la météo (1.0, jamais mise en ligne) bloquait les touchers sur la ville.

## 1.0.0 — Le jeu complet

Règles : `src/logic/monde.js`. Contenu : `data/monde.json`. Chiffres : `reglages.monde`.

- **La collection de poussières** : 28 petites créatures (communes, rares, légendaires) qui apparaissent en ville après les missions. Chacune apprend une chose vraie sur le métier.
- **La grande alerte** : un nuage traverse la ville, trois équipes, six lieux à protéger en une demi-minute.
- **La météo** : huit temps visibles dans la ville, avec un effet léger sur les prix ou les durées de certains métiers. Elle change toutes les six heures.
- **La mascotte** : chat, chien, chèvre ou canard, à l'agence et sur le toit de la voiture. Dix petites scènes à choix.
- **Une vraie fin** : finale nationale en trois épreuves contre Sylvie, épilogue selon tes choix, bilan, puis jeu libre. En cas de défaite, revanche le lendemain.
- **Premières minutes** : un seul client pour commencer, un devis simplifié, cinq petits pas récompensés. Sur Android et ordinateur, l'installation est proposée après la première réussite.
- **Finitions** : la caisse prévient avant de déborder, une couleur par métier, un objet régional pour l'agence, la fête du réseau, un bouton pour envoyer le jeu à un collègue.

## 0.74.0 — La ville et l'équipe prennent vie

Règles : `src/logic/vie.js`. Contenu : `data/vie.json`. Chiffres : `reglages.vie`. Une seule invitation à la fois, espacée de 45 minutes, sur une bulle violette en ville et sur le bouton du bas.

- **Qui pollue ?** 8 affaires, 4 suspects chacune. On pose jusqu'à 3 capteurs selon le vent, les innocents se rayent, on accuse.
- **Équipe** : 8 rêves à soutenir (le technicien ne démissionne plus), amitiés et disputes, album de souvenirs gardé d'une ville à l'autre.
- **Grand chantier** : stade, serre ou théâtre, en 3 phases avancées par les missions, jusqu'à 3 étoiles.
- **Duel contre Sylvie** : 24 heures, une mise au choix, un niveau qui s'adapte.
- **Fêtes** : Noël, carnaval, été, Halloween, selon la vraie date. Décor sur la place, mission absurde, meuble à gagner.

## 0.73.0 — Plus simple, plus vivant

**Ergonomie**
- La barre du bas passe à 5 boutons, qui arrivent au fil des premières missions (réglages : `menus`). Les statistiques deviennent l'onglet « Bilan » des objectifs.
- Objectifs : l'essentiel en haut, le reste dans des rubriques à déplier. L'équipe a son propre écran.
- Départ : nom, métier, c'est parti. La ville et la difficulté sont repliées.
- Une trentaine de textes raccourcis.

**Rythme** (`visite`, `coup`)
- Un but par visite, avec une prime.
- Le moment décisif : une fois par visite, continuer pour gagner plus, ou s'arrêter à temps. Un cadran montre le risque exact.
- Fin de visite : trois étoiles, et ce qui t'attend au retour.

**La ville s'embellit** (`embellie`)
- La ville commence sale. Dix étapes la transforment : berges propres, rivière claire, cygnes, arbres, fleurs, air pur, kiosque, guirlandes, parc, montgolfière.

**Histoire**
- Six chapitres : la baignade, le terrain vague et l'affiche, chacun avec sa suite. Les choix restent visibles dans la ville et reviennent plus tard.
- L'histoire continue d'une région à l'autre.

## 0.72.0 — 1.5 : garage et déco à placer

- Garage : 12 véhicules, 10 couleurs, 6 bandes, 8 toits (reglages.garage). Essai libre sur un plateau tournant, achat groupé, purement visuel. Le véhicule choisi roule en ville et part en mission ; le toucher ouvre le garage.
- Déco : 27 meubles à placer au doigt dans l'agence, à tourner ou à ranger ; les meubles d'origine se déplacent aussi, sauf les postes de travail (reglages.mobilier, src/scene/mobilier.js).
- Cinq thèmes de déco ; un thème complet relève le moral au repos, plafonné à 20 avec l'ancienne déco.
- Les objets trouvés dans les colis arrivent en réserve, prêts à être posés.
- Agence : nouvel onglet Style (garage, déco, logo, façade, sols, murs, confort des véhicules).

## 0.71.0 — 1.5 : des gestes qui font plaisir

- Paiement : les pièces sortent du bâtiment du client, qui rebondit, et filent dans le compteur (src/ui/effets.js).
- Rapport : un tampon s'abat sur la note du jury, le total se compte.
- Retour dans le jeu : le coffre tremble, s'ouvre et se vide dans le compteur.
- Colis : un carton à ouvrir devant l'agence toutes les 10 heures, avec un petit gain et un objet à collectionner (12 objets, reglages.colis). Un colis attend toujours, rien ne se perd.
- Ville : un bâtiment rebondit quand on le touche ; étincelles à la fin d'un chantier, d'une amélioration ou d'un déménagement, jouées une fois l'écran refermé.
- Les effets sont coupés si le téléphone demande de réduire les animations.

## 0.70.0 — 1.5 : chargement et fluidité

- Chargement : la construction de la ville pouvait bloquer plusieurs minutes sur un navigateur qui exécute le code lentement (105 s mesurées sur un PC). Rayons rangés en grille (src/scene/rayons.js), volumes écrits directement, textures recoloriées par plages de couleur : 5 s sur le même PC.
- Fluidité : nuages, enseignes et ombres des piétons regroupés (552 objets affichés avant, moins de 350 dessins maintenant), piétons hors écran mis en pause, ombres recalculées une image sur trois, une image sur trois quand un menu couvre la ville.
- Qualité graphique « Auto » par défaut : le jeu s'allège tout seul si l'appareil peine.
- Rapport : un seul choix, le style. Le style préféré du client est affiché. Les quatre angles à deviner et leur carnet sont supprimés.
- Corrigé : une note basse débordait sur la carte du jury.
- outils/mesure-shaders.js : mesure des matériaux au premier lancement (jamais chargé par le jeu).

## 0.69.0 — 1.5 : tenir bon sur un résultat

- Résultat de la mesure lisible par tous : une barre verte, orange ou rouge avec la limite, dans l'écriture du rapport et les dilemmes.
- Pression des clients (scenes.json, type pression) : six dilemmes quand la limite est dépassée, environ un par jour. Les effets de chaque réponse sont affichés avant de choisir.
- Crédibilité de 0 à 100 (reglages.credit) : elle joue sur les devis signés, la note de l'inspection et, trop basse, fait fuir la santé et les collectivités.
- Un rapport adouci peut ressortir lors d'un contrôle surprise, des heures ou des jours plus tard.
- Simulé sur 21 jours avec trois styles de joueur : arranger les résultats finit avec 9 à 11 contrôles et une crédibilité proche de 10.

## 0.68.0 — 1.5 : le jury, les Mesures d'or, le marché

- Jury (reglages.jury, src/logic/renommee.js) : chaque rapport est noté sur 40 par le labo, l'inspection, le client et Gérard. Quatre angles de rapport, 16 accords à découvrir avec les types de clients, prime et mur pour les meilleurs.
- Les Mesures d'or : première remise de prix au 10e rapport, puis tous les 40. Trois prix contre les Jaunes, les Verts et les Rouges.
- Marché (reglages.marche), ouvert après 6 missions : cours de chaque métier, métier visé, filtres et tubes à acheter au bon moment.
- Ton argent : relevé du jour par poste, total toujours égal à la variation réelle, cause principale en une phrase.
- Chapitre 9, « Le discours de trop ». Piliers du jeu écrits dans docs/piliers.md.
- Équilibre simulé sur 21 jours : environ 5 % d'encaissements en plus, une remise de prix par jour.

## 0.67.0 — 1.4 : la ville façon Pocket City

- Arbres, buissons et herbes redessinés (src/scene/vegetation.js) : feuillage ondulé, branches nues en hiver, roux en automne ; pins parasols, cyprès et oliviers dans le Sud.
- Neuf véhicules maison (src/scene/vehicules.js), à l'échelle, une seule pièce chacun.
- Matières calculées (src/scene/matiere.js) : joints de façade, bardage, rangs de tuiles, pelouse sans motif répété, tranche du terrain en couches de terre.
- Saisons réelles : neige en hiver selon la région (regions.json, neige), aucune en PACA ni en Corse.
- Vues de la ville : tourner d'un quart de tour, vue rue, vue Clients, vue Recettes (recettes par client gardées dans la partie).
- Ville plus dense : pharmacie, fleuriste, cinéma, deux maisons, terrain de foot, fontaine, kiosque, jeux.

## 0.66.0 — 1.4 : la ville habillée, ton logo, le jeu en appli

- Bâtiments (src/scene/habillage.js, choix dans data/ville.json) : toits équipés, fenêtres sur les murs aveugles, façades et abords propres à chaque métier. Pièces fusionnées : 1 262 appels de dessin contre 2 004 dans la même ville.
- Maisons : tuiles ou ardoises selon la région (regions.json, toits). Enseignes de couleur, lisibles des deux côtés, éclairées la nuit.
- Rues : chaussée plus sombre, passages piétons, bancs, abribus, vélos. Halos bleus au sol retirés, repères de mission plus discrets.
- Véhicules : peinture brillante, phares, feux et ombre ; coffre de toit, mât et logo sur ceux du joueur.
- Nuit : reflets et lampadaires calmés, sol plus lisible.
- Logo de la société (reglages.logo) : 7 formes, 12 symboles, couleurs et nom ; au départ, puis dans Agence ou Réglages.
- Guide d'installation iPhone et Android avant le premier choix, et dans les Réglages.

## 0.65.0 — 1.4 : le rythme et les vrais choix

- Temps rapide (reglages.elan) : à chaque visite (au plus toutes les 2 h 30), 6 minutes où une mission de 2 h 30 dure environ 4 minutes, y compris le soir. Mesuré : 5 à 18 décisions par visite réparties jusqu'au bout, contre 1 à 5 dans les 10 premières secondes.
- Temps affichés : compte à rebours sous une heure, heure de fin au-delà ; temps restant sur la carte ; durées fausses corrigées.
- Pilotage (Stats) : ce qui freine l'agence, l'occupation des moyens, un bouton pour agir. Le gros bouton le propose quand rien n'est urgent.
- Cap du jour (reglages.caps) : aller vite, gagner plus ou prendre des clients.
- Devis : chance réelle et marge affichées ; le prix élevé redevient un risque (plafond 75 %). Planification : durée, risque d'erreur, fatigue et prime par technicien.
- Équilibrage : conquête plus lente par client, agences suivantes plus chères, imprévus espacés (une région en 5 à 7 jours, sans dette).
- Listes, point de Gérard, messages et dialogues d'histoire remis au propre.

## 0.64.0 — 1.3 : lexique, humour régional, toits-terrasses

- Lexique du métier (textes.ui.lexique) : les mots techniques (VLEP, COFRAC, étalonnage, pompe, dB(A)…) sont soulignés en pointillé dans les bulles de Gérard, les fenêtres et les panneaux ; un tap affiche la définition en langage courant. Page « Lexique du métier » dans les réglages.
- Humour : Gérard glisse de temps en temps une blague de métier ou une expression locale de la région (Hopla, biloute, kenavo, boudu, dégun…), au plus une toutes les 6 minutes (regions.json, expressions ; textes.gerard.humour).
- Toit-terrasse de l'agence aux couleurs de la région (regions.json, terrasse ; src/scene/terrasse.js) : géraniums et sapins en Alsace, friterie dans le Nord, colonne Morris à Paris, hortensias en Bretagne, lavande et pétanque en Provence, palmier en Corse…

## 0.63.0 — 1.3 : pictogrammes, contrats nationaux, chapitre 8

- Pictogrammes plats dessinés pour le jeu (src/ui/pictos.js) dans les listes, la barre d'onglets, le haut de l'écran et les bulles ; les portraits restent en 3D.
- Contrats nationaux (reglages.direction.contrats) : chaque semaine, le directeur propose un groupe (inventé) qui a plusieurs sites dans ta ville. Accepter crée les missions d'un coup, avec une remise de volume ; tout livré à temps rapporte une prime et de la réputation.
- Chapitre 8 « Le siège » : Bernard Vasseur passe à l'agence après le premier contrat national réussi.

## 0.62.0 — 1.3 : cap graphique « pro »

- Nouveau thème d'interface (src/ui/theme-pro.css, chargé après style.css) : police système (SF Pro sur iPhone) au lieu de la police ronde, graisses mesurées, chiffres alignés, ombres douces au lieu des ombres dures sous chaque bouton.
- Haut d'écran et barre d'onglets en verre dépoli façon iOS ; un seul bleu d'action ; achats en bleu doux.
- Décisions : options en liste sobre avec chevron au lieu de trois gros boutons bleus.
- Bulles d'information de la ville réduites en petites étiquettes sombres.
- Rendu 3D : saturation ramenée à la normale, légère courbe de contraste, vignettage un peu plus marqué.
- Le directeur national a son propre visage ; coquille « Paiement attendu » corrigée.

## 0.61.0 — 1.3 : direction nationale, SSP, vie d'équipe

- Vie d'équipe et soin des clients (reglages.attentions) : repas d'équipe, séminaire au vert (moral), petit-déjeuner clients, colis de fin d'année (humeur des clients, réputation), avec recharge.
- Direction nationale (reglages.direction) : Bernard Vasseur fixe chaque lundi le chiffre attendu de l'agence ; prime et moral si atteint, savon sinon. Météo du réseau dans Régions, entraide avec une agence à l'orage.
- SSP (sites et sols pollués) : troisième métier au départ, avec Agathe et un camion de sondage ; 3 clients de friches avec références (NF X31-620, loi ALUR) ; accréditation pour les autres départs ; foreuse en 3D.
- Façade et enseigne de l'agence en 5 couleurs (reglages.style.facades).

## 0.60.0 — 1.3 : ton agence, tes véhicules, tes régions, un jeu plus court

- « Ton agence, ton style » : 5 sols et 5 couleurs de murs (reglages.style), visibles dans la vue intérieure.
- Véhicules : Rouletout R2, Brevia Kargo, camion-labo Ostral Mesura (marques inventées, reglages.flotte). Le confort relève le moral et réduit les pannes, l'entretien coûte plus cher. Le modèle roule en ville.
- Clients typiques de chaque région (regions.clientsLocaux) : verrerie de la Sambre, raffinerie de l'Estuaire, biscuiterie bretonne… avec enseigne, scènes renommées et référence réelle dans le devis.
- Agence : plus de techniciens superposés quand l'équipe dépasse les places.
- Rythme (reglages.cadenceImprevus) : au plus un imprévu de terrain toutes les 2 h 30 réelles ; audits et frais de gestion tous les 3 à 7 jours. Retour d'absence : bilan de la veille dans le résumé, une seule décision, puis le point de Gérard.
- Économie vérifiée par simulation (14 jours, 4 visites de 5 min) : jamais de dette, 117 → 78 décisions.

## 0.59.0 — 1.3 : accessible aux non-initiés, prénoms par agence

- « C'est quoi, ce métier ? » dans chaque devis : le métier expliqué en une phrase simple, avec sa référence réelle.
- Sous chaque accréditation, la même explication en clair. Écran de départ : VLEP et rejets expliqués en mots simples.
- « Besoin » du devis : le nom du métier quand le client n'a rien précisé (au lieu de répéter sa phrase).
- Chaque agence a ses propres recrues : Sonia devient Nadia, Inès…, Lucas devient Hugo, Yanis… (scènes comprises).
- docs/carnet-de-suivi.md : toutes les demandes de Quentin relues sur toute la conversation, avec leur statut.

## 0.58.0 — 1.3 : finitions graphiques

- Icônes 3D rendues par le jeu (cadenas, chrono, toque d'habilitation, cible, cadeau, trophée, livre) à la place des emojis de l'interface.
- Palier de fidélité d'un client : onde de choc au sol, colonne de lumière et étincelles (dorées à ★3).
- Les fenêtres rebondissent à l'ouverture, les rangées des fiches arrivent en cascade, les boutons jaunes ont un reflet. Réduit si le téléphone demande moins d'animations.
- Les clients fidèles fleurissent : massif de fleurs à ★1, buissons à ★2, deuxième rangée à ★3.

## 0.57.0 — 1.3 : la ville prend des couleurs

- Façades pastel variées (sable, terre cuite, sauge, bleu, rose, crème) au lieu du gris uniforme, choisies d'après chaque bâtiment.
- Les quartiers fermés sont sous de vrais nuages ronds et doux, plus sous des rochers gris à facettes.
- Les gérants ont un visage en 3D dans l'Équipe, plus une icône pâle.
- Le bandeau de mise à jour ne recouvre plus le suivi des objectifs.

## 0.56.0 — 1.3 : habilitations et références réelles

- Une mission ne part que si un technicien habilité dans son métier la dirige. Sinon le bouton le dit et mène à l'Équipe.
- On s'habilite par la formation (Équipe → + Habilitation) ou en binôme : 3 missions à deux et c'est acquis.
- Expert après 8 missions dans un métier : missions plus courtes, rapports plus solides (badge doré).
- Une accréditation habilite le directeur. Intérim et renforts sont habilités partout. Les anciennes parties ne perdent rien.
- Chaque accréditation affiche sa vraie référence (Code du travail, Code de la santé publique, arrêtés, normes).

## 0.55.0 — 1.2 : les missions se voient dans la ville

- Chaque mission a sa voiture bleue (jusqu'à 4 à la fois) qui suit les routes jusqu'au client : itinéraire calculé sur la grille des routes, voie de droite, virages.
- Sur place, le technicien marche jusqu'à la façade, pose l'appareil du métier et fait le geste de mesure.
- Un losange bleu et une colonne de lumière repèrent de loin chaque client chez qui les Bleus travaillent.
- Retour à l'agence à la fin de la mission.

## 0.54.0 — 1.2 : fin des clics à répétition au départ

- Mesuré avec un robot sur une partie neuve : 70 touchers pour une seule mission (le bouton central meublait chaque attente par « Petit boulot à l'agence », +2 € par toucher). Maintenant : 24 touchers pour tout l'apprentissage.
- Apprentissage : chaque attente (réponse, mission, labo, rédaction, paiement) se passe d'un toucher « Avancer le temps ».
- Le bouton central ne propose plus de relancer les petites tâches.
- La caisse de l'agence se vide seule une fois qu'on l'a récoltée une première fois.
- Le premier appel arrive plus vite.

## 0.53.0 — 1.2 : la campagne

- Une histoire en 7 chapitres, écrite en ink (inkle) dans data/histoire.ink et jouée par inkjs (MIT) : Gérard le fondateur, Sylvie Brécard la patronne des Jaunes (son ancienne apprentie), l'inspecteur Lemoine, Mme Kessler de la fonderie, Lucas, Martine.
- Chaque chapitre se déclenche à une étape de la partie (missions, parts de marché, déménagement, rachat des Jaunes) : carton de titre, portraits 3D, texte qui s'écrit, choix qui comptent (argent, réputation, moral, parts des Jaunes, appels) et dont le jeu se souvient d'un chapitre à l'autre.
- Pendant un chapitre, l'interface s'efface ; « Passer » avance jusqu'au prochain choix.

## 0.52.0 — 1.2 : les bâtiments clients évoluent

- Chaque client gagné change d'allure dans la ville : fanion bleu, puis halo bleu au sol (★1), station de mesure sur le toit avec anémomètre qui tourne (★2), boule et halo dorés (★3), gyrophare bleu pour un contrat-cadre.
- Le bâtiment rebondit quand il passe un palier.

## 0.51.0 — 1.2 : moins de clics, fenêtres en cartes

- Nouveau gérant : Didier, chef d'équipe (après 4 missions, 1 000 €/mois). Il lance et récupère les tâches de l'agence (café, étalonnage des pompes, rangement…) ; en ton absence, il garde les pompes étalonnées.
- Pièces de l'agence : tuile colorée et pictogramme par pièce, lignes en cartes plus en relief.
- Vue intérieure : la feuille garde assez de hauteur pour voir plusieurs lignes.

## 0.50.0 — 1.2 : départ et Gérard

- Écran de départ : région et ville se choisissent en puces (défilantes pour les régions), plus de listes déroulantes ; icônes des métiers plus grandes.
- Gérard : une longue réplique est découpée en pages courtes, qui s'enchaînent seules ou au toucher (▸ quand il reste une suite).
- Les fenêtres (départ, scènes, bilans) passent devant la barre d'onglets.

## 0.49.0 — 1.2 : écran principal

- Barre d'onglets en bas, à portée du pouce, avec l'onglet ouvert mis en valeur : la colonne de boutons qui cachait la ville disparaît.
- Suivi d'objectif permanent en haut à gauche : le but le plus avancé et sa barre ; « Récompense prête ! » se récupère d'un toucher.
- Pièces qui volent vers le compteur à chaque virement, compteur qui saute.
- Tutoriel : la consigne du doigt ne cache plus les cartes de prix.
- Titres de section plus nets, bandeaux d'info sous le suivi d'objectif.

## 0.48.0 — 1.1 : équilibrage

- Pièces : prix ×2,8 par étoile (avant ×2,3), sinon tout était à ★5 dès le 5e jour.
- Bilan du retour : jauge de la caisse (remplie / capacité) et conseil quand elle déborde.
- tests/simulation-semaine.mjs : le robot recrute, monte les pièces, signe les contrats-cadres, choisit les talents ; il affiche l’argent récupéré chaque matin, la capacité de la caisse et le revenu passif.

## 0.47.0 — 1.1, lot 4 : les contrats-cadres

- reglages.cadres : un client fidèle (★ de fidélité) propose un contrat-cadre. Il paie 80 % de son prix par jour réel pendant 7 jours, jeu ouvert ou fermé (donc aussi dans la caisse), et une mission de contrôle part seule tous les 3 jours. Livrée en retard, le client rompt le contrat ; menée à bout sans retard, il en repropose un 10 % plus cher.
- 3 contrats en même temps, 4 avec le Bureau du chef ★3, 5 à ★5.
- Les offres s’affichent dans le tableau des demandes et sur le bouton central ; Gérard annonce offres, ruptures et renouvellements.
- Les grands comptes existent déjà sous la forme des appels d’offres (plusieurs missions, date limite).

## 0.46.0 — 1.1, lot 3 : des talents à chaque étoile

- data/talents.json : 7 talents (Négociateur +4 % sur les devis, Commercial +3 points de signature, Rapide −15 % sur ses missions, Belle plume −30 % sur ses rapports, Infatigable −40 % de fatigue, Formateur ×2 sur la progression de ceux qu’il emmène, Boute-en-train +5 de moral pour toute l’équipe).
- À chaque étoile gagnée (techniciens et toi), deux talents sont proposés sur une carte : tu en choisis un. Les talents se cumulent et s’affichent dans Agence → Équipe ; un bouton rappelle un choix en attente.

## 0.45.0 — 1.1, lot 2 : des bureaux qui changent la partie

- pieces.json → paliers : chaque pièce débloque quelque chose à ★3 et ★5. Bureaux : +2/+4 postes. Atelier : +2/+4 pompes. Salle de pause : fatigue ×2/×3 plus vite. Bureau du chef : caisse ×1,5/×2. Coin labo : +150/+350 € par heure et frais de labo ÷2 à ★5. Salle de réunion : +100/+250 € par heure et formations à moitié prix à ★5. Stock : +1 véhicule, étalonnage permanent à ★5.
- Les revenus des pièces tournent jeu ouvert comme jeu fermé (ils remplissent la caisse pendant l’absence).
- L’écran des pièces montre les paliers atteints et à venir ; Gérard salue chaque palier.

## 0.44.0 — 1.1, lot 1 : le recrutement ne bloque plus, la caisse d’absence

- Plan des idées : docs/1.1-gestion.md.
- Candidats générés (techniciens.json → generation) : l’annonce gratuite remplit un vivier de 3 candidats toutes les 8 h, chacun reste 24 h. Les recrues de l’histoire passent en premier.
- Canaux d’embauche (reglages.recrutement.canaux) : cabinet (2 500 €, ★3-4), école (apprenti ★1 à 1 000 €/mois, progresse 2× plus vite), débauchage chez les Jaunes (9 000 €, ★4-5, −1,5 point de parts aux Jaunes).
- Postes : la pièce Bureaux ajoute 2 postes à ★3 et 4 à ★5 (pieces.json → paliers). Deux nouveaux locaux : plateau (14 places) et siège régional (20 places).
- Caisse : en temps réel, ce que l’agence gagne pendant l’absence remplit la caisse jusqu’à sa capacité (reglages.coffre) ; on l’agrandit dans Agence → Améliorer.
- Correction : la prime d’une offensive gagnée pendant l’absence allait directement sur le compte au lieu de la caisse.

## 0.43.0 — refonte 1.0, étape 6 : l’équilibrage

- tests/simulation-semaine.mjs : un joueur qui passe 3 ou 4 fois par jour, en temps réel, sur autant de jours qu’on veut.
- Planning automatique actif par défaut en temps réel (reglages.planning.autoParDefaut) : les missions signées partent seules entre deux visites. Avant, le technicien attendait le joueur et les retards faisaient chuter la réputation.
- Parts de marché : client signé 0,4 + 0,12 point par millier d’euros (avant 0,2 + 0,08), devis refusé 0,5 point aux Jaunes (avant 1), difficulté par agence 0,12 (avant 0,25). Résultat simulé : première région au jour 6-7, puis une tous les 6 à 8 jours, toute la France en environ 80 jours.

## 0.42.0 — refonte 1.0, étape 5 : des régions qui changent la partie, et un réseau qui travaille

- regions.json → regles.mecanique : chaque région a sa règle du jeu (horaires de départ, parts de marché au départ, métier offert, métier vedette, saison d’un métier, fréquence des appels d’offres). Exemples : Hauts-de-France fief des Jaunes (60 %), Bretagne radon offert mais d’octobre à avril, Île-de-France 6 h – 21 h et appels d’offres presque trois fois plus fréquents, Occitanie bruit offert et journées 6 h – 16 h.
- Réseau : chaque ancienne agence tourne seule et rapporte de 40 à 200 € par heure selon ses missions (reglages.prestige.dividende), à la place du bonus de rendement jeu fermé.
- Renfort du réseau (Agence → Démarcher) : une ancienne agence prête gratuitement un technicien ★★★ pendant 24 h, puis 3 jours d’attente (reglages.prestige.renfort).
- La carte de l’empire affiche la règle du jeu de chaque région.

## 0.41.0 — refonte 1.0, étape 4 : les imprévus jeu fermé

- Les scènes se déclenchent aussi pendant l’absence (temps réel). La mission concernée attend la réponse.
- reglages.imprevus : un imprévu (mission, missionHasard, annulation, contreOffre, rapportIncomplet) resté sans réponse 180 s de jeu (3 h) est tranché par Gérard (Jeu.trancherSiOublie) avec le choix marqué « defaut » dans scenes.json (le plus prudent). Les scènes d’histoire attendent toujours le joueur.
- La carte de l’imprévu affiche l’heure limite et le choix par défaut ; le bilan du retour liste les décisions prises par Gérard (e.tranches).

## 0.40.0 — refonte 1.0, étape 3 : heures de bureau et planning

- Heures de bureau (reglages.temps.heureOuverture 7,5 / heureFermeture 18, heure du téléphone) : pas de départ en mission la nuit (manque « horaires », bulle « Départ demain matin »). Une mission commencée se termine ; labo, rapports et paiements tournent la nuit.
- Absence simulée avec une horloge qui avance (_horlogeSim) : ouverture des bureaux, minuit (défis, bilan) et semaines tombent au bon moment.
- Planning : la frise repousse les départs à l’ouverture (Jeu.aOuverture), horizon 16 h, graduations en heures.
- Planning automatique (option de l’agence) géré par le moteur (Jeu.planifierAuto) : marche aussi jeu fermé.
- Délais promis allongés pour tenir compte des nuits : 40 h / 25 h / 15 h.

## 0.39.0 — refonte 1.0, étape 2 : le tableau des demandes

- Les demandes de clients s’accumulent (appelsSimultanesMax 5) et expirent après appelExpireSecondes (300 s de jeu = 5 h) : sans devis, le client part chez les Jaunes (Jeu.expireDans, Jeu.demandes, événement appelExpire).
- « Laisser » une demande (Jeu.laisserAppel) : le client va voir ailleurs.
- Feuille « Demandes de clients » (ouvrirDemandes) : triées par urgence, métier, secteur, durée de terrain, prix, compte à rebours ; le bouton du milieu dit « N demandes de clients ». Après un devis, retour au tableau.
- Devis : sous chaque prix, le vrai délai à tenir (« À faire sous 10 h ») au lieu des jours du calendrier.

## 0.38.0 — refonte 1.0, étape 1 : le temps réel

- reglages.temps.echelle = 60 : une seconde de jeu dure une minute réelle (mission 2 h 30, labo 1 h 15, rapport 45 min, paiement 3 h). Tutoriel à l’échelle 1. Jeu.echelle(), Jeu.tempsReel().
- Date du jeu = date du téléphone (dateReelle, jourReel : défis et bilan changent à minuit).
- Absence = même moteur, même rendement : simulerAbsence prend des secondes réelles (plafond absenceMaxHeuresReelles = 48), plus de pénalité de parts ni de reprise des Jaunes, coffre sans plafond, offensives et appels d’offres tournent jeu fermé.
- Gestes retirés : pose des pompes, boost, bulle de caisse, bouton Encaisser (paiements et petites tâches arrivent seuls).
- Bouton du milieu : « Reviens vers 11 h 40 » quand il n’y a rien à décider (Jeu.prochaineDecision). Durées affichées en temps réel (ui.duree, regles.dureeTexte), revenus en /h.
- docs/refonte-1.0.md : le plan complet.

## 0.37.0 — correctifs iPhone (retour de Quentin)

- Absence : le coffre ne descend plus sous zéro (les charges ne mangent que les gains) ; dette due au bug effacée une fois (drapeau detteEffacee).
- Plein écran iPhone (app écran d’accueil) : scène et interface calées sur screen.height quand iOS donne une hauteur trop courte.
- Barre du haut : montant compact au-delà de 100 000, sans retour à la ligne ; heure sans nom de saison sous 400 px.
- Bulles « Il manque… » explicites (ui.bulles.manques).

## 0.36.0 — la ville bleuit, lisibilité

- e.servisVille (remis à zéro au prestige) ; ville.majFanions : fanion bleu animé sur le toit des clients servis, boule dorée si fidèle.
- Réglages › Lisibilité : zoom 1,15 des menus (classe texte-grand) ; palette Okabe-Ito (reglages.parts.couleursDaltonien).

## 0.35.0 — équilibrage sur une semaine, coffre, offensives des rivaux

- Simulation d’une semaine réelle (3 sessions de 15 min par jour) : avant, toute la France tombait en 6 jours.
- reglages.coffre : gains hors ligne plafonnés par le coffre, 8 niveaux ; le surplus perdu ne compte ni dans le chiffre ni dans les frais de gestion.
- reglages.absence.partsBleus (0,15) ; prestige.partsDifficulteParAgence (0,25) et prixRegionFacteur (1,45).
- Devis perdus jeu fermé : comptés dans le plafond de reprise des Jaunes (ils reprenaient jusqu’à 7 points par nuit).
- Un camp racheté ne reprend plus jamais de parts.
- reglages.offensives : attaques chronométrées des Jaunes, Verts, Rouges (jauge rouge, fiche, Gérard).
- Appareil du métier devant le client en ville, anneau bleu animé ; instruments par métier dans les intérieurs.
- 3 bâtiments et 3 clients (radon, bruit, aération) ; quartiers déjà ouverts : les nouvelles entreprises construisent leurs locaux.

## 0.34.0 — protéger sa partie

- sauvegarde.js : exporterCode / importerCode (« ME1. » + JSON base64 UTF-8, validation, dernière visite remise à maintenant).
- Réglages : copier le code, charger depuis un code (confirmation), conseil écran d'accueil. main.js : navigator.storage.persist().

## 0.33.0 — l'empire est complet

- drapeau empire_complet (toutes les régions ouvertes + jaunes_absorbes), scène empire_complet (scenes.json) avec écran de fin.
- jeu.empireComplet() ; carte des régions : bandeau « Toute la France est bleue » et compteur d'étoiles n / 39.

## 0.32.4 — finitions

- majEtoilesVille : étoile « rachat » rétroactive pour chaque agence de e.reseau (sans annonce).
- Régions : étoiles de ville dans la liste du réseau. Agence › Améliorer : texte « Prochaine étoile » à 1 étoile.

## 0.32.3 — la prime à récupérer est visible

- ouvrirObjectifs : défilement automatique vers le premier objectif, défi ou prime de la semaine à récupérer.

## 0.32.2 — Gérard ne se coupe plus la parole

- direGerard(texte, s, important) : une annonce importante tient au moins 6 s, les phrases ordinaires arrivées pendant ce temps passent après (deux au plus).
- Objectifs : défis du jour, puis semaine et étoiles de la ville, puis objectifs ; conseil de Gérard mis à jour.

## 0.32.1 — équilibrage de la fidélité

- reglages.fidelite : paliers 3 / 8 / 15 (prix +3/6/10 %, signature +2/4/6 points). La simulation de rythme repasse de 117 à ~120-140 min pour absorber les Jaunes (bruit ±15 min).

## 0.32.0 — diplômes des techniciens

- reglages.diplomes : prix 4 000 / 9 000 / 16 000 €, 240 s d'absence, durée ×0,85 et risque de contestation ×0,5 sur le métier. Places 1 + étoiles/2 (max 3).
- jeu : placesDiplome, prixDiplome, aDiplome, peutDiplomer, passerDiplome ; fin de formation distingue diplôme et étoile.
- Agence › Équipe : badges 🎓, bouton + Diplôme, choix du métier ; phrases de Gérard propres au joueur.

## 0.31.0 — déco de l'agence

- reglages.deco : 5 objets (2 000 à 15 000 €), +3 à +5 sur le moral au repos (60 → 80). jeu.reposMoral(), acheterDeco().
- interieurs.json : meubles si.deco, placés sans chevauchement (vérifié par boîtes englobantes).
- Agence › À faire : section repliable sous la jauge de moral, repère du repos sur la jauge.

## 0.30.0 — album des clients

- reglages.fidelite : paliers 2 / 5 / 10 missions (prix +5/10/15 %, signature +3/6/10 points). e.parClient compté à l'encaissement, gardé au prestige.
- Album dans Stats, étoiles dans l'appel et la fiche affaire, annonce de Gérard.

## 0.29.0 — événement de la semaine

- reglages.semaines : 6 événements tournants (semaine du calendrier). Effet via regle() (mêmes clés que les régions), objectif compté depuis le début de la semaine, prime + réputation.
- Carte en haut des Objectifs, annonce de Gérard, ligne dans le point de Gérard.
- Tests : horloge neutre par défaut (Jeu.prototype._horloge).

## 0.28.0 — trois étoiles par ville

- reglages.etoilesVille : rachat, chiffre 250 000 €, réputation 4,8 + 2 quartiers. e.etoilesGagnees par région, gardé au prestige (avec le carnet des combos). +2 % sur les devis par étoile du réseau.
- Carte en haut des Objectifs, annonce de Gérard.

## 0.27.2 — revenu par minute juste, gérants plus tôt

- revenuParMinute() : moyenne sur la dernière heure ou depuis l'ouverture du jeu (10 min au moins) ; avant, divisée par 60 min même après 10 min de jeu.
- gerants.missionsMin : 1 / 2 / 3 / 8 (au lieu de 3 / 3 / 3 / 15).

## 0.27.1 — coffre bloqué après une mise à jour

- montrerNouveautes() attend que la fenêtre ouverte (bilan d'absence) soit fermée ; enchaînement bilan → Récolter → nouveautés → point de Gérard.

## 0.27.0 — le point de Gérard

- jeu.prioritesDuJour() : objectif atteint, défi réussi, gérant disponible, région ou quartier ouvrable, formation et pièce abordables, défis restants, jalon proche (3 au plus).
- Fenêtre après Récolter : chaque ligne ouvre le bon écran ; heure limite de retour (plafond d'absence).
- reglages.gerants : champ elle pour accorder les textes.

## 0.26.0 — combos à la Kairosoft

- reglages.combos : 9 combos (habitué, spécialiste, binôme, et trait × priorité ou type de client, 4 étoiles à l'hôpital) ; effets durée et prime.
- Chaque technicien garde ses affinités (missions par client, par métier, par binôme).
- Badge sur la fiche de mission, annonce de Gérard à la découverte, carnet avec indices dans Stats.
- Rythme de partie inchangé (Jaunes rachetés vers 139 min).

## 0.25.0 — règles des régions

- regions.json regles : atout et contrainte par région (prix, prixMetiers, chance, duree, appels, charges, paiement, saisons). Région de départ sans règle.
- jeu.regle() appliqué aux devis, à la signature (bornée 5-97 %), à la durée des missions, aux appels, aux charges (détail compris), au délai de paiement et à la demande saisonnière.
- Carte : cartes Atout / Contrainte dans la fiche de région ; Gérard les annonce à l'arrivée.

## 0.24.0 — un décor par région

- regions.json decor : palette des façades, teinte de l'herbe et des feuillages, essences d'arbres, fleurs, repères. Grand Est garde le décor d'origine.
- src/scene/reperes.js : decorRegion() habille une copie de ville.json ; repères construits en 3D (phare, beffroi, éoliennes animées, château, clocher, coupole, montagne, menhirs, tour génoise, vignes, lavande).
- main.js lit la sauvegarde avant de construire la ville. Fleurs violettes recolorées.

## 0.23.1 — carte de France

- regions.carte : contour simplifié de la France et de la Corse (tracé à la main), dessiné en SVG sous les boutons des régions, mer en dégradé.

## 0.23.0 — prestige : réseau d'agences

- reglages.prestige : après jaunes_absorbes et avec le prix de la région en caisse, ouvrirRegion() prépare une nouvelle partie dans la 1re ville de la région ; e.reseau garde les agences précédentes.
- Bonus par agence : prix des devis +15 %, rendement jeu fermé +5 points, +5 000 € au départ.
- Gardés : nom, difficulté, métiers, jalons, conseils déjà lus, scènes d'histoire déjà vues (prestige.scenesGardees) et leurs choix. Rejoués : recrues, rachat des Jaunes. Pas de tutoriel ni d'intro ; Gérard accueille dans le réseau.
- Gérants disponibles dès la 1re mission dans une nouvelle région.
- Carte « Ton empire » : régions ouvrables en jaune, fiche de région, confirmation, réseau et bonus ; Gérard signale la carte après le rachat.

## 0.22.0 — jalons et formation des gérants

- reglages.jalons : seuils 10/25/50/100/200/400/800 missions par métier ; +6 % de vitesse et +5 % de prix par jalon. e.parMetier compté à chaque fin de mission ; Gérard annonce le jalon.
- jeu.prixDevis() applique les jalons (devis et cartes de choix).
- reglages.gerants.formation : niveau 2 (6 000 €) et 3 (18 000 €), +5 points de rendement d'absence par niveau, plafond 100 %.
- Écran Agence → Équipe : étoiles et bouton Former des gérants, rendement jeu fermé affiché.
- Rythme de partie inchangé (Jaunes rachetés vers 139 min en simulation).

## 0.21.0 — gérants et jeu « idle »

- reglages.gerants : secrétaire, chef de projet, responsable qualité (dès 3 missions), comptable (15) ; sans frais d'embauche, salaire dans les charges. majGerants() dans tick : devis normal, lancement, rédaction standard, encaissement ; quand on joue, ils laissent quelques secondes au joueur.
- Corrigé : en absence, les dépenses (labo, route, repas) étaient retirées du compte au lieu du coffre — argent négatif au retour sans explication. depenser() passe par le coffre en absence.
- temps.rendementAbsence 0,6 sur encaissements, frais et charges ; plafond d'absence 12 h.
- Écran de retour : devis, missions, encaissé, charges, frais, résultat (exact) ; conseil si aucun gérant.
- rythme.appelsEnPlusParTechnicien 0,35 et une affaire en attente de plus par technicien.
- Gérard conseille les gérants dès qu'ils sont disponibles.
- Mesures (8 h, 3 personnes) : sans gérant −44 000 €, avec les trois premiers +79 000 €.

## 0.20.0 — conseils de Gérard

- textes.conseils : 17 conseils, un par écran, affichés une fois (drapeaux.conseils), jamais pendant le tutoriel ; les parties déjà avancées les reçoivent aussi.
- Réglages : « Revoir les conseils de Gérard » remet les drapeaux à zéro.
- Corrigé : la bulle de Gérard était cachée sous les feuilles ouvertes ; elle se place maintenant juste au-dessus (placerGerard).

## 0.19.0 — corrections des pièces et des objectifs, halo de nuit

- Pièces ajoutées en 0.8.0 (stock, réunion, labo) absentes des anciennes sauvegardes : e.pieces[id]++ donnait NaN (argent pris, étoiles bloquées, objectif « étoiles des pièces » jamais atteint). niveauPiece() partout ; au chargement, pièce absente = 1, null (NaN enregistré) = 2.
- Feuille Objectifs : plantage à la mise à jour (variable inexistante) qui empêchait « Récupérer » — corrigé en 0.17.0, vérifié au clic.
- Icône de la salle de réunion (objectifs → etoile).
- Halo des lumières la nuit : UnrealBloomPass des exemples three.js (MIT), qualités haute et moyenne, éteint le jour.

## 0.18.0 — accréditations

- reglages.accreditations : aération (8 000 €, réputation 3, 12 missions), radon (11 000 €, 3,5, 20), bruit (15 000 €, 4, 30). Section en tête de l'onglet Améliorer, cadenas tant que les conditions manquent.
- metiers.json : aération, radon, bruit jouables (pose, véhicule, matériel fourni « kitInclus »).
- clients.json : 7 clients inventés sur les bâtiments libres de la ville.
- couts.labo : radon 35 €/détecteur ; bruit et aération sansLabo (rapport direct).

## 0.17.0 — défis du jour et bilan

- data/defis.json : 10 défis, 3 tirés par jour de jeu (48 min réelles), types tous différents, prime à récupérer dans Objectifs.
- Bilan de fin de journée (fenêtre) : compteurs de la journée, charges comprises dans les dépenses ; prime 1 500 € et +0,05 de réputation si les 3 défis sont réussis. Pas de bilan pendant l'absence.
- Nouveaux compteurs : retards, contestations, rapports soignés, rapports relus.
- Correctif : la feuille Objectifs plantait à sa mise à jour (variable inexistante).

## 0.16.0 — matériel, démarchage, saisons, intérim

- reglages.ameliorations : 5 achats uniques (bonus mission par métier, labo, rédaction, fenêtre de tournée), cumulés aux pièces, plafond 75 %.
- reglages.prospection : déjeuner (appel immédiat), mailing (secteur prioritaire 10 min), salon (appels ×1/0,6 pendant 15 min). Onglet Agence « Démarcher ».
- reglages.saisons : fréquence des appels selon le mois du jeu, annonce de Gérard aux mois marqués.
- reglages.interim : technicien ★★ payé d'avance 20 min, sans salaire, demande ni démission ; part après sa mission.

## 0.15.0 — imprévus et concurrents

- 7 imprévus de chantier génériques (scènes missionHasard répétables, intervalle 7 min, un seul par mission) dont 2 VLEP et 1 rejets.
- Nouvel effet de scène « humeur » (humeur du client de l'affaire) ; une scène périodique peut attendre un drapeau (si.drapeau).
- Verts (alliance, rumeur) et Rouges (prix cassés, débauchage) après le rachat des Jaunes.

## 0.14.0 — graphisme

- Étalonnage dans la passe finale (toujours active ; flou maquette seulement en moyenne/haute) : saturation 1,14, ombres légèrement bleutées, hautes lumières un peu chaudes.
- Ombres de contact : rectangle flou sous chaque bâtiment (suit les chantiers et quartiers cachés), disque doux sous les arbres (une seule instance).
- Nuit : vitres de la palette Kenney (bleu pâle) en carte émissive chaude, allumées selon la part de nuit calculée par l'ambiance ; halo additif au pied de chaque lampadaire.

## 0.13.0 — démarrage rapide

- Modèles 3D allégés (outils/optimiser-modeles.mjs) : tangentes inutiles retirées, animations non jouées retirées (personnages), sommets quantifiés et compressés EXT_meshopt_compression ; 12,9 Mo → 3,4 Mo. Décodeur meshopt branché sur le chargeur ; texture colormap toujours partagée.
- Service worker : assets/, vendor/, icons/ en cache d'abord (cache « lourd » gardé d'une version à l'autre ; l'augmenter si un modèle change) ; code et données réseau d'abord avec repli au bout de 3 s.
- Une seule texture par pack au lieu d'une par modèle : la recoloration pixel par pixel n'est plus refaite pour chaque modèle (construction de la ville 2,3 s → 0,8 s).
- Icônes 3D gardées sur l'appareil pour la version en cours (0,5 s gagnée), shaders compilés pendant l'écran de chargement, meubles des intérieurs chargés après l'affichage.
- Mesuré sur ordinateur : prêt en 2,1 s au lieu de 3,8 s, hors temps de téléchargement.

## 0.12.1 — logo

- Logo fourni par Quentin : écran de chargement (assets/logo.webp, 640 px, 71 Ko, préchargé) et icônes 180/192/512 (recadrées pour ôter les bords irréguliers, allégées).

## 0.12.0 — planning de l'équipe

- Feuille Missions : bascule Liste / Planning (hors tutoriel). Une piste par technicien (mission en cours, file, formation) sur 8 min, couleur du secteur, forme et fatigue.
- Toucher une mission « À planifier » puis la ligne d'un technicien la met dans sa file ; toucher un bloc en attente le retire. Départ automatique dès que le technicien, une voiture et le matériel sont libres.
- Tournée (même secteur enchaîné) signalée ⟲, retard prévisible entouré de rouge, délai restant sur chaque mission.

## 0.11.0 — charges réalistes, équipe et clients qui réagissent

- Rythme ralenti : mission 150 s, labo 75 s, rapports 20/45/90 s, appels toutes les 30-55 s.
- Charges continues (data/reglages.json « charges ») : salaires chargés (+45 %), loyer, véhicules, frais fixes (assurances, logiciels, expert-comptable), un mois = 21 missions-journées. Carburant par mission selon le secteur, pannes (4 % par mission, garage 300-900 €, véhicule immobilisé 4 min). Pastille : gain net par minute, rouge s'il est négatif ; toucher = détail des charges. Alerte de découvert (pas de faillite).
- Rédaction : choix du rédacteur (occupé pendant la rédaction, vitesse selon ses étoiles) et d'un relecteur plus étoilé (+35 % de temps, risque de contestation divisé par deux, +0,5 mission d'expérience pour le rédacteur : tutorat). Indicateur de risque. Gérard nomme l'auteur d'un rapport contesté.
- Équipe : demande d'augmentation à chaque étoile (salaire gelé jusqu'à la réponse : grille, moitié, refus), mécontentement, démission possible (retenir +15 %, prime, laisser partir). Mention « mécontent » / « fatigué » dans l'onglet Équipe.
- Clients : humeur de −3 à +3 (retard, contestation, rapport soigné) ; à −3 le client part chez les Jaunes 20 min. Audit fournisseur annuel selon la qualité des 12 derniers rapports.

## 0.10.0 — la ville grandit, rachat visible

- Quartiers (data/ville.json « quartiers ») : Zone d'activités du Nord (15 missions, réputation 3, 6 000 €) et Les Coteaux (35 missions, réputation 3,6, 15 000 €). Plaques de terrain collées au diorama, sous la brume tant qu'elles sont fermées, panneau touchable, bulle « Nouveau quartier ». À l'ouverture la brume se lève, routes et arbres apparaissent, la caméra s'y rend.
- Chantiers : barrières, échafaudage, grue animée, bâtiment qui monte, rebond à la fin. Six entreprises inventées (plasturgie, imprimerie, chaufferie bois, clinique, garage, lycée des métiers) deviennent clientes une fois installées. Les bâtiments du nouveau local se construisent aussi au déménagement (25 s).
- Rachat des Jaunes : fiche de leur agence (part, seuil, conseils, bouton « Proposer le rachat »), bulle « Racheter ! » sous 15 %, lien depuis la jauge de la ville.
- Délais clients : chaque devis signé a une date limite selon le niveau (bas 15 min, normal 10 min, élevé 5 min) ; mission finie en retard = −0,04 de réputation. Fatigue par technicien (enchaîner les missions ralentit et augmente le risque d'erreur, repos à l'agence) ; tournées : deux missions du même secteur enchaînées coûtent moins de déplacement (data/reglages.json « planning »).
- Caméra : bornes étendues à toute la carte, zoom arrière un peu plus large.

## 0.9.1 — touchers fiables

- Tant qu'un doigt est posé, l'interface ne redessine plus rien sous lui (sur iPhone, un élément modifié pendant le toucher annulait le clic : cases, interrupteurs, bulles).
- Bulles : l'action part au relâchement du doigt ; zone de toucher élargie, pointe comprise.
- Planning automatique : toute la ligne se touche ; cases à cocher plus grandes.

## 0.9.0 — appels d'offres et riposte des Jaunes

- Appels d'offres (data/appelsOffres.json) après 6 missions, environ toutes les 8 à 13 min : un lot de 2 à 4 missions chez un client, trois niveaux de prix, mémoire technique en option (400 €), note technique sur 100 (réputation, étalonnage, audit COFRAC, étoiles moyennes de l'équipe). Score = moitié prix, moitié technique, face aux Jaunes, Verts et Rouges.
- Marché gagné : les missions arrivent d'un coup avec une date limite ; en retard, −25 % sur les missions restantes et −0,15 de réputation ; fini à temps, bonus de réputation. Étiquette « Contrat 2/4 · 18 min » dans la liste des missions.
- Les Jaunes réagissent : contre-offre sur un devis en attente (s'aligner, défendre sa qualité, ne rien changer), rumeur chez les clients (l'audit COFRAC réussi la désamorce), débauchage du meilleur technicien (augmenter, nommer chef d'équipe, laisser partir).
- Plus les Bleus prennent de parts, plus les Jaunes baissent leurs prix dans les appels d'offres.
- La pastille Missions ne compte plus que les missions finies (résultats à rédiger, paiement à encaisser) ; boutons courts dans la liste.

## 0.8.0 — moral, agence vivante, mises à jour

- Bug corrigé : « Récupérer » sur une petite tâche ne répondait pas (la liste se redessinait sous le doigt). Les feuilles ne mettent plus à jour que ce qui change.
- Le moral compte : il baisse un peu à chaque mission et remonte au repos ; au-dessus de 70, missions 10 % plus rapides ; sous 40, 15 % plus lentes et plus d'erreurs. Jauge dans « À faire ».
- Tâches : café +10 de moral, rangement +150 €, et trois nouvelles (point d'équipe : +1 mission vers l'étoile pour tous ; veille réglementaire : moins d'erreurs 10 min ; club d'entreprises : un appel).
- Loupe 🔍 dans l'en-tête de l'agence : la caméra s'approche, on peut pincer pour zoomer plus.
- Cadres au mur de l'agence : carte de la région avec une punaise par client, calendrier des pompiers de ta ville, petit mot régional, tableau des parts de marché, diplôme COFRAC après un audit réussi.
- Trois pièces : coin labo, salle de réunion, stock de matériel.
- L'agence des Jaunes rachetée passe aux couleurs des Bleus (murs, enseigne, voitures).
- Les passants ne traversent plus les bâtiments.
- Après une mise à jour, une carte « Nouveautés » ; pendant la partie, un bandeau propose d'installer une nouvelle version.

## 0.7.0 — formation, audits et frais de gestion

- Les techniciens progressent : une barre « missions vers la prochaine étoile » dans Équipe. Partir avec plus fort que soi fait progresser plus vite (mentorat).
- Former : un technicien libre part en formation (quelques minutes, payant) et revient avec une étoile de plus. Une étoile de plus, c'est une augmentation de salaire.
- Audit COFRAC régulier : si les pompes sont étalonnées (tâche « Étalonner les pompes »), tout va bien ; sinon, écart à corriger, plan d'actions ou contestation risquée. L'état de l'étalonnage s'affiche dans « À faire ».
- Audit sécurité (EPI, formation sécurité ou bluff) et audit qualité d'un client qui a contesté.
- Facture mensuelle de frais de gestion de l'agence : comptable, assurance RC pro, logiciels, redevance COFRAC ; une part fixe plus un pourcentage du chiffre. Négociable, à vos risques.
- Rythme : le gain de parts de marché est un peu plus lent pour compenser les équipes qui montent en étoiles.

## 0.6.2 — bulles lisibles et tutoriel guidé

- Une seule bulle par lieu : l'action la plus urgente, avec une pastille « +2 » s'il y en a d'autres. Fini les piles de bulles.
- Ce qui est en attente (mission en cours, labo, rédaction) devient un petit anneau qu'on ne touche pas : plus de bulles qui ressemblent à des boutons sans rien faire.
- Mission signée mais bloquée (pas de technicien, de voiture ou de pompes) : bulle grise « Il manque… ».
- Tutoriel : un doigt montre à chaque étape quoi toucher, avec une consigne courte ; bouton « Passer le tutoriel ».
- Corrigé : une barre sombre se posait sur la fiche du client dans le devis (deux jauges portaient le même nom de style).

## 0.6.1 — chaque client a son lieu

- Hôpital et mairie construits (ce n'étaient que des parcelles « Bientôt »), incinérateur ajouté ; menuiserie, boulangerie, carrosserie et atelier de peinture ont leur bâtiment avec enseigne. Plus aucune mission ne s'affiche au-dessus de ta propre agence.
- Répliques de Gérard cohérentes avec le métier (rejets : camion, kit, « brancher ») et plus de « Choisis ton camp » après le choix.

## 0.6.0 — l'agence grandit, rapports contestés, réputation plus lente

- Local de l'agence (fiche : « L'agence grandit ») : bureau de 12 m² (4 places), petit local avec garage (7 places, 4 000 €, une voiture de plus), agence de 3 pièces (10 places, 12 000 €, une voiture et deux pompes de plus). Chaque étape se voit dans la ville : l'annexe, puis le garage.
- Bureau plein : on ne peut plus embaucher ; une scène « Bureau saturé » propose de déménager. Le choix « Local avec garage » de la scène « L'argent » fait déménager pour de vrai.
- Déménager depuis l'onglet « Améliorer » (« Ton local »), confirmé en deux touchers.
- Rapports contestés : le style du rapport, les étoiles du technicien et une mesure incomplète font le risque. Contesté : la réputation baisse et le client paie plus tard. Le rapport « Soigné » prend enfin tout son sens.
- Réputation plus lente et de plus en plus dure à gagner près de 5 étoiles (simulation : 3 étoiles après une heure de jeu intense au lieu de 5).
- Les bulles ne passent plus sous la jauge des parts.

## 0.5.0 — annulation et sapin de Noël

Les deux imprévus du premier prototype de la fiche.

- Annulation de dernière minute : un client signé peut annuler avant la mission. Trois choix : facturer 30 % (client froid), ne rien facturer (il devient fidèle), ou appeler tout de suite un autre client pour remplir le trou.
- Sapin de Noël : en décembre (dans le jeu, et aussi pendant le vrai mois de décembre), le salarié équipé est réquisitionné pour monter le sapin. Aider (la mission continue, moral en hausse, « sapin sauvé »), reprogrammer, ou laisser la pompe tourner (mesure incomplète).
- Espacement : 5 minutes au moins entre deux annulations, 15 minutes entre deux sapins, 3 sapins au plus par partie ; jamais pendant le premier client.

## 0.4.0 — parts de marché et fin du chapitre 1

- Jauge des parts de marché de la ville sous l'argent (Bleus, Jaunes, Verts, Rouges, indépendants) ; la toucher ouvre le détail.
- Un client signé prend des parts, surtout aux Jaunes ; un client perdu part chez eux ; une bonne réputation grignote leur terrain ; pendant l'absence, ils reprennent un peu (3 points au plus).
- Jaunes sous 15 % : leur patron propose le rachat (6 000 €), ou on attend encore (la proposition revient).
- Après le rachat : la part, un véhicule et deux pompes des Jaunes passent chez toi, puis le choix sur Gégé (le garder, le tutorat, le laisser partir aux Verts).
- Écran « Chapitre 1 terminé » avec la réplique de Gérard.
- Une scène qui arrive pendant qu'on lit une réponse attend le bouton « Continuer ».
- Réglage : un joueur très actif met environ 3 heures pour faire tomber les Jaunes (simulation), plus en jouant par petites visites.
- Sauvegarde version 5.

## 0.3.0 — le scénario de la fiche, objectifs et ambiance

Retour : « choix entre VLEP et rejets au début, pas mal de choses non respectées dans le script ».

- Départ : choix du métier, VLEP (seul, voiture, 2 pompes) ou rejets atmosphériques (à deux avec Bastien, camion, kit rejets). Les missions rejets partent à deux.
- Premier lundi : trois clients appellent en même temps, on n'en prend qu'un, les Jaunes prennent les deux autres.
- Scènes à choix du chapitre 1, en carte au centre de l'écran : imprévus des six premiers clients, rapport incomplet, première recrue (Sonia ou Lucas) et sa bourde, guerre des prix (contrat annuel), deuxième métier, recrue suivante, VLEP offerte, qui monte dans le camion, l'argent, déjeuner des Verts. Certaines conséquences arrivent plus tard.
- Objectifs : trois à la fois (commercial, équipe, matériel), prime à récupérer.
- Pièces de l'agence à étoiles (bureaux, atelier, pause, bureau du chef), avec du mobilier qui apparaît.
- Bouton ×2 doré : tout va deux fois plus vite pendant 90 secondes.
- Lumière selon l'heure et la saison, ombres de nuages.
- Liste des écarts restants avec la fiche : docs/ecarts-fiche.md.
- Sauvegarde version 4 (parties précédentes reprises).

## 0.2.0 — plus de rythme, intérieurs, équipe

Retours du premier essai sur iPhone : trop d'attente au début, achat de pompes sans le vouloir, pas de recrutement, pas de choix de départ, pas d'intérieurs.

- Départ : choix de la région, de la ville, du nom de l'entreprise et de la difficulté.
- Rythme : le client paie en 2 à 6 minutes (au lieu de plusieurs heures), un nouvel appel arrive toutes les 12 à 25 secondes après le premier client, jusqu'à 3 appels en attente.
- Pendant une mission : « Poser une pompe » sur le site, toutes les 3 secondes ; chaque pompe posée raccourcit la mission et se voit dans l'atelier.
- Agence en trois onglets : « À faire » (petits boulots : café, démarchage, rangement, relance de facture, étalonnage), « Équipe » (recruter parmi des candidats, salaires), « Matériel » (pompe ou voiture à l'unité, achat confirmé en deux touchers).
- Prestations de l'agence : un petit revenu par minute, plus élevé à chaque client servi, à récolter dans une bulle verte.
- Plusieurs techniciens et voitures : plusieurs missions en même temps ; charges du jour (loyer, voitures, salaires).
- Intérieurs vus en coupe (maison de poupée) : toucher l'agence ou la fonderie efface le toit et montre le mobilier et les personnes ; Gérard et l'équipe parlent dans des bulles.
- Le gros bouton propose toujours une action : poser une pompe, récolter, un petit boulot, ou ce qui manque pour lancer une mission.
- Mobilier : Kenney Furniture Kit (CC0).
- Sauvegarde version 2 (les parties 0.1 sont reprises, avec le choix du départ).

## 0.1.0 — premier livrable

- Petite ville en 3D temps réel (three.js) : agence des Bleus, fonderie Kessler avec fumées, agence des Jaunes, route, pont, rivière animée, parkings, arbres, hameau, parcelles « Bientôt » en pointillés bleus.
- Vie : foule de piétons animés, circulation (voitures, camions), drapeau qui flotte, fumée des cheminées.
- Caméra isométrique fixe : déplacement au doigt, pincer pour zoomer, toucher un bâtiment (contour bleu épais).
- Réglage « Qualité » : haute, moyenne, économie de batterie.
- Interface claire : argent et gain par minute, date et saison, réputation, réglages ; colonne de boutons ; gros bouton « Que faire ? » ; Gérard le mentor ; icônes 3D.
- Boucle complète : appel du client → devis (bas, normal, élevé) → planning → mission (la voiture part sur site) → labo → rapport (express, standard, soigné) → paiement → bulle « + » à encaisser.
- Feuilles du bas : agence (améliorations ×1/×10/Max, interrupteur, technicien), missions, statistiques, équipe, événement, carte « Ton empire » des 13 régions, réglages.
- Fenêtre « Pendant ton absence » avec coffre et bouton « Récolter » (gains plafonnés à 8 h).
- Sauvegarde locale avec numéro de version ; « Signaler un bug » copie un rapport ; mode rapide caché (toucher 5 fois la version).
- PWA : icône, fonctionnement hors ligne.
- Tests automatiques (argent, planning, sauvegarde) : `node tests/run.js`.
