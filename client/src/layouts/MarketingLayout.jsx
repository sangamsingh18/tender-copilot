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
    ],
  },
  {
    title: 'Resources',
    links: [
      { to: '/faq', label: 'FAQ' },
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
  const location = useLocation();
  const authenticated = status === 'authenticated';
  const workspaceHref = isAdmin ? '/admin' : '/dashboard';

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/90 backdrop-blur supports-[backdrop-filter]:bg-bg/80">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-primary-solid focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6">
        <Link
          to="/"
          className="flex shrink-0 items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="BidQuiver home"
        >
          <BrandMark variant="wordmark" height={24} />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3 py-2 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isActive
                    ? 'bg-surface-muted font-medium text-fg'
                    : 'text-fg-muted hover:bg-surface-muted/70 hover:text-fg'
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="rounded-lg p-2 text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {resolved === 'dark' ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </button>

          {authenticated ? (
            <Button as={Link} to={workspaceHref} size="sm" iconRight={ArrowRight}>
              Open workspace
            </Button>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden rounded-lg px-3 py-2 text-label text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex"
              >
                Login
              </Link>
              <Button as={Link} to="/register" size="sm">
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
            className="rounded-lg p-2 text-fg-muted transition-colors hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
          >
            {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="marketing-mobile-nav" className="border-t border-line bg-surface lg:hidden">
          <nav aria-label="Mobile" className="mx-auto max-w-6xl space-y-1 px-4 py-3">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'block rounded-lg px-3 py-2.5 text-sm transition-colors',
                    isActive
                      ? 'bg-primary-soft font-medium text-primary'
                      : 'text-fg-muted hover:bg-bg-subtle hover:text-fg'
                  )
                }
              >
                {item.label}
              </NavLink>
            ))}
            {!authenticated && (
              <NavLink
                to="/login"
                className="block rounded-lg border-t border-line px-3 py-2.5 text-sm text-fg-muted hover:bg-bg-subtle hover:text-fg"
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
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-[1.5fr_repeat(3,1fr)]">
          <div>
            <Link
              to="/"
              className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              aria-label="BidQuiver home"
            >
              <BrandMark variant="wordmark" height={22} />
            </Link>
            <p className="mt-3 max-w-xs text-caption leading-relaxed text-fg-muted">
              From Tender Discovery to Winning Proposals. Evidence-grounded tender intelligence and
              approval-locked bid management for teams answering formal RFPs.
            </p>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <div key={column.title}>
              <h2 className="text-caption font-semibold text-fg">{column.title}</h2>
              <ul className="mt-3 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link
                      to={link.to}
                      className="rounded text-caption text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-caption text-fg-subtle">
          <p>© {new Date().getFullYear()} BidQuiver</p>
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
