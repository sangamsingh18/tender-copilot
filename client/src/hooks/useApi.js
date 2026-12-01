import { useCallback, useEffect, useRef, useState } from 'react';
import api from '../services/api.js';
import { apiErrorMessage } from '../utils/api-error.js';

/**
 * Small GET data hook with loading/error/refetch, used by every dashboard view.
 */
export function useApi(url, { enabled = true } = {}) {
  const [state, setState] = useState({ data: null, loading: enabled, error: null });
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    if (!url) return;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const { data } = await api.get(url);
      if (mounted.current) setState({ data, loading: false, error: null });
    } catch (err) {
      if (mounted.current) {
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
      load();
    } else {
      setState({ data: null, loading: false, error: null });
    }
  }, [enabled, load]);

  return { ...state, refetch: load };
}
