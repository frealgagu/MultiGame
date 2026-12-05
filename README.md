# MultiGame

A collection of casual games (puzzles, logic, words, memory, arcade and cards) in a single app for the **web** and **Android**.

- 36 games in 7 categories, all generated procedurally: puzzle games have endless numbered levels, and every level is always the same puzzle (seeded generation).
- Available in **English, Spanish, French and Portuguese**. The language is taken from the browser or phone settings and can be changed in *Settings*.
- Works offline. Progress, records and settings are stored locally on the device.
- Dark and light themes, sound effects and vibration (both can be turned off).

## Games

| Category | Games |
| --- | --- |
| Words | Hangman, Mini Crossword |
| Connect & paths | Dot Connect, One Stroke, Pipes, Bridges, Maze, Circuit |
| Numbers & logic | Sudoku, 2048, Target Sum, Nonogram, Minesweeper, Make 24, Quick Math, Lights Out, Queens, Binary |
| Puzzles | Block Fit, Unblock, Sliding Puzzle, Color Sort, Tangram, Box Pusher |
| Memory & focus | Pairs, Spot the Difference, Color Clash, Grid Memory, Odd One Out |
| Arcade | Snake, Brick Breaker, Tap Rush, Stack, Sky Jump |
| Cards | Solitaire (Klondike), FreeCell |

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

### Versions

The version lives only in `package.json`. The Android `versionName` is that version and the `versionCode` is `major * 10000 + minor * 100 + patch` (1.2.3 → 10203). Google Play needs a higher `versionCode` on every upload, so bump the version before publishing a new AAB. The version is shown in *Settings* and in *About*.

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

The hardware back button returns to the menu and exits the app from the menu.

## Project structure

```
src/
  main.ts            entry point (also wires the Android back button)
  core/              app shell: menu, settings, game screen, i18n, storage, sounds, RNG
  data/words.ts      word lists and clues for the word games, per language
  games/             one module per game, plus shared helpers
    index.ts         game registry (the menu is built from it)
  styles/main.css    all styles
android/             native Android project generated by Capacitor
public/              static files (icon, web manifest, privacy policy pages)
store/               Google Play listings and graphics
tools/               scripts (store graphics generator)
```

## Adding a game

1. Create `src/games/my-game.ts` exporting a `GameDef` (see `src/core/types.ts`):
   - `id`, `icon` (an emoji), `category` and `mode` (`'levels'` for numbered puzzles, `'score'` for rounds with a best score).
   - `strings` for `en`, `es`, `fr` and `pt`, each with at least `name`, `desc` and `help`.
   - `start(ctx)`, which renders the game into `ctx.root`.
2. Add it to the list in `src/games/index.ts`.

The `GameContext` passed to `start` provides everything a game needs: the seeded random generator (`ctx.rng`), the current level, translations (`ctx.t`), the info line and toolbar, sounds, timers and loops that are cleaned up automatically, swipe and arrow-key input, and the end-of-game helpers: `ctx.win()` for level games and `ctx.gameOver({ score })` for score games.

## Translations

Shared texts live in `src/core/i18n.ts`; each game keeps its own texts in its `strings` field. To add a language, add it to `LANGS` in `src/core/types.ts` and provide the texts in `i18n.ts`, in every game and in `src/data/words.ts`.
