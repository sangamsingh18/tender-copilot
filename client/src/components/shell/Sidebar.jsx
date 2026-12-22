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
          'group relative flex h-9 items-center gap-2.5 rounded-lg text-label transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          collapsed ? 'justify-center px-0' : 'px-2.5',
          isActive
            ? 'bg-primary-soft font-medium text-primary'
            : 'text-fg-muted hover:bg-surface/70 hover:text-fg'
        )
      }
    >
      {({ isActive }) => (
        <>
          <span
            className={cn(
              'absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary transition-opacity',
              isActive ? 'opacity-100' : 'opacity-0'
            )}
            aria-hidden="true"
          />
          <Icon size={16} strokeWidth={1.7} className="shrink-0" aria-hidden="true" />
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

export default function Sidebar({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  showCollapse = true,
}) {
  const { isAdmin } = useAuth();

  return (
    <div className="flex h-full flex-col bg-bg-subtle">
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-line',
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        )}
      >
        <Link
          to={isAdmin ? '/admin' : '/dashboard'}
          className="flex min-w-0 items-center rounded-md py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label="BidQuiver home"
        >
          {collapsed ? (
            <BrandMark variant="mark" size={28} />
          ) : (
            <span className="flex min-w-0 flex-col">
              <BrandMark variant="wordmark" height={21} />
              <span className="mt-1 truncate text-[11px] leading-none text-fg-subtle">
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
            className="rounded-md p-1.5 text-fg-subtle transition-colors hover:bg-surface hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <PanelLeftClose size={16} strokeWidth={1.7} aria-hidden="true" />
          </button>
        )}
      </div>

      <nav aria-label="Workspace" className="flex-1 overflow-y-auto px-3 py-4">
        {!collapsed && (
          <p className="mb-2 px-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-fg-subtle">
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
              <div className="my-3 h-px bg-line" aria-hidden="true" />
            ) : (
              <p className="mb-2 px-2.5 text-[11px] font-medium uppercase tracking-[0.12em] text-fg-subtle">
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

      <div className="shrink-0 border-t border-line p-3">
        {collapsed ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="flex w-full items-center justify-center rounded-lg py-2 text-fg-subtle transition-colors hover:bg-surface hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <PanelLeftOpen size={16} strokeWidth={1.7} aria-hidden="true" />
          </button>
        ) : (
          <div className="flex items-start gap-2 rounded-lg border border-line bg-surface/70 px-3 py-2.5">
            <ShieldCheck size={15} strokeWidth={1.7} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <p className="min-w-0 text-[11px] leading-snug text-fg-muted">
              Approval gates are enforced. Bids never submit automatically.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
