'use client';

import React, { useState } from 'react';
import { UploadSimple } from '@phosphor-icons/react';
import { apiFetch, apiUploadFile } from '@/lib/api';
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
  useAction,
} from './shared';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

type LessonType = 'VIDEO' | 'PDF';

interface LessonFormState {
  title: string;
  description: string;
  type: LessonType;
  externalVideoUrl: string;
  estimatedMinutes: string;
  isMandatory: boolean;
  isPublished: boolean;
  allowDownload: boolean;
}

function toForm(lesson?: any): LessonFormState {
  return {
    title: lesson?.title ?? '',
    description: lesson?.description ?? '',
    type: (lesson?.type as LessonType) ?? 'VIDEO',
    externalVideoUrl: lesson?.externalVideoUrl ?? '',
    estimatedMinutes: String(lesson?.estimatedMinutes ?? 15),
    isMandatory: lesson?.isMandatory ?? true,
    isPublished: lesson?.isPublished ?? true,
    allowDownload: lesson?.allowDownload ?? false,
  };
}

function toPayload(form: LessonFormState) {
  return {
    title: form.title.trim(),
    description: emptyToNull(form.description),
    type: form.type,
    externalVideoUrl:
      form.type === 'VIDEO' ? emptyToNull(form.externalVideoUrl) : null,
    estimatedMinutes: Number(form.estimatedMinutes) || 0,
    isMandatory: form.isMandatory,
    isPublished: form.isPublished,
    allowDownload: form.allowDownload,
  };
}

const NOTES_HELP = (
  <>
    Mỗi dòng một ý. Dòng bắt đầu bằng <code>## </code> là tiêu đề,{' '}
    <code>- </code> là gạch đầu dòng, <code>{'  - '}</code> (2 dấu cách) là ý
    con, <code>{'> '}</code> là khung thực hành, <code>! </code> là mục tiêu.
  </>
);

/** Shared fields for creating and editing a lesson. */
function LessonFields({
  idPrefix,
  form,
  setForm,
}: {
  idPrefix: string;
  form: LessonFormState;
  setForm: (f: LessonFormState) => void;
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          label="Tên bài học"
          htmlFor={`${idPrefix}-title`}
          className="sm:col-span-2"
        >
          <input
            id={`${idPrefix}-title`}
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Loại bài học" htmlFor={`${idPrefix}-type`}>
          <select
            id={`${idPrefix}-type`}
            value={form.type}
            onChange={(e) =>
              setForm({ ...form, type: e.target.value as LessonType })
            }
            className={inputCls}
          >
            <option value="VIDEO">Video bài giảng</option>
            <option value="PDF">Tài liệu PDF</option>
          </select>
        </Field>
      </div>
      <Field
        label="Ghi chú bài học"
        htmlFor={`${idPrefix}-description`}
        hint={NOTES_HELP}
      >
        <textarea
          id={`${idPrefix}-description`}
          rows={6}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className={`${inputCls} font-mono text-xs`}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        {form.type === 'VIDEO' && (
          <Field
            label="Link video ngoài (không bắt buộc)"
            htmlFor={`${idPrefix}-url`}
            className="sm:col-span-2"
            hint="Dùng khi video nằm trên YouTube, Google Drive… thay vì tải file lên."
          >
            <input
              id={`${idPrefix}-url`}
              type="url"
              value={form.externalVideoUrl}
              onChange={(e) =>
                setForm({ ...form, externalVideoUrl: e.target.value })
              }
              placeholder="https://"
              className={inputCls}
            />
          </Field>
        )}
        <Field label="Thời lượng (phút)" htmlFor={`${idPrefix}-minutes`}>
          <input
            id={`${idPrefix}-minutes`}
            type="number"
            min={0}
            value={form.estimatedMinutes}
            onChange={(e) =>
              setForm({ ...form, estimatedMinutes: e.target.value })
            }
            className={inputCls}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Check
          id={`${idPrefix}-mandatory`}
          label="Bắt buộc"
          checked={form.isMandatory}
          onChange={(v) => setForm({ ...form, isMandatory: v })}
        />
        <Check
          id={`${idPrefix}-published`}
          label="Hiển thị cho học viên"
          checked={form.isPublished}
          onChange={(v) => setForm({ ...form, isPublished: v })}
        />
        <Check
          id={`${idPrefix}-download`}
          label="Cho phép tải xuống"
          checked={form.allowDownload}
          onChange={(v) => setForm({ ...form, allowDownload: v })}
        />
      </div>
    </>
  );
}

function UploadButton({
  id,
  type,
  label,
  onUploaded,
  onError,
}: {
  id: string;
  type: LessonType;
  label: string;
  onUploaded: (asset: any) => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [pct, setPct] = useState<number | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <label
        htmlFor={id}
        className="btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-3 py-1.5 text-xs focus-within:outline focus-within:outline-2"
      >
        <UploadSimple size={14} weight="regular" aria-hidden />
        <span>{label}</span>
        <input
          id={id}
          type="file"
          accept={type === 'VIDEO' ? 'video/*' : 'application/pdf'}
          className="sr-only"
          disabled={pct !== null}
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setPct(0);
            try {
              const asset = await apiUploadFile(
                f,
                type === 'VIDEO' ? 'video' : 'pdf',
                setPct,
              );
              await onUploaded(asset);
            } catch (err: any) {
              onError(err?.message || 'Tải file lên thất bại');
            } finally {
              setPct(null);
            }
          }}
        />
      </label>
      {pct !== null && (
        <span className="text-xs text-muted" role="status">
          Đang tải lên: {pct}%
        </span>
      )}
    </span>
  );
}

export function NewLessonForm({
  moduleId,
  ctx,
  onClose,
}: {
  moduleId: string;
  ctx: EditorCtx;
  onClose: () => void;
}) {
  const [form, setForm] = useState<LessonFormState>(toForm());
  const [asset, setAsset] = useState<any>(null);
  const { busy, error, setError, run } = useAction();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await apiFetch(`/modules/${moduleId}/lessons`, {
        method: 'POST',
        body: JSON.stringify({ ...toPayload(form), mediaAssetId: asset?.id }),
      });
      ctx.notify(`Đã thêm bài học "${form.title.trim()}".`);
      onClose();
      await ctx.reload();
    });
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-ink bg-wash p-4"
    >
      <h3 className="text-sm font-semibold text-ink">Thêm bài học mới</h3>
      <LessonFields
        idPrefix={`new-lesson-${moduleId}`}
        form={form}
        setForm={setForm}
      />
      <div className="flex flex-wrap items-center gap-3">
        <UploadButton
          id={`new-lesson-file-${moduleId}`}
          type={form.type}
          label={asset ? 'Chọn file khác' : `Tải lên file ${form.type}`}
          onUploaded={(a) => setAsset(a)}
          onError={setError}
        />
        {asset && (
          <span className="text-xs text-success">
            Đã tải lên: {asset.originalName}
          </span>
        )}
      </div>
      <ErrorText message={error} />
      <FormActions busy={busy} submitLabel="Lưu bài học" onCancel={onClose} />
    </form>
  );
}

export function LessonItem({
  lesson,
  index,
  count,
  ctx,
  onMove,
  moving,
}: {
  lesson: any;
  index: number;
  count: number;
  ctx: EditorCtx;
  onMove: (direction: -1 | 1) => void;
  moving: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<LessonFormState>(() => toForm(lesson));
  const { busy, error, setError, run } = useAction();

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await apiFetch(`/lessons/${lesson.id}`, {
        method: 'PATCH',
        body: JSON.stringify(toPayload(form)),
      });
      setEditing(false);
      ctx.notify(`Đã lưu bài học "${form.title.trim()}".`);
      await ctx.reload();
    });
  };

  const { confirm: askConfirm } = useConfirmDialog();
  const archive = async () => {
    const ok = await askConfirm({
      title: 'Lưu trữ bài học?',
      message: `"${lesson.title}" sẽ bị ẩn khỏi khóa học. Tiến độ cũ của học viên vẫn được giữ, và bạn có thể khôi phục sau.`,
      confirmLabel: 'Lưu trữ',
      tone: 'danger',
    });
    if (!ok) return;
    run(async () => {
      await apiFetch(`/lessons/${lesson.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isArchived: true }),
      });
      ctx.notify(`Đã lưu trữ bài học "${lesson.title}".`);
      await ctx.reload();
    });
  };

  const replaceMedia = async (asset: any) => {
    await apiFetch(`/lessons/${lesson.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ mediaAssetId: asset.id }),
    });
    ctx.notify(`Đã cập nhật file cho bài "${lesson.title}".`);
    await ctx.reload();
  };

  return (
    <li className="rounded-xl border border-line bg-white px-4 py-3 text-[13px] transition-colors hover:border-line-strong">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <MoveButtons
            index={index}
            count={count}
            label={`bài học ${lesson.title}`}
            disabled={moving}
            onMove={onMove}
          />
          <span className="rounded-md bg-subtle px-1.5 py-0.5 font-mono text-[10px] text-navy">
            {lesson.type}
          </span>
          <span className="font-medium text-ink">{lesson.title}</span>
          <span className="text-muted">
            {lesson.estimatedMinutes} phút
            {lesson.mediaAsset
              ? ` · ${lesson.mediaAsset.originalName}`
              : lesson.externalVideoUrl
                ? ' · Link video ngoài'
                : ' · Chưa có file'}
          </span>
          {!lesson.isPublished && (
            <span className="rounded bg-subtle px-1.5 py-0.5 text-[10px] text-muted">
              Đang ẩn
            </span>
          )}
          {!lesson.isMandatory && (
            <span className="rounded bg-subtle px-1.5 py-0.5 text-[10px] text-muted">
              Tự chọn
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <UploadButton
            id={`lesson-file-${lesson.id}`}
            type={lesson.type}
            label={lesson.mediaAsset ? 'Thay file' : 'Tải lên file'}
            onUploaded={replaceMedia}
            onError={setError}
          />
          {!editing && (
            <button
              type="button"
              className={linkBtn}
              onClick={() => {
                setForm(toForm(lesson));
                setEditing(true);
              }}
            >
              Sửa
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
      {!editing && (
        <div className="mt-2">
          <ErrorText message={error} />
        </div>
      )}
      {editing && (
        <form
          onSubmit={save}
          className="mt-3 space-y-3 border-t border-line pt-3"
        >
          <LessonFields
            idPrefix={`lesson-${lesson.id}`}
            form={form}
            setForm={setForm}
          />
          <ErrorText message={error} />
          <FormActions
            busy={busy}
            submitLabel="Lưu thay đổi"
            onCancel={() => setEditing(false)}
          />
        </form>
      )}
    </li>
  );
}
