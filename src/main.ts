import './styles/main.css';
import { Capacitor } from '@capacitor/core';
import { handleBack, startApp } from './core/app';
import { GAMES } from './games';

startApp(document.getElementById('app')!, GAMES);

if (Capacitor.isNativePlatform()) {
  void import('@capacitor/app').then(({ App }) => {
    void App.addListener('backButton', () => {
      if (!handleBack()) void App.exitApp();
    });
  });
}
