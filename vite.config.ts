import { defineConfig } from 'vite';

export default defineConfig(({ isSsrBuild }) => ({
  publicDir: isSsrBuild ? false : 'public',
  base: './',
  server: { port: 5180, strictPort: true },
  build: { target: 'esnext', chunkSizeWarningLimit: 2500 },
}));
