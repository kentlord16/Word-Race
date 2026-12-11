import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/fredoka';
import './styles.css';
import { App } from './App';
import { load } from './store';

// iOS only shows :active (the pressed look on keys and buttons) once a touch listener exists.
document.addEventListener('touchstart', () => {}, { passive: true });

// Offline play once the game has been opened (production builds only).
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// Apply the saved tile theme before the first paint, so it doesn't flash.
document.documentElement.dataset.theme = load().theme;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
