import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Relative base so the same build works in Capacitor (file-ish origin),
// on GitHub Pages under /<repo>/, or at a domain root.
/** Stamp the service worker with a build id so each deploy gets its own cache. */
function stampServiceWorker(): Plugin {
  return {
    name: 'stamp-service-worker',
    apply: 'build',
    closeBundle() {
      const file = resolve('dist/sw.js');
      // The worker starts after the first page load. Give it the hashed assets it missed,
      // including later floors and meanings, without executing those chunks at startup.
      const assets = readdirSync(resolve('dist/assets'))
        .filter((name) => /\.(js|css|woff2|webp)$/.test(name))
        .sort()
        .map((name) => './assets/' + name);
      const worker = readFileSync(file, 'utf8')
        .replace('__BUILD__', Date.now().toString(36))
        .replace('/*__ASSETS__*/ []', () => JSON.stringify(assets));
      writeFileSync(file, worker);
    },
  };
}

const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { version: string };

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), stampServiceWorker()],
  // Guess dictionaries are separate chunks, loaded by length.
  build: { target: 'es2020', chunkSizeWarningLimit: 1000 },
});
