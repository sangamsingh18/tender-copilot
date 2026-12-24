import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ArrowRight, Menu, Monitor, Moon, Sun, X } from 'lucide-react';
import AnalyticsConsent from '../components/marketing/AnalyticsConsent.jsx';
import BrandMark from '../components/BrandMark.jsx';
import Button from '../components/ui/Button.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useTheme } from '../theme/ThemeProvider.jsx';
import { persistThemePreference } from '../utils/preferences.js';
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
    title: 'Platform',
    links: [
      { to: '/ai-tender-analysis', label: 'AI Tender Analysis Guide' },
      { to: '/bid-management', label: 'Bid Management Checklist' },
      { to: '/features#document-processing', label: 'Document Intelligence' },
      { to: '/features#tender-chat', label: 'AI Assistant' },
      { to: '/features#compliance', label: 'Compliance Analysis' },
      { to: '/features#risk', label: 'Risk Assessment' },
      { to: '/features#bid-generation', label: 'AI Bid Generation' },
      { to: '/features#financial', label: 'Financial Builder' },
    ],
  },
  {
    title: 'Industries',
    links: [
      { to: '/solutions#government-contractors', label: 'Government Contractors' },
      { to: '/solutions#construction', label: 'Construction Businesses' },
      { to: '/solutions#infrastructure', label: 'Infrastructure Companies' },
      { to: '/solutions#it-service-providers', label: 'IT Service Providers' },
      { to: '/solutions#procurement-teams', label: 'Procurement Teams' },
      { to: '/solutions#enterprise-bid-managers', label: 'Bid Management Professionals' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/login', label: 'Sign In' },
      { to: '/register', label: 'Get Started' },
      { to: '/forgot-password', label: 'Forgot Password' },
      { to: '/support', label: 'Account and billing help' },
      { to: '/health', label: 'System Status' },
    ],
  },
];

function MarketingNav() {
  const { status, isAdmin } = useAuth();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const authenticated = status === 'authenticated';
  const workspaceHref = isAdmin ? '/admin' : '/dashboard';

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash, location.key]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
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
        'sticky top-0 z-40 border-b bg-surface/95 backdrop-blur-md transition-shadow duration-200',
        scrolled || open ? 'border-line shadow-[0_1px_0_rgba(32,56,45,0.02)]' : 'border-line/70'
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-md focus:bg-primary-solid focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-[4.5rem] marketing-width items-center gap-2 px-3 sm:gap-6 sm:px-6">
        <Link
          to="/"
          className="flex shrink-0 items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="BidQuiver home"
        >
          <BrandMark variant="wordmark" height={26} />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'relative rounded-md px-3 py-2 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isActive
                    ? 'bg-primary-soft font-semibold text-primary'
                    : 'text-fg-muted hover:bg-bg-subtle hover:text-primary'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-2.5">
          <div role="group" aria-label="Appearance" className="flex shrink-0 rounded-xl border border-line bg-surface-muted p-0.5">
            {[['light', Sun], ['dark', Moon], ['system', Monitor]].map(([mode, Icon]) => (
              <button
                key={mode}
                type="button"
                title={'Use ' + mode + ' theme'}
                aria-label={mode + ' theme'}
                aria-pressed={theme === mode}
                onClick={() => {
                  if (theme === mode) return;
                  setTheme(mode);
                  persistThemePreference(mode);
                }}
                className={cn(
                  'grid h-9 w-8 place-items-center rounded-[9px] transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary min-[360px]:w-9',
                  theme === mode ? 'bg-primary-solid text-on-primary shadow-sm' : 'text-fg-muted hover:bg-primary-soft hover:text-primary'
                )}
              >
                <Icon size={17} aria-hidden="true" />
              </button>
            ))}
          </div>

          {authenticated ? (
            <Button as={Link} to={workspaceHref} size="sm" className="hidden px-4 sm:inline-flex" iconRight={ArrowRight}>
              Open Workspace
            </Button>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-md px-3 py-2 text-label font-medium text-primary transition-colors hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex"
              >
                Sign In
              </Link>
              <Button as={Link} to="/register" size="sm" className="hidden px-4 sm:inline-flex">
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
            className="rounded-md p-2 text-fg-muted transition-colors hover:bg-bg-subtle hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
          >
            {open ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div
          id="marketing-mobile-nav"
          className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-t border-line bg-surface lg:hidden"
        >
          <nav aria-label="Mobile" className="mx-auto max-w-6xl space-y-1 px-4 py-4">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'block rounded-md px-3.5 py-3 text-sm transition-colors',
                    isActive
                      ? 'bg-primary-soft font-semibold text-primary'
                      : 'text-fg-muted hover:bg-bg-subtle hover:text-primary'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-3 grid gap-2 border-t border-line pt-4">
              {authenticated ? (
                <Button as={Link} to={workspaceHref} fullWidth iconRight={ArrowRight}>
                  Open Workspace
                </Button>
              ) : (
                <>
                  <Button as={Link} to="/register" fullWidth>
                    Get Started
                  </Button>
                  <Button as={Link} to="/login" variant="secondary" fullWidth>
                    Sign In
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}

function MarketingFooter() {
  return (
    <footer className="relative overflow-hidden bg-[rgb(var(--sidebar-bg))] text-[#F8FAFC]">
      <div className="h-[3px] w-full bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-[#38BDF8]" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.45fr_repeat(4,1fr)]">
          <div className="max-w-sm">
            <Link
              to="/"
              className="inline-flex items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              aria-label="BidQuiver home"
            >
              <BrandMark variant="wordmark" tone="dark" height={26} />
            </Link>
            <p className="mt-4 text-caption leading-relaxed text-[#94A3B8]">
              BidQuiver helps bid teams review tender documents, check requirements against company records
              and prepare proposals for approval.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[11px] text-[#CBD5E1]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7DD3FC]" aria-hidden="true" />
              Human approval at every gate
            </p>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#7DD3FC]">
                {column.title}
              </h2>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="rounded text-caption text-[#94A3B8] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/12 pt-6 text-caption text-[#94A3B8]">
          <p>© {new Date().getFullYear()} BidQuiver. All rights reserved.</p>
          <AnalyticsConsent />
        </div>
      </div>
    </footer>
  );
}

function MarketingContent() {
  const location = useLocation();

  useEffect(() => {
    if (location.hash) {
      const id = decodeURIComponent(location.hash.slice(1));
      document.getElementById(id)?.scrollIntoView({ behavior: 'instant', block: 'start' });
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    return undefined;
  }, [location.pathname, location.hash, location.key]);

  return <Outlet />;
}

export default function MarketingLayout() {
  const location = useLocation();
  return (
    <div className={cn('flex min-h-screen flex-col bg-bg', location.pathname === '/' && 'landing-page')}>
      <MarketingNav />
      <main id="main-content" className="flex-1">
        <Suspense key={location.pathname} fallback={
          <div role="status" className="flex min-h-[75vh] items-center justify-center gap-3 text-sm text-fg-muted">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-primary" />
            Loading page…
          </div>
        }>
          <MarketingContent />
        </Suspense>
      </main>
      <MarketingFooter />
    </div>
  );
}
