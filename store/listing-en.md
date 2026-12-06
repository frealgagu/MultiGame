# Google Play listing — English (en-US)

Translation for Play Console (*Main store listing → Manage translations → English (United States)*). The policy answers and the rest of the setup are in `store/listing-es.md`.

## App details

**App name** (max 30 characters):

```
MultiGame
```

**Short description** (max 80 characters, this one has 64):

```
95 logic, word, memory, arcade, card and board games in one app.
```

**Full description** (max 4000 characters, this one has 2140):

```
Lots of games to train your brain, all in one app, with no ads and no internet needed.

🔤 WORDS
Hangman, mini crosswords, word search, guess the word, scrambled words, word wheel, letter bee, word ladder and letter grid.

🔗 CONNECT AND PATHS
Connect the dots, one stroke, pipes, bridges, mazes, circuits and untangle.

🔢 NUMBERS AND LOGIC
Sudoku, 2048, target sum, nonograms, minesweeper, make 24, quick math, lights out, queens, binary, kakuro, calcudoku, skyscrapers, hitori, futoshiki, killer sudoku, star battle, loop, cat rooms, light up, battleships and number drop.

🧩 PUZZLES
Block fit, unblock the car, sliding puzzle, color sort, tangram, box pushing, tents and trees, ice slide, jigsaw, Tower of Hanoi, car escape, yarn sort, parking sort, color gates, triple tiles, mahjong, nuts and bolts, match 3, paint maze, dig the water, candy drop, pull the pins, draw the line, hexa stacks and river crossing.

🧠 MEMORY AND FOCUS
Matching pairs, spot the difference, the Stroop effect, grid memory, odd one out, Simon, mental chain and the chimp test.

🕹️ ARCADE
Snake, brick breaker, tap rush, stacking blocks, jump, meteor dodge, balloon flight, falling blocks, pinball, bubble shooter, fruit merge, fruit slice, asteroids, merge army, knife throw and mini golf.

🃏 CARDS
Classic solitaire, FreeCell, pyramid and Spider.

♟️ BOARD GAMES
Reversi, four in a row, checkers and dominoes against the phone, with difficulty levels.

⭐ ENDLESS LEVELS
The logic games have levels that are generated on their own, in cycles of easy, medium, hard and extreme that get harder as you go. Beat the extreme ones to win 🏅 medals. The arcade games keep your best score. Your statistics show how you are doing and unlock 🏆 achievements, and the logic games have 💡 hints in case you get stuck.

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

## Release notes (v1.6.0)

```
<en-US>
Fresh levels ✨
• More than 650 words per language in the word games, with six new categories: the body, clothes, sports, transport, school and the city.
• Hangman, Guess the Word and Scrambled Words no longer repeat a word until they have shown all the others.
• River Crossing: the first levels are all different and go from easy to harder, and a level never comes back within 30 levels.
• Binary: fixed some big boards that came out empty.
</en-US>
```
