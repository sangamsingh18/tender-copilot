import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';

export default function CtaBand({
  title = 'Prepare your next bid with confidence.',
  description = 'Bring tender analysis, compliance review, risk assessment, and proposal drafting into one evidence-grounded BidQuiver workspace.',
  primaryLabel,
  primaryTo,
  secondaryLabel = 'Explore Platform',
  secondaryTo = '/features',
}) {
  const { status, isAdmin } = useAuth();
  const authenticated = status === 'authenticated';
  const primaryHref = primaryTo || (authenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register');

  return (
    <section className="marketing-section pb-20 pt-4 sm:pb-28">
      <div className="relative overflow-hidden rounded-2xl bg-[rgb(var(--sidebar-bg))] px-5 py-14 text-center text-[#F8FAFC] shadow-panel ring-1 ring-white/10 sm:px-12 sm:py-20">
        {/* Titanium / deep-navy horizon details with ice-blue rim light */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#7DD3FC] to-transparent" />
          <div className="absolute inset-0 bg-[radial-gradient(70%_90%_at_50%_0%,rgba(56,189,248,0.22),transparent_65%)]" />
          <div className="absolute -bottom-56 left-1/2 h-[34rem] w-[68rem] -translate-x-1/2 rounded-[100%] border-t border-[#7DD3FC]/40 bg-[radial-gradient(closest-side,rgba(2,132,199,0.32),transparent_72%)]" />
          <div className="absolute -bottom-64 left-1/2 h-[36rem] w-[76rem] -translate-x-1/2 rounded-[100%] border-t border-[#7DD3FC]/15" />
        </div>

        <div className="relative">
          <p className="mb-6 inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7DD3FC]">
            <span className="h-px w-6 bg-[#38BDF8]" aria-hidden="true" />
            AI-Powered Tender Intelligence
            <span className="h-px w-6 bg-[#38BDF8]" aria-hidden="true" />
          </p>
          <h2 className="font-display mx-auto max-w-3xl text-[1.9rem] font-bold leading-[1.1] tracking-[-0.025em] text-[#F8FAFC] sm:text-[2.75rem]">
            {title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-[#94A3B8]">
            {description}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              as={Link}
              to={primaryHref}
              size="lg"
              className="bg-[#38BDF8] px-7 font-semibold text-[#0B1220] hover:bg-[#7DD3FC] focus-visible:ring-offset-[#0B1220]"
              iconRight={ArrowRight}
            >
              {primaryLabel || (authenticated ? 'Open Workspace' : 'Get Started')}
            </Button>
            <Link
              to={secondaryTo}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/[0.04] px-7 text-sm font-medium text-[#F8FAFC] transition-colors hover:border-[#7DD3FC] hover:bg-white/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7DD3FC] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B1220]"
            >
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
