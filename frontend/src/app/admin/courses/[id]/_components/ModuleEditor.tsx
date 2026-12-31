'use client';

import React from 'react';
import {
  CheckField,
  TextArea,
  TextField,
} from '@/app/admin/_components/fields';
import { formCls } from '@/app/admin/_components/ui';
import { apiFetch } from '@/lib/api';
import {
  emptyToNull,
  moveIds,
  NEW_MODULE_KEY,
  newKey,
  partKey,
  type ModuleData,
} from './course-editor';
import { PartHeader, RemoveRow, SaveBar, useRemove } from './parts';
import type { EditorCtx } from './use-course-editor';
import { useEditForm } from './use-edit-form';

/** Drafts and uploads of a module and everything in it. */
function moduleKeys(mod: ModuleData): string[] {
  return [
    partKey('module', mod.id),
    newKey('lesson', mod.id),
    newKey('assignment', mod.id),
    ...mod.lessons.map((l) => partKey('lesson', l.id)),
    ...mod.assignments.map((a) => partKey('assignment', a.id)),
    ...mod.quizzes.map((q) => partKey('quiz', q.id)),
  ];
}

/** Settings of one module, or the form for a new one when `mod` is left out. */
export function ModuleEditor({
  ctx,
  mod,
}: {
  ctx: EditorCtx;
  mod?: ModuleData;
}) {
  const { course } = ctx;
  const remove = useRemove(ctx);
  const form = useEditForm({
    ctx,
    draftKey: mod ? partKey('module', mod.id) : NEW_MODULE_KEY,
    isNew: !mod,
    savedText: mod ? 'Đã lưu thay đổi' : 'Đã thêm module',
    saved: {
      title: mod?.title ?? '',
      description: mod?.description ?? '',
      objectives: mod?.objectives ?? '',
      isMandatory: mod?.isMandatory ?? true,
      requireLessonsBeforeQuiz: mod?.requireLessonsBeforeQuiz ?? true,
      unlockNextOnPass: mod?.unlockNextOnPass ?? false,
    },
    check: (values) => ({
      title: values.title.trim() ? '' : 'Nhập tên module.',
    }),
    send: async (values) => {
      const body = JSON.stringify({
        ...values,
        title: values.title.trim(),
        description: emptyToNull(values.description),
        objectives: emptyToNull(values.objectives),
      });
      if (mod) {
        await apiFetch(`/modules/${mod.id}`, { method: 'PATCH', body });
        return;
      }
      const created = await apiFetch<{ id: string }>(
        `/courses/${course.id}/modules`,
        { method: 'POST', body },
      );
      return () => ctx.go({ kind: 'module', id: created.id }, true);
    },
  });
  const { form: values, set, errors } = form;

  const index = mod ? course.modules.findIndex((m) => m.id === mod.id) : -1;
  const move = (direction: -1 | 1) =>
    ctx.reorder(
      moveIds(
        course.modules.map((m) => m.id),
        index,
        direction,
      ),
    );

  const archive = () =>
    mod &&
    remove({
      title: 'Lưu trữ module?',
      message: `"${mod.title}" cùng bài học và bài kiểm tra bên trong sẽ bị ẩn khỏi khóa học. Dữ liệu học tập cũ vẫn được giữ, và bạn có thể khôi phục sau.`,
      confirmLabel: 'Lưu trữ module',
      request: () =>
        apiFetch(`/modules/${mod.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isArchived: true }),
        }),
      keys: moduleKeys(mod),
      done: 'Đã lưu trữ module',
    });

  return (
    <>
      <PartHeader
        title={mod ? 'Cài đặt module' : 'Module mới'}
        context={mod?.title}
        position={
          mod && {
            label: 'Module',
            index,
            count: course.modules.length,
            onMove: move,
          }
        }
      />
      <form
        ref={form.formRef}
        onSubmit={form.submit}
        noValidate
        className={formCls}
      >
        <div className="space-y-5 px-5 py-5 sm:px-6">
          <TextField
            label="Tên module"
            value={values.title}
            onChange={(title) => set({ title })}
            error={errors.title}
          />
          <TextArea
            label="Mô tả"
            optional
            hint="Chỉ hiện ở trang quản trị."
            value={values.description}
            onChange={(description) => set({ description })}
          />
          <TextArea
            label="Mục tiêu"
            optional
            hint="Chỉ hiện ở trang quản trị."
            value={values.objectives}
            onChange={(objectives) => set({ objectives })}
          />
          <div>
            <CheckField
              label="Module bắt buộc"
              hint="Tiến độ khóa học tính theo các module bắt buộc."
              checked={values.isMandatory}
              onChange={(isMandatory) => set({ isMandatory })}
            />
            <CheckField
              label="Học xong bài rồi mới được làm bài kiểm tra"
              checked={values.requireLessonsBeforeQuiz}
              onChange={(requireLessonsBeforeQuiz) =>
                set({ requireLessonsBeforeQuiz })
              }
            />
            <CheckField
              label="Đạt bài kiểm tra rồi mới mở module sau"
              checked={values.unlockNextOnPass}
              onChange={(unlockNextOnPass) => set({ unlockNextOnPass })}
            />
          </div>
        </div>
        <SaveBar
          form={form}
          submitLabel={mod ? 'Lưu thay đổi' : 'Thêm module'}
          onCancel={mod ? undefined : () => ctx.go(null, true)}
        />
      </form>
      {mod && (
        <RemoveRow
          hint="Module lưu trữ không còn trong khóa học. Bạn khôi phục được ở mục Đã lưu trữ."
          label="Lưu trữ module"
          onClick={archive}
        />
      )}
    </>
  );
}
