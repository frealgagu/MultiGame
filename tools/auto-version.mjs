// Automatic version bump for the publish workflow (.github/workflows/pages.yml).
//   node tools/auto-version.mjs <published version>
// When package.json still has the version that is already published (a commit that did not bump it), bumps the
// patch in package.json and package-lock.json and adds a "Tweaks" entry to every CHANGELOG, so the web, the APK
// update check and Google Play all see a new version. A version bumped by hand (with its own CHANGELOG entries) is
// left as is. Prints the new version, or nothing when there was nothing to do.
import { readFileSync, writeFileSync } from 'node:fs';
import { CHANGELOGS, isNewer, nextPatch } from './release-notes.mjs';

const root = new URL('../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const write = (f, s) => writeFileSync(new URL(f, root), s);

const published = (process.argv[2] ?? '').trim();
const current = JSON.parse(read('package.json')).version;

// Nothing published yet (or the site could not be read), or this commit already carries a newer version.
if (!/^\d+\.\d+\.\d+$/.test(published) || isNewer(current, published)) process.exit(0);

const next = nextPatch(published);
write('package.json', read('package.json').replace(/"version": "[^"]+"/, `"version": "${next}"`));
const lock = JSON.parse(read('package-lock.json'));
lock.version = next;
if (lock.packages?.['']) lock.packages[''].version = next;
write('package-lock.json', `${JSON.stringify(lock, null, 2)}\n`);

const TWEAKS = {
  en: ['Tweaks', 'Tweaks and improvements.'],
  es: ['Ajustes', 'Ajustes y mejoras.'],
  pt: ['Ajustes', 'Ajustes e melhorias.'],
  fr: ['Ajustements', 'Ajustements et améliorations.'],
};
for (const [lang, file] of Object.entries(CHANGELOGS)) {
  const changelog = read(file);
  const entry = `## v${next} — ${TWEAKS[lang][0]}\n- ${TWEAKS[lang][1]}\n\n`;
  const at = changelog.indexOf('## v');
  write(file, at < 0 ? `${changelog}\n${entry}` : changelog.slice(0, at) + entry + changelog.slice(at));
}

console.log(next);
