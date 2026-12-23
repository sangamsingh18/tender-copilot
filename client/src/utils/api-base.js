// Shared API base URL resolver.
// - Uses VITE_API_BASE_URL when configured.
// - Falls back to the production Render API when running a production build without it.
// - Empty string locally, so requests use the Vite proxy (/api).
const PROD_API_BASE = 'https://tender-copilot-api-21uz.onrender.com/api';

export function getApiBaseUrl() {
  const env = String(import.meta.env.VITE_API_BASE_URL || '').trim();
  if (env) return env.replace(/\/+$/, '');
  if (import.meta.env.PROD) return PROD_API_BASE.replace(/\/+$/, '');
  return '';
}
