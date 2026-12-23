import { cn } from '../../utils/cn.js';
import { STATUS_COLORS } from './chartColors.js';

const TONE_BAR = {
  primary: 'bg-chart-1',
  success: 'bg-chart-3',
  warning: 'bg-chart-4',
  danger: 'bg-chart-5',
  info: 'bg-chart-2',
  accent: 'bg-chart-6',
  neutral: 'bg-chart-9',
};

/** items: [{ key, label, value, tone, color? }] — values come from the API as-is. */
export default function DistributionBars({ items = [], emptyLabel = 'No data yet', formatValue }) {
  const total = items.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  if (!total) {
    return <p className="py-6 text-center text-caption text-fg-muted">{emptyLabel}</p>;
  }

  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const value = Number(item.value) || 0;
        const percent = Math.round((value / total) * 100);
        const color = item.color || STATUS_COLORS[item.key];
        return (
          <li key={item.key} title={item.label + " · " + value + " of " + total}>
            <div className="mb-1 flex items-center justify-between gap-3 text-caption">
              <span className="flex min-w-0 items-center gap-2 text-fg-muted">
                <span
                  className={cn('h-2 w-2 shrink-0 rounded-full', !color && (TONE_BAR[item.tone] || TONE_BAR.neutral))}
                  style={color ? { backgroundColor: color } : undefined}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              <span className="shrink-0 tabular font-medium text-fg">
                {formatValue ? formatValue(value) : value}
                <span className="ml-1 text-[11px] font-normal text-fg-subtle">{percent}%</span>
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-surface-muted"
              role="img"
              aria-label={`${item.label}: ${value} of ${total} (${percent}%)`}
            >
              <div
                className={cn(
                  'h-full rounded-full transition-[width] duration-500',
                  !color && (TONE_BAR[item.tone] || TONE_BAR.neutral)
                )}
                style={{ width: `${(value / total) * 100}%`, ...(color ? { backgroundColor: color } : {}) }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
