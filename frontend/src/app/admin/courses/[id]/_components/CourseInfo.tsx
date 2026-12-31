'use client';

import React from 'react';
import {
  CheckField,
  TextArea,
  TextField,
} from '@/app/admin/_components/fields';
import {
  btnSecondary,
  formCls,
  linkBtnDanger,
} from '@/app/admin/_components/ui';
import { apiFetch } from '@/lib/api';
import { numberError, parseNumber } from '@/lib/numbers';
import { COURSE_KEY, emptyToNull } from './course-editor';
import { PartHeader, SaveBar } from './parts';
import { useCourseStatus } from './use-course-status';
import type { EditorCtx } from './use-course-editor';
import { useEditForm } from './use-edit-form';

/** Publishing has its own button in the page header; the other ways are here. */
function CourseStatusActions({ ctx }: { ctx: EditorCtx }) {
  const status = useCourseStatus(ctx);
  const { course } = ctx;
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line px-5 py-4 sm:px-6">
      <p className="text-[14px] text-muted">Phiên bản {course.version}</p>
      <div className="flex flex-wrap items-center gap-2">
        {course.status === 'PUBLISHED' && (
          <button
            type="button"
            disabled={status.busy}
            onClick={status.unpublish}
            className={btnSecondary}
          >
            Chuyển về bản nháp
          </button>
        )}
        {course.status === 'ARCHIVED' ? (
          <button
            type="button"
            disabled={status.busy}
            onClick={status.publish}
            className={btnSecondary}
          >
            Xuất bản lại
          </button>
        ) : (
          <button
            type="button"
            disabled={status.busy}
            onClick={status.archive}
            className={linkBtnDanger}
          >
            Lưu trữ khóa học
          </button>
        )}
      </div>
    </div>
  );
}

export function CourseInfo({ ctx }: { ctx: EditorCtx }) {
  const { course } = ctx;
  const form = useEditForm({
    ctx,
    draftKey: COURSE_KEY,
    saved: {
      title: course.title,
      description: course.description ?? '',
      objectives: course.objectives ?? '',
      estimatedMinutes: String(course.estimatedMinutes),
      isMandatory: course.isMandatory,
    },
    check: (values) => ({
      title: values.title.trim() ? '' : 'Nhập tên khóa học.',
      estimatedMinutes: numberError(values.estimatedMinutes, {
        min: 0,
        whole: true,
      }),
    }),
    send: async (values) => {
      await apiFetch(`/courses/${course.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: values.title.trim(),
          description: emptyToNull(values.description),
          objectives: emptyToNull(values.objectives),
          estimatedMinutes: parseNumber(values.estimatedMinutes) ?? 0,
          isMandatory: values.isMandatory,
        }),
      });
    },
  });
  const { form: values, set, errors } = form;

  return (
    <>
      <PartHeader title="Thông tin khóa học" />
      <form
        ref={form.formRef}
        onSubmit={form.submit}
        noValidate
        className={formCls}
      >
        <div className="space-y-5 px-5 py-5 sm:px-6">
          <TextField
            label="Tên khóa học"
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
          <TextField
            label="Thời lượng ước tính (phút)"
            inputMode="numeric"
            value={values.estimatedMinutes}
            onChange={(estimatedMinutes) => set({ estimatedMinutes })}
            error={errors.estimatedMinutes}
            className="max-w-60"
          />
          <CheckField
            label="Khóa học bắt buộc"
            hint="Chỉ nhân viên được giao mới thấy. Bỏ chọn thì mọi nhân viên đều thấy."
            checked={values.isMandatory}
            onChange={(isMandatory) => set({ isMandatory })}
          />
        </div>
        <SaveBar form={form} submitLabel="Lưu thay đổi" />
      </form>
      <CourseStatusActions ctx={ctx} />
    </>
  );
}
