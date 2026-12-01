const TOKEN_KEY = 'tc.session.token';
export const AUTH_EVENT = 'tc-auth-changed';

export function getSessionToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function saveSession(token) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage unavailable — the request still carries the token in memory */
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearSession() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function authHeader() {
  const token = getSessionToken();
  return token ? `Bearer ${token}` : '';
}
