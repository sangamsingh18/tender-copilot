import { Link, NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen, ShieldCheck } from 'lucide-react';
import BrandMark from '../BrandMark.jsx';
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
          'group relative flex items-center gap-3 rounded-lg py-2 text-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          collapsed ? 'justify-center px-0' : 'px-2.5',
          isActive
            ? 'bg-primary-soft font-semibold text-primary'
            : 'text-fg-muted hover:bg-bg-subtle hover:text-fg'
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              'absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full bg-primary transition-opacity',
              isActive ? 'opacity-100' : 'opacity-0'
            )}
            aria-hidden="true"
          />
          <Icon size={17} className="shrink-0" aria-hidden="true" />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </>
      )}
    </NavLink>
  );

  return collapsed ? <Tooltip label={item.label} position="right">{link}</Tooltip> : link;
}

export default function Sidebar({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  showCollapse = true,
}) {
  const { isAdmin } = useAuth();

  return (
    <div className="flex h-full flex-col bg-surface">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-line',
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <Link
          to={isAdmin ? '/admin' : '/dashboard'}
          className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="Tender Copilot home"
        >
          <BrandMark size={30} />
          {!collapsed && (
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold tracking-[-0.01em] text-fg">
                Tender Copilot
              </span>
              <span className="block truncate text-[10px] uppercase tracking-[0.1em] text-fg-subtle">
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
            className="rounded-md p-1.5 text-fg-subtle transition hover:bg-bg-subtle hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
          >
            <PanelLeftClose size={17} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-2.5 py-4">
        <ul className="space-y-1">
          {WORKSPACE_NAV.map((item) => (
            <li key={item.to}>
              <NavItem item={item} collapsed={collapsed} onNavigate={onNavigate} />
            </li>
          ))}
        </ul>

        {isAdmin && (
          <>
            <div className={cn('my-4 flex items-center gap-2', collapsed ? 'justify-center' : 'px-2.5')}>
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
              {!collapsed && (
                <span className="text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">
                  Admin
                </span>
              )}
              <span className="h-px flex-1 bg-line" aria-hidden="true" />
            </div>
            <ul className="space-y-1">
              {ADMIN_NAV.map((item) => (
                <li key={item.to}>
                  <NavItem item={item} collapsed={collapsed} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </>
        )}
      </nav>

      <div className="shrink-0 border-t border-line p-2.5">
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="flex w-full items-center justify-center rounded-lg py-2 text-fg-subtle transition hover:bg-bg-subtle hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
          >
            <PanelLeftOpen size={17} aria-hidden="true" />
          </button>
        ) : (
          <div className="flex items-center gap-2 rounded-lg bg-surface-muted px-2.5 py-2">
            <ShieldCheck size={15} className="shrink-0 text-fg-subtle" aria-hidden="true" />
            <p className="min-w-0 text-[11px] leading-snug text-fg-muted">
              Approval workflows are enforced. Bids never submit automatically.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
