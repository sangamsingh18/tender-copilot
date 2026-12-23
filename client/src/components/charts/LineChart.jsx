import { useMemo, useState } from 'react';
import { cn } from '../../utils/cn.js';

function niceMax(value) {
  if (value <= 4) return Math.max(4, Math.ceil(value));
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function smoothPath(points) {
  if (!points.length) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2.x} ${p2.y}`;
  }
  return d;
}

/**
 * Multi-series SVG line/area chart with smooth curves, threshold-friendly
 * colours, interactive tooltips and an accessible summary.
 * series: [{ key, label, color, values: number[] }]
 */
export default function LineChart({
  labels = [],
  series = [],
  height = 240,
  formatValue = (value) => value,
  valueLabel = 'Value',
  title = 'Line chart',
}) {
  const [hover, setHover] = useState(null);
  const W = 720;
  const H = height;
  const pad = { top: 16, right: 18, bottom: 30, left: 44 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const allValues = series.flatMap((item) => item.values.map((value) => Number(value) || 0));
  const maxValue = niceMax(Math.max(1, ...allValues));
  const count = Math.max(1, labels.length);
  const stepX = count > 1 ? plotW / (count - 1) : 0;
  const xFor = (index) => (count > 1 ? pad.left + index * stepX : pad.left + plotW / 2);
  const yFor = (value) => pad.top + plotH - (Math.max(0, Number(value) || 0) / maxValue) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((ratio) => Math.round(maxValue * ratio));

  const prepared = useMemo(
    () =>
      series.map((item) => {
        const points = item.values.map((value, index) => ({ x: xFor(index), y: yFor(value) }));
        const line = smoothPath(points);
        const area = points.length
          ? `${line} L ${points[points.length - 1].x} ${pad.top + plotH} L ${points[0].x} ${pad.top + plotH} Z`
          : '';
        return { ...item, points, line, area };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, labels.length, maxValue, height]
  );

  if (!labels.length) {
    return <p className="py-10 text-center text-caption text-fg-muted">No data yet</p>;
  }

  const summary = `${title}. ${series
    .map((item) => `${item.label}: ${item.values.map((value, index) => `${labels[index] || ''} ${formatValue(value)}`).join(', ')}`)
    .join('. ')}`;

  const onMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * W;
    const index = count > 1 ? Math.round((x - pad.left) / stepX) : 0;
    setHover(Math.min(count - 1, Math.max(0, index)));
  };

  const tooltipLeft = hover === null ? 0 : Math.min(78, Math.max(4, (xFor(hover) / W) * 100));

  return (
    <div className="relative">
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-none select-none overflow-visible"
          role="img"
          aria-label={title}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          <title>{summary}</title>
          <defs>
            {prepared.map((item) => (
              <linearGradient key={item.key} id={`line-fill-${item.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={item.color} stopOpacity="0.22" />
                <stop offset="100%" stopColor={item.color} stopOpacity="0" />
              </linearGradient>
            ))}
          </defs>

          {ticks.map((tick) => {
            const y = yFor(tick);
            return (
              <g key={tick}>
                <line
                  x1={pad.left}
                  x2={W - pad.right}
                  y1={y}
                  y2={y}
                  stroke="rgb(var(--line))"
                  strokeDasharray="3 5"
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 9}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-fg-subtle"
                  style={{ fontSize: 10, fontFamily: 'Inter, sans-serif', fontVariantNumeric: 'tabular-nums' }}
                >
                  {formatValue(tick)}
                </text>
              </g>
            );
          })}

          {labels.map((label, index) => (
            <text
              key={`${label}-${index}`}
              x={xFor(index)}
              y={H - 8}
              textAnchor="middle"
              className="fill-fg-subtle"
              style={{ fontSize: 10, fontFamily: 'Inter, sans-serif' }}
            >
              {label}
            </text>
          ))}

          {prepared.map((item) => (
            <g key={item.key}>
              {item.area && <path d={item.area} fill={`url(#line-fill-${item.key})`} />}
              <path d={item.line} fill="none" stroke={item.color} strokeWidth="2.4" strokeLinecap="round" />
            </g>
          ))}

          {hover !== null && (
            <line
              x1={xFor(hover)}
              x2={xFor(hover)}
              y1={pad.top}
              y2={pad.top + plotH}
              stroke="rgb(var(--line-strong))"
              strokeWidth="1"
            />
          )}

          {prepared.map((item) =>
            item.points.map((point, index) => {
              const active = hover === index;
              if (!active && hover !== null) return null;
              return (
                <circle
                  key={`${item.key}-${index}`}
                  cx={point.x}
                  cy={point.y}
                  r={active ? 4.5 : 2.5}
                  fill="rgb(var(--surface))"
                  stroke={item.color}
                  strokeWidth={active ? 3 : 2}
                />
              );
            })
          )}
        </svg>

        {hover !== null && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-[8.5rem] -translate-x-1/2 rounded-lg border border-line bg-surface-elevated px-3 py-2 text-caption shadow-lg"
            style={{ left: `${tooltipLeft}%` }}
            role="status"
          >
            <p className="font-semibold text-fg">{labels[hover]}</p>
            <ul className="mt-1 space-y-0.5">
              {prepared.map((item) => (
                <li key={item.key} className="flex items-center gap-1.5 text-fg-muted">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <span className="tabular font-semibold text-fg">{formatValue(item.values[hover])}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <ul className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-fg-muted">
        {series.map((item) => (
          <li key={item.key} className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} aria-hidden="true" />
            {item.label}
          </li>
        ))}
        <li className="ml-auto text-fg-subtle">{valueLabel}</li>
      </ul>
    </div>
  );
}
