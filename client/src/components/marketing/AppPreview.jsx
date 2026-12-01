import { cn } from '../../utils/cn.js';

/**
 * Illustrative interface previews built from design tokens.
 * Every label is sample content and is captioned as such next to the preview.
 */

function Chrome({ children, title = 'Tender Copilot' }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-lg">
      <div className="flex h-9 items-center gap-2 border-b border-line bg-surface-muted px-3">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="h-2 w-2 rounded-full bg-line-strong" />
          <span className="h-2 w-2 rounded-full bg-line-strong" />
        </span>
        <span className="mx-auto rounded-md bg-surface px-3 py-0.5 text-[9px] text-fg-subtle ring-1 ring-inset ring-line">
          {title}
        </span>
        <span className="h-2 w-8 rounded-full bg-line-strong/60" aria-hidden="true" />
      </div>
      <div className="flex min-h-[280px]">
        <div className="hidden w-32 shrink-0 border-r border-line bg-surface p-3 sm:block">
          <div className="mb-4 flex items-center gap-1.5">
            <span className="h-4 w-4 rounded bg-primary" aria-hidden="true" />
            <span className="h-1.5 w-14 rounded-full bg-line-strong" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            {['Overview', 'Tenders', 'My bids', 'Company', 'Documents'].map((label, index) => (
              <div
                key={label}
                className={cn(
                  'flex items-center gap-1.5 rounded px-1.5 py-1',
                  index === 1 ? 'bg-primary-soft' : ''
                )}
              >
                <span
                  className={cn('h-2 w-2 rounded-sm', index === 1 ? 'bg-primary' : 'bg-line-strong')}
                  aria-hidden="true"
                />
                <span
                  className={cn(
                    'text-[8px]',
                    index === 1 ? 'font-medium text-primary' : 'text-fg-subtle'
                  )}
                >
                  {label}
                </span>
              </div>
            ))}
          </div>
        </div>
        <div className="min-w-0 flex-1 p-4">{children}</div>
      </div>
    </div>
  );
}

function Kpi({ label, value, tone = 'text-fg' }) {
  return (
    <div className="rounded-md border border-line bg-surface p-2">
      <p className="text-[7px] uppercase tracking-wider text-fg-subtle">{label}</p>
      <p className={cn('mt-1 text-[13px] font-semibold tabular', tone)}>{value}</p>
    </div>
  );
}

function DashboardPreview() {
  return (
    <Chrome>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-[11px] font-semibold text-fg">Overview</p>
          <p className="text-[8px] text-fg-subtle">Workspace summary</p>
        </div>
        <span className="rounded bg-primary px-2 py-0.5 text-[8px] font-medium text-white">New tender</span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        <Kpi label="Tenders" value="24" />
        <Kpi label="In progress" value="6" tone="text-primary" />
        <Kpi label="Approved" value="11" tone="text-success" />
        <Kpi label="Knowledge" value="38" />
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-[1.5fr_1fr]">
        <div className="rounded-md border border-line p-2">
          <p className="mb-2 text-[8px] font-medium text-fg-muted">Tender pipeline</p>
          <div className="flex h-16 items-end gap-1.5">
            {[38, 62, 45, 78, 54, 88].map((height, index) => (
              <span
                key={index}
                className="flex-1 rounded-t bg-primary/80"
                style={{ height: `${height}%` }}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
        <div className="rounded-md border border-line p-2">
          <p className="mb-2 text-[8px] font-medium text-fg-muted">Bid status</p>
          <div className="space-y-1.5">
            {[
              ['Approved', 'bg-success', 'w-2/3'],
              ['Review', 'bg-primary', 'w-1/3'],
              ['Draft', 'bg-line-strong', 'w-1/4'],
            ].map(([label, color, width]) => (
              <div key={label} className="flex items-center gap-1.5">
                <span className="w-10 text-[7px] text-fg-subtle">{label}</span>
                <span className="h-1 flex-1 rounded-full bg-surface-muted">
                  <span className={cn('block h-1 rounded-full', color, width)} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Chrome>
  );
}

function AnalysisPreview() {
  return (
    <Chrome title="Tender analysis">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-md border border-line p-2">
          <p className="text-[8px] font-medium text-fg-muted">Extracted text · page 14</p>
          <div className="mt-2 space-y-1">
            {[100, 92, 96, 74, 88, 82, 60].map((width, index) => (
              <span
                key={index}
                className={cn('block h-1 rounded-full', index === 3 ? 'bg-warning/50' : 'bg-line-strong/50')}
                style={{ width: `${width}%` }}
                aria-hidden="true"
              />
            ))}
          </div>
          <span className="mt-2 inline-block rounded bg-warning-soft px-1.5 py-0.5 text-[7px] font-medium text-warning">
            Scanned page detected
          </span>
        </div>
        <div className="rounded-md border border-line p-2">
          <p className="text-[8px] font-medium text-fg-muted">Requirements · 30 extracted</p>
          <ul className="mt-2 space-y-1.5">
            {[
              ['ISO 27001 certificate', 'bg-success'],
              ['5 years rail experience', 'bg-success'],
              ['Performance bond 10%', 'bg-warning'],
              ['Local support centre', 'bg-line-strong'],
            ].map(([label, tone]) => (
              <li key={label} className="flex items-center gap-1.5">
                <span className={cn('h-1.5 w-1.5 rounded-full', tone)} aria-hidden="true" />
                <span className="text-[8px] text-fg-muted">{label}</span>
                <span className="ml-auto text-[7px] text-fg-subtle">p.14</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Chrome>
  );
}

function CompliancePreview() {
  return (
    <Chrome title="Compliance matrix">
      <div className="mb-3 flex items-center justify-between rounded-md border border-line bg-surface-muted p-2.5">
        <div>
          <p className="text-[8px] uppercase tracking-wider text-fg-subtle">Weighted score</p>
          <p className="text-[15px] font-semibold text-fg">86%</p>
        </div>
        <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[8px] font-medium text-warning">
          Evidence gap
        </span>
      </div>
      <div className="overflow-hidden rounded-md border border-line">
        {[
          ['Financial capacity', 'Verified', 'text-success bg-success-soft'],
          ['Technical capability', 'Verified', 'text-success bg-success-soft'],
          ['Certifications', 'Partial', 'text-warning bg-warning-soft'],
          ['Local presence', 'Missing', 'text-danger bg-danger-soft'],
          ['Insurance cover', 'Verified', 'text-success bg-success-soft'],
        ].map(([label, state, tone], index) => (
          <div
            key={label}
            className={cn('flex items-center gap-2 px-2 py-1.5', index > 0 && 'border-t border-line')}
          >
            <span className="flex-1 text-[8px] text-fg-muted">{label}</span>
            <span className={cn('rounded px-1.5 py-0.5 text-[7px] font-medium', tone)}>{state}</span>
          </div>
        ))}
      </div>
    </Chrome>
  );
}

function BidPreview() {
  return (
    <Chrome title="Bid workspace">
      <div className="grid gap-2 sm:grid-cols-[0.9fr_1.6fr]">
        <div className="rounded-md border border-line p-1.5">
          <p className="px-1 pb-1 text-[7px] uppercase tracking-wider text-fg-subtle">Sections</p>
          {['Executive summary', 'Company profile', 'Methodology', 'Quality plan', 'Pricing'].map((label, index) => (
            <div
              key={label}
              className={cn(
                'flex items-center gap-1.5 rounded px-1.5 py-1',
                index === 0 ? 'bg-primary-soft' : ''
              )}
            >
              <span
                className={cn('h-1.5 w-1.5 rounded-full', index < 2 ? 'bg-success' : 'bg-line-strong')}
                aria-hidden="true"
              />
              <span className={cn('truncate text-[8px]', index === 0 ? 'text-primary' : 'text-fg-muted')}>
                {label}
              </span>
            </div>
          ))}
        </div>
        <div className="rounded-md border border-line p-2">
          <p className="text-[8px] font-semibold text-fg">Executive summary</p>
          <div className="mt-2 space-y-1">
            {[100, 96, 98, 88, 94, 72, 90].map((width, index) => (
              <span
                key={index}
                className="block h-1 rounded-full bg-line-strong/40"
                style={{ width: `${width}%` }}
                aria-hidden="true"
              />
            ))}
          </div>
          <div className="mt-2 rounded border border-line bg-surface-muted p-1.5">
            <p className="text-[7px] font-medium text-fg-subtle">Evidence [D2 · p.7]</p>
            <p className="mt-0.5 text-[7px] leading-relaxed text-fg-muted">
              ISO 27001 certification held since 2021 · company knowledge base
            </p>
          </div>
          <div className="mt-1.5 flex gap-1">
            <span className="rounded bg-warning-soft px-1 py-0.5 text-[6px] font-medium text-warning">
              [COMPANY INFORMATION REQUIRED]
            </span>
            <span className="rounded bg-success-soft px-1 py-0.5 text-[6px] font-medium text-success">
              Grounded
            </span>
          </div>
        </div>
      </div>
    </Chrome>
  );
}

function FinancePreview() {
  return (
    <Chrome title="Financial proposal">
      <div className="overflow-hidden rounded-md border border-line">
        <div className="grid grid-cols-[1.6fr_0.5fr_0.7fr_0.5fr_0.7fr] gap-1 bg-surface-muted px-2 py-1.5 text-[7px] uppercase tracking-wider text-fg-subtle">
          <span>Item</span>
          <span>Qty</span>
          <span>Unit price</span>
          <span>Tax</span>
          <span className="text-right">Total</span>
        </div>
        {[
          ['Signalling design', '1', '480,000.00', '18%', '566,400.00'],
          ['Interlocking supply', '4', '215,500.00', '18%', '1,017,160.00'],
          ['Installation', '120', '1,850.00', '18%', '261,960.00'],
          ['Training', '8', '4,200.00', '0%', '33,600.00'],
        ].map((row, index) => (
          <div
            key={row[0]}
            className={cn(
              'grid grid-cols-[1.6fr_0.5fr_0.7fr_0.5fr_0.7fr] gap-1 px-2 py-1.5 text-[8px] text-fg-muted',
              index > 0 && 'border-t border-line'
            )}
          >
            <span className="truncate">{row[0]}</span>
            <span className="tabular">{row[1]}</span>
            <span className="tabular">{row[2]}</span>
            <span className="tabular">{row[3]}</span>
            <span className="text-right tabular text-fg">{row[4]}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 ml-auto w-48 space-y-1 rounded-md border border-line bg-surface-muted px-2 py-1.5">
        <div className="flex justify-between text-[8px] text-fg-muted">
          <span>Subtotal</span>
          <span className="tabular">1,594,400.00</span>
        </div>
        <div className="flex justify-between text-[8px] text-fg-muted">
          <span>Tax</span>
          <span className="tabular">286,992.00</span>
        </div>
        <div className="flex justify-between border-t border-line pt-1 text-[9px] font-semibold text-fg">
          <span>Grand total</span>
          <span className="tabular">1,881,392.00</span>
        </div>
      </div>
      <p className="mt-1.5 text-right text-[7px] text-fg-subtle">Totals computed server-side in decimal minor units</p>
    </Chrome>
  );
}

const VARIANTS = {
  dashboard: DashboardPreview,
  analysis: AnalysisPreview,
  compliance: CompliancePreview,
  bid: BidPreview,
  finance: FinancePreview,
};

export default function AppPreview({ variant = 'dashboard', caption, className = '' }) {
  const Preview = VARIANTS[variant] || DashboardPreview;
  return (
    <figure className={cn('not-prose', className)}>
      <Preview />
      <figcaption className="mt-2 text-center text-[11px] text-fg-subtle">
        {caption || 'Illustrative interface preview — sample data'}
      </figcaption>
    </figure>
  );
}
