import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Compass } from 'lucide-react';
import BrandMark from '../components/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';

const LINKS = [
  { to: '/features', label: 'Features' },
  { to: '/solutions', label: 'Solutions' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/faq', label: 'FAQ' },
];

export default function NotFoundPage() {
  return (
    <div className="hero-wash relative flex min-h-screen flex-col overflow-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-transparent via-[#38BDF8]/70 to-transparent" />
        <div className="cinematic-grid absolute inset-0 opacity-60" />
      </div>

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-6 sm:px-6">
        <Link to="/" aria-label="BidQuiver home" className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <BrandMark variant="wordmark" height={26} />
        </Link>
        <Link to="/" className="inline-flex items-center gap-2 text-label text-fg-muted transition-colors hover:text-primary">
          <ArrowLeft size={15} aria-hidden="true" /> Back home
        </Link>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 py-16 text-center sm:px-6">
        <div className="max-w-xl">
          <span className="hero-pill mx-auto">
            <Compass size={13} className="text-primary" aria-hidden="true" />
            Page not found
          </span>
          <p className="mt-7 font-display text-[clamp(4rem,12vw,7rem)] font-semibold leading-none tracking-[-0.02em] text-[#0F172A] dark:text-fg">
            404
          </p>
          <h1 className="mt-4 font-display text-display font-semibold text-fg">
            This page is not in the tender file.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed text-fg-muted">
            The page you are looking for does not exist or has moved. Use the links below to get back
            to the platform.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button as={Link} to="/" className="px-6" icon={ArrowLeft}>
              Back to BidQuiver
            </Button>
            <Button as={Link} to="/dashboard" variant="secondary" className="cta-glass px-6" iconRight={ArrowRight}>
              Open workspace
            </Button>
          </div>
          <nav aria-label="Helpful links" className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-caption text-fg-muted">
            {LINKS.map((link) => (
              <Link key={link.to} to={link.to} className="transition-colors hover:text-primary">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </main>

      <footer className="relative border-t border-line py-5 text-center text-caption text-fg-subtle">
        BidQuiver — AI-powered tender intelligence and bid management
      </footer>
    </div>
  );
}
