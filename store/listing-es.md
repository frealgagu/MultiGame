# Google Play listing — Latin American Spanish (es-419)

Texts and images for Play Console (*Grow users → Store presence → Main store listing*). Default language: Spanish (Latin America), es-419. Add the other languages as translations in the same page.

## App details

**App name** (max 30 characters):

```
MultiGame
```

**Short description** (max 80 characters, this one has 76):

```
36 juegos de lógica, palabras, números, memoria, arcade y cartas en una app.
```

**Full description** (max 4000 characters, this one has 1146):

```
Un montón de juegos para entrenar la mente, todos en una sola app, sin publicidad y sin internet.

🔤 PALABRAS
Ahorcado y minicrucigramas con pistas sencillas.

🔗 CONEXIÓN Y CAMINOS
Une los puntos, un solo trazo, tuberías, puentes, laberintos y circuitos.

🔢 NÚMEROS Y LÓGICA
Sudoku, 2048, suma objetivo, nonogramas, buscaminas, haz 24, cálculo rápido, apaga las luces, reinas y binario.

🧩 PUZLES
Encaja bloques, desbloquea el carro, puzle deslizante, ordena colores, tangram y empuja cajas.

🧠 MEMORIA Y ATENCIÓN
Parejas, encuentra la diferencia, efecto Stroop, memoria de cuadrícula y el diferente.

🕹️ ARCADE
Serpiente, rompe ladrillos, toques rápidos, apila bloques y salta.

🃏 CARTAS
Solitario clásico y FreeCell.

⭐ NIVELES SIN FIN
Los juegos de lógica tienen niveles que se generan solos y se van poniendo más difíciles. Los de arcade guardan tu mejor marca.

✨ HECHO CON CARIÑO
• Funciona sin internet.
• Sin publicidad, sin compras y sin recoger datos personales.
• Tu progreso se guarda solo en tu dispositivo.
• Tema claro y oscuro, sonido y vibración opcionales.
• En español, inglés, portugués y francés.
• Apto para toda la familia.
```

## Graphics

| Asset | File | Size |
|---|---|---|
| App icon | `store/icon-512.png` | 512 × 512 |
| Feature graphic | `store/feature-graphic-es.png` | 1024 × 500 |
| Phone screenshots (2 to 8) | `store/screenshots-es/1-menu.png` … `8-queens.png` | 1080 × 1920 |

Suggested order: `1-menu`, `2-crossword`, `3-pipes`, `4-sudoku`, `5-klondike`, `6-color-sort`, `7-2048` and `8-queens`. They are regenerated with `npm run build && node tools/store-assets.mjs es`.

The listings in other languages (texts, screenshots and feature graphic) are in `store/listing-en.md` (English), `store/listing-pt.md` (Brazilian Portuguese) and `store/listing-fr.md` (French).

## Create the app (*All apps → Create app*)

- **App name:** MultiGame. **Default language:** Spanish (Latin America) – es-419.
- **App or game:** Game. **Free or paid:** Free.
- **Package name:** `com.frealgagu.multigame` (it is set by the first AAB you upload and can never change).
- Accept the Developer Program Policies and the US export laws declarations.

## Category and contact

- **Type:** Game. **Category:** Puzzle. Suggested tags: «Brain games», «Logic», «Word», «Casual», «Card» (whichever the console offers).
- **Contact email:** frealgagu@gmail.com
- **Website:** https://frealgagu.github.io/MultiGame/
- **Privacy policy:** https://frealgagu.github.io/MultiGame/privacidad.html (Play Console takes one URL for the whole app; the page links to its English, Portuguese and French versions).

## App content (*Policy and programs → App content*)

- **Privacy policy:** the URL above.
- **Ads:** No, the app contains no ads.
- **App access:** All functionality is available without special access (there are no accounts or sign-in).
- **Content rating** (IARC questionnaire): category *Game* (puzzle / casual).
  - Violence, fear, sexuality, crude language, drugs, alcohol and tobacco, gambling: **No**. The card games (solitaire, FreeCell) have no betting, money or prizes.
  - User interaction, location sharing, user-generated content, purchases of digital goods: **No**.
  - Expected result: for all ages (PEGI 3 / ESRB Everyone).
- **Target audience:** 6–8, 9–12, 13–15, 16–17 and 18+. The Families policy applies, and the game meets it: it has no ads, no purchases and collects no data.
  - «Could the listing unintentionally appeal to children?»: does not apply, because children are part of the audience.
- **Data safety:**
  - Does it collect or share user data? **No.**
  - Progress and preferences are saved only on the device (local storage of the web view).
  - Encryption in transit: does not apply, because it sends no data.
  - Data deletion request: does not apply, because there is no data on servers. Uninstalling the app or using «Borrar progreso» in Settings deletes everything.
- **Government app, financial features, health, news:** No.
- **Permissions:** internet only (added by default by Capacitor; the app sends nothing).

## Upload a release

1. Bump `version` in `package.json` (each upload needs a higher `versionCode`, computed as major·10000 + minor·100 + patch) and push to `main`.
2. The *Deploy to GitHub Pages* workflow builds and signs the bundle with the upload key and publishes it at https://frealgagu.github.io/MultiGame/multigame.aab (it needs the `PLAY_UPLOAD_*` secrets, see the README).
3. In Play Console: *Test and release → Production* (or *Internal testing* first) → *Create new release* → upload the AAB, paste the release notes below and roll it out.
4. The first time, let Google Play manage the app signing key (*Play App Signing*); the key in the secrets is only the upload key.

## Release notes (v1.0.0)

```
<es-419>
• ¡Primera versión de MultiGame!
• 36 juegos: palabras, caminos, números y lógica, puzles, memoria, arcade y cartas.
• Niveles sin fin que se van poniendo más difíciles.
• Sin publicidad, sin compras y sin internet.
• En español, inglés, portugués y francés.
</es-419>
```
