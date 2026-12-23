import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api.js';
import { getSessionToken } from '../services/auth-session.js';
import { apiErrorMessage } from '../utils/api-error.js';

/**
 * Small GET data hook with loading/error/refetch, used by every dashboard view.
 */
const pending = new Map();
function request(url) {
  const key = JSON.stringify([getSessionToken(), url]);
  if (!pending.has(key)) {
    pending.set(key, api.get(url).finally(() => pending.delete(key)));
  }
  return pending.get(key);
}

export function useApi(url, { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const generation = useRef(0);

  const load = useCallback(async (share = false) => {
    const current = ++generation.current;
    if (!url) { setState({ data: null, loading: false, error: null }); return; }
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const { data } = await (share === true ? request(url) : api.get(url));
      if (current === generation.current) setState({ data, loading: false, error: null });
    } catch (err) {
      if (current === generation.current) {
        setState({
          data: null,
          loading: false,
          error: apiErrorMessage(err, 'Could not load data.'),
        });
      }
    }
  }, [url]);

  useEffect(() => {
    if (enabled) {
      load(true);
    } else {
      setState({ data: null, loading: false, error: null });
    }
    return () => { generation.current += 1; };
  }, [enabled, load]);

  return { ...state, refetch: load };
}
