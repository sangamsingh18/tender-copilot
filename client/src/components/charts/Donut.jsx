import { useState } from 'react';
import { cn } from '../../utils/cn.js';
import { STATUS_COLORS } from './chartColors.js';

const TONE_STROKE = {
  primary: 'rgb(var(--chart-1))',
  success: 'rgb(var(--chart-3))',
  warning: 'rgb(var(--chart-4))',
  danger: 'rgb(var(--chart-5))',
  info: 'rgb(var(--chart-2))',
  accent: 'rgb(var(--chart-6))',
  neutral: 'rgb(var(--chart-9))',
};

const TONE_DOT = {
  primary: 'bg-chart-1',
  success: 'bg-chart-3',
  warning: 'bg-chart-4',
  danger: 'bg-chart-5',
  info: 'bg-chart-2',
  accent: 'bg-chart-6',
  neutral: 'bg-chart-9',
};

/**
 * items: [{ key, label, value, tone, color? }]
 * Values are rendered from the API; nothing is estimated here.
 */
export default function Donut({ items = [], size = 148, thickness = 14, centerLabel, centerValue }) {
  const [hover, setHover] = useState(null);
  const total = items.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  const colorFor = (item) => item.color || STATUS_COLORS[item.key] || TONE_STROKE[item.tone] || TONE_STROKE.neutral;
  const active = hover !== null ? items[hover] : null;

  return (
    <div className="flex flex-wrap items-center gap-6">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" role="img" aria-label={centerLabel || 'Distribution'}>
          <title>
            {(centerLabel || 'Distribution') + ': ' + items.map((item) => `${item.label} ${Number(item.value) || 0}`).join(', ')}
          </title>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={thickness}
            stroke="rgb(var(--surface-muted))"
          />
          {total > 0 &&
            items.map((item, index) => {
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
                  strokeWidth={hover === index ? thickness + 3 : thickness}
                  strokeLinecap="round"
                  strokeDasharray={dash}
                  strokeDashoffset={-offset}
                  stroke={colorFor(item)}
                  className="cursor-pointer transition-[stroke-dasharray,stroke-width,opacity] duration-300"
                  opacity={hover === null || hover === index ? 1 : 0.4}
                  onMouseEnter={() => setHover(index)}
                  onMouseLeave={() => setHover(null)}
                />
              );
              offset += length;
              return element;
            })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-semibold tabular text-fg">
            {active ? Number(active.value) || 0 : centerValue ?? total}
          </span>
          <span className="max-w-[5.5rem] truncate px-1 text-[11px] text-fg-subtle">
            {active ? active.label : centerLabel}
          </span>
        </div>
      </div>

      <ul className="min-w-0 flex-1 space-y-1.5">
        {items.map((item, index) => {
          const value = Number(item.value) || 0;
          const percent = total ? Math.round((value / total) * 100) : 0;
          return (
            <li
              key={item.key}
              className={cn(
                'flex items-center gap-2 rounded px-1 py-0.5 text-caption transition-colors',
                hover === index && 'bg-surface-muted'
              )}
              onMouseEnter={() => setHover(index)}
              onMouseLeave={() => setHover(null)}
            >
              <span
                className={cn('h-2 w-2 shrink-0 rounded-full', !item.color && (TONE_DOT[item.tone] || TONE_DOT.neutral))}
                style={item.color ? { backgroundColor: item.color } : undefined}
                aria-hidden="true"
              />
              <span className="min-w-0 flex-1 truncate text-fg-muted">{item.label}</span>
              <span className="tabular font-medium text-fg">{value}</span>
              {total > 0 && <span className="w-9 text-right tabular text-[11px] text-fg-subtle">{percent}%</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
