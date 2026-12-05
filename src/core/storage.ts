import type { Store } from './types';

const PREFIX = 'mg:';

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable: progress is simply not saved */
  }
}

export function createStore(namespace: string): Store {
  return {
    get: (key, fallback) => readJSON(`${namespace}:${key}`, fallback),
    set: (key, value) => writeJSON(`${namespace}:${key}`, value),
  };
}

export function clearAll(): void {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
}

/** Every saved entry (raw JSON values), keyed without the prefix. */
export function allEntries(): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(PREFIX)) out[k.slice(PREFIX.length)] = localStorage.getItem(k) ?? '';
  }
  return out;
}

/** Replaces everything saved with `entries` (raw JSON values, keyed without the prefix). */
export function replaceAll(entries: Record<string, string>): void {
  clearAll();
  for (const [k, v] of Object.entries(entries)) localStorage.setItem(PREFIX + k, v);
}
