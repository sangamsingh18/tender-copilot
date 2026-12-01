import { cn } from '../../utils/cn.js';

export function Card({ className = '', children, as: Component = 'section', ...props }) {
  return (
    <Component
      className={cn('rounded-xl border border-line bg-surface', className)}
      {...props}
    >
      {children}
    </Component>
  );
}

export function CardHeader({ title, subtitle, action, eyebrow, className = '' }) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4',
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h2 className="text-sm font-semibold tracking-[-0.01em] text-fg">{title}</h2>
        {subtitle && <p className="mt-0.5 text-caption text-fg-muted">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({ className = '', children }) {
  return <div className={cn('px-5 py-4', className)}>{children}</div>;
}

export function CardFooter({ className = '', children }) {
  return (
    <div className={cn('border-t border-line px-5 py-3', className)}>{children}</div>
  );
}

export function CardEyebrow({ children }) {
  return <p className="eyebrow mb-1">{children}</p>;
}

export function CardStat({ label, value, hint }) {
  return (
    <div>
      <p className="text-caption font-medium uppercase tracking-[0.06em] text-fg-subtle">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular text-fg">{value}</p>
      {hint && <p className="mt-0.5 text-caption text-fg-muted">{hint}</p>}
    </div>
  );
}
