import { cn } from '../../utils/cn.js';

const TONE_STROKE = {
  primary: 'stroke-primary',
  success: 'stroke-success',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
  info: 'stroke-info',
  accent: 'stroke-accent',
  neutral: 'stroke-fg-subtle',
};

const TONE_DOT = {
  primary: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  info: 'bg-info',
  accent: 'bg-accent',
  neutral: 'bg-fg-subtle',
};

/**
 * items: [{ key, label, value, tone }]
 * Values are rendered from the API; nothing is estimated here.
 */
export default function Donut({ items = [], size = 148, thickness = 14, centerLabel, centerValue }) {
  const total = items.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" role="img" aria-label={centerLabel || 'Distribution'}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={thickness}
            className="stroke-surface-muted"
          />
          {total > 0 &&
            items.map((item) => {
              const value = Number(item.value) || 0;
              if (!value) return null;
              const length = (value / total) * circumference;
              const dash = `${Math.max(0, length - 2)} ${circumference - Math.max(0, length - 2)}`;
              const element = (
                <circle
                  key={item.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  strokeWidth={thickness}
                  strokeLinecap="round"
                  strokeDasharray={dash}
                  strokeDashoffset={-offset}
                  className={cn('transition-[stroke-dasharray] duration-500', TONE_STROKE[item.tone] || TONE_STROKE.neutral)}
                />
              );
              offset += length;
              return element;
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-semibold tabular text-fg">{centerValue ?? total}</span>
          {centerLabel && <span className="text-[11px] text-fg-subtle">{centerLabel}</span>}
        </div>
      </div>

      <ul className="min-w-0 flex-1 space-y-1.5">
        {items.map((item) => (
          <li key={item.key} className="flex items-center gap-2 text-caption">
            <span className={cn('h-2 w-2 shrink-0 rounded-full', TONE_DOT[item.tone] || TONE_DOT.neutral)} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-fg-muted">{item.label}</span>
            <span className="tabular font-medium text-fg">{Number(item.value) || 0}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
