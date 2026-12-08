import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  root: resolve('test-persona'),
  base: './',
  server: { port: 5280, host: '127.0.0.1', open: false, fs: { allow: [resolve('.')] } },
  preview: { port: 5281, host: '127.0.0.1', open: false },
  resolve: {
    alias: {
      three: resolve('node_modules/three'),
    },
  },
});
