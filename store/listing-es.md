# Google Play listing — Latin American Spanish (es-419)

Texts and images for Play Console (*Grow users → Store presence → Main store listing*). Default language: Spanish (Latin America), es-419. Add the other languages as translations in the same page.

## App details

**App name** (max 30 characters):

```
MultiGame
```

**Short description** (max 80 characters, this one has 76):

```
58 juegos de lógica, palabras, números, memoria, arcade y cartas en una app.
```

**Full description** (max 4000 characters, this one has 1661):

```
Un montón de juegos para entrenar la mente, todos en una sola app, sin publicidad y sin internet.

🔤 PALABRAS
Ahorcado, minicrucigramas, sopa de letras, adivina la palabra, letras revueltas y rueda de letras.

🔗 CONEXIÓN Y CAMINOS
Une los puntos, un solo trazo, tuberías, puentes, laberintos y circuitos.

🔢 NÚMEROS Y LÓGICA
Sudoku, 2048, suma objetivo, nonogramas, buscaminas, haz 24, cálculo rápido, apaga las luces, reinas, binario, kakuro, calcudoku, rascacielos e hitori.

🧩 PUZLES
Encaja bloques, desbloquea el carro, puzle deslizante, ordena colores, tangram, empuja cajas, tiendas y árboles, hielo resbaladizo, rompecabezas, torres de Hanói, salida de carros, ovillos y parqueadero de colores.

🧠 MEMORIA Y ATENCIÓN
Parejas, encuentra la diferencia, efecto Stroop, memoria de cuadrícula, el diferente, Simón y cadena mental.

🕹️ ARCADE
Serpiente, rompe ladrillos, toques rápidos, apila bloques, salta, lluvia de meteoritos, vuelo en globo y bloques que caen.

🃏 CARTAS
Solitario clásico, FreeCell, pirámide y Spider.

⭐ NIVELES SIN FIN
Los juegos de lógica tienen niveles que se generan solos, en ciclos de fácil, medio, difícil y extremo que se van poniendo más difíciles. Supera los extremos para ganar medallas 🏅. Los de arcade guardan tu mejor marca, y tus estadísticas muestran cómo vas.

✨ HECHO CON CARIÑO
• Funciona sin internet.
• Sin publicidad y sin recoger datos personales.
• Si te gusta, puedes invitar un café a quien lo hace (opcional y sin ventajas en el juego).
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
  - Purchases of digital goods: **Yes** (the optional tips). Loot boxes or other chance-based purchases: **No**. Trading items between players: **No**. Cash rewards or NFTs: **No**.
  - User interaction, location sharing, user-generated content, Nazi symbols, terrorism, crime techniques: **No**.
  - Expected result: for all ages (PEGI 3 / ESRB Everyone), with the «In-app purchases» notice.
- **Target audience:** 13–15, 16–17 and 18+ (not children: the tips have no adult gate, so the Families policy must not apply).
  - «Could the listing unintentionally appeal to children?»: **No**. They are logic, word, number and card games for a general audience.
- **Data safety:**
  - Does it collect or share user data? **No.**
  - Progress and preferences are saved only on the device (local storage of the web view). A backup is a file or text that the player keeps; the game sends it nowhere.
  - Tips are processed by Google Play: the app only receives the confirmation on the phone, and neither stores nor sends it.
  - Account creation: the app does not allow users to create an account.
  - Encryption in transit: does not apply, because it sends no data.
  - Data deletion request: does not apply, because there is no data on servers. Uninstalling the app or using «Borrar progreso» in Settings deletes everything.
- **Advertising ID:** No.
- **Government app, financial features, health, news:** No.
- **Permissions:** internet and network state, and Google Play billing (added by the billing library). No camera, microphone, location, contacts or storage.

## In-app products (*Monetize with Play → Products → One-time products*)

Create them with these exact IDs, as consumable one-time products (the app consumes them, so they can be bought again). They need the payments profile set up in Play Console.

| ID | Name | Description | Price |
|---|---|---|---|
| `coffee` | Un café | Invita un café a quien hace el juego. No da nada dentro del juego. ¡Gracias! | US$0.99 |
| `arepa` | Una arepa | Invita una arepa a quien hace el juego. No da nada dentro del juego. ¡Gracias! | US$2.99 |
| `lunch` | Un almuerzo | Invita un almuerzo a quien hace el juego. No da nada dentro del juego. ¡Gracias! | US$4.99 |

The translations of the names and descriptions are in the other listings.

## Upload a release

1. Push to `main`. Each upload needs a higher `versionCode` (major·10000 + minor·100 + patch): a version with new features is bumped by hand in `package.json` with its entry in every CHANGELOG; otherwise the workflow bumps the patch by itself.
2. The *Publish the web and the Android app* workflow builds and signs the bundle with the upload key and publishes it at https://frealgagu.github.io/MultiGame/multigame.aab (it needs the `PLAY_UPLOAD_*` secrets, see the README).
3. In Play Console: *Test and release → Production* (or *Internal testing* first) → *Create new release* → upload the AAB, paste the release notes below and roll it out.
4. The first time, let Google Play manage the app signing key (*Play App Signing*); the key in the secrets is only the upload key.

## Release notes (v1.3.0)

```
<es-419>
• 22 juegos nuevos: rueda de letras, sopa de letras, adivina la palabra, letras revueltas, kakuro, calcudoku, rascacielos, hitori, torres de Hanói, salida de carros, ovillos, parqueadero de colores, tiendas y árboles, hielo resbaladizo, rompecabezas, Simón, cadena mental, pirámide, Spider, bloques que caen, lluvia de meteoritos y vuelo en globo.
• Todos con niveles por dificultad, medallas y guardado automático.
</es-419>
```
