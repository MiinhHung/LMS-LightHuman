'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { CalendarBlank, Plus } from '@phosphor-icons/react';
import { btnPrimary } from '@/app/admin/_components/ui';
import { EmptyState, PageHeader, Panel, Tabs } from '@/components/ui/layout';
import {
  DateBlock,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
} from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import {
  countByStatus,
  FORMAT_LABELS,
  splitByDate,
  type SessionSummary,
} from './session';
import { SessionBadge } from './SessionBadge';

type View = 'upcoming' | 'past';

function SessionRow({
  session,
  upcoming,
}: {
  session: SessionSummary;
  upcoming: boolean;
}) {
  const waiting = upcoming
    ? countByStatus(session.registrations, 'PENDING')
    : 0;
  return (
    <ListRow
      href={`/admin/training-sessions/${session.id}`}
      lead={<DateBlock date={session.sessionDate} />}
      title={session.title}
      meta={
        <>
          <span className="tabular-nums">
            {session.startTime} đến {session.endTime}
          </span>
          <span>{FORMAT_LABELS[session.format]}</span>
          <span className="tabular-nums">
            {session.confirmedCount}/{session.capacity} chỗ
          </span>
          {session.trainer && <span>{session.trainer.fullName}</span>}
        </>
      }
      aside={
        <>
          {waiting > 0 && (
            <StatusBadge
              status="PENDING"
              labelOverride={`${waiting} chờ duyệt`}
            />
          )}
          <SessionBadge session={session} />
        </>
      }
    />
  );
}

export function SessionList() {
  const { isAdminOrHr } = useAuth();
  const pathname = usePathname();
  const view: View =
    useSearchParams().get('view') === 'past' ? 'past' : 'upcoming';
  const [sessions, setSessions] = useState<SessionSummary[] | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      // The API only honours `includeDraft` for admins and HR
      setSessions(
        await apiFetch<SessionSummary[]>(
          '/training-sessions?includeDraft=true',
        ),
      );
    } catch (e) {
      setError(errorMessage(e, 'Kiểm tra kết nối rồi thử lại.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const show = (next: View) =>
    window.history.replaceState(
      null,
      '',
      next === 'past' ? '?view=past' : pathname,
    );
  const byDate = splitByDate(sessions ?? []);
  const createLink = isAdminOrHr && (
    <Link href="/admin/training-sessions/new" className={btnPrimary}>
      <Plus size={16} />
      Tạo lớp
    </Link>
  );

  const content = () => {
    if (error) return <LoadError message={error} onRetry={load} />;
    if (!sessions) return <ListSkeleton />;
    if (byDate[view].length === 0) {
      return (
        <EmptyState
          icon={<CalendarBlank size={20} />}
          title={
            view === 'upcoming'
              ? 'Chưa có lớp sắp tới'
              : 'Chưa có lớp nào đã diễn ra'
          }
          description={
            view === 'upcoming' && isAdminOrHr
              ? 'Tạo lớp mới, hoặc mở một lớp đã diễn ra để nhân bản.'
              : undefined
          }
        />
      );
    }
    return (
      <List>
        {byDate[view].map((s) => (
          <SessionRow key={s.id} session={s} upcoming={view === 'upcoming'} />
        ))}
      </List>
    );
  };

  return (
    <>
      <PageHeader
        title="Lớp Training"
        description="Chọn một lớp để điểm danh và xem người đăng ký."
        actions={createLink}
      />
      <div className="space-y-4">
        <Tabs
          label="Thời gian"
          value={view}
          onChange={show}
          items={[
            {
              value: 'upcoming',
              label: 'Sắp tới',
              count: sessions ? byDate.upcoming.length : undefined,
            },
            {
              value: 'past',
              label: 'Đã diễn ra',
              count: sessions ? byDate.past.length : undefined,
            },
          ]}
        />
        <Panel flush>{content()}</Panel>
      </div>
    </>
  );
}
