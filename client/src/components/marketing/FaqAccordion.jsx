import { ChevronDown } from 'lucide-react';
import { cn } from '../../utils/cn.js';

/** Accessible disclosure list built on native <details>. */
export default function FaqAccordion({ items = [], className = '', defaultOpen = -1 }) {
  return (
    <div className={cn('divide-y divide-line border-y border-line', className)}>
      {items.map((item, index) => (
        <details key={item.q} className="group" open={index === defaultOpen}>
          <summary className="flex cursor-pointer list-none items-start justify-between gap-4 py-4 text-left text-sm font-medium text-fg transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
            <span>{item.q}</span>
            <ChevronDown
              size={16}
              className="mt-0.5 shrink-0 text-fg-subtle transition-transform duration-200 group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <p className="max-w-prose pb-5 pr-8 text-sm leading-relaxed text-fg-muted">{item.a}</p>
        </details>
      ))}
    </div>
  );
}
