// The backup text: every saved key of the game (progress, records and settings) as JSON.
// Kept free of browser APIs so the tests can use it.

export const BACKUP_FORMAT = 1;

export interface Backup {
  app: 'MultiGame';
  format: number;
  version: string;
  date: string;
  data: Record<string, string>;
}

export type ParsedBackup = { ok: true; data: Record<string, string> } | { ok: false; reason: 'invalid' | 'tooNew' };

/** Builds the backup text from the saved entries (raw localStorage values, keyed without the prefix). */
export function makeBackup(data: Record<string, string>, version: string, date = new Date()): string {
  const backup: Backup = { app: 'MultiGame', format: BACKUP_FORMAT, version, date: date.toISOString(), data };
  return JSON.stringify(backup);
}

/** Reads a backup text; refuses anything that is not a MultiGame backup, or one from a newer format. */
export function parseBackup(text: string): ParsedBackup {
  let value: any;
  try {
    value = JSON.parse(text.trim());
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (!value || value.app !== 'MultiGame' || typeof value.data !== 'object' || value.data === null) return { ok: false, reason: 'invalid' };
  if (typeof value.format !== 'number' || value.format > BACKUP_FORMAT) return { ok: false, reason: 'tooNew' };
  const data: Record<string, string> = {};
  for (const [k, v] of Object.entries(value.data)) {
    if (typeof v !== 'string') return { ok: false, reason: 'invalid' };
    // Every value is JSON (see storage.ts): skip anything that is not.
    try { JSON.parse(v); } catch { return { ok: false, reason: 'invalid' }; }
    data[k] = v;
  }
  return { ok: true, data };
}
