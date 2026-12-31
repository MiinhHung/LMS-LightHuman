import React from 'react';
import Link from 'next/link';
import { CaretRight, WarningCircle } from '@phosphor-icons/react';
import { EmptyState } from './layout';

/**
 * The one list style of the learner pages. Put rows inside a flush Panel:
 *
 *   <Panel title="…" flush>
 *     <List>
 *       <ListRow href="…" title="…" meta={<><span>…</span></>} aside={…} />
 *     </List>
 *   </Panel>
 */
export function List({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-line">{children}</ul>;
}

export function ListRow({
  href,
  onClick,
  lead,
  title,
  meta,
  aside,
}: {
  /** makes the whole row a link; use `onClick` for rows that open a panel */
  href?: string;
  onClick?: () => void;
  /** icon or date block in front of the text */
  lead?: React.ReactNode;
  title: React.ReactNode;
  /** short facts, one <span> each */
  meta?: React.ReactNode;
  /** progress, score or status; moves under the text on phones */
  aside?: React.ReactNode;
}) {
  const body = (
    <>
      {lead}
      <span className="flex min-w-0 flex-1 flex-col gap-x-6 gap-y-2 sm:flex-row sm:items-center">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug text-ink">
            {title}
          </span>
          {meta && (
            <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-muted">
              {meta}
            </span>
          )}
        </span>
        {aside && (
          <span className="flex shrink-0 flex-wrap items-center gap-3">
            {aside}
          </span>
        )}
      </span>
      {(href || onClick) && (
        <CaretRight
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted"
        />
      )}
    </>
  );
  const layout = 'flex w-full items-center gap-4 px-5 py-4 text-left';
  const hover = 'transition-colors hover:bg-wash';

  return (
    <li>
      {href ? (
        <Link href={href} className={`${layout} ${hover}`}>
          {body}
        </Link>
      ) : onClick ? (
        <button
          type="button"
          onClick={onClick}
          className={`${layout} ${hover}`}
        >
          {body}
        </button>
      ) : (
        <div className={layout}>{body}</div>
      )}
    </li>
  );
}

/** Finished parts out of all parts, with the same bar everywhere. */
export function ProgressCount({
  done,
  total,
  unit = 'bài',
}: {
  done: number;
  total: number;
  unit?: string;
}) {
  const pct = total ? (done / total) * 100 : 0;
  return (
    <span className="flex items-center gap-3">
      <span className="progress-rail w-28 shrink-0" aria-hidden="true">
        <span className="progress-fill block" style={{ width: `${pct}%` }} />
      </span>
      <span className="whitespace-nowrap text-[14px] tabular-nums text-muted">
        {done}/{total} {unit}
      </span>
    </span>
  );
}

/** Day and month in front of a class. */
export function DateBlock({ date }: { date: string }) {
  const d = new Date(date);
  return (
    <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-subtle text-ink">
      <span className="text-[20px] font-semibold leading-none tabular-nums">
        {d.getDate()}
      </span>
      <span className="mt-1 text-[13px] leading-none text-muted">
        Thg {d.getMonth() + 1}
      </span>
    </span>
  );
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-hidden="true" className="divide-y divide-line">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="space-y-2 px-5 py-4">
          <div className="h-5 w-3/5 animate-pulse rounded bg-subtle" />
          <div className="h-4 w-2/5 animate-pulse rounded bg-subtle" />
        </div>
      ))}
    </div>
  );
}

export function LoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div role="alert">
      <EmptyState
        icon={<WarningCircle size={20} />}
        title="Chưa tải được dữ liệu"
        description={message}
        action={
          <button
            type="button"
            onClick={onRetry}
            className="btn-secondary h-10 px-5 text-[14px]"
          >
            Thử lại
          </button>
        }
      />
    </div>
  );
}
