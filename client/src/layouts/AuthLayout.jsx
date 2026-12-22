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
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-line bg-bg-subtle p-10 lg:flex xl:p-14">
        {/* Subtle lime ambient atmosphere */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="ambient-glow absolute -left-40 -top-52 h-[42rem] w-[42rem] rounded-full bg-[radial-gradient(closest-side,rgba(190,242,100,0.22),rgba(190,242,100,0.05)_48%,transparent_78%)] blur-2xl" />
          <div className="cinematic-grid absolute inset-0 opacity-60" />
          <svg
            className="absolute -left-24 top-1/3 h-[30rem] w-[56rem] text-lime-300/35"
            viewBox="0 0 900 480"
            fill="none"
          >
            <defs>
              <linearGradient id="auth-orbit" x1="0" y1="0" x2="900" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#BEF264" stopOpacity="0" />
                <stop offset="0.5" stopColor="#D9F99D" stopOpacity="0.7" />
                <stop offset="1" stopColor="#BEF264" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse cx="450" cy="250" rx="420" ry="150" stroke="url(#auth-orbit)" strokeWidth="1" transform="rotate(-12 450 250)" />
            <ellipse cx="450" cy="262" rx="300" ry="98" stroke="url(#auth-orbit)" strokeOpacity="0.45" strokeWidth="1" transform="rotate(-12 450 262)" />
            <circle cx="712" cy="146" r="22" fill="#BEF264" opacity="0.16" />
            <circle cx="712" cy="146" r="3" fill="#D9F99D" />
          </svg>
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg-subtle to-transparent" />
        </div>

        <Link
          to="/"
          className="relative inline-flex w-fit items-center rounded-full py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="BidQuiver home"
        >
          <BrandMark variant="wordmark" height={26} />
        </Link>

        <div className="relative max-w-md">
          <p className="hero-pill mb-5">
            <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-glow-sm" aria-hidden="true" />
            Tender intelligence platform
          </p>
          <h2 className="font-display text-[2.25rem] font-medium leading-[1.08] tracking-[-0.035em] text-gradient-hero">
            Bid Smarter.
            <br />
            Win with Confidence.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-fg-muted">
            Analyze complex tender documents, verify compliance gaps, assess risks, and build
            evidence-backed proposals in one governed workspace.
          </p>
          <ul className="mt-9 space-y-5 border-t border-line pt-8">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, body }) => (
              <li key={itemTitle} className="flex gap-3">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-primary">
                  <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-fg">{itemTitle}</span>
                  <span className="mt-0.5 block text-caption leading-relaxed text-fg-muted">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-caption text-fg-subtle">
          Formal proposals, recorded review trails and a human decision at every gate.
        </p>
      </aside>

      <main className="relative flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-0 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(190,242,100,0.1),transparent_75%)] blur-2xl"
        />
        <div className="relative w-full max-w-[26rem]">
          <Link
            to="/"
            className="mb-8 inline-flex items-center rounded-full lg:hidden"
            aria-label="BidQuiver home"
          >
            <BrandMark variant="wordmark" height={24} />
          </Link>

          <div className="glass-panel rounded-2xl p-6 shadow-panel sm:p-8">
            {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
            <h1 className="font-display text-h1 font-medium text-fg">{title}</h1>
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
