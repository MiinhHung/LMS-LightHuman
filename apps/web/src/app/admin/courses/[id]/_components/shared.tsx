'use client';

import React, { useCallback, useState } from 'react';
import { CaretDown, CaretUp } from '@phosphor-icons/react';

/** Callbacks every editor section receives from the page. */
export interface EditorCtx {
  reload: () => Promise<void>;
  notify: (message: string) => void;
}

export const inputCls =
  'w-full rounded-xl border border-line bg-white px-3 py-2 text-[13px] text-ink outline-none transition-colors placeholder:text-muted focus:border-navy focus:ring-2 focus:ring-navy/10';
export const smallBtn = 'px-3 py-1.5 text-[12px]';
export const linkBtn =
  'text-[12px] font-medium text-navy underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50';
export const dangerLinkBtn =
  'text-[12px] font-medium text-danger underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50';

/** Runs an async action, tracking busy state and a user-facing error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e: any) {
      setError(e?.message || 'Đã có lỗi xảy ra, vui lòng thử lại');
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, setError, run };
}

export function ErrorText({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-[12px] text-danger"
    >
      {message}
    </p>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  className = '',
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-[12px] font-medium text-muted"
      >
        {label}
      </label>
      {children}
      {hint && <div className="mt-1 text-[11px] text-muted">{hint}</div>}
    </div>
  );
}

export function Check({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label
      htmlFor={id}
      className="flex items-center gap-2 text-[13px] text-body"
    >
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-navy"
      />
      <span>{label}</span>
    </label>
  );
}

export function FormActions({
  busy,
  submitLabel,
  onCancel,
}: {
  busy: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  return (
    <div className="flex justify-end gap-2">
      <button
        type="button"
        onClick={onCancel}
        className={`btn-secondary ${smallBtn}`}
      >
        Hủy
      </button>
      <button
        type="submit"
        disabled={busy}
        className={`btn-primary ${smallBtn} disabled:opacity-60`}
      >
        {busy ? 'Đang lưu…' : submitLabel}
      </button>
    </div>
  );
}

/** Up/down buttons for reordering an item in a list. */
export function MoveButtons({
  index,
  count,
  label,
  disabled,
  onMove,
}: {
  index: number;
  count: number;
  label: string;
  disabled?: boolean;
  onMove: (direction: -1 | 1) => void;
}) {
  return (
    <span className="inline-flex gap-1">
      <button
        type="button"
        aria-label={`Chuyển ${label} lên`}
        title="Chuyển lên"
        disabled={disabled || index === 0}
        onClick={() => onMove(-1)}
        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-line bg-white text-muted transition-colors hover:border-navy hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        <CaretUp size={12} weight="bold" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={`Chuyển ${label} xuống`}
        title="Chuyển xuống"
        disabled={disabled || index === count - 1}
        onClick={() => onMove(1)}
        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-line bg-white text-muted transition-colors hover:border-navy hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
      >
        <CaretDown size={12} weight="bold" aria-hidden />
      </button>
    </span>
  );
}

/** Returns ids with the item at `index` swapped with its neighbour. */
export function moveIds(ids: string[], index: number, direction: -1 | 1) {
  const next = [...ids];
  const target = index + direction;
  if (target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** ISO date → yyyy-mm-dd in local time, for <input type="date">. */
export function toDateInput(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** yyyy-mm-dd → ISO at the end of that local day; empty → null. */
export function fromDateInput(value: string) {
  if (!value) return null;
  return new Date(`${value}T23:59:59`).toISOString();
}

export function emptyToNull(value: string) {
  const v = value.trim();
  return v ? v : null;
}
