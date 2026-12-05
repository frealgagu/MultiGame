# Instructions for Claude

- Reply to the owner in Spanish.
- Everything in the repository is in English: code, comments, documentation, test names, tools and commit messages (ending with the session's attribution lines). The only exception is player-facing text, which is translated into English, Spanish, Portuguese and French (`src/core/i18n.ts`, each game's `strings`, `src/data/words.ts`, the CHANGELOGs, the privacy pages and `store/`).
- Work on the `development` branch and push there. Merge into `main` (which publishes) only when the owner asks for it. Pull before starting and run `npm test` and `npm run build` before each push. After a publish, merge `main` back into `development`, because the workflow bot also pushes commits to `main`.
- **A push to `main` publishes** the web app, the test APK and the Google Play AAB (`.github/workflows/pages.yml`). After each publish, once the workflow has finished, give the owner:
  - the AAB link: https://frealgagu.github.io/MultiGame/multigame.aab
  - the Play Console release notes in `<en-US>`, `<es-419>`, `<pt-BR>` and `<fr-FR>` tags, 500 characters max each.
- Versions: a version with new features is bumped by hand in `package.json` and `package-lock.json`, with its entry in all four CHANGELOGs (`CHANGELOG.md`, `CHANGELOG.es.md`, `CHANGELOG.pt.md`, `CHANGELOG.fr.md`, same versions in the same order). A push without a bump gets a patch bump and a "Tweaks" entry from the workflow. The Android versionCode is major·10000 + minor·100 + patch.
- Keep the four privacy pages in `public/` (`privacidad.html` is the URL registered in Play Console) and the answers in `store/listing-es.md` in step with what the app does (data, permissions, purchases).
- Store graphics are generated with `npm run build && node tools/store-assets.mjs`; regenerate them when the screens they show change.
- New games: see "Adding a game" in the README; they need texts in all four languages (the tests check it).
