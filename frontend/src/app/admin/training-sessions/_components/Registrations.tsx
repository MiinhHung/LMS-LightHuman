'use client';

import React, { useState } from 'react';
import { btnSecondarySm, linkBtnDanger } from '@/app/admin/_components/ui';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import type { Registration } from './session';

function Name({ registration }: { registration: Registration }) {
  const { fullName, email, profile } = registration.user;
  return (
    <div className="min-w-0 flex-1 basis-48">
      <p className="text-[15px] font-medium text-ink">{fullName}</p>
      <p className="truncate text-[14px] text-muted">
        {profile?.department?.name ?? email}
      </p>
    </div>
  );
}

const rowCls = 'flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5';

/** Requests waiting for a decision. Only admins and HR can answer them. */
export function PendingRequests({
  pending,
  canReview,
  cancelled,
  onReviewed,
}: {
  pending: Registration[];
  canReview: boolean;
  /** the API would still approve, and tell the learner so, on a cancelled class */
  cancelled: boolean;
  onReviewed: () => Promise<void>;
}) {
  const { confirm } = useConfirmDialog();
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const answers = canReview && !cancelled;
  const hint = () => {
    if (cancelled) return 'Lớp đã hủy nên không duyệt nữa.';
    return canReview ? undefined : 'Admin hoặc HR duyệt các đăng ký này.';
  };

  const review = async (
    registration: Registration,
    decision: 'CONFIRMED' | 'REJECTED',
  ) => {
    if (decision === 'REJECTED') {
      const ok = await confirm({
        title: 'Từ chối đăng ký?',
        message: `${registration.user.fullName} sẽ nhận thông báo là không được duyệt.`,
        confirmLabel: 'Từ chối',
        tone: 'danger',
      });
      if (!ok) return;
    }
    setBusyId(registration.id);
    setError('');
    try {
      await apiFetch(`/training-sessions/registrations/${registration.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      await onReviewed();
    } catch (e) {
      setError(errorMessage(e, 'Chưa xử lý được đăng ký. Hãy thử lại.'));
    } finally {
      setBusyId('');
    }
  };

  return (
    <Panel title={`Chờ duyệt (${pending.length})`} description={hint()} flush>
      {error && (
        <p
          role="alert"
          className="px-5 pt-3 text-[14px] font-medium text-danger"
        >
          {error}
        </p>
      )}
      <ul className="divide-y divide-line">
        {pending.map((r) => (
          <li key={r.id} className={rowCls}>
            <Name registration={r} />
            {answers && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => review(r, 'CONFIRMED')}
                  aria-label={`Duyệt ${r.user.fullName}`}
                  className={btnSecondarySm}
                >
                  Duyệt
                </button>
                <button
                  type="button"
                  disabled={busyId === r.id}
                  onClick={() => review(r, 'REJECTED')}
                  aria-label={`Từ chối ${r.user.fullName}`}
                  className={linkBtnDanger}
                >
                  Từ chối
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** The queue for a full class, in the order seats are handed out. */
export function Waitlist({
  waitlisted,
  promotes,
}: {
  waitlisted: Registration[];
  /** only an upcoming class that takes registrations hands out freed seats */
  promotes: boolean;
}) {
  return (
    <Panel
      title={`Danh sách chờ (${waitlisted.length})`}
      description={
        promotes ? 'Người đứng đầu tự được nhận khi có chỗ trống.' : undefined
      }
      flush
    >
      <ol className="divide-y divide-line">
        {waitlisted.map((r, index) => (
          <li key={r.id} className={rowCls}>
            <span className="w-6 text-[14px] tabular-nums text-muted">
              {index + 1}
            </span>
            <Name registration={r} />
          </li>
        ))}
      </ol>
    </Panel>
  );
}

export function Dropped({ dropped }: { dropped: Registration[] }) {
  return (
    <details className="rounded-2xl border border-line bg-white">
      <summary className="cursor-pointer px-5 py-4 text-[15px] font-medium text-ink">
        Đã hủy hoặc bị từ chối ({dropped.length})
      </summary>
      <ul className="divide-y divide-line border-t border-line">
        {dropped.map((r) => (
          <li key={r.id} className={rowCls}>
            <Name registration={r} />
            <StatusBadge status={r.status} />
          </li>
        ))}
      </ul>
    </details>
  );
}
