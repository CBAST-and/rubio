import { defineConfig } from 'vite';

export default defineConfig({
  // La carpeta public/ se sirve tal cual desde la raíz — manifest, sw.js e íconos.
  publicDir: 'public',
  build: {
    outDir: 'dist',
  },
  server: {
    // En desarrollo el SW y el manifest se sirven desde /public
    port: 5173,
  },
});
