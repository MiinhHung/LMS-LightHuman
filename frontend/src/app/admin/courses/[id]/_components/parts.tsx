'use client';

import React from 'react';
import { ArrowDown, ArrowUp } from '@phosphor-icons/react';
import {
  btnPrimary,
  btnSecondary,
  linkBtnDanger,
  StickyBar,
} from '@/app/admin/_components/ui';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { errorMessage } from '@/lib/api';
import type { EditForm } from './use-edit-form';
import type { EditorCtx } from './use-course-editor';

interface PositionProps {
  /** what is being ordered, e.g. "Module" */
  label: string;
  index: number;
  count: number;
  onMove: (direction: -1 | 1) => void;
}

function Position({ label, index, count, onMove }: PositionProps) {
  const buttons = [
    { direction: -1, text: 'Đưa lên', Icon: ArrowUp, atEdge: index === 0 },
    {
      direction: 1,
      text: 'Đưa xuống',
      Icon: ArrowDown,
      atEdge: index === count - 1,
    },
  ] as const;
  return (
    <div className="flex items-center gap-1.5">
      <span
        aria-live="polite"
        className="mr-1 text-[14px] tabular-nums text-muted"
      >
        {label} {index + 1} trong {count}
      </span>
      {buttons.map(({ direction, text, Icon, atEdge }) => (
        // aria-disabled keeps the focus on the button when the item reaches the end
        <button
          key={direction}
          type="button"
          aria-label={text}
          title={text}
          aria-disabled={atEdge}
          onClick={() => !atEdge && onMove(direction)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line text-ink transition-colors hover:bg-subtle aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent"
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}

/** Says what kind of part is open and where it sits. */
export function PartHeader({
  title,
  context,
  position,
}: {
  title: string;
  context?: string;
  position?: PositionProps;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-4 sm:px-6">
      <div className="min-w-0">
        <h2 className="type-display text-[22px]">{title}</h2>
        {context && <p className="mt-0.5 text-[14px] text-muted">{context}</p>}
      </div>
      {position && position.count > 1 && <Position {...position} />}
    </header>
  );
}

function saveStatus(form: EditForm): string {
  if (form.busy) return 'Đang lưu';
  if (form.dirty) {
    return form.isNew ? 'Chưa lưu' : 'Có thay đổi chưa lưu';
  }
  if (form.justSaved) return 'Đã lưu thay đổi';
  return form.isNew ? '' : 'Chưa có thay đổi';
}

/** Bottom of every form: where it stands, the way back and the save button. */
export function SaveBar({
  form,
  submitLabel,
  onCancel,
}: {
  form: EditForm;
  submitLabel: string;
  /** for forms that close: "Hủy" leaves them */
  onCancel?: () => void;
}) {
  const idle = form.busy || (!form.isNew && !form.dirty);
  const cancel = async () => {
    if (await form.drop()) onCancel?.();
  };
  return (
    <StickyBar error={form.error}>
      <p role="status" className="text-[14px] text-muted">
        {saveStatus(form)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {(onCancel || form.dirty) && (
          <button type="button" onClick={cancel} className={btnSecondary}>
            {onCancel ? 'Hủy' : 'Hủy thay đổi'}
          </button>
        )}
        <button
          type="submit"
          aria-disabled={idle}
          className={`${btnPrimary} aria-disabled:cursor-default aria-disabled:opacity-50`}
        >
          {submitLabel}
        </button>
      </div>
    </StickyBar>
  );
}

/** The destructive action of a part, apart from saving it. */
export function RemoveRow({
  hint,
  label,
  disabled = false,
  onClick,
}: {
  hint: string;
  label: string;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-5 py-4 sm:px-6">
      <p className="min-w-0 flex-1 basis-60 text-[14px] text-muted">{hint}</p>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={linkBtnDanger}
      >
        {label}
      </button>
    </div>
  );
}

/** Asks, removes, goes back to the outline and loads the course again. */
export function useRemove(ctx: EditorCtx) {
  const { confirm } = useConfirmDialog();
  return async ({
    title,
    message,
    confirmLabel,
    request,
    keys,
    done,
  }: {
    title: string;
    message: string;
    confirmLabel: string;
    request: () => Promise<unknown>;
    /** drafts and uploads that go with the removed part */
    keys: string[];
    done: string;
  }) => {
    const ok = await confirm({ title, message, confirmLabel, tone: 'danger' });
    if (!ok) return;
    try {
      await request();
    } catch (e) {
      ctx.notify(errorMessage(e, 'Chưa xóa được. Hãy thử lại.'), 'danger');
      return;
    }
    keys.forEach(ctx.cancelUpload);
    ctx.discard(...keys);
    ctx.go(null, true);
    ctx.notify(done);
    try {
      await ctx.reload();
    } catch (e) {
      ctx.notify(errorMessage(e, 'Hãy tải lại trang.'), 'danger');
    }
  };
}
