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
import {
  DateBlock,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
} from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { addMonths, daysFromToday } from '@/lib/dates';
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
  'h-10 rounded-full border border-line-strong bg-white px-4 text-[15px] text-ink';

export default function TrainingSessionsPage() {
  const [sessions, setSessions] = useState<any[]>([]);
  const [myRegs, setMyRegs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'calendar' | 'list' | 'my'>('list');
  const [calendarMode, setCalendarMode] = useState<'week' | 'month'>('week');
  const [anchorDate, setAnchorDate] = useState(new Date());
  const [formatFilter, setFormatFilter] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [selected, setSelected] = useState<any>(null);
  // The panel stays on the page until its closing animation ends
  const [closing, setClosing] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState('');

  const openDetail = (session: any) => {
    setErr('');
    setSelected(session);
    setClosing(false);
  };
  const closeDetail = () => {
    setErr('');
    setClosing(true);
  };

  // The topic filter asks on every keystroke: only the newest answer may be shown
  const latestLoad = useRef(0);

  const load = useCallback(async () => {
    const call = ++latestLoad.current;
    setLoading(true);
    setLoadError('');
    try {
      const params = new URLSearchParams();
      if (formatFilter) params.set('format', formatFilter);
      if (topicFilter) params.set('topic', topicFilter);
      const [all, mine] = await Promise.all([
        apiFetch<any[]>(`/training-sessions?${params.toString()}`),
        apiFetch<any[]>('/training-sessions/my'),
      ]);
      if (call !== latestLoad.current) return;
      setSessions(all);
      setMyRegs(mine);
    } catch (e: any) {
      if (call !== latestLoad.current) return;
      setLoadError(e.message || 'Kiểm tra kết nối mạng rồi thử lại.');
    } finally {
      if (call === latestLoad.current) setLoading(false);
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
          ? 'Đã đăng ký lớp. Lịch học nằm trong Lớp của tôi.'
          : reg.status === 'WAITLISTED'
            ? 'Lớp đã đủ chỗ. Bạn đang ở trong danh sách chờ.'
            : 'Đã gửi đăng ký. HR sẽ xác nhận chỗ cho bạn.',
      );
      await load();
      closeDetail();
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
      closeDetail();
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
    if (calendarMode === 'month') {
      setAnchorDate(addMonths(anchorDate, dir));
      return;
    }
    const d = new Date(anchorDate);
    d.setDate(d.getDate() + dir * 7);
    setAnchorDate(d);
  };

  const isOver = (session: any) => daysFromToday(session.sessionDate) < 0;
  const upcoming = sessions.filter((s) => !isOver(s));
  const past = sessions.filter(isOver).reverse();
  // The API returns the viewer's registrations latest first.
  const myUpcoming = myRegs.filter((r) => !isOver(r.session)).reverse();
  const myPast = myRegs.filter((r) => isOver(r.session));

  const today = new Date();
  const shownDays = calendarMode === 'week' ? weekDays : monthDays;
  const periodIsEmpty = shownDays.every((d) => sessionsOnDay(d).length === 0);
  const nearest = upcoming[0] ?? past[0];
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
        onClick={() => openDetail(s)}
        className={`block w-full rounded-lg border px-2 py-1.5 text-left transition-colors ${
          myReg
            ? 'border-success-line bg-success-soft text-success hover:border-success'
            : 'border-line bg-paper text-ink hover:border-ink'
        }`}
      >
        <span className="flex items-center gap-1 text-[13px] tabular-nums">
          {myReg && <Check size={10} weight="bold" aria-hidden="true" />}
          {s.startTime}
          {!compact && ` – ${s.endTime}`}
          {myReg && <span className="sr-only">(đã đăng ký)</span>}
        </span>
        <span
          className={`${compact ? 'line-clamp-1' : 'line-clamp-2'} block text-[13px] font-medium leading-snug`}
        >
          {s.title}
        </span>
      </button>
    );
  };

  return (
    <AppShell>
      <PageHeader
        title="Lớp Training"
        description="Chọn một lớp để xem chi tiết và đăng ký."
      >
        <Tabs
          label="Chế độ xem"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'list', label: 'Sắp tới', count: upcoming.length },
            { value: 'calendar', label: 'Lịch' },
            { value: 'my', label: 'Lớp của tôi', count: myUpcoming.length },
          ]}
        />
      </PageHeader>

      {msg && (
        <div
          role="status"
          className="mb-5 rounded-xl border border-success-line bg-success-soft px-4 py-3 text-[15px] text-success"
        >
          {msg}
        </div>
      )}
      {/* An open class sheet covers this line and shows the error itself */}
      {err && !selected && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-[15px] text-danger"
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
              placeholder="Lọc theo chủ đề"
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
                  className="min-w-40 text-center text-[14px] font-medium tabular-nums text-ink"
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
                className="btn-secondary h-10 px-4 text-[14px]"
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

      {tab === 'calendar' && !loading && periodIsEmpty && (
        <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-muted">
          {calendarMode === 'week' ? `Tuần ${periodLabel}` : periodLabel} không
          có lớp nào.
          {nearest && (
            <button
              type="button"
              onClick={() => setAnchorDate(new Date(nearest.sessionDate))}
              className="font-medium text-navy underline"
            >
              Đến lớp gần nhất
            </button>
          )}
        </p>
      )}

      {loadError ? (
        <Panel>
          <LoadError message={loadError} onRetry={load} />
        </Panel>
      ) : loading && sessions.length === 0 && myRegs.length === 0 ? (
        <Panel flush>
          <ListSkeleton />
        </Panel>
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
                      <span className="px-1 text-[13px] tabular-nums text-muted/60">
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
                      className={`mb-1 inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[13px] tabular-nums ${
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
        <div className="space-y-5">
          <Panel flush>
            {upcoming.length === 0 ? (
              <EmptyState
                icon={<CalendarBlank size={20} />}
                title={
                  topicFilter || formatFilter
                    ? 'Không có lớp nào khớp bộ lọc'
                    : 'Chưa có lớp nào sắp mở'
                }
                description={
                  topicFilter || formatFilter
                    ? 'Bỏ bớt chủ đề hoặc hình thức để xem thêm lớp.'
                    : 'Lớp mới hiện ở đây khi HR mở đăng ký.'
                }
              />
            ) : (
              <List>
                {upcoming.map((s) => (
                  <SessionRow
                    key={s.id}
                    session={s}
                    myReg={myRegBySession.get(s.id)}
                    onOpen={() => openDetail(s)}
                  />
                ))}
              </List>
            )}
          </Panel>
          {past.length > 0 && (
            <Panel title="Đã diễn ra" flush>
              <List>
                {past.map((s) => (
                  <SessionRow
                    key={s.id}
                    session={s}
                    myReg={myRegBySession.get(s.id)}
                    onOpen={() => openDetail(s)}
                    over
                  />
                ))}
              </List>
            </Panel>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <Panel flush>
            {myUpcoming.length === 0 ? (
              <EmptyState
                icon={<CalendarBlank size={20} />}
                title="Bạn không có lớp nào sắp tới"
                action={
                  <button
                    type="button"
                    onClick={() => setTab('list')}
                    className="btn-secondary h-10 px-5 text-[14px]"
                  >
                    Xem lớp sắp mở
                  </button>
                }
              />
            ) : (
              <List>
                {myUpcoming.map((r) => (
                  <RegistrationRow
                    key={r.id}
                    registration={r}
                    busy={busy}
                    onCancel={() => handleCancel(r.sessionId)}
                  />
                ))}
              </List>
            )}
          </Panel>
          {myPast.length > 0 && (
            <Panel title="Đã diễn ra" flush>
              <List>
                {myPast.map((r) => (
                  <RegistrationRow key={r.id} registration={r} />
                ))}
              </List>
            </Panel>
          )}
        </div>
      )}

      {selected && (
        <SessionDrawer
          session={selected}
          myReg={myRegBySession.get(selected.id)}
          busy={busy}
          error={err}
          over={isOver(selected)}
          closing={closing}
          onClose={closeDetail}
          onClosed={() => {
            setSelected(null);
            setClosing(false);
          }}
          onRegister={() => handleRegister(selected.id)}
          onCancel={() => handleCancel(selected.id)}
        />
      )}
    </AppShell>
  );
}

function SessionRow({
  session: s,
  myReg,
  over = false,
  onOpen,
}: {
  session: any;
  myReg: any;
  over?: boolean;
  onOpen: () => void;
}) {
  // A cancelled class says so, whatever the registration still holds
  const status =
    s.status === 'CANCELLED'
      ? s.status
      : (myReg?.status ?? (s.status === 'OPEN' ? null : s.status));
  return (
    <ListRow
      onClick={onOpen}
      lead={<DateBlock date={s.sessionDate} />}
      title={s.title}
      meta={
        <>
          <span className="tabular-nums">
            {s.startTime} đến {s.endTime}
          </span>
          <span>{FORMAT_LABEL[s.format] || s.format}</span>
          {s.trainer?.fullName && <span>{s.trainer.fullName}</span>}
          {!over && s.status === 'OPEN' && (
            <span className="tabular-nums">Còn {s.availableSeats} chỗ</span>
          )}
        </>
      }
      aside={status && !(over && !myReg) && <StatusBadge status={status} />}
    />
  );
}

function RegistrationRow({
  registration: r,
  busy = false,
  onCancel,
}: {
  registration: any;
  busy?: boolean;
  /** only for classes that have not taken place yet */
  onCancel?: () => void;
}) {
  const attendance = r.session.attendances?.[0];
  const cancelled = r.session.status === 'CANCELLED';
  const canCancel =
    onCancel &&
    !cancelled &&
    ['CONFIRMED', 'PENDING', 'WAITLISTED'].includes(r.status);
  return (
    <ListRow
      lead={<DateBlock date={r.session.sessionDate} />}
      title={r.session.title}
      meta={
        <>
          <span className="tabular-nums">
            {r.session.startTime} đến {r.session.endTime}
          </span>
          {r.session.locationOrLink && (
            <span className="break-all">{r.session.locationOrLink}</span>
          )}
        </>
      }
      aside={
        <>
          <StatusBadge
            status={cancelled ? 'CANCELLED' : (attendance?.status ?? r.status)}
          />
          {canCancel && (
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="btn-secondary h-10 px-4 text-[14px]"
            >
              Hủy đăng ký
            </button>
          )}
        </>
      }
    />
  );
}

/** Right-side sheet with session details and the register / cancel action. */
function SessionDrawer({
  session: s,
  myReg,
  busy,
  error,
  over,
  closing,
  onClose,
  onClosed,
  onRegister,
  onCancel,
}: {
  session: any;
  myReg: any;
  busy: boolean;
  /** why the last sign-up or cancellation was refused */
  error: string;
  /** the day of the class has passed */
  over: boolean;
  /** on its way out: plays the closing animation, then calls onClosed */
  closing: boolean;
  onClose: () => void;
  onClosed: () => void;
  onRegister: () => void;
  onCancel: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Focus goes back to the row as soon as the panel starts to leave
  useEffect(() => {
    if (closing) return;
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.({ preventScroll: true });
    };
  }, [closing]);

  // Cancelled or already taken place: details only
  const closed = over || ['CANCELLED', 'COMPLETED'].includes(s.status);

  const registrationEnded =
    Boolean(s.registrationDeadline) &&
    new Date(s.registrationDeadline).getTime() < Date.now();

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
          <span className="block tabular-nums text-[14px] text-muted">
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
          <span className="block break-words text-[14px] text-muted">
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
  ];
  if (!closed) {
    rows.push({
      icon: <Users size={15} />,
      label: 'Số chỗ còn',
      value: (
        <span className="tabular-nums">
          {s.availableSeats}/{s.capacity}
        </span>
      ),
    });
  }

  // Portal to <body>: the page container keeps a transform from its entrance
  // animation, which would otherwise trap `position: fixed` inside it.
  return createPortal(
    <div
      data-closing={closing}
      className={`fixed inset-0 z-50 flex justify-end overflow-hidden ${
        closing ? 'pointer-events-none' : ''
      }`}
    >
      <button
        type="button"
        aria-label="Đóng chi tiết lớp"
        tabIndex={-1}
        onClick={onClose}
        className="sheet-backdrop absolute inset-0 bg-ink/40"
      />
      <aside
        onAnimationEnd={(e) => {
          if (closing && e.target === e.currentTarget) onClosed();
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-drawer-title"
        className="sheet-right relative flex h-full w-full max-w-md flex-col bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            <p className="text-[14px] text-muted">{s.topic}</p>
            <h2
              id="session-drawer-title"
              className="mt-0.5 text-[18px] font-semibold leading-snug text-ink"
            >
              {s.title}
            </h2>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {over && s.status !== 'CANCELLED' ? (
                // Nothing changes the status once the day has passed: it is still "open" here
                <StatusBadge
                  status="COMPLETED"
                  labelOverride="Đã diễn ra"
                  toneOverride="neutral"
                />
              ) : (
                <StatusBadge status={s.status} />
              )}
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
          {!closed && !myReg && registrationEnded && (
            <p className="text-[14px] text-danger">
              Lớp này đã hết hạn đăng ký.
            </p>
          )}
          {s.description && (
            <p className="text-[14px] leading-relaxed text-body">
              {s.description}
            </p>
          )}
          {s.objectives && (
            <div className="flex gap-2 rounded-xl bg-gold-soft px-3.5 py-3 text-[14px] text-body">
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
                <dt className="w-24 shrink-0 text-[14px] text-muted">
                  {r.label}
                </dt>
                <dd className="min-w-0 flex-1 text-[14px] text-ink">
                  {r.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {error && (
          <p
            role="alert"
            className="border-t border-danger-line bg-danger-soft px-5 py-3 text-[14px] text-danger"
          >
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 border-t border-line px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary px-4 py-2 text-[14px]"
          >
            Đóng
          </button>
          {closed ? null : myReg ? (
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="btn-secondary px-4 py-2 text-[14px] text-danger"
            >
              Hủy đăng ký
            </button>
          ) : (
            <button
              type="button"
              disabled={busy || registrationEnded}
              onClick={onRegister}
              className="btn-primary px-4 py-2 text-[14px]"
            >
              {busy
                ? 'Đang gửi'
                : s.status === 'FULL'
                  ? 'Vào danh sách chờ'
                  : 'Đăng ký'}
            </button>
          )}
        </div>
      </aside>
    </div>,
    document.body,
  );
}
