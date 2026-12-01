import { cn } from '../../utils/cn.js';

const TONES = {
  primary: 'bg-primary-soft text-primary',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
  info: 'bg-info-soft text-info',
  neutral: 'bg-surface-muted text-fg-muted',
  // Legacyaliases
  navy: 'bg-primary-soft text-primary',
  teal: 'bg-primary-soft text-primary',
  amber: 'bg-warning-soft text-warning',
  red: 'bg-danger-soft text-danger',
  slate: 'bg-surface-muted text-fg-muted',
};

export default function StatCard({
  label,
  value,
  hint,
  delta,
  icon: Icon,
  tone = 'primary',
  loading = false,
  className = '',
  action,
}) {
  return (
    <div
      className={cn(
        'group relative rounded-xl border border-line bg-surface p-5 transition-colors hover:border-line-strong',
        className
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-caption font-medium uppercase tracking-[0.06em] text-fg-subtle">
            {label}
          </p>
          <p className="mt-2 text-[1.5rem] font-semibold leading-none tracking-[-0.02em] tabular text-fg">
            {loading ? <span className="skeleton inline-block h-6 w-16 align-middle" /> : value}
          </p>
          {(hint || delta) && (
            <p className="mt-2 flex flex-wrap items-center gap-1.5 text-caption text-fg-muted">
              {delta && (
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-1.5 py-0.5 font-medium',
                    delta.tone === 'down'
                      ? 'bg-danger-soft text-danger'
                      : delta.tone === 'flat'
                        ? 'bg-surface-muted text-fg-muted'
                        : 'bg-success-soft text-success'
                  )}
                >
                  {delta.label}
                </span>
              )}
              {hint}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {action}
          {Icon && (
            <span className={cn('rounded-lg p-2', TONES[tone] || TONES.primary)}>
              <Icon size={17} aria-hidden="true" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
