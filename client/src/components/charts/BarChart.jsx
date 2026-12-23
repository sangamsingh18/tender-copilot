import { useState } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Grouped or stacked vertical bar chart.
 * series: [{ key, label, color, values: number[] }]
 * colors: optional per-bar colours for single-series categorical data.
 */
export default function BarChart({
  labels = [],
  series = [],
  colors,
  stacked = false,
  height = 220,
  formatValue = (value) => value,
  title = 'Bar chart',
}) {
  const [hover, setHover] = useState(null);
  const allValues = series.flatMap((item) => item.values.map((value) => Number(value) || 0));
  const max = stacked ? Math.max(1, ...labels.map((_, i) =>
    series.reduce((sum, item) => sum + (Number(item.values[i]) || 0), 0))) : Math.max(1, ...allValues);
  const hasData = labels.length > 0 && allValues.some((value) => value > 0);

  if (!labels.length) {
    return <p className="py-10 text-center text-caption text-fg-muted">No data yet</p>;
  }

  const summary = `${title}. ${labels
    .map((label, index) =>
      `${label}: ${series.map((item) => `${item.label} ${formatValue(item.values[index])}`).join(', ')}`
    )
    .join('. ')}`;

  return (
    <div>
      <div
        className="flex items-end gap-2 border-b border-line pb-0.5"
        style={{ height }}
        role="img"
        aria-label={summary}
      >
        {labels.map((label, index) => {
          const total = series.reduce((sum, item) => sum + (Number(item.values[index]) || 0), 0);
          return (
            <div
              key={`${label}-${index}`}
              className="group relative flex h-full min-w-0 flex-1 flex-col justify-end"
              tabIndex={0}
              onFocus={() => setHover(index)}
              onBlur={() => setHover(null)}
              onMouseEnter={() => setHover(index)}
              onMouseLeave={() => setHover(null)}
            >
              {hover === index && (
                <div className="pointer-events-none absolute left-1/2 top-0 z-10 w-max max-w-[10rem] -translate-x-1/2 -translate-y-1 rounded-lg border border-line bg-surface-elevated px-2.5 py-1.5 text-caption shadow-lg">
                  <p className="font-semibold text-fg">{label}</p>
                  {series.map((item) => (
                    <p key={item.key} className="flex items-center gap-1.5 text-fg-muted">
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: colors?.[index] || item.color }}
                        aria-hidden="true"
                      />
                      {item.label}
                      <span className="tabular font-semibold text-fg">{formatValue(item.values[index])}</span>
                    </p>
                  ))}
                </div>
              )}
              <div className="flex h-full items-end justify-center gap-1">
                {stacked ? (
                  <div className="flex h-full w-full max-w-[46px] flex-col-reverse justify-start overflow-hidden rounded-t-md">
                    {series.map((item) => {
                      const value = Number(item.values[index]) || 0;
                      const heightPercent = (value / max) * 100;
                      return (
                        <div
                          key={item.key}
                          className="w-full transition-[height] duration-500"
                          style={{
                            height: `${heightPercent}%`,
                            backgroundColor: item.color,
                            opacity: hover === null || hover === index ? 1 : 0.45,
                          }}
                        />
                      );
                    })}
                  </div>
                ) : (
                  series.map((item) => {
                    const value = Number(item.values[index]) || 0;
                    const heightPercent = (value / max) * 100;
                    return (
                      <div
                        key={item.key}
                        className="w-full max-w-[26px] rounded-t-md transition-[height,opacity] duration-500"
                        style={{
                          height: `${heightPercent}%`,
                          backgroundColor: colors?.[index] || item.color || 'rgb(var(--chart-1))',
                          opacity: hover === null || hover === index ? 1 : 0.45,
                        }}
                      />
                    );
                  })
                )}
              </div>
              <span className="mt-1.5 block truncate text-center text-[10px] text-fg-subtle">{label}</span>
              {total > 0 && stacked && hover === index && (
                <span className="mt-0.5 block text-center text-[10px] text-fg-muted">{formatValue(total)}</span>
              )}
            </div>
          );
        })}
      </div>

      {series.length > 1 && (
        <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-fg-muted">
          {series.map((item) => (
            <li key={item.key} className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: item.color }} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      )}
      {!hasData && (
        <p className={cn('mt-2 text-center text-caption text-fg-subtle')}>No recorded values in this range.</p>
      )}
    </div>
  );
}
