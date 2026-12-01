import axios from 'axios';
import { authHeader, clearSession } from './auth-session.js';

// Relative base URL: requests go through the Vite proxy to Node only.
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const header = authHeader();
  if (header) config.headers.Authorization = header;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || '');
    const isAuthCall = url.includes('/auth/login') || url.includes('/auth/register');
    if (status === 401 && !isAuthCall) clearSession();
    return Promise.reject(error);
  }
);

export default api;
