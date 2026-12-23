import api from '../services/api.js';
import { getSessionToken } from '../services/auth-session.js';

export function setStoredTimezone(timezone) {
  try {
    if (timezone) window.localStorage.setItem('tc.timezone', timezone);
    else window.localStorage.removeItem('tc.timezone');
  } catch {
    /* storage unavailable */
  }
}

/** Persists the theme to the signed-in account when a session exists. */
export async function persistThemePreference(theme) {
  if (!getSessionToken()) return;
  try {
    await api.patch('/profile/preferences', { theme });
  } catch {
    /* offline or expired session: the local preference still applies */
  }
}
