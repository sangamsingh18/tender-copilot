import { ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn.js';

/** Accessible disclosure list built on native <details>. */
export default function FaqAccordion({ items = [], className = '', defaultOpen = -1 }) {
  return (
    <div className={cn('divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface/80 backdrop-blur-sm', className)}>
      {items.map((item, index) => (
        <details key={item.q} className="group" open={index === defaultOpen}>
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 px-5 py-4 text-left text-sm font-medium text-fg transition-colors hover:bg-primary-soft/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary sm:px-6 sm:py-5 [&::-webkit-details-marker]:hidden">
            <span>{item.q}</span>
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted text-fg-subtle transition-colors group-open:border-primary/45 group-open:bg-primary-soft group-open:text-primary">
              <ChevronDown
                size={14}
                className="transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </span>
          </summary>
          <p className="max-w-prose px-5 pb-5 pr-10 text-sm leading-relaxed text-fg-muted sm:px-6 sm:pb-6 sm:pr-14">
            {item.a}
          </p>
        </details>
      ))}
    </div>
  );
}
