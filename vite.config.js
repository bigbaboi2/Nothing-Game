import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: './',
  server: { port: 5273, host: '127.0.0.1', open: false },
  preview: { port: 4273, host: '127.0.0.1', open: false },
  optimizeDeps: { entries: ['index.html'] },
  build: {
    rollupOptions: { input: resolve('index.html') },
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1500,
  },
});

