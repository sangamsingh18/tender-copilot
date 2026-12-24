import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  // Keep the static entry graph together. Lazy routes stay separate without
  // turning each shared icon into another module preload on the landing page.
  build: {
    manifest: true,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react';
          if (id.endsWith('/src/main.jsx')) return 'core';
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      // The browser only talks to Node. The Python AI service is never exposed.
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
});
