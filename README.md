# MultiGame

A collection of casual games (puzzles, logic, words, memory, arcade, cards and board games) in a single app for the **web** and **Android**.

- 106 games in 8 categories, all generated procedurally: puzzle games have endless numbered levels, and every level is always the same puzzle (seeded generation).
- Available in **English, Spanish, French and Portuguese**. The language is taken from the browser or phone settings and can be changed in *Settings*.
- Works offline. Progress, records and settings are stored locally on the device.
- Dark and light themes, sound effects and vibration (both can be turned off).
- Levels come in cycles of ten after a ten-level introduction: easy, medium, hard and extreme, each cycle a little harder up to level 51 (`src/core/difficulty.ts`). Beating an extreme level wins a medal.
- Leaving a game pauses it until you come back; real-time games wait for a tap to start or continue. Puzzles, cards and 2048-style games are also saved every few seconds, so they survive the app being closed.
- Favorites (the ☆ on each game) shown first in the menu and under their own filter.
- Statistics screen (level, medals, games played, time played) with achievements worked out from that progress (`src/core/achievements.ts`), hints (💡) in the logic puzzles, and developer options (tap the version line in *Settings* 7 times) with a level picker.
- Progress backup (file or text), release notes in the app (*What's new*), and an optional tip (*Buy me a coffee*) in the Google Play app.
- The website works offline and can be installed as an app (service worker and web manifest).

## Games

| Category | Games |
| --- | --- |
| Words | Hangman, Mini Crossword, Word Search, Guess the Word, Scrambled Words, Word Wheel, Letter Bee, Word Ladder, Letter Grid |
| Connect & paths | Dot Connect, One Stroke, Pipes, Bridges, Maze, Circuit, Untangle |
| Numbers & logic | Sudoku, 2048, Target Sum, Nonogram, Minesweeper, Make 24, Quick Math, Lights Out, Queens, Binary, Kakuro, Calcudoku, Skyscrapers, Hitori, Futoshiki, Killer Sudoku, Star Battle, Loop, Cat Rooms, Light Up, Battleships, Number Drop, Dice Merge |
| Puzzles | Block Fit, Unblock, Sliding Puzzle, Color Sort, Tangram, Box Pusher, Tents & Trees, Ice Slide, Jigsaw, Tower of Hanoi, Car Escape, Yarn Sort, Parking Sort, Color Gates, Triple Tiles, Mahjong Solitaire, Nuts and Bolts, Match 3, Paint Maze, Dig the Water, Candy Drop, Pull the Pins, Draw the Line, Hexa Stacks, River Crossing, Arrows Out, Unscrew, Flood It, Paint by Numbers, Exact Cut |
| Memory & focus | Pairs, Spot the Difference, Color Clash, Grid Memory, Odd One Out, Simon, Mental Chain, Chimp Test |
| Arcade | Snake, Brick Breaker, Tap Rush, Stack, Sky Jump, Meteor Dodge, Balloon Flight, Falling Blocks, Pinball, Bubble Shooter, Fruit Merge, Fruit Slice, Asteroids, Merge Army, Knife Throw, Mini Golf, Hungry Hole, Basketball, Spiral Tower, Fill the Glass |
| Cards | Solitaire (Klondike), FreeCell, Pyramid, Spider |
| Board games | Reversi, Four in a Row, Checkers, Dominoes, Snakes and Ladders (against the phone) |

## Tech stack

- [TypeScript](https://www.typescriptlang.org/) with no UI framework: each game renders with the DOM, SVG or a canvas.
- [Vite](https://vitejs.dev/) for development and bundling.
- [Capacitor](https://capacitorjs.com/) to package the web app as a native Android app.

## Getting started

Requirements: Node.js 20 or later.

```bash
npm install
npm run dev        # development server at http://localhost:5173
npm run build      # type-check and build into dist/
npm run preview    # serve the production build
```

## Publishing

The workflow in `.github/workflows/pages.yml` runs on every push to `main`. It builds the web app and the Android app and publishes everything to GitHub Pages:

| What | URL |
| --- | --- |
| Web app | https://frealgagu.github.io/MultiGame/ |
| Android APK (to install directly on a phone) | https://frealgagu.github.io/MultiGame/multigame.apk |
| Android App Bundle for Google Play | https://frealgagu.github.io/MultiGame/multigame.aab |
| Privacy policy | https://frealgagu.github.io/MultiGame/privacidad.html (also `privacy.html`, `privacidade.html`, `confidentialite.html`) |

One-time setup: in the repository, open *Settings > Pages* and set *Source* to **GitHub Actions**.

### Signing keys (repository secrets)

Add them in *Settings > Secrets and variables > Actions*:

| Secret | Used for |
| --- | --- |
| `PLAY_UPLOAD_KEYSTORE_BASE64` | The Google Play upload keystore, encoded with `base64 -w0 upload.jks`. Without it the AAB is not built. |
| `PLAY_UPLOAD_KEYSTORE_PASSWORD` | Password of that keystore. |
| `PLAY_UPLOAD_KEY_ALIAS` | Alias of the upload key. |
| `PLAY_UPLOAD_KEY_PASSWORD` | Password of the upload key. |
| `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` | Optional: the key that signs the test APK. Without them it is signed with `android/app/multigame-pruebas.keystore`, committed on purpose so every APK has the same signature and installs over the previous one. |

### Versions and release notes

The version lives only in `package.json`. The Android `versionName` is that version and the `versionCode` is `major * 10000 + minor * 100 + patch` (1.2.3 → 10203), so the patch stops at 99.

- A version with new features is bumped by hand in `package.json` (and `package-lock.json`), with its entry in each CHANGELOG: `CHANGELOG.md` (English), `CHANGELOG.es.md`, `CHANGELOG.pt.md` and `CHANGELOG.fr.md`, all with the same versions in the same order (`## vX.Y.Z — Title` and `- ` items).
- When a push does not bump the version, the workflow's `prepare` job bumps the patch, adds a "Tweaks" entry to every CHANGELOG and commits it to `main` (`tools/auto-version.mjs`), so every publish is a new version. Pull after pushing.
- The build publishes `version.json` (version and the latest release notes per language). The game shows the notes in *Settings → What's new*, and once after an update. The test APK reads `version.json` on launch to offer the new APK; the Google Play build (`PLAY_STORE=1`) relies on the store instead.

### Tips

*Buy me a coffee* only appears in the Google Play build (`PLAY_STORE=1`, the AAB), where it uses Google Play Billing with the consumable one-time products `coffee`, `arepa` and `lunch` (create them in Play Console, see `store/listing-es.md`). On the web it appears only once `KOFI_URL` is set in `src/core/tip.ts`; the test APK never shows it.

### Google Play

Everything Play Console asks for is in `store/`:

- `listing-es.md` (default language, es-419) with the app details, the answers for *App content* (ads, content rating, target audience, data safety) and the steps to upload a release; `listing-en.md`, `listing-pt.md` and `listing-fr.md` with the translations.
- `icon-512.png`, `feature-graphic-<lang>.png` (1024 × 500) and `screenshots-<lang>/` (1080 × 1920).

The graphics are generated from the app itself: `npm run build && node tools/store-assets.mjs [lang ...]` (it needs Playwright with Chromium).

## Android

Requirements: Android Studio (or the Android SDK) and JDK 21.

```bash
npm run android:sync   # build the web app and copy it into android/
npm run android:open   # open the project in Android Studio
npm run android:apk    # build a test APK into android/app/build/outputs/apk/debug/
```

To build the Google Play bundle locally, set `MULTIGAME_UPLOAD_KEYSTORE`, `MULTIGAME_UPLOAD_KEYSTORE_PASSWORD`, `MULTIGAME_UPLOAD_KEY_ALIAS` and `MULTIGAME_UPLOAD_KEY_PASSWORD`, then run `cd android && ./gradlew bundleRelease`.

The hardware back button closes dialogs and returns to the menu; on the menu it sends the app to the background.

## Tests

```bash
npm test           # Vitest: translations, backups, release notes, seeded generator, no early repeats
npm run test:levels  # long check that River Crossing levels can be solved and do not come back within 30 levels (LEVELS=1000 by default)
npm run test:repeats # long check that word games (100,000 levels) and Binary (10,000) do not repeat within 30 levels
```

The publish workflow runs them before building.

## Project structure

```
src/
  main.ts            entry point (Android back button, update check, service worker)
  core/              app shell: menu, settings, game screen, i18n, storage, sounds, RNG,
                     backup, tips, APK update check
  data/words.ts      word lists and clues for the word games, per language (more in data/words-more/)
  games/             one module per game, plus shared helpers
    index.ts         game registry (the menu is built from it)
  styles/main.css    all styles
android/             native Android project generated by Capacitor
public/              static files (icon, web manifest, privacy policy pages)
store/               Google Play listings and graphics
tools/               store graphics generator, release notes and automatic version bump
test/                unit tests (Vitest)
```

## Adding a game

1. Create `src/games/my-game.ts` exporting a `GameDef` (see `src/core/types.ts`):
   - `id`, `icon` (an emoji), `category` and `mode` (`'levels'` for numbered puzzles, `'score'` for rounds with a best score).
   - `strings` for `en`, `es`, `fr` and `pt`, each with at least `name`, `desc` and `help`.
   - `start(ctx)`, which renders the game into `ctx.root`.
   - Optionally `generator`, a number to raise when a change makes the same level number build a different puzzle, so rounds saved with the old one are dropped.
2. Add it to the list in `src/games/index.ts`.

The `GameContext` passed to `start` provides everything a game needs: the seeded random generator (`ctx.rng`), the current level and its difficulty (`ctx.difficulty`, `ctx.scale(min, max)` to size the puzzle), saving and restoring an interrupted round (`ctx.autosave(snapshot)`, `ctx.saved()`), translations (`ctx.t`), the info line and toolbar, sounds, timers and loops that are cleaned up automatically, swipe and arrow-key input, and the end-of-game helpers: `ctx.win()` for level games and `ctx.gameOver({ score })` for score games.

So that levels do not repeat too soon, games that pick from a fixed list (words, a catalog of small puzzles) walk it in a shuffled order with `occurrence` from `src/core/sequence.ts`, and `test/no-repeats.test.ts` checks it.

## Translations

Shared texts live in `src/core/i18n.ts`; each game keeps its own texts in its `strings` field. To add a language, add it to `LANGS` in `src/core/types.ts` and provide the texts in `i18n.ts`, in every game and in `src/data/words.ts` and `src/data/words-more/`.

## License

[MIT](LICENSE).
