'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle, WarningCircle, XCircle } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';

const LIST_LINK = { href: '/quizzes', label: 'Bài kiểm tra' };

function attemptStatus(attempt: any): string {
  if (attempt.status === 'PENDING_REVIEW') return 'PENDING_REVIEW';
  if (attempt.status === 'IN_PROGRESS') return 'IN_PROGRESS';
  return attempt.passed ? 'PASSED' : 'FAILED';
}

/** One option of a reviewed question. Colour appears only when the server reveals answers. */
function OptionRow({
  option,
  chosen,
  revealed,
}: {
  option: any;
  chosen: boolean;
  revealed: boolean;
}) {
  const right = revealed && option.isCorrect;
  const wrong = revealed && chosen && !option.isCorrect;
  const tone = right
    ? 'border-success-line bg-success-soft'
    : wrong
      ? 'border-danger-line bg-danger-soft'
      : chosen
        ? 'border-navy bg-white'
        : 'border-line bg-white';
  const note = right
    ? chosen
      ? 'Bạn chọn đúng'
      : 'Đáp án đúng'
    : chosen
      ? 'Bạn chọn'
      : '';
  return (
    <li
      className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 rounded-xl border px-4 py-3 text-[16px] ${tone}`}
    >
      <span className="min-w-0">{option.content}</span>
      {note && (
        <span className="shrink-0 text-[14px] font-medium text-muted">
          {note}
        </span>
      )}
    </li>
  );
}

export default function AttemptDetailPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [attempt, setAttempt] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch(`/quizzes/attempts/${attemptId}`)
      .then(setAttempt)
      .catch((err: any) => setError(err.message || ''))
      .finally(() => setLoading(false));
  }, [attemptId]);

  if (loading) {
    return (
      <AppShell>
        <div role="status" aria-label="Đang tải kết quả" className="space-y-4">
          <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-subtle" />
          <div className="h-64 animate-pulse rounded-2xl bg-subtle" />
        </div>
      </AppShell>
    );
  }

  if (!attempt) {
    return (
      <AppShell>
        <PageHeader title="Kết quả bài làm" back={LIST_LINK} />
        <Panel>
          <EmptyState
            icon={<WarningCircle size={20} />}
            title={error || 'Không tìm thấy kết quả bài làm'}
            description="Bài làm có thể đã bị xóa hoặc bạn không có quyền xem."
            action={
              <Link
                href="/quizzes"
                className="btn-secondary px-5 py-2 text-[15px]"
              >
                Về danh sách bài kiểm tra
              </Link>
            }
          />
        </Panel>
      </AppShell>
    );
  }

  const answerMap = new Map<string, any>(
    (attempt.answers || []).map((a: any) => [a.questionId, a]),
  );
  const questions: any[] = attempt.quiz.questions;
  const countBy = (value: boolean) =>
    questions.filter((q) => answerMap.get(q.id)?.isCorrect === value).length;
  const course = attempt.quiz.module?.course;
  const back = course
    ? {
        href: `/courses/${course.id}?quizId=${attempt.quizId}`,
        label: 'Về bài kiểm tra trong khóa học',
      }
    : LIST_LINK;
  const waiting = attempt.status === 'PENDING_REVIEW';

  return (
    <AppShell>
      <PageHeader
        back={back}
        title={attempt.quiz.title}
        description={
          attempt.submittedAt
            ? `Lần làm thứ ${attempt.attemptNumber}, nộp lúc ${new Date(
                attempt.submittedAt,
              ).toLocaleString('vi-VN', {
                dateStyle: 'short',
                timeStyle: 'short',
              })}`
            : `Lần làm thứ ${attempt.attemptNumber}, chưa nộp`
        }
        actions={<StatusBadge status={attemptStatus(attempt)} />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="self-start lg:sticky lg:top-24 lg:order-2 lg:col-span-4">
          <Panel>
            <p className="text-[14px] text-muted">
              {waiting ? 'Điểm phần trắc nghiệm' : 'Kết quả'}
            </p>
            <p className="mt-1 text-[40px] font-semibold leading-none tabular-nums text-ink">
              {attempt.percentage ?? 0}%
            </p>
            <dl className="mt-5 space-y-2 border-t border-line pt-4 text-[15px]">
              {[
                ['Điểm', `${attempt.score ?? 0}/${attempt.maxScore}`],
                ['Cần đạt', `${attempt.quiz.passingScore}%`],
                // The server leaves right and wrong out while answers are hidden
                ...(attempt.canRevealAnswers
                  ? [
                      ['Câu đúng', countBy(true)],
                      ['Câu sai', countBy(false)],
                    ]
                  : []),
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-medium tabular-nums text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            {waiting && (
              <p className="mt-4 text-[14px] text-muted">
                Câu tự luận đang chờ Mentor chấm, điểm sẽ thay đổi.
              </p>
            )}
          </Panel>
        </aside>

        <section
          aria-label="Chi tiết từng câu"
          className="divide-y divide-line rounded-2xl border border-line bg-white px-5 sm:px-8 lg:col-span-8"
        >
          {questions.map((q: any, idx: number) => {
            const ans = answerMap.get(q.id);
            return (
              <article key={q.id} className="py-7">
                <div className="flex items-center justify-between gap-3 text-[14px] text-muted">
                  <span>
                    Câu {idx + 1}/{questions.length}
                  </span>
                  {/* An essay earns part of the points, so right or wrong says too little */}
                  {q.type === 'ESSAY' && ans?.pointsAwarded != null && (
                    <span className="shrink-0 font-medium tabular-nums text-ink">
                      {ans.pointsAwarded}/{q.points} điểm
                    </span>
                  )}
                  {q.type !== 'ESSAY' && ans?.isCorrect === true && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-success">
                      <CheckCircle size={18} weight="fill" aria-hidden="true" />
                      Đúng, {ans.pointsAwarded} điểm
                    </span>
                  )}
                  {q.type !== 'ESSAY' && ans?.isCorrect === false && (
                    <span className="inline-flex shrink-0 items-center gap-1.5 font-medium text-danger">
                      <XCircle size={18} weight="fill" aria-hidden="true" />
                      Sai, 0 điểm
                    </span>
                  )}
                </div>
                <h2 className="mt-1.5 max-w-[66ch] whitespace-pre-line text-[18px] font-semibold leading-[1.5]">
                  {q.content}
                </h2>

                {q.type === 'ESSAY' ? (
                  <div className="mt-4 space-y-4 text-[16px] leading-[1.65]">
                    <div className="rounded-xl bg-paper px-5 py-4">
                      <p className="text-[15px] font-semibold text-ink">
                        Bài làm của bạn
                      </p>
                      <p className="mt-1 whitespace-pre-wrap">
                        {ans?.essayText || 'Bạn để trống câu này.'}
                      </p>
                    </div>
                    {ans?.graderComment && (
                      <div className="rounded-xl border border-line-strong px-5 py-4">
                        <p className="text-[15px] font-semibold text-ink">
                          Nhận xét của Mentor
                        </p>
                        <p className="mt-1 whitespace-pre-line">
                          {ans.graderComment}
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <ul className="mt-4 space-y-2">
                    {q.options.map((opt: any) => (
                      <OptionRow
                        key={opt.id}
                        option={opt}
                        chosen={Boolean(
                          ans?.selectedOptionIds?.includes(opt.id),
                        )}
                        revealed={attempt.canRevealAnswers}
                      />
                    ))}
                  </ul>
                )}

                {attempt.canRevealAnswers && q.explanation && (
                  <div className="mt-4 rounded-xl bg-paper px-5 py-4 text-[16px] leading-[1.65]">
                    <p className="text-[15px] font-semibold text-ink">
                      Giải thích
                    </p>
                    <p className="mt-1">{q.explanation}</p>
                  </div>
                )}
              </article>
            );
          })}
        </section>
      </div>
    </AppShell>
  );
}
