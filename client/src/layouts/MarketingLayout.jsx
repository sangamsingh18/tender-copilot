import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import BrandMark from '../components/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../theme/ThemeProvider.jsx';
import { cn } from '../utils/cn.js';

const NAV = [
  { to: '/features', label: 'Features' },
  { to: '/solutions', label: 'Solutions' },
  { to: '/how-it-works', label: 'How It Works' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/faq', label: 'FAQ' },
];

const FOOTER_COLUMNS = [
  {
    title: 'Product',
    links: [
      { to: '/features', label: 'Features' },
      { to: '/solutions', label: 'Solutions' },
      { to: '/how-it-works', label: 'How It Works' },
      { to: '/pricing', label: 'Pricing' },
      { to: '/faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Capabilities',
    links: [
      { to: '/features#tender-analysis', label: 'Document Intelligence' },
      { to: '/features#compliance', label: 'Compliance Matrix' },
      { to: '/features#risk', label: 'Risk Analysis' },
      { to: '/features#bid-generation', label: 'Bid Generation' },
      { to: '/features#financial', label: 'Financial Builder' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { to: '/how-it-works', label: 'Workflow Guide' },
      { to: '/faq', label: 'Help & Answers' },
      { to: '/health', label: 'System Status' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/login', label: 'Login' },
      { to: '/register', label: 'Get Started' },
      { to: '/forgot-password', label: 'Reset Password' },
    ],
  },
];

function MarketingNav() {
  const { status, isAdmin } = useAuth();
  const { resolved, toggleTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const authenticated = status === 'authenticated';
  const workspaceHref = isAdmin ? '/admin' : '/dashboard';

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header
      className={cn(
        'sticky top-0 z-40 border-b transition-[background-color,border-color,backdrop-filter] duration-300',
        scrolled
          ? 'border-line/80 bg-bg/80 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/70'
          : 'border-transparent bg-bg/40 backdrop-blur-md'
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-primary-solid focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink-950"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-[4.5rem] max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link
          to="/"
          className="flex shrink-0 items-center rounded-full py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="BidQuiver home"
        >
          <BrandMark variant="wordmark" height={24} />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'relative rounded-full px-3.5 py-2 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isActive
                    ? 'text-fg'
                    : 'text-fg-muted hover:bg-surface/60 hover:text-fg'
                )
              }
            >
              {({ isActive }) => (
                <>
                  {item.label}
                  <span
                    className={cn(
                      'absolute inset-x-3.5 -bottom-0.5 h-px rounded-full bg-gradient-to-r from-transparent via-primary to-transparent transition-opacity',
                      isActive ? 'opacity-100' : 'opacity-0'
                    )}
                    aria-hidden="true"
                  />
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="rounded-full p-2 text-fg-muted transition-colors hover:bg-surface/70 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {resolved === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </button>

          {authenticated ? (
            <Button as={Link} to={workspaceHref} size="sm" className="btn-pill px-4" iconRight={ArrowRight}>
              Open workspace
            </Button>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-full px-3.5 py-2 text-label text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex"
              >
                Login
              </Link>
              <Button as={Link} to="/register" size="sm" className="btn-pill px-4">
                Get Started
              </Button>
            </>
          )}

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            aria-controls="marketing-mobile-nav"
            className="rounded-full p-2 text-fg-muted transition-colors hover:bg-surface/70 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="marketing-mobile-nav" className="border-t border-line bg-bg-subtle/95 backdrop-blur-xl lg:hidden">
          <nav aria-label="Mobile" className="mx-auto max-w-6xl space-y-1 px-4 py-4">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'block rounded-xl px-3.5 py-3 text-sm transition-colors',
                    isActive
                      ? 'bg-primary-soft font-medium text-primary'
                      : 'text-fg-muted hover:bg-surface hover:text-fg'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            {!authenticated && (
              <NavLink
                to="/login"
                className="mt-1 block rounded-xl border-t border-line px-3.5 py-3 text-sm text-fg-muted hover:bg-surface hover:text-fg"
              >
                Login
              </NavLink>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}

function MarketingFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-line bg-bg-subtle">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-80 w-[48rem] rounded-full bg-[radial-gradient(closest-side,rgba(16,185,129,0.18),transparent_75%)] blur-2xl"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(4,1fr)]">
          <div className="max-w-sm">
            <Link
              to="/"
              className="inline-flex items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="BidQuiver home"
            >
              <BrandMark variant="wordmark" height={24} />
            </Link>
            <p className="mt-4 text-caption leading-relaxed text-fg-muted">
              Bid Smarter. Win with Confidence. Evidence-grounded tender intelligence and
              approval-locked bid management for teams answering formal RFPs.
            </p>
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-1.5 text-[11px] text-fg-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-primary shadow-glow-sm" aria-hidden="true" />
              Human approval at every gate
            </div>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="text-eyebrow font-semibold uppercase tracking-[0.16em] text-fg-subtle">
                {column.title}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="rounded text-caption text-fg-muted transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-caption text-fg-subtle">
          <p>© {new Date().getFullYear()} BidQuiver. All rights reserved.</p>
          <p>AI-powered tender intelligence and bid management platform</p>
        </div>
      </div>
    </footer>
  );
}

export default function MarketingLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <MarketingNav />
      <main id="main-content" className="flex-1">
        <Outlet />
      </main>
      <MarketingFooter />
    </div>
  );
}
