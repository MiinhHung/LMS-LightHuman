'use client';

import React, { useId, useState } from 'react';
import { apiFetch, apiUploadFile } from '@/lib/api';
import {
  fileKinds,
  kindExtensions,
  kindNames,
  MAX_SUBMISSION_MB,
} from './submission-files';

const FIELD =
  'w-full border border-line-strong bg-white px-3.5 py-2.5 text-[16px] text-ink sm:text-[15px]';
const LABEL = 'mb-1.5 block text-[14px] font-medium text-ink';

/** Hand in a practice assignment: notes, a link, a file, or any mix of them. */
export function AssignmentSubmitForm({
  assignmentId,
  allowedFileTypes,
  onSubmitted,
  onCancel,
}: {
  assignmentId: string;
  /** what the task asks for; any accepted kind when left out */
  allowedFileTypes?: string[];
  onSubmitted: () => Promise<unknown> | void;
  onCancel?: () => void;
}) {
  const uid = useId();
  const [notes, setNotes] = useState('');
  const [externalLink, setExternalLink] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [fileError, setFileError] = useState('');
  const kinds = fileKinds(allowedFileTypes);
  const extensions = kindExtensions(kinds);

  /** Says why at once, before a long upload would be refused. */
  const pickFile = (input: HTMLInputElement) => {
    const picked = input.files?.[0] ?? null;
    const name = picked?.name.toLowerCase() ?? '';
    const reason = !picked
      ? ''
      : !extensions.some((ext) => name.endsWith(ext))
        ? `Bài này chỉ nhận tệp ${kindNames(kinds)}.`
        : picked.size > MAX_SUBMISSION_MB * 1024 * 1024
          ? `Tệp lớn hơn ${MAX_SUBMISSION_MB} MB.`
          : '';
    if (reason) input.value = '';
    setFileError(reason);
    setFile(reason ? null : picked);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim() && !externalLink.trim() && !file) {
      setError('Hãy nhập ghi chú, dán đường link hoặc chọn tệp trước khi nộp.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const mediaAssetId = file
        ? (await apiUploadFile(file, 'submission')).id
        : undefined;
      await apiFetch(`/assignments/${assignmentId}/submit`, {
        method: 'POST',
        body: JSON.stringify({ notes, externalLink, mediaAssetId }),
      });
      await onSubmitted();
    } catch (err: any) {
      setError(err.message || 'Chưa nộp được bài. Hãy thử lại.');
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor={`${uid}-notes`} className={LABEL}>
          Ghi chú bài làm
        </label>
        <textarea
          id={`${uid}-notes`}
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={FIELD}
        />
      </div>
      <div>
        <label htmlFor={`${uid}-link`} className={LABEL}>
          Đường link bài làm
        </label>
        <input
          id={`${uid}-link`}
          type="url"
          value={externalLink}
          onChange={(e) => setExternalLink(e.target.value)}
          placeholder="https://"
          aria-describedby={`${uid}-link-hint`}
          className={FIELD}
        />
        <p id={`${uid}-link-hint`} className="mt-1.5 text-[14px] text-muted">
          Google Docs, Drive hoặc bản ghi âm. Nhớ mở quyền xem cho Mentor.
        </p>
      </div>
      <div>
        <label htmlFor={`${uid}-file`} className={LABEL}>
          Tệp đính kèm
        </label>
        <input
          id={`${uid}-file`}
          type="file"
          accept={extensions.join(',')}
          onChange={(e) => pickFile(e.target)}
          aria-invalid={Boolean(fileError)}
          aria-describedby={`${uid}-file-hint`}
          className="block w-full text-[14px] text-muted file:mr-3 file:h-10 file:cursor-pointer file:rounded-full file:border file:border-solid file:border-line-strong file:bg-white file:px-4 file:text-[14px] file:font-medium file:text-ink"
        />
        <p
          id={`${uid}-file-hint`}
          role={fileError ? 'alert' : undefined}
          className={`mt-1.5 text-[14px] ${fileError ? 'text-danger' : 'text-muted'}`}
        >
          {fileError || `${kindNames(kinds)}, tối đa ${MAX_SUBMISSION_MB} MB.`}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-[14px] text-danger">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={sending}
          className="btn-primary h-11 px-6 text-[15px]"
        >
          {sending ? 'Đang nộp' : 'Nộp bài'}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="btn-secondary h-11 px-5 text-[15px]"
          >
            Hủy
          </button>
        )}
      </div>
    </form>
  );
}
