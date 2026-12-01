import { cn } from '../../utils/cn.js';

const TONE_BAR = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  accent: 'bg-accent',
  neutral: 'bg-fg-subtle/50',
};

/** items: [{ key, label, value, tone }] — values come from the API as-is. */
export default function DistributionBars({ items = [], emptyLabel = 'No data yet' }) {
  const total = items.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  if (!total) {
    return <p className="py-6 text-center text-caption text-fg-muted">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-2.5">
      {items.map((item) => {
        const value = Number(item.value) || 0;
        const percent = Math.round((value / total) * 100);
        return (
          <li key={item.key}>
            <div className="mb-1 flex items-center justify-between gap-3 text-caption">
              <span className="truncate text-fg-muted">{item.label}</span>
              <span className="shrink-0 tabular font-medium text-fg">
                {value}
                <span className="ml-1 text-[11px] font-normal text-fg-subtle">{percent}%</span>
              </span>
            </div>
            <div
              className="h-1.5 overflow-hidden rounded-full bg-surface-muted"
              role="img"
              aria-label={`${item.label}: ${value} of ${total}`}
            >
              <div
                className={cn('h-full rounded-full transition-[width] duration-500', TONE_BAR[item.tone] || TONE_BAR.neutral)}
                style={{ width: `${Math.max(percent, value ? 3 : 0)}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
