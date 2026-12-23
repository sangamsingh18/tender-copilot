import { useEffect } from 'react';
import { useTheme } from '../../theme/ThemeProvider.jsx';
import { setStoredTimezone } from '../../utils/preferences.js';
import { useDispatch } from 'react-redux';
import api from '../../services/api.js';
import {
  AUTH_EVENT,
  clearSession,
  getSessionToken,
} from '../../services/auth-session.js';
import { apiErrorMessage } from '../../utils/api-error.js';
import {
  authFailed,
  authLoading,
  authSignedIn,
  authSignedOut,
} from './authSlice.js';

/**
 * Keeps Redux in step with the local email/password session and hydrates the
 * server profile, so every route sees the same authoritative role.
 */
export const PROFILE_EVENT = 'tc:profile-updated';

export function publishProfile(user) {
  window.dispatchEvent(new CustomEvent(PROFILE_EVENT, { detail: user }));
}

export default function AuthProvider({ children }) {
  const dispatch = useDispatch();
  const { setTheme, setReduceMotion } = useTheme();

  useEffect(() => {
    let cancelled = false;
    let sequence = 0;

    const sync = async () => {
      const request = ++sequence;
      if (!getSessionToken()) {
        if (!cancelled) dispatch(authSignedOut());
        return;
      }
      dispatch(authLoading());
      try {
        const { data } = await api.get('/auth/me');
        if (!cancelled && request === sequence) {
          dispatch(authSignedIn(data.user));
          const prefs = data.user?.preferences;
          if (prefs?.theme) {
            try {
              const local = window.localStorage.getItem('tc.theme');
              if (local !== prefs.theme) setTheme(prefs.theme);
            } catch {
              /* storage unavailable */
            }
          }
          if (typeof prefs?.reduceMotion === 'boolean') setReduceMotion(prefs.reduceMotion);
          if (prefs?.timezone) setStoredTimezone(prefs.timezone);
        }
      } catch (err) {
        if (request !== sequence || cancelled) return;
        if (err?.response?.status === 401) {
          clearSession();
          if (!cancelled) dispatch(authSignedOut());
          return;
        }
        if (!cancelled) {
          dispatch(
            authFailed(apiErrorMessage(err, 'Signed in, but your workspace profile could not be loaded.'))
          );
        }
      }
    };

    const onProfile = (event) => {
      if (event.detail && !cancelled) dispatch(authSignedIn(event.detail));
    };

    sync();
    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener(PROFILE_EVENT, onProfile);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_EVENT, sync);
      window.removeEventListener(PROFILE_EVENT, onProfile);
    };
  }, [dispatch, setTheme, setReduceMotion]);

  return children;
}
