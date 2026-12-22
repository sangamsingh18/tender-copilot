import { Link } from 'react-router-dom';
import { BadgeCheck, Lock, ShieldCheck } from 'lucide-react';
import BrandMark from '../components/BrandMark.jsx';

const HIGHLIGHTS = [
  {
    icon: BadgeCheck,
    title: 'Evidence-grounded drafts',
    body: 'Every generated statement cites a source or becomes an explicit placeholder.',
  },
  {
    icon: ShieldCheck,
    title: 'Approval-gated workflow',
    body: 'Approved bids lock; reopening is a deliberate, recorded decision.',
  },
  {
    icon: Lock,
    title: 'Owner-scoped access',
    body: 'Tenders, documents and exports are scoped to you and enforced by the API.',
  },
];

export default function AuthLayout({ title, subtitle, children, footer, eyebrow }) {
  return (
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-ink-800 bg-ink-950 p-10 text-white lg:flex xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
            maskImage: 'radial-gradient(70% 60% at 25% 20%, black, transparent)',
          }}
          aria-hidden="true"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-quiver-600" aria-hidden="true" />

        <Link
          to="/"
          className="relative inline-flex w-fit items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-quiver-400"
          aria-label="BidQuiver home"
        >
          <BrandMark variant="wordmark" tone="dark" height={26} />
        </Link>

        <div className="relative max-w-md">
          <p className="text-label font-medium text-quiver-400">
            Tender intelligence platform
          </p>
          <h2 className="mt-3 text-[2rem] font-semibold leading-[1.15] tracking-[-0.025em] text-white">
            From Tender Discovery to Winning Proposals.
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-ink-300">
            Analyze complex tender documents, verify compliance gaps, assess risks, and build
            evidence-backed proposals in one governed workspace.
          </p>
          <ul className="mt-8 space-y-5 border-t border-ink-800 pt-8">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, body }) => (
              <li key={itemTitle} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-ink-800 bg-ink-900 text-quiver-400">
                  <Icon size={16} strokeWidth={1.6} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-white">{itemTitle}</span>
                  <span className="mt-0.5 block text-caption leading-relaxed text-ink-400">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-caption text-ink-500">
          Formal proposals, recorded review trails and a human decision at every gate.
        </p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[26rem]">
          <Link
            to="/"
            className="mb-8 inline-flex items-center rounded-md lg:hidden"
            aria-label="BidQuiver home"
          >
            <BrandMark variant="wordmark" height={24} />
          </Link>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs sm:p-8">
            {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
            <h1 className="text-h1 text-fg">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-fg-muted">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>

          {footer && <div className="mt-6 text-center text-caption text-fg-muted">{footer}</div>}

          <p className="mt-8 text-center text-caption leading-relaxed text-fg-subtle">
            Access is role-based. Sessions are required for every workspace route.
          </p>
        </div>
      </main>
    </div>
  );
}
