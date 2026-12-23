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
    <div className="min-h-screen bg-bg lg:grid lg:grid-cols-[1.02fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[rgb(var(--sidebar-bg))] p-10 text-[#F8FAFC] lg:flex xl:p-14">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-[#38BDF8]" />
          <div className="absolute -right-40 top-[-10rem] h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(closest-side,rgba(180,154,101,0.18),transparent_72%)]" />
          <div className="cinematic-grid absolute inset-0 opacity-30" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0B1220] to-transparent" />
        </div>

        <Link
          to="/"
          className="relative inline-flex w-fit items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          aria-label="BidQuiver home"
        >
          <BrandMark variant="wordmark" tone="dark" height={28} />
        </Link>

        <div className="relative max-w-md">
          <p className="mb-5 flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7DD3FC]">
            <span className="h-px w-6 bg-[#38BDF8]" aria-hidden="true" />
            Tender intelligence platform
          </p>
          <h2 className="font-display text-[2.5rem] font-semibold leading-[1.08] tracking-[-0.015em] text-[#F8FAFC]">
            Intelligence for
            <br />
            every bid.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-[#CBD5E1]">
            Analyze complex tender documents, identify compliance gaps, assess risks, and build
            evidence-backed proposals in one governed workspace.
          </p>
          <ul className="mt-9 space-y-5 border-t border-white/15 pt-8">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, body }) => (
              <li key={itemTitle} className="flex gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/[0.07] text-[#7DD3FC]">
                  <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-heading text-sm font-semibold text-[#F8FAFC]">{itemTitle}</span>
                  <span className="mt-0.5 block text-caption leading-relaxed text-[#94A3B8]">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-caption text-[#94A3B8]">
          Formal proposals, recorded review trails and a human decision at every gate.
        </p>
      </aside>

      <main className="relative flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
        <div className="relative w-full max-w-[26rem]">
          <Link
            to="/"
            className="mb-8 inline-flex items-center rounded-md lg:hidden"
            aria-label="BidQuiver home"
          >
            <BrandMark variant="wordmark" height={26} />
          </Link>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-md sm:p-8">
            {eyebrow && (
              <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
                <span className="h-px w-5 bg-[#38BDF8]" aria-hidden="true" />
                {eyebrow}
              </p>
            )}
            <h1 className="font-heading text-h1 font-semibold text-fg">{title}</h1>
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
