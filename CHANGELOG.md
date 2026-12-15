# Journal des versions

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
