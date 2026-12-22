// Mesure Empire : la campagne. Langage ink (inkle, licence MIT) joué par inkjs.
// Conventions du jeu :
//   « gerard: texte »  : réplique d'un personnage (identifiants dans data/histoire.json, rubrique personnages).
//   ligne sans préfixe : narration.
//   « >>trace:lieu=etat » : marque visible dans la ville ; « >>coeurs:n » : la ville s'embellit.
//   « >>effet:valeur » : effet appliqué au jeu, jamais affiché (argent, reputation, moral, jaunes, appel, retenir).
// Les variables ci-dessous sont remplies par le jeu avant chaque chapitre.

VAR nom = "Les Bleus"
VAR ville = "Strasbourg"
VAR etalonne = false
VAR refus = false
VAR devise = ""
VAR franc = false
VAR choixRiviere = ""
VAR choixCoin = ""
VAR choixAffiche = ""

=== prologue ===
gerard: Premier rapport payé. Tu sais ce que ça veut dire ?
gerard: Que la machine à café va enfin servir à autre chose qu'à décorer.
gerard: Assieds-toi deux minutes. Il faut que je te raconte d'où vient {nom}.
gerard: Il y a trente ans, j'ai ouvert cette agence avec une pompe, un camion et une apprentie.
gerard: Sylvie. La meilleure que j'aie jamais formée. Elle mesurait plus vite que moi et rédigeait mieux que moi.
gerard: Un matin, elle est partie avec la moitié de mes clients. Aujourd'hui, ce sont les Jaunes.
gerard: Elle casse les prix, elle bâcle les rapports, et tout {ville} croit que c'est normal.
gerard: Alors dis-moi. Qu'est-ce qu'on va être, nous ?
* [Les meilleurs rapports de la ville]
    ~ devise = "qualite"
    gerard: Des rapports qu'un inspecteur lit jusqu'au bout. Ça n'existe plus. On va le remettre à la mode.
    >>reputation:0.1
* [La plus grosse agence de la région]
    ~ devise = "ambition"
    gerard: Ambitieux. J'aime. Ma banquière moins, mais elle n'a jamais rien compris.
    >>argent:1500
* [L'équipe où on a envie de bosser]
    ~ devise = "equipe"
    gerard: Une équipe qui rit finit ses tournées. Une équipe qui râle finit chez les Jaunes.
    >>moral:15
- gerard: Noté. Je l'écris sur le carton jamais ouvert. Comme ça, on ne pourra plus dire qu'il ne sert à rien.
>>retenir:prologue
-> END

=== visite ===
Une berline jaune se gare devant l'agence. Une femme en tailleur entre sans frapper.
sylvie: Gérard. Toujours la même moquette, je vois.
gerard: Sylvie. Toujours la même politesse, je vois.
sylvie: Je ne suis pas venue pour toi. Je suis venue pour ton nouveau patron.
sylvie: Vingt mille euros pour la marque {nom}, les fichiers clients et la vieille pompe. Vous repartez tous en vacances.
gerard: Elle te propose de vendre trente ans de travail au prix d'une voiture d'occasion.
* [Refuser poliment]
    ~ refus = true
    sylvie: Poliment. Comme lui, à l'époque. On a vu où ça l'a mené.
    gerard: Ça l'a mené ici. Et ici, on n'est pas à vendre.
    >>reputation:0.1
    >>retenir:refus
* [Demander deux cent mille]
    sylvie: Deux cent mille ? Pour ça ? (Elle rit, mais elle note quelque chose dans son carnet.)
    gerard: Elle a noté. Elle ne note jamais rien qui ne lui fait pas peur.
    >>moral:10
* [Demander à Gérard ce qu'il en pense]
    gerard: Ce que j'en pense ? Que tu as été mon apprentie, Sylvie. Et que celui-là apprend plus vite que toi.
    sylvie: On verra bien qui apprend quoi.
    >>moral:5
    >>reputation:0.05
- sylvie: Mes équipes passent chez tous vos clients cette semaine. Bonne chance.
gerard: Elle va baisser ses prix. Nous, on va mieux travailler. C'est plus long, mais ça dure.
>>jaunes:1
-> END

=== inspection ===
lemoine: Bonjour. Paul Lemoine, inspection du travail. Je ne viens pas pour vous contrôler.
lemoine: Enfin, pas aujourd'hui.
lemoine: Je lance une campagne sur les poussières dans les ateliers de la ville. J'aurai besoin de mesures sérieuses.
lemoine: J'ai reçu des rapports des Jaunes. Trois pages, dont une de publicité.
gerard: Nos rapports font vingt pages. Dont zéro de publicité.
lemoine: Justement. Je voudrais comprendre vos méthodes. Vous me les montreriez ?
* [Lui montrer nos méthodes, sans rien cacher]
    ~ franc = true
    lemoine: Débits vérifiés, blancs terrain, incertitudes... Voilà enfin quelqu'un qui fait les choses dans l'ordre.
    {etalonne:
        lemoine: Et vos pompes sont étalonnées. Je le noterai dans mon rapport de campagne.
        >>reputation:0.2
    - else:
        lemoine: Par contre, vos pompes ne sont plus étalonnées. Réglez ça avant ma prochaine visite.
        >>reputation:0.05
    }
    >>retenir:franc
* [Lui proposer une formation payante]
    lemoine: Une formation ? Pourquoi pas. Envoyez-moi un devis, l'administration paiera dans six mois.
    gerard: Six mois. C'est rapide, pour eux.
    >>argent:2500
- lemoine: Je vais conseiller aux entreprises de vérifier qui fait leurs mesures. Sans citer de nom, bien sûr.
gerard: Sans citer de nom. Mais en regardant très fort vers les Jaunes.
>>jaunes:2
>>appel:1
-> END

=== kessler ===
kessler: Bonjour. Hélène Kessler, je dirige la fonderie au bout de la rue.
kessler: Trente ans que nous travaillons avec les Jaunes. Leur dernier rapport donnait des mesures de mardi. Nous étions fermés mardi.
gerard: Ah. Les fameuses mesures à distance.
kessler: J'ai deux cents salariés et un audit dans un mois. Il me faut quelqu'un de fiable. Pas forcément le moins cher.
* [Promettre une intervention sous 48 heures]
    kessler: Quarante-huit heures. Si vous tenez parole, vous aurez tous mes sites.
    gerard: Si on la tient. Donc on la tient.
    >>appel:2
    >>argent:2000
* [Être honnête sur notre planning]
    gerard: (à voix basse) Elle préfère un délai vrai à une promesse fausse. Crois-moi.
    kessler: Enfin quelqu'un qui ne me raconte pas d'histoires. Prenez le temps qu'il faut, mais faites-le bien.
    >>reputation:0.15
    >>appel:1
- kessler: Je vais en parler à mes voisins. Dans le quartier, tout le monde se connaît.
>>jaunes:2
-> END

=== coupbas ===
lucas: Patron... Il y a un truc qui circule sur les réseaux.
lucas: Une publicité des Jaunes : « Méfiez-vous des agences dont les pompes ne sont pas étalonnées. » Avec une photo de notre camion.
gerard: Sylvie. Elle n'a jamais su perdre.
gerard: On ne répond pas aux rumeurs par des rumeurs. On répond par des faits.
* [Publier nos certificats d'étalonnage]
    {etalonne:
        lucas: Certificats en ligne. Trois clients ont déjà appelé pour s'excuser d'avoir douté.
        >>reputation:0.25
        >>jaunes:3
    - else:
        lucas: Euh... Les certificats ont expiré la semaine dernière. Ça fait mauvais effet.
        gerard: Leçon numéro un : on étalonne AVANT de se vanter.
        >>reputation:-0.1
    }
* [Appeler Sylvie directement]
    sylvie: Tiens. Le petit nouveau qui m'appelle.
    sylvie: Ce n'est pas personnel. C'est commercial. Toi aussi tu apprendras.
    gerard: Elle a raccroché ? Bien. Elle doute. Quand Sylvie doute, elle parle trop.
    >>moral:10
    >>jaunes:1
* [Laisser couler et travailler]
    gerard: Le travail bien fait finit toujours par se voir. Lentement. Très lentement.
    >>moral:5
- lucas: En tout cas, l'équipe est remontée. Personne ne touche à notre camion.
-> END

=== depart ===
gerard: Alors c'est vrai. On ouvre une agence ailleurs.
gerard: Quand j'ai commencé, je pensais finir ma carrière dans cette ville. Toi, tu la commences ici.
martine: J'ai fait les cartons. Tous. Même celui qui n'avait jamais été ouvert.
gerard: Et ?
martine: Il était vide. Juste votre devise écrite dessus.
{devise == "qualite": gerard: « Les meilleurs rapports de la ville ». Il va falloir dire « de la région », maintenant.}
{devise == "ambition": gerard: « La plus grosse agence de la région ». On y est presque. Presque.}
{devise == "equipe": gerard: « L'équipe où on a envie de bosser ». Et regarde : personne n'est parti.}
gerard: Ah, et une dernière chose. Sylvie a ouvert une agence là-bas aussi. Le mois dernier.
* [Tant mieux, on va la battre là-bas aussi]
    gerard: Voilà. C'est exactement ce que j'aurais dit. En moins poli.
    >>moral:10
* [On fera mieux que la dernière fois]
    gerard: On fait toujours mieux la deuxième fois. C'est la troisième qui est difficile.
    >>reputation:0.1
- >>argent:3000
-> END

=== rachat ===
Le bureau des Jaunes est vide. Il ne reste qu'une plante en plastique et Sylvie, assise sur un carton.
sylvie: Félicitations. Mes clients sont chez toi, mes techniciens aussi. Il ne me reste que la plante.
gerard: Elle est en plastique, Sylvie.
sylvie: Comme mes rapports, je sais. Tu peux le dire.
gerard: Je n'ai rien dit.
sylvie: Tu l'as pensé tellement fort que toute la rue l'a entendu.
sylvie: Alors, patron ? Qu'est-ce qu'on fait de moi ?
* [Lui proposer de diriger une agence chez nous]
    sylvie: Chez vous ? Avec la moquette ?
    gerard: Avec la moquette. Et avec des rapports de vingt pages.
    sylvie: ... D'accord. Mais je garde la plante.
    {refus: gerard: Tu vois, Sylvie ? On ne vend pas. Mais on embauche.}
    >>moral:20
    >>reputation:0.2
    >>retenir:sylvie
* [La laisser partir, sans rancune]
    sylvie: Sans rancune. C'est nouveau, ça. Gérard, tu as bien choisi ton successeur.
    gerard: Je sais. Moi, à mon époque, je me suis arrêté avant.
    >>reputation:0.15
* [Lui offrir un café, pour le principe]
    sylvie: Un café chez les Bleus. Si on m'avait dit ça il y a trente ans...
    gerard: Il y a trente ans, c'est toi qui le faisais, le café.
    >>moral:10
    >>argent:5000
- gerard: Bon. La ville est bleue. Il reste toute la France.
gerard: Et moi, je vais enfin ouvrir le carton suivant.
-> END

=== siege ===
Une berline grise se gare devant l'agence. Un homme en costume en descend, le téléphone collé à l'oreille.
bernard: Bernard Vasseur, directeur national. On s'est déjà eus au téléphone. Souvent. Le lundi.
gerard: Bernard. Toujours un objectif d'avance.
bernard: Et toi toujours un café d'avance, Gérard.
martine: Café normal ou café « audit » ?
bernard: Normal. Le café « audit », c'est moi qui l'ai inventé.
bernard: Le contrat national est bouclé à temps. Au siège, on a regardé le tableau deux fois pour être sûrs.
bernard: Je vais être franc : les autres agences du réseau vous regardent. Certaines tirent la langue.
* [On partagera nos méthodes avec tout le réseau]
    bernard: Partager, dans un réseau, sans qu'on le demande. C'est une première.
    gerard: Il est comme ça. Il prête même ses stylos.
    >>reputation:0.2
* [Alors donnez-nous plus de moyens]
    bernard: Direct. J'aime bien. Je débloque une enveloppe. Ne me faites pas regretter.
    >>argent:8000
* [Mettez moins la pression à l'équipe]
    bernard: Moins de pression… (il note quelque chose) D'accord.
    lucas: Il a noté quoi ?
    gerard: « Lundi ». Il note toujours « lundi ».
    >>moral:20
- bernard: Continuez comme ça. Et décrochez le lundi matin.
gerard: Tu vois ? Même le siège finit par venir jusqu'ici.
-> END

=== trophee ===
Le lendemain des Mesures d'or. Le trophée trône sur la photocopieuse. Personne n'ose plus photocopier.
martine: Il est un peu lourd. C'est du laiton ?
gerard: C'est de la fierté, Martine.
lucas: C'est écrit « made in polystyrène » dessous.
La porte s'ouvre. Sylvie Brécard, sans manteau jaune pour une fois.
sylvie: Félicitations. Vraiment. J'ai lu votre rapport. En entier.
gerard: Même les annexes ?
sylvie: Surtout les annexes. J'aurais une question. Comment vous faites pour que les clients les lisent ?
* [On écrit pour la personne qui va le lire]
    sylvie: C'est tout ?
    gerard: C'est tout. Ça fait trente ans que je le dis, et trente ans qu'on me demande si c'est tout.
    sylvie: Je vais le répéter chez nous. Sans dire d'où ça vient.
    >>reputation:0.15
* [Venez travailler une journée avec nous]
    sylvie: Chez vous ? Avec le café de Gérard ?
    martine: On a changé la machine.
    lucas: On a changé le filtre.
    Elle est restée jusqu'à 18 h. Elle a même relu deux rapports.
    >>moral:15
* [C'est un secret de fabrication]
    sylvie: Je m'en doutais. Alors je vais débaucher votre stagiaire.
    lucas: Je suis titulaire.
    sylvie: Et susceptible. Gardez-le.
    Deux de ses clients ont appelé dans l'heure. Ils avaient lu le rapport, eux aussi.
    >>appel:2
- sylvie: L'an prochain, le prix est pour nous.
gerard: L'an prochain, prends une étagère. Ça évite la photocopieuse.
-> END

=== riviere ===
fabre: Nicole Fabre, maire de {ville}. Je suis pressée, les élections aussi.
fabre: Je veux ouvrir une baignade dans la rivière cet été. J'ai déjà commandé les parasols.
gerard: Elle a commandé les parasols avant les analyses. Admirable.
lucas: Les résultats sont là. L'eau est moyenne. Pas dangereuse, mais trop chargée pour s'y baigner.
fabre: « Moyenne », ça peut s'écrire « bonne », non ? C'est presque le même mot.
* [Écrire ce qu'on a mesuré]
    ~ choixRiviere = "vrai"
    fabre: Bien. Je vais donc planter un panneau « baignade interdite ». Très vendeur.
    gerard: Elle est fâchée. Mais elle a gardé le rapport. On garde toujours ce qui est vrai.
    >>trace:riviere=interdit
    >>reputation:0.1
* [Lui proposer un plan de nettoyage]
    ~ choixRiviere = "plan"
    lucas: On cherche d'où ça vient, on fait nettoyer, on remesure. Et là, vous plantez vos parasols.
    fabre: Combien ? ... Bon. La moitié pour vous, la moitié pour moi. Et vous serez sur la photo.
    >>argent:-1500
    >>trace:riviere=interdit
    >>coeurs:2
* [Arrondir vers le haut]
    ~ choixRiviere = "arrondi"
    fabre: Parfait ! J'ouvre samedi. Vous aurez une serviette à votre nom.
    gerard: (à voix basse) Une rivière ne lit pas les rapports. Elle, elle fait ce qu'elle veut.
    >>argent:2500
    >>trace:riviere=plage
- fabre: On se reverra au bord de l'eau.
-> END

=== riviere2 ===
{choixRiviere == "arrondi": -> verte | -> propre}
= verte
fabre: Trois baigneurs sont ressortis verts. Verts ! Un canard a refusé d'y retourner.
fabre: J'ai dû fermer la plage. Les journaux ont demandé qui avait fait les analyses.
gerard: Ils ont épelé notre nom correctement, au moins ?
>>trace:riviere=interdit
* [Assumer et tout refaire gratuitement]
    fabre: ... D'accord. C'est rare, quelqu'un qui revient. Je vous rappellerai quand l'eau sera propre.
    >>argent:-1200
    >>reputation:-0.05
    >>coeurs:2
* [Dire que c'était « bon » ce jour-là]
    fabre: Ce jour-là. Bien sûr. Et le canard, il ment ?
    >>reputation:-0.2
- -> fin
= propre
fabre: Venez voir. Non, sans vos bottes, cette fois.
Des parasols, des serviettes, et un maître-nageur qui a l'air de s'ennuyer. Tout va bien.
fabre: L'eau est propre, le panneau est au grenier, et je suis réélue. {choixRiviere == "plan":Votre photo est à l'accueil de la mairie.|Votre rapport m'a évité de gros ennuis. Je ne le répéterai pas.}
>>trace:riviere=plage
* [Tester l'eau soi-même]
    gerard: Température : fraîche. Incertitude : aucune.
    >>moral:15
    >>coeurs:2
* [Proposer un contrôle chaque été]
    fabre: Vous ne perdez jamais le nord, vous. Envoyez le devis.
    >>argent:3000
    >>coeurs:1
- -> fin
= fin
gerard: Tu vois, un rapport, ça finit toujours par se jeter à l'eau.
-> END

=== banc ===
martine: Le petit terrain vague, en bas de la rue... La mairie nous le confie. Un euro par an.
gerard: Un euro. C'est cher, vu l'état.
lucas: On pourrait en faire quelque chose. Pour le quartier. Et pour nos pauses.
martine: Attention, ce qu'on choisit, tout le monde le verra. Et nous, on l'aura sous le nez tous les jours.
* [Un terrain de pétanque]
    ~ choixCoin = "petanque"
    gerard: Enfin une mesure où l'on a le droit de se disputer.
    >>trace:coin=petanque
    >>moral:10
* [Un jardin partagé]
    ~ choixCoin = "jardin"
    martine: Je m'occupe des tomates. Lucas s'occupe de ne pas marcher dessus.
    >>trace:coin=jardin
    >>coeurs:2
* [Une statue de Gérard]
    ~ choixCoin = "statue"
    gerard: Non. C'est ridicule. ... Plutôt en bronze, si on me demande.
    >>trace:coin=statue
    >>reputation:0.1
- >>argent:-800
lucas: On commence quand ?
gerard: Hier. Comme pour tous nos clients.
-> END

=== banc2 ===
{
- choixCoin == "petanque": -> petanque
- choixCoin == "jardin": -> jardin
- choixCoin == "statue": -> statue
- else: -> fin
}
= petanque
lucas: Les Jaunes nous ont défiés au terrain. Trois contre trois. Sylvie a amené ses propres boules.
gerard: Jaunes, évidemment. On dirait des citrons.
* [Mesurer chaque point au laser]
    lucas: Trois centimètres deux, avec l'incertitude. On gagne. Sylvie demande une contre-expertise.
    >>reputation:0.1
    >>jaunes:1
* [Les laisser gagner d'un point]
    sylvie: Vous l'avez fait exprès ? (Elle repart avec le sourire. Et sans deux de ses clients, restés pour l'apéritif.)
    >>appel:2
    >>moral:5
- >>trace:coin=petanque2
-> fin
= jardin
martine: Venez voir. C'est... gros.
lucas: Une citrouille de quatre-vingt-douze kilos. Pesée sur notre balance de laboratoire. Qui ne marche plus.
* [La donner à la cantine de l'école]
    martine: Deux cents bols de soupe. Les enfants nous détestent. Les parents nous adorent.
    >>coeurs:3
    >>reputation:0.05
* [La vendre aux enchères]
    gerard: Mille huit cents euros. J'ai fait des rapports entiers pour moins que ça.
    >>argent:1800
- >>trace:coin=jardin2
-> fin
= statue
lucas: Gérard ? Il y a des pigeons sur votre statue. Beaucoup. Ils ont l'air installés.
gerard: Ils reconnaissent un homme de terrain.
* [Installer un épouvantail]
    Le lendemain, les pigeons étaient sur l'épouvantail. Et sur Gérard.
    >>moral:15
* [Laisser faire la nature]
    martine: Les gens viennent les photographier. On a mis un panneau avec notre numéro.
    >>appel:2
- >>trace:coin=statue2
-> fin
= fin
gerard: Un terrain vague, une fois qu'on s'en occupe, ce n'est plus vague du tout.
-> END

=== affiche ===
martine: La régie publicitaire nous prête un panneau. Quatre mètres sur trois, juste derrière chez les Jaunes.
gerard: Derrière chez Sylvie ? J'en veux deux.
martine: Un seul. Il faut un slogan. Et il restera.
* [« Des mesures justes. »]
    ~ choixAffiche = "serieux"
    gerard: Sobre. Exact. Personne ne va le lire, mais ceux qui le liront reviendront.
    >>trace:affiche=serieux
    >>reputation:0.1
* [« On mesure tout. Sauf nos blagues. »]
    ~ choixAffiche = "drole"
    lucas: Les gens s'arrêtent pour prendre des photos. Il y a eu un bouchon. Un petit.
    >>trace:affiche=drole
    >>appel:1
* [« Nous, on se déplace. »]
    ~ choixAffiche = "pique"
    gerard: Oh. Elle va le lire. Tous les matins. Depuis son bureau.
    >>trace:affiche=pique
    >>jaunes:2
- >>argent:-600
martine: C'est collé. De travers, mais c'est collé.
gerard: De combien ?
lucas: Deux degrés. Plus ou moins un.
-> END

=== affiche2 ===
{
- choixAffiche == "serieux": -> serieux
- choixAffiche == "drole": -> drole
- choixAffiche == "pique": -> pique
- else: -> fin
}
= serieux
lemoine: Bonjour. Je passe devant votre affiche tous les jours. « Des mesures justes. » C'est vérifiable, vous savez.
* [Vérifiez, on vous attend]
    lemoine: ... Tout est en ordre. C'est presque décevant. J'en parlerai autour de moi.
    >>appel:2
    >>reputation:0.1
* [Vous voulez l'affiche ?]
    lemoine: Je n'ai pas le droit d'accepter de cadeaux. (Un silence.) Elle fait quelle taille, exactement ?
    >>moral:10
    >>reputation:0.05
- >>trace:affiche=serieux2
-> fin
= drole
martine: On a gagné un prix ! « Affiche de l'année », catégorie laboratoires.
lucas: On était combien dans la catégorie ?
martine: Un. Mais on a gagné.
* [L'afficher sur l'affiche]
    gerard: Une affiche qui dit qu'elle est une bonne affiche. On a fait des études, pourtant.
    >>appel:2
* [Offrir la récompense à l'équipe]
    >>moral:15
    lucas: Un trophée et des croissants. Surtout les croissants.
- >>trace:affiche=drole2
-> fin
= pique
lucas: Les Jaunes ont répondu. Ils ont loué le panneau d'à côté.
gerard: Et ça dit quoi ?
lucas: « Nous, on arrive à l'heure. » Avec une photo de notre camion. En panne.
* [Répondre encore]
    gerard: Toute la ville suit. La régie publicitaire nous a envoyé des fleurs.
    >>argent:-600
    >>jaunes:3
* [Lui apporter un café]
    sylvie: Un café ? (Un temps.) Il est meilleur que votre slogan.
    >>reputation:0.1
    >>moral:10
- >>trace:affiche=pique2
-> fin
= fin
gerard: Quatre mètres sur trois. C'est fou ce que ça prend comme place, un avis.
-> END

=== convocation ===
Une enveloppe dorée. À l'intérieur : des confettis, un règlement de quarante pages, et une photo de Sylvie.
martine: « Finale nationale de la mesure. » Les deux meilleures agences du pays. Dans la même salle.
gerard: Trente ans que j'attends ça. J'avais même préparé un discours. Il est dans un carton.
sylvie: Alors, {nom} ? Vous avez reçu la jolie enveloppe ? J'ai choisi les confettis moi-même.
* [« Prépare ton discours de perdante. »]
    sylvie: Oh. J'adore. On se voit en finale.
    >>moral:10
* [« Que la meilleure équipe gagne. »]
    sylvie: C'est ce que je dis aussi, quand je suis sûre de gagner.
    >>reputation:0.1
* [« Il y aura un buffet ? »]
    sylvie: ... Évidemment qu'il y a un buffet. On n'est pas des sauvages.
    >>moral:15
- gerard: Trois épreuves : l'équipe, la ville, le terrain. Tout ce que tu as construit va compter.
gerard: Moi, je m'occupe du discours.
-> END

=== epilogue ===
Le soir de la finale. L'agence est vide. Il reste des miettes, une coupe, et un carton.
gerard: Tu sais ce qu'il y a dedans ? Le tout premier carton. Celui qu'on n'ouvrait jamais.
* [L'ouvrir ensemble]
    Une vieille pompe. Une seule. Et un mot : « Pour celui ou celle qui saura quoi en faire. »
    gerard: C'est mon écriture. J'avais ton âge. Enfin, à peu près. J'avais plus de cheveux.
* [Le laisser fermé]
    gerard: ... Tu as raison. Il faut toujours garder un carton pour plus tard.
- {devise == "qualite": gerard: « Les meilleurs rapports de la ville. » C'était ta phrase, le premier jour. C'est vrai, maintenant.}
{devise == "ambition": gerard: « La plus grosse agence. » C'était ta phrase, le premier jour. Regarde la carte, maintenant.}
{devise == "equipe": gerard: « L'équipe où on a envie de bosser. » C'était ta phrase. Et regarde : ils sont tous restés pour ranger.}
{choixRiviere != "": lucas: Les gens de la rivière ont envoyé une carte. Elle est un peu mouillée.}
{choixCoin != "": martine: Le quartier a mis une banderole. Il y a une faute. On l'adore quand même.}
{choixAffiche != "": sylvie: Et moi, j'ai gardé ton affiche. Dans mes toilettes. C'est un compliment.}
gerard: Bon. Demain, 7 h 30 ?
* [« 7 h 30. »]
    gerard: Parfait. J'apporte le café.
* [« Demain, c'est repos. »]
    gerard: Repos. À mon époque, on appelait ça « dimanche ». D'accord. Après-demain, 7 h 30.
- L'air sent le café froid et la victoire. Mesuré : conforme.
>>coeurs:5
-> END
