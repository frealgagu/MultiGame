# Google Play listing — French (fr-FR)

Translation for Play Console (*Main store listing → Manage translations → French (France)*). The policy answers and the rest of the setup are in `store/listing-es.md`.

## App details

**App name** (max 30 characters):

```
MultiGame
```

**Short description** (max 80 characters, this one has 73):

```
105 jeux de logique, mots, mémoire, arcade, cartes et société en une app.
```

**Full description** (max 4000 characters, this one has 2582):

```
Plein de jeux pour entraîner votre cerveau, réunis dans une seule app, sans publicité et sans internet.

🔤 MOTS
Le pendu, des mini mots croisés, des mots mêlés, devine le mot, des lettres mélangées, la roue de lettres, l’abeille de lettres, l’échelle de mots et la grille de lettres.

🔗 CONNEXIONS ET CHEMINS
Reliez les points, trait unique, tuyaux, ponts, labyrinthes, circuits et démêle.

🔢 CHIFFRES ET LOGIQUE
Sudoku, 2048, somme cible, nonogrammes, démineur, compte 24, calcul rapide, éteindre les lumières, reines, binaire, kakuro, calcudoku, gratte-ciel, hitori, futoshiki, killer sudoku, étoiles, boucle, chambres à chats, lumière, bataille navale, blocs numérotés et fusion de dés.

🧩 CASSE-TÊTES
Blocs à placer, débloquer la voiture, taquin, tri des couleurs, tangram, pousse-caisses, tentes et arbres, glissade, puzzle, tours de Hanoï, sortie de voitures, pelotes, parking des couleurs, portes de couleurs, triple tuiles, mahjong, écrous et boulons, aligne 3, labyrinthe à peindre, guide l’eau, bonbon suspendu, tire les goupilles, trace la ligne, piles hexagonales, traverse la rivière, flèches dehors, dévisse, inondation, coloriage magique et coupe exacte.

🧠 MÉMOIRE ET ATTENTION
Paires, jeu des différences, effet Stroop, mémoire de grille, l’intrus, Simon, chaîne mentale et test du chimpanzé.

🕹️ ARCADE
Serpent, casse-briques, tapotage rapide, empiler des blocs, sauter, pluie de météores, vol en ballon, blocs qui tombent, flipper, bulles, fusion de fruits, coupe-fruits, astéroïdes, fusion de troupes, lancer de couteaux, mini-golf, trou glouton, panier, tour en spirale et remplis le verre.

🃏 CARTES
Solitaire classique, FreeCell, pyramide et Spider.

♟️ JEUX DE SOCIÉTÉ
Reversi, puissance 4, dames et dominos contre le téléphone, avec des niveaux de difficulté.

⭐ DES NIVEAUX SANS FIN
Les jeux de logique ont des niveaux qui se créent tout seuls, par cycles facile, moyen, difficile et extrême, de plus en plus difficiles. Réussissez les extrêmes pour gagner des médailles 🏅. Les jeux d’arcade gardent votre meilleur score. Vos statistiques montrent où vous en êtes et débloquent des succès 🏆, et les jeux de logique ont des indices 💡 si vous bloquez.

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

## Release notes (v1.7.1)

```
<fr-FR>
• Les catégories de la liste des jeux se replient : touchez un titre pour masquer ou afficher ses jeux. Le menu retient votre choix.
• Tour en spirale : un trou ne fait jamais tomber la balle sur le rouge.
• Panier : les tirs volent pareil sur tous les appareils et les niveaux les plus durs sont plus justes.
• Remplis le verre : correction d’une erreur après le dernier verre.
</fr-FR>
```
