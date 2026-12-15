# Écarts entre le jeu et la fiche de conception

Relecture faite le 15/12/2026 sur la version 0.3.0. Repère : la fiche gagne, sauf la partie RENDU du premier message.

## Ce qui est maintenant conforme

| Fiche | Dans le jeu |
|---|---|
| Ouverture : « VLEP ou rejets ? » | Choix du métier à l'écran de départ, avec la réplique de Gérard |
| Rejets : on démarre à deux, camion, kit rejets | Bastien rejoint l'équipe, camion, 1 kit ; les missions rejets prennent 2 techniciens |
| Premier lundi : trois clients, on n'en prend qu'un | Trois appels à la fois (menuiserie, hôpital, fonderie ou chaufferie, peinture, incinérateur) ; les Jaunes prennent les deux autres |
| Scène 1 et 1 bis : imprévus des 6 premiers clients | Carte de choix en pleine mission, la mission attend la réponse |
| Scène 2 : rapport incomplet | Se déclenche après une mesure incomplète ; effets plus tard (inspection, client) |
| Scène 3 : Sonia ou Lucas, puis leur bourde | Après 2 missions ; bourde à leur première mission |
| Scène 4 : guerre des prix | Contrat annuel payé en continu (30 min réelles) |
| Scène 5 : le deuxième métier | Se lancer (kit), sous-traiter aux Verts, refuser |
| Scène 6 : recrue suivante (Sonia, Karim, Jules) | Après 8 missions |
| Scènes 7 à 10 : VLEP offerte, qui monte, l'argent, déjeuner des Verts | Toutes en cartes de choix |
| Jauge des parts de marché, Jaunes absorbés sous 15 % | Jauge de la ville, rachat proposé (0.4.0) |
| Fin du chapitre : Gégé | Garder, tutorat, laisser partir ; écran de fin de chapitre (0.4.0) |

## Ce qui manque encore (par ordre d'importance)

1. **Imprévus du prototype : l'annulation de dernière minute et le sapin de Noël.** Les deux sont décrits dans `data/evenements.json`, mais rien ne les déclenche encore.
2. **Agence qui grandit avec l'équipe.** La fiche prévoit trois étapes : bureau de 12 m², puis petit local, puis agence de 3 pièces. Aujourd'hui, les étoiles des pièces existent, mais pas ces changements de taille.
3. **Pièces de la fiche.** La fiche en prévoit sept : bureaux, atelier matériel, stock, garage, pause, bureau du chef et salle de réunion. Le jeu n'en a que quatre.
4. **Effets à long terme des drapeaux.** Les choix sont mémorisés (par exemple `fonderie_honnete`, `verts_vexes` ou `rapport_incomplet_conclu`), mais rien ne les relit encore aux chapitres 2 et 3.
5. **Moral et fatigue.** Le moral bouge avec les scènes, mais il n'agit encore sur rien.
6. **Décor débloqué par les objectifs.** La fiche cite le baby-foot, le frigo et les trophées. Aujourd'hui, le décor vient des étoiles des pièces.
7. **Les Jaunes réagissent** (fiche : prix cassés, débauchage) et leur agence 3D reste jaune après le rachat.
8. **Chapitres 2 à 5.** Ils sont hors du premier prototype, comme le dit la fiche.
