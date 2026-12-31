'use client';

import React from 'react';
import {
  CheckField,
  ChoiceField,
  TextField,
} from '@/app/admin/_components/fields';
import { formCls } from '@/app/admin/_components/ui';
import { lessonTitle } from '@/components/course/course-outline';
import { readVideoLink } from '@/components/course/video-link';
import { apiFetch } from '@/lib/api';
import { numberError, parseNumber } from '@/lib/numbers';
import type { LessonType } from '@/lib/shared';
import {
  emptyToNull,
  moveIds,
  newKey,
  partKey,
  type LessonData,
  type MediaFile,
  type ModuleData,
} from './course-editor';
import { LessonFile } from './LessonFile';
import { NotesField } from './NotesField';
import { PartHeader, RemoveRow, SaveBar, useRemove } from './parts';
import type { EditorCtx } from './use-course-editor';
import { useEditForm } from './use-edit-form';

interface LessonForm {
  title: string;
  type: LessonType;
  description: string;
  file: MediaFile | null;
  externalVideoUrl: string;
  estimatedMinutes: string;
  isMandatory: boolean;
  isPublished: boolean;
  allowDownload: boolean;
}

/** Same fields in the same order as an upload returns, so an untouched file compares equal. */
function toFile(file: MediaFile | null | undefined): MediaFile | null {
  if (!file) return null;
  const { id, originalName, mimeType, sizeBytes } = file;
  return { id, originalName, mimeType, sizeBytes };
}

function toLessonForm(lesson?: LessonData): LessonForm {
  return {
    title: lesson?.title ?? '',
    type: lesson?.type ?? 'VIDEO',
    description: lesson?.description ?? '',
    file: toFile(lesson?.mediaAsset),
    externalVideoUrl: lesson?.externalVideoUrl ?? '',
    estimatedMinutes: String(lesson?.estimatedMinutes ?? 15),
    isMandatory: lesson?.isMandatory ?? true,
    isPublished: lesson?.isPublished ?? true,
    allowDownload: lesson?.allowDownload ?? false,
  };
}

function fileError({ file, type }: LessonForm): string {
  if (!file) return '';
  const isVideo = file.mimeType.startsWith('video/');
  if (type === 'VIDEO' && !isVideo) {
    return 'Tệp đang gắn là PDF. Hãy thay bằng video hoặc gỡ tệp.';
  }
  if (type === 'PDF' && isVideo) {
    return 'Tệp đang gắn là video. Hãy thay bằng tệp PDF hoặc gỡ tệp.';
  }
  return '';
}

function linkError({ type, file, externalVideoUrl }: LessonForm): string {
  const isShown = type === 'VIDEO' && !file && externalVideoUrl.trim();
  return isShown && !readVideoLink(externalVideoUrl)
    ? 'Dán địa chỉ đầy đủ, bắt đầu bằng https://.'
    : '';
}

function lessonPayload(form: LessonForm) {
  return {
    title: form.title.trim(),
    type: form.type,
    description: emptyToNull(form.description),
    externalVideoUrl:
      form.type === 'VIDEO' ? emptyToNull(form.externalVideoUrl) : null,
    estimatedMinutes: parseNumber(form.estimatedMinutes) ?? 0,
    isMandatory: form.isMandatory,
    isPublished: form.isPublished,
    allowDownload: form.allowDownload,
  };
}

/** One lesson of a module, or the form for a new one when `lesson` is left out. */
export function LessonEditor({
  ctx,
  mod,
  lesson,
}: {
  ctx: EditorCtx;
  mod: ModuleData;
  lesson?: LessonData;
}) {
  const remove = useRemove(ctx);
  const draftKey = lesson
    ? partKey('lesson', lesson.id)
    : newKey('lesson', mod.id);
  const saved = toLessonForm(lesson);

  const form = useEditForm({
    ctx,
    draftKey,
    saved,
    isNew: !lesson,
    savedText: lesson ? 'Đã lưu thay đổi' : 'Đã thêm bài học',
    check: (values) => ({
      title: values.title.trim() ? '' : 'Nhập tên bài học.',
      // A new lesson saved now would not get the file that is still on its way
      file:
        !lesson && ctx.uploads[draftKey]?.error === ''
          ? 'Tệp đang tải lên. Đợi tải xong rồi lưu.'
          : fileError(values),
      externalVideoUrl: linkError(values),
      estimatedMinutes: numberError(values.estimatedMinutes, {
        min: 0,
        whole: true,
      }),
    }),
    send: async (values) => {
      const body = lessonPayload(values);
      if (lesson) {
        const fileChanged = values.file?.id !== saved.file?.id;
        await apiFetch(`/lessons/${lesson.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            ...body,
            ...(fileChanged ? { mediaAssetId: values.file?.id ?? null } : {}),
          }),
        });
        return;
      }
      const created = await apiFetch<{ id: string }>(
        `/modules/${mod.id}/lessons`,
        {
          method: 'POST',
          body: JSON.stringify({ ...body, mediaAssetId: values.file?.id }),
        },
      );
      return () => ctx.go({ kind: 'lesson', id: created.id }, true);
    },
  });
  const { form: values, set, errors } = form;
  const isVideo = values.type === 'VIDEO';

  const index = mod.lessons.findIndex((l) => l.id === lesson?.id);
  const move = (direction: -1 | 1) =>
    ctx.reorder(
      moveIds(
        mod.lessons.map((l) => l.id),
        index,
        direction,
      ),
      mod.id,
    );

  const archive = () =>
    lesson &&
    remove({
      title: 'Lưu trữ bài học?',
      message: `"${lesson.title}" sẽ bị ẩn khỏi khóa học. Tiến độ cũ của học viên vẫn được giữ, và bạn có thể khôi phục sau.`,
      confirmLabel: 'Lưu trữ bài học',
      request: () =>
        apiFetch(`/lessons/${lesson.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ isArchived: true }),
        }),
      keys: [draftKey],
      done: 'Đã lưu trữ bài học',
    });

  return (
    <>
      <PartHeader
        title={lesson ? 'Bài học' : 'Bài học mới'}
        context={mod.title}
        position={
          lesson && {
            label: 'Bài',
            index,
            count: mod.lessons.length,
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
            label="Tên bài học"
            value={values.title}
            onChange={(title) => set({ title })}
            error={errors.title}
          />
          <ChoiceField
            legend="Loại bài học"
            value={values.type}
            onChange={(type) => set({ type })}
            options={[
              { value: 'VIDEO', label: 'Video' },
              { value: 'PDF', label: 'Tài liệu PDF' },
            ]}
          />
          <LessonFile
            key={values.type}
            ctx={ctx}
            draftKey={draftKey}
            kind={isVideo ? 'video' : 'pdf'}
            file={values.file}
            isRemoved={!values.file && Boolean(saved.file)}
            error={errors.file}
            onRemove={() => set({ file: null })}
          />
          {isVideo && !values.file && !form.isUploading && (
            <TextField
              label="Hoặc dán đường dẫn video"
              type="url"
              optional
              hint="YouTube, Vimeo, Google Drive hoặc địa chỉ tệp video."
              placeholder="https://"
              value={values.externalVideoUrl}
              onChange={(externalVideoUrl) => set({ externalVideoUrl })}
              error={errors.externalVideoUrl}
            />
          )}
          <NotesField
            label="Nội dung bài học"
            optional
            value={values.description}
            onChange={(description) => set({ description })}
          />
          <TextField
            label="Thời lượng ước tính (phút)"
            inputMode="numeric"
            value={values.estimatedMinutes}
            onChange={(estimatedMinutes) => set({ estimatedMinutes })}
            error={errors.estimatedMinutes}
            className="max-w-60"
          />
          <div>
            <CheckField
              label="Hiển thị cho học viên"
              checked={values.isPublished}
              onChange={(isPublished) => set({ isPublished })}
            />
            <CheckField
              label="Bắt buộc học xong"
              hint="Module chỉ hoàn thành khi mọi bài bắt buộc đã xong."
              checked={values.isMandatory}
              onChange={(isMandatory) => set({ isMandatory })}
            />
            {!isVideo && (
              <CheckField
                label="Cho tải tệp về"
                checked={values.allowDownload}
                onChange={(allowDownload) => set({ allowDownload })}
              />
            )}
          </div>
        </div>
        <SaveBar
          form={form}
          submitLabel={lesson ? 'Lưu thay đổi' : 'Thêm bài học'}
          onCancel={
            lesson
              ? undefined
              : () => ctx.go({ kind: 'add', moduleId: mod.id }, true)
          }
        />
      </form>
      {lesson && (
        <RemoveRow
          hint={`Bài lưu trữ không còn trong module. Bạn khôi phục được ở mục Đã lưu trữ.`}
          label="Lưu trữ bài học"
          onClick={archive}
        />
      )}
    </>
  );
}
