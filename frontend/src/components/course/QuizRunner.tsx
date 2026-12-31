'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Clock } from '@phosphor-icons/react';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { apiFetch } from '@/lib/api';
import { LearnError } from './LearnArticle';
import { clearDraft, saveDraft, type QuizDraft } from './quiz-draft';

const questionDomId = (id: string) => `cau-${id}`;

function formatTime(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  return `${m}:${String(totalSeconds % 60).padStart(2, '0')}`;
}

/** Answering screen for one attempt. Mount with key={attempt.id}. */
export function QuizRunner({
  attempt,
  initialDraft,
  onSubmitted,
  onExit,
  leaveGuard,
}: {
  attempt: any;
  initialDraft: QuizDraft;
  onSubmitted: (result: any) => void;
  onExit: () => void;
  /** While mounted, the page asks this before opening another item. */
  leaveGuard: React.RefObject<(() => Promise<boolean>) | null>;
}) {
  const { confirm } = useConfirmDialog();
  const questions: any[] = attempt.quiz.questions;
  const [answers, setAnswers] = useState(initialDraft.answers);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  // ---- time limit ----
  const limitMinutes: number = attempt.quiz.timeLimitMinutes || 0;
  const deadline = limitMinutes
    ? initialDraft.startedAt + limitMinutes * 60_000
    : null;
  const secondsLeft = () =>
    deadline === null
      ? null
      : Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
  const [timeLeft, setTimeLeft] = useState<number | null>(secondsLeft);
  // Opened after the time already ran out: let the learner press submit instead of handing in
  // an attempt they have not seen.
  const autoSubmitArmed = useRef(timeLeft !== null && timeLeft > 0);

  useEffect(() => {
    if (deadline === null) return;
    const timer = setInterval(() => setTimeLeft(secondsLeft()), 1000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);

  // ---- draft ----
  useEffect(() => {
    saveDraft(attempt.id, { startedAt: initialDraft.startedAt, answers });
  }, [attempt.id, initialDraft.startedAt, answers]);

  const isAnswered = (q: any) =>
    (answers[q.id]?.selectedOptionIds.length ?? 0) > 0 ||
    Boolean(answers[q.id]?.essayText.trim());
  const unanswered = questions
    .map((q, i) => ({ q, number: i + 1 }))
    .filter(({ q }) => !isAnswered(q));
  const answeredCount = questions.length - unanswered.length;

  const update = (
    questionId: string,
    change: Partial<{ selectedOptionIds: string[]; essayText: string }>,
  ) =>
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        ...(prev[questionId] || { selectedOptionIds: [], essayText: '' }),
        ...change,
      },
    }));

  const toggleOption = (q: any, optionId: string) => {
    if (q.type !== 'MULTIPLE_CHOICE') {
      update(q.id, { selectedOptionIds: [optionId] });
      return;
    }
    const selected = answers[q.id]?.selectedOptionIds || [];
    update(q.id, {
      selectedOptionIds: selected.includes(optionId)
        ? selected.filter((x) => x !== optionId)
        : [...selected, optionId],
    });
  };

  const jumpTo = (questionId: string) => {
    const el = document.getElementById(questionDomId(questionId));
    el?.scrollIntoView({ block: 'start' });
    el?.focus({ preventScroll: true });
  };

  // ---- submit ----
  const send = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const result = await apiFetch<any>(
        `/quizzes/attempts/${attempt.id}/submit`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers: questions.map((q) => ({
              questionId: q.id,
              selectedOptionIds: answers[q.id]?.selectedOptionIds || [],
              essayText: answers[q.id]?.essayText || '',
            })),
          }),
        },
      );
      clearDraft(attempt.id);
      onSubmitted(result);
    } catch (err: any) {
      submittingRef.current = false;
      setSubmitting(false);
      setError(
        `${err.message || 'Chưa nộp được bài.'} Câu trả lời vẫn được giữ, hãy bấm nộp lại.`,
      );
    }
  };

  const submit = async () => {
    if (unanswered.length > 0) {
      const ok = await confirm({
        title: `Còn ${unanswered.length} câu chưa trả lời`,
        message: `Câu ${unanswered.map((u) => u.number).join(', ')}. Câu bỏ trống không được tính điểm.`,
        confirmLabel: 'Vẫn nộp bài',
        cancelLabel: 'Làm tiếp',
      });
      if (!ok) {
        jumpTo(unanswered[0].q.id);
        return;
      }
    }
    await send();
  };

  // The server allows a short grace period after 0:00, then grades the attempt as empty.
  useEffect(() => {
    if (timeLeft !== 0 || !autoSubmitArmed.current) return;
    autoSubmitArmed.current = false;
    send();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  // ---- leaving ----
  const confirmLeave = () =>
    deadline === null
      ? Promise.resolve(true)
      : confirm({
          title: 'Tạm thoát bài kiểm tra?',
          message:
            'Câu trả lời được giữ trên trình duyệt này. Đồng hồ vẫn chạy: nếu hết giờ khi bạn chưa quay lại, lượt này được chấm như chưa trả lời câu nào.',
          confirmLabel: 'Tạm thoát',
          cancelLabel: 'Làm tiếp',
        });

  useEffect(() => {
    leaveGuard.current = confirmLeave;
    return () => {
      leaveGuard.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deadline]);

  const lowTime = timeLeft !== null && timeLeft <= 60;

  return (
    <>
      <div className="mx-auto w-full max-w-[760px] flex-1 px-4 pb-14 sm:px-6">
        <div className="sticky top-16 z-10 -mx-4 border-b border-line bg-white px-4 py-3 sm:-mx-6 sm:px-6 lg:top-[121px]">
          <div className="flex items-center justify-between gap-4">
            <h1
              id="learn-title"
              tabIndex={-1}
              className="min-w-0 truncate text-[16px] font-semibold outline-none"
            >
              {attempt.quiz.title}
            </h1>
            {timeLeft !== null && (
              <span
                role="timer"
                aria-label="Thời gian còn lại"
                className={`inline-flex shrink-0 items-center gap-1.5 text-[18px] font-semibold tabular-nums ${lowTime ? 'text-danger' : 'text-ink'}`}
              >
                <Clock size={20} aria-hidden="true" />
                {formatTime(timeLeft)}
              </span>
            )}
          </div>
          {questions.length > 1 && (
            <nav aria-label="Chuyển tới câu hỏi" className="mt-3">
              <ol className="-mx-1 flex gap-1.5 overflow-x-auto px-1 py-1 sm:flex-wrap">
                {questions.map((q, i) => {
                  const answered = isAnswered(q);
                  return (
                    <li key={q.id}>
                      <button
                        type="button"
                        onClick={() => jumpTo(q.id)}
                        aria-label={`Câu ${i + 1}, ${answered ? 'đã trả lời' : 'chưa trả lời'}`}
                        className={`h-9 w-9 rounded-lg border text-[14px] font-medium tabular-nums transition-colors ${
                          answered
                            ? 'border-ink bg-ink text-white hover:bg-navy'
                            : 'border-line-strong bg-white text-ink hover:border-navy'
                        }`}
                      >
                        {i + 1}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          )}
        </div>

        {(error || (timeLeft === 0 && !submitting)) && (
          <div className="pt-6">
            <LearnError>
              {error || 'Đã hết giờ. Bấm Nộp bài ngay để không mất lượt này.'}
            </LearnError>
          </div>
        )}

        <div className="divide-y divide-line">
          {questions.map((q, i) => {
            const isMulti = q.type === 'MULTIPLE_CHOICE';
            const current = answers[q.id];
            return (
              <div
                key={q.id}
                id={questionDomId(q.id)}
                tabIndex={-1}
                role="group"
                aria-labelledby={`${questionDomId(q.id)}-text`}
                className="scroll-mt-44 py-8 outline-none lg:scroll-mt-60"
              >
                <p className="flex items-baseline justify-between gap-4 text-[14px] text-muted">
                  <span>
                    Câu {i + 1}/{questions.length}
                  </span>
                  <span className="shrink-0">{q.points} điểm</span>
                </p>
                <p
                  id={`${questionDomId(q.id)}-text`}
                  className="mt-1.5 whitespace-pre-line text-[18px] font-semibold leading-[1.5] text-ink"
                >
                  {q.content}
                </p>
                {isMulti && (
                  <p className="mt-1.5 text-[15px] text-muted">
                    Có thể chọn nhiều đáp án.
                  </p>
                )}

                {q.type === 'ESSAY' ? (
                  <textarea
                    rows={6}
                    aria-label={`Câu trả lời cho câu ${i + 1}`}
                    value={current?.essayText || ''}
                    onChange={(e) =>
                      update(q.id, { essayText: e.target.value })
                    }
                    className="mt-4 w-full border border-line-strong bg-white p-4 text-[16px] leading-[1.6]"
                  />
                ) : (
                  <div className="mt-4 space-y-2">
                    {q.options.map((opt: any) => {
                      const checked = Boolean(
                        current?.selectedOptionIds.includes(opt.id),
                      );
                      return (
                        <label
                          key={opt.id}
                          className={`flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 text-[16px] leading-[1.5] transition-colors has-focus-visible:ring-2 has-focus-visible:ring-amber-deep ${
                            checked
                              ? 'border-navy bg-gold-soft text-ink'
                              : 'border-line-strong bg-white hover:border-navy'
                          }`}
                        >
                          <input
                            type={isMulti ? 'checkbox' : 'radio'}
                            name={`q-${q.id}`}
                            checked={checked}
                            onChange={() => toggleOption(q, opt.id)}
                            className="mt-[3px] h-[18px] w-[18px] shrink-0 outline-none"
                          />
                          <span className="min-w-0">{opt.content}</span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <footer className="sticky bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]">
        <div className="mx-auto flex h-[68px] max-w-[760px] items-center justify-between gap-3 px-4 sm:px-6">
          <button
            type="button"
            disabled={submitting}
            onClick={async () => {
              if (await confirmLeave()) onExit();
            }}
            className="btn-secondary h-11 whitespace-nowrap px-5 text-[15px]"
          >
            Tạm thoát
          </button>
          <span className="text-center text-[14px] text-muted" role="status">
            Đã trả lời {answeredCount}/{questions.length}
          </span>
          <button
            type="button"
            disabled={submitting}
            onClick={submit}
            className="btn-primary h-11 whitespace-nowrap px-6 text-[15px]"
          >
            {submitting ? 'Đang nộp' : 'Nộp bài'}
          </button>
        </div>
      </footer>
    </>
  );
}
