// Developer options, hidden in Settings: tapping the version line 7 times in a row reveals them, and
// "Hide developer options" turns every flag off again. They live in this browser / phone only (mg:dev).
import { readJSON, writeJSON } from './storage';

export interface DevPrefs {
  visible: boolean;
  /** Any level of any game can be chosen (tap the level in a game, or ▶ past the unlocked ones). */
  pickLevel: boolean;
}

export type DevFlag = Exclude<keyof DevPrefs, 'visible'>;

const KEY = 'dev';
export const DEV_TAPS = 7;
const DEFAULTS: DevPrefs = { visible: false, pickLevel: false };

export function devPrefs(): DevPrefs {
  return { ...DEFAULTS, ...readJSON<Partial<DevPrefs>>(KEY, {}) };
}

export function setDevPrefs(patch: Partial<DevPrefs>): void {
  writeJSON(KEY, { ...devPrefs(), ...patch });
}

/** A flag counts only while the developer options are visible. */
export function devFlag(flag: DevFlag): boolean {
  const prefs = devPrefs();
  return prefs.visible && prefs[flag];
}

/** Hides the options and turns every flag off. */
export function hideDev(): void {
  writeJSON(KEY, DEFAULTS);
}
