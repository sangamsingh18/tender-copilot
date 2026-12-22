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
        <div className="ambient-glow absolute left-1/2 top-[-20rem] h-[40rem] w-[64rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,rgba(190,242,100,0.2),rgba(190,242,100,0.05)_48%,transparent_78%)] blur-2xl" />
        <div className="cinematic-grid absolute inset-0 opacity-70" />
        <svg
          className="absolute left-1/2 top-1/2 h-[34rem] w-[74rem] max-w-none -translate-x-1/2 -translate-y-1/2 text-lime-300/35"
          viewBox="0 0 1180 520"
          fill="none"
        >
          <defs>
            <linearGradient id="nf-orbit" x1="0" y1="0" x2="1180" y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#BEF264" stopOpacity="0" />
              <stop offset="0.5" stopColor="#D9F99D" stopOpacity="0.75" />
              <stop offset="1" stopColor="#BEF264" stopOpacity="0" />
            </linearGradient>
          </defs>
          <ellipse cx="590" cy="260" rx="560" ry="180" stroke="url(#nf-orbit)" strokeWidth="1" transform="rotate(-8 590 260)" />
          <ellipse cx="590" cy="272" rx="420" ry="122" stroke="url(#nf-orbit)" strokeOpacity="0.45" strokeWidth="1" transform="rotate(-8 590 272)" />
        </svg>
      </div>

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-6 sm:px-6">
        <Link to="/" aria-label="BidQuiver home" className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <BrandMark variant="wordmark" height={24} />
        </Link>
        <Link to="/" className="inline-flex items-center gap-2 text-label text-fg-muted transition-colors hover:text-fg">
          <ArrowLeft size={15} aria-hidden="true" /> Back home
        </Link>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 py-16 text-center sm:px-6">
        <div className="max-w-xl">
          <span className="hero-pill mx-auto">
            <Compass size={13} className="text-primary" aria-hidden="true" />
            Page not found
          </span>
          <p className="mt-7 font-mono text-[clamp(4rem,12vw,7rem)] font-medium leading-none tracking-[-0.04em] text-gradient-lime">
            404
          </p>
          <h1 className="mt-3 font-display text-display font-medium tracking-[-0.03em] text-fg">
            This page is not in the tender file.
          </h1>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-fg-muted sm:text-base">
            The page you are looking for does not exist or has moved. Use the links below to get back
            to the platform.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button as={Link} to="/" className="btn-pill px-6" icon={ArrowLeft}>
              Back to BidQuiver
            </Button>
            <Button as={Link} to="/dashboard" variant="secondary" className="btn-pill cta-glass px-6" iconRight={ArrowRight}>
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

      <footer className="relative border-t border-line/70 py-5 text-center text-caption text-fg-subtle">
        BidQuiver — AI-powered tender intelligence and bid management
      </footer>
    </div>
  );
}
