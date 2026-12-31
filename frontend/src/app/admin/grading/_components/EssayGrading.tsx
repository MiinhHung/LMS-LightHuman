'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { LoadError } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { parseNumber } from '@/lib/numbers';
import { FieldError, formCls, inputCls } from '../../_components/ui';
import {
  DetailHeader,
  DetailSkeleton,
  resultStatus,
  SaveBar,
} from './GradingParts';
import {
  formatDateTime,
  pointsError,
  quizResult,
  type QuestionDraft,
} from './grading';

export type EssayDraft = Record<string, QuestionDraft>;

/**
 * One quiz attempt with its essay answers. Mount with key={attemptId}.
 * The lists do not carry the answers, so they are loaded here.
 */
export function EssayGrading({
  attemptId,
  draft,
  onDraft,
  hasNext,
  onSaved,
}: {
  attemptId: string;
  draft?: EssayDraft;
  /** keeps unfinished points while another attempt is open; null when nothing was typed */
  onDraft: (draft: EssayDraft | null) => void;
  hasNext: boolean;
  onSaved: (message: string) => void;
}) {
  const [attempt, setAttempt] = useState<any>(null);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setAttempt(await apiFetch(`/quizzes/attempts/${attemptId}`));
    } catch (e: any) {
      setLoadError(e?.message || 'Kiểm tra kết nối rồi thử lại.');
    }
  }, [attemptId]);

  useEffect(() => {
    load();
  }, [load]);

  if (loadError) return <LoadError message={loadError} onRetry={load} />;
  if (!attempt) return <DetailSkeleton />;

  const answers = new Map<string, any>(
    attempt.answers.map((a: any) => [a.questionId, a]),
  );
  const questions = attempt.quiz.questions.map((q: any, i: number) => ({
    ...q,
    number: i + 1,
    answer: answers.get(q.id),
  }));
  const essays = questions.filter((q: any) => q.type === 'ESSAY' && q.answer);
  const choices = questions.filter((q: any) => q.type !== 'ESSAY');
  const sum = (list: any[], pick: (q: any) => number) =>
    list.reduce((total, q) => total + pick(q), 0);
  const choicePoints = sum(choices, (q) => q.answer?.pointsAwarded ?? 0);
  const waiting = attempt.status === 'PENDING_REVIEW';

  const header = (
    <DetailHeader
      learner={attempt.user.fullName}
      title={attempt.quiz.title}
      facts={
        <>
          {attempt.quiz.module?.course && (
            <span>{attempt.quiz.module.course.title}</span>
          )}
          <span>Lần làm thứ {attempt.attemptNumber}</span>
          {attempt.submittedAt && (
            <span>Nộp {formatDateTime(attempt.submittedAt)}</span>
          )}
        </>
      }
      aside={
        waiting ? undefined : (
          <span className="flex items-center gap-3 text-[15px] font-semibold tabular-nums text-ink">
            {attempt.percentage ?? 0}%
            <StatusBadge status={resultStatus(attempt.passed, 'essays')} />
          </span>
        )
      }
    />
  );
  const choiceSummary = choices.length > 0 && (
    <p className="px-5 pt-5 text-[14px] text-muted sm:px-6">
      Phần trắc nghiệm đã chấm tự động: {choicePoints}/
      {sum(choices, (q) => q.points)} điểm.
    </p>
  );

  if (!waiting) {
    return (
      <>
        {header}
        {choiceSummary}
        <ol className="divide-y divide-line px-5 sm:px-6">
          {essays.map((q: any) => (
            <li key={q.id} className="space-y-4 py-6">
              <Answer question={q} />
              <p className="text-[15px] font-semibold tabular-nums text-ink">
                {q.answer.pointsAwarded ?? 0}/{q.points} điểm
              </p>
              {q.answer.graderComment && (
                <p className="whitespace-pre-line text-[15px] text-body">
                  {q.answer.graderComment}
                </p>
              )}
            </li>
          ))}
        </ol>
      </>
    );
  }

  return (
    <>
      {header}
      {choiceSummary}
      <EssayForm
        attempt={attempt}
        essays={essays}
        choicePoints={choicePoints}
        draft={draft}
        onDraft={onDraft}
        hasNext={hasNext}
        onSaved={onSaved}
      />
    </>
  );
}

/** The question, what the learner wrote, and the author's hint for grading. */
function Answer({ question }: { question: any }) {
  return (
    <>
      <div>
        <p className="text-[14px] text-muted">Câu {question.number}</p>
        <h3 className="mt-1 max-w-[66ch] whitespace-pre-line text-[16px] font-semibold leading-[1.5] text-ink">
          {question.content}
        </h3>
      </div>
      <div className="rounded-xl bg-paper px-5 py-4">
        <p className="text-[14px] font-medium text-muted">Bài làm</p>
        <p
          className={`mt-1 max-w-[66ch] whitespace-pre-wrap break-words text-[16px] leading-[1.65] ${
            question.answer.essayText ? 'text-body' : 'text-muted'
          }`}
        >
          {question.answer.essayText || 'Học viên để trống câu này.'}
        </p>
      </div>
      {question.explanation && (
        <div className="max-w-[66ch] text-[15px]">
          <p className="font-medium text-ink">Gợi ý đáp án</p>
          <p className="mt-1 whitespace-pre-line text-body">
            {question.explanation}
          </p>
        </div>
      )}
    </>
  );
}

/** How a question starts out: an empty answer can only be worth nothing. */
function startingGrade(question: any): QuestionDraft {
  return { points: question.answer.essayText ? '' : '0', comment: '' };
}

function EssayForm({
  attempt,
  essays,
  choicePoints,
  draft,
  onDraft,
  hasNext,
  onSaved,
}: {
  attempt: any;
  essays: any[];
  choicePoints: number;
  draft?: EssayDraft;
  onDraft: (draft: EssayDraft | null) => void;
  hasNext: boolean;
  onSaved: (message: string) => void;
}) {
  const [grades, setGrades] = useState<EssayDraft>(
    () =>
      draft ?? Object.fromEntries(essays.map((q) => [q.id, startingGrade(q)])),
  );
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  function change(questionId: string, patch: Partial<QuestionDraft>) {
    const next = {
      ...grades,
      [questionId]: { ...grades[questionId], ...patch },
    };
    setGrades(next);
    const untouched = essays.every(
      (q) =>
        next[q.id].points.trim() === startingGrade(q).points &&
        !next[q.id].comment.trim(),
    );
    onDraft(untouched ? null : next);
  }

  const invalid = essays.filter((q) =>
    pointsError(grades[q.id].points, q.points),
  );
  const total = essays.reduce(
    (points, q) => points + (parseNumber(grades[q.id].points) ?? 0),
    choicePoints,
  );
  const result = quizResult(total, attempt.maxScore, attempt.quiz.passingScore);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (invalid.length > 0) {
      setChecked(true);
      document.getElementById(`points-${invalid[0].id}`)?.focus();
      return;
    }
    setSaving(true);
    setError('');
    try {
      await apiFetch(`/quizzes/attempts/${attempt.id}/grade-essay`, {
        method: 'POST',
        body: JSON.stringify({
          grades: essays.map((q) => ({
            questionId: q.id,
            pointsAwarded: parseNumber(grades[q.id].points),
            graderComment: grades[q.id].comment.trim() || undefined,
          })),
        }),
      });
      onSaved(
        `Đã lưu điểm của ${attempt.user.fullName}: ${result.percentage}%, ${result.passed ? 'đạt' : 'chưa đạt'}.`,
      );
    } catch (err: any) {
      setError(err?.message || 'Chưa lưu được điểm. Hãy thử lại.');
      setSaving(false);
    }
  }

  return (
    <form noValidate onSubmit={save} className={formCls}>
      <ol className="divide-y divide-line px-5 sm:px-6">
        {essays.map((q) => {
          const fieldError =
            checked && pointsError(grades[q.id].points, q.points);
          return (
            <li key={q.id} className="space-y-4 py-6">
              <Answer question={q} />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[140px_minmax(0,1fr)]">
                <div>
                  <label
                    htmlFor={`points-${q.id}`}
                    className="mb-1.5 block text-[14px] font-medium text-ink"
                  >
                    Điểm (tối đa {q.points})
                  </label>
                  <input
                    id={`points-${q.id}`}
                    inputMode="decimal"
                    autoComplete="off"
                    value={grades[q.id].points}
                    onChange={(e) => change(q.id, { points: e.target.value })}
                    aria-invalid={Boolean(fieldError)}
                    aria-describedby={
                      fieldError ? `points-error-${q.id}` : undefined
                    }
                    className={`${inputCls} tabular-nums`}
                  />
                  {fieldError && (
                    <FieldError id={`points-error-${q.id}`}>
                      {fieldError}
                    </FieldError>
                  )}
                </div>
                <div>
                  <label
                    htmlFor={`comment-${q.id}`}
                    className="mb-1.5 block text-[14px] font-medium text-ink"
                  >
                    Nhận xét (không bắt buộc)
                  </label>
                  <textarea
                    id={`comment-${q.id}`}
                    rows={2}
                    value={grades[q.id].comment}
                    onChange={(e) => change(q.id, { comment: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>
            </li>
          );
        })}
      </ol>
      <SaveBar saving={saving} hasNext={hasNext} error={error}>
        {invalid.length > 0 ? (
          `Còn ${invalid.length} câu chưa có điểm hợp lệ`
        ) : (
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
            <span className="text-[15px] font-semibold text-ink">
              {total}/{attempt.maxScore} điểm, {result.percentage}%
            </span>
            <StatusBadge status={resultStatus(result.passed, 'essays')} />
            <span>Cần đạt {attempt.quiz.passingScore}%</span>
          </span>
        )}
      </SaveBar>
    </form>
  );
}
