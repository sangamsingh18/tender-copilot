import { useEffect } from 'react';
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
export default function AuthProvider({ children }) {
  const dispatch = useDispatch();

  useEffect(() => {
    let cancelled = false;

    const sync = async () => {
      if (!getSessionToken()) {
        if (!cancelled) dispatch(authSignedOut());
        return;
      }
      dispatch(authLoading());
      try {
        const { data } = await api.get('/auth/me');
        if (!cancelled) dispatch(authSignedIn(data.user));
      } catch (err) {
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

    sync();
    window.addEventListener(AUTH_EVENT, sync);
    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_EVENT, sync);
    };
  }, [dispatch]);

  return children;
}
