'use client';

import React, { useId, useState } from 'react';
import { UploadSimple } from '@phosphor-icons/react';
import { LABEL_CLS } from '@/app/admin/_components/fields';
import {
  btnSecondary,
  FieldError,
  linkBtn,
  linkBtnDanger,
} from '@/app/admin/_components/ui';
import { useSignedUrl } from '@/lib/use-signed-url';
import {
  fileSize,
  LESSON_FILE,
  lessonFileProblem,
  type MediaFile,
} from './course-editor';
import type { EditorCtx } from './use-course-editor';

const KIND_NAME = { video: 'video', pdf: 'tệp PDF' };

function OpenError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <p role="alert" className="text-[14px] text-danger">
      {message}{' '}
      <button type="button" onClick={onRetry} className={linkBtn}>
        Thử lại
      </button>
    </p>
  );
}

function VideoPreview({ mediaId }: { mediaId: string }) {
  const { url, error, reload } = useSignedUrl(mediaId);
  const [isBroken, setIsBroken] = useState(false);
  if (error) return <OpenError message={error} onRetry={reload} />;
  if (!url) {
    return (
      <div className="aspect-video animate-pulse rounded-xl bg-subtle motion-reduce:animate-none" />
    );
  }
  if (isBroken) {
    return (
      <p role="alert" className="text-[14px] text-danger">
        Trình duyệt này không phát được video. Hãy thử tải lên tệp MP4.
      </p>
    );
  }
  return (
    <video
      controls
      preload="metadata"
      src={url}
      onError={() => setIsBroken(true)}
      className="aspect-video w-full rounded-xl bg-ink"
    />
  );
}

function PdfLink({ mediaId }: { mediaId: string }) {
  const { url, error, reload } = useSignedUrl(mediaId);
  if (error) return <OpenError message={error} onRetry={reload} />;
  if (!url) return <span className="text-[14px] text-muted">Đang mở tệp</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className={linkBtn}>
      Mở tệp
    </a>
  );
}

function Chooser({
  label,
  kind,
  errorId,
  onPick,
}: {
  label: string;
  kind: keyof typeof LESSON_FILE;
  errorId: string | undefined;
  onPick: (file: File) => void;
}) {
  return (
    <label
      className={`${btnSecondary} cursor-pointer has-focus-visible:ring-2 has-focus-visible:ring-navy has-focus-visible:ring-offset-2`}
    >
      <UploadSimple size={16} aria-hidden="true" />
      {label}
      <input
        type="file"
        accept={LESSON_FILE[kind].mimes.join(',')}
        aria-invalid={Boolean(errorId)}
        aria-describedby={errorId}
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          if (picked) onPick(picked);
        }}
        className="sr-only"
      />
    </label>
  );
}

function Progress({
  name,
  percent,
  onCancel,
}: {
  name: string;
  percent: number;
  onCancel: () => void;
}) {
  return (
    <div>
      <p className="truncate text-[15px] text-ink">{name}</p>
      <div
        role="progressbar"
        aria-label="Tiến độ tải tệp lên"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="mt-2 h-2 overflow-hidden rounded-full bg-subtle"
      >
        <div className="h-full bg-gold" style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <span className="text-[14px] tabular-nums text-muted">
          {percent < 100 ? `Đang tải lên ${percent}%` : 'Đang xử lý'}
        </span>
        <button type="button" onClick={onCancel} className={linkBtn}>
          Hủy tải lên
        </button>
      </div>
    </div>
  );
}

/** The video or PDF of a lesson: choose, watch the upload, look at it, replace or take it off. */
export function LessonFile({
  ctx,
  draftKey,
  kind,
  file,
  isRemoved,
  error = '',
  onRemove,
}: {
  ctx: EditorCtx;
  draftKey: string;
  kind: keyof typeof LESSON_FILE;
  file: MediaFile | null;
  /** the saved file was taken off and the change is not saved yet */
  isRemoved: boolean;
  error?: string;
  onRemove: () => void;
}) {
  const id = useId();
  const [rejected, setRejected] = useState('');
  const upload = ctx.uploads[draftKey];
  const problem = upload?.error || rejected || error;
  const errorId = problem ? `${id}-error` : undefined;

  const pick = (picked: File) => {
    const reason = lessonFileProblem(picked, kind);
    setRejected(reason);
    if (!reason) ctx.upload(draftKey, picked, kind);
  };

  const content = () => {
    if (upload && !upload.error) {
      return (
        <Progress
          name={upload.name}
          percent={upload.percent}
          onCancel={() => ctx.cancelUpload(draftKey)}
        />
      );
    }
    if (!file) {
      return (
        <div>
          <Chooser
            label={`Chọn ${KIND_NAME[kind]}`}
            kind={kind}
            errorId={errorId}
            onPick={pick}
          />
          <p className="mt-2 text-[14px] text-muted">
            {isRemoved
              ? 'Tệp cũ sẽ được gỡ khi bạn lưu thay đổi.'
              : LESSON_FILE[kind].hint}
          </p>
        </div>
      );
    }
    return (
      <div className="space-y-3">
        {file.mimeType.startsWith('video/') && (
          <VideoPreview key={file.id} mediaId={file.id} />
        )}
        <p className="text-[14px] text-muted">
          <span className="break-all text-ink">{file.originalName}</span>,{' '}
          {fileSize(file.sizeBytes)}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {file.mimeType === 'application/pdf' && (
            <PdfLink key={file.id} mediaId={file.id} />
          )}
          <Chooser
            label="Thay tệp"
            kind={kind}
            errorId={errorId}
            onPick={pick}
          />
          <button type="button" onClick={onRemove} className={linkBtnDanger}>
            Gỡ tệp
          </button>
        </div>
      </div>
    );
  };

  return (
    <fieldset>
      <legend className={LABEL_CLS}>Tệp bài học</legend>
      {content()}
      {problem && <FieldError id={`${id}-error`}>{problem}</FieldError>}
    </fieldset>
  );
}
