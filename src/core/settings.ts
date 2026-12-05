import { readJSON, writeJSON } from './storage';
import { LANGS, type Lang } from './types';

export interface Settings {
  lang: Lang | 'auto';
  theme: 'auto' | 'dark' | 'light';
  sound: boolean;
  vibration: boolean;
}

const DEFAULTS: Settings = { lang: 'auto', theme: 'auto', sound: true, vibration: true };

let current: Settings = { ...DEFAULTS, ...readJSON<Partial<Settings>>('settings', {}) };

export function getSettings(): Settings {
  return current;
}

export function updateSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch };
  writeJSON('settings', current);
  applyTheme();
}

export function detectLang(): Lang {
  const candidates = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const c of candidates) {
    const base = (c || '').slice(0, 2).toLowerCase() as Lang;
    if (LANGS.includes(base)) return base;
  }
  return 'en';
}

export function activeLang(): Lang {
  return current.lang === 'auto' ? detectLang() : current.lang;
}

export function applyTheme(): void {
  const t = current.theme;
  const dark = t === 'dark' || (t === 'auto' && !window.matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.lang = activeLang();
}
