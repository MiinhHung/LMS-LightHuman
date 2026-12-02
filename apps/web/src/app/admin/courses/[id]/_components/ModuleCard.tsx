'use client';

import React, { useState } from 'react';
import { CheckSquareOffset, Plus } from '@phosphor-icons/react';
import { apiFetch } from '@/lib/api';
import { AssignmentPanel } from './AssignmentPanel';
import { LessonItem, NewLessonForm } from './LessonEditor';
import { QuizPanel } from './QuizPanel';
import {
  Check,
  EditorCtx,
  ErrorText,
  Field,
  FormActions,
  MoveButtons,
  dangerLinkBtn,
  emptyToNull,
  inputCls,
  linkBtn,
  moveIds,
  smallBtn,
  useAction,
} from './shared';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

function toForm(mod: any) {
  return {
    title: mod.title ?? '',
    description: mod.description ?? '',
    objectives: mod.objectives ?? '',
    isMandatory: Boolean(mod.isMandatory),
    requireLessonsBeforeQuiz: Boolean(mod.requireLessonsBeforeQuiz),
    unlockNextOnPass: Boolean(mod.unlockNextOnPass),
  };
}

export function ModuleCard({
  mod,
  index,
  count,
  ctx,
  onMove,
  moving,
}: {
  mod: any;
  index: number;
  count: number;
  ctx: EditorCtx;
  onMove: (direction: -1 | 1) => void;
  moving: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState(() => toForm(mod));
  const [addingLesson, setAddingLesson] = useState(false);
  const { busy, error, run } = useAction();
  const lessonMove = useAction();
  const lessons: any[] = mod.lessons ?? [];
  const p = `mod-${mod.id}`;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await apiFetch(`/modules/${mod.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: form.title.trim(),
          description: emptyToNull(form.description),
          objectives: emptyToNull(form.objectives),
          isMandatory: form.isMandatory,
          requireLessonsBeforeQuiz: form.requireLessonsBeforeQuiz,
          unlockNextOnPass: form.unlockNextOnPass,
        }),
      });
      setEditing(false);
      ctx.notify(`Đã lưu module "${form.title.trim()}".`);
      await ctx.reload();
    });
  };

  const { confirm: askConfirm } = useConfirmDialog();
  const archive = async () => {
    const ok = await askConfirm({
      title: 'Lưu trữ module?',
      message: `"${mod.title}" cùng bài học và bài kiểm tra bên trong sẽ bị ẩn khỏi khóa học. Dữ liệu học tập cũ vẫn được giữ, và bạn có thể khôi phục sau.`,
      confirmLabel: 'Lưu trữ',
      tone: 'danger',
    });
    if (!ok) return;
    run(async () => {
      await apiFetch(`/modules/${mod.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isArchived: true }),
      });
      ctx.notify(`Đã lưu trữ module "${mod.title}".`);
      await ctx.reload();
    });
  };

  const moveLesson = (idx: number, direction: -1 | 1) =>
    lessonMove.run(async () => {
      await apiFetch(`/modules/${mod.id}/lessons/reorder`, {
        method: 'PUT',
        body: JSON.stringify({
          orderedIds: moveIds(
            lessons.map((l) => l.id),
            idx,
            direction,
          ),
        }),
      });
      await ctx.reload();
    });

  const createQuiz = () =>
    run(async () => {
      await apiFetch('/quizzes', {
        method: 'POST',
        body: JSON.stringify({
          moduleId: mod.id,
          title: `Kiểm tra: ${mod.title}`,
        }),
      });
      ctx.notify('Đã tạo bài kiểm tra cho module.');
      await ctx.reload();
    });

  return (
    <section
      aria-labelledby={`${p}-heading`}
      className="overflow-hidden rounded-2xl border border-line bg-white"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line bg-wash px-5 py-3.5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink font-mono text-[13px] font-semibold text-gold">
            {String(index + 1).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[11px] text-gold-deep">
                Module {index + 1}
              </span>
              {!mod.isMandatory && (
                <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[11px] text-muted">
                  Tự chọn
                </span>
              )}
              {mod.requireLessonsBeforeQuiz && (
                <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[11px] text-muted">
                  Học xong mới làm quiz
                </span>
              )}
              {mod.unlockNextOnPass && (
                <span className="rounded-md bg-subtle px-1.5 py-0.5 text-[11px] text-muted">
                  Đạt quiz mới mở module sau
                </span>
              )}
            </div>
            <h2
              id={`${p}-heading`}
              className="mt-0.5 text-[15px] font-semibold text-ink"
            >
              {mod.title}
            </h2>
            {!editing && mod.description && (
              <p className="mt-1 whitespace-pre-line text-[13px] text-muted">
                {mod.description}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <MoveButtons
            index={index}
            count={count}
            label={`module ${mod.title}`}
            disabled={moving}
            onMove={onMove}
          />
          {!editing && (
            <button
              type="button"
              className={linkBtn}
              onClick={() => {
                setForm(toForm(mod));
                setEditing(true);
              }}
            >
              Sửa module
            </button>
          )}
          <button
            type="button"
            className={dangerLinkBtn}
            disabled={busy}
            onClick={archive}
          >
            Lưu trữ
          </button>
        </div>
      </div>

      <div className="space-y-4 p-5">
        {!editing && <ErrorText message={error} />}

        {editing && (
          <form
            onSubmit={save}
            className="space-y-3 rounded-xl border border-line bg-wash p-4"
          >
            <Field label="Tên module" htmlFor={`${p}-title`}>
              <input
                id={`${p}-title`}
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Mô tả" htmlFor={`${p}-description`}>
                <textarea
                  id={`${p}-description`}
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
              <Field label="Mục tiêu" htmlFor={`${p}-objectives`}>
                <textarea
                  id={`${p}-objectives`}
                  rows={3}
                  value={form.objectives}
                  onChange={(e) =>
                    setForm({ ...form, objectives: e.target.value })
                  }
                  className={inputCls}
                />
              </Field>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <Check
                id={`${p}-mandatory`}
                label="Module bắt buộc"
                checked={form.isMandatory}
                onChange={(v) => setForm({ ...form, isMandatory: v })}
              />
              <Check
                id={`${p}-require`}
                label="Phải học xong bài học trước khi làm quiz"
                checked={form.requireLessonsBeforeQuiz}
                onChange={(v) =>
                  setForm({ ...form, requireLessonsBeforeQuiz: v })
                }
              />
              <Check
                id={`${p}-unlock`}
                label="Chỉ mở module tiếp theo khi đạt quiz"
                checked={form.unlockNextOnPass}
                onChange={(v) => setForm({ ...form, unlockNextOnPass: v })}
              />
            </div>
            <ErrorText message={error} />
            <FormActions
              busy={busy}
              submitLabel="Lưu thay đổi"
              onCancel={() => setEditing(false)}
            />
          </form>
        )}

        {/* Lessons */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-ink">
              Bài học{' '}
              <span className="type-figure font-normal text-muted">
                ({lessons.length})
              </span>
            </h3>
            {!addingLesson && (
              <button
                type="button"
                onClick={() => setAddingLesson(true)}
                className={`btn-secondary inline-flex items-center gap-1 ${smallBtn}`}
              >
                <Plus size={13} weight="regular" aria-hidden /> Thêm bài học
              </button>
            )}
          </div>
          {lessons.length === 0 && !addingLesson && (
            <p className="rounded-xl border border-dashed border-line px-4 py-3 text-[12px] text-muted">
              Module chưa có bài học.
            </p>
          )}
          {lessons.length > 0 && (
            <ul className="space-y-2">
              {lessons.map((l, idx) => (
                <LessonItem
                  key={l.id}
                  lesson={l}
                  index={idx}
                  count={lessons.length}
                  ctx={ctx}
                  moving={lessonMove.busy}
                  onMove={(dir) => moveLesson(idx, dir)}
                />
              ))}
            </ul>
          )}
          <ErrorText message={lessonMove.error} />
          {addingLesson && (
            <NewLessonForm
              moduleId={mod.id}
              ctx={ctx}
              onClose={() => setAddingLesson(false)}
            />
          )}
        </div>

        {/* Quizzes */}
        {mod.quizzes?.map((q: any) => (
          <QuizPanel key={q.id} quiz={q} ctx={ctx} />
        ))}
        {(!mod.quizzes || mod.quizzes.length === 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-dashed border-line px-4 py-3">
            <p className="text-[12px] text-muted">
              Module chưa có bài kiểm tra.
            </p>
            <button
              type="button"
              onClick={createQuiz}
              disabled={busy}
              className={`btn-primary inline-flex items-center gap-1 ${smallBtn}`}
            >
              <CheckSquareOffset size={13} weight="regular" aria-hidden /> Tạo
              bài kiểm tra
            </button>
          </div>
        )}

        {/* Practice assignments */}
        <AssignmentPanel
          moduleId={mod.id}
          assignments={mod.assignments ?? []}
          ctx={ctx}
        />
      </div>
    </section>
  );
}
