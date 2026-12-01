import { AlertCircle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import Button from './Button.jsx';
import { cn } from '../../utils/cn.js';

export function Spinner({ size = 18, className = '' }) {
  return <Loader2 size={size} className={cn('animate-spin', className)} aria-hidden="true" />;
}

export function Skeleton({ className = '' }) {
  return <span className={cn('skeleton block h-4 w-full', className)} aria-hidden="true" />;
}

export function SkeletonText({ lines = 3, className = '' }) {
  return (
    <div className={cn('space-y-2', className)} aria-hidden="true">
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} className={cn('h-3.5', index === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

export function LoadingState({ label = 'Loading…', fullScreen = false, rows = 3 }) {
  if (fullScreen) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-bg text-fg-muted">
        <Spinner size={22} className="text-primary" />
        <p className="text-label" role="status">
          {label}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3 px-5 py-6" role="status" aria-label={label}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, compact = false }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 text-center',
        compact ? 'py-8' : 'py-14'
      )}
    >
      <span className="mb-3 rounded-xl border border-line bg-surface-muted p-3 text-fg-subtle">
        <Icon size={20} aria-hidden="true" />
      </span>
      <p className="text-sm font-semibold text-fg">{title}</p>
      {description && <p className="mt-1 max-w-sm text-caption leading-relaxed text-fg-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorAlert({ message, onRetry, retryLabel = 'Retry', className = '' }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 rounded-lg border border-danger/25 bg-danger-soft px-4 py-3 text-sm text-danger',
        className
      )}
    >
      <span className="flex min-w-0 items-start gap-2">
        <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
        <span className="min-w-0 break-words">{message}</span>
      </span>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </div>
  );
}

/** Alias used by newer screens. */
export function ErrorState(props) {
  return <ErrorAlert {...props} />;
}

export function InlineNotice({ tone = 'info', title, children, icon: Icon, className = '' }) {
  const tones = {
    info: 'border-info/25 bg-info-soft text-info',
    warning: 'border-warning/25 bg-warning-soft text-warning',
    danger: 'border-danger/25 bg-danger-soft text-danger',
    success: 'border-success/25 bg-success-soft text-success',
    neutral: 'border-line bg-surface-muted text-fg-muted',
  };
  return (
    <div className={cn('flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs', tones[tone], className)}>
      {Icon && <Icon size={15} className="mt-0.5 shrink-0" aria-hidden="true" />}
      <div className="min-w-0 space-y-0.5">
        {title && <p className="font-semibold">{title}</p>}
        <div className="leading-relaxed [&_a]:underline">{children}</div>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, action, eyebrow, meta, breadcrumbs, className = '' }) {
  return (
    <div className={cn('space-y-3', className)}>
      {breadcrumbs}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
          <h1 className="text-h1 text-fg">{title}</h1>
          {description && <p className="mt-1.5 max-w-2xl text-sm text-fg-muted">{description}</p>}
          {meta && <div className="mt-2 flex flex-wrap items-center gap-2">{meta}</div>}
        </div>
        {action && <div className="flex flex-wrap items-center gap-2">{action}</div>}
      </div>
    </div>
  );
}

export function ProgressBar({ value = 0, max = 100, tone = 'primary', label, showValue = false, className = '' }) {
  const safeMax = max || 100;
  const percent = Math.max(0, Math.min(100, Math.round((Number(value) || 0) / safeMax * 100)));
  const tones = {
    primary: 'bg-primary',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
    info: 'bg-info',
    accent: 'bg-accent',
  };
  return (
    <div className={className}>
      {(label || showValue) && (
        <div className="mb-1.5 flex items-center justify-between gap-2 text-caption">
          {label && <span className="text-fg-muted">{label}</span>}
          {showValue && <span className="tabular font-medium text-fg">{percent}%</span>}
        </div>
      )}
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted ring-1 ring-inset ring-line"
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || 'Progress'}
      >
        <div
          className={cn('h-full rounded-full transition-[width] duration-300', tones[tone] || tones.primary)}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

export function ProgressRing({ value = 0, size = 56, stroke = 5, tone = 'primary', label }) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const tones = {
    primary: 'stroke-primary',
    success: 'stroke-success',
    warning: 'stroke-warning',
    danger: 'stroke-danger',
    info: 'stroke-info',
    accent: 'stroke-accent',
  };
  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-line"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference - (percent / 100) * circumference}
          className={cn('transition-[stroke-dashoffset] duration-500', tones[tone] || tones.primary)}
        />
      </svg>
      <span className="absolute text-caption font-semibold tabular text-fg">
        {label ?? `${Math.round(percent)}%`}
      </span>
    </span>
  );
}
