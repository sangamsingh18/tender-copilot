import BrandMark from '../BrandMark.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Illustrative interface previews built from BidQuiver design tokens and real layout proportions.
 * Every figure and label is example data and is captioned clearly as illustrative.
 */

const NAV_ITEMS = ['Overview', 'Tenders', 'Documents', 'AI Chat', 'Compliance', 'Risk', 'Bids', 'Finance', 'Analytics'];

function Chrome({ children, title = 'BidQuiver Workspace', activeNav = 'Tenders' }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-xl">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-primary/70 to-transparent"
      />
      <div className="flex h-10 items-center gap-2 border-b border-line bg-[#14171299] dark:bg-[#141712] px-4">
        <span className="flex gap-1.5" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
          <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        </span>
        <span className="mx-auto truncate rounded-md border border-line bg-surface px-3 py-0.5 text-[11px] font-medium text-fg-subtle">
          {title}
        </span>
        <span className="hidden rounded border border-primary/25 bg-primary-soft px-1.5 py-0.5 text-[10px] font-medium text-primary sm:inline">
          Example
        </span>
      </div>
      <div className="flex min-h-[300px]">
        <div className="hidden w-40 shrink-0 border-r border-line bg-bg-subtle p-3 sm:block">
          <div className="mb-4 flex items-center gap-2 px-1.5">
            <BrandMark variant="mark" size={18} />
            <span className="text-[12px] font-semibold tracking-[-0.01em] text-fg">BidQuiver</span>
          </div>
          <div className="space-y-0.5">
            {NAV_ITEMS.map((label) => {
              const active = label === activeNav;
              return (
                <div
                  key={label}
                  className={cn(
                    'flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px]',
                    active ? 'bg-primary-soft font-medium text-primary' : 'text-fg-muted'
                  )}
                >
                  <span
                    className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-primary' : 'bg-line-strong')}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="min-w-0 flex-1 bg-bg p-4 sm:p-5">{children}</div>
      </div>
    </div>
  );
}

function Kpi({ label, value, tone = 'text-fg' }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <p className="text-[11px] text-fg-subtle">{label}</p>
      <p className={cn('mt-1 text-base font-semibold tabular', tone)}>{value}</p>
    </div>
  );
}

function DashboardPreview() {
  return (
    <Chrome title="BidQuiver · Overview" activeNav="Overview">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-fg">Overview</p>
          <p className="text-[11px] text-fg-subtle">Sample tender pipeline and review queue</p>
        </div>
        <span className="rounded-lg bg-primary-solid px-2.5 py-1 text-[11px] font-semibold text-ink-950">
          New tender
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Kpi label="Tenders" value="24" />
        <Kpi label="In progress" value="6" tone="text-primary" />
        <Kpi label="Approved" value="11" tone="text-success" />
        <Kpi label="Knowledge docs" value="38" />
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-[1.5fr_1fr]">
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-[11px] font-medium text-fg">Bid throughput</p>
            <span className="font-mono text-[10px] text-fg-subtle">Last 6 months</span>
          </div>
          <div className="flex h-20 items-end gap-2">
            {[
              { m: 'Jul', h: 38, active: false },
              { m: 'Aug', h: 62, active: false },
              { m: 'Sep', h: 48, active: false },
              { m: 'Oct', h: 76, active: false },
              { m: 'Nov', h: 56, active: false },
              { m: 'Dec', h: 88, active: true },
            ].map((bar) => (
              <div key={bar.m} className="flex flex-1 flex-col items-center gap-1">
                <span
                  className={cn('w-full rounded-t', bar.active ? 'bg-primary-solid' : 'bg-line-strong/80')}
                  style={{ height: `${Math.round(bar.h * 0.6)}px` }}
                  aria-hidden="true"
                />
                <span className="font-mono text-[10px] text-fg-subtle">{bar.m}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3">
          <p className="mb-2.5 text-[11px] font-medium text-fg">Bid lifecycle</p>
          <div className="space-y-2.5">
            {[
              ['Approved', 'bg-success', 'w-2/3', '11'],
              ['Review', 'bg-primary-solid', 'w-1/2', '7'],
              ['Draft', 'bg-line-strong', 'w-1/3', '6'],
            ].map(([label, color, width, count]) => (
              <div key={label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-fg-muted">{label}</span>
                  <span className="font-medium tabular text-fg">{count}</span>
                </div>
                <span className="block h-1.5 w-full rounded-full bg-surface-muted">
                  <span className={cn('block h-1.5 rounded-full', color, width)} />
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 rounded-lg border border-line bg-surface p-3">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[11px] font-medium text-fg">Review queue</p>
          <span className="font-mono text-[10px] text-fg-subtle">2 pending</span>
        </div>
        <div className="divide-y divide-line">
          {[
            ['Smart Grid Modernization RFP', 'Under review', 'text-primary bg-primary-soft'],
            ['Regional Fiber Network Tender', 'Needs information', 'text-warning bg-warning-soft'],
          ].map(([label, state, tone]) => (
            <div key={label} className="flex items-center justify-between gap-2 py-1.5 text-[11px]">
              <span className="truncate font-medium text-fg">{label}</span>
              <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium', tone)}>{state}</span>
            </div>
          ))}
        </div>
      </div>
    </Chrome>
  );
}

function AnalysisPreview() {
  return (
    <Chrome title="BidQuiver · Document Analysis" activeNav="Documents">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-fg">Extracted text</p>
            <span className="font-mono text-[10px] text-fg-subtle">Page 14</span>
          </div>
          <div className="mt-3 space-y-2">
            {[
              '4.2 Security & Information Governance',
              'The bidder shall hold a valid ISO 27001 certificate covering managed operations.',
              'Supporting evidence must remain valid through contract award.',
            ].map((line, index) => (
              <p
                key={index}
                className={cn(
                  'rounded px-2 py-1 text-[11px] leading-snug',
                  index === 1 ? 'bg-primary-soft text-fg' : 'text-fg-muted'
                )}
              >
                {line}
              </p>
            ))}
          </div>
          <span className="mt-3 inline-flex rounded-full bg-warning-soft px-2 py-0.5 text-[10px] font-medium text-warning">
            Scanned page flagged on p.22
          </span>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold text-fg">Requirements</p>
            <span className="font-mono text-[10px] text-fg-subtle">30 found</span>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {[
              ['ISO 27001 certificate', 'bg-success', 'p.14'],
              ['5 years sector experience', 'bg-success', 'p.18'],
              ['Performance bond 10%', 'bg-warning', 'p.27'],
              ['Regional support desk', 'bg-line-strong', 'p.31'],
            ].map(([label, tone, page]) => (
              <li key={label} className="flex items-center gap-2 py-2 text-[11px]">
                <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', tone)} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate text-fg">{label}</span>
                <span className="font-mono text-[10px] text-fg-subtle">{page}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Chrome>
  );
}

function AssistantPreview() {
  return (
    <Chrome title="BidQuiver · AI Assistant" activeNav="AI Chat">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-fg">Tender assistant</p>
          <p className="text-[11px] text-fg-subtle">Scoped to the selected tender · streamed responses</p>
        </div>
        <span className="rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[10px] text-fg-subtle">
          Example thread
        </span>
      </div>
      <div className="space-y-3">
        <div className="ml-auto max-w-[85%] rounded-xl rounded-tr-sm border border-line-strong bg-surface-elevated px-3 py-2 text-[11px] leading-relaxed text-fg">
          What certifications does the tender require, and what evidence is on page 14?
        </div>
        <div className="flex gap-2">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-primary/25 bg-primary-soft text-[10px] font-semibold text-primary">
            AI
          </span>
          <div className="max-w-[88%] rounded-xl rounded-tl-sm border border-line bg-surface px-3 py-2.5">
            <p className="text-[11px] leading-relaxed text-fg-muted">
              Section 4.2 requires a valid ISO 27001 certificate covering managed operations, with
              evidence valid through contract award.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded-md border border-primary/25 bg-primary-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                [D1 · p.14]
              </span>
              <span className="rounded-md border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-subtle">
                [D1 · p.22 scanned]
              </span>
            </div>
            <p className="mt-2 text-[10px] text-fg-subtle">
              Evidence search returned 2 matching passages · no unsupported claims added
            </p>
          </div>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {['Summarise evaluation criteria', 'List mandatory certificates', 'Draft clarification questions'].map(
          (chip) => (
            <span
              key={chip}
              className="rounded-full border border-line bg-surface px-2.5 py-1 text-[10px] text-fg-muted"
            >
              {chip}
            </span>
          )
        )}
      </div>
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 py-2 text-[11px] text-fg-subtle">
        <span className="flex-1 truncate">Ask about this tender…</span>
        <span className="rounded-md bg-primary-solid px-2 py-1 text-[10px] font-semibold text-ink-950">Send</span>
      </div>
    </Chrome>
  );
}

function CompliancePreview() {
  return (
    <Chrome title="BidQuiver · Compliance Assessment" activeNav="Compliance">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface p-3">
        <div>
          <p className="text-[11px] text-fg-subtle">Weighted compliance score</p>
          <p className="text-xl font-semibold tabular text-fg">86%</p>
        </div>
        <span className="rounded-full bg-warning-soft px-2.5 py-1 text-[11px] font-medium text-warning">
          Incomplete evidence
        </span>
      </div>
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        {[
          ['Financial capacity', 'Compliant', 'text-success bg-success-soft'],
          ['Technical capability', 'Compliant', 'text-success bg-success-soft'],
          ['Certifications', 'Partially compliant', 'text-warning bg-warning-soft'],
          ['Local presence', 'Not verifiable', 'text-danger bg-danger-soft'],
          ['Insurance cover', 'Compliant', 'text-success bg-success-soft'],
        ].map(([label, state, tone], index) => (
          <div
            key={label}
            className={cn(
              'flex items-center justify-between gap-2 px-3 py-2 text-[11px]',
              index > 0 && 'border-t border-line'
            )}
          >
            <span className="font-medium text-fg">{label}</span>
            <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-medium', tone)}>{state}</span>
          </div>
        ))}
      </div>
    </Chrome>
  );
}

function RiskPreview() {
  return (
    <Chrome title="BidQuiver · Risk Analysis" activeNav="Risk">
      <div className="mb-3 grid grid-cols-3 gap-2.5">
        <Kpi label="Risk score" value="48 / 100" tone="text-warning" />
        <Kpi label="High findings" value="2" tone="text-danger" />
        <Kpi label="Needs review" value="3" tone="text-fg" />
      </div>
      <div className="space-y-2">
        {[
          {
            title: 'Uncapped liquidated damages on delivery delay',
            meta: 'Contractual · p.41',
            level: 'High',
            tone: 'bg-danger-soft text-danger',
          },
          {
            title: '120-day payment term after acceptance certificate',
            meta: 'Financial · p.52',
            level: 'Medium',
            tone: 'bg-warning-soft text-warning',
          },
          {
            title: 'Mandatory 24×7 standby support clause',
            meta: 'Delivery · p.63',
            level: 'Medium',
            tone: 'bg-warning-soft text-warning',
          },
        ].map((item) => (
          <div key={item.title} className="rounded-lg border border-line bg-surface p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-fg">{item.title}</p>
                <p className="mt-0.5 font-mono text-[10px] text-fg-subtle">{item.meta}</p>
              </div>
              <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium', item.tone)}>
                {item.level}
              </span>
            </div>
          </div>
        ))}
      </div>
    </Chrome>
  );
}

function BidPreview() {
  return (
    <Chrome title="BidQuiver · Bid Generation" activeNav="Bids">
      <div className="grid gap-3 sm:grid-cols-[0.85fr_1.55fr]">
        <div className="rounded-lg border border-line bg-surface p-2">
          <p className="px-2 pb-1.5 text-[11px] font-medium text-fg-subtle">Proposal sections</p>
          {['Executive summary', 'Company profile', 'Methodology', 'Quality plan', 'Pricing schedule'].map(
            (label, index) => (
              <div
                key={label}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2 py-1.5 text-[11px]',
                  index === 0 ? 'bg-primary-soft font-medium text-primary' : 'text-fg-muted'
                )}
              >
                <span
                  className={cn('h-1.5 w-1.5 rounded-full', index < 2 ? 'bg-success' : 'bg-line-strong')}
                  aria-hidden="true"
                />
                <span className="truncate">{label}</span>
              </div>
            )
          )}
        </div>
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold text-fg">Executive summary</p>
            <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">
              Grounded
            </span>
          </div>
          <p className="mt-2 text-[11px] leading-relaxed text-fg-muted">
            Our delivery plan addresses every mandatory specification using documented project history
            and verified quality credentials from the company knowledge base.
          </p>
          <div className="mt-3 rounded-md border border-line bg-surface-muted p-2.5">
            <p className="font-mono text-[10px] font-medium text-primary">Citation [D2 · p.7]</p>
            <p className="mt-0.5 text-[11px] leading-snug text-fg-muted">
              ISO 27001 certification record · verified in company knowledge base
            </p>
          </div>
          <div className="mt-2.5">
            <span className="inline-flex rounded bg-warning-soft px-2 py-0.5 font-mono text-[10px] font-medium text-warning">
              [COMPANY INFORMATION REQUIRED]
            </span>
          </div>
        </div>
      </div>
    </Chrome>
  );
}

function FinancePreview() {
  return (
    <Chrome title="BidQuiver · Financial Builder" activeNav="Finance">
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <div className="grid min-w-[400px] grid-cols-[1.6fr_0.5fr_0.8fr_0.5fr_0.8fr] gap-2 bg-surface-muted px-3 py-2 text-[11px] font-medium text-fg-subtle">
          <span>Item</span>
          <span>Qty</span>
          <span>Unit price</span>
          <span>Tax</span>
          <span className="text-right">Total</span>
        </div>
        {[
          ['Systems design', '1', '480,000.00', '18%', '566,400.00'],
          ['Equipment supply', '4', '215,500.00', '18%', '1,017,160.00'],
          ['Field installation', '120', '1,850.00', '18%', '261,960.00'],
          ['Operator training', '8', '4,200.00', '0%', '33,600.00'],
        ].map((row, index) => (
          <div
            key={row[0]}
            className={cn(
              'grid min-w-[400px] grid-cols-[1.6fr_0.5fr_0.8fr_0.5fr_0.8fr] gap-2 px-3 py-2 text-[11px] text-fg-muted',
              index > 0 && 'border-t border-line'
            )}
          >
            <span className="truncate font-medium text-fg">{row[0]}</span>
            <span className="tabular">{row[1]}</span>
            <span className="tabular">{row[2]}</span>
            <span className="tabular">{row[3]}</span>
            <span className="text-right font-medium tabular text-fg">{row[4]}</span>
          </div>
        ))}
      </div>
      <div className="ml-auto mt-3 w-56 space-y-1.5 rounded-lg border border-line bg-surface px-3 py-2.5">
        <div className="flex justify-between text-[11px] text-fg-muted">
          <span>Subtotal</span>
          <span className="tabular">1,594,400.00</span>
        </div>
        <div className="flex justify-between text-[11px] text-fg-muted">
          <span>Tax</span>
          <span className="tabular">286,992.00</span>
        </div>
        <div className="flex justify-between border-t border-line pt-1.5 text-[12px] font-semibold text-fg">
          <span>Grand total</span>
          <span className="tabular">1,881,392.00</span>
        </div>
      </div>
      <p className="mt-2 text-right text-[10px] text-fg-subtle">
        Example schedule · Server-side decimal minor units
      </p>
    </Chrome>
  );
}

function AnalyticsPreview() {
  return (
    <Chrome title="BidQuiver · Analytics" activeNav="Analytics">
      <div className="mb-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Kpi label="Total tenders" value="24" />
        <Kpi label="Win pipeline value" value="4.2M" tone="text-primary" />
        <Kpi label="Avg. compliance" value="86%" tone="text-success" />
        <Kpi label="High risks open" value="5" tone="text-warning" />
      </div>
      <div className="grid gap-2.5 sm:grid-cols-[1.55fr_1fr]">
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-[11px] font-medium text-fg">Tenders by month</p>
            <div className="flex items-center gap-3 text-[10px] text-fg-subtle">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" /> Created
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-primary/30" aria-hidden="true" /> Approved
              </span>
            </div>
          </div>
          <div className="flex h-24 items-end gap-2">
            {[
              ['Jul', 42, 20],
              ['Aug', 58, 32],
              ['Sep', 46, 22],
              ['Oct', 72, 44],
              ['Nov', 64, 38],
              ['Dec', 92, 60],
            ].map(([month, created, approved], index) => (
              <div key={month} className="flex flex-1 flex-col items-center gap-1">
                <div className="flex h-16 w-full items-end justify-center gap-1">
                  <span
                    className="w-2/5 rounded-t bg-primary/30"
                    style={{ height: `${approved}%` }}
                    aria-hidden="true"
                  />
                  <span
                    className={cn('w-2/5 rounded-t', index === 5 ? 'bg-primary-solid' : 'bg-primary/70')}
                    style={{ height: `${created}%` }}
                    aria-hidden="true"
                  />
                </div>
                <span className="font-mono text-[10px] text-fg-subtle">{month}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3">
          <p className="mb-2 text-[11px] font-medium text-fg">Bid status split</p>
          <div className="space-y-2">
            {[
              ['Approved', '11', 'bg-success', 'w-[46%]'],
              ['Under review', '7', 'bg-primary-solid', 'w-[29%]'],
              ['Draft', '6', 'bg-line-strong', 'w-[25%]'],
            ].map(([label, count, color, width]) => (
              <div key={label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-fg-muted">
                    <span className={cn('h-1.5 w-1.5 rounded-full', color)} aria-hidden="true" />
                    {label}
                  </span>
                  <span className="font-medium tabular text-fg">{count}</span>
                </div>
                <span className="block h-1.5 w-full rounded-full bg-surface-muted">
                  <span className={cn('block h-1.5 rounded-full', color, width)} />
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 border-t border-line pt-2 text-[10px] text-fg-subtle">
            Workspace analytics computed from stored tender records
          </p>
        </div>
      </div>
    </Chrome>
  );
}

const VARIANTS = {
  dashboard: DashboardPreview,
  analysis: AnalysisPreview,
  assistant: AssistantPreview,
  compliance: CompliancePreview,
  risk: RiskPreview,
  bid: BidPreview,
  finance: FinancePreview,
  analytics: AnalyticsPreview,
};

export default function AppPreview({ variant = 'dashboard', caption, className = '' }) {
  const Preview = VARIANTS[variant] || DashboardPreview;
  return (
    <figure className={cn('not-prose', className)}>
      <Preview />
      <figcaption className="mt-2.5 text-center text-caption text-fg-subtle">
        {caption || 'Illustrative interface preview using example data'}
      </figcaption>
    </figure>
  );
}
