import axios from 'axios';
import { authHeader, clearSession } from './auth-session.js';
import { getApiBaseUrl } from '../utils/api-base.js';

// Relative base URL locally (Vite proxy); full backend URL in production via VITE_API_BASE_URL.
const api = axios.create({
  baseURL: getApiBaseUrl() || '/api',
  timeout: 60000,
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
    if (status === 401 && !isAuthCall && error.config?.headers?.Authorization === authHeader()) clearSession();
    return Promise.reject(error);
  }
);

export default api;
