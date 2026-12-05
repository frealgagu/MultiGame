// Backup of the progress: saved as a file (web: download; app: the share sheet, to Drive, Files, WhatsApp…,
// with no storage permission) or copied as text, and restored from a file or pasted text.
import { makeBackup, parseBackup, type ParsedBackup } from './backup-format';
import { isNative } from './native';
import { allEntries, replaceAll } from './storage';

export const backupName = (): string => `multigame-${new Date().toISOString().slice(0, 10)}.txt`;

export const exportBackup = (): string => makeBackup(allEntries(), __APP_VERSION__);

/** Restores a backup text. On success every saved key is replaced (the caller reloads the app). */
export function importBackup(text: string): ParsedBackup {
  const parsed = parseBackup(text);
  if (parsed.ok) replaceAll(parsed.data);
  return parsed;
}

/** Saves the backup as a file: 'shared' (app), 'downloaded' (web) or 'cancelled' (share sheet dismissed). */
export async function saveBackupFile(text: string): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const name = backupName();
  if (isNative()) {
    // Keep the imported modules, never a plugin object in a promise: Capacitor plugin proxies answer to `then`.
    const fs = await import('@capacitor/filesystem');
    const share = await import('@capacitor/share');
    const { uri } = await fs.Filesystem.writeFile({ path: name, data: text, directory: fs.Directory.Cache, encoding: fs.Encoding.UTF8 });
    try {
      await share.Share.share({ title: name, files: [uri] });
    } catch (err: any) {
      if (/cancel/i.test(String(err?.message ?? err))) return 'cancelled';
      throw err;
    }
    return 'shared';
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

/** Opens the system file picker and returns the chosen file's text (null when cancelled). */
export function pickBackupFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.json,text/plain,application/json,application/octet-stream';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      resolve(file ? await file.text() : null);
    });
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}
