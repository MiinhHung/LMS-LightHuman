import React from 'react';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import type { OutlineItem } from './course-outline';

export interface LearnNav {
  prev: OutlineItem | null;
  next: OutlineItem | null;
  go: (item: OutlineItem) => void;
}

/**
 * Bottom bar of the course player: previous, the action for this item, next.
 * Exactly one button is dark: the action while it is still to do, "Bài tiếp" afterwards.
 */
export function LearnFooter({
  nav,
  nextIsPrimary = false,
  children,
}: {
  nav: LearnNav;
  nextIsPrimary?: boolean;
  children?: React.ReactNode;
}) {
  const { prev, next, go } = nav;
  const side =
    'inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 px-3 text-[15px] sm:px-5';
  return (
    <footer className="sticky bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto flex h-[68px] max-w-[760px] items-center justify-between gap-2 px-4 sm:px-6">
        {prev ? (
          <button
            type="button"
            onClick={() => go(prev)}
            className={`btn-secondary ${side}`}
          >
            <ArrowLeft size={18} aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Bài trước</span>
          </button>
        ) : (
          <span className="min-w-11" />
        )}

        <div className="flex min-w-0 flex-1 items-center justify-center text-center text-[14px] text-muted">
          {children}
        </div>

        {next ? (
          <button
            type="button"
            disabled={next.locked}
            onClick={() => go(next)}
            className={`${nextIsPrimary && !next.locked ? 'btn-primary' : 'btn-secondary'} ${side}`}
          >
            <span className="sr-only sm:not-sr-only">Bài tiếp</span>
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        ) : (
          <span className="min-w-11" />
        )}
      </div>
    </footer>
  );
}
