'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { DownloadSimple, Info, SealCheck } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import {
  EmptyState,
  PageHeader,
  Panel,
  StatTile,
} from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiDownloadFile, apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  btnSecondary,
  FilterSelect,
  tableCls,
  tdCls,
  thCls,
  theadCls,
  trCls,
} from './_components/ui';

export default function AdminDashboardPage() {
  const { isAdminOrHr } = useAuth();
  const [data, setData] = useState<any>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [departmentId, setDepartmentId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [programType, setProgramType] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (departmentId) params.set('departmentId', departmentId);
      if (courseId) params.set('courseId', courseId);
      if (programType) params.set('programType', programType);
      const res = await apiFetch(
        `/reports/admin-dashboard?${params.toString()}`,
      );
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [departmentId, courseId, programType]);

  useEffect(() => {
    Promise.all([
      apiFetch<any[]>('/departments'),
      apiFetch<any[]>('/courses'),
    ]).then(([depts, crs]) => {
      setDepartments(depts);
      setCourses(crs);
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const hasFilter = Boolean(departmentId || courseId || programType);

  return (
    <AppShell requireMentor>
      <PageHeader
        title="Dashboard đào tạo"
        description="Tiến độ học tập, kết quả kiểm tra và học viên cần theo dõi."
        actions={
          isAdminOrHr && (
            <button
              type="button"
              onClick={() =>
                apiDownloadFile(
                  '/reports/export?type=progress&format=xlsx',
                  'bao-cao-tien-do-lms.xlsx',
                )
              }
              className={btnSecondary}
            >
              <DownloadSimple size={15} />
              Xuất tiến độ (.xlsx)
            </button>
          )
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Lọc theo phòng ban"
            value={departmentId}
            onChange={setDepartmentId}
          >
            <option value="">Tất cả phòng ban</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </FilterSelect>
          <FilterSelect
            label="Lọc theo phân hệ"
            value={programType}
            onChange={setProgramType}
          >
            <option value="">Tất cả phân hệ</option>
            <option value="ONBOARDING">Hội nhập văn hóa</option>
            <option value="KNOWLEDGE">Training kiến thức</option>
          </FilterSelect>
          <FilterSelect
            label="Lọc theo khóa học"
            value={courseId}
            onChange={setCourseId}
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
              onClick={() => {
                setDepartmentId('');
                setCourseId('');
                setProgramType('');
              }}
              className="px-2 text-[13px] font-medium text-navy hover:underline"
            >
              Xóa lọc
            </button>
          )}
        </div>
      </PageHeader>

      {loading || !data ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-[104px] animate-pulse rounded-2xl bg-subtle"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatTile
              label="Nhân viên đang hoạt động"
              value={data.overview.totalEmployees}
              hint={`${data.overview.assignedLearnersCount} học viên được giao khóa`}
            />
            <StatTile
              label="Tỷ lệ hoàn thành"
              value={`${data.overview.overallCompletionRate}%`}
              hint={`${data.overview.completedAssignments}/${data.overview.totalAssignments} lượt giao`}
            />
            <StatTile
              label="Điểm TB bài kiểm tra"
              value={`${data.overview.avgQuizScore}%`}
              hint={`Tỷ lệ đạt ${data.overview.quizPassRate}%`}
            />
            <StatTile
              label="Lượt giao quá hạn"
              value={data.overview.overdueAssignments}
              tone={data.overview.overdueAssignments > 0 ? 'danger' : 'default'}
              hint={`${data.overview.upcomingSessionsCount} lớp training đang mở`}
            />
          </div>

          <div className="grid gap-5 lg:grid-cols-12">
            <Panel
              title="Hoàn thành theo khóa học"
              className="lg:col-span-7"
              flush
            >
              {data.courseStats.length === 0 ? (
                <EmptyState compact title="Chưa có khóa học nào" />
              ) : (
                <div className="overflow-x-auto">
                  <table className={tableCls}>
                    <thead className={theadCls}>
                      <tr>
                        <th className={thCls}>Khóa học</th>
                        <th className={`${thCls} text-right`}>Giao</th>
                        <th className={`${thCls} text-right`}>Xong</th>
                        <th className={`${thCls} w-[150px]`}>Tỷ lệ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.courseStats.map((cs: any) => (
                        <tr key={cs.courseId} className={trCls}>
                          <td className={tdCls}>
                            <Link
                              href={`/admin/courses/${cs.courseId}`}
                              className="font-medium text-ink hover:underline"
                            >
                              {cs.title}
                            </Link>
                            <span className="mt-0.5 block font-mono text-[11px] text-gold-deep">
                              {cs.programType === 'ONBOARDING'
                                ? 'Hội nhập'
                                : 'Chuyên môn'}
                            </span>
                          </td>
                          <td className={`${tdCls} type-figure text-right`}>
                            {cs.assignedCount}
                          </td>
                          <td className={`${tdCls} type-figure text-right`}>
                            {cs.completedCount}
                          </td>
                          <td className={tdCls}>
                            <div className="flex items-center gap-2">
                              <span className="progress-rail flex-1">
                                <span
                                  className="progress-fill block"
                                  style={{ width: `${cs.completionRate}%` }}
                                />
                              </span>
                              <span className="type-figure w-10 text-right text-[12px] font-semibold text-ink">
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

            <Panel
              title="Cần theo dõi"
              description="Học viên tiến độ thấp hoặc quá hạn"
              className="lg:col-span-5"
              flush
              action={
                <span className="type-figure rounded-full bg-subtle px-2.5 py-0.5 text-[12px] font-semibold text-ink">
                  {data.attentionLearners.length}
                </span>
              }
            >
              {data.attentionLearners.length === 0 ? (
                <EmptyState
                  compact
                  icon={<SealCheck size={20} />}
                  title="Mọi học viên đều đúng tiến độ"
                  description="Không có ai quá hạn hoặc tiến độ thấp."
                />
              ) : (
                <ul className="max-h-[520px] divide-y divide-line overflow-y-auto">
                  {data.attentionLearners.map((a: any) => (
                    <li
                      key={a.id}
                      className="flex items-start gap-3 px-5 py-3 transition-colors hover:bg-wash"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-ink">
                          {a.user.fullName}
                        </p>
                        <p className="truncate text-[12px] text-muted">
                          {a.user.profile?.department?.name ||
                            'Chưa có phòng ban'}{' '}
                          · {a.user.email}
                        </p>
                        <p className="mt-1 truncate text-[12px] text-body">
                          {a.course.title}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <StatusBadge status={a.status} />
                        <span className="type-figure text-[12px] text-muted">
                          {Math.round(a.progressPct)}%
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>

          {data.overview.formulaNote && (
            <p className="flex items-start gap-1.5 text-[12px] text-muted">
              <Info size={13} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>Công thức: {data.overview.formulaNote}</span>
            </p>
          )}
        </div>
      )}
    </AppShell>
  );
}
