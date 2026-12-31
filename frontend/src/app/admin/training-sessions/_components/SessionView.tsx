'use client';

import React from 'react';
import Link from 'next/link';
import { Copy, DownloadSimple, PencilSimple } from '@phosphor-icons/react';
import {
  btnPrimary,
  btnSecondary,
  linkBtnDanger,
  Notice,
} from '@/app/admin/_components/ui';
import { useNotice } from '@/app/admin/_components/use-notice';
import { PageHeader, Panel } from '@/components/ui/layout';
import { ListSkeleton, LoadError } from '@/components/ui/list';
import { useAuth } from '@/lib/auth-context';
import { daysFromToday } from '@/lib/dates';
import { Attendance } from './Attendance';
import { Dropped, PendingRequests, Waitlist } from './Registrations';
import { groupRegistrations, type SessionDetail } from './session';
import { SessionBadge } from './SessionBadge';
import { SessionFacts } from './SessionFacts';
import { useSession } from './use-session';
import { useSessionActions } from './use-session-actions';

const BACK = { href: '/admin/training-sessions', label: 'Lớp Training' };

type Actions = ReturnType<typeof useSessionActions>;

function HeaderActions({
  session,
  actions,
  isAdmin,
}: {
  session: SessionDetail;
  actions: Actions;
  isAdmin: boolean;
}) {
  return (
    <>
      {isAdmin && session.status === 'DRAFT' && (
        <button
          type="button"
          disabled={actions.busy}
          onClick={actions.open}
          className={btnPrimary}
        >
          Mở đăng ký
        </button>
      )}
      {isAdmin && (
        <Link
          href={`/admin/training-sessions/${session.id}/edit`}
          className={btnSecondary}
        >
          <PencilSimple size={16} />
          Sửa
        </Link>
      )}
      <button
        type="button"
        disabled={actions.busy}
        onClick={actions.exportList}
        className={btnSecondary}
      >
        <DownloadSimple size={16} />
        Xuất Excel
      </button>
      {isAdmin && (
        <button
          type="button"
          disabled={actions.busy}
          onClick={actions.clone}
          className={btnSecondary}
        >
          <Copy size={16} />
          Nhân bản
        </button>
      )}
    </>
  );
}

function About({ session }: { session: SessionDetail }) {
  const parts = [
    { title: 'Mô tả', text: session.description },
    { title: 'Mục tiêu', text: session.objectives },
  ].filter((part) => part.text);
  if (parts.length === 0) return null;
  return (
    <Panel title="Nội dung lớp">
      <dl className="max-w-[68ch] space-y-3">
        {parts.map((part) => (
          <div key={part.title}>
            <dt className="text-[14px] text-muted">{part.title}</dt>
            <dd className="whitespace-pre-line text-[15px] text-body">
              {part.text}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function Loaded({
  session,
  reload,
  onSaved,
  loadError,
}: {
  session: SessionDetail;
  reload: () => Promise<void>;
  onSaved: (session: SessionDetail) => void;
  loadError: string;
}) {
  const { isAdminOrHr } = useAuth();
  const { notice, notify, clearNotice } = useNotice();
  const actions = useSessionActions(session, reload, notify);
  const groups = groupRegistrations(session.registrations);
  const upcoming =
    (session.status === 'OPEN' || session.status === 'FULL') &&
    daysFromToday(session.sessionDate) >= 0;

  return (
    <>
      <PageHeader
        back={BACK}
        title={session.title}
        actions={
          <HeaderActions
            session={session}
            actions={actions}
            isAdmin={isAdminOrHr}
          />
        }
      >
        <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[15px] text-muted">
          <SessionBadge session={session} />
          <span>{session.topic}</span>
        </p>
      </PageHeader>

      <div className="space-y-4">
        {loadError && (
          <Notice tone="danger">
            Chưa tải lại được dữ liệu mới. Hãy tải lại trang.
          </Notice>
        )}
        {notice && (
          <Notice tone={notice.tone} onDismiss={clearNotice}>
            {notice.text}
          </Notice>
        )}
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="xl:col-start-2 xl:row-start-1">
            <SessionFacts session={session} />
          </div>
          <div className="min-w-0 space-y-5 xl:col-start-1 xl:row-start-1">
            {groups.pending.length > 0 && (
              <PendingRequests
                pending={groups.pending}
                canReview={isAdminOrHr}
                cancelled={session.status === 'CANCELLED'}
                onReviewed={reload}
              />
            )}
            <Attendance
              session={session}
              confirmed={groups.confirmed}
              onSaved={onSaved}
            />
            {groups.waitlisted.length > 0 && (
              <Waitlist waitlisted={groups.waitlisted} promotes={upcoming} />
            )}
            {groups.dropped.length > 0 && <Dropped dropped={groups.dropped} />}
            <About session={session} />
            {isAdminOrHr && upcoming && (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-line pt-4">
                <p className="min-w-0 flex-1 basis-60 text-[14px] text-muted">
                  Dùng khi lớp không tổ chức nữa. Không mở lại được.
                </p>
                <button
                  type="button"
                  disabled={actions.busy}
                  onClick={actions.cancel}
                  className={linkBtnDanger}
                >
                  Hủy lớp
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export function SessionView({ id }: { id: string }) {
  const { session, setSession, error, load } = useSession(id);
  if (session) {
    return (
      <Loaded
        session={session}
        reload={load}
        onSaved={setSession}
        loadError={error}
      />
    );
  }
  return (
    <>
      <PageHeader back={BACK} title="Lớp Training" />
      <Panel flush>
        {error ? (
          <LoadError message={error} onRetry={load} />
        ) : (
          <ListSkeleton />
        )}
      </Panel>
    </>
  );
}
