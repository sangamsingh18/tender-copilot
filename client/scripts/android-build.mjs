import { build, loadEnv } from 'vite';
import { readFileSync } from 'node:fs';

// Explicitly isolate Android from .env, which may point the web developer at localhost.
const config = JSON.parse(readFileSync(new URL('../mobile.config.json', import.meta.url)));
const override = loadEnv('android', process.cwd(), 'VITE_');
const api = process.env.ANDROID_API_BASE_URL || config.apiBaseUrl;
const url = new URL(api);
if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
  throw new Error('Android requires an HTTPS API URL without credentials, query, or fragment.');
}
await build({
  mode: 'android',
  envFile: false,
  define: {
    'import.meta.env.VITE_API_BASE_URL': JSON.stringify(api.replace(/\/$/, '')),
    'import.meta.env.VITE_APP_NAME': JSON.stringify(override.VITE_APP_NAME || 'BidQuiver'),
  },
  build: { outDir: 'dist-android', sourcemap: false },
});
