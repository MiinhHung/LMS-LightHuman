'use client';

import React, { useId } from 'react';
import {
  CheckField,
  LABEL_CLS,
  TextArea,
  TextField,
} from '@/app/admin/_components/fields';
import { FieldError, formCls } from '@/app/admin/_components/ui';
import {
  FILE_KINDS,
  fileKinds,
  kindExtensions,
  MAX_SUBMISSION_MB,
  type FileKind,
} from '@/components/course/submission-files';
import { apiFetch } from '@/lib/api';
import { fromDateInput, toDateInput } from '@/lib/dates';
import { numberError, parseNumber } from '@/lib/numbers';
import {
  emptyToNull,
  newKey,
  partKey,
  type AssignmentData,
  type ModuleData,
} from './course-editor';
import { NotesField } from './NotesField';
import { PartHeader, RemoveRow, SaveBar, useRemove } from './parts';
import type { EditorCtx } from './use-course-editor';
import { useEditForm } from './use-edit-form';

const DEFAULT_KINDS: FileKind[] = ['pdf', 'word', 'excel'];

function toPracticeForm(practice?: AssignmentData) {
  return {
    title: practice?.title ?? '',
    instructions: practice?.instructions ?? '',
    evaluationCriteria: practice?.evaluationCriteria ?? '',
    dueDate: toDateInput(practice?.dueDate ?? null),
    maxScore: String(practice?.maxScore ?? 100),
    isMandatory: practice?.isMandatory ?? false,
    kinds: practice ? fileKinds(practice.allowedFileTypes) : DEFAULT_KINDS,
  };
}

function FileKindsField({
  value,
  onChange,
  error,
}: {
  value: FileKind[];
  onChange: (kinds: FileKind[]) => void;
  error?: string;
}) {
  const id = useId();
  const toggle = (kind: FileKind, checked: boolean) =>
    onChange(
      // Kept in one order, so ticking a box off and on again is not a change
      FILE_KINDS.map((k) => k.value).filter((k) =>
        k === kind ? checked : value.includes(k),
      ),
    );
  return (
    <fieldset aria-describedby={`${id}-hint`}>
      <legend className={LABEL_CLS}>Loại tệp được nộp</legend>
      <div className="flex flex-wrap gap-x-6">
        {FILE_KINDS.map((kind) => (
          <CheckField
            key={kind.value}
            label={kind.label}
            checked={value.includes(kind.value)}
            onChange={(checked) => toggle(kind.value, checked)}
            invalid={Boolean(error)}
          />
        ))}
      </div>
      <p id={`${id}-hint`} className="text-[14px] text-muted">
        Mỗi tệp tối đa {MAX_SUBMISSION_MB} MB.
      </p>
      {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
    </fieldset>
  );
}

/** One practice task of a module, or the form for a new one when `practice` is left out. */
export function AssignmentEditor({
  ctx,
  mod,
  practice,
}: {
  ctx: EditorCtx;
  mod: ModuleData;
  practice?: AssignmentData;
}) {
  const remove = useRemove(ctx);
  const draftKey = practice
    ? partKey('assignment', practice.id)
    : newKey('assignment', mod.id);
  const saved = toPracticeForm(practice);

  const form = useEditForm({
    ctx,
    draftKey,
    saved,
    isNew: !practice,
    savedText: practice ? 'Đã lưu thay đổi' : 'Đã thêm bài thực hành',
    check: (values) => ({
      title: values.title.trim() ? '' : 'Nhập tên bài thực hành.',
      instructions: values.instructions.trim()
        ? ''
        : 'Viết yêu cầu để học viên biết cần làm gì.',
      maxScore: numberError(values.maxScore, { min: 1 }),
      kinds: values.kinds.length > 0 ? '' : 'Chọn ít nhất một loại tệp.',
    }),
    send: async (values) => {
      // An untouched date or file list is sent as it was stored, not as the form shows it
      const dueDate =
        values.dueDate === saved.dueDate
          ? (practice?.dueDate ?? null)
          : fromDateInput(values.dueDate);
      const isSameKinds =
        practice && values.kinds.join() === saved.kinds.join();
      const body = JSON.stringify({
        title: values.title.trim(),
        instructions: values.instructions.trim(),
        evaluationCriteria: emptyToNull(values.evaluationCriteria),
        dueDate,
        maxScore: parseNumber(values.maxScore) ?? 100,
        isMandatory: values.isMandatory,
        allowedFileTypes: isSameKinds
          ? undefined
          : kindExtensions(values.kinds),
      });
      if (practice) {
        await apiFetch(`/assignments/${practice.id}`, {
          method: 'PATCH',
          body,
        });
        return;
      }
      const created = await apiFetch<{ id: string }>(
        `/modules/${mod.id}/assignments`,
        { method: 'POST', body },
      );
      return () => ctx.go({ kind: 'assignment', id: created.id }, true);
    },
  });
  const { form: values, set, errors } = form;
  const submissions = practice?.submissionCount ?? 0;

  const deletePractice = () =>
    practice &&
    remove({
      title: 'Xóa bài thực hành?',
      message: `"${practice.title}" sẽ bị xóa khỏi module và không khôi phục được.`,
      confirmLabel: 'Xóa bài thực hành',
      request: () =>
        apiFetch(`/assignments/${practice.id}`, { method: 'DELETE' }),
      keys: [draftKey],
      done: 'Đã xóa bài thực hành',
    });

  return (
    <>
      <PartHeader
        title={practice ? 'Bài thực hành' : 'Bài thực hành mới'}
        context={mod.title}
      />
      <form
        ref={form.formRef}
        onSubmit={form.submit}
        noValidate
        className={formCls}
      >
        <div className="space-y-5 px-5 py-5 sm:px-6">
          <TextField
            label="Tên bài thực hành"
            value={values.title}
            onChange={(title) => set({ title })}
            error={errors.title}
          />
          <NotesField
            label="Yêu cầu"
            value={values.instructions}
            onChange={(instructions) => set({ instructions })}
            error={errors.instructions}
          />
          <TextArea
            label="Tiêu chí chấm"
            optional
            hint="Học viên thấy tiêu chí này khi làm bài."
            value={values.evaluationCriteria}
            onChange={(evaluationCriteria) => set({ evaluationCriteria })}
          />
          <div className="flex flex-wrap items-start gap-4">
            <TextField
              label="Hạn nộp"
              type="date"
              optional
              hint="Áp dụng cho mọi học viên, tính đến hết ngày."
              value={values.dueDate}
              onChange={(dueDate) => set({ dueDate })}
              className="min-w-56 flex-1"
            />
            <TextField
              label="Điểm tối đa"
              inputMode="decimal"
              value={values.maxScore}
              onChange={(maxScore) => set({ maxScore })}
              error={errors.maxScore}
              className="w-40 max-sm:w-full"
            />
          </div>
          <FileKindsField
            value={values.kinds}
            onChange={(kinds) => set({ kinds })}
            error={errors.kinds}
          />
          <CheckField
            label="Bắt buộc đạt"
            hint="Module chỉ hoàn thành khi mentor chấm đạt bài này."
            checked={values.isMandatory}
            onChange={(isMandatory) => set({ isMandatory })}
          />
        </div>
        <SaveBar
          form={form}
          submitLabel={practice ? 'Lưu thay đổi' : 'Thêm bài thực hành'}
          onCancel={
            practice
              ? undefined
              : () => ctx.go({ kind: 'add', moduleId: mod.id }, true)
          }
        />
      </form>
      {practice && (
        <RemoveRow
          hint={
            submissions > 0
              ? `Đã có ${submissions} bài nộp nên không xóa được bài thực hành này.`
              : 'Bài thực hành đã xóa không khôi phục được.'
          }
          label="Xóa bài thực hành"
          disabled={submissions > 0}
          onClick={deletePractice}
        />
      )}
    </>
  );
}
