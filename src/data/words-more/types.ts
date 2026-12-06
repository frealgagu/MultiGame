import type { WordCategory } from '../words';

/** Extra `WORD|clue` entries per category for one language. */
export type MoreWords = Partial<Record<WordCategory, string[]>>;
