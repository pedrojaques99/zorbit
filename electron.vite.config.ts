import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  main: {
    build: {
      rollupOptions: { input: { index: resolve('src/main/index.ts') } },
      // The core ships TypeScript source from the workspace: bundle it. koffi and uiohook-napi
      // stay external (native binaries, loaded from node_modules).
      externalizeDeps: { exclude: ['@orbit-mouse/core'] },
    },
  },
  preload: {
    build: {
      rollupOptions: {
        input: { index: resolve('src/preload/index.ts'), orbit: resolve('src/preload/orbit.ts') },
        // A sandboxed preload MUST be CommonJS. With "type": "module" Vite would emit .mjs, and
        // Electron then silently skips it: the page opens with window.orbit undefined.
        output: { format: 'cjs', entryFileNames: '[name].js' },
      },
    },
  },
  renderer: {
    root: 'src/renderer',
    build: { rollupOptions: { input: { index: resolve('src/renderer/index.html'), orbit: resolve('src/renderer/orbit.html') } } },
    resolve: { alias: { '@': resolve('src/renderer/src') } },
    plugins: [react(), tailwindcss()],
  },
});
