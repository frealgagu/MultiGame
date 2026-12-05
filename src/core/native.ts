import { Capacitor } from '@capacitor/core';

/** True inside the Android app (Capacitor), false on the web. */
export const isNative = (): boolean => Capacitor.isNativePlatform();

/** The Google Play build: updated by the store, and the only one that offers tips through Google Play. */
export const isPlayStore = (): boolean => isNative() && __PLAY_STORE__;
