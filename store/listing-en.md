# Google Play listing — English (en-US)

Translation for Play Console (*Main store listing → Manage translations → English (United States)*). The policy answers and the rest of the setup are in `store/listing-es.md`.

## App details

**App name** (max 30 characters):

```
MultiGame
```

**Short description** (max 80 characters, this one has 65):

```
36 logic, word, number, memory, arcade and card games in one app.
```

**Full description** (max 4000 characters, this one has 1291):

```
Lots of games to train your brain, all in one app, with no ads and no internet needed.

🔤 WORDS
Hangman and mini crosswords with simple clues.

🔗 CONNECT AND PATHS
Connect the dots, one stroke, pipes, bridges, mazes and circuits.

🔢 NUMBERS AND LOGIC
Sudoku, 2048, target sum, nonograms, minesweeper, make 24, quick math, lights out, queens and binary.

🧩 PUZZLES
Block fit, unblock the car, sliding puzzle, color sort, tangram and box pushing.

🧠 MEMORY AND FOCUS
Matching pairs, spot the difference, the Stroop effect, grid memory and odd one out.

🕹️ ARCADE
Snake, brick breaker, tap rush, stacking blocks and jump.

🃏 CARDS
Classic solitaire and FreeCell.

⭐ ENDLESS LEVELS
The logic games have levels that are generated on their own, in cycles of easy, medium, hard and extreme that get harder as you go. Beat the extreme ones to win 🏅 medals. The arcade games keep your best score, and your statistics show how you are doing.

✨ MADE WITH CARE
• Works offline.
• No ads and no personal data collected.
• If you like it, you can buy a coffee for the person who makes it (optional, with no advantage in the game).
• Your progress is saved only on your device.
• Light and dark theme, optional sound and vibration.
• In English, Spanish, Portuguese and French.
• Fit for the whole family.
```

## Graphics

| Asset | File | Size |
|---|---|---|
| App icon | `store/icon-512.png` (the same for every language) | 512 × 512 |
| Feature graphic | `store/feature-graphic-en.png` | 1024 × 500 |
| Phone screenshots (2 to 8) | `store/screenshots-en/1-menu.png` … `8-queens.png` | 1080 × 1920 |

Suggested order: `1-menu`, `2-crossword`, `3-pipes`, `4-sudoku`, `5-klondike`, `6-color-sort`, `7-2048` and `8-queens`. They are regenerated with `npm run build && node tools/store-assets.mjs en`.

## In-app products (translation of each product's name and description)

| ID | Name | Description |
|---|---|---|
| `coffee` | A coffee | Buy a coffee for the person who makes the game. It gives nothing inside the game. Thank you! |
| `arepa` | An arepa | Buy an arepa for the person who makes the game. It gives nothing inside the game. Thank you! |
| `lunch` | A lunch | Buy lunch for the person who makes the game. It gives nothing inside the game. Thank you! |

## Release notes (v1.2.0)

```
<en-US>
• Levels in cycles of ten: easy, medium, hard and extreme. Each cycle is a little harder.
• Beat an extreme level to win a 🏅 medal.
• 📊 Statistics: your level in each game, medals, games played and time played.
• Games are saved every few seconds: if the app closes suddenly, you continue where you were.
</en-US>
```
