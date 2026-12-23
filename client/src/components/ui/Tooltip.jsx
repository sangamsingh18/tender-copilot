import { createPortal } from 'react-dom';
import { useId, useState } from 'react';
import { cn } from '../../utils/cn.js';

const POSITIONS = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
};

export default function Tooltip({ label, children, position = 'top', className = '' }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const show = (event) => setOpen(event.currentTarget.getBoundingClientRect());

  if (!label) return children;

  return (
    <span
      className={cn('relative inline-flex', className)}
      onMouseEnter={show}
      onMouseLeave={() => setOpen(false)}
      onFocusCapture={show}
      onBlurCapture={() => setOpen(false)}
    >
      <span aria-describedby={open ? id : undefined} className="inline-flex">
        {children}
      </span>
      {open && position === 'right' && createPortal(
        <span id={id} role="tooltip" className="pointer-events-none fixed z-[80] -translate-y-1/2 rounded-md border border-line bg-fg px-2 py-1 text-xs text-bg shadow-md"
          style={{left:open.right + 8,top:open.top + open.height / 2}}>{label}</span>, document.body)}
      {open && position !== 'right' && (
        <span
          role="tooltip"
          id={id}
          className={cn(
            'pointer-events-none absolute z-50 w-max max-w-[16rem] animate-fade-in rounded-md border border-line-strong bg-fg px-2 py-1 text-[11px] font-medium leading-snug text-bg shadow-md',
            POSITIONS[position] || POSITIONS.top
          )}
        >
          {label}
        </span>
      )}
    </span>
  );
}
