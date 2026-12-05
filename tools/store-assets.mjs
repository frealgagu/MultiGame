// Generates the Google Play store graphics from the built web app:
//   store/icon-512.png, store/feature-graphic-<lang>.png (1024×500)
//   and store/screenshots-<lang>/*.png (1080×1920).
// Usage: npm run build && node tools/store-assets.mjs [lang ...]
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = join(root, 'store');
const langs = process.argv.slice(2).length ? process.argv.slice(2) : ['es', 'en', 'pt', 'fr'];
const PORT = 4179;
const BASE = `http://localhost:${PORT}/`;

/** Screens captured for every language, in listing order: [file name, hash route, level]. */
const VERSION = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;

const SHOTS = [
  ['1-menu', '#/', 0],
  ['2-crossword', '#/play/crossword', 13],
  ['3-pipes', '#/play/pipes', 16],
  ['4-sudoku', '#/play/sudoku', 13],
  ['5-klondike', '#/play/klondike', 0],
  ['6-color-sort', '#/play/color-sort', 12],
  ['7-2048', '#/play/2048', 0],
  ['8-queens', '#/play/queens', 13],
];

const FEATURE = {
  es: ['MultiGame', 'Más de 35 juegos en una sola app', 'Puzles · Lógica · Palabras · Memoria · Arcade · Cartas'],
  en: ['MultiGame', 'More than 35 games in one app', 'Puzzles · Logic · Words · Memory · Arcade · Cards'],
  pt: ['MultiGame', 'Mais de 35 jogos em um só app', 'Quebra-cabeças · Lógica · Palavras · Memória · Arcade · Cartas'],
  fr: ['MultiGame', 'Plus de 35 jeux dans une seule app', 'Casse-têtes · Logique · Mots · Mémoire · Arcade · Cartes'],
};

function startServer() {
  const proc = spawn(process.execPath, [join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'pipe' });
  return new Promise((resolve, reject) => {
    proc.stdout.on('data', (d) => { if (String(d).includes(String(PORT))) resolve(proc); });
    proc.on('exit', (code) => reject(new Error(`vite preview exited with ${code}`)));
  });
}

async function screenshots(browser, lang) {
  const dir = join(store, `screenshots-${lang}`);
  mkdirSync(dir, { recursive: true });
  // 360×640 CSS pixels at 3× gives 1080×1920.
  const page = await browser.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
  for (const [name, route, level] of SHOTS) {
    await page.goto(BASE);
    await page.evaluate(({ lang, route, level, version }) => {
      localStorage.clear();
      localStorage.setItem('mg:settings', JSON.stringify({ lang, theme: 'dark', sound: false, vibration: false }));
      localStorage.setItem('mg:seenVersion', JSON.stringify(version));
      const id = route.split('/')[2];
      if (id) {
        localStorage.setItem(`mg:game:${id}:helpSeen`, 'true');
        if (level) {
          localStorage.setItem(`mg:game:${id}:level`, String(level));
          localStorage.setItem(`mg:game:${id}:unlocked`, String(level));
        }
      }
      // Some progress so the menu cards show it.
      for (const [g, n] of [['sudoku', 23], ['pipes', 14], ['crossword', 9], ['nonogram', 21], ['queens', 6]]) {
        localStorage.setItem(`mg:game:${g}:unlocked`, String(n));
      }
      localStorage.setItem('mg:game:sudoku:medals', '[19,20]');
      localStorage.setItem('mg:game:nonogram:medals', '[19]');
      localStorage.setItem('mg:game:2048:best', '5120');
    }, { lang, route, level, version: VERSION });
    await page.goto(BASE + route);
    await page.reload();
    await page.waitForTimeout(700);
    if (name === '7-2048') {
      for (const k of ['ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'ArrowLeft', 'ArrowDown']) {
        await page.keyboard.press(k);
        await page.waitForTimeout(120);
      }
      await page.waitForTimeout(400);
    }
    await page.screenshot({ path: join(dir, `${name}.png`) });
    console.log(`screenshots-${lang}/${name}.png`);
  }
  await page.close();
}

async function featureGraphic(browser, lang, icon) {
  const [title, line1, line2] = FEATURE[lang];
  const emojis = ['🧩', '🔢', '🔤', '🃏', '🧠', '🐍', '🔗', '💡', '🎯'];
  const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
    body{margin:0;width:1024px;height:500px;overflow:hidden;font-family:system-ui,'Segoe UI',Roboto,sans-serif;
      background:radial-gradient(circle at 20% 30%,#3a2f8f 0,#12121c 60%);color:#f1f1f8;display:flex;align-items:center}
    .left{flex:1;padding:0 0 0 64px;display:flex;flex-direction:column;gap:14px}
    .head{display:flex;align-items:center;gap:22px}
    .head img{width:120px;height:120px;border-radius:28px;box-shadow:0 10px 30px rgba(0,0,0,.4)}
    h1{font-size:72px;margin:0;letter-spacing:-1px}
    .l1{font-size:34px;font-weight:700}
    .l2{font-size:22px;color:#c7c2ff}
    .grid{display:grid;grid-template-columns:repeat(3,92px);gap:14px;padding-right:56px;transform:rotate(-6deg)}
    .grid span{width:92px;height:92px;border-radius:20px;background:#232336;border:2px solid #3a3a58;display:flex;align-items:center;justify-content:center;font-size:48px}
  </style></head><body>
    <div class="left"><div class="head"><img src="data:image/svg+xml;base64,${icon}"><h1>${title}</h1></div>
    <div class="l1">${line1}</div><div class="l2">${line2}</div></div>
    <div class="grid">${emojis.map((e) => `<span>${e}</span>`).join('')}</div>
  </body></html>`);
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(store, `feature-graphic-${lang}.png`) });
  console.log(`feature-graphic-${lang}.png`);
  await page.close();
}

async function appIcon(browser, icon) {
  const page = await browser.newPage({ viewport: { width: 512, height: 512 } });
  await page.setContent(`<html><body style="margin:0"><img style="width:512px;height:512px;display:block" src="data:image/svg+xml;base64,${icon}"></body></html>`);
  await page.waitForTimeout(100);
  await page.screenshot({ path: join(store, 'icon-512.png') });
  console.log('icon-512.png');
  await page.close();
}

mkdirSync(store, { recursive: true });
const icon = readFileSync(join(root, 'public', 'icon.svg')).toString('base64');
const server = await startServer();
const browser = await chromium.launch();
try {
  await appIcon(browser, icon);
  for (const lang of langs) {
    await featureGraphic(browser, lang, icon);
    await screenshots(browser, lang);
  }
} finally {
  await browser.close();
  server.kill();
}
