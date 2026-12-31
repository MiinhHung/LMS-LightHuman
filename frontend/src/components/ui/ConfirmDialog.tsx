'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { WarningCircle, X } from '@phosphor-icons/react';

interface DialogOptions {
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** red confirm button for destructive actions */
  tone?: 'default' | 'danger';
  /** when set, the dialog asks for a value (replaces window.prompt) */
  input?: {
    label: string;
    defaultValue?: string;
    type?: 'text' | 'password';
    placeholder?: string;
    /** return an error message to block confirming */
    validate?: (value: string) => string | null;
  };
}

type Pending = DialogOptions & { resolve: (v: string | null) => void };

interface ConfirmApi {
  confirm: (opts: Omit<DialogOptions, 'input'>) => Promise<boolean>;
  prompt: (
    opts: DialogOptions & { input: NonNullable<DialogOptions['input']> },
  ) => Promise<string | null>;
}

const ConfirmContext = createContext<ConfirmApi | null>(null);

/**
 * In-app replacement for window.confirm / window.prompt, styled like the rest of the app.
 * Mounted once in the root layout; anywhere below it:
 *
 *   const { confirm, prompt } = useConfirmDialog();
 *   if (!(await confirm({ title: 'Lưu trữ khóa học?', tone: 'danger' }))) return;
 *   const pw = await prompt({ title: 'Đặt lại mật khẩu', input: { label: 'Mật khẩu mới' } });
 */
export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [pending, setPending] = useState<Pending | null>(null);

  const open = useCallback(
    (opts: DialogOptions) =>
      new Promise<string | null>((resolve) => setPending({ ...opts, resolve })),
    [],
  );

  const api = useMemo<ConfirmApi>(
    () => ({
      confirm: async (opts) => (await open(opts)) !== null,
      prompt: (opts) => open(opts),
    }),
    [open],
  );

  const close = (value: string | null) => {
    pending?.resolve(value);
    setPending(null);
  };

  return (
    <ConfirmContext.Provider value={api}>
      {children}
      {pending && <DialogView options={pending} onClose={close} />}
    </ConfirmContext.Provider>
  );
}

export function useConfirmDialog(): ConfirmApi {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirmDialog cần nằm trong <ConfirmProvider>');
  return ctx;
}

function DialogView({
  options,
  onClose,
}: {
  options: DialogOptions;
  onClose: (value: string | null) => void;
}) {
  const {
    title,
    message,
    confirmLabel = 'Xác nhận',
    cancelLabel = 'Hủy',
    tone = 'default',
    input,
  } = options;
  const [value, setValue] = useState(input?.defaultValue ?? '');
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const confirmRef = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef<Element | null>(null);

  useEffect(() => {
    restoreFocus.current = document.activeElement;
    (input ? inputRef.current : confirmRef.current)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(null);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      (restoreFocus.current as HTMLElement | null)?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input?.validate) {
      const err = input.validate(value);
      if (err) {
        setError(err);
        return;
      }
    }
    onClose(input ? value : '');
  };

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-ink/45 backdrop-blur-[2px]"
        onClick={() => onClose(null)}
      />
      <form
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        onSubmit={submit}
        className="animate-editorial-enter relative w-full max-w-md overflow-hidden rounded-2xl border border-line bg-white shadow-[0_24px_60px_-24px_rgba(13,26,61,0.55)]"
      >
        <div className="flex items-start gap-3 px-6 pt-6">
          {tone === 'danger' && (
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-danger-soft text-danger">
              <WarningCircle size={19} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2
              id="confirm-dialog-title"
              className="text-[18px] font-semibold text-ink"
            >
              {title}
            </h2>
            {message && (
              <div className="mt-1.5 text-[14px] leading-relaxed text-muted">
                {message}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => onClose(null)}
            aria-label="Đóng"
            className="-mr-2 -mt-1 rounded-full p-1.5 text-muted hover:bg-subtle hover:text-ink"
          >
            <X size={16} />
          </button>
        </div>

        {input && (
          <div className="px-6 pt-4">
            <label
              htmlFor="confirm-dialog-input"
              className="mb-1.5 block text-[14px] font-medium text-ink"
            >
              {input.label}
            </label>
            <input
              id="confirm-dialog-input"
              ref={inputRef}
              type={input.type ?? 'text'}
              value={value}
              placeholder={input.placeholder}
              onChange={(e) => {
                setValue(e.target.value);
                setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? 'confirm-dialog-error' : undefined}
              className="h-11 w-full rounded-xl border border-line bg-white px-3.5 text-[16px] text-ink outline-none focus:border-navy focus:ring-2 focus:ring-navy/10 md:text-[15px]"
            />
            {error && (
              <p
                id="confirm-dialog-error"
                className="mt-1.5 text-[14px] text-danger"
              >
                {error}
              </p>
            )}
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2 border-t border-line bg-wash px-6 py-3.5">
          <button
            type="button"
            onClick={() => onClose(null)}
            className="btn-secondary h-10 px-5 text-[14px]"
          >
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="submit"
            className={
              tone === 'danger'
                ? 'rounded-full bg-danger h-10 px-5 text-[14px] font-semibold text-white transition-colors hover:bg-danger/90'
                : 'btn-primary h-10 px-5 text-[14px]'
            }
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
