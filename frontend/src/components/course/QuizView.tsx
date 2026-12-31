'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import {
  isLessonDone,
  type OutlineItem,
  type OutlineModule,
} from './course-outline';
import { LearnArticle, LearnError } from './LearnArticle';
import { LearnFooter, type LearnNav } from './LearnFooter';
import { loadDraft, type QuizDraft } from './quiz-draft';
import { QuizRunner } from './QuizRunner';

function attemptStatus(a: any): string {
  if (a.status === 'PENDING_REVIEW') return 'PENDING_REVIEW';
  return a.passed ? 'PASSED' : 'FAILED';
}

/** What just happened, in words, right after submitting. */
function ResultSummary({ result, quiz }: { result: any; quiz: any }) {
  const waiting = result.status === 'PENDING_REVIEW';
  return (
    <section
      role="status"
      className={`rounded-xl px-5 py-5 sm:px-6 ${
        waiting
          ? 'bg-paper'
          : result.passed
            ? 'bg-success-soft'
            : 'bg-danger-soft'
      }`}
    >
      <h2 className="type-display text-[22px] leading-snug">
        {waiting
          ? 'Đã nộp, chờ Mentor chấm câu tự luận'
          : result.passed
            ? `Bạn đạt ${result.percentage}%`
            : `Bạn được ${result.percentage ?? 0}%, cần ${quiz.passingScore}% để đạt`}
      </h2>
      <p className="mt-1.5 text-[16px]">
        {waiting
          ? 'Kết quả sẽ có trong mục thông báo sau khi được chấm.'
          : result.passed
            ? 'Bài kiểm tra này đã hoàn thành.'
            : result.canRevealAnswers
              ? 'Xem lại bài học và những câu trả lời sai trước khi làm lại.'
              : 'Xem lại bài học trước khi làm lại.'}
      </p>
      {result.timedOut && (
        <p className="mt-1.5 text-[16px]">
          Lượt làm trước đã quá giờ nên được nộp tự động, không tính câu trả
          lời.
        </p>
      )}
      <Link
        href={`/quizzes/attempts/${result.id}`}
        className="mt-3 inline-block text-[15px] font-medium text-navy underline underline-offset-4"
      >
        Xem chi tiết bài làm
      </Link>
    </section>
  );
}

/** Quiz inside the course player: conditions, start or resume, result, past attempts. */
export function QuizView({
  quiz,
  module,
  nav,
  reload,
  mustFinishLessons,
  leaveGuard,
}: {
  quiz: any;
  module: OutlineModule;
  nav: LearnNav;
  reload: () => Promise<unknown>;
  /** staff can open a quiz without finishing the lessons first */
  mustFinishLessons: boolean;
  leaveGuard: React.RefObject<(() => Promise<boolean>) | null>;
}) {
  const [running, setRunning] = useState<{
    attempt: any;
    draft: QuizDraft;
  } | null>(null);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');
  const [starting, setStarting] = useState(false);

  const attempts: any[] = quiz.attempts || [];
  const openAttempt = attempts.find((a) => a.status === 'IN_PROGRESS');
  const finished = attempts.filter((a) => a.status !== 'IN_PROGRESS');
  const passed = attempts.some((a) => a.passed === true);
  const allowed =
    quiz.maxAttempts +
    Math.max(0, ...attempts.map((a) => a.extraAttemptsGranted || 0));
  const attemptsLeft = Math.max(0, allowed - attempts.length);
  const missing: OutlineItem[] =
    mustFinishLessons && module.data.requireLessonsBeforeQuiz
      ? module.items.filter(
          (i) =>
            i.kind === 'lesson' && i.data.isMandatory && !isLessonDone(i.data),
        )
      : [];

  const start = async () => {
    setStarting(true);
    setError('');
    try {
      const attempt = await apiFetch<any>(`/quizzes/${quiz.id}/start`, {
        method: 'POST',
      });
      // The open attempt had run out of time, so the server handed it in instead
      if (attempt.status !== 'IN_PROGRESS') {
        setResult({ ...attempt, timedOut: true });
        window.scrollTo(0, 0);
        reload().catch(() => {});
        return;
      }
      const isResumed = attempts.some((a) => a.id === attempt.id);
      setResult(null);
      setRunning({
        attempt,
        draft: loadDraft(attempt.id) ?? {
          startedAt: isResumed
            ? new Date(attempt.startedAt).getTime()
            : Date.now(),
          answers: {},
        },
      });
      window.scrollTo(0, 0);
    } catch (err: any) {
      setError(err.message || 'Chưa mở được bài kiểm tra. Hãy thử lại.');
    } finally {
      setStarting(false);
    }
  };

  if (running) {
    return (
      <QuizRunner
        key={running.attempt.id}
        attempt={running.attempt}
        initialDraft={running.draft}
        leaveGuard={leaveGuard}
        onExit={() => {
          setRunning(null);
          reload().catch(() => {});
        }}
        onSubmitted={(res) => {
          setResult(res);
          setRunning(null);
          window.scrollTo(0, 0);
          reload().catch(() => {});
        }}
      />
    );
  }

  const canStart = missing.length === 0 && (attemptsLeft > 0 || openAttempt);
  const startLabel = openAttempt
    ? 'Làm tiếp bài đang dở'
    : finished.length > 0
      ? 'Làm lại'
      : 'Bắt đầu làm bài';

  const facts = [
    { label: 'Số câu hỏi', value: quiz._count?.questions || 0 },
    { label: 'Điểm cần đạt', value: `${quiz.passingScore}%` },
    {
      label: 'Thời gian',
      value: quiz.timeLimitMinutes
        ? `${quiz.timeLimitMinutes} phút`
        : 'Không giới hạn',
    },
    { label: 'Lượt còn lại', value: `${attemptsLeft}/${allowed}` },
  ];

  return (
    <>
      <LearnArticle
        title={quiz.title}
        facts={
          <span>
            {passed
              ? 'Bạn đã đạt bài kiểm tra này'
              : quiz.isMandatory
                ? 'Bài kiểm tra bắt buộc'
                : 'Bài kiểm tra, không bắt buộc'}
          </span>
        }
      >
        {error && <LearnError>{error}</LearnError>}

        <div className="space-y-8">
          {result && <ResultSummary result={result} quiz={quiz} />}

          {quiz.description && (
            <p className="max-w-[66ch] text-[17px] leading-[1.7]">
              {quiz.description}
            </p>
          )}

          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-5 sm:grid-cols-4">
            {facts.map((f) => (
              <div key={f.label}>
                <dt className="text-[14px] text-muted">{f.label}</dt>
                <dd className="mt-0.5 text-[18px] font-semibold tabular-nums text-ink">
                  {f.value}
                </dd>
              </div>
            ))}
          </dl>

          {missing.length > 0 ? (
            <section>
              <h2 className="text-[17px] font-semibold">
                Học xong các bài sau để mở bài kiểm tra
              </h2>
              <ul className="mt-3 divide-y divide-line rounded-xl border border-line">
                {missing.map((i) => (
                  <li
                    key={i.id}
                    className="flex items-center justify-between gap-4 px-4 py-3"
                  >
                    <span className="min-w-0 text-[15px]">{i.title}</span>
                    <button
                      type="button"
                      onClick={() => nav.go(i)}
                      className="btn-secondary h-10 shrink-0 px-4 text-[14px]"
                    >
                      Học bài
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : canStart ? (
            <div className="space-y-3">
              <button
                type="button"
                disabled={starting}
                onClick={start}
                className={`${passed ? 'btn-secondary' : 'btn-primary'} h-12 px-7 text-[16px]`}
              >
                {starting ? 'Đang mở bài' : startLabel}
              </button>
              {quiz.timeLimitMinutes && !openAttempt && (
                <p className="text-[15px] text-muted">
                  Đồng hồ chạy ngay khi bạn bắt đầu và bài tự nộp khi hết giờ.
                </p>
              )}
            </div>
          ) : (
            !passed && (
              <p className="text-[16px]">
                Bạn đã dùng hết {allowed} lượt. Hãy nhắn Mentor hoặc HR để được
                cấp thêm lượt.
              </p>
            )
          )}

          {finished.length > 0 && (
            <section>
              <h2 className="text-[17px] font-semibold">Các lần đã làm</h2>
              <ul className="mt-3 divide-y divide-line border-y border-line">
                {finished.map((a) => (
                  <li
                    key={a.id}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-[15px]"
                  >
                    <span className="font-medium text-ink">
                      Lần {a.attemptNumber}
                    </span>
                    {a.submittedAt && (
                      <span className="text-[14px] text-muted">
                        {new Date(a.submittedAt).toLocaleString('vi-VN', {
                          dateStyle: 'short',
                          timeStyle: 'short',
                        })}
                      </span>
                    )}
                    <span className="ml-auto flex items-center gap-3">
                      {a.status !== 'PENDING_REVIEW' &&
                        a.percentage !== null && (
                          <span className="font-semibold tabular-nums text-ink">
                            {a.percentage}%
                          </span>
                        )}
                      <StatusBadge status={attemptStatus(a)} />
                      <Link
                        href={`/quizzes/attempts/${a.id}`}
                        className="font-medium text-navy underline-offset-4 hover:underline"
                      >
                        Xem bài làm
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </LearnArticle>

      <LearnFooter nav={nav} nextIsPrimary={passed}>
        {nav.next?.locked && 'Đạt bài này để mở phần tiếp theo'}
      </LearnFooter>
    </>
  );
}
