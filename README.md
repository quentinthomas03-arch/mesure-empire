# Mesure Empire

Jeu de gestion (tycoon) pour iPhone : tu diriges un petit bureau de contrôle environnement, **les Bleus**, face aux **Jaunes**.
Application web installable (PWA), en 3D temps réel avec three.js, sans étape de construction.

La référence de conception est la fiche « Mesure Empire - fiche de conception » (non publiée dans le dépôt).

## Jouer

- En ligne : la page GitHub Pages du dépôt. Sur iPhone : Safari → Partager → « Sur l'écran d'accueil ».
- En local : `python -m http.server 8765` à la racine, puis http://localhost:8765
- `?nouvelle` dans l'adresse démarre une partie neuve sans effacer la sauvegarde.

## Organisation

| Dossier | Contenu |
|---|---|
| `data/` | **Tout le contenu** : réglages chiffrés, textes, clients, techniciens, traits, régions, métiers, concurrents, chapitres, scènes, événements, anecdotes, plan de la ville. Les règles et les textes se changent ici, jamais dans le code. |
| `src/logic/` | Règles et moteur de jeu, sans navigateur (testables). |
| `src/scene/` | Ville 3D : moteur de rendu, ville, eau, foule, circulation, fumée, mise en scène. |
| `src/ui/` | Interface, icônes 3D, style. |
| `tests/` | Tests automatiques : `node tests/run.js`. |
| `assets/` | Modèles 3D Kenney (CC0) et police Nunito. |
| `vendor/three/` | three.js 0.187.0 (modules utilisés seulement). |
| `vendor/inkjs/` | inkjs 2.4.0 (MIT), moteur de la campagne écrite en ink dans `data/histoire.ink`. |
| `outils/` | Atelier d'inspection des modèles, générateur d'icônes. |
| `docs/` | Crédits et licences. |

Version : fichier `VERSION`. Historique : `CHANGELOG.md`. Sauvegarde : `localStorage`, champ `version` et table de migrations dans `src/logic/sauvegarde.js`.
