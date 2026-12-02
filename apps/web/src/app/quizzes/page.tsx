'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckSquareOffset } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import {
  EmptyState,
  PageHeader,
  Panel,
  StatTile,
  Tabs,
} from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';

type Filter = 'all' | 'todo' | 'passed';

function quizStatus(q: any) {
  const bestAttempt = q.attempts?.[0];
  const passed = q.attempts?.some((att: any) => att.passed);
  return passed
    ? 'PASSED'
    : bestAttempt?.status === 'PENDING_REVIEW'
      ? 'PENDING_REVIEW'
      : bestAttempt
        ? 'FAILED'
        : 'NOT_STARTED';
}

export default function MyQuizzesPage() {
  const [assignments, setAssignments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    apiFetch<any[]>('/quizzes/my')
      .then(setAssignments)
      .finally(() => setLoading(false));
  }, []);

  const counts = useMemo(() => {
    const all = assignments.flatMap((a) =>
      a.course.modules.flatMap((m: any) => m.quizzes),
    );
    const statuses = all.map(quizStatus);
    return {
      total: all.length,
      passed: statuses.filter((s) => s === 'PASSED').length,
      pending: statuses.filter((s) => s === 'PENDING_REVIEW').length,
      todo: statuses.filter((s) => s !== 'PASSED').length,
    };
  }, [assignments]);

  const matches = (q: any) => {
    const s = quizStatus(q);
    if (filter === 'passed') return s === 'PASSED';
    if (filter === 'todo') return s !== 'PASSED';
    return true;
  };

  const visible = assignments
    .map((a) => ({
      a,
      rows: a.course.modules.flatMap((m: any) =>
        m.quizzes.filter(matches).map((q: any) => ({ m, q })),
      ) as { m: any; q: any }[],
    }))
    .filter((g) => g.rows.length > 0);

  return (
    <AppShell>
      <PageHeader
        title="Bài kiểm tra"
        description="Các bài kiểm tra trong khóa học được giao, số lượt đã làm và kết quả."
      >
        {!loading && counts.total > 0 && (
          <Tabs
            label="Lọc bài kiểm tra"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: 'Tất cả', count: counts.total },
              { value: 'todo', label: 'Cần làm', count: counts.todo },
              { value: 'passed', label: 'Đã đạt', count: counts.passed },
            ]}
          />
        )}
      </PageHeader>

      {loading ? (
        <div className="space-y-3">
          {[0, 1].map((n) => (
            <div key={n} className="h-24 animate-pulse rounded-2xl bg-subtle" />
          ))}
        </div>
      ) : assignments.length === 0 || counts.total === 0 ? (
        <Panel>
          <EmptyState
            icon={<CheckSquareOffset size={20} />}
            title="Chưa có bài kiểm tra nào"
            description="Bài kiểm tra xuất hiện khi bạn được giao khóa học có phần đánh giá."
            action={
              <Link href="/courses" className="btn-secondary px-4 py-2 text-sm">
                Xem khóa học
              </Link>
            }
          />
        </Panel>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-8">
            {visible.length === 0 ? (
              <Panel>
                <EmptyState
                  compact
                  icon={<CheckSquareOffset size={20} />}
                  title={
                    filter === 'passed'
                      ? 'Chưa đạt bài nào'
                      : 'Không còn bài nào cần làm'
                  }
                  action={
                    <button
                      type="button"
                      onClick={() => setFilter('all')}
                      className="btn-secondary px-4 py-2 text-sm"
                    >
                      Xem tất cả
                    </button>
                  }
                />
              </Panel>
            ) : (
              visible.map(({ a, rows }) => (
                <Panel key={a.id} title={a.course.title} flush>
                  <ul className="divide-y divide-line">
                    {rows.map(({ m, q }) => {
                      const bestAttempt = q.attempts?.[0];
                      return (
                        <li
                          key={q.id}
                          className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-mono text-[11px] text-gold-deep">
                              {m.title}
                            </p>
                            <p className="mt-0.5 text-[14px] font-semibold text-ink">
                              {q.title}
                            </p>
                            <p className="mt-0.5 text-[12px] text-muted">
                              Đã làm{' '}
                              <span className="font-mono">
                                {q.attempts?.length || 0}/{q.maxAttempts}
                              </span>{' '}
                              lượt · Điểm đạt{' '}
                              <span className="font-mono">
                                {q.passingScore}%
                              </span>
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-3">
                            {bestAttempt?.percentage !== null &&
                              bestAttempt?.percentage !== undefined && (
                                <span className="type-figure text-[14px] font-semibold text-ink">
                                  {bestAttempt.percentage}%
                                </span>
                              )}
                            <StatusBadge status={quizStatus(q)} />
                            <Link
                              href={`/courses/${a.courseId}?quizId=${q.id}`}
                              className="btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px]"
                            >
                              Vào làm bài
                              <ArrowRight size={13} />
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </Panel>
              ))
            )}
          </div>

          <aside className="grid grid-cols-2 gap-3 self-start lg:col-span-4 lg:grid-cols-1">
            <StatTile label="Tổng số bài" value={counts.total} />
            <StatTile
              label="Đã đạt"
              value={counts.passed}
              tone="success"
              hint={`${counts.total ? Math.round((counts.passed / counts.total) * 100) : 0}% số bài`}
            />
            <StatTile label="Cần làm" value={counts.todo} />
            <StatTile
              label="Chờ chấm tự luận"
              value={counts.pending}
              hint="Mentor sẽ chấm và báo kết quả"
            />
          </aside>
        </div>
      )}
    </AppShell>
  );
}
