'use client';

import React, { useState } from 'react';
import { Plus } from '@phosphor-icons/react';
import { apiFetch } from '@/lib/api';
import {
  Check,
  EditorCtx,
  ErrorText,
  Field,
  FormActions,
  dangerLinkBtn,
  emptyToNull,
  fromDateInput,
  inputCls,
  linkBtn,
  smallBtn,
  toDateInput,
  useAction,
} from './shared';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

interface AssignmentFormState {
  title: string;
  instructions: string;
  evaluationCriteria: string;
  dueDate: string;
  maxScore: string;
  isMandatory: boolean;
  allowedFileTypes: string;
}

function toForm(a?: any): AssignmentFormState {
  return {
    title: a?.title ?? '',
    instructions: a?.instructions ?? '',
    evaluationCriteria: a?.evaluationCriteria ?? '',
    dueDate: toDateInput(a?.dueDate),
    maxScore: String(a?.maxScore ?? 100),
    isMandatory: a?.isMandatory ?? false,
    allowedFileTypes: (a?.allowedFileTypes ?? ['.pdf', '.docx', '.xlsx']).join(
      ', ',
    ),
  };
}

function toPayload(form: AssignmentFormState) {
  return {
    title: form.title.trim(),
    instructions: form.instructions.trim(),
    evaluationCriteria: emptyToNull(form.evaluationCriteria),
    dueDate: fromDateInput(form.dueDate),
    maxScore: Number(form.maxScore) || 100,
    isMandatory: form.isMandatory,
    allowedFileTypes: form.allowedFileTypes
      .split(/[,\s]+/)
      .map((t) => t.trim())
      .filter(Boolean),
  };
}

function AssignmentForm({
  idPrefix,
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial: AssignmentFormState;
  submitLabel: string;
  onSubmit: (form: AssignmentFormState) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState(initial);
  const { busy, error, run } = useAction();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => onSubmit(form));
      }}
      className="space-y-3 rounded-xl border border-line bg-white p-4"
    >
      <Field label="Tên bài thực hành" htmlFor={`${idPrefix}-title`}>
        <input
          id={`${idPrefix}-title`}
          required
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className={inputCls}
        />
      </Field>
      <Field label="Hướng dẫn thực hiện" htmlFor={`${idPrefix}-instructions`}>
        <textarea
          id={`${idPrefix}-instructions`}
          rows={4}
          required
          value={form.instructions}
          onChange={(e) => setForm({ ...form, instructions: e.target.value })}
          className={inputCls}
        />
      </Field>
      <Field
        label="Tiêu chí đánh giá (không bắt buộc)"
        htmlFor={`${idPrefix}-criteria`}
      >
        <textarea
          id={`${idPrefix}-criteria`}
          rows={3}
          value={form.evaluationCriteria}
          onChange={(e) =>
            setForm({ ...form, evaluationCriteria: e.target.value })
          }
          className={inputCls}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          label="Hạn nộp"
          htmlFor={`${idPrefix}-due`}
          hint="Bỏ trống nếu không có hạn."
        >
          <input
            id={`${idPrefix}-due`}
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Điểm tối đa" htmlFor={`${idPrefix}-score`}>
          <input
            id={`${idPrefix}-score`}
            type="number"
            min={1}
            required
            value={form.maxScore}
            onChange={(e) => setForm({ ...form, maxScore: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field
          label="Định dạng file được nộp"
          htmlFor={`${idPrefix}-types`}
          hint="Cách nhau bằng dấu phẩy, ví dụ: .pdf, .docx"
        >
          <input
            id={`${idPrefix}-types`}
            value={form.allowedFileTypes}
            onChange={(e) =>
              setForm({ ...form, allowedFileTypes: e.target.value })
            }
            className={inputCls}
          />
        </Field>
      </div>
      <Check
        id={`${idPrefix}-mandatory`}
        label="Bắt buộc hoàn thành"
        checked={form.isMandatory}
        onChange={(v) => setForm({ ...form, isMandatory: v })}
      />
      <ErrorText message={error} />
      <FormActions busy={busy} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}

function AssignmentRow({
  assignment,
  ctx,
}: {
  assignment: any;
  ctx: EditorCtx;
}) {
  const [editing, setEditing] = useState(false);
  const del = useAction();
  const submissions = assignment.submissionCount ?? 0;

  const { confirm: askConfirm } = useConfirmDialog();
  const remove = async () => {
    const ok = await askConfirm({
      title: 'Xóa bài thực hành?',
      message: `"${assignment.title}" sẽ bị xóa khỏi module.`,
      confirmLabel: 'Xóa',
      tone: 'danger',
    });
    if (!ok) return;
    del.run(async () => {
      await apiFetch(`/assignments/${assignment.id}`, { method: 'DELETE' });
      ctx.notify(`Đã xóa bài thực hành "${assignment.title}".`);
      await ctx.reload();
    });
  };

  if (editing) {
    return (
      <li>
        <AssignmentForm
          idPrefix={`asg-${assignment.id}`}
          initial={toForm(assignment)}
          submitLabel="Lưu thay đổi"
          onCancel={() => setEditing(false)}
          onSubmit={async (form) => {
            await apiFetch(`/assignments/${assignment.id}`, {
              method: 'PATCH',
              body: JSON.stringify(toPayload(form)),
            });
            setEditing(false);
            ctx.notify(`Đã lưu bài thực hành "${form.title.trim()}".`);
            await ctx.reload();
          }}
        />
      </li>
    );
  }

  return (
    <li className="rounded-xl border border-line bg-white px-4 py-3 text-[13px] transition-colors hover:border-line-strong">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-ink">{assignment.title}</p>
          <p className="text-muted">
            Tối đa {assignment.maxScore} điểm
            {assignment.dueDate
              ? ` · Hạn nộp ${new Date(assignment.dueDate).toLocaleDateString('vi-VN')}`
              : ''}
            {assignment.isMandatory ? ' · Bắt buộc' : ' · Tự chọn'}
            {assignment.allowedFileTypes?.length
              ? ` · ${assignment.allowedFileTypes.join(', ')}`
              : ''}
            {` · ${submissions} bài nộp`}
          </p>
          <p className="mt-1 line-clamp-2 whitespace-pre-line text-body">
            {assignment.instructions}
          </p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            className={linkBtn}
            onClick={() => setEditing(true)}
          >
            Sửa
          </button>
          <button
            type="button"
            className={dangerLinkBtn}
            disabled={del.busy || submissions > 0}
            title={
              submissions > 0
                ? 'Đã có học viên nộp bài nên không thể xóa'
                : undefined
            }
            onClick={remove}
          >
            Xóa
          </button>
        </div>
      </div>
      <div className="mt-2">
        <ErrorText message={del.error} />
      </div>
    </li>
  );
}

export function AssignmentPanel({
  moduleId,
  assignments,
  ctx,
}: {
  moduleId: string;
  assignments: any[];
  ctx: EditorCtx;
}) {
  const [adding, setAdding] = useState(false);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-wash p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-ink">
          Bài thực hành ({assignments.length})
        </p>
        {!adding && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={`btn-secondary inline-flex items-center gap-1 ${smallBtn}`}
          >
            <Plus size={13} weight="regular" aria-hidden /> Thêm bài thực hành
          </button>
        )}
      </div>
      {assignments.length === 0 && !adding && (
        <p className="text-xs text-muted">Module chưa có bài thực hành.</p>
      )}
      {assignments.length > 0 && (
        <ul className="space-y-2">
          {assignments.map((a) => (
            <AssignmentRow key={a.id} assignment={a} ctx={ctx} />
          ))}
        </ul>
      )}
      {adding && (
        <AssignmentForm
          idPrefix={`new-asg-${moduleId}`}
          initial={toForm()}
          submitLabel="Thêm bài thực hành"
          onCancel={() => setAdding(false)}
          onSubmit={async (form) => {
            await apiFetch(`/modules/${moduleId}/assignments`, {
              method: 'POST',
              body: JSON.stringify(toPayload(form)),
            });
            setAdding(false);
            ctx.notify(`Đã thêm bài thực hành "${form.title.trim()}".`);
            await ctx.reload();
          }}
        />
      )}
    </div>
  );
}
