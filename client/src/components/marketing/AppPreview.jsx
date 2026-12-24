import BrandMark from '../BrandMark.jsx';
import { cn } from '../../utils/cn.js';

/**
 * Illustrative interface previews built from BidQuiver design tokens and real layout proportions.
 * Every figure and label is example data and is captioned clearly as illustrative.
 */

const NAV_ITEMS = ['Overview', 'Tenders', 'Documents', 'AI Chat', 'Compliance', 'Risk', 'Bids', 'Finance', 'Analytics'];

function Chrome({ children, title = 'BidQuiver Workspace', activeNav = 'Tenders' }) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-line-strong bg-surface shadow-lg">
      <div className="flex h-10 items-center gap-2 border-b border-line bg-[#F8FAFC] px-4 dark:bg-bg-subtle">
        <span className="flex shrink-0 gap-2" aria-hidden="true">
          <span className="h-3 w-3 rounded-full bg-[#FF5F57] ring-1 ring-inset ring-black/10" />
          <span className="h-3 w-3 rounded-full bg-[#FFBD2E] ring-1 ring-inset ring-black/10" />
          <span className="h-3 w-3 rounded-full bg-[#28C840] ring-1 ring-inset ring-black/10" />
        </span>
        <span className="mx-auto truncate rounded border border-line bg-surface px-3 py-0.5 font-mono text-[10px] text-fg-subtle">
          {title}
        </span>
        <span className="hidden rounded border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-accent sm:inline">
          Example
        </span>
      </div>
      <div className="flex min-h-[300px]">
        <div className="hidden w-40 shrink-0 bg-[rgb(var(--sidebar-bg))] p-3 text-[#F8FAFC] dark:bg-[#09090B] sm:block">
          <div className="mb-4 flex items-center gap-2 px-1.5">
            <BrandMark variant="mark" tone="dark" size={18} />
            <span className="font-heading text-[12px] font-bold tracking-[-0.01em] text-[#F8FAFC]">BidQuiver</span>
          </div>
          <div className="space-y-0.5">
            {NAV_ITEMS.map((label) => {
              const active = label === activeNav;
              return (
                <div
                  key={label}
                  className={cn(
                    'relative flex items-center gap-2 rounded px-2 py-1.5 text-[11px]',
                    active ? 'bg-white/[0.14] font-semibold text-white' : 'text-[#94A3B8]'
                  )}
                >
                  {active && (
                    <span className="absolute inset-y-1 left-0 w-[2px] rounded-full bg-[#7DD3FC]" aria-hidden="true" />
                  )}
                  <span
                    className={cn('h-1.5 w-1.5 rounded-full', active ? 'bg-[#7DD3FC]' : 'bg-white/30')}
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

function Kpi({ label, value, tone = 'text-fg', hint }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-3">
      <p className="text-[11px] text-fg-subtle">{label}</p>
      <p className={cn('mt-1 font-heading text-base font-semibold tabular', tone)}>{value}</p>
      {hint && <p className="mt-0.5 text-[10px] text-fg-subtle">{hint}</p>}
    </div>
  );
}

function DashboardPreview() {
  return (
    <Chrome title="BidQuiver · Dashboard" activeNav="Overview">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <p className="font-heading text-sm font-semibold text-fg">Dashboard overview</p>
          <p className="text-[11px] text-fg-subtle">Sample tender pipeline and review queue</p>
        </div>
        <span className="rounded-md bg-primary-solid px-2.5 py-1 text-[11px] font-semibold text-on-primary">
          New tender
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <Kpi label="Tenders" value="24" hint="All records" />
        <Kpi label="In progress" value="6" tone="text-accent" hint="Active work" />
        <Kpi label="Avg. compliance" value="86%" tone="text-accent" hint="Weighted" />
        <Kpi label="Knowledge docs" value="38" hint="Evidence library" />
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-[1.5fr_1fr]">
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-[11px] font-medium text-fg">Tender activity</p>
            <span className="font-mono text-[10px] text-fg-subtle">Last 6 months</span>
          </div>
          <div className="flex h-20 items-end gap-2">
            {[
              { m: 'Jul', h: 38, tone: 'bg-[#94A3B8]' },
              { m: 'Aug', h: 62, tone: 'bg-[#38BDF8]' },
              { m: 'Sep', h: 48, tone: 'bg-[#0284C7]' },
              { m: 'Oct', h: 76, tone: 'bg-[#8B5CF6]' },
              { m: 'Nov', h: 56, tone: 'bg-[#14B8A6]' },
              { m: 'Dec', h: 88, tone: 'bg-[#F59E0B]' },
            ].map((bar) => (
              <div key={bar.m} className="flex flex-1 flex-col items-center gap-1">
                <span
                  className={cn('w-full rounded-t', bar.tone)}
                  style={{ height: `${Math.round(bar.h * 0.6)}px` }}
                  aria-hidden="true"
                />
                <span className="font-mono text-[10px] text-fg-subtle">{bar.m}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="mb-2.5 flex items-center justify-between">
            <p className="text-[11px] font-medium text-fg">Compliance overview</p>
            <span className="font-mono text-[10px] font-semibold text-accent">86%</span>
          </div>
          <div className="space-y-2.5">
            {[
              ['Compliant', 'bg-[#10B981]', 'w-[68%]', '17'],
              ['Partial', 'bg-[#F59E0B]', 'w-[40%]', '6'],
              ['Non-compliant', 'bg-[#EF4444]', 'w-[16%]', '3'],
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
          <p className="text-[11px] font-medium text-fg">Tender management</p>
          <span className="font-mono text-[10px] text-fg-subtle">Example records</span>
        </div>
        <div className="overflow-hidden rounded-md border border-line">
          <table className="w-full table-fixed text-left text-[11px]">
            <thead className="bg-surface-muted text-[10px] uppercase tracking-[0.08em] text-fg-subtle">
              <tr>
                <th className="px-2.5 py-1.5 font-medium">Tender</th>
                <th className="w-16 px-2.5 py-1.5 font-medium">Due</th>
                <th className="w-28 px-2.5 py-1.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[
                ['Smart Grid Modernization RFP', '12 Jan', 'Under review', 'bg-primary-soft text-accent'],
                ['Regional Fiber Network', '28 Jan', 'Needs info', 'bg-accent-soft text-accent'],
                ['Municipal Water Upgrade', '04 Feb', 'Draft', 'bg-surface-muted text-fg-muted'],
              ].map(([name, due, status, tone]) => (
                <tr key={name}>
                  <td className="truncate px-2.5 py-1.5 font-medium text-fg">{name}</td>
                  <td className="px-2.5 py-1.5 font-mono text-[10px] text-fg-subtle">{due}</td>
                  <td className="px-2.5 py-1.5">
                    <span className={cn('inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-medium', tone)}>
                      {status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Chrome>
  );
}

function AnalysisPreview() {
  return (
    <Chrome title="BidQuiver · Document Intelligence" activeNav="Documents">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="flex items-center justify-between">
            <p className="font-heading text-[11px] font-semibold text-fg">Extracted text</p>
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
                  index === 1 ? 'border-l-2 border-[#38BDF8] bg-primary-soft text-fg' : 'text-fg-muted'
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
            <p className="font-heading text-[11px] font-semibold text-fg">Extracted requirements</p>
            <span className="font-mono text-[10px] text-fg-subtle">30 found</span>
          </div>
          <ul className="mt-3 divide-y divide-line">
            {[
              ['ISO 27001 certificate', 'bg-primary', 'p.14'],
              ['5 years sector experience', 'bg-primary', 'p.18'],
              ['Performance bond 10%', 'bg-[#38BDF8]', 'p.27'],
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
          <p className="font-heading text-sm font-semibold text-fg">Tender assistant</p>
          <p className="text-[11px] text-fg-subtle">Scoped to the selected tender · streamed responses</p>
        </div>
        <span className="rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[10px] text-fg-subtle">
          Example thread
        </span>
      </div>
      <div className="space-y-3">
        <div className="ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-primary-solid px-3 py-2 text-[11px] leading-relaxed text-on-primary">
          What certifications does the tender require, and what evidence is on page 14?
        </div>
        <div className="flex gap-2">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-bg-subtle font-mono text-[10px] font-semibold text-accent">
            AI
          </span>
          <div className="max-w-[88%] rounded-lg rounded-bl-sm border border-line bg-surface px-3 py-2.5">
            <p className="text-[11px] leading-relaxed text-fg-muted">
              Section 4.2 requires a valid ISO 27001 certificate covering managed operations, with
              evidence valid through contract award.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="rounded border border-primary/25 bg-primary-soft px-1.5 py-0.5 font-mono text-[10px] font-medium text-accent">
                [D1 · p.14]
              </span>
              <span className="rounded border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-subtle">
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
      <div className="mt-3 flex items-center gap-2 rounded-lg border border-line bg-surface px-3 py-2">
        <span className="flex-1 truncate text-[10px] text-fg-subtle">Ask a question about this tender…</span>
        <span className="rounded bg-primary-solid px-2 py-1 text-[10px] font-semibold text-on-primary">Send</span>
      </div>
    </Chrome>
  );
}

function CompliancePreview() {
  const rows = [
    ['Financial capacity', '92%', 'w-[92%]', 'bg-primary', 'text-fg'],
    ['Technical capability', '86%', 'w-[86%]', 'bg-primary', 'text-fg'],
    ['Certifications', '64%', 'w-[64%]', 'bg-[#38BDF8]', 'text-accent'],
    ['Local presence', '28%', 'w-[28%]', 'bg-danger', 'text-red-800 dark:text-red-300'],
  ];
  return (
    <Chrome title="BidQuiver · Compliance Assessment" activeNav="Compliance">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-heading text-sm font-semibold text-fg">Compliance matrix</p>
          <p className="text-[11px] text-fg-subtle">Weighted score against company evidence</p>
        </div>
        <span className="rounded-full bg-warning-soft px-2.5 py-0.5 text-[10px] font-medium text-warning">
          Partial evidence
        </span>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1.2fr]">
        <div className="flex flex-col justify-between rounded-lg border border-line bg-surface p-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.1em] text-fg-subtle">Weighted score</p>
            <p className="mt-1 font-heading text-3xl font-semibold tabular text-accent">86%</p>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-1.5 text-center">
            {[
              ['17', 'Compliant', 'text-accent'],
              ['6', 'Partial', 'text-accent'],
              ['3', 'Gaps', 'text-red-800 dark:text-red-300'],
            ].map(([count, label, tone]) => (
              <div key={label} className="rounded-md border border-line bg-bg px-1 py-1.5">
                <p className={cn('font-heading text-sm font-semibold tabular', tone)}>{count}</p>
                <p className="text-[9px] text-fg-subtle">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-2.5 rounded-lg border border-line bg-surface p-3">
          {rows.map(([label, value, width, tone, textTone]) => (
            <div key={label} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-fg-muted">{label}</span>
                <span className={cn('font-medium tabular', textTone)}>{value}</span>
              </div>
              <span className="block h-1.5 w-full rounded-full bg-surface-muted">
                <span className={cn('block h-1.5 rounded-full', width, tone)} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </Chrome>
  );
}

function RiskPreview() {
  const risks = [
    ['Uncapped liquidated damages', 'Contractual · p.41', 'High', 'bg-danger-soft text-red-800 dark:text-red-300'],
    ['120-day payment term', 'Financial · p.52', 'Medium', 'bg-warning-soft text-warning'],
    ['24×7 standby support', 'Delivery · p.63', 'Medium', 'bg-warning-soft text-warning'],
  ];
  return (
    <Chrome title="BidQuiver · Risk Assessment" activeNav="Risk">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-heading text-sm font-semibold text-fg">Risk findings</p>
          <p className="text-[11px] text-fg-subtle">Clause-level findings with source pages</p>
        </div>
        <span className="rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[10px] text-fg-subtle">
          Example
        </span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {[
          ['High', '2', 'text-red-800 dark:text-red-300'],
          ['Medium', '5', 'text-warning'],
          ['Low', '4', 'text-accent'],
        ].map(([label, count, tone]) => (
          <div key={label} className="rounded-lg border border-line bg-surface p-2.5">
            <p className="text-[10px] text-fg-subtle">{label} severity</p>
            <p className={cn('font-heading text-lg font-semibold tabular', tone)}>{count}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 space-y-2">
        {risks.map(([title, meta, level, tone]) => (
          <div key={title} className="flex items-start justify-between gap-2 rounded-lg border border-line bg-surface px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-[11px] font-medium text-fg">{title}</p>
              <p className="mt-0.5 font-mono text-[10px] text-fg-subtle">{meta}</p>
            </div>
            <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium', tone)}>{level}</span>
          </div>
        ))}
      </div>
    </Chrome>
  );
}

function BidPreview() {
  const sections = ['Executive summary', 'Company profile', 'Technical approach', 'Delivery plan', 'Commercial response'];
  return (
    <Chrome title="BidQuiver · Bid Editor" activeNav="Bids">
      <div className="grid gap-3 sm:grid-cols-[0.8fr_1.2fr]">
        <div className="rounded-lg border border-line bg-surface p-2">
          <p className="px-1.5 py-1 text-[10px] uppercase tracking-[0.1em] text-fg-subtle">Sections</p>
          <ul className="space-y-0.5">
            {sections.map((section, index) => (
              <li
                key={section}
                className={cn(
                  'flex items-center justify-between gap-2 rounded px-2 py-1.5 text-[11px]',
                  index === 0 ? 'bg-primary-soft font-semibold text-accent' : 'text-fg-muted'
                )}
              >
                <span className="truncate">{section}</span>
                <span className="font-mono text-[9px] text-fg-subtle">{String(index + 1).padStart(2, '0')}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3">
          <div className="flex items-center justify-between">
            <p className="font-heading text-[11px] font-semibold text-fg">Executive summary</p>
            <span className="rounded-full bg-success-soft px-2 py-0.5 text-[10px] font-medium text-success">Grounded</span>
          </div>
          <div className="mt-2.5 space-y-1.5" aria-hidden="true">
            <span className="block h-1.5 w-full rounded-full bg-line" />
            <span className="block h-1.5 w-11/12 rounded-full bg-line" />
            <span className="block h-1.5 w-8/12 rounded-full bg-line/70" />
          </div>
          <p className="mt-3 rounded border-l-2 border-primary bg-surface-muted px-2 py-1.5 font-mono text-[10px] font-medium text-accent">
            Citation [D2 · p.7]
          </p>
          <div className="mt-2">
            <span className="inline-flex rounded bg-warning-soft px-2 py-0.5 font-mono text-[10px] font-medium text-warning">
              [COMPANY INFORMATION REQUIRED]
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5">
            <span className="text-[10px] text-fg-subtle">Review: pending approval</span>
            <span className="rounded bg-primary-solid px-2 py-1 text-[10px] font-semibold text-on-primary">Submit for review</span>
          </div>
        </div>
      </div>
    </Chrome>
  );
}

function FinancePreview() {
  const rows = [
    ['Mobilisation and site setup', '1', '12,500.00', '12,500.00'],
    ['Network hardware supply', '24', '860.00', '20,640.00'],
    ['Installation and commissioning', '1', '18,200.00', '18,200.00'],
    ['Annual support and maintenance', '1', '9,750.00', '9,750.00'],
  ];
  return (
    <Chrome title="BidQuiver · Financial Builder" activeNav="Finance">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-heading text-sm font-semibold text-fg">Financial proposal</p>
          <p className="text-[11px] text-fg-subtle">Server-side decimal arithmetic · half-up rounding</p>
        </div>
        <span className="rounded-full border border-line bg-surface px-2 py-0.5 font-mono text-[10px] text-fg-subtle">USD</span>
      </div>
      <div className="mt-3 overflow-hidden rounded-lg border border-line bg-surface">
        <table className="w-full text-left text-[11px]">
          <thead className="bg-surface-muted text-[10px] uppercase tracking-[0.08em] text-fg-subtle">
            <tr>
              <th className="px-3 py-2 font-medium">Item</th>
              <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Qty</th>
              <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Unit</th>
              <th className="px-3 py-2 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(([item, qty, unit, total]) => (
              <tr key={item}>
                <td className="px-3 py-2 text-fg">{item}</td>
                <td className="hidden px-3 py-2 text-right font-mono tabular text-fg-muted sm:table-cell">{qty}</td>
                <td className="hidden px-3 py-2 text-right font-mono tabular text-fg-muted sm:table-cell">{unit}</td>
                <td className="px-3 py-2 text-right font-mono tabular text-fg">{total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 ml-auto w-full max-w-xs space-y-1.5 text-[11px]">
        <div className="flex justify-between text-fg-muted">
          <span>Subtotal</span>
          <span className="font-mono tabular text-fg">61,090.00</span>
        </div>
        <div className="flex justify-between text-fg-muted">
          <span>Tax (10%)</span>
          <span className="font-mono tabular text-fg">6,109.00</span>
        </div>
        <div className="flex justify-between border-t-2 border-[#38BDF8] pt-2 font-heading font-semibold text-fg">
          <span>Grand total</span>
          <span className="font-mono tabular">67,199.00</span>
        </div>
      </div>
    </Chrome>
  );
}

function AnalyticsPreview() {
  return (
    <Chrome title="BidQuiver · Analytics" activeNav="Analytics">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-heading text-sm font-semibold text-fg">Workspace analytics</p>
          <p className="text-[11px] text-fg-subtle">Computed from stored tender records</p>
        </div>
        <span className="font-mono text-[10px] text-fg-subtle">Example data</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <Kpi label="Approved bids" value="11" tone="text-accent" />
        <Kpi label="In review" value="7" tone="text-accent" />
        <Kpi label="Draft" value="6" />
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-[1.4fr_1fr]">
        <div className="rounded-lg border border-line bg-surface p-3">
          <p className="text-[11px] font-medium text-fg">Bid throughput</p>
          <div className="mt-3 flex h-24 items-end gap-2">
            {[
              ['Jul', 42, false],
              ['Aug', 58, false],
              ['Sep', 46, false],
              ['Oct', 72, false],
              ['Nov', 64, false],
              ['Dec', 92, true],
            ].map(([month, height, active]) => (
              <div key={month} className="flex flex-1 flex-col items-center gap-1">
                <span
                  className={cn('w-full rounded-t', active ? 'bg-[#38BDF8]' : 'bg-primary/35')}
                  style={{ height: `${height}%` }}
                  aria-hidden="true"
                />
                <span className="font-mono text-[10px] text-fg-subtle">{month}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-lg border border-line bg-surface p-3">
          <p className="text-[11px] font-medium text-fg">Status split</p>
          <div className="mt-3 space-y-2.5">
            {[
              ['Approved', 'bg-primary', 'w-2/3', '11'],
              ['Review', 'bg-[#38BDF8]', 'w-1/2', '7'],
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

export default function AppPreview({ variant = 'dashboard', caption }) {
  const Preview = VARIANTS[variant] || DashboardPreview;
  return (
    <figure className="m-0">
      <Preview />
      <figcaption className="sr-only">
        {caption || 'Illustrative BidQuiver interface preview using example data'}
      </figcaption>
    </figure>
  );
}
