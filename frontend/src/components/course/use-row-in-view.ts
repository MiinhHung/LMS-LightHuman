'use client';

import { useEffect, useRef } from 'react';

/**
 * Keeps the open row visible in a list that scrolls on its own (long courses).
 * Mark the scrolling box with `data-curriculum-scroll` and put the ref on the open row.
 */
export function useRowInView(openKey: string | undefined) {
  const rowRef = useRef<HTMLButtonElement | null>(null);
  const shownKey = useRef<string | undefined>(undefined);

  // After every render, not only when the key changes: the row of a folded module mounts later
  useEffect(() => {
    const row = rowRef.current;
    const box = row?.closest<HTMLElement>('[data-curriculum-scroll]');
    if (!row || !box || shownKey.current === openKey) return;
    shownKey.current = openKey;
    const rowRect = row.getBoundingClientRect();
    const boxRect = box.getBoundingClientRect();
    if (rowRect.top < boxRect.top || rowRect.bottom > boxRect.bottom) {
      box.scrollTop += rowRect.top - boxRect.top - boxRect.height / 3;
    }
  });

  return rowRef;
}
