import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig(({ mode }) => {
  const port = loadEnv(mode, root, 'PORT').PORT || '3001';
  // Written into rules.html. A public site has to say how to reach whoever runs it.
  const contact = process.env.VITE_CONTACT_EMAIL || loadEnv(mode, root).VITE_CONTACT_EMAIL;
  if (!contact && process.env.RENDER) throw new Error('Set VITE_CONTACT_EMAIL before deploying.');
  process.env.VITE_CONTACT_EMAIL = contact || 'no contact address set yet';
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@shared': fileURLToPath(new URL('../shared/types/index.ts', import.meta.url)) },
    },
    // Keep flags as separate files, so that a browser only downloads the two it shows.
    build: {
      assetsInlineLimit: 0,
      rollupOptions: { input: ['index.html', 'rules.html'] },
    },
    server: {
      proxy: { '/socket.io': { target: `http://127.0.0.1:${port}`, ws: true } },
    },
  };
});
