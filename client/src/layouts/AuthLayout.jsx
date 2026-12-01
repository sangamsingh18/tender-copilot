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
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink-950 p-10 text-white lg:flex xl:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage:
              'radial-gradient(60% 50% at 15% 0%, rgb(255 255 255 / 0.5), transparent 70%), radial-gradient(45% 40% at 90% 90%, rgb(255 255 255 / 0.35), transparent 70%)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '56px 56px',
            maskImage: 'radial-gradient(70% 60% at 30% 20%, black, transparent)',
          }}
          aria-hidden="true"
        />

        <Link
          to="/"
          className="relative flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
        >
          <BrandMark size={32} tone="inverse" />
          <span className="text-sm font-semibold tracking-[-0.01em]">Tender Copilot</span>
        </Link>

        <div className="relative max-w-md">
          <p className="text-eyebrow uppercase tracking-[0.1em] text-white/50">
            Tender intelligence platform
          </p>
          <h2 className="mt-3 text-[2rem] font-semibold leading-[1.15] tracking-[-0.02em]">
            Win more bids with one governed workspace for every tender.
          </h2>
          <ul className="mt-8 space-y-5">
            {HIGHLIGHTS.map(({ icon: Icon, title: itemTitle, body }) => (
              <li key={itemTitle} className="flex gap-3">
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white/80">
                  <Icon size={15} aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-medium text-white">{itemTitle}</span>
                  <span className="mt-0.5 block text-caption leading-relaxed text-white/55">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-caption text-white/40">
          Formal proposals, audit trails and a human decision at every gate.
        </p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-[26rem]">
          <Link
            to="/"
            className="mb-8 flex items-center gap-2.5 rounded-lg lg:hidden"
            aria-label="Tender Copilot home"
          >
            <BrandMark size={30} />
            <span className="text-sm font-semibold tracking-[-0.01em] text-fg">Tender Copilot</span>
          </Link>

          <div className="rounded-2xl border border-line bg-surface p-6 shadow-xs sm:p-8">
            {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
            <h1 className="text-h1 text-fg">{title}</h1>
            {subtitle && <p className="mt-1.5 text-sm text-fg-muted">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>

          {footer && <div className="mt-6 text-center text-caption text-fg-muted">{footer}</div>}

          <p className="mt-8 text-center text-[11px] leading-relaxed text-fg-subtle">
            Access is role-based. Sessions are required for every workspace route.
          </p>
        </div>
      </main>
    </div>
  );
}
