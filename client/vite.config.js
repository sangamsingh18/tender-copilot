import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const apiTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:5000';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      // The browser only talks to Node. The Python AI service is never exposed.
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
});
