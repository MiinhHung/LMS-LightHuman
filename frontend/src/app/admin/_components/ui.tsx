'use client';

import React, { useEffect, useId, useRef } from 'react';
import { MagnifyingGlass, X } from '@phosphor-icons/react';

/**
 * Admin-only presentation helpers layered on top of `@/components/ui/layout`.
 * They keep tables, filters, forms and modals identical across the admin pages.
 */

// ---------- class tokens ----------

export const btnPrimary =
  'btn-primary inline-flex h-10 items-center justify-center gap-2 px-5 text-[14px] whitespace-nowrap';
export const btnSecondary =
  'btn-secondary inline-flex h-10 items-center justify-center gap-2 px-5 text-[14px] whitespace-nowrap';
export const btnPrimarySm =
  'btn-primary inline-flex h-9 items-center justify-center gap-1.5 px-4 text-[14px] whitespace-nowrap max-md:h-10';
export const btnSecondarySm =
  'btn-secondary inline-flex h-9 items-center justify-center gap-1.5 px-4 text-[14px] whitespace-nowrap max-md:h-10';
/** text-style action inside table rows; outlined on phones, where rows have no hover */
const rowAction =
  'inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-medium whitespace-nowrap transition-colors disabled:opacity-50 max-md:h-10 @max-3xl/table:border @max-3xl/table:border-line @max-3xl/table:px-3.5';
export const linkBtn = `${rowAction} text-navy hover:bg-subtle`;
export const linkBtnDanger = `${rowAction} text-danger hover:bg-danger-soft`;
export const iconBtn =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-40 max-md:h-10 max-md:w-10';

/* 16px on phones: iOS zooms the page into any smaller field */
export const inputCls =
  'w-full min-h-11 rounded-xl border border-line bg-white px-3.5 py-2 text-[16px] text-ink outline-none transition-colors placeholder:text-muted focus:border-navy focus:ring-2 focus:ring-navy/10 disabled:bg-wash aria-invalid:border-danger md:text-[15px]';
export const filterCls =
  'h-10 rounded-full border border-line bg-white px-4 text-[16px] text-ink outline-none transition-colors focus:border-navy focus:ring-2 focus:ring-navy/10 md:text-[14px]';

/*
 * Tables. When the space around a table is narrower than 768px, every row becomes a block of
 * "column name - value" lines instead of a table that scrolls sideways. The space is measured on
 * the nearest `@container/table`, not on the window, because the admin menu takes part of it:
 * wrap each table in `tableWrapCls`, give each <td> after the first `data-label="<column name>"`,
 * and the cell with the row's buttons `data-actions=""`.
 */
export const tableWrapCls = '@container/table overflow-x-auto';
export const tableCls =
  'w-full border-collapse text-left text-[14px] @max-3xl/table:block @max-3xl/table:[&>tbody]:block';
export const theadCls =
  'sticky top-0 z-10 border-b border-line bg-wash @max-3xl/table:sr-only';
export const thCls =
  'whitespace-nowrap px-5 py-3 @max-5xl/table:px-3.5 @max-5xl/table:first:pl-5 @max-5xl/table:last:pr-5 text-[14px] font-medium text-muted';
export const trCls =
  'transition-colors hover:bg-wash @max-3xl/table:block @max-3xl/table:px-5 @max-3xl/table:py-4';
export const tdCls = [
  'px-5 py-3.5 align-middle text-[14px] @3xl/table:@max-5xl/table:px-3.5 @3xl/table:@max-5xl/table:first:pl-5 @3xl/table:@max-5xl/table:last:pr-5 @max-3xl/table:block @max-3xl/table:px-0 @max-3xl/table:py-1',
  '@max-3xl/table:data-[label]:grid @max-3xl/table:data-[label]:items-baseline @max-3xl/table:data-[label]:gap-x-6',
  '@max-3xl/table:data-[label]:before:text-muted @max-3xl/table:data-[label]:before:content-[attr(data-label)] @max-3xl/table:data-[label]:*:col-start-2',
  // Phones: the value sits at the right edge. Wider: values share one column beside the names.
  '@max-md/table:data-[label]:grid-cols-[auto_minmax(0,1fr)] @max-md/table:data-[label]:justify-items-end @max-md/table:data-[label]:text-right',
  '@md/table:@max-3xl/table:data-[label]:grid-cols-[10rem_minmax(0,1fr)] @md/table:@max-3xl/table:data-[label]:justify-items-start @md/table:@max-3xl/table:data-[label]:text-left',
  '@max-3xl/table:data-[actions]:flex @max-3xl/table:data-[actions]:flex-wrap @max-3xl/table:data-[actions]:gap-2 @max-3xl/table:data-[actions]:pt-3',
].join(' ');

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
      <span className="mb-1.5 block text-[14px] font-medium text-ink">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1.5 block text-[14px] text-muted">{hint}</span>
      )}
    </label>
  );
}

export function FieldError({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) {
  return (
    <p id={id} className="mt-1.5 text-[14px] text-danger">
      {children}
    </p>
  );
}

/** For forms with a `StickyBar`: a focused field scrolls clear of the page header and the bar. */
export const formCls =
  '[&_:is(input,textarea,select)]:scroll-mt-28 [&_:is(input,textarea,select)]:scroll-mb-36';

/**
 * Last part of a long form. Stays at the bottom of the screen, so the save button is always in
 * reach. The sheet around the form must not hide its overflow, or the bar cannot stick.
 */
export function StickyBar({
  error,
  inPanel = false,
  children,
}: {
  error: string;
  /** lines the bar up with a panel, whose padding is narrower than a form sheet's */
  inPanel?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`sticky bottom-0 rounded-b-2xl border-t border-line bg-wash px-5 py-3 ${inPanel ? '' : 'sm:px-6'}`}
    >
      {error && (
        <p role="alert" className="mb-2 text-[14px] font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        {children}
      </div>
    </div>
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
    <label className={`max-sm:w-full ${className}`}>
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${filterCls} max-w-[220px] max-sm:w-full max-sm:max-w-none`}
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
    <label className={`relative block max-sm:w-full ${className}`}>
      <span className="sr-only">{label}</span>
      <MagnifyingGlass
        size={16}
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${filterCls} w-full pl-10`}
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
      className={`flex flex-wrap items-center gap-2 border-b border-line px-5 py-4 ${className}`}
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
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-2.5 text-[14px] ${cls}`}
    >
      <div className="min-w-0">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo"
          className="-my-1 -mr-2 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-70 hover:opacity-100"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-2 p-4" aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="h-12 animate-pulse rounded-xl bg-subtle motion-reduce:animate-none"
        />
      ))}
    </div>
  );
}

// ---------- modal ----------

/**
 * Consistent modal: rounded-2xl sheet, header with title + close, scrollable body,
 * footer with right-aligned actions. Closes on Escape (and backdrop click when not a form).
 * A bottom sheet on phones. Keeps the page behind from scrolling and Tab inside the sheet.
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
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A confirm dialog opened from this sheet handles its own keys
      if (document.querySelector('[role="alertdialog"]')) return;
      if (e.key === 'Escape') onClose();
      if (e.key !== 'Tab' || !rootRef.current) return;
      const stops = [
        ...rootRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
        ),
      ].filter((el) => el.offsetParent !== null);
      const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
      const inside = rootRef.current.contains(document.activeElement);
      if (stops.length && (!inside || document.activeElement === edge)) {
        e.preventDefault();
        (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!rootRef.current?.contains(opener)) {
      rootRef.current?.querySelector<HTMLElement>('[role="dialog"]')?.focus();
    }
    return () => {
      document.body.style.overflow = overflow;
      opener?.focus?.();
    };
  }, []);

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
          <h2 id={titleId} className="text-[18px] font-semibold text-ink">
            {title}
          </h2>
          {description && (
            <p className="mt-0.5 text-[14px] text-muted">{description}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className={iconBtn}
        >
          <X size={18} />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line bg-wash px-5 py-3">
          {footer}
        </div>
      )}
    </>
  );

  const sheetCls = `flex max-h-[90dvh] w-full ${width} flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_60px_-24px_rgba(13,26,61,0.55)] outline-none max-sm:rounded-b-none`;

  return (
    <div
      ref={rootRef}
      className="@container/table fixed inset-0 z-50 flex items-end justify-center bg-ink/45 sm:items-center sm:p-4"
      onMouseDown={(e) => {
        // forms keep their input: only plain dialogs close on backdrop click
        if (!onSubmit && e.target === e.currentTarget) onClose();
      }}
    >
      {onSubmit ? (
        <form
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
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
          tabIndex={-1}
          aria-labelledby={titleId}
          className={sheetCls}
        >
          {inner}
        </div>
      )}
    </div>
  );
}
