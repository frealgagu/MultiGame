import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { CHANGELOGS, releaseNotes } from './tools/release-notes.mjs';

const read = (file: string) => readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
const pkg = JSON.parse(read('package.json'));

/** Release notes of the latest versions, per game language, from the CHANGELOGs. */
const notesByLang = Object.fromEntries(Object.entries(CHANGELOGS).map(([lang, file]) => [lang, releaseNotes(read(file))]));

/**
 * version.json: the published version and its release notes. The test APK fetches it to offer new versions
 * (src/core/update.ts) and the publish workflow reads it to bump the version (tools/auto-version.mjs).
 */
const versionFile = (): Plugin => ({
  name: 'multigame-version',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version, notesByLang }) });
  },
});

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __RELEASE_NOTES__: JSON.stringify(notesByLang),
    // PLAY_STORE=1: the Google Play build. It is updated by the store (no APK update check) and offers tips.
    __PLAY_STORE__: JSON.stringify(process.env.PLAY_STORE === '1'),
  },
  plugins: [versionFile()],
  build: { outDir: 'dist', target: 'es2020' },
  test: { include: ['test/**/*.test.ts'], environment: 'node' },
} as any);
