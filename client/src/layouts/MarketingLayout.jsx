import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, Moon, Sun, X } from 'lucide-react';
import BrandMark from '../components/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../theme/ThemeProvider.jsx';
import { cn } from '../utils/cn.js';

const NAV = [
  { to: '/#product', label: 'Product', hash: true },
  { to: '/features', label: 'Features' },
  { to: '/solutions', label: 'Solutions' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/faq', label: 'FAQ' },
];

const FOOTER_COLUMNS = [
  {
    title: 'Product',
    links: [
      { to: '/#product', label: 'Product tour' },
      { to: '/features', label: 'Features' },
      { to: '/solutions', label: 'Solutions' },
      { to: '/how-it-works', label: 'How It Works' },
      { to: '/pricing', label: 'Pricing' },
      { to: '/faq', label: 'FAQ' },
    ],
  },
  {
    title: 'Platform',
    links: [
      { to: '/features#tender-analysis', label: 'Document Analysis' },
      { to: '/features#tender-chat', label: 'AI Assistant' },
      { to: '/features#compliance', label: 'Compliance Assessment' },
      { to: '/features#risk', label: 'Risk Analysis' },
      { to: '/features#bid-generation', label: 'Bid Generation' },
      { to: '/features#financial', label: 'Financial Builder' },
    ],
  },
  {
    title: 'Industries',
    links: [
      { to: '/solutions#government-contractors', label: 'Government contractors' },
      { to: '/solutions#infrastructure', label: 'Infrastructure companies' },
      { to: '/solutions#construction', label: 'Construction businesses' },
      { to: '/solutions#it-service-providers', label: 'IT service providers' },
      { to: '/solutions#procurement-teams', label: 'Procurement teams' },
      { to: '/solutions#enterprise-bid-managers', label: 'Enterprise bid managers' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/login', label: 'Login' },
      { to: '/register', label: 'Get Started' },
      { to: '/forgot-password', label: 'Reset Password' },
      { to: '/health', label: 'System Status' },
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
  }, [location.pathname, location.hash, location.key]);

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
        scrolled || open
          ? 'border-line/80 bg-bg/85 backdrop-blur-xl supports-[backdrop-filter]:bg-bg/70'
          : 'border-transparent bg-bg/35 backdrop-blur-md'
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-primary-solid focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-ink-950"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-[4.25rem] max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link
          to="/"
          className="flex shrink-0 items-center rounded-full py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="BidQuiver home"
        >
          <BrandMark variant="wordmark" height={24} />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-0.5 lg:flex">
          {NAV.map((item) =>
            item.hash ? (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-full px-3.5 py-2 text-label text-fg-muted transition-colors hover:bg-surface/60 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {item.label}
              </Link>
            ) : (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'relative rounded-full px-3.5 py-2 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                    isActive ? 'text-fg' : 'text-fg-muted hover:bg-surface/60 hover:text-fg'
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
            )
          )}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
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
        <div id="marketing-mobile-nav" className="max-h-[calc(100dvh-4.25rem)] overflow-y-auto border-t border-line bg-bg-subtle/95 backdrop-blur-xl lg:hidden">
          <nav aria-label="Mobile" className="mx-auto max-w-6xl space-y-1 px-4 py-4">
            {[...NAV, { to: '/how-it-works', label: 'How It Works' }].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="block rounded-lg px-3.5 py-3 text-sm text-fg-muted transition-colors hover:bg-surface hover:text-fg"
              >
                {item.label}
              </Link>
            ))}
            {!authenticated && (
              <Link
                to="/login"
                className="mt-1 block rounded-lg border-t border-line px-3.5 py-3 text-sm text-fg-muted hover:bg-surface hover:text-fg"
              >
                Login
              </Link>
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
        className="pointer-events-none absolute inset-x-0 -top-40 mx-auto h-80 w-[48rem] rounded-full bg-[radial-gradient(closest-side,rgba(190,242,100,0.14),transparent_75%)] blur-2xl"
      />
      <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.45fr_repeat(4,1fr)]">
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
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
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
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1));
      const timer = window.setTimeout(() => {
        const target = document.getElementById(id);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return () => window.clearTimeout(timer);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    return undefined;
  }, [location.pathname, location.hash, location.key]);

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
