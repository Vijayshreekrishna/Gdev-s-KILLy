import { defineConfig } from 'vite';

// Relative paths, so the built game works from any folder or host. three.js alone is about 600 kB, so the size warning starts higher.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 1000 } });
