import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';

export default function CtaBand({
  title = 'Ready to Bid Smarter?',
  description = 'Bring tender analysis, compliance review, risk assessment, and proposal drafting into one cinematic, evidence-grounded BidQuiver workspace.',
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
      <div className="relative overflow-hidden rounded-[2rem] border border-primary/25 bg-bg-subtle px-6 py-14 text-center shadow-panel sm:px-12 sm:py-20">
        {/* Cinematic glow + horizon */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="ambient-glow absolute left-1/2 top-1/2 h-[36rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.28),rgba(16,185,129,0.08)_48%,transparent_78%)] blur-2xl" />
          <div className="cinematic-grid absolute inset-0 opacity-60" />
          <svg className="absolute left-1/2 top-1/2 h-[30rem] w-[70rem] max-w-none -translate-x-1/2 -translate-y-1/2 text-emerald-300/35" viewBox="0 0 1120 480" fill="none">
            <defs>
              <linearGradient id="cta-orbit" x1="0" y1="0" x2="1120" y2="0" gradientUnits="userSpaceOnUse">
                <stop offset="0" stopColor="#34D399" stopOpacity="0" />
                <stop offset="0.5" stopColor="#5EEAD4" stopOpacity="0.8" />
                <stop offset="1" stopColor="#34D399" stopOpacity="0" />
              </linearGradient>
            </defs>
            <ellipse cx="560" cy="240" rx="540" ry="170" stroke="url(#cta-orbit)" strokeWidth="1" transform="rotate(-8 560 240)" />
            <ellipse cx="560" cy="250" rx="420" ry="120" stroke="url(#cta-orbit)" strokeOpacity="0.45" strokeWidth="1" transform="rotate(-8 560 250)" />
          </svg>
          <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-bg-subtle to-transparent" />
        </div>

        <div className="relative">
          <span className="hero-pill mx-auto mb-6">
            <Sparkles size={13} className="text-primary" aria-hidden="true" />
            AI-powered tender intelligence
          </span>
          <h2 className="font-display mx-auto max-w-3xl text-[2rem] font-semibold leading-[1.12] tracking-[-0.03em] text-gradient-hero sm:text-[2.75rem]">
            {title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-fg-muted sm:text-base">
            {description}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button
              as={Link}
              to={primaryHref}
              size="lg"
              className="btn-pill px-7 focus-visible:ring-offset-bg-subtle"
              iconRight={ArrowRight}
            >
              {primaryLabel || (authenticated ? 'Open Workspace' : 'Get Started')}
            </Button>
            <Button
              as={Link}
              to={secondaryTo}
              size="lg"
              variant="secondary"
              className="btn-pill cta-glass px-7"
            >
              {secondaryLabel}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
