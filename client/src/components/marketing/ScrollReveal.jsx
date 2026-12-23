import { useEffect, useRef, useState } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * Scroll-triggered reveal. Content is visible immediately when motion is
 * reduced (handled in CSS) or when IntersectionObserver is unavailable.
 */
export default function ScrollReveal({
  as: Tag = 'div',
  delay = 0,
  className = '',
  children,
  once = true,
  ...props
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === 'undefined' || node.getBoundingClientRect().top < window.innerHeight) {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setVisible(true);
            if (once) observer.unobserve(entry.target);
          } else if (!once) {
            setVisible(false);
          }
        });
      },
      { rootMargin: '0px 0px 50px 0px', threshold: 0 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [once]);

  return (
    <Tag
      ref={ref}
      className={cn('reveal', visible && 'is-visible', className)}
      style={{ '--reveal-delay': `${delay}ms` }}
      {...props}
    >
      {children}
    </Tag>
  );
}
