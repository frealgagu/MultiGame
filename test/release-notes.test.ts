import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHANGELOGS, isNewer, nextPatch, releaseNotes } from '../tools/release-notes.mjs';

const read = (file: string) => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

describe('release notes', () => {
  it('parses versions, titles and items', () => {
    const notes = releaseNotes('# Changelog\n\n## v1.2.0 — Big one\n- **New** thing\n- `Code` fix\n  - nested\n\n## v1.1.0 - Small\n- Tweak\n');
    expect(notes).toEqual([
      { version: '1.2.0', title: 'Big one', items: ['New thing', 'Code fix'] },
      { version: '1.1.0', title: 'Small', items: ['Tweak'] },
    ]);
  });

  it('compares versions numerically', () => {
    expect(isNewer('1.10.0', '1.9.9')).toBe(true);
    expect(isNewer('1.0.0', '1.0.0')).toBe(false);
    expect(isNewer('0.9.0', '1.0.0')).toBe(false);
  });

  it('bumps the patch up to 99', () => {
    expect(nextPatch('1.2.3')).toBe('1.2.4');
    expect(nextPatch('1.2.99')).toBe('1.3.0');
  });

  it('every CHANGELOG lists the same versions, starting with the package version', () => {
    const version = JSON.parse(read('package.json')).version;
    const lists = Object.values(CHANGELOGS).map((file) => releaseNotes(read(file), 100).map((n) => n.version));
    for (const list of lists) {
      expect(list[0]).toBe(version);
      expect(list).toEqual(lists[0]);
    }
    for (const file of Object.values(CHANGELOGS)) {
      for (const note of releaseNotes(read(file), 100)) {
        expect(note.title, `${file} v${note.version}`).not.toBe('');
        expect(note.items.length, `${file} v${note.version}`).toBeGreaterThan(0);
      }
    }
  });
});
