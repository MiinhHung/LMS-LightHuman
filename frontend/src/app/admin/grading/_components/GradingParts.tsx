'use client';

import React from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { btnPrimary, StickyBar } from '../../_components/ui';
import type { GradingTab, QueueItem } from './grading';

/** The attempts or submissions on the left; the open one is marked. */
export function QueueList({
  items,
  openId,
  kind,
  onOpen,
}: {
  items: QueueItem[];
  openId?: string;
  kind: GradingTab;
  onOpen: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => {
        const open = item.id === openId;
        return (
          <li key={item.id}>
            <button
              type="button"
              aria-current={open || undefined}
              onClick={() => onOpen(item.id)}
              className={`block w-full px-5 py-4 text-left transition-colors focus-visible:-outline-offset-2 ${
                open ? 'xl:bg-gold-soft' : 'hover:bg-wash'
              }`}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-[15px] font-semibold leading-snug text-ink">
                  {item.learner}
                </span>
                {item.score && (
                  <span className="shrink-0 text-[14px] font-medium tabular-nums text-ink">
                    {item.score}
                  </span>
                )}
              </span>
              <span className="mt-1 block text-[14px] text-body">
                {item.title}
              </span>
              <span className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[14px] tabular-nums text-muted">
                {item.when}
                {item.passed !== undefined && (
                  <StatusBadge status={resultStatus(item.passed, kind)} />
                )}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function resultStatus(passed: boolean, kind: GradingTab): string {
  if (passed) return 'PASSED';
  return kind === 'essays' ? 'FAILED' : 'NEEDS_REVISION';
}

/** Who handed in what, above the work itself. */
export function DetailHeader({
  learner,
  title,
  facts,
  aside,
}: {
  learner: string;
  title: string;
  /** one <span> each */
  facts: React.ReactNode;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-5 sm:px-6">
      <div className="min-w-0">
        <h2 className="type-display text-[22px] leading-snug text-ink">
          {learner}
        </h2>
        <p className="mt-1 text-[15px] text-body">{title}</p>
        <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-muted">
          {facts}
        </p>
      </div>
      {aside}
    </div>
  );
}

export function SaveBar({
  saving,
  hasNext,
  error,
  children,
}: {
  saving: boolean;
  hasNext: boolean;
  error: string;
  /** result so far */
  children: React.ReactNode;
}) {
  return (
    <StickyBar error={error}>
      <div className="min-w-0 text-[14px] text-muted">{children}</div>
      <button
        type="submit"
        disabled={saving}
        className={`${btnPrimary} max-sm:h-11 max-sm:w-full`}
      >
        {saving ? 'Đang lưu' : hasNext ? 'Lưu và chấm bài tiếp' : 'Lưu kết quả'}
      </button>
    </StickyBar>
  );
}

export function DetailSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải bài làm"
      className="space-y-4 px-5 py-6 sm:px-6"
    >
      {['h-8 w-2/5', 'h-5 w-3/5', 'h-40 w-full', 'h-24 w-full'].map((size) => (
        <div
          key={size}
          className={`animate-pulse rounded-xl bg-subtle motion-reduce:animate-none ${size}`}
        />
      ))}
    </div>
  );
}
