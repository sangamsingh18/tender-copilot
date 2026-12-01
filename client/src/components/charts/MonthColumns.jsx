import { cn } from '../../utils/cn.js';

/**
 * rows: [{ month, label, count, approved }]
 * Height is relative to the largest value in the series.
 */
export default function MonthColumns({ rows = [], height = 128 }) {
  const max = Math.max(1, ...rows.map((row) => Number(row.count) || 0));

  if (!rows.length) {
    return <p className="py-8 text-center text-caption text-fg-muted">No throughput data yet</p>;
  }

  return (
    <div>
      <div className="flex items-end gap-2" style={{ height }} role="img" aria-label="Bids created per month">
        {rows.map((row) => {
          const count = Number(row.count) || 0;
          const approved = Number(row.approved) || 0;
          const heightPercent = Math.max(2, Math.round((count / max) * 100));
          const approvedPercent = count ? Math.round((approved / count) * 100) : 0;
          return (
            <div key={row.month} className="group flex h-full flex-1 flex-col justify-end gap-1">
              <span className="text-center text-[10px] tabular font-medium text-fg-subtle opacity-0 transition group-hover:opacity-100">
                {count}
              </span>
              <div
                className="relative w-full overflow-hidden rounded-t-md bg-surface-muted ring-1 ring-inset ring-line"
                style={{ height: `${heightPercent}%` }}
                title={`${row.label}: ${count} bid${count === 1 ? '' : 's'}, ${approved} approved`}
              >
                <div className="absolute inset-x-0 bottom-0 h-full bg-primary/15" aria-hidden="true" />
                <div
                  className={cn('absolute inset-x-0 bottom-0 rounded-t-md bg-primary transition-[height] duration-500')}
                  style={{ height: `${Math.max(approvedPercent, approved ? 4 : 0)}%` }}
                  aria-hidden="true"
                />
              </div>
              <span className="text-center text-[10px] text-fg-subtle">{row.label}</span>
            </div>
          );
        })}
      </div>
      <p className="mt-3 flex items-center gap-3 text-[11px] text-fg-subtle">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" /> Created
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-primary/20" aria-hidden="true" /> Approved share
        </span>
      </p>
    </div>
  );
}
