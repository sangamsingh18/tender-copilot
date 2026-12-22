import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  UserRound,
} from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Badge from '../ui/Badge.jsx';
import Breadcrumbs from '../ui/Breadcrumbs.jsx';
import Button from '../ui/Button.jsx';
import Dropdown, { MenuItem, MenuLabel, MenuSeparator } from '../ui/Dropdown.jsx';
import Tooltip from '../ui/Tooltip.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useTheme } from '../../theme/ThemeProvider.jsx';
import api from '../../services/api.js';
import { logout } from '../../services/auth.js';
import { breadcrumbsFor } from '../../config/nav.js';
import { formatDateTime, timeAgo } from '../../utils/format.js';

function ThemeToggle() {
  const { resolved, toggleTheme } = useTheme();
  const dark = resolved === 'dark';
  return (
    <Tooltip label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
        className="rounded-lg p-2 text-fg-muted transition hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
      </button>
    </Tooltip>
  );
}

function ActivityMenu() {
  const [state, setState] = useState({ loading: true, items: [], error: '' });

  const load = async () => {
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const response = await api.get('/dashboard/activity?limit=6');
      setState({ loading: false, items: response.data?.items || [], error: '' });
    } catch {
      setState({ loading: false, items: [], error: 'Could not load activity.' });
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <Dropdown
      align="right"
      width="w-80"
      label="Recent activity"
      trigger={(props) => (
        <button
          ref={props.ref}
          type="button"
          onClick={props.toggle}
          aria-expanded={props.open}
          aria-haspopup="menu"
          aria-label="Recent activity"
          className="rounded-lg p-2 text-fg-muted transition hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Activity size={17} aria-hidden="true" />
        </button>
      )}
    >
      <MenuLabel>Recent activity</MenuLabel>
      {state.loading ? (
        <p className="px-2.5 py-3 text-caption text-fg-muted" role="status">
          Loading activity…
        </p>
      ) : state.error ? (
        <p className="px-2.5 py-3 text-caption text-danger">{state.error}</p>
      ) : state.items.length ? (
        <ul className="max-h-80 overflow-y-auto">
          {state.items.map((item) => (
            <li key={item.id} className="px-2.5 py-2">
              <p className="text-caption leading-snug text-fg">{item.description || item.action}</p>
              <p className="mt-0.5 text-[11px] text-fg-subtle" title={formatDateTime(item.createdAt)}>
                {timeAgo(item.createdAt)}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-2.5 py-3 text-caption text-fg-muted">No activity recorded yet.</p>
      )}
      <MenuSeparator />
      <MenuItem as={Link} to="/dashboard">
        Open overview
      </MenuItem>
    </Dropdown>
  );
}

export default function Topbar({ onOpenMobile, onOpenSearch }) {
  const { profile, isAdmin } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [signingOut, setSigningOut] = useState(false);
  const mounted = useRef(true);

  useEffect(() => () => {
    mounted.current = false;
  }, []);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      if (mounted.current) navigate('/login', { replace: true });
    }
  };

  const breadcrumbs = breadcrumbsFor(pathname);

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-line bg-surface/90 px-4 backdrop-blur-md supports-[backdrop-filter]:bg-surface/80 sm:px-6">
      <button
        type="button"
        aria-label="Open navigation"
        aria-expanded={false}
        onClick={onOpenMobile}
        className="rounded-lg p-2 text-fg-muted transition hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden"
      >
        <Menu size={19} aria-hidden="true" />
      </button>

      <div className="hidden min-w-0 flex-1 sm:block">
        <Breadcrumbs items={breadcrumbs} />
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search workspace"
          className="hidden items-center gap-2 rounded-md border border-line bg-bg-subtle px-3 py-1.5 text-caption text-fg-subtle transition-colors hover:border-primary/35 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary md:flex"
        >
          <Search size={14} strokeWidth={1.6} aria-hidden="true" />
          <span>Search</span>
          <kbd className="ml-3 rounded border border-line bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-fg-subtle">
            Ctrl K
          </kbd>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search workspace"
          className="rounded-lg p-2 text-fg-muted transition hover:bg-bg-subtle hover:text-fg focus-visible:ring-2 focus-visible:ring-primary md:hidden"
        >
          <Search size={17} aria-hidden="true" />
        </button>

        <ThemeToggle />
        <ActivityMenu />

        <div className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden="true" />

        <Dropdown
          align="right"
          width="w-64"
          label="Account menu"
          trigger={(props) => (
            <button
              ref={props.ref}
              type="button"
              onClick={props.toggle}
              aria-expanded={props.open}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-lg px-1.5 py-1 transition hover:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Avatar name={profile?.displayName || profile?.email} size="sm" tone="primary" />
              <span className="hidden min-w-0 text-left sm:block">
                <span className="block max-w-[10rem] truncate text-caption font-medium text-fg">
                  {profile?.displayName || 'Account'}
                </span>
                <span className="block max-w-[10rem] truncate text-[11px] text-fg-subtle">
                  {profile?.email}
                </span>
              </span>
              <ChevronDown size={14} className="hidden text-fg-subtle sm:block" aria-hidden="true" />
            </button>
          )}
        >
          <div className="px-2.5 py-2">
            <p className="truncate text-caption font-medium text-fg">{profile?.displayName || 'Account'}</p>
            <p className="truncate text-[11px] text-fg-subtle">{profile?.email}</p>
            <div className="mt-1.5">
              <Badge tone={isAdmin ? 'primary' : 'neutral'}>{isAdmin ? 'Administrator' : 'Workspace user'}</Badge>
            </div>
          </div>
          <MenuSeparator />
          <MenuItem as={Link} to="/profile" icon={UserRound}>
            Profile
          </MenuItem>
          <MenuItem as={Link} to="/settings" icon={Settings}>
            Settings
          </MenuItem>
          <MenuSeparator />
          <MenuItem icon={LogOut} onClick={handleSignOut} disabled={signingOut} className="text-danger">
            {signingOut ? 'Signing out…' : 'Sign out'}
          </MenuItem>
        </Dropdown>
      </div>
    </header>
  );
}
