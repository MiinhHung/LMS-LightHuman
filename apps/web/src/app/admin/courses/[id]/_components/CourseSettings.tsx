'use client';

import React, { useState } from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import {
  Check,
  EditorCtx,
  ErrorText,
  Field,
  FormActions,
  emptyToNull,
  inputCls,
  linkBtn,
  useAction,
} from './shared';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

const STATUS_OPTIONS = [
  { value: 'DRAFT', label: 'Bản nháp' },
  { value: 'PUBLISHED', label: 'Đã xuất bản' },
  { value: 'ARCHIVED', label: 'Đã lưu trữ' },
];

export function CourseSettings({
  course,
  ctx,
}: {
  course: any;
  ctx: EditorCtx;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => toForm(course));
  const { busy, error, run } = useAction();
  const status = useAction();

  const open = () => {
    setForm(toForm(course));
    setEditing(true);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await apiFetch(`/courses/${course.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: form.title.trim(),
          description: emptyToNull(form.description),
          objectives: emptyToNull(form.objectives),
          estimatedMinutes: Number(form.estimatedMinutes) || 0,
          isMandatory: form.isMandatory,
        }),
      });
      setEditing(false);
      ctx.notify('Đã lưu thông tin khóa học.');
      await ctx.reload();
    });
  };

  const { confirm: askConfirm } = useConfirmDialog();
  const changeStatus = async (next: string) => {
    if (next === course.status) return;
    if (
      next === 'ARCHIVED' &&
      !(await askConfirm({
        title: 'Lưu trữ khóa học?',
        message:
          'Học viên sẽ không thấy khóa học này trong danh sách nữa. Dữ liệu học tập cũ vẫn được giữ.',
        confirmLabel: 'Lưu trữ',
        tone: 'danger',
      }))
    ) {
      return;
    }
    status.run(async () => {
      await apiFetch(`/courses/${course.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
      ctx.notify('Đã cập nhật trạng thái khóa học.');
      await ctx.reload();
    });
  };

  return (
    <section
      aria-labelledby="course-settings-heading"
      className="overflow-hidden rounded-2xl border border-line bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div>
          <h2
            id="course-settings-heading"
            className="text-[15px] font-semibold text-ink"
          >
            Thông tin khóa học
          </h2>
          <p className="mt-0.5 text-[12px] text-muted">
            <span className="font-mono">v{course.version}</span> ·{' '}
            <span className="type-figure">{course.estimatedMinutes}</span> phút
            · {course.isMandatory ? 'Bắt buộc' : 'Tự chọn'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={course.status} />
          <label htmlFor="course-status" className="sr-only">
            Trạng thái khóa học
          </label>
          <select
            id="course-status"
            value={course.status}
            disabled={status.busy}
            onChange={(e) => changeStatus(e.target.value)}
            className="h-8 rounded-full border border-line bg-white px-3 text-[12px] text-ink outline-none focus:border-navy"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {!editing && (
            <button type="button" onClick={open} className={linkBtn}>
              Sửa thông tin
            </button>
          )}
        </div>
      </div>
      <div className="space-y-4 p-5">
        <ErrorText message={status.error} />

        {!editing ? (
          <div className="grid gap-5 text-[13px] sm:grid-cols-2">
            <div>
              <p className="mb-1 text-[12px] font-medium text-muted">Mô tả</p>
              <p className="whitespace-pre-line text-body">
                {course.description || 'Chưa có mô tả.'}
              </p>
            </div>
            <div>
              <p className="mb-1 text-[12px] font-medium text-muted">
                Mục tiêu
              </p>
              <p className="whitespace-pre-line text-body">
                {course.objectives || 'Chưa có mục tiêu.'}
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={save} className="space-y-3">
            <Field label="Tên khóa học" htmlFor="course-title">
              <input
                id="course-title"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Mô tả" htmlFor="course-description">
                <textarea
                  id="course-description"
                  rows={4}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Mục tiêu" htmlFor="course-objectives">
                <textarea
                  id="course-objectives"
                  rows={4}
                  value={form.objectives}
                  onChange={(e) =>
                    setForm({ ...form, objectives: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="flex flex-wrap items-end gap-4">
              <Field
                label="Thời lượng ước tính (phút)"
                htmlFor="course-minutes"
                className="w-48"
              >
                <input
                  id="course-minutes"
                  type="number"
                  min={0}
                  value={form.estimatedMinutes}
                  onChange={(e) =>
                    setForm({ ...form, estimatedMinutes: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <div className="pb-2">
                <Check
                  id="course-mandatory"
                  label="Khóa học bắt buộc"
                  checked={form.isMandatory}
                  onChange={(v) => setForm({ ...form, isMandatory: v })}
                />
              </div>
            </div>
            <ErrorText message={error} />
            <FormActions
              busy={busy}
              submitLabel="Lưu thay đổi"
              onCancel={() => setEditing(false)}
            />
          </form>
        )}
      </div>
    </section>
  );
}

function toForm(course: any) {
  return {
    title: course.title ?? '',
    description: course.description ?? '',
    objectives: course.objectives ?? '',
    estimatedMinutes: String(course.estimatedMinutes ?? 60),
    isMandatory: Boolean(course.isMandatory),
  };
}
