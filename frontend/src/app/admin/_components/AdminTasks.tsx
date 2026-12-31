'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarBlank,
  CheckCircle,
  CheckSquareOffset,
  ClipboardText,
  UserCirclePlus,
  UserPlus,
  WarningCircle,
} from '@phosphor-icons/react';
import { EmptyState, Panel } from '@/components/ui/layout';
import {
  DateBlock,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
} from '@/components/ui/list';
import { apiFetch } from '@/lib/api';
import { daysFromToday, deadlineLabel, formatDate } from '@/lib/dates';

const MAX_CLASSES = 4;
/** rows of the attention list before "Xem thêm" */
const ATTENTION_ROWS = 6;

interface AdminTaskData {
  essays: any[];
  submissions: any[];
  /** classes that have not taken place yet, nearest first */
  classes: any[];
  /** sign-ups waiting for approval; always empty for mentors */
  accounts: any[];
}

/** Work waiting for an admin or mentor: things to grade and the coming classes. */
export function useAdminTasks(canApprove: boolean) {
  const [data, setData] = useState<AdminTaskData | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [essays, submissions, sessions, accounts] = await Promise.all([
        apiFetch<any[]>('/quizzes/pending-review'),
        apiFetch<any[]>('/assignments/submissions?status=SUBMITTED'),
        apiFetch<any[]>('/training-sessions'),
        // Only ADMIN and HR may read these
        canApprove ? apiFetch<any[]>('/account-requests') : [],
      ]);
      setData({
        essays,
        submissions,
        accounts,
        classes: sessions.filter(
          (s) =>
            ['OPEN', 'FULL'].includes(s.status) &&
            daysFromToday(s.sessionDate) >= 0,
        ),
      });
    } catch (e: any) {
      setError(e?.message || 'Kiểm tra kết nối rồi thử lại.');
    }
  }, [canApprove]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, error, reload: load };
}

/**
 * "Trần Quốc Bảo, Nguyễn Thảo Vy và 2 người khác". `total` is for a list the API has cut
 * short.
 */
function peopleLabel(rows: any[], total?: number): string {
  const names = [...new Set(rows.map((r) => r.user.fullName as string))];
  const shown = names.slice(0, 2);
  const others = (total ?? names.length) - shown.length;
  return others > 0
    ? `${shown.join(', ')} và ${others} người khác`
    : shown.join(', ');
}

function oldestSubmission(rows: any[]): string {
  const oldest = Math.min(
    ...rows.map((r) => new Date(r.submittedAt).getTime()),
  );
  return `Chờ từ ${formatDate(new Date(oldest))}`;
}

/** What needs a decision today. Every row opens the place where it is dealt with. */
export function TaskPanel({
  tasks,
  overdue,
  error,
  onRetry,
  onShowOverdue,
  canApprove,
  className,
}: {
  tasks: AdminTaskData | null;
  /** from the unfiltered report; null while it loads */
  overdue: { total: number; people: number; learners: any[] } | null;
  error: string;
  onRetry: () => void;
  onShowOverdue: () => void;
  /** only ADMIN and HR may approve registrations */
  canApprove: boolean;
  className?: string;
}) {
  const icon = (node: React.ReactNode, tone = 'text-muted') => (
    <span aria-hidden="true" className={tone}>
      {node}
    </span>
  );

  function rows() {
    if (!tasks || !overdue) return [];
    const list: React.ReactNode[] = [];

    if (tasks.accounts.length > 0) {
      list.push(
        <ListRow
          key="accounts"
          href="/admin/users?tab=requests"
          lead={icon(<UserCirclePlus size={20} />)}
          title={`${tasks.accounts.length} tài khoản chờ duyệt`}
          meta={
            <span>{peopleLabel(tasks.accounts.map((a) => ({ user: a })))}</span>
          }
        />,
      );
    }
    if (overdue.total > 0) {
      const worst = overdue.learners[0];
      list.push(
        <ListRow
          key="overdue"
          onClick={onShowOverdue}
          lead={icon(<WarningCircle size={20} />, 'text-danger')}
          title={`${overdue.total} lượt học quá hạn`}
          meta={
            <>
              <span>{peopleLabel(overdue.learners, overdue.people)}</span>
              {worst && daysFromToday(worst.deadline) < 0 && (
                <span>Lâu nhất {-daysFromToday(worst.deadline)} ngày</span>
              )}
            </>
          }
        />,
      );
    }
    if (tasks.essays.length > 0) {
      list.push(
        <ListRow
          key="essays"
          href="/admin/grading?tab=essays"
          lead={icon(<CheckSquareOffset size={20} />)}
          title={`${tasks.essays.length} bài tự luận chờ chấm`}
          meta={
            <>
              <span>{peopleLabel(tasks.essays)}</span>
              <span>{oldestSubmission(tasks.essays)}</span>
            </>
          }
        />,
      );
    }
    if (tasks.submissions.length > 0) {
      list.push(
        <ListRow
          key="submissions"
          href="/admin/grading?tab=assignments"
          lead={icon(<ClipboardText size={20} />)}
          title={`${tasks.submissions.length} bài thực hành chờ chấm`}
          meta={
            <>
              <span>{peopleLabel(tasks.submissions)}</span>
              <span>{oldestSubmission(tasks.submissions)}</span>
            </>
          }
        />,
      );
    }
    if (canApprove) {
      for (const s of tasks.classes) {
        const waiting = s.registrations.filter(
          (r: any) => r.status === 'PENDING',
        ).length;
        if (waiting === 0) continue;
        list.push(
          <ListRow
            key={s.id}
            href={`/admin/training-sessions/${s.id}`}
            lead={icon(<UserPlus size={20} />)}
            title={`${waiting} đăng ký chờ duyệt`}
            meta={
              <>
                <span>{s.title}</span>
                <span>Ngày {formatDate(s.sessionDate)}</span>
              </>
            }
          />,
        );
      }
    }
    return list;
  }

  const items = rows();
  return (
    <Panel title="Việc cần xử lý" className={className} flush>
      {error ? (
        <LoadError message={error} onRetry={onRetry} />
      ) : !tasks || !overdue ? (
        <ListSkeleton />
      ) : items.length === 0 ? (
        <EmptyState
          icon={<CheckCircle size={20} />}
          title="Không có việc nào đang chờ"
          description="Bài cần chấm, tài khoản và đăng ký lớp cần duyệt, học viên quá hạn sẽ hiện ở đây."
        />
      ) : (
        <List>{items}</List>
      )}
    </Panel>
  );
}

export function UpcomingClassesPanel({
  classes,
  error,
  onRetry,
  className,
}: {
  classes: any[] | null;
  error: string;
  onRetry: () => void;
  className?: string;
}) {
  return (
    <Panel
      title="Lớp sắp tới"
      className={className}
      action={{ href: '/admin/training-sessions', label: 'Xem tất cả lớp' }}
      flush
    >
      {error ? (
        <LoadError message={error} onRetry={onRetry} />
      ) : !classes ? (
        <ListSkeleton />
      ) : classes.length === 0 ? (
        <EmptyState
          icon={<CalendarBlank size={20} />}
          title="Chưa có lớp nào sắp tới"
          description="Lớp đang mở đăng ký hoặc đã đủ chỗ sẽ hiện ở đây."
        />
      ) : (
        <List>
          {classes.slice(0, MAX_CLASSES).map((s) => (
            <ListRow
              key={s.id}
              href={`/admin/training-sessions/${s.id}`}
              lead={<DateBlock date={s.sessionDate} />}
              title={s.title}
              meta={
                <>
                  <span className="tabular-nums">
                    {s.startTime} đến {s.endTime}
                  </span>
                  <span className="tabular-nums">
                    {s.confirmedCount}/{s.capacity} chỗ
                  </span>
                  <span>
                    {s.format === 'ONLINE' ? 'Trực tuyến' : 'Trực tiếp'}
                  </span>
                </>
              }
            />
          ))}
        </List>
      )}
    </Panel>
  );
}

/** Learners who are late or behind, already sorted by the API with the most urgent first. */
export function AttentionPanel({
  learners,
  total,
  linkToCourse,
  className,
}: {
  learners: any[];
  total: number;
  /** mentors cannot open the course editor, so their rows are not links */
  linkToCourse: boolean;
  className?: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? learners : learners.slice(0, ATTENTION_ROWS);
  const hidden = learners.length - visible.length;

  return (
    <Panel
      title="Học viên cần theo dõi"
      description={
        total > 0
          ? `${total} lượt học quá hạn hoặc dưới 50%, gấp nhất trước`
          : undefined
      }
      className={className}
      flush
    >
      {learners.length === 0 ? (
        <EmptyState
          compact
          icon={<CheckCircle size={20} />}
          title="Mọi học viên đều đúng tiến độ"
          description="Không có ai quá hạn hoặc dưới 50%."
        />
      ) : (
        <>
          <List>
            {visible.map((a) => (
              <ListRow
                key={a.id}
                href={
                  linkToCourse
                    ? `/admin/courses/${a.course.id}?tab=learners`
                    : undefined
                }
                title={a.user.fullName}
                meta={
                  <>
                    <span className="w-full text-body">{a.course.title}</span>
                    <span className="tabular-nums">
                      Tiến độ {Math.round(a.progressPct)}%
                    </span>
                    {a.user.profile?.department?.name && (
                      <span>{a.user.profile.department.name}</span>
                    )}
                  </>
                }
                aside={
                  a.deadline && (
                    <span
                      className={`text-[14px] tabular-nums ${a.overdue ? 'font-medium text-danger' : 'text-body'}`}
                    >
                      {a.overdue && daysFromToday(a.deadline) === 0
                        ? 'Quá hạn hôm nay'
                        : deadlineLabel(a.deadline)}
                    </span>
                  )
                }
              />
            ))}
          </List>
          {hidden > 0 && (
            <button
              type="button"
              onClick={() => setShowAll(true)}
              className="h-12 w-full border-t border-line text-[14px] font-medium text-navy transition-colors hover:bg-wash"
            >
              Xem thêm {hidden} lượt
            </button>
          )}
          {hidden === 0 && total > learners.length && (
            <p className="border-t border-line px-5 py-4 text-[14px] text-muted">
              Còn {total - learners.length} lượt học nữa. Lọc theo phòng ban
              hoặc khóa học để xem.
            </p>
          )}
        </>
      )}
    </Panel>
  );
}
