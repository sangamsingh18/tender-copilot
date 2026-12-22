import { isAndroid, Native } from '../mobile/native.js';
const TOKEN_KEY = 'tc.session.token';
export const AUTH_EVENT = 'tc-auth-changed';
let memoryToken = '';
let writes = Promise.resolve();

function persistNative(token) {
  const pending = writes.catch(() => {}).then(() => Native.writeSession({ token }));
  writes = pending;
  return pending;
}

export async function initializeSession() {
  if (!isAndroid) return;
  try { memoryToken = (await Native.readSession()).token || ''; }
  catch { memoryToken = ''; }
  try { window.localStorage.removeItem(TOKEN_KEY); } catch { /* unavailable */ }
}

export function getSessionToken() {
  if (isAndroid) return memoryToken;
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return memoryToken;
  }
}

export async function saveSession(token) {
  if (isAndroid) await persistNative(token || '');
  memoryToken = token || '';
  try {
    if (!isAndroid && token) window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* storage unavailable — the request still carries the token in memory */
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
}

export function clearSession() {
  memoryToken = '';
  const cleared = isAndroid ? persistNative('') : Promise.resolve();
  cleared.catch(() => console.error('Could not clear encrypted session storage.'));
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event(AUTH_EVENT));
  return cleared;
}

export function authHeader() {
  const token = getSessionToken();
  return token ? `Bearer ${token}` : '';
}
