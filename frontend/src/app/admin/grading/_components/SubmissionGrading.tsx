'use client';

import React, { useState } from 'react';
import {
  ArrowSquareOut,
  CaretRight,
  CheckCircle,
  XCircle,
} from '@phosphor-icons/react';
import { LessonNotes } from '@/components/course/LessonNotes';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { parseNumber } from '@/lib/numbers';
import { useSignedUrl } from '@/lib/use-signed-url';
import {
  btnSecondary,
  FieldError,
  formCls,
  inputCls,
} from '../../_components/ui';
import { DetailHeader, SaveBar } from './GradingParts';
import { formatDateTime, isWaiting, pointsError } from './grading';

export interface SubmissionDraft {
  decision: 'PASSED' | 'NEEDS_REVISION' | '';
  score: string;
  comment: string;
}

const EMPTY_DRAFT: SubmissionDraft = { decision: '', score: '', comment: '' };

const H3 = 'text-[16px] font-semibold text-ink';

/** One hand-in of a practice assignment. Mount with key={submission.id}. */
export function SubmissionGrading({
  submission,
  others,
  draft,
  onDraft,
  hasNext,
  onSaved,
}: {
  submission: any;
  /** the same learner's other hand-ins of this assignment, newest first */
  others: any[];
  draft?: SubmissionDraft;
  /** keeps an unfinished review while another submission is open; null when nothing was typed */
  onDraft: (draft: SubmissionDraft | null) => void;
  hasNext: boolean;
  onSaved: (message: string) => void;
}) {
  const { assignment, user, review } = submission;
  const waiting = isWaiting(submission);
  const newer = others.find((s) => s.attemptNumber > submission.attemptNumber);

  return (
    <>
      <DetailHeader
        learner={user.fullName}
        title={assignment.title}
        facts={
          <>
            <span>{assignment.module.course.title}</span>
            <span>Lần nộp thứ {submission.attemptNumber}</span>
            <span>Nộp {formatDateTime(submission.submittedAt)}</span>
          </>
        }
        aside={waiting ? undefined : <StatusBadge status={submission.status} />}
      />

      <div className="space-y-6 px-5 py-6 sm:px-6">
        {newer && (
          <p className="rounded-xl bg-warn-soft px-4 py-3 text-[14px] text-warn">
            Học viên đã nộp lại lần {newer.attemptNumber} vào{' '}
            {formatDateTime(newer.submittedAt)}.
          </p>
        )}

        <section className="space-y-3">
          <h3 className={H3}>Bài nộp</h3>
          {submission.notes && (
            <p className="max-w-[66ch] whitespace-pre-wrap break-words rounded-xl bg-paper px-5 py-4 text-[16px] leading-[1.65] text-body">
              {submission.notes}
            </p>
          )}
          {submission.externalLink && (
            <SubmittedLink url={submission.externalLink} />
          )}
          {submission.mediaAsset && (
            <SubmittedFile
              key={submission.mediaAsset.id}
              asset={submission.mediaAsset}
            />
          )}
        </section>

        {assignment.evaluationCriteria && (
          <section className="max-w-[66ch] space-y-1.5">
            <h3 className={H3}>Tiêu chí đánh giá</h3>
            <p className="whitespace-pre-line text-[15px] text-body">
              {assignment.evaluationCriteria}
            </p>
          </section>
        )}

        <details className="group">
          <summary className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 text-[14px] font-medium text-navy hover:underline">
            <CaretRight
              size={16}
              aria-hidden="true"
              className="transition-transform duration-150 group-open:rotate-90 motion-reduce:transition-none"
            />
            <span className="group-open:hidden">Xem đề bài</span>
            <span className="hidden group-open:inline">Ẩn đề bài</span>
          </summary>
          <div className="mt-3 border-l border-line-strong pl-5">
            <LessonNotes text={assignment.instructions} />
          </div>
        </details>

        {others.length > 0 && (
          <section className="space-y-3">
            <h3 className={H3}>Các lần nộp khác</h3>
            <ul className="space-y-3">
              {others.map((s) => (
                <li key={s.id} className="text-[14px]">
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted">
                    <span className="font-medium text-ink">
                      Lần {s.attemptNumber}
                    </span>
                    <span>{formatDateTime(s.submittedAt)}</span>
                    <StatusBadge status={s.status} />
                  </span>
                  {s.review?.comment && (
                    <p className="mt-1 max-w-[66ch] whitespace-pre-line text-[15px] text-body">
                      {s.review.comment}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {!waiting && review && (
          <section className="space-y-1.5 border-t border-line pt-6">
            <h3 className={H3}>Đánh giá</h3>
            {review.score != null && (
              <p className="text-[15px] font-semibold tabular-nums text-ink">
                {review.score}/{assignment.maxScore} điểm
              </p>
            )}
            <p className="max-w-[66ch] whitespace-pre-line text-[15px] text-body">
              {review.comment || 'Không có nhận xét.'}
            </p>
            <p className="text-[14px] text-muted">
              {review.reviewer.fullName} chấm lúc{' '}
              {formatDateTime(review.reviewedAt)}
            </p>
          </section>
        )}
      </div>

      {waiting && (
        <ReviewForm
          submission={submission}
          draft={draft}
          onDraft={onDraft}
          hasNext={hasNext}
          onSaved={onSaved}
        />
      )}
    </>
  );
}

function SubmittedLink({ url }: { url: string }) {
  // Learners type this by hand: only a real web address becomes a link
  if (!/^https?:\/\//i.test(url)) {
    return <p className="break-all text-[15px] text-body">{url}</p>;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-start gap-2 text-[15px] font-medium text-navy hover:underline"
    >
      <ArrowSquareOut
        size={18}
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      />
      <span className="break-all">{url}</span>
    </a>
  );
}

function SubmittedFile({ asset }: { asset: any }) {
  const { url, error, reload } = useSignedUrl(asset.id);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3">
        <span className="min-w-0 break-all text-[15px] text-ink">
          {asset.originalName}
        </span>
        {error ? (
          <button type="button" onClick={reload} className={btnSecondary}>
            Thử lại
          </button>
        ) : url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className={btnSecondary}
          >
            Mở tệp
          </a>
        ) : (
          <span className="text-[14px] text-muted">Đang lấy tệp</span>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[14px] text-danger">
          {error}
        </p>
      )}
      {url && asset.mimeType === 'application/pdf' && (
        <iframe
          src={url}
          title={`Tệp nộp: ${asset.originalName}`}
          className="hidden h-[70vh] min-h-[480px] w-full rounded-xl border border-line bg-white md:block"
        />
      )}
    </div>
  );
}

const DECISIONS = [
  {
    value: 'PASSED',
    label: 'Đạt',
    icon: <CheckCircle size={18} aria-hidden="true" />,
    on: 'border-success bg-success-soft text-success',
  },
  {
    value: 'NEEDS_REVISION',
    label: 'Cần chỉnh sửa',
    icon: <XCircle size={18} aria-hidden="true" />,
    on: 'border-danger bg-danger-soft text-danger',
  },
] as const;

function ReviewForm({
  submission,
  draft,
  onDraft,
  hasNext,
  onSaved,
}: {
  submission: any;
  draft?: SubmissionDraft;
  onDraft: (draft: SubmissionDraft | null) => void;
  hasNext: boolean;
  onSaved: (message: string) => void;
}) {
  const [form, setForm] = useState(draft ?? EMPTY_DRAFT);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const maxScore: number = submission.assignment.maxScore;

  function change(patch: Partial<SubmissionDraft>) {
    const next = { ...form, ...patch };
    setForm(next);
    const untouched =
      !next.decision && !next.score.trim() && !next.comment.trim();
    onDraft(untouched ? null : next);
  }

  const errors = {
    decision: form.decision ? '' : 'Chọn Đạt hoặc Cần chỉnh sửa.',
    score: form.score.trim() ? pointsError(form.score, maxScore) : '',
    comment:
      form.decision === 'NEEDS_REVISION' && !form.comment.trim()
        ? 'Ghi rõ điều cần sửa để học viên biết đường làm lại.'
        : '',
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const firstWrong = errors.decision
      ? 'review-PASSED'
      : errors.score
        ? 'review-score'
        : errors.comment
          ? 'review-comment'
          : '';
    if (firstWrong) {
      setChecked(true);
      document.getElementById(firstWrong)?.focus();
      return;
    }
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/assignments/submissions/${submission.id}/review`, {
        method: 'POST',
        body: JSON.stringify({
          decision: form.decision,
          score: parseNumber(form.score) ?? undefined,
          comment: form.comment.trim() || undefined,
        }),
      });
      onSaved(
        `Đã lưu đánh giá của ${submission.user.fullName}: ${form.decision === 'PASSED' ? 'đạt' : 'cần chỉnh sửa'}.`,
      );
    } catch (err: any) {
      setError(err?.message || 'Chưa lưu được đánh giá. Hãy thử lại.');
      setSaving(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={save}
      className={`border-t border-line ${formCls}`}
    >
      <div className="space-y-5 px-5 py-6 sm:px-6">
        <fieldset
          aria-describedby={
            checked && errors.decision ? 'review-decision-error' : undefined
          }
        >
          <legend className="mb-1.5 text-[14px] font-medium text-ink">
            Kết quả
          </legend>
          <div className="grid grid-cols-2 gap-3 sm:max-w-md">
            {DECISIONS.map((d) => (
              <label
                key={d.value}
                className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-3 text-[15px] font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-navy has-focus-visible:ring-offset-2 ${
                  form.decision === d.value
                    ? d.on
                    : 'border-line-strong text-body hover:bg-wash'
                }`}
              >
                <input
                  id={`review-${d.value}`}
                  type="radio"
                  name="decision"
                  checked={form.decision === d.value}
                  onChange={() => change({ decision: d.value })}
                  className="sr-only"
                />
                {d.icon}
                {d.label}
              </label>
            ))}
          </div>
          {checked && errors.decision && (
            <FieldError id="review-decision-error">
              {errors.decision}
            </FieldError>
          )}
        </fieldset>

        <div className="sm:max-w-[240px]">
          <label
            htmlFor="review-score"
            className="mb-1.5 block text-[14px] font-medium text-ink"
          >
            Điểm (tối đa {maxScore}, không bắt buộc)
          </label>
          <input
            id="review-score"
            inputMode="decimal"
            autoComplete="off"
            value={form.score}
            onChange={(e) => change({ score: e.target.value })}
            aria-invalid={checked && Boolean(errors.score)}
            aria-describedby={
              checked && errors.score ? 'review-score-error' : undefined
            }
            className={`${inputCls} tabular-nums`}
          />
          {checked && errors.score && (
            <FieldError id="review-score-error">{errors.score}</FieldError>
          )}
        </div>

        <div>
          <label
            htmlFor="review-comment"
            className="mb-1.5 block text-[14px] font-medium text-ink"
          >
            {form.decision === 'NEEDS_REVISION'
              ? 'Nhận xét'
              : 'Nhận xét (không bắt buộc)'}
          </label>
          <textarea
            id="review-comment"
            rows={4}
            value={form.comment}
            onChange={(e) => change({ comment: e.target.value })}
            aria-invalid={checked && Boolean(errors.comment)}
            aria-describedby={
              checked && errors.comment ? 'review-comment-error' : undefined
            }
            className={inputCls}
          />
          {checked && errors.comment && (
            <FieldError id="review-comment-error">{errors.comment}</FieldError>
          )}
        </div>
      </div>
      <SaveBar saving={saving} hasNext={hasNext} error={error}>
        Học viên nhận thông báo ngay khi bạn lưu.
      </SaveBar>
    </form>
  );
}
