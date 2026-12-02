'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Eye, Plus, Users } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { btnPrimary, btnSecondary, Modal, Notice } from '../../_components/ui';
import { ArchivedPanel } from './_components/ArchivedPanel';
import { CourseSettings } from './_components/CourseSettings';
import { ModuleCard } from './_components/ModuleCard';
import {
  EditorCtx,
  ErrorText,
  Field,
  FormActions,
  inputCls,
  linkBtn,
  moveIds,
  useAction,
} from './_components/shared';

export default function AdminCourseBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const [course, setCourse] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loadError, setLoadError] = useState('');
  const [msg, setMsg] = useState('');
  const msgTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Module creation / ordering
  const [newModTitle, setNewModTitle] = useState('');
  const addModule = useAction();
  const moduleMove = useAction();

  // Assign modal
  const [showAssign, setShowAssign] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [selectedDeptIds, setSelectedDeptIds] = useState<string[]>([]);
  const [assignDeadline, setAssignDeadline] = useState('');
  const assign = useAction();

  // KPI target inline edit
  const [kpiEditId, setKpiEditId] = useState<string | null>(null);
  const [kpiValue, setKpiValue] = useState('');
  const kpi = useAction();

  const reload = useCallback(async () => {
    try {
      const c = await apiFetch(`/courses/${id}`);
      setCourse(c);
      setLoadError('');
    } catch (e: any) {
      setLoadError(e?.message || 'Không tải được khóa học');
    }
  }, [id]);

  useEffect(() => {
    reload();
    Promise.all([
      apiFetch<{ items: any[] }>('/users?limit=100'),
      apiFetch<any[]>('/departments'),
    ])
      .then(([u, d]) => {
        setUsers(u.items || []);
        setDepartments(d);
      })
      .catch(() => {
        // the assign dialog simply shows empty lists
      });
  }, [reload]);

  useEffect(
    () => () => {
      if (msgTimer.current) clearTimeout(msgTimer.current);
    },
    [],
  );

  const ctx: EditorCtx = useMemo(
    () => ({
      reload,
      notify: (m: string) => {
        setMsg(m);
        if (msgTimer.current) clearTimeout(msgTimer.current);
        msgTimer.current = setTimeout(() => setMsg(''), 5000);
      },
    }),
    [reload],
  );

  const handleAddModule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newModTitle.trim()) return;
    addModule.run(async () => {
      await apiFetch(`/courses/${id}/modules`, {
        method: 'POST',
        body: JSON.stringify({ title: newModTitle.trim() }),
      });
      ctx.notify(`Đã thêm module "${newModTitle.trim()}".`);
      setNewModTitle('');
      await reload();
    });
  };

  const moveModule = (idx: number, direction: -1 | 1) =>
    moduleMove.run(async () => {
      await apiFetch(`/courses/${id}/modules/reorder`, {
        method: 'PUT',
        body: JSON.stringify({
          orderedIds: moveIds(
            course.modules.map((m: any) => m.id),
            idx,
            direction,
          ),
        }),
      });
      await reload();
    });

  const handleAssign = (e: React.FormEvent) => {
    e.preventDefault();
    assign.run(async () => {
      const res = await apiFetch<{ assignedCount: number }>(
        `/courses/${id}/assign`,
        {
          method: 'POST',
          body: JSON.stringify({
            userIds: selectedUserIds,
            departmentIds: selectedDeptIds,
            deadline: assignDeadline || undefined,
          }),
        },
      );
      setShowAssign(false);
      ctx.notify(`Đã giao khóa học cho ${res.assignedCount} nhân viên.`);
      await reload();
    });
  };

  const saveKpi = (e: React.FormEvent, kpiId: string) => {
    e.preventDefault();
    kpi.run(async () => {
      await apiFetch(`/assignments/kpi/templates/${kpiId}`, {
        method: 'PATCH',
        body: JSON.stringify({ targetValue: kpiValue.trim() || null }),
      });
      setKpiEditId(null);
      ctx.notify('Đã cập nhật ngưỡng KPI.');
      await reload();
    });
  };

  if (!course) {
    return (
      <AppShell requireAdmin>
        <PageHeader
          back={{ href: '/admin/courses', label: 'Khóa học & nội dung' }}
          title={loadError ? 'Không tải được khóa học' : 'Đang tải khóa học…'}
        />
        {loadError ? (
          <ErrorText message={loadError} />
        ) : (
          <div className="h-64 animate-pulse rounded-2xl bg-subtle" />
        )}
      </AppShell>
    );
  }

  const modules: any[] = course.modules ?? [];
  const assignments: any[] = course.assignments ?? [];

  return (
    <AppShell requireAdmin>
      <PageHeader
        back={{ href: '/admin/courses', label: 'Khóa học & nội dung' }}
        title={course.title}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={course.status} />
            <span>
              <span className="type-figure">{modules.length}</span> module ·{' '}
              <span className="type-figure">{assignments.length}</span> học viên
              được giao
            </span>
          </span>
        }
        actions={
          <>
            <Link href={`/courses/${course.id}`} className={btnSecondary}>
              <Eye size={15} />
              Xem như học viên
            </Link>
            <button
              type="button"
              onClick={() => setShowAssign(true)}
              className={btnPrimary}
            >
              <Users size={15} aria-hidden />
              Giao khóa học
            </button>
          </>
        }
      />

      <div className="space-y-5">
        <div aria-live="polite">
          {msg && <Notice tone="success">{msg}</Notice>}
        </div>

        <CourseSettings course={course} ctx={ctx} />

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Curriculum */}
          <section
            aria-labelledby="curriculum-heading"
            className="space-y-4 lg:col-span-8"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2
                id="curriculum-heading"
                className="text-[15px] font-semibold text-ink"
              >
                Giáo án{' '}
                <span className="type-figure font-normal text-muted">
                  ({modules.length} module)
                </span>
              </h2>
            </div>
            <ErrorText message={moduleMove.error} />
            {modules.length === 0 && (
              <div className="rounded-2xl border border-dashed border-line bg-white">
                <EmptyState
                  compact
                  title="Khóa học chưa có module"
                  description="Thêm module đầu tiên ở ô bên dưới."
                />
              </div>
            )}
            {modules.map((mod, idx) => (
              <ModuleCard
                key={mod.id}
                mod={mod}
                index={idx}
                count={modules.length}
                ctx={ctx}
                moving={moduleMove.busy}
                onMove={(dir) => moveModule(idx, dir)}
              />
            ))}

            {/* Add Module */}
            <form
              onSubmit={handleAddModule}
              className="space-y-2 rounded-2xl border border-dashed border-line-strong bg-wash p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <Field
                  label="Thêm module mới"
                  htmlFor="new-module-title"
                  className="flex-1"
                >
                  <input
                    id="new-module-title"
                    type="text"
                    value={newModTitle}
                    onChange={(e) => setNewModTitle(e.target.value)}
                    placeholder="Tên module"
                    className={inputCls}
                  />
                </Field>
                <button
                  type="submit"
                  disabled={addModule.busy || !newModTitle.trim()}
                  className={btnPrimary}
                >
                  <Plus size={15} aria-hidden />
                  Thêm module
                </button>
              </div>
              <ErrorText message={addModule.error} />
            </form>
          </section>

          {/* Side column */}
          <div className="space-y-5 lg:col-span-4">
            <Panel
              title="Học viên được giao"
              flush
              action={
                <button
                  type="button"
                  onClick={() => setShowAssign(true)}
                  className="text-[13px] font-medium text-navy hover:underline"
                >
                  Giao thêm
                </button>
              }
            >
              {assignments.length === 0 ? (
                <EmptyState
                  compact
                  icon={<Users size={20} />}
                  title="Chưa giao cho ai"
                  description="Giao khóa học theo phòng ban hoặc từng nhân viên."
                />
              ) : (
                <ul className="max-h-[420px] divide-y divide-line overflow-y-auto">
                  {assignments.map((a: any) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-wash"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">
                          {a.user?.fullName}
                        </p>
                        <p className="truncate text-[12px] text-muted">
                          {a.user?.email}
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

            {/* KPI Configuration (Section 5.7) */}
            {course.kpiTemplates?.length > 0 && (
              <Panel title="Ngưỡng KPI" flush>
                <ul className="divide-y divide-line">
                  {course.kpiTemplates.map((k: any) => (
                    <li key={k.id} className="px-5 py-3 text-[13px]">
                      {kpiEditId === k.id ? (
                        <form
                          onSubmit={(e) => saveKpi(e, k.id)}
                          className="space-y-2"
                        >
                          <Field
                            label={`Ngưỡng KPI: ${k.stageName} · ${k.metricName}`}
                            htmlFor={`kpi-${k.id}`}
                            hint="Bỏ trống để xóa ngưỡng."
                          >
                            <input
                              id={`kpi-${k.id}`}
                              value={kpiValue}
                              onChange={(e) => setKpiValue(e.target.value)}
                              className={inputCls}
                            />
                          </Field>
                          <ErrorText message={kpi.error} />
                          <FormActions
                            busy={kpi.busy}
                            submitLabel="Lưu ngưỡng"
                            onCancel={() => setKpiEditId(null)}
                          />
                        </form>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[12px] text-muted">
                              {k.stageName}
                            </p>
                            <p className="font-medium text-ink">
                              {k.metricName}
                            </p>
                            <p
                              className={`mt-0.5 font-mono text-[12px] ${k.targetValue ? 'text-gold-deep' : 'text-muted'}`}
                            >
                              {k.targetValue || 'Chưa đặt ngưỡng'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setKpiValue(k.targetValue || '');
                              setKpiEditId(k.id);
                            }}
                            className={`${linkBtn} shrink-0`}
                          >
                            Sửa ngưỡng
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}

            <ArchivedPanel courseId={course.id} ctx={ctx} refreshKey={course} />
          </div>
        </div>
      </div>

      {/* Assign Course Modal */}
      {showAssign && (
        <Modal
          title="Giao khóa học"
          description="Chọn phòng ban hoặc từng nhân viên, kèm hạn hoàn thành."
          onClose={() => setShowAssign(false)}
          onSubmit={handleAssign}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowAssign(false)}
                className={btnSecondary}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={assign.busy}
                className={btnPrimary}
              >
                {assign.busy ? 'Đang lưu…' : 'Giao khóa học'}
              </button>
            </>
          }
        >
          <div className="space-y-4">
            <fieldset>
              <legend className="mb-1.5 text-[12px] font-medium text-muted">
                Theo phòng ban
              </legend>
              <div className="flex flex-wrap gap-2">
                {departments.map((d) => {
                  const checked = selectedDeptIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
                        checked
                          ? 'border-navy bg-subtle text-ink'
                          : 'border-line text-body hover:bg-wash'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedDeptIds((prev) =>
                            prev.includes(d.id)
                              ? prev.filter((x) => x !== d.id)
                              : [...prev, d.id],
                          )
                        }
                        className="accent-navy"
                      />
                      {d.name}
                    </label>
                  );
                })}
              </div>
            </fieldset>

            <fieldset>
              <legend className="mb-1.5 flex w-full items-baseline justify-between text-[12px] font-medium text-muted">
                <span>Hoặc chọn từng nhân viên</span>
                <span className="type-figure">
                  {selectedUserIds.length} đã chọn
                </span>
              </legend>
              <div className="max-h-52 divide-y divide-line overflow-y-auto rounded-xl border border-line">
                {users.map((u) => (
                  <label
                    key={u.id}
                    className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-[13px] hover:bg-wash"
                  >
                    <input
                      type="checkbox"
                      checked={selectedUserIds.includes(u.id)}
                      onChange={() =>
                        setSelectedUserIds((prev) =>
                          prev.includes(u.id)
                            ? prev.filter((x) => x !== u.id)
                            : [...prev, u.id],
                        )
                      }
                      className="accent-navy"
                    />
                    <span className="min-w-0 truncate">
                      <span className="text-ink">{u.fullName}</span>{' '}
                      <span className="text-[12px] text-muted">{u.email}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <Field label="Hạn hoàn thành" htmlFor="assign-deadline">
              <input
                id="assign-deadline"
                type="date"
                value={assignDeadline}
                onChange={(e) => setAssignDeadline(e.target.value)}
                className={`${inputCls} type-figure`}
              />
            </Field>

            <ErrorText message={assign.error} />
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
