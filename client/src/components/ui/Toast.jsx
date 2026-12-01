import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { cn } from '../../utils/cn.js';

const ToastContext = createContext(null);

const TONES = {
  success: {
    icon: CheckCircle2,
    accent: 'text-success',
    dot: 'bg-success',
  },
  error: {
    icon: AlertCircle,
    accent: 'text-danger',
    dot: 'bg-danger',
  },
  warning: {
    icon: AlertCircle,
    accent: 'text-warning',
    dot: 'bg-warning',
  },
  info: {
    icon: Info,
    accent: 'text-info',
    dot: 'bg-info',
  },
};

const MAX_TOASTS = 4;
const DEFAULT_TIMEOUT = 6000;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());
  const remaining = useRef(new Map());

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    remaining.current.delete(id);
  }, []);

  const startTimer = useCallback(
    (id, duration) => {
      remaining.current.set(id, duration);
      const timer = setTimeout(() => dismiss(id), duration);
      timers.current.set(id, timer);
    },
    [dismiss]
  );

  const pause = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const resume = useCallback(
    (id) => {
      if (!timers.current.has(id)) {
        const left = remaining.current.get(id) ?? DEFAULT_TIMEOUT;
        startTimer(id, Math.min(left, DEFAULT_TIMEOUT));
      }
    },
    [startTimer]
  );

  const push = useCallback(
    (toast) => {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      setToasts((current) => [...current.slice(-(MAX_TOASTS - 1)), { id, tone: 'info', ...toast }]);
      startTimer(id, toast.timeout ?? DEFAULT_TIMEOUT);
      return id;
    },
    [startTimer]
  );

  useEffect(() => {
    const active = timers.current;
    return () => {
      active.forEach((timer) => clearTimeout(timer));
      active.clear();
    };
  }, []);

  const value = useMemo(() => ({ push, dismiss }), [push, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6"
      >
        {toasts.map((toast) => {
          const tone = TONES[toast.tone] || TONES.info;
          const Icon = tone.icon;
          return (
            <div
              key={toast.id}
              role="status"
              onMouseEnter={() => pause(toast.id)}
              onMouseLeave={() => resume(toast.id)}
              onFocus={() => pause(toast.id)}
              onBlur={() => resume(toast.id)}
              className="pointer-events-auto flex w-full animate-slide-up items-start gap-3 rounded-xl border border-line bg-surface-elevated px-4 py-3 shadow-lg sm:w-auto sm:min-w-[20rem] sm:max-w-sm"
            >
              <Icon size={17} className={cn('mt-0.5 shrink-0', tone.accent)} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-fg">{toast.title}</p>
                {toast.description && (
                  <p className="mt-0.5 break-words text-caption leading-relaxed text-fg-muted">
                    {toast.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                className="rounded p-0.5 text-fg-subtle transition hover:bg-bg-subtle hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
                onClick={() => dismiss(toast.id)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside a ToastProvider');
  return context;
}
