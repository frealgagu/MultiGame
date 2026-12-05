# Google Play listing — French (fr-FR)

Translation for Play Console (*Main store listing → Manage translations → French (France)*). The policy answers and the rest of the setup are in `store/listing-es.md`.

## App details

**App name** (max 30 characters):

```
MultiGame
```

**Short description** (max 80 characters, this one has 73):

```
36 jeux de logique, mots, chiffres, mémoire, arcade et cartes en une app.
```

**Full description** (max 4000 characters, this one has 1320):

```
Plein de jeux pour entraîner votre cerveau, réunis dans une seule app, sans publicité et sans internet.

🔤 MOTS
Le pendu et des mini mots croisés avec des indices simples.

🔗 CONNEXIONS ET CHEMINS
Reliez les points, trait unique, tuyaux, ponts, labyrinthes et circuits.

🔢 CHIFFRES ET LOGIQUE
Sudoku, 2048, somme cible, nonogrammes, démineur, compte 24, calcul rapide, éteindre les lumières, reines et binaire.

🧩 CASSE-TÊTES
Blocs à placer, débloquer la voiture, taquin, tri des couleurs, tangram et pousse-caisses.

🧠 MÉMOIRE ET ATTENTION
Paires, jeu des différences, effet Stroop, mémoire de grille et l’intrus.

🕹️ ARCADE
Serpent, casse-briques, tapotage rapide, empiler des blocs et sauter.

🃏 CARTES
Solitaire classique et FreeCell.

⭐ DES NIVEAUX SANS FIN
Les jeux de logique ont des niveaux qui se créent tout seuls et deviennent de plus en plus difficiles. Les jeux d’arcade gardent votre meilleur score.

✨ FAIT AVEC SOIN
• Fonctionne hors ligne.
• Sans publicité et sans collecte de données personnelles.
• Si vous aimez, vous pouvez offrir un café à la personne qui le fait (facultatif et sans avantage dans le jeu).
• Votre progression est enregistrée uniquement sur votre appareil.
• Thème clair et sombre, son et vibration en option.
• En français, anglais, espagnol et portugais.
• Pour toute la famille.
```

## Graphics

| Asset | File | Size |
|---|---|---|
| App icon | `store/icon-512.png` (the same for every language) | 512 × 512 |
| Feature graphic | `store/feature-graphic-fr.png` | 1024 × 500 |
| Phone screenshots (2 to 8) | `store/screenshots-fr/1-menu.png` … `8-queens.png` | 1080 × 1920 |

Suggested order: `1-menu`, `2-crossword`, `3-pipes`, `4-sudoku`, `5-klondike`, `6-color-sort`, `7-2048` and `8-queens`. They are regenerated with `npm run build && node tools/store-assets.mjs fr`.

## In-app products (translation of each product's name and description)

| ID | Name | Description |
|---|---|---|
| `coffee` | Un café | Offrez un café à la personne qui fait le jeu. Cela ne donne rien dans le jeu. Merci ! |
| `arepa` | Une arepa | Offrez une arepa à la personne qui fait le jeu. Cela ne donne rien dans le jeu. Merci ! |
| `lunch` | Un déjeuner | Offrez un déjeuner à la personne qui fait le jeu. Cela ne donne rien dans le jeu. Merci ! |

## Release notes (v1.1.0)

```
<fr-FR>
• Quitter un jeu le met en pause, et il reprend là où vous l’avez laissé.
• Les jeux d’action attendent une touche pour commencer ou reprendre.
• Sauvegardez votre progression dans un fichier ou en texte et ouvrez-la sur un autre appareil.
• Les nouveautés de chaque version, dans les Réglages.
• ☕ Offrez-moi un café : un pourboire volontaire.
• Le bouton retour laisse l’app en arrière-plan.
</fr-FR>
```
