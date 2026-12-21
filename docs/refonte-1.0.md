# Mesure Empire 1.0 : proposition de refonte

## Ce qui ne va pas aujourd'hui (Quentin a raison)

- **Le temps va beaucoup trop vite.** Une mission dure 150 secondes, et un jour de jeu en dure 2 min 30. On peut donc tout faire d'une traite, et 3 heures de suite suffisent à finir une région.
- **Les gestes se répètent.** Poser les pompes, toucher les bulles, encaisser, relancer : c'est de la manutention, pas de la gestion.
- **Changer d'agence ne change rien.** On repart de zéro avec des prix plus élevés, et c'est tout.

## Le jeu visé

Un jeu de gestion qu'on ouvre **3 à 4 fois par jour, 5 à 10 minutes chaque fois**. Le modèle, ce sont les jeux à minuteurs réels (fermes, bases, hôtels) : à chaque visite, on prend des décisions, on lance du travail qui dure des heures, puis on ferme l'app. Il n'y a plus rien d'utile à faire tant que les équipes travaillent.

## 1. Le temps réel

| | Aujourd'hui | En 1.0 |
|---|---|---|
| Mission de terrain | 2 min 30 | **2 à 6 h réelles** selon le métier (radon : 2 jours de pose) |
| Rédaction du rapport | 1 à 2 min | **1 à 3 h** |
| Paiement du client | quelques minutes | **le lendemain** |
| Embauche, formation, travaux | immédiat ou quelques minutes | **de quelques heures à 2 jours** |

Résultat : une journée d'équipe se remplit en une visite. Le matin, on planifie. À midi, on récupère les rapports et on relance. Le soir, on encaisse et on investit.

## 2. Plus aucun clic répétitif

- **On supprime** la pose de pompe à la main, les bulles à toucher et le gros bouton du milieu.
- **Tout ce qui n'est pas une décision devient automatique** : encaissement, envoi des rapports finis, retour des véhicules.
- **Chaque toucher compte** : on choisit, on arbitre, on investit.

## 3. Les décisions de chaque visite

1. **Le tableau des demandes.** 5 à 8 demandes de clients sont visibles, et chacune expire au bout de quelques heures. On ne peut pas tout prendre, il faut choisir : marge, distance, matériel, client fidèle ou nouveau. On fixe aussi son prix : trop cher, le client part chez les Jaunes.
2. **Le planning des techniciens.** On choisit qui part où. Chaque technicien a ses compétences et sa **fatigue** : s'il enchaîne sans repos, il fait des erreurs ou démissionne. On choisit aussi qui rédige et qui relit, puisqu'un rapport bâclé entraîne une réclamation.
3. **Les imprévus à trancher.** Un seul à la fois, avec deux ou trois options et des conséquences qui tombent pendant qu'on est absent : panne en route, client furieux, urgence très bien payée qui oblige à décaler une autre mission.
4. **Les investissements longs.** Labo interne, nouveau véhicule, accréditation d'un métier, local plus grand : ils prennent des heures ou des jours, et on les lance le soir pour les retrouver le lendemain.

## 4. Changer d'agence = un vrai nouveau terrain

Chaque région a **sa règle du jeu** :

- **Hauts-de-France** : gros industriels, beaucoup de VLEP, rival Jaune très installé.
- **Normandie** : pétrochimie, rejets atmosphériques, contrats longs mais pénalités en cas de retard.
- **Île-de-France** : appels d'offres partout, prix tirés vers le bas, trajets courts mais embouteillages.
- **Grand Est** : trajets longs (missions plus longues), clients fidèles.
- **Bretagne** : radon, avec des campagnes d'hiver seulement ; agroalimentaire.
- **Auvergne-Rhône-Alpes** : chimie, ATEX et ingénieurs indispensables.
- … une règle propre à chacune des 13 régions.

Surtout, **les anciennes agences ne disparaissent plus**. Elles tournent seules avec leur gérant, versent un revenu chaque jour et peuvent **prêter un technicien** à la nouvelle agence. On construit un réseau, on ne recommence pas de zéro.

## 5. Le rythme cible

- **Première ville conquise** : environ 3 jours en jouant normalement.
- **Une nouvelle région** : environ 1 semaine.
- **Toute la France** : 2 à 3 mois.
- **Impossible d'aller plus vite en restant 3 heures** : le travail des équipes prend du temps réel.

## Ce qu'on garde

La ville en 3D, les Bleus, les Jaunes, les Verts et les Rouges, les techniciens et leurs étoiles, Gérard, les intérieurs, la carte de France, les fanions et le coffre (qui devient la trésorerie de l'agence).

## Ordre de travail (un commit par étape, vérifié sur capture iPhone)

1. Le temps réel, et la suppression des gestes répétitifs.
2. Le tableau des demandes, avec le choix des prix.
3. Le planning, la fatigue et la rédaction.
4. Les imprévus à choix, avec leurs conséquences pendant l'absence.
5. Les régions aux règles différentes et le réseau d'agences.
6. L'équilibrage sur une semaine simulée de visites (3 à 4 par jour).

La 1.0 démarre sur **une nouvelle partie** : l'ancienne sauvegarde n'est pas compatible avec un temps 100 fois plus lent.

## Résultats de l’équilibrage (étape 6, 0.43.0)

Simulation : `node tests/simulation-semaine.mjs . 75` (4 visites de 5 min par jour ; 3 visites donnent le même rythme).

- Jour 1 : 5 missions. Jour 3 : 5 techniciens et 4 gérants. Ensuite, environ 14 missions par jour.
- Environ 6 à 10 décisions par jour (devis, rapports, imprévus), plus les achats.
- Première nouvelle région au jour 6 ou 7, puis une tous les 6 à 8 jours : toute la France en environ 80 jours.
- Réglages touchés : planning automatique actif par défaut ; parts de marché (gain par client 0,4 + 0,12 par millier d’euros, devis refusé 0,5 point aux Jaunes, difficulté par agence 0,12).
- À surveiller : l’argent s’accumule dans une région (300 k€ avant de partir) ; il repart de zéro à chaque agence et le prix des régions monte de ×1,45, donc il redevient utile en fin de partie.
