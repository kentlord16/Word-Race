import { readFileSync, writeFileSync } from 'node:fs';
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
      writeFileSync(file, readFileSync(file, 'utf8').replace('__BUILD__', Date.now().toString(36)));
    },
  };
}

const pkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { version: string };

export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [react(), stampServiceWorker()],
  // The guess dictionary is one big chunk on purpose; it loads in the background.
  build: { target: 'es2020', chunkSizeWarningLimit: 1000 },
});
