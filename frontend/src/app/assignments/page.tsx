'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CaretDown, ClipboardText, Lock } from '@phosphor-icons/react';
import { itemHref, type MyCourse } from '@/components/course/my-courses';
import type { OutlineItem } from '@/components/course/course-outline';
import { useMyCourses } from '@/components/course/use-my-courses';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { List, ListRow, ListSkeleton, LoadError } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';

const practicesOf = (course: MyCourse) =>
  course.modules.flatMap((module) =>
    module.items
      .filter((item) => item.kind === 'assignment')
      .map((item) => ({ module, item })),
  );

export default function AssignmentsPage() {
  const { courses, error, reload } = useMyCourses();
  const withPractice = useMemo(
    () => (courses ?? []).filter((c) => practicesOf(c).length > 0),
    [courses],
  );

  return (
    <AppShell>
      <PageHeader
        title="Thực hành"
        description="Chọn một bài để xem yêu cầu, nộp bài và đọc nhận xét của Mentor."
      />

      <div className="space-y-5">
        {error ? (
          <Panel>
            <LoadError message={error} onRetry={reload} />
          </Panel>
        ) : !courses ? (
          <Panel flush>
            <ListSkeleton rows={4} />
          </Panel>
        ) : withPractice.length === 0 ? (
          <Panel>
            <EmptyState
              icon={<ClipboardText size={20} />}
              title="Chưa có bài thực hành"
              description="Bài thực hành hiện ở đây khi bạn được giao khóa học."
            />
          </Panel>
        ) : (
          withPractice.map((course) => (
            <Panel key={course.id} title={course.title} flush>
              <List>
                {practicesOf(course).map(({ module, item }) => (
                  <PracticeRow
                    key={item.id}
                    courseId={course.id}
                    moduleTitle={module.title}
                    item={item}
                  />
                ))}
              </List>
            </Panel>
          ))
        )}

        {withPractice.length > 0 && <KpiPanel courses={withPractice} />}
      </div>
    </AppShell>
  );
}

function PracticeRow({
  courseId,
  moduleTitle,
  item,
}: {
  courseId: string;
  moduleTitle: string;
  item: OutlineItem;
}) {
  const latest = item.data.submissions?.[0];
  const score = latest?.review?.score;
  return (
    <ListRow
      href={item.locked ? undefined : itemHref(courseId, item)}
      title={item.title}
      meta={
        <>
          <span>{moduleTitle}</span>
          {item.data.isMandatory && <span>Bắt buộc</span>}
        </>
      }
      aside={
        item.locked ? (
          <span className="inline-flex items-center gap-1.5 text-[14px] text-muted">
            <Lock size={16} aria-hidden="true" />
            Chưa mở
          </span>
        ) : latest ? (
          <>
            {typeof score === 'number' && (
              <span className="text-[15px] font-semibold tabular-nums text-ink">
                {score}/{item.data.maxScore}
              </span>
            )}
            <StatusBadge status={latest.status} />
          </>
        ) : undefined
      }
    />
  );
}

/** Targets the Mentor evaluates; hidden for courses that have none. */
function KpiPanel({ courses }: { courses: MyCourse[] }) {
  const { user } = useAuth();
  const [kpis, setKpis] = useState<any[]>([]);
  const [failed, setFailed] = useState(false);
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    Promise.all(
      courses.map((c) =>
        apiFetch<any[]>(`/assignments/kpi/${c.id}/learner/${userId}`),
      ),
    )
      .then((lists) => {
        setKpis(lists.flat());
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [courses, userId]);

  if (failed) {
    return (
      <p role="alert" className="text-[14px] text-danger">
        Chưa tải được chỉ tiêu KPI. Tải lại trang để thử lần nữa.
      </p>
    );
  }
  if (kpis.length === 0) return null;

  const achieved = (list: any[]) =>
    list.filter((k) => k.evaluations?.[0]?.isAchieved === true).length;
  const stages = [...new Set(kpis.map((k) => k.stageName as string))].map(
    (name) => ({ name, items: kpis.filter((k) => k.stageName === name) }),
  );

  return (
    <Panel
      title="Chỉ tiêu KPI"
      description={`Đạt ${achieved(kpis)}/${kpis.length} chỉ tiêu, do Mentor đánh giá`}
      flush
      bodyClassName="divide-y divide-line"
    >
      {stages.map((stage, i) => (
        <details key={stage.name} open={i === 0} className="group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center gap-4 px-5 py-3 transition-colors hover:bg-wash [&::-webkit-details-marker]:hidden">
            <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink">
              {stage.name}
            </span>
            <span className="shrink-0 text-[14px] tabular-nums text-muted">
              Đạt {achieved(stage.items)}/{stage.items.length}
            </span>
            <CaretDown
              size={16}
              aria-hidden="true"
              className="shrink-0 text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
            />
          </summary>
          <ul className="space-y-3 px-5 pb-5 pt-1">
            {stage.items.map((k) => (
              <KpiRow key={k.id} kpi={k} />
            ))}
          </ul>
        </details>
      ))}
    </Panel>
  );
}

function KpiRow({ kpi }: { kpi: any }) {
  const evaluation = kpi.evaluations?.[0];
  return (
    <li className="grid gap-x-6 gap-y-1 text-[15px] sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
      <span className="text-ink">{kpi.metricName}</span>
      <span className="text-[14px] text-muted">
        {kpi.targetValue ? `Cần đạt: ${kpi.targetValue}` : 'HR chưa đặt ngưỡng'}
        {evaluation?.actualValue && (
          <span className="block text-ink">
            Kết quả: {evaluation.actualValue}
          </span>
        )}
      </span>
      {typeof evaluation?.isAchieved === 'boolean' && (
        <span>
          <StatusBadge status={evaluation.isAchieved ? 'PASSED' : 'FAILED'} />
        </span>
      )}
    </li>
  );
}
