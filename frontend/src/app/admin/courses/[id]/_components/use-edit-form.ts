'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { errorMessage } from '@/lib/api';
import type { EditorCtx } from './use-course-editor';

/**
 * One form of the editor. What has been typed is kept in `ctx.drafts`, so another part can be
 * opened and the form still holds it on return.
 */
export function useEditForm<F extends object>({
  ctx,
  draftKey,
  saved,
  check,
  send,
  isNew = false,
  savedText = 'Đã lưu thay đổi',
}: {
  ctx: EditorCtx;
  draftKey: string;
  saved: F;
  /** A message per wrong field, '' for the others. */
  check: (form: F) => Record<string, string>;
  /** Sends the form. A returned function runs once the course holds the result. */
  send: (form: F) => Promise<void | (() => void)>;
  isNew?: boolean;
  savedText?: string;
}) {
  const { confirm } = useConfirmDialog();
  const [attempts, setAttempts] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const draft = ctx.drafts[draftKey] as Partial<F> | undefined;
  const form: F = { ...saved, ...draft };
  const dirty = Boolean(draft);
  const isUploading = ctx.uploads[draftKey]?.error === '';
  const set = (edits: Partial<F>) => ctx.change(draftKey, edits, saved);

  // Wrong fields are only marked once the person has tried to save
  const errors: Record<string, string> = attempts > 0 ? check(form) : {};

  useEffect(() => {
    if (attempts === 0) return;
    formRef.current
      ?.querySelector<HTMLElement>('[aria-invalid="true"]')
      ?.focus();
  }, [attempts]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || (!dirty && !isNew)) return;
    if (Object.values(check(form)).some(Boolean)) {
      setAttempts((n) => n + 1);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const then = await send(form);
      if (then) {
        try {
          await ctx.reload();
          then();
        } finally {
          ctx.discard(draftKey);
        }
      } else {
        await ctx.reload();
        ctx.change(draftKey, {}, form);
        setJustSaved(true);
      }
      ctx.notify(savedText);
    } catch (e) {
      setError(errorMessage(e, 'Chưa lưu được. Hãy thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  /** Drops what was typed, after asking. True when nothing is left unsaved. */
  const drop = useCallback(async () => {
    const hasWork = dirty || isUploading;
    if (
      hasWork &&
      !(await confirm({
        title: 'Bỏ thay đổi chưa lưu?',
        message: 'Nội dung bạn vừa nhập ở mục này sẽ mất.',
        confirmLabel: 'Bỏ thay đổi',
        cancelLabel: 'Tiếp tục sửa',
        tone: 'danger',
      }))
    ) {
      return false;
    }
    ctx.cancelUpload(draftKey);
    ctx.discard(draftKey);
    setAttempts(0);
    setError('');
    return true;
  }, [dirty, isUploading, confirm, ctx, draftKey]);

  return {
    form,
    set,
    errors,
    dirty,
    busy,
    error,
    justSaved,
    isNew,
    isUploading,
    formRef,
    submit,
    drop,
  };
}

export type EditForm = ReturnType<typeof useEditForm<object>>;
