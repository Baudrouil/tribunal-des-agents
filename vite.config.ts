import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// En développement, Vite sert le tribunal (port 5175) et passe /ws au serveur (port 4849).
export default defineConfig({
  plugins: [react()],
  server: { port: 5175, strictPort: true, proxy: { '/ws': { target: 'ws://127.0.0.1:4849', ws: true } } },
  build: { outDir: 'dist', chunkSizeWarningLimit: 1500 },
});
