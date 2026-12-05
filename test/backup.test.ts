import { describe, expect, it } from 'vitest';
import { BACKUP_FORMAT, makeBackup, parseBackup } from '../src/core/backup-format';

describe('backup', () => {
  const data = { settings: '{"lang":"es"}', 'game:sudoku:unlocked': '12', 'game:2048:best': '5120' };

  it('round-trips the saved entries', () => {
    expect(parseBackup(makeBackup(data, '1.1.0'))).toEqual({ ok: true, data });
  });

  it('accepts surrounding whitespace (pasted text)', () => {
    expect(parseBackup(`\n  ${makeBackup(data, '1.1.0')}  \n`).ok).toBe(true);
  });

  it('refuses text that is not a MultiGame backup', () => {
    for (const text of ['', 'hello', '{}', '[]', 'null', '{"app":"Other","format":1,"data":{}}', '{"app":"MultiGame","format":1,"data":{"a":5}}', '{"app":"MultiGame","format":1,"data":{"a":"not json"}}']) {
      expect(parseBackup(text), text).toEqual({ ok: false, reason: 'invalid' });
    }
  });

  it('refuses a backup from a newer format', () => {
    const text = JSON.stringify({ app: 'MultiGame', format: BACKUP_FORMAT + 1, version: '9.0.0', data: {} });
    expect(parseBackup(text)).toEqual({ ok: false, reason: 'tooNew' });
  });
});
