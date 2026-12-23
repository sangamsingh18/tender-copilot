import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Bell,
  CheckCheck,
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
import { persistThemePreference } from '../../utils/preferences.js';
import { useTheme } from '../../theme/ThemeProvider.jsx';
import api from '../../services/api.js';
import { logout } from '../../services/auth.js';
import { breadcrumbsFor } from '../../config/nav.js';
import { formatDateTime, timeAgo } from '../../utils/format.js';

function ThemeToggle() {
  const { resolved, toggleTheme } = useTheme();
  const dark = resolved === 'dark';
  const handleToggle = () => {
    const next = dark ? 'light' : 'dark';
    toggleTheme();
    persistThemePreference(next);
  };
  return (
    <Tooltip label={dark ? 'Switch to light theme' : 'Switch to dark theme'}>
      <button
        type="button"
        onClick={handleToggle}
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

function notificationIconTone(type) {
  if (type === 'deadline') return 'bg-chart-4/15 text-chart-4';
  if (type === 'bid') return 'bg-chart-1/15 text-chart-1';
  if (type === 'ai') return 'bg-chart-6/15 text-chart-6';
  return 'bg-chart-3/15 text-chart-3';
}

function NotificationMenu() {
  const navigate = useNavigate();
  const [state, setState] = useState({ loading: true, items: [], unread: 0, error: '' });

  const load = async () => {
    try {
      const response = await api.get('/notifications');
      setState({ loading: false, items: response.data?.items || [], unread: response.data?.unread || 0, error: '' });
    } catch {
      setState((current) => ({ ...current, loading: false, error: 'Could not load notifications.' }));
    }
  };

  useEffect(() => {
    load();
    const timer = window.setInterval(load, 60000);
    return () => window.clearInterval(timer);
  }, []);

  const markAll = async () => {
    try {
      await api.post('/notifications/read-all');
      setState((current) => ({
        ...current,
        unread: 0,
        items: current.items.map((item) => ({ ...item, read: true })),
      }));
    } catch {
      /* keep existing state */
    }
  };

  const openItem = async (item) => {
    if (!item.read) {
      api.patch(`/notifications/${item.id}/read`).catch(() => undefined);
      setState((current) => ({
        ...current,
        unread: Math.max(0, current.unread - 1),
        items: current.items.map((row) => (row.id === item.id ? { ...row, read: true } : row)),
      }));
    }
    if (item.link) navigate(item.link);
  };

  return (
    <Dropdown
      align="right"
      width="w-[22rem] max-w-[calc(100vw-2rem)]"
      label="Notifications"
      trigger={(props) => (
        <button
          ref={props.ref}
          type="button"
          onClick={() => {
            props.toggle();
            load();
          }}
          aria-expanded={props.open}
          aria-haspopup="menu"
          aria-label={state.unread ? `Notifications, ${state.unread} unread` : 'Notifications'}
          className="relative rounded-lg p-2 text-fg-muted transition hover:bg-bg-subtle hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Bell size={17} aria-hidden="true" />
          {state.unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-chart-5 px-1 text-[9px] font-bold tabular text-white">
              {state.unread > 9 ? '9+' : state.unread}
            </span>
          )}
        </button>
      )}
    >
      <div className="flex items-center justify-between px-2.5 py-2">
        <p className="text-label font-semibold text-fg">Notifications</p>
        {state.unread > 0 && (
          <button
            type="button"
            onClick={markAll}
            className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <CheckCheck size={12} aria-hidden="true" /> Mark all read
          </button>
        )}
      </div>
      <MenuSeparator />
      {state.loading ? (
        <p className="px-2.5 py-4 text-caption text-fg-muted" role="status">Loading notifications…</p>
      ) : state.error ? (
        <p className="px-2.5 py-4 text-caption text-danger">{state.error}</p>
      ) : state.items.length ? (
        <ul className="max-h-96 overflow-y-auto">
          {state.items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => openItem(item)}
                className="flex w-full items-start gap-2.5 px-2.5 py-2.5 text-left transition hover:bg-bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              >
                <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${notificationIconTone(item.type)}`} aria-hidden="true">
                  <Bell size={13} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-start gap-2">
                    <span className={`block min-w-0 flex-1 text-caption leading-snug ${item.read ? 'text-fg-muted' : 'font-semibold text-fg'}`}>
                      {item.title}
                    </span>
                    {!item.read && <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-chart-1" aria-label="Unread" />}
                  </span>
                  {item.body && <span className="mt-0.5 block text-[11px] leading-snug text-fg-subtle">{item.body}</span>}
                  <span className="mt-0.5 block text-[10px] text-fg-subtle" title={formatDateTime(item.createdAt)}>
                    {timeAgo(item.createdAt)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-2.5 py-4 text-caption text-fg-muted">No notifications. You are up to date.</p>
      )}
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
        <NotificationMenu />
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
              <Avatar name={profile?.displayName || profile?.email} src={profile?.photoURL} size="sm" tone="primary" />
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
