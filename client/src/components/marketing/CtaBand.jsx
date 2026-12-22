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
      <div className="relative overflow-hidden rounded-2xl bg-[#174C3C] px-5 py-14 text-center text-[#F6F7F2] shadow-panel sm:px-12 sm:py-20">
        {/* Classic frame details: gold hairline and quiet tonal bands */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#B49A65] via-[#D6C49E] to-[#B49A65]" />
          <div className="absolute inset-0 bg-[radial-gradient(70%_90%_at_50%_0%,rgba(255,255,255,0.07),transparent_65%)]" />
          <div className="absolute left-1/2 top-1/2 h-[26rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(180,154,101,0.16),transparent_72%)]" />
        </div>

        <div className="relative">
          <p className="mb-6 inline-flex items-center gap-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D6C49E]">
            <span className="h-px w-6 bg-[#B49A65]" aria-hidden="true" />
            AI-Powered Tender Intelligence
            <span className="h-px w-6 bg-[#B49A65]" aria-hidden="true" />
          </p>
          <h2 className="font-display mx-auto max-w-3xl text-[2rem] font-semibold leading-[1.12] tracking-[-0.015em] text-[#F6F7F2] sm:text-[2.75rem]">
            {title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-[15px] leading-relaxed text-[#C6DCD1]">
            {description}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              as={Link}
              to={primaryHref}
              size="lg"
              className="bg-[#F6F7F2] px-7 font-semibold text-[#174C3C] hover:bg-white focus-visible:ring-offset-[#174C3C]"
              iconRight={ArrowRight}
            >
              {primaryLabel || (authenticated ? 'Open Workspace' : 'Get Started')}
            </Button>
            <Link
              to={secondaryTo}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-white/35 px-7 text-sm font-medium text-[#F6F7F2] transition-colors hover:border-[#D6C49E] hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D6C49E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#174C3C]"
            >
              {secondaryLabel}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
