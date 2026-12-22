import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

const ThemeContext = createContext(null);

const THEME_KEY = 'tc.theme';
const MOTION_KEY = 'tc.reduceMotion';

function readStoredTheme() {
  if (typeof window === 'undefined') return 'light';
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    // Forest Green & Ivory (light) is the default; an explicit stored choice wins.
    return stored === 'light' || stored === 'dark' ? stored : 'light';
  } catch {
    return 'light';
  }
}

function systemPrefersDark() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function applyTheme(theme) {
  if (typeof document === 'undefined') return;
  const dark = theme === 'dark' || (theme === 'system' && systemPrefersDark());
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
}

function readReduceMotion() {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(MOTION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(readStoredTheme);
  const [reduceMotion, setReduceMotionState] = useState(readReduceMotion);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    if (theme !== 'system' || !window.matchMedia) return undefined;
    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => applyTheme('system');
    query.addEventListener('change', listener);
    return () => query.removeEventListener('change', listener);
  }, [theme]);

  useEffect(() => {
    document.documentElement.classList.toggle('reduce-motion', reduceMotion);
  }, [reduceMotion]);

  const setTheme = useCallback((next) => {
    setThemeState(next);
    try {
      if (next === 'system') window.localStorage.removeItem(THEME_KEY);
      else window.localStorage.setItem(THEME_KEY, next);
    } catch {
      /* storage unavailable — the in-memory preference still applies */
    }
  }, []);

  const resolved = useMemo(() => {
    if (theme === 'system') return systemPrefersDark() ? 'dark' : 'light';
    return theme;
  }, [theme]);

  const toggleTheme = useCallback(() => {
    // Toggle from the theme that is actually showing, not from the OS preference,
    // so an explicit light choice can always be switched back to dark.
    setTheme(resolved === 'dark' ? 'light' : 'dark');
  }, [resolved, setTheme]);

  const setReduceMotion = useCallback((next) => {
    setReduceMotionState(next);
    try {
      window.localStorage.setItem(MOTION_KEY, String(next));
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(
    () => ({ theme, resolved, setTheme, toggleTheme, reduceMotion, setReduceMotion }),
    [theme, resolved, setTheme, toggleTheme, reduceMotion, setReduceMotion]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside a ThemeProvider');
  return context;
}

export default ThemeProvider;
