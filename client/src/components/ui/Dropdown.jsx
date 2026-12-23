import { cloneElement, useCallback, useEffect, useRef, useState } from 'react';
import { cn } from '../../utils/cn.js';

const ALIGN = {
  left: 'left-0',
  right: 'right-0',
  center: 'left-1/2 -translate-x-1/2',
};

/**
 * Menu primitive. `trigger` may be an element or a render function
 * receiving { open, toggle, ref, 'aria-expanded' }.
 */
export default function Dropdown({
  trigger,
  children,
  align = 'right',
  className = '',
  panelClassName = '',
  label = 'Menu',
  width = 'w-56',
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus?.();
  }, []);

  const toggle = useCallback(() => setOpen((value) => !value), []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close(true);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(() => {
      panelRef.current?.querySelector('[data-menu-item]')?.focus();
    }, 20);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.clearTimeout(timer);
    };
  }, [open, close]);

  const onPanelKeyDown = (event) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = Array.from(panelRef.current?.querySelectorAll('[data-menu-item]') || []);
    if (!items.length) return;
    const index = items.indexOf(document.activeElement);
    let next = 0;
    if (event.key === 'ArrowDown') next = (index + 1) % items.length;
    else if (event.key === 'ArrowUp') next = (index - 1 + items.length) % items.length;
    else if (event.key === 'End') next = items.length - 1;
    items[next]?.focus();
  };

  return (
    <div ref={rootRef} className={cn('relative', className)}>
      {typeof trigger === 'function'
        ? trigger({ open, toggle, ref: triggerRef })
        : cloneElement(trigger, {
            onClick: (event) => {
              trigger.props.onClick?.(event);
              toggle();
            },
            'aria-expanded': open,
            'aria-haspopup': 'menu',
            ref: triggerRef,
          })}

      {open && (
        <div
          ref={panelRef}
          role="menu"
          aria-label={label}
          onKeyDown={onPanelKeyDown}
          onClick={(event) => {
            if (event.target.closest('[data-menu-item]')) close();
          }}
          className={cn(
            'absolute max-w-[calc(100vw-1rem)] max-h-[70dvh] overflow-y-auto max-sm:fixed max-sm:inset-x-2 max-sm:top-14 max-sm:mx-auto z-40 mt-2 animate-scale-in rounded-xl border border-line bg-surface-elevated p-1.5 shadow-lg focus:outline-none',
            'origin-top',
            ALIGN[align] || ALIGN.right,
            width,
            panelClassName
          )}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ children, icon: Icon, className = '', as: Component = 'button', ...props }) {
  return (
    <Component
      data-menu-item
      role="menuitem"
      type={Component === 'button' ? 'button' : undefined}
      className={cn(
        'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-label text-fg transition hover:bg-bg-subtle focus-visible:bg-bg-subtle focus-visible:outline-none',
        className
      )}
      {...props}
    >
      {Icon && <Icon size={15} className="shrink-0 text-fg-subtle" aria-hidden="true" />}
      <span className="min-w-0 flex-1 truncate">{children}</span>
    </Component>
  );
}

export function MenuLabel({ children }) {
  return (
    <p className="px-2.5 pb-1 pt-2 text-eyebrow uppercase tracking-[0.08em] text-fg-subtle">
      {children}
    </p>
  );
}

export function MenuSeparator() {
  return <div className="my-1.5 h-px bg-line" role="separator" />;
}
