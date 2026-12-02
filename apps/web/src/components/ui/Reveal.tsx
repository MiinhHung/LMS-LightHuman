'use client';

import React, { useEffect, useRef, useState } from 'react';

/**
 * Fades/slides its content in the first time it scrolls into view (`.reveal` in globals.css).
 * Content is visible by default; it is only hidden once JS has mounted, so nothing is lost
 * without JS, and "reduce motion" shows it immediately.
 */
export function Reveal({
  children,
  className = '',
  as: Tag = 'div',
}: {
  children: React.ReactNode;
  className?: string;
  as?: 'div' | 'section';
}) {
  const ref = useRef<HTMLElement | null>(null);
  const [revealed, setRevealed] = useState<boolean | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    setRevealed(false);
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setRevealed(true);
          obs.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement>}
      className={`reveal ${className}`}
      data-revealed={revealed === null ? undefined : String(revealed)}
    >
      {children}
    </Tag>
  );
}
