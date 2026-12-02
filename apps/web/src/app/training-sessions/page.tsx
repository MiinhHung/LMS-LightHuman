'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CalendarBlank,
  CaretLeft,
  CaretRight,
  Check,
  Clock,
  MapPin,
  Target,
  User,
  Users,
  VideoCamera,
  X,
} from '@phosphor-icons/react';
import { createPortal } from 'react-dom';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

function startOfWeek(date: Date) {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const FORMAT_LABEL: Record<string, string> = {
  ONLINE: 'Online',
  OFFLINE: 'Offline',
};

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const fieldClass =
  'rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] outline-none focus:border-ink';

/** Small "Th12 / 18" date block used in list rows. */
function DateBlock({ date }: { date: string }) {
  const d = new Date(date);
  return (
    <span className="flex w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-gold-soft py-1.5 text-ink">
      <span className="font-mono text-[10px] text-gold-deep">
        Th{d.getMonth() + 1}
      </span>
      <span className="type-figure text-[20px] font-semibold leading-none">
        {d.getDate()}
      </span>
    </span>
  );
}

export default function TrainingSessionsPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [myRegs, setMyRegs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'calendar' | 'list' | 'my'>('calendar');
  const [calendarMode, setCalendarMode] = useState<'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState(new Date());
  const [formatFilter, setFormatFilter] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [selected, setSelected] = useState<any>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (formatFilter) params.set('format', formatFilter);
      if (topicFilter) params.set('topic', topicFilter);
      const [all, mine] = await Promise.all([
        apiFetch<any[]>(`/training-sessions?${params.toString()}`),
        apiFetch<any[]>('/training-sessions/my'),
      ]);
      setSessions(all);
      setMyRegs(mine);
    } finally {
      setLoading(false);
    }
  }, [formatFilter, topicFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const myRegBySession = useMemo(() => {
    const map = new Map<string, any>();
    for (const r of myRegs) {
      if (r.status !== 'CANCELLED' && r.status !== 'REJECTED') {
        map.set(r.sessionId, r);
      }
    }
    return map;
  }, [myRegs]);

  const handleRegister = async (sessionId: string) => {
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      const reg = await apiFetch<any>(
        `/training-sessions/${sessionId}/register`,
        {
          method: 'POST',
        },
      );
      setMsg(
        reg.status === 'CONFIRMED'
          ? 'Đăng ký tham gia lớp thành công!'
          : reg.status === 'WAITLISTED'
            ? 'Lớp đã đủ chỗ, bạn đã được thêm vào danh sách chờ.'
            : 'Đã gửi yêu cầu đăng ký, vui lòng chờ Admin duyệt.',
      );
      await load();
      setSelected(null);
    } catch (e: any) {
      setErr(e.message || 'Đăng ký thất bại');
    } finally {
      setBusy(false);
    }
  };

  const { confirm: askConfirm } = useConfirmDialog();
  const handleCancel = async (sessionId: string) => {
    const ok = await askConfirm({
      title: 'Hủy đăng ký lớp?',
      message: 'Chỗ của bạn sẽ được nhường cho người trong danh sách chờ.',
      confirmLabel: 'Hủy đăng ký',
      cancelLabel: 'Giữ chỗ',
      tone: 'danger',
    });
    if (!ok) return;
    setBusy(true);
    setMsg('');
    setErr('');
    try {
      await apiFetch(`/training-sessions/${sessionId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Học viên chủ động hủy' }),
      });
      setMsg('Đã hủy đăng ký lớp Training.');
      await load();
      setSelected(null);
    } catch (e: any) {
      setErr(e.message || 'Không thể hủy đăng ký');
    } finally {
      setBusy(false);
    }
  };

  const weekDays = useMemo(() => {
    const start = startOfWeek(anchorDate);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  const monthDays = useMemo(() => {
    const y = anchorDate.getFullYear();
    const m = anchorDate.getMonth();
    const first = new Date(y, m, 1);
    const start = startOfWeek(first);
    // 5 rows normally; 6 when the month spills into a sixth week
    const lastDay = new Date(y, m + 1, 0);
    const span =
      Math.round((lastDay.getTime() - start.getTime()) / 86400000) + 1;
    const length = span > 35 ? 42 : 35;
    return Array.from({ length }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [anchorDate]);

  const sessionsOnDay = (day: Date) =>
    sessions.filter((s) => sameDay(new Date(s.sessionDate), day));

  const shiftAnchor = (dir: -1 | 1) => {
    const d = new Date(anchorDate);
    if (calendarMode === 'week') d.setDate(d.getDate() + dir * 7);
    else d.setMonth(d.getMonth() + dir);
    setAnchorDate(d);
  };

  const today = new Date();
  const periodLabel =
    calendarMode === 'week'
      ? `${weekDays[0].getDate()}/${weekDays[0].getMonth() + 1} – ${weekDays[6].getDate()}/${weekDays[6].getMonth() + 1}/${weekDays[6].getFullYear()}`
      : `Tháng ${anchorDate.getMonth() + 1}/${anchorDate.getFullYear()}`;

  const chip = (s: any, compact: boolean) => {
    const myReg = myRegBySession.get(s.id);
    return (
      <button
        key={s.id}
        type="button"
        onClick={() => setSelected(s)}
        className={`block w-full rounded-lg border px-2 py-1.5 text-left transition-colors ${
          myReg
            ? 'border-success-line bg-success-soft text-success hover:border-success'
            : 'border-line bg-paper text-ink hover:border-ink'
        }`}
      >
        <span className="flex items-center gap-1 font-mono text-[10px]">
          {myReg && <Check size={10} weight="bold" aria-hidden="true" />}
          {s.startTime}
          {!compact && ` – ${s.endTime}`}
          {myReg && <span className="sr-only">(đã đăng ký)</span>}
        </span>
        <span
          className={`${compact ? 'line-clamp-1' : 'line-clamp-2'} block text-[12px] font-medium leading-snug`}
        >
          {s.title}
        </span>
      </button>
    );
  };

  return (
    <AppShell>
      <PageHeader
        title="Lớp đào tạo"
        description="Lịch các lớp training kỹ năng nội bộ. Chọn một lớp để xem chi tiết và đăng ký."
      >
        <Tabs
          label="Chế độ xem"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'calendar', label: 'Lịch' },
            { value: 'list', label: 'Danh sách', count: sessions.length },
            { value: 'my', label: 'Lớp của tôi', count: myRegs.length },
          ]}
        />
      </PageHeader>

      {msg && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-success-line bg-success-soft px-4 py-3 text-[13px] text-success"
        >
          {msg}
        </div>
      )}
      {err && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-[13px] text-danger"
        >
          {err}
        </div>
      )}

      {/* Toolbar: filters + calendar navigation */}
      {tab !== 'my' && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <label htmlFor="topic-filter" className="sr-only">
              Lọc theo chủ đề
            </label>
            <input
              id="topic-filter"
              type="search"
              value={topicFilter}
              onChange={(e) => setTopicFilter(e.target.value)}
              placeholder="Lọc theo chủ đề..."
              className={`${fieldClass} w-48`}
            />
            <label htmlFor="format-filter" className="sr-only">
              Hình thức
            </label>
            <select
              id="format-filter"
              value={formatFilter}
              onChange={(e) => setFormatFilter(e.target.value)}
              className={fieldClass}
            >
              <option value="">Tất cả hình thức</option>
              <option value="ONLINE">Online</option>
              <option value="OFFLINE">Offline</option>
            </select>
          </div>

          {tab === 'calendar' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-full border border-line bg-white p-1">
                <button
                  type="button"
                  onClick={() => shiftAnchor(-1)}
                  aria-label={
                    calendarMode === 'week' ? 'Tuần trước' : 'Tháng trước'
                  }
                  className="rounded-full p-1.5 text-muted hover:bg-subtle hover:text-ink"
                >
                  <CaretLeft size={14} />
                </button>
                <span
                  aria-live="polite"
                  className="min-w-36 text-center font-mono text-[12px] font-medium text-ink"
                >
                  {periodLabel}
                </span>
                <button
                  type="button"
                  onClick={() => shiftAnchor(1)}
                  aria-label={
                    calendarMode === 'week' ? 'Tuần sau' : 'Tháng sau'
                  }
                  className="rounded-full p-1.5 text-muted hover:bg-subtle hover:text-ink"
                >
                  <CaretRight size={14} />
                </button>
              </div>
              <button
                type="button"
                onClick={() => setAnchorDate(new Date())}
                className="btn-secondary px-3.5 py-1.5 text-[13px]"
              >
                Hôm nay
              </button>
              <Tabs
                label="Phạm vi lịch"
                value={calendarMode}
                onChange={setCalendarMode}
                items={[
                  { value: 'week', label: 'Tuần' },
                  { value: 'month', label: 'Tháng' },
                ]}
              />
            </div>
          )}
        </div>
      )}

      {loading && sessions.length === 0 && myRegs.length === 0 ? (
        <div className="h-72 animate-pulse rounded-2xl bg-subtle" />
      ) : tab === 'calendar' ? (
        calendarMode === 'week' ? (
          <section
            aria-label={`Lịch tuần ${periodLabel}`}
            className="overflow-hidden rounded-2xl border border-line bg-white"
          >
            <div className="grid grid-cols-1 divide-y divide-line sm:grid-cols-7 sm:divide-x sm:divide-y-0">
              {weekDays.map((day, i) => {
                const items = sessionsOnDay(day);
                const isToday = sameDay(day, today);
                return (
                  <div key={day.toISOString()} className="flex flex-col">
                    <div
                      className={`flex items-center gap-2 border-b border-line px-3 py-2.5 sm:flex-col sm:items-start sm:gap-0.5 ${
                        isToday ? 'bg-gold-soft' : 'bg-wash'
                      }`}
                    >
                      <span className="text-[12px] font-medium text-muted">
                        {WEEKDAYS[i]}
                      </span>
                      <span
                        className={`type-figure text-[18px] font-semibold leading-none ${
                          isToday ? 'text-gold-deep' : 'text-ink'
                        }`}
                      >
                        {day.getDate()}
                        <span className="text-[12px] font-normal text-muted">
                          /{day.getMonth() + 1}
                        </span>
                      </span>
                      {isToday && <span className="sr-only">(hôm nay)</span>}
                    </div>
                    <div className="min-h-16 space-y-1.5 p-2 sm:min-h-56">
                      {items.length === 0 ? (
                        <span className="text-[12px] text-muted sm:sr-only">
                          Không có lớp
                        </span>
                      ) : (
                        items.map((s) => chip(s, false))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <section
            aria-label={`Lịch ${periodLabel}`}
            className="overflow-hidden rounded-2xl border border-line bg-white"
          >
            <div className="hidden grid-cols-7 border-b border-line bg-wash sm:grid">
              {WEEKDAYS.map((d) => (
                <div
                  key={d}
                  className="px-2 py-2 text-[12px] font-medium text-muted"
                >
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-7">
              {monthDays.map((day) => {
                const items = sessionsOnDay(day);
                const inMonth = day.getMonth() === anchorDate.getMonth();
                const isToday = sameDay(day, today);
                if (!inMonth && items.length === 0) {
                  return (
                    <div
                      key={day.toISOString()}
                      aria-hidden="true"
                      className="hidden min-h-24 border-b border-r border-line bg-wash p-1.5 sm:block"
                    >
                      <span className="px-1 font-mono text-[11px] text-muted/60">
                        {day.getDate()}
                      </span>
                    </div>
                  );
                }
                return (
                  <div
                    key={day.toISOString()}
                    className={`min-h-24 border-b border-r border-line p-1.5 ${
                      inMonth ? 'bg-white' : 'bg-wash'
                    } ${items.length === 0 ? 'hidden sm:block' : ''}`}
                  >
                    <span
                      className={`mb-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 font-mono text-[11px] ${
                        isToday
                          ? 'bg-ink font-semibold text-gold'
                          : inMonth
                            ? 'text-ink'
                            : 'text-muted'
                      }`}
                    >
                      {day.getDate()}
                      <span className="sm:hidden">/{day.getMonth() + 1}</span>
                    </span>
                    {isToday && <span className="sr-only">(hôm nay)</span>}
                    <div className="space-y-1">
                      {items.slice(0, 3).map((s) => chip(s, true))}
                      {items.length > 3 && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnchorDate(day);
                            setCalendarMode('week');
                          }}
                          className="px-1 text-[11px] font-medium text-navy hover:underline"
                        >
                          +{items.length - 3} lớp khác
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )
      ) : tab === 'list' ? (
        <Panel flush>
          {sessions.length === 0 ? (
            <EmptyState
              icon={<CalendarBlank size={20} />}
              title="Không có lớp phù hợp"
              description="Thử bỏ bớt bộ lọc chủ đề hoặc hình thức."
            />
          ) : (
            <ul className="divide-y divide-line">
              {sessions.map((s) => {
                const myReg = myRegBySession.get(s.id);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(s)}
                      className="flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-wash"
                    >
                      <DateBlock date={s.sessionDate} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-[11px] text-gold-deep">
                          {s.topic}
                        </span>
                        <span className="mt-0.5 block text-[14px] font-semibold text-ink">
                          {s.title}
                        </span>
                        {s.description && (
                          <span className="mt-0.5 line-clamp-1 block text-[13px] text-muted">
                            {s.description}
                          </span>
                        )}
                        <span className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Clock size={13} />
                            {s.startTime}–{s.endTime}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            {s.format === 'ONLINE' ? (
                              <VideoCamera size={13} />
                            ) : (
                              <MapPin size={13} />
                            )}
                            {s.locationOrLink ||
                              FORMAT_LABEL[s.format] ||
                              s.format}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Users size={13} />
                            Còn{' '}
                            <span className="font-mono">
                              {s.availableSeats}/{s.capacity}
                            </span>{' '}
                            chỗ
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <User size={13} />
                            {s.trainer?.fullName || 'Đang cập nhật'}
                          </span>
                        </span>
                      </span>
                      <StatusBadge status={myReg ? myReg.status : s.status} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>
      ) : (
        <Panel flush>
          {myRegs.length === 0 ? (
            <EmptyState
              icon={<CalendarBlank size={20} />}
              title="Bạn chưa đăng ký lớp nào"
              description="Xem lịch để chọn lớp phù hợp và đăng ký tham gia."
              action={
                <button
                  type="button"
                  onClick={() => setTab('calendar')}
                  className="btn-primary px-4 py-2 text-sm"
                >
                  Xem lịch
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-line">
              {myRegs.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <DateBlock date={r.session.sessionDate} />
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-ink">
                        {r.session.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap gap-x-3 text-[12px] text-muted">
                        <span className="font-mono">
                          {r.session.startTime}–{r.session.endTime}
                        </span>
                        {r.session.locationOrLink && (
                          <span className="truncate">
                            {r.session.locationOrLink}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <StatusBadge status={r.status} />
                    {r.session.attendances?.[0] && (
                      <StatusBadge status={r.session.attendances[0].status} />
                    )}
                    {(r.status === 'CONFIRMED' ||
                      r.status === 'PENDING' ||
                      r.status === 'WAITLISTED') && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleCancel(r.sessionId)}
                        className="btn-secondary px-3 py-1.5 text-[12px] text-danger"
                      >
                        Hủy đăng ký
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      )}

      {selected && (
        <SessionDrawer
          session={selected}
          myReg={myRegBySession.get(selected.id)}
          busy={busy}
          onClose={() => setSelected(null)}
          onRegister={() => handleRegister(selected.id)}
          onCancel={() => handleCancel(selected.id)}
        />
      )}
    </AppShell>
  );
}

/** Right-side sheet with session details and the register / cancel action. */
function SessionDrawer({
  session: s,
  myReg,
  busy,
  onClose,
  onRegister,
  onCancel,
}: {
  session: any;
  myReg: any;
  busy: boolean;
  onClose: () => void;
  onRegister: () => void;
  onCancel: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, []);

  const rows: {
    icon: React.ReactNode;
    label: string;
    value: React.ReactNode;
  }[] = [
    {
      icon: <CalendarBlank size={15} />,
      label: 'Thời gian',
      value: (
        <>
          {new Date(s.sessionDate).toLocaleDateString('vi-VN', {
            weekday: 'long',
            day: 'numeric',
            month: 'numeric',
            year: 'numeric',
          })}
          <span className="block font-mono text-[12px] text-muted">
            {s.startTime} – {s.endTime}
          </span>
        </>
      ),
    },
    {
      icon:
        s.format === 'ONLINE' ? (
          <VideoCamera size={15} />
        ) : (
          <MapPin size={15} />
        ),
      label: 'Hình thức',
      value: (
        <>
          {FORMAT_LABEL[s.format] || s.format}
          <span className="block break-words text-[12px] text-muted">
            {s.locationOrLink || 'Chưa cập nhật'}
          </span>
        </>
      ),
    },
    {
      icon: <User size={15} />,
      label: 'Trainer',
      value: s.trainer?.fullName || 'Đang cập nhật',
    },
    {
      icon: <Users size={15} />,
      label: 'Số chỗ còn',
      value: (
        <span className="font-mono">
          {s.availableSeats}/{s.capacity}
        </span>
      ),
    },
  ];

  // Portal to <body>: the page container keeps a transform from its entrance
  // animation, which would otherwise trap `position: fixed` inside it.
  return createPortal(
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Đóng chi tiết lớp"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-ink/40"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-drawer-title"
        className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-[11px] text-gold-deep">{s.topic}</p>
            <h2
              id="session-drawer-title"
              className="mt-0.5 text-[18px] font-semibold leading-snug text-ink"
            >
              {s.title}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <StatusBadge status={s.status} />
              {myReg && <StatusBadge status={myReg.status} />}
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-full p-1.5 text-muted hover:bg-subtle hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {s.description && (
            <p className="text-[14px] leading-relaxed text-body">
              {s.description}
            </p>
          )}
          {s.objectives && (
            <div className="flex gap-2 rounded-xl bg-gold-soft px-3.5 py-3 text-[13px] text-body">
              <Target
                size={16}
                className="mt-0.5 shrink-0 text-gold-deep"
                aria-hidden="true"
              />
              <p>
                <strong className="font-semibold text-ink">Mục tiêu:</strong>{' '}
                {s.objectives}
              </p>
            </div>
          )}
          <dl className="divide-y divide-line rounded-xl border border-line">
            {rows.map((r) => (
              <div key={r.label} className="flex gap-3 px-3.5 py-3">
                <span aria-hidden="true" className="mt-0.5 text-muted">
                  {r.icon}
                </span>
                <dt className="w-24 shrink-0 text-[12px] text-muted">
                  {r.label}
                </dt>
                <dd className="min-w-0 flex-1 text-[13px] text-ink">
                  {r.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary px-4 py-2 text-[13px]"
          >
            Đóng
          </button>
          {myReg ? (
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="btn-secondary px-4 py-2 text-[13px] text-danger"
            >
              Hủy đăng ký
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={onRegister}
              className="btn-primary px-4 py-2 text-[13px]"
            >
              {busy ? 'Đang xử lý...' : 'Đăng ký tham gia'}
            </button>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
