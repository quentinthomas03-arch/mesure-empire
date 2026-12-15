# Journal des versions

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
