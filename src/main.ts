import './styles/main.css';
import { handleBack, selfUpdating, startApp } from './core/app';
import { isNative } from './core/native';
import { settlePendingTips } from './core/tip';
import { checkForUpdate } from './core/update';
import { GAMES } from './games';

startApp(document.getElementById('app')!, GAMES);

if (isNative()) {
  void import('@capacitor/app').then(({ App }) => {
    // Back closes what is open and returns to the menu; on the menu it sends the app to the background
    // (like other games) instead of closing it, so the paused games are still there when coming back.
    void App.addListener('backButton', () => {
      if (!handleBack()) void App.minimizeApp();
    });
    if (selfUpdating()) void App.addListener('resume', () => void checkForUpdate());
  });
  if (selfUpdating()) void checkForUpdate();
  void settlePendingTips();
} else if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // The published website works offline and can be installed as an app.
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
