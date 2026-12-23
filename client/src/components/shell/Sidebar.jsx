import { Link, NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, Monitor, Sun, Moon, LogOut } from 'lucide-react';
import BrandMark from '../BrandMark.jsx';
import { useTheme } from '../../theme/ThemeProvider.jsx';
import { persistThemePreference } from '../../utils/preferences.js';
import { logout } from '../../services/auth.js';
import Avatar from '../ui/Avatar.jsx';
import Tooltip from '../ui/Tooltip.jsx';
import { ADMIN_NAV, WORKSPACE_NAV } from '../../config/nav.js';
import { cn } from '../../utils/cn.js';
import { useAuth } from '../../hooks/useAuth.js';

function NavItem({ item, collapsed, onNavigate }) {
  const Icon = item.icon;
  const link = (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      aria-label={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        cn(
          'sidebar-item group relative',
          collapsed ? 'justify-center px-0' : 'px-2.5',
          isActive && 'sidebar-item-active'
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              'absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-[#7DD3FC] transition-opacity',
              isActive ? 'opacity-100' : 'opacity-0'
            )}
            aria-hidden="true"
          />
          <Icon
            size={16}
            strokeWidth={1.7}
            className={cn('shrink-0', isActive ? 'text-[#7DD3FC]' : 'text-[rgb(var(--sidebar-muted))]')}
            aria-hidden="true"
          />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </>
      )}
    </NavLink>
  );

  return collapsed ? (
    <Tooltip label={item.label} position="right">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

export default function Sidebar({ collapsed = false, onToggleCollapse, onNavigate, showCollapse = true }) {
  const { theme, setTheme } = useTheme();
  const { isAdmin, profile } = useAuth();

  return (
    <div className="sidebar-surface flex h-full flex-col overflow-y-auto">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-white/12',
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <Link
          to={isAdmin ? '/admin' : '/dashboard'}
          className="flex min-w-0 items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          aria-label="BidQuiver home"
        >
          {collapsed ? (
            <BrandMark variant="mark" tone="dark" size={28} />
          ) : (
            <span className="flex min-w-0 flex-col">
              <BrandMark variant="wordmark" tone="dark" height={22} />
              <span className="mt-1.5 truncate text-[10px] font-medium uppercase tracking-[0.16em] text-[#7DD3FC]">
                {isAdmin ? 'Administration' : 'Tender workspace'}
              </span>
            </span>
          )}
        </Link>

        {showCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            aria-expanded={!collapsed}
            className="rounded-md p-1.5 text-[rgb(var(--sidebar-muted))] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <PanelLeftClose size={16} strokeWidth={1.7} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Workspace" className="min-h-24 flex-1 overflow-y-auto px-3 py-4">
        {!collapsed && (
          <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[rgb(var(--sidebar-muted))]/80">
            Workspace
          </p>
        )}
        <ul className="space-y-0.5">
          {WORKSPACE_NAV.map((item) => (
            <li key={item.to}>
              <NavItem item={item} collapsed={collapsed} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>

        {isAdmin && (
          <div className="mt-6">
            {collapsed ? (
              <div className="my-3 h-px bg-white/12" aria-hidden="true" />
            ) : (
              <p className="mb-2 px-2.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-[rgb(var(--sidebar-muted))]/80">
                Administration
              </p>
            )}
            <ul className="space-y-0.5">
              {ADMIN_NAV.map((item) => (
                <li key={item.to}>
                  <NavItem item={item} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>

      <div className="shrink-0 border-t border-white/15 p-3 space-y-2">
        <div role="group" aria-label="Appearance" className="flex items-center gap-1">
          {(collapsed
            ? [[theme, theme === 'system' ? Monitor : theme === 'light' ? Sun : Moon]]
            : [
                ['light', Sun],
                ['dark', Moon],
                ['system', Monitor],
              ]
          ).map(([mode, Icon]) => {
            const next = collapsed ? { light: 'dark', dark: 'system', system: 'light' }[mode] : mode;
            return (
              <button
                key={mode}
                type="button"
                aria-pressed={collapsed ? undefined : theme === mode}
                aria-label={next + ' theme'}
                title={'Use ' + next + ' theme'}
                onClick={() => {
                  setTheme(next);
                  persistThemePreference(next);
                }}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1 rounded-lg py-2 text-xs capitalize hover:bg-white/15',
                  mode === theme ? 'bg-white/10 text-sky-200' : 'text-zinc-300'
                )}
              >
                <Icon size={15} />
                {!collapsed && mode}
              </button>
            );
          })}
        </div>
        {!collapsed && profile && (
          <div className="flex items-center gap-2 rounded-lg bg-white/[0.07] p-2">
            <Link to="/profile" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2">
              <Avatar
                name={profile.displayName || profile.email}
                src={profile.photoURL}
                size="sm"
                tone="accent"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-semibold text-white">
                  {profile.displayName || 'User'}
                </p>
                <p className="truncate text-[10px] text-[rgb(var(--sidebar-muted))]">{profile.email}</p>
              </div>
            </Link>
            <button
              type="button"
              title="Sign out"
              aria-label="Sign out"
              onClick={logout}
              className="rounded-md p-2 hover:bg-white/10"
            >
              <LogOut size={16} />
            </button>
          </div>
        )}
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="flex w-full items-center justify-center rounded-md py-2 text-[rgb(var(--sidebar-muted))] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
          >
            <PanelLeftOpen size={16} strokeWidth={1.7} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
