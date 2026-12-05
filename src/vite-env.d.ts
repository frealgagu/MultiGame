/// <reference types="vite/client" />

declare const __APP_VERSION__: string;
/** True only in the Google Play build (PLAY_STORE=1). */
declare const __PLAY_STORE__: boolean;
/** Release notes of the latest versions, per game language (see vite.config.ts). */
declare const __RELEASE_NOTES__: Record<string, { version: string; title: string; items: string[] }[]>;
