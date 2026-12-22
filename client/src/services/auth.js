import api from './api.js';
import { clearSession, getSessionToken, saveSession } from './auth-session.js';

export async function login({ email, password }) {
  const { data } = await api.post('/auth/login', { email, password });
  await saveSession(data.token);
  return data.user;
}

export async function register({ name, email, password }) {
  const { data } = await api.post('/auth/register', { name, email, password });
  await saveSession(data.token);
  return data.user;
}

export async function requestPasswordHelp(email) {
  const { data } = await api.post('/auth/forgot-password', { email });
  return data?.message || 'Password resets are handled by your workspace administrator.';
}

export async function logout() {
  try {
    if (getSessionToken()) await api.post('/auth/logout');
  } catch {
    /* the local session is cleared even when the API call fails */
  } finally {
    await clearSession();
  }
}
