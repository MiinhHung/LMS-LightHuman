'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DownloadSimple } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import {
  EmptyState,
  PageHeader,
  Panel,
  StatTile,
} from '@/components/ui/layout';
import { LoadError } from '@/components/ui/list';
import { apiDownloadFile, apiFetch, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  AttentionPanel,
  TaskPanel,
  UpcomingClassesPanel,
  useAdminTasks,
} from './_components/AdminTasks';
import {
  btnSecondary,
  FilterSelect,
  Notice,
  tableCls,
  tdCls,
  thCls,
  theadCls,
  trCls,
} from './_components/ui';
import { useNotice } from './_components/use-notice';

const NO_FILTER = { departmentId: '', programType: '', courseId: '' };

export default function AdminDashboardPage() {
  const { isAdminOrHr } = useAuth();
  const tasks = useAdminTasks(isAdminOrHr);
  const { notice, notify, clearNotice } = useNotice();
  const [departments, setDepartments] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [filter, setFilter] = useState(NO_FILTER);
  const [report, setReport] = useState<any>(null);
  // Overdue learners of the whole company: the filters below must not hide them from the tasks
  const [overdue, setOverdue] = useState<{
    total: number;
    people: number;
    learners: any[];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const lastRequest = useRef(0);
  const attentionRef = useRef<HTMLDivElement>(null);
  const scrollWhenLoaded = useRef(false);

  const hasFilter = Object.values(filter).some(Boolean);

  const load = useCallback(async () => {
    const request = ++lastRequest.current;
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams(
        Object.entries(filter).filter(([, value]) => value),
      );
      const res = await apiFetch(`/reports/admin-dashboard?${params}`);
      if (request !== lastRequest.current) return;
      setReport(res);
      if (!params.size) {
        setOverdue({
          total: res.overview.overdueAssignments,
          people: res.overview.overdueLearnersCount,
          learners: res.attentionLearners.filter((a: any) => a.overdue),
        });
      }
    } catch (e: any) {
      if (request !== lastRequest.current) return;
      setError(e?.message || 'Kiểm tra kết nối rồi thử lại.');
    } finally {
      if (request === lastRequest.current) setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    // Without these lists the filters only offer "Tất cả"; the page itself still works
    apiFetch<any[]>('/departments')
      .then(setDepartments)
      .catch(() => {});
    apiFetch<any[]>('/courses')
      .then(setCourses)
      .catch(() => {});
  }, []);

  function goToAttention() {
    attentionRef.current?.scrollIntoView({ block: 'start' });
    attentionRef.current?.focus({ preventScroll: true });
  }

  function showOverdue() {
    if (hasFilter) {
      // The list grows once the filters are gone, so scroll after it has reloaded
      scrollWhenLoaded.current = true;
      setFilter(NO_FILTER);
    } else {
      goToAttention();
    }
  }

  useEffect(() => {
    if (!scrollWhenLoaded.current) return;
    scrollWhenLoaded.current = false;
    goToAttention();
  }, [report]);

  const overview = report?.overview;
  // The API always returns every published course here, so the two course filters apply on this side
  const courseStats = (report?.courseStats ?? []).filter(
    (cs: any) =>
      (!filter.courseId || cs.courseId === filter.courseId) &&
      (!filter.programType || cs.programType === filter.programType),
  );
  const exportProgress = async () => {
    clearNotice();
    try {
      await apiDownloadFile(
        '/reports/export?type=progress&format=xlsx',
        'bao-cao-tien-do-lms.xlsx',
      );
    } catch (e) {
      const why = errorMessage(e, 'Hãy thử lại.');
      notify(`Chưa tải được báo cáo tiến độ. ${why}`, 'danger');
    }
  };

  const today = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  });

  return (
    <AppShell requireMentor>
      <PageHeader title="Tổng quan đào tạo" description={today} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <TaskPanel
          className="xl:col-span-7"
          tasks={tasks.data}
          overdue={overdue}
          error={tasks.error || (overdue ? '' : error)}
          onRetry={() => {
            if (tasks.error) tasks.reload();
            if (error) load();
          }}
          onShowOverdue={showOverdue}
          canApprove={isAdminOrHr}
        />
        <UpcomingClassesPanel
          className="xl:col-span-5"
          classes={tasks.data?.classes ?? null}
          error={tasks.error}
          onRetry={tasks.reload}
        />
      </div>

      <section aria-labelledby="report-title" className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="report-title" className="type-display text-[22px] text-ink">
            Kết quả đào tạo
          </h2>
          {isAdminOrHr && (
            <button
              type="button"
              onClick={exportProgress}
              className={btnSecondary}
            >
              <DownloadSimple size={16} />
              Xuất toàn bộ tiến độ (.xlsx)
            </button>
          )}
        </div>
        {notice && (
          <div className="mb-4">
            <Notice tone={notice.tone} onDismiss={clearNotice}>
              {notice.text}
            </Notice>
          </div>
        )}
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Lọc theo phòng ban"
            value={filter.departmentId}
            onChange={(departmentId) => setFilter({ ...filter, departmentId })}
          >
            <option value="">Tất cả phòng ban</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Lọc theo chương trình"
            value={filter.programType}
            onChange={(programType) => setFilter({ ...filter, programType })}
          >
            <option value="">Tất cả chương trình</option>
            <option value="ONBOARDING">Hội nhập</option>
            <option value="KNOWLEDGE">Chuyên môn</option>
          </FilterSelect>
          <FilterSelect
            label="Lọc theo khóa học"
            value={filter.courseId}
            onChange={(courseId) => setFilter({ ...filter, courseId })}
          >
            <option value="">Tất cả khóa học</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </FilterSelect>
          {hasFilter && (
            <button
              type="button"
              onClick={() => setFilter(NO_FILTER)}
              className="h-10 px-3 text-[14px] font-medium text-navy hover:underline"
            >
              Xóa lọc
            </button>
          )}
        </div>

        {error ? (
          <Panel flush>
            <LoadError message={error} onRetry={load} />
          </Panel>
        ) : !report ? (
          <div
            aria-busy="true"
            className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4"
          >
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-[116px] animate-pulse rounded-2xl bg-subtle"
              />
            ))}
          </div>
        ) : (
          <div
            aria-busy={loading}
            className={`space-y-5 transition-opacity duration-150 ${loading ? 'opacity-60' : ''}`}
          >
            <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
              <StatTile
                label="Nhân viên đang hoạt động"
                value={overview.totalEmployees}
                hint={`${overview.assignedLearnersCount} người được giao khóa học`}
              />
              <StatTile
                label="Tỷ lệ hoàn thành"
                value={`${overview.overallCompletionRate}%`}
                hint={`${overview.completedAssignments} trong ${overview.totalAssignments} lượt giao`}
              />
              <StatTile
                label="Quá hạn"
                value={overview.overdueAssignments}
                tone={overview.overdueAssignments > 0 ? 'danger' : 'default'}
                hint={`Trong ${overview.totalAssignments - overview.completedAssignments} lượt chưa xong`}
              />
              <StatTile
                label="Điểm trung bình bài kiểm tra"
                value={`${overview.avgQuizScore}%`}
                hint={`${overview.quizPassRate}% lượt làm bài đạt`}
              />
            </div>

            {/* The table is measured on both columns, so it stays a table beside the list */}
            <div className="@container/table grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
              <div
                ref={attentionRef}
                tabIndex={-1}
                className="scroll-mt-20 rounded-2xl xl:col-span-6"
              >
                <AttentionPanel
                  learners={report.attentionLearners}
                  total={report.attentionTotal}
                  linkToCourse={isAdminOrHr}
                />
              </div>

              <Panel
                title="Hoàn thành theo khóa học"
                description="Các khóa học đã xuất bản"
                className="xl:col-span-6"
                flush
              >
                {courseStats.length === 0 ? (
                  <EmptyState compact title="Không có khóa học nào khớp" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className={tableCls}>
                      <thead className={theadCls}>
                        <tr>
                          <th className={thCls}>Khóa học</th>
                          <th className={`${thCls} text-right`}>Đã xong</th>
                          <th className={`${thCls} w-[150px]`}>Tỷ lệ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {courseStats.map((cs: any) => (
                          <tr key={cs.courseId} className={trCls}>
                            <td className={tdCls}>
                              {isAdminOrHr ? (
                                <Link
                                  href={`/admin/courses/${cs.courseId}`}
                                  className="font-medium text-ink hover:underline"
                                >
                                  {cs.title}
                                </Link>
                              ) : (
                                <span className="font-medium text-ink">
                                  {cs.title}
                                </span>
                              )}
                              <span className="mt-0.5 block text-muted">
                                {cs.programType === 'ONBOARDING'
                                  ? 'Hội nhập'
                                  : 'Chuyên môn'}
                              </span>
                            </td>
                            <td
                              data-label="Đã xong"
                              className={`${tdCls} whitespace-nowrap text-right tabular-nums`}
                            >
                              {cs.completedCount}/{cs.assignedCount} người
                            </td>
                            <td data-label="Tỷ lệ" className={tdCls}>
                              <div className="flex items-center gap-2 @max-3xl/table:w-44">
                                <span className="progress-rail flex-1">
                                  <span
                                    className="progress-fill block"
                                    style={{ width: `${cs.completionRate}%` }}
                                  />
                                </span>
                                <span className="w-10 text-right font-semibold tabular-nums text-ink">
                                  {cs.completionRate}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </Panel>
            </div>
          </div>
        )}
      </section>
    </AppShell>
  );
}
