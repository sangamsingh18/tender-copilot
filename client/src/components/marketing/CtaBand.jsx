import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { useAuth } from '../../hooks/useAuth.js';

export default function CtaBand({
  title = 'Ready to Simplify Your Tender Workflow?',
  description = 'Bring tender discovery, document analysis, compliance review, and proposal drafting into one governed BidQuiver workspace.',
  primaryLabel,
  primaryTo,
  secondaryLabel = 'Explore Platform',
  secondaryTo = '/features',
}) {
  const { status, isAdmin } = useAuth();
  const authenticated = status === 'authenticated';
  const primaryHref = primaryTo || (authenticated ? (isAdmin ? '/admin' : '/dashboard') : '/register');

  return (
    <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-20">
      <div className="relative overflow-hidden rounded-2xl border border-ink-800 bg-ink-950 px-6 py-12 text-center sm:px-12 sm:py-16">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-quiver-600" aria-hidden="true" />
        <div className="relative">
          <h2 className="mx-auto max-w-2xl text-2xl font-semibold tracking-[-0.02em] text-white sm:text-3xl">
            {title}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-ink-300">{description}</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              as={Link}
              to={primaryHref}
              size="lg"
              className="bg-primary-solid !text-white hover:bg-quiver-700 focus-visible:ring-quiver-400 focus-visible:ring-offset-ink-950"
              iconRight={ArrowRight}
            >
              {primaryLabel || (authenticated ? 'Open Workspace' : 'Get Started')}
            </Button>
            <Button
              as={Link}
              to={secondaryTo}
              size="lg"
              variant="ghost"
              className="border border-ink-700 text-ink-200 hover:bg-ink-900 hover:text-white focus-visible:ring-quiver-400 focus-visible:ring-offset-ink-950"
            >
              {secondaryLabel}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
