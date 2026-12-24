import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import CommandPalette from '../components/shell/CommandPalette.jsx';
import Sidebar from '../components/shell/Sidebar.jsx';
import Topbar from '../components/shell/Topbar.jsx';
import { cn } from '../utils/cn.js';

const WIDTH_KEY = 'tc.sidebarWidth';
const MIN_WIDTH = 72;
const MAX_WIDTH = 360;
const DEFAULT_WIDTH = 268;
const COLLAPSED_WIDTH = 76;

function readWidth() {
  try {
    const raw = window.localStorage.getItem(WIDTH_KEY);
    const n = raw ? Number(raw) : NaN;
    if (Number.isFinite(n) && n >= MIN_WIDTH && n <= MAX_WIDTH) return n < 220 ? COLLAPSED_WIDTH : n;
  } catch {
    /* ignore */
  }
  return DEFAULT_WIDTH;
}

export default function DashboardLayout() {
  const [width, setWidth] = useState(readWidth);
  const [dragging, setDragging] = useState(false);
  const dragStartX = useRef(0);
  const dragStartWidth = useRef(0);

  const collapsed = width <= 96;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const location = useLocation();

  const toggleCollapsed = useCallback(() => {
    setWidth((current) => {
      const next = current <= 96 ? DEFAULT_WIDTH : COLLAPSED_WIDTH;
      try {
        window.localStorage.setItem(WIDTH_KEY, String(next));
      } catch {
        /* storage unavailable */
      }
      return next;
    });
  }, []);

  const startResize = useCallback((event) => {
    event.preventDefault();
    dragStartX.current = event.clientX;
    dragStartWidth.current = width;
    setDragging(true);
  }, [width]);

  useEffect(() => {
    if (!dragging) return undefined;
    const onMove = (event) => {
      const delta = event.clientX - dragStartX.current;
      const next = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, dragStartWidth.current + delta));
      setWidth(next < 220 ? COLLAPSED_WIDTH : next);
    };
    const onUp = () => {
      setDragging(false);
      setWidth((current) => {
        try {
          window.localStorage.setItem(WIDTH_KEY, String(current));
        } catch {
          /* storage unavailable */
        }
        return current;
      });
    };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [dragging]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-bg">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-lg focus:bg-primary-solid focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-primary"
      >
        Skip to content
      </a>

      <div className="flex min-h-screen">
        <aside
          className={cn(
            'group/sidebar sticky top-0 hidden h-screen shrink-0 border-r border-line lg:block',
            dragging ? '' : 'transition-[width] duration-200 ease-entrance'
          )}
          style={{ width: `${width}px` }}
        >
          <div className="relative h-full">
            <Sidebar
              collapsed={collapsed}
              onToggleCollapse={toggleCollapsed}
              showCollapse
            />
            <button
              type="button"
              aria-label="Resize sidebar"
              onMouseDown={startResize}
              className="absolute right-0 top-0 z-20 h-full w-1.5 cursor-col-resize bg-transparent transition-colors hover:bg-[#38BDF8]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
            />
          </div>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button
              type="button"
              aria-label="Close navigation"
              className="absolute inset-0 animate-fade-in bg-[#0B1220]/55 backdrop-blur-[2px]"
              onClick={() => setMobileOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              className="sidebar-surface relative flex h-full w-[280px] animate-slide-in-right flex-col border-r border-white/10 shadow-lg"
            >
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-4 z-10 rounded-md p-1.5 text-[rgb(var(--sidebar-muted))] transition hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-[#38BDF8]"
              >
                <X size={17} aria-hidden="true" />
              </button>
              <Sidebar onNavigate={() => setMobileOpen(false)} showCollapse={false} />
            </div>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            onOpenMobile={() => setMobileOpen(true)}
            onOpenSearch={() => setPaletteOpen(true)}
          />
          <main
            id="main-content"
            className={location.pathname.endsWith('/chat')
              ? 'flex h-[calc(100dvh-4rem)] min-h-0 flex-col overflow-hidden'
              : 'mx-auto w-full max-w-content flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8'}
          >
            <Suspense key={location.pathname} fallback={<div role="status" className="animate-pulse rounded-xl bg-surface p-6 text-fg-muted">Loading workspace…</div>}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
