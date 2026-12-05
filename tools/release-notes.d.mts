export interface ReleaseNote {
  version: string;
  title: string;
  items: string[];
}
export declare const CHANGELOGS: Record<'en' | 'es' | 'pt' | 'fr', string>;
export declare function releaseNotes(changelog: string, max?: number): ReleaseNote[];
export declare function isNewer(a: string, b: string): boolean;
export declare function nextPatch(version: string): string;
