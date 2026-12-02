'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle, WarningCircle, XCircle } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';

export default function AttemptDetailPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const [attempt, setAttempt] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/quizzes/attempts/${attemptId}`)
      .then(setAttempt)
      .finally(() => setLoading(false));
  }, [attemptId]);

  const back = { href: '/quizzes', label: 'Bài kiểm tra' };

  if (loading) {
    return (
      <AppShell>
        <div className="space-y-4">
          <div className="h-16 w-2/3 animate-pulse rounded-2xl bg-subtle" />
          <div className="h-64 animate-pulse rounded-2xl bg-subtle" />
        </div>
      </AppShell>
    );
  }

  if (!attempt) {
    return (
      <AppShell>
        <PageHeader title="Kết quả bài làm" back={back} />
        <Panel>
          <EmptyState
            icon={<WarningCircle size={20} />}
            title="Không tìm thấy kết quả bài làm"
            description="Bài làm có thể đã bị xóa hoặc bạn không có quyền xem."
            action={
              <Link href="/quizzes" className="btn-secondary px-4 py-2 text-sm">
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
  const correct = questions.filter(
    (q) => answerMap.get(q.id)?.isCorrect === true,
  ).length;
  const wrong = questions.filter(
    (q) => answerMap.get(q.id)?.isCorrect === false,
  ).length;
  const status =
    attempt.status === 'PENDING_REVIEW'
      ? 'PENDING_REVIEW'
      : attempt.passed
        ? 'PASSED'
        : 'FAILED';

  return (
    <AppShell>
      <PageHeader
        back={back}
        title={attempt.quiz.title}
        description={
          <>
            Lần làm thứ{' '}
            <span className="font-mono">{attempt.attemptNumber}</span> · Nộp lúc{' '}
            {attempt.submittedAt
              ? new Date(attempt.submittedAt).toLocaleString('vi-VN')
              : 'chưa nộp'}
          </>
        }
        actions={<StatusBadge status={status} />}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <Panel
          title="Chi tiết từng câu"
          className="lg:col-span-8"
          flush
          bodyClassName="divide-y divide-line"
        >
          {questions.map((q: any, idx: number) => {
            const ans = answerMap.get(q.id);
            return (
              <article key={q.id} className="space-y-3 px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[14px] font-semibold leading-snug text-ink">
                    <span className="mr-1.5 font-mono text-[12px] text-gold-deep">
                      Câu {idx + 1}
                    </span>
                    {q.content}
                  </p>
                  {ans?.isCorrect === true && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-success">
                      <CheckCircle size={15} weight="fill" /> Đúng (
                      {ans.pointsAwarded}đ)
                    </span>
                  )}
                  {ans?.isCorrect === false && (
                    <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-danger">
                      <XCircle size={15} weight="fill" /> Sai (0đ)
                    </span>
                  )}
                </div>

                {q.type === 'ESSAY' ? (
                  <div className="space-y-2 rounded-xl bg-paper p-3.5 text-[13px]">
                    <p className="font-medium text-ink">Bài làm của bạn</p>
                    <p className="whitespace-pre-wrap text-body">
                      {ans?.essayText || '(Trống)'}
                    </p>
                    {ans?.graderComment && (
                      <p className="border-t border-line pt-2 text-[12px] text-info">
                        Nhận xét của Mentor: {ans.graderComment}
                      </p>
                    )}
                  </div>
                ) : (
                  <ul className="space-y-1.5">
                    {q.options.map((opt: any) => {
                      const chosen = ans?.selectedOptionIds?.includes(opt.id);
                      return (
                        <li
                          key={opt.id}
                          className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-[13px] ${
                            opt.isCorrect
                              ? 'border-success-line bg-success-soft'
                              : chosen
                                ? 'border-danger-line bg-danger-soft'
                                : 'border-line bg-white'
                          }`}
                        >
                          <span className="text-body">{opt.content}</span>
                          <span className="shrink-0 text-[11px] font-medium text-muted">
                            {chosen ? 'Bạn chọn' : ''}
                            {attempt.canRevealAnswers && opt.isCorrect
                              ? ' · Đáp án đúng'
                              : ''}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {attempt.canRevealAnswers && q.explanation && (
                  <p className="rounded-xl bg-gold-soft px-3.5 py-2.5 text-[12px] text-body">
                    <strong className="font-semibold text-ink">
                      Giải thích:
                    </strong>{' '}
                    {q.explanation}
                  </p>
                )}
              </article>
            );
          })}
        </Panel>

        <aside className="space-y-5 self-start lg:sticky lg:top-20 lg:col-span-4">
          <Panel title="Tổng kết" flush bodyClassName="divide-y divide-line">
            <div className="px-5 py-4">
              <p className="text-[12px] font-medium text-muted">Điểm số</p>
              <p className="type-figure mt-1 text-[34px] font-semibold leading-none text-ink">
                {attempt.percentage ?? 0}%
              </p>
              <p className="mt-1.5 font-mono text-[12px] text-muted">
                {attempt.score ?? 0}/{attempt.maxScore} điểm
              </p>
            </div>
            <dl className="grid grid-cols-3 text-center">
              <div className="px-2 py-3">
                <dt className="text-[11px] text-muted">Số câu</dt>
                <dd className="type-figure text-[16px] font-semibold text-ink">
                  {questions.length}
                </dd>
              </div>
              <div className="border-x border-line px-2 py-3">
                <dt className="text-[11px] text-muted">Đúng</dt>
                <dd className="type-figure text-[16px] font-semibold text-success">
                  {correct}
                </dd>
              </div>
              <div className="px-2 py-3">
                <dt className="text-[11px] text-muted">Sai</dt>
                <dd className="type-figure text-[16px] font-semibold text-danger">
                  {wrong}
                </dd>
              </div>
            </dl>
            {attempt.status === 'PENDING_REVIEW' && (
              <p className="px-5 py-3 text-[12px] text-muted">
                Câu tự luận đang chờ Mentor chấm, điểm có thể thay đổi.
              </p>
            )}
          </Panel>
          <Link
            href="/quizzes"
            className="btn-secondary flex w-full items-center justify-center px-4 py-2 text-[13px]"
          >
            Về danh sách bài kiểm tra
          </Link>
        </aside>
      </div>
    </AppShell>
  );
}
