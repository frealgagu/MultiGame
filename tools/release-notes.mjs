// Release notes and version helpers shared by vite.config.ts (version.json and the in-app "What's new"),
// tools/auto-version.mjs and the tests.
//
// There is one CHANGELOG per game language, all with the same versions in the same order. Each version is a
// heading `## vX.Y.Z — Title` followed by `- ` bullets.

export const CHANGELOGS = { en: 'CHANGELOG.md', es: 'CHANGELOG.es.md', pt: 'CHANGELOG.pt.md', fr: 'CHANGELOG.fr.md' };

/** The newest `max` versions of a CHANGELOG: [{ version, title, items }]. Bold and code marks are removed. */
export function releaseNotes(changelog, max = 5) {
  const out = [];
  for (const block of changelog.split(/^## /m).slice(1)) {
    const [head, ...lines] = block.split('\n');
    const m = head.match(/^v(\d+\.\d+\.\d+)\s*[—-]\s*(.*)$/);
    if (!m) continue;
    const clean = (s) => s.replace(/\*\*|`/g, '').trim();
    const items = lines.filter((l) => l.startsWith('- ')).map((l) => clean(l.slice(2)));
    out.push({ version: m[1], title: clean(m[2]), items });
    if (out.length >= max) break;
  }
  return out;
}

/** Is version `a` newer than `b`? ('1.10.0' > '1.9.2') */
export function isNewer(a, b) {
  const pa = String(a).split('.').map(Number);
  const pb = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
  return false;
}

/** The version after `version` when only the patch changes: the patch stops at 99 (versionCode has 5 digits). */
export function nextPatch(version) {
  const [major, minor, patch] = String(version).split('.').map(Number);
  return patch < 99 ? `${major}.${minor}.${patch + 1}` : `${major}.${minor + 1}.0`;
}
