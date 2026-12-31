'use client';

import React, { useState } from 'react';
import { Users } from '@phosphor-icons/react';
import { TextField } from '@/app/admin/_components/fields';
import {
  btnPrimary,
  btnSecondary,
  linkBtn,
  Modal,
  tableCls,
  tableWrapCls,
  tdCls,
  theadCls,
  thCls,
  trCls,
} from '@/app/admin/_components/ui';
import { EmptyState, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch, errorMessage } from '@/lib/api';
import { formatDate, fromDateInput, toDateInput } from '@/lib/dates';
import { learnerStatus } from '@/lib/learner-status';
import { AssignDialog } from './AssignDialog';
import type { LearnerData } from './course-editor';
import type { EditorCtx } from './use-course-editor';

/** Late first, then the nearest deadline; finished courses at the end. */
function urgency(a: LearnerData): [number, number] {
  const status = learnerStatus(a);
  const rank = status === 'OVERDUE' ? 0 : status === 'COMPLETED' ? 2 : 1;
  const deadline = a.deadline ? Date.parse(a.deadline) : Infinity;
  return [rank, deadline];
}

function byUrgency(a: LearnerData, b: LearnerData) {
  const [rankA, dateA] = urgency(a);
  const [rankB, dateB] = urgency(b);
  return rankA - rankB || (dateA === dateB ? 0 : dateA < dateB ? -1 : 1);
}

/** Moves one person's deadline and keeps everything else of the assignment. */
function DeadlineDialog({
  ctx,
  learner,
  onClose,
}: {
  ctx: EditorCtx;
  learner: LearnerData;
  onClose: () => void;
}) {
  const [date, setDate] = useState(() => toDateInput(learner.deadline));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await apiFetch(`/courses/${ctx.course.id}/assign`, {
        method: 'POST',
        body: JSON.stringify({
          userIds: [learner.userId],
          assignmentType: learner.assignmentType,
          startDate: learner.startDate,
          deadline: fromDateInput(date) ?? undefined,
        }),
      });
      await ctx.reload();
      ctx.notify('Đã lưu hạn mới');
      onClose();
    } catch (e) {
      setError(errorMessage(e, 'Chưa lưu được hạn mới. Hãy thử lại.'));
      setBusy(false);
    }
  };

  return (
    <Modal
      size="sm"
      title="Đổi hạn hoàn thành"
      description={learner.user.fullName}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Hủy
          </button>
          <button type="submit" disabled={busy} className={btnPrimary}>
            Lưu hạn mới
          </button>
        </>
      }
    >
      <TextField
        label="Hạn hoàn thành"
        type="date"
        hint="Bỏ trống để không đặt hạn. Nhân viên không nhận thông báo khi bạn đổi hạn."
        value={date}
        onChange={setDate}
        error={error}
      />
    </Modal>
  );
}

function ProgressCell({ percent }: { percent: number }) {
  const value = Math.round(percent);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className="h-2 w-24 overflow-hidden rounded-full bg-subtle"
      >
        <span className="block h-full bg-gold" style={{ width: `${value}%` }} />
      </span>
      <span className="tabular-nums">{value}%</span>
    </span>
  );
}

export function CourseLearners({ ctx }: { ctx: EditorCtx }) {
  const [isAssigning, setIsAssigning] = useState(false);
  const [editing, setEditing] = useState<LearnerData | null>(null);
  const learners = [...ctx.course.assignments].sort(byUrgency);

  const assignButton = (
    <button
      type="button"
      onClick={() => setIsAssigning(true)}
      className={btnPrimary}
    >
      Giao khóa học
    </button>
  );

  return (
    <>
      <Panel
        flush
        title="Học viên được giao"
        action={learners.length > 0 ? assignButton : undefined}
      >
        {learners.length === 0 ? (
          <EmptyState
            icon={<Users size={20} />}
            title="Chưa giao cho ai"
            description="Giao khóa học theo phòng ban hoặc cho từng nhân viên."
            action={assignButton}
          />
        ) : (
          <div className={tableWrapCls}>
            <table className={tableCls}>
              <thead className={theadCls}>
                <tr>
                  <th className={thCls}>Nhân viên</th>
                  <th className={thCls}>Phòng ban</th>
                  <th className={thCls}>Tiến độ</th>
                  <th className={thCls}>Trạng thái</th>
                  <th className={thCls}>Hạn</th>
                  <th className={thCls}>
                    <span className="sr-only">Thao tác</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {learners.map((a) => (
                  <tr key={a.id} className={trCls}>
                    <td className={tdCls}>
                      <span className="block font-medium text-ink">
                        {a.user.fullName}
                      </span>
                      <span className="block break-all text-muted">
                        {a.user.email}
                      </span>
                    </td>
                    <td className={tdCls} data-label="Phòng ban">
                      <span>
                        {a.user.profile?.department?.name ?? 'Chưa có'}
                      </span>
                    </td>
                    <td className={tdCls} data-label="Tiến độ">
                      <ProgressCell percent={a.progressPct} />
                    </td>
                    <td className={tdCls} data-label="Trạng thái">
                      <span>
                        <StatusBadge status={learnerStatus(a)} />
                      </span>
                    </td>
                    <td className={tdCls} data-label="Hạn">
                      <span className="tabular-nums">
                        {a.deadline ? formatDate(a.deadline) : 'Không đặt'}
                      </span>
                    </td>
                    <td className={tdCls} data-actions="">
                      <button
                        type="button"
                        onClick={() => setEditing(a)}
                        className={linkBtn}
                      >
                        Đổi hạn
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {isAssigning && (
        <AssignDialog ctx={ctx} onClose={() => setIsAssigning(false)} />
      )}
      {editing && (
        <DeadlineDialog
          ctx={ctx}
          learner={editing}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
