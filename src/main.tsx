import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fredoka';
import './styles.css';
import { App } from './App';
import './world.css';
import { CrashGuard } from './Crash';
import { load } from './store';
import { Capacitor } from '@capacitor/core';
import { initNative } from './native';
import { restoreLocalSave, startBackups } from './backup';
import { sfx } from './sound';

void initNative();

// iOS only shows :active (the pressed look on keys and buttons) once a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true });

// Every interface button answers with a soft blip (the game keyboard has its own sounds).
document.addEventListener(
  'click',
  (e) => {
    const el = e.target instanceof Element ? e.target.closest('button, a[href]') : null;
    if (!el || el.closest('.keyboard') || (el as HTMLButtonElement).disabled) return;
    sfx.ui(!!el.closest('.tabbar'));
  },
  { capture: true },
);

// Offline play once the game has been opened (production builds only).
// The native app serves its files locally, so it doesn't need (or want) the worker.
if ('serviceWorker' in navigator && import.meta.env.PROD && !Capacitor.isNativePlatform()) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

function start() {
  // Apply the saved tile theme before the first paint, so it doesn't flash.
  document.documentElement.dataset.theme = load().theme;
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <CrashGuard>
        <App />
      </CrashGuard>
    </StrictMode>,
  );
}

// Phone apps: keep a backup of every save, and bring the save back first if the web view lost it.
startBackups();
if (Capacitor.isNativePlatform()) void restoreLocalSave().finally(start);
else start();
