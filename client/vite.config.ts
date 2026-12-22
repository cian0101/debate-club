import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const port = loadEnv(mode, root, 'PORT').PORT || '3001';
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@shared': fileURLToPath(new URL('../shared/types/index.ts', import.meta.url)) },
    },
    // Keep flags as separate files, so that a browser only downloads the two it shows.
    build: { assetsInlineLimit: 0 },
    server: {
      proxy: { '/socket.io': { target: `http://127.0.0.1:${port}`, ws: true } },
    },
  };
});
