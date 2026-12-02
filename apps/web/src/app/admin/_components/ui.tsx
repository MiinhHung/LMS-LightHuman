'use client';

import React, { useEffect, useId } from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';

/**
 * Admin-only presentation helpers layered on top of `@/components/ui/layout`.
 * They keep tables, filters, forms and modals identical across the admin pages.
 */

// ---------- class tokens ----------

export const btnPrimary =
  'btn-primary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-[13px]';
export const btnSecondary =
  'btn-secondary inline-flex items-center justify-center gap-1.5 px-4 py-2 text-[13px]';
export const btnPrimarySm =
  'btn-primary inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[12px]';
export const btnSecondarySm =
  'btn-secondary inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-[12px]';
/** text-style action inside table rows */
export const linkBtn =
  'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-navy transition-colors hover:bg-subtle disabled:opacity-50';
export const linkBtnDanger =
  'inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50';
export const iconBtn =
  'inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40';

export const inputCls =
  'w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus:border-navy focus:ring-2 focus:ring-navy/10 disabled:bg-wash';
export const filterCls =
  'h-9 rounded-full border border-line bg-white px-3.5 text-[13px] text-ink outline-none transition-colors focus:border-navy focus:ring-2 focus:ring-navy/10';

export const tableCls = 'w-full text-left text-[13px]';
export const theadCls = 'border-b border-line bg-wash';
export const thCls =
  'whitespace-nowrap px-4 py-2.5 text-[12px] font-medium text-muted';
export const tdCls = 'px-4 py-3 align-middle';
export const trCls = 'transition-colors hover:bg-wash';

// ---------- form pieces ----------

export function Field({
  label,
  hint,
  className = '',
  children,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-[12px] font-medium text-muted">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1 block text-[11px] text-muted">{hint}</span>
      )}
    </label>
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  children,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={className}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${filterCls} max-w-[220px]`}
      >
        {children}
      </select>
    </label>
  );
}

export function SearchInput({
  label,
  value,
  onChange,
  placeholder,
  className = '',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
}) {
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{label}</span>
      <MagnifyingGlass
        size={15}
        aria-hidden="true"
        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${filterCls} w-full pl-9`}
      />
    </label>
  );
}

/** One horizontal row of filters/actions, used inside a Panel above a table. */
export function Toolbar({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-wrap items-center gap-2 border-b border-line px-4 py-3 ${className}`}
    >
      {children}
    </div>
  );
}

// ---------- feedback ----------

export function Notice({
  tone,
  children,
  onDismiss,
}: {
  tone: 'success' | 'danger' | 'info';
  children: React.ReactNode;
  onDismiss?: () => void;
}) {
  const cls =
    tone === 'success'
      ? 'border-success-line bg-success-soft text-success'
      : tone === 'danger'
        ? 'border-danger-line bg-danger-soft text-danger'
        : 'border-line bg-subtle text-navy';
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-2.5 text-[13px] ${cls}`}
    >
      <div className="min-w-0">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo"
          className="shrink-0 rounded p-0.5 opacity-70 hover:opacity-100"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 animate-pulse rounded-xl bg-subtle" />
      ))}
    </div>
  );
}

// ---------- modal ----------

/**
 * Consistent modal: rounded-2xl sheet, header with title + close, scrollable body,
 * footer with right-aligned actions. Closes on Escape (and backdrop click when not a form).
 * Pass `onSubmit` to render the sheet as a <form>.
 */
export function Modal({
  title,
  description,
  onClose,
  children,
  footer,
  onSubmit,
  size = 'md',
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  onSubmit?: (e: React.FormEvent) => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const titleId = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const width =
    size === 'sm'
      ? 'max-w-md'
      : size === 'lg'
        ? 'max-w-3xl'
        : size === 'xl'
          ? 'max-w-5xl'
          : 'max-w-lg';

  const inner = (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 id={titleId} className="text-[16px] font-semibold text-ink">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-[13px] text-muted">{description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className={iconBtn}
        >
          <X size={16} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-wash px-5 py-3">
          {footer}
        </div>
      )}
    </>
  );

  const sheetCls = `flex max-h-[90vh] w-full ${width} flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-xl`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4"
      onMouseDown={(e) => {
        // forms keep their input: only plain dialogs close on backdrop click
        if (!onSubmit && e.target === e.currentTarget) onClose();
      }}
    >
      {onSubmit ? (
        <form
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          onSubmit={onSubmit}
          className={sheetCls}
        >
          {inner}
        </form>
      ) : (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={sheetCls}
        >
          {inner}
        </div>
      )}
    </div>
  );
}
