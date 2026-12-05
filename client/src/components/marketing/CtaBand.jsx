import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';

export default function CtaBand({
  title = 'Ready to Simplify Your Tender Workflow?',
  description = 'Bring discovery, analysis, drafting and review into one governed workspace.',
  primaryLabel,
  primaryTo,
  secondaryLabel = 'Explore the platform',
  secondaryTo = '/features',
}) {
  const { status, isAdmin } = useAuth();
  const authenticated = status === 'authenticated';
  const primaryHref = primaryTo || (authenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register');

  return (
    <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20">
      <div className="relative overflow-hidden rounded-2xl border border-line bg-ink-900 px-6 py-12 text-center sm:px-12 sm:py-16">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.16]"
          style={{
            backgroundImage:
              'radial-gradient(50% 60% at 20% 0%, rgb(255 255 255 / 0.35), transparent 70%), radial-gradient(40% 50% at 85% 100%, rgb(255 255 255 / 0.25), transparent 70%)',
          }}
          aria-hidden="true"
        />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">
            {title}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/70">{description}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              as={Link}
              to={primaryHref}
              size="lg"
              className="bg-white !text-slate-900 hover:bg-white/90 focus-visible:ring-white focus-visible:ring-offset-ink-900"
              iconRight={ArrowRight}
            >
              {primaryLabel || (authenticated ? 'Open workspace' : 'Get started')}
            </Button>
            <Button
              as={Link}
              to={secondaryTo}
              size="lg"
              variant="ghost"
              className="text-white/80 hover:bg-white/10 hover:text-white focus-visible:ring-white focus-visible:ring-offset-ink-900"
            >
              {secondaryLabel}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
