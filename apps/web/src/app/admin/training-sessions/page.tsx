'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarBlank,
  Check,
  CheckCircle,
  Copy,
  DownloadSimple,
  MapPin,
  PencilSimple,
  Plus,
  Users,
  VideoCamera,
  X,
} from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import {
  EmptyState,
  PageHeader,
  Panel,
  StatTile,
  Tabs,
} from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiDownloadFile, apiFetch } from '@/lib/api';
import {
  btnPrimary,
  btnPrimarySm,
  btnSecondary,
  btnSecondarySm,
  Field,
  iconBtn,
  inputCls,
  Modal,
  tableCls,
  TableSkeleton,
  tdCls,
  thCls,
  theadCls,
  Toolbar,
  trCls,
} from '../_components/ui';

interface TrainerOption {
  id: string;
  fullName: string;
  email: string;
}

interface SessionItem {
  id: string;
  title: string;
  topic: string | null;
  description: string | null;
  sessionDate: string;
  startTime: string;
  endTime: string;
  format: 'ONLINE' | 'OFFLINE';
  locationOrLink: string | null;
  capacity: number;
  requireApproval: boolean;
  confirmedCount?: number;
  availableSeats?: number;
  status: string;
  trainer: { id: string; fullName: string } | null;
}

const EMPTY_FORM = {
  title: '',
  topic: '',
  description: '',
  sessionDate: '',
  startTime: '09:00',
  endTime: '11:00',
  format: 'OFFLINE' as 'ONLINE' | 'OFFLINE',
  locationOrLink: '',
  maxCapacity: 25,
  approvalMode: 'AUTO' as 'AUTO' | 'MANUAL',
  trainerId: '',
  status: 'OPEN',
};

export default function AdminTrainingSessionsPage() {
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [trainers, setTrainers] = useState<TrainerOption[]>([]);
  const [loading, setLoading] = useState(true);

  /* Create/Edit Modal */
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: '',
    topic: '',
    description: '',
    sessionDate: '',
    startTime: '09:00',
    endTime: '11:00',
    format: 'OFFLINE' as 'ONLINE' | 'OFFLINE',
    locationOrLink: '',
    maxCapacity: 25,
    approvalMode: 'AUTO' as 'AUTO' | 'MANUAL',
    trainerId: '',
    status: 'OPEN',
  });
  const [submitting, setSubmitting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');

  /* Detail / Attendance Modal */
  const [detailSession, setDetailSession] = useState<any>(null);
  const [attendanceMap, setAttendanceMap] = useState<
    Record<string, { status: 'PRESENT' | 'ABSENT'; note: string }>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [sess, usersRes] = await Promise.all([
        apiFetch<SessionItem[]>('/training-sessions?includeDraft=true'),
        apiFetch<any>('/users?limit=100'),
      ]);
      setSessions(sess);
      const userList = Array.isArray(usersRes)
        ? usersRes
        : usersRes.items || [];
      setTrainers(userList);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setShowCreate(true);
  }

  function openEdit(sess: SessionItem) {
    setEditingId(sess.id);
    setForm({
      title: sess.title,
      topic: sess.topic ?? '',
      description: sess.description ?? '',
      sessionDate: sess.sessionDate.slice(0, 10),
      startTime: sess.startTime,
      endTime: sess.endTime,
      format: sess.format,
      locationOrLink: sess.locationOrLink ?? '',
      maxCapacity: sess.capacity,
      approvalMode: sess.requireApproval ? 'MANUAL' : 'AUTO',
      trainerId: sess.trainer?.id ?? '',
      status: sess.status,
    });
    setFormError('');
    setShowCreate(true);
  }

  // The form keeps its own field names; the API expects capacity / requireApproval.
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFormError('');
    const payload = {
      title: form.title,
      topic: form.topic,
      description: form.description || null,
      sessionDate: form.sessionDate,
      startTime: form.startTime,
      endTime: form.endTime,
      format: form.format,
      locationOrLink: form.locationOrLink || null,
      capacity: Number(form.maxCapacity),
      requireApproval: form.approvalMode === 'MANUAL',
      trainerId: form.trainerId || null,
    };
    try {
      if (editingId) {
        await apiFetch(`/training-sessions/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/training-sessions', {
          method: 'POST',
          body: JSON.stringify({ ...payload, status: form.status }),
        });
      }
      setShowCreate(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      load();
    } catch (err: any) {
      setFormError(
        err?.message || 'Không lưu được lớp. Kiểm tra lại thông tin.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClone(id: string) {
    await apiFetch(`/training-sessions/${id}/clone`, { method: 'POST' });
    load();
  }

  async function handleStatusChange(id: string, status: string) {
    await apiFetch(`/training-sessions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    load();
  }

  async function openDetail(id: string) {
    const detail = await apiFetch<any>(`/training-sessions/${id}`);
    setDetailSession(detail);
    const map: Record<string, { status: 'PRESENT' | 'ABSENT'; note: string }> =
      {};
    detail.registrations?.forEach((r: any) => {
      const existing = detail.attendances?.find(
        (a: any) => a.userId === r.userId,
      );
      map[r.userId] = {
        status: existing?.status === 'ABSENT' ? 'ABSENT' : 'PRESENT',
        note: existing?.note || '',
      };
    });
    setAttendanceMap(map);
  }

  async function reviewReg(regId: string, decision: 'CONFIRMED' | 'REJECTED') {
    await apiFetch(`/training-sessions/registrations/${regId}`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    });
    if (detailSession) openDetail(detailSession.id);
  }

  async function saveAttendance() {
    if (!detailSession) return;
    const confirmedUsers = (detailSession.registrations || []).filter(
      (r: any) => r.status === 'CONFIRMED',
    );
    const records = confirmedUsers.map((r: any) => ({
      userId: r.userId,
      status: attendanceMap[r.userId]?.status || 'PRESENT',
      note: attendanceMap[r.userId]?.note || undefined,
    }));
    await apiFetch(`/training-sessions/${detailSession.id}/attendance`, {
      method: 'POST',
      body: JSON.stringify({ records }),
    });
    openDetail(detailSession.id);
  }

  /* ---- view split (presentation only) ---- */
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming');
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const isUpcoming = (s: SessionItem) =>
    new Date(s.sessionDate).getTime() >= todayStart.getTime();
  const upcoming = sessions
    .filter(isUpcoming)
    .sort(
      (a, b) =>
        new Date(a.sessionDate).getTime() - new Date(b.sessionDate).getTime(),
    );
  const past = sessions
    .filter((s) => !isUpcoming(s))
    .sort(
      (a, b) =>
        new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime(),
    );
  const visible = view === 'upcoming' ? upcoming : past;
  const openCount = sessions.filter((s) => s.status === 'OPEN').length;
  const draftCount = sessions.filter((s) => s.status === 'DRAFT').length;
  const upcomingSeats = upcoming.reduce(
    (sum, s) => sum + (s.confirmedCount ?? 0),
    0,
  );

  const regs: any[] = detailSession?.registrations ?? [];
  const confirmedCount = regs.filter((r) => r.status === 'CONFIRMED').length;
  const pendingCount = regs.filter((r) => r.status === 'PENDING').length;
  const presentCount = regs.filter(
    (r) =>
      r.status === 'CONFIRMED' &&
      (attendanceMap[r.userId]?.status || 'PRESENT') === 'PRESENT',
  ).length;

  return (
    <AppShell requireMentor>
      <PageHeader
        title="Lớp training"
        description="Lên lịch lớp trực tiếp, duyệt đăng ký, điểm danh và xuất danh sách."
        actions={
          <button type="button" onClick={openCreate} className={btnPrimary}>
            <Plus size={15} />
            Tạo lớp
          </button>
        }
      />

      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile
            label="Lớp sắp tới"
            value={loading ? '—' : upcoming.length}
          />
          <StatTile label="Đang mở đăng ký" value={loading ? '—' : openCount} />
          <StatTile
            label="Lượt đăng ký lớp sắp tới"
            value={loading ? '—' : upcomingSeats}
          />
          <StatTile
            label="Bản nháp"
            value={loading ? '—' : draftCount}
            hint={draftCount > 0 ? 'Chưa mở cho học viên' : undefined}
          />
        </div>

        <Panel flush>
          <Toolbar>
            <Tabs
              label="Thời gian"
              value={view}
              onChange={setView}
              items={[
                { value: 'upcoming', label: 'Sắp tới', count: upcoming.length },
                { value: 'past', label: 'Đã diễn ra', count: past.length },
              ]}
            />
          </Toolbar>
          {loading ? (
            <TableSkeleton />
          ) : visible.length === 0 ? (
            <EmptyState
              icon={<CalendarBlank size={20} />}
              title={
                view === 'upcoming'
                  ? 'Chưa có lớp sắp tới'
                  : 'Chưa có lớp nào đã diễn ra'
              }
              description={
                view === 'upcoming'
                  ? 'Tạo lớp mới hoặc nhân bản một lớp cũ.'
                  : undefined
              }
              action={
                view === 'upcoming' && (
                  <button
                    type="button"
                    onClick={openCreate}
                    className={btnPrimary}
                  >
                    <Plus size={15} />
                    Tạo lớp
                  </button>
                )
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead className={theadCls}>
                  <tr>
                    <th className={thCls}>Ngày</th>
                    <th className={thCls}>Lớp & chủ đề</th>
                    <th className={thCls}>Hình thức</th>
                    <th className={thCls}>Giảng viên</th>
                    <th className={`${thCls} text-right`}>Sĩ số</th>
                    <th className={thCls}>Trạng thái</th>
                    <th className={`${thCls} text-right`}>Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {visible.map((s) => {
                    const d = new Date(s.sessionDate);
                    const reg = s.confirmedCount ?? 0;
                    return (
                      <tr key={s.id} className={trCls}>
                        <td className={tdCls}>
                          <span className="flex w-12 flex-col items-center rounded-lg bg-gold-soft py-1 text-ink">
                            <span className="font-mono text-[10px] text-gold-deep">
                              Th{d.getMonth() + 1}
                            </span>
                            <span className="type-figure text-[17px] font-semibold leading-none">
                              {d.getDate()}
                            </span>
                          </span>
                        </td>
                        <td className={tdCls}>
                          <p className="font-medium text-ink">{s.title}</p>
                          <p className="type-figure text-[12px] text-muted">
                            {s.startTime}–{s.endTime}
                            {s.topic && (
                              <span className="font-sans"> · {s.topic}</span>
                            )}
                          </p>
                        </td>
                        <td className={tdCls}>
                          <span className="inline-flex items-center gap-1.5 text-[12px] text-body">
                            {s.format === 'ONLINE' ? (
                              <VideoCamera size={14} aria-hidden="true" />
                            ) : (
                              <MapPin size={14} aria-hidden="true" />
                            )}
                            {s.format === 'ONLINE' ? 'Online' : 'Offline'}
                          </span>
                        </td>
                        <td className={`${tdCls} text-[12px] text-body`}>
                          {s.trainer?.fullName || '—'}
                        </td>
                        <td className={`${tdCls} text-right`}>
                          <span className="type-figure text-ink">
                            {reg}
                            <span className="text-muted">/{s.capacity}</span>
                          </span>
                        </td>
                        <td className={tdCls}>
                          <StatusBadge status={s.status} />
                        </td>
                        <td className={`${tdCls} text-right`}>
                          <div className="flex items-center justify-end gap-1">
                            {s.status === 'DRAFT' && (
                              <button
                                type="button"
                                onClick={() => handleStatusChange(s.id, 'OPEN')}
                                className={btnPrimarySm}
                              >
                                Mở đăng ký
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => openEdit(s)}
                              className={btnSecondarySm}
                            >
                              <PencilSimple size={13} />
                              Sửa
                            </button>
                            <button
                              type="button"
                              onClick={() => openDetail(s.id)}
                              className={btnSecondarySm}
                            >
                              <Users size={13} />
                              Đăng ký & điểm danh
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                apiDownloadFile(
                                  `/training-sessions/${s.id}/export`,
                                  `lop-training-${s.id}.xlsx`,
                                )
                              }
                              className={iconBtn}
                              aria-label="Xuất danh sách Excel"
                              title="Xuất danh sách Excel"
                            >
                              <DownloadSimple size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleClone(s.id)}
                              className={iconBtn}
                              aria-label="Nhân bản lớp"
                              title="Nhân bản lớp"
                            >
                              <Copy size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <Modal
          size="lg"
          title={editingId ? 'Sửa lớp training' : 'Tạo lớp training'}
          onClose={() => setShowCreate(false)}
          onSubmit={handleSubmit}
          footer={
            <>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className={btnSecondary}
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={submitting}
                className={btnPrimary}
              >
                {submitting
                  ? 'Đang lưu…'
                  : editingId
                    ? 'Lưu thay đổi'
                    : 'Tạo lớp'}
              </button>
            </>
          }
        >
          {formError && (
            <p
              role="alert"
              className="mb-3 rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-[13px] text-danger"
            >
              {formError}
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
            <Field label="Tên lớp học *" className="sm:col-span-6">
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Chủ đề" className="sm:col-span-3">
              <input
                value={form.topic}
                onChange={(e) => setForm({ ...form, topic: e.target.value })}
                className={inputCls}
              />
            </Field>
            <Field label="Giảng viên / Mentor" className="sm:col-span-3">
              <select
                value={form.trainerId}
                onChange={(e) =>
                  setForm({ ...form, trainerId: e.target.value })
                }
                className={inputCls}
              >
                <option value="">Chọn giảng viên</option>
                {trainers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Ngày tổ chức *" className="sm:col-span-2">
              <input
                type="date"
                required
                value={form.sessionDate}
                onChange={(e) =>
                  setForm({ ...form, sessionDate: e.target.value })
                }
                className={`${inputCls} type-figure`}
              />
            </Field>
            <Field label="Bắt đầu *" className="sm:col-span-2">
              <input
                type="time"
                required
                value={form.startTime}
                onChange={(e) =>
                  setForm({ ...form, startTime: e.target.value })
                }
                className={`${inputCls} type-figure`}
              />
            </Field>
            <Field label="Kết thúc *" className="sm:col-span-2">
              <input
                type="time"
                required
                value={form.endTime}
                onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                className={`${inputCls} type-figure`}
              />
            </Field>
            <Field label="Hình thức" className="sm:col-span-2">
              <select
                value={form.format}
                onChange={(e) =>
                  setForm({
                    ...form,
                    format: e.target.value as 'ONLINE' | 'OFFLINE',
                  })
                }
                className={inputCls}
              >
                <option value="OFFLINE">Offline</option>
                <option value="ONLINE">Online</option>
              </select>
            </Field>
            <Field label="Sĩ số tối đa" className="sm:col-span-2">
              <input
                type="number"
                min={1}
                value={form.maxCapacity}
                onChange={(e) =>
                  setForm({ ...form, maxCapacity: Number(e.target.value) })
                }
                className={`${inputCls} type-figure`}
              />
            </Field>
            <Field label="Duyệt đăng ký" className="sm:col-span-2">
              <select
                value={form.approvalMode}
                onChange={(e) =>
                  setForm({
                    ...form,
                    approvalMode: e.target.value as 'AUTO' | 'MANUAL',
                  })
                }
                className={inputCls}
              >
                <option value="AUTO">Tự động</option>
                <option value="MANUAL">Thủ công</option>
              </select>
            </Field>
            <Field
              label="Địa điểm / Link Google Meet"
              className="sm:col-span-6"
            >
              <input
                value={form.locationOrLink}
                onChange={(e) =>
                  setForm({ ...form, locationOrLink: e.target.value })
                }
                placeholder="Phòng họp A2 hoặc https://meet.google.com/…"
                className={inputCls}
              />
            </Field>
            <Field label="Mô tả nội dung" className="sm:col-span-6">
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                className={inputCls}
              />
            </Field>
          </div>
        </Modal>
      )}

      {/* Detail & Attendance Modal */}
      {detailSession && (
        <Modal
          size="lg"
          title={detailSession.title}
          description={
            <span className="type-figure">
              {new Date(detailSession.sessionDate).toLocaleDateString('vi-VN')}{' '}
              · {detailSession.startTime}–{detailSession.endTime}
              <span className="font-sans">
                {' '}
                · {detailSession.locationOrLink || detailSession.format}
              </span>
            </span>
          }
          onClose={() => setDetailSession(null)}
          footer={
            <>
              <button
                type="button"
                onClick={() =>
                  apiDownloadFile(
                    `/training-sessions/${detailSession.id}/export`,
                    `lop-training-${detailSession.id}.xlsx`,
                  )
                }
                className={`${btnSecondary} mr-auto`}
              >
                <DownloadSimple size={15} />
                Xuất Excel
              </button>
              <button
                type="button"
                onClick={() => setDetailSession(null)}
                className={btnSecondary}
              >
                Đóng
              </button>
              {regs.length > 0 && (
                <button
                  type="button"
                  onClick={saveAttendance}
                  className={btnPrimary}
                >
                  <CheckCircle size={15} />
                  Lưu điểm danh
                </button>
              )}
            </>
          }
        >
          {regs.length === 0 ? (
            <EmptyState
              compact
              icon={<Users size={20} />}
              title="Chưa có học viên đăng ký"
            />
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-muted">
                <span>
                  Đã xác nhận{' '}
                  <span className="type-figure font-semibold text-ink">
                    {confirmedCount}
                  </span>
                </span>
                <span>
                  Chờ duyệt{' '}
                  <span
                    className={`type-figure font-semibold ${pendingCount > 0 ? 'text-warn' : 'text-ink'}`}
                  >
                    {pendingCount}
                  </span>
                </span>
                <span>
                  Có mặt{' '}
                  <span className="type-figure font-semibold text-ink">
                    {presentCount}/{confirmedCount}
                  </span>
                </span>
              </div>
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className={tableCls}>
                  <thead className={theadCls}>
                    <tr>
                      <th className={thCls}>Học viên</th>
                      <th className={thCls}>Đăng ký</th>
                      <th className={thCls}>Điểm danh</th>
                      <th className={thCls}>Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {regs.map((r: any) => (
                      <tr key={r.id} className={trCls}>
                        <td className={tdCls}>
                          <p className="font-medium text-ink">
                            {r.user.fullName}
                          </p>
                          <p className="text-[12px] text-muted">
                            {r.user.email}
                          </p>
                        </td>
                        <td className={tdCls}>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <StatusBadge status={r.status} />
                            {r.status === 'PENDING' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => reviewReg(r.id, 'CONFIRMED')}
                                  className="inline-flex items-center gap-1 rounded-full bg-success-soft px-2.5 py-0.5 text-[12px] font-medium text-success hover:bg-success-line"
                                >
                                  <Check size={12} />
                                  Duyệt
                                </button>
                                <button
                                  type="button"
                                  onClick={() => reviewReg(r.id, 'REJECTED')}
                                  className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2.5 py-0.5 text-[12px] font-medium text-danger hover:bg-danger-line"
                                >
                                  <X size={12} />
                                  Từ chối
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                        <td className={tdCls}>
                          {r.status === 'CONFIRMED' ? (
                            <label>
                              <span className="sr-only">
                                Điểm danh {r.user.fullName}
                              </span>
                              <select
                                value={
                                  attendanceMap[r.userId]?.status || 'PRESENT'
                                }
                                onChange={(e) =>
                                  setAttendanceMap((prev) => ({
                                    ...prev,
                                    [r.userId]: {
                                      ...prev[r.userId],
                                      status: e.target.value as
                                        | 'PRESENT'
                                        | 'ABSENT',
                                    },
                                  }))
                                }
                                className={`${inputCls} w-auto py-1.5`}
                              >
                                <option value="PRESENT">Có mặt</option>
                                <option value="ABSENT">Vắng mặt</option>
                              </select>
                            </label>
                          ) : (
                            <span className="text-muted">—</span>
                          )}
                        </td>
                        <td className={tdCls}>
                          {r.status === 'CONFIRMED' && (
                            <label>
                              <span className="sr-only">
                                Ghi chú cho {r.user.fullName}
                              </span>
                              <input
                                value={attendanceMap[r.userId]?.note || ''}
                                onChange={(e) =>
                                  setAttendanceMap((prev) => ({
                                    ...prev,
                                    [r.userId]: {
                                      ...prev[r.userId],
                                      note: e.target.value,
                                    },
                                  }))
                                }
                                placeholder="Ghi chú…"
                                className={`${inputCls} py-1.5`}
                              />
                            </label>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Modal>
      )}
    </AppShell>
  );
}
