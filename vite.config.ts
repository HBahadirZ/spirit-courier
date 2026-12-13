import { defineConfig } from 'vite';

// Relative base so the built index.html works from any static host path
// (jam rule: static files, index.html at root, no absolute paths).
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0,
    sourcemap: false,
    chunkSizeWarningLimit: 1500, // three.js alone is ~500 kB; well under jam 50 MB target
  },
});
