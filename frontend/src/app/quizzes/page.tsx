'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquareOffset, Lock } from '@phosphor-icons/react';
import {
  isModuleLocked,
  isQuizPassed,
} from '@/components/course/course-outline';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { List, ListRow, ListSkeleton, LoadError } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';

type Filter = 'all' | 'todo' | 'passed';

interface QuizEntry {
  quiz: any;
  passed: boolean;
  locked: boolean;
  /** the first locked quiz explains how to open it, the rest only say they are closed */
  firstLocked: boolean;
}

function QuizStatus({ quiz, passed }: QuizEntry) {
  const latest = quiz.attempts?.[0];
  if (passed) return <StatusBadge status="PASSED" />;
  if (!latest) return null;
  if (latest.status === 'IN_PROGRESS') {
    return (
      <StatusBadge
        status="IN_PROGRESS"
        labelOverride="Đang làm dở"
        toneOverride="yellow"
      />
    );
  }
  return (
    <StatusBadge
      status={latest.status === 'PENDING_REVIEW' ? 'PENDING_REVIEW' : 'FAILED'}
    />
  );
}

function bestScore(quiz: any): number | null {
  const scores = (quiz.attempts || [])
    .map((a: any) => a.percentage)
    .filter((p: any) => typeof p === 'number');
  return scores.length ? Math.max(...scores) : null;
}

export default function MyQuizzesPage() {
  const [assignments, setAssignments] = useState<any[] | null>(null);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const load = useCallback(async () => {
    setError('');
    try {
      setAssignments(await apiFetch<any[]>('/quizzes/my'));
    } catch (err: any) {
      setError(err.message || 'Kiểm tra kết nối mạng rồi thử lại.');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(
    () =>
      (assignments ?? []).map((a) => ({
        courseId: a.courseId as string,
        title: a.course.title as string,
        entries: a.course.modules.flatMap((m: any, i: number) =>
          m.quizzes.map((quiz: any) => ({
            quiz,
            passed: isQuizPassed(quiz),
            locked: isModuleLocked(a.course.modules, i),
            firstLocked:
              isModuleLocked(a.course.modules, i) &&
              !isModuleLocked(a.course.modules, i - 1),
          })),
        ) as QuizEntry[],
      })),
    [assignments],
  );

  const all = groups.flatMap((g) => g.entries);
  const passedCount = all.filter((e) => e.passed).length;
  const visible = groups
    .map((g) => ({
      ...g,
      entries: g.entries.filter(
        (e) => filter === 'all' || e.passed === (filter === 'passed'),
      ),
    }))
    .filter((g) => g.entries.length > 0);

  return (
    <AppShell>
      <PageHeader
        title="Kiểm tra"
        description="Bài kiểm tra trong các khóa học được giao."
      >
        {all.length > 0 && (
          <Tabs
            label="Lọc bài kiểm tra"
            value={filter}
            onChange={setFilter}
            items={[
              { value: 'all', label: 'Tất cả', count: all.length },
              {
                value: 'todo',
                label: 'Chưa đạt',
                count: all.length - passedCount,
              },
              { value: 'passed', label: 'Đã đạt', count: passedCount },
            ]}
          />
        )}
      </PageHeader>

      {error ? (
        <Panel>
          <LoadError message={error} onRetry={load} />
        </Panel>
      ) : !assignments ? (
        <Panel flush>
          <ListSkeleton rows={4} />
        </Panel>
      ) : visible.length === 0 ? (
        <Panel>
          <EmptyState
            icon={<CheckSquareOffset size={20} />}
            title={
              all.length === 0
                ? 'Chưa có bài kiểm tra nào'
                : filter === 'passed'
                  ? 'Bạn chưa đạt bài nào'
                  : 'Bạn đã đạt tất cả bài kiểm tra'
            }
            description={
              all.length === 0
                ? 'Bài kiểm tra hiện ở đây khi bạn được giao khóa học.'
                : undefined
            }
          />
        </Panel>
      ) : (
        <div className="space-y-5">
          {visible.map((g) => (
            <Panel key={g.courseId} title={g.title} flush>
              <List>
                {g.entries.map((entry) => (
                  <QuizRow
                    key={entry.quiz.id}
                    courseId={g.courseId}
                    entry={entry}
                  />
                ))}
              </List>
            </Panel>
          ))}
        </div>
      )}
    </AppShell>
  );
}

function QuizRow({ courseId, entry }: { courseId: string; entry: QuizEntry }) {
  const { quiz, locked } = entry;
  const used = quiz.attempts?.length ?? 0;
  const score = bestScore(quiz);
  return (
    <ListRow
      href={locked ? undefined : `/courses/${courseId}?quizId=${quiz.id}`}
      title={quiz.title.replace(/^Kiểm tra:\s*/, '')}
      meta={
        <>
          <span>{quiz._count?.questions ?? 0} câu</span>
          <span>Cần đạt {quiz.passingScore}%</span>
          {used > 0 && <span>Đã làm {used} lần</span>}
        </>
      }
      aside={
        locked ? (
          <span className="inline-flex items-center gap-1.5 text-[14px] text-muted">
            <Lock size={16} aria-hidden="true" />
            {entry.firstLocked ? 'Đạt bài phía trên để mở' : 'Chưa mở'}
          </span>
        ) : (
          <>
            {score !== null && (
              <span className="text-[15px] font-semibold tabular-nums text-ink">
                {score}%
              </span>
            )}
            <QuizStatus {...entry} />
          </>
        )
      }
    />
  );
}
