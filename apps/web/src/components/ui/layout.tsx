import React from 'react';
import Link from 'next/link';
import { ArrowRight } from '@phosphor-icons/react';

/**
 * Layout primitives shared by every page. Use these instead of hand-rolled headers/cards
 * so spacing, type sizes and borders stay consistent:
 *
 *   <PageHeader title="…" description="…" actions={<button…/>} />
 *   <Panel title="…" action={{ href, label }}> …rows… </Panel>
 *   <Panel title="…" flush> <ul className="divide-y divide-line">…</ul> </Panel>
 *   <EmptyState title="…" description="…" action={…} />
 *   <StatTile label="…" value="…" hint="…" />
 */

export function PageHeader({
  title,
  description,
  actions,
  back,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  /** small link above the title, e.g. { href: '/courses', label: 'Đào tạo chuyên môn' } */
  back?: { href: string; label: string };
  /** optional row under the header (tabs, filters) */
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-6 space-y-4">
      {back && (
        <Link
          href={back.href}
          className="inline-flex items-center gap-1 text-[13px] font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowRight size={13} className="rotate-180" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 max-w-3xl">
          <h1 className="type-display text-[26px] sm:text-[30px]">{title}</h1>
          {description && (
            <p className="mt-1.5 text-[14px] text-muted">{description}</p>
          )}
        </div>
        {actions && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {actions}
          </div>
        )}
      </div>
      {children}
    </header>
  );
}

export function Panel({
  title,
  description,
  action,
  flush = false,
  className = '',
  bodyClassName = '',
  children,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  /** a link ({ href, label }) or any node shown at the right of the panel header */
  action?: { href: string; label: string } | React.ReactNode;
  /** no body padding: for lists/tables that run edge to edge */
  flush?: boolean;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  const actionNode =
    action && typeof action === 'object' && 'href' in (action as object) ? (
      <Link
        href={(action as { href: string }).href}
        className="inline-flex items-center gap-1 text-[13px] font-medium text-navy hover:underline"
      >
        {(action as { label: string }).label}
        <ArrowRight size={13} />
      </Link>
    ) : (
      (action as React.ReactNode)
    );

  return (
    <section
      className={`overflow-hidden rounded-2xl border border-line bg-white ${className}`}
    >
      {(title || actionNode) && (
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
            )}
            {description && (
              <p className="mt-0.5 text-[13px] text-muted">{description}</p>
            )}
          </div>
          {actionNode && <div className="shrink-0">{actionNode}</div>}
        </div>
      )}
      <div className={`${flush ? '' : 'p-5'} ${bodyClassName}`}>{children}</div>
    </section>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center text-center ${compact ? 'px-4 py-6' : 'px-6 py-12'}`}
    >
      {icon && (
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-gold-soft text-gold-deep">
          {icon}
        </span>
      )}
      <p className="text-[14px] font-semibold text-ink">{title}</p>
      {description && (
        <p className="mt-1 max-w-sm text-[13px] text-muted">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  tone = 'default',
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: 'default' | 'danger' | 'success';
}) {
  const color =
    tone === 'danger'
      ? 'text-danger'
      : tone === 'success'
        ? 'text-success'
        : 'text-ink';
  return (
    <div className="rounded-2xl border border-line bg-white px-5 py-4">
      <p className="text-[12px] font-medium text-muted">{label}</p>
      <p className={`type-figure mt-1 text-[26px] font-semibold ${color}`}>
        {value}
      </p>
      {hint && <p className="mt-0.5 text-[12px] text-muted">{hint}</p>}
    </div>
  );
}

/** Pill-style segmented tabs for switching views inside a page. */
export function Tabs<T extends string>({
  value,
  onChange,
  items,
  label,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { value: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={label}
      className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-white p-1"
    >
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(it.value)}
            className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              active ? 'bg-ink text-white' : 'text-muted hover:text-ink'
            }`}
          >
            {it.label}
            {typeof it.count === 'number' && (
              <span
                className={`ml-1.5 font-mono text-[11px] ${active ? 'text-gold' : 'text-muted'}`}
              >
                {it.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
