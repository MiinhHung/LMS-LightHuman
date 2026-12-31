'use client';

import React, { useState } from 'react';
import { Check, Users, X } from '@phosphor-icons/react';
import {
  btnPrimary,
  btnSecondary,
  btnSecondarySm,
  inputCls,
  linkBtn,
  StickyBar,
} from '@/app/admin/_components/ui';
import { useLeaveGuard } from '@/app/admin/_components/use-leave-guard';
import { EmptyState } from '@/components/ui/layout';
import { apiFetch, errorMessage } from '@/lib/api';
import { daysFromToday, formatDate } from '@/lib/dates';
import { editedSince } from '@/lib/edits';
import type { AttendanceStatus } from '@/lib/shared';
import {
  isSameMark,
  NO_MARK,
  savedMarks,
  type Mark,
  type Registration,
  type SessionDetail,
} from './session';

const CHOICES = [
  {
    value: 'PRESENT',
    label: 'Có mặt',
    Icon: Check,
    selected: 'border-success bg-success-soft text-success',
  },
  {
    value: 'ABSENT',
    label: 'Vắng',
    Icon: X,
    selected: 'border-danger bg-danger-soft text-danger',
  },
] as const;

const LEAVE_MESSAGE = 'Điểm danh chưa lưu sẽ mất nếu bạn rời trang.';

/** Why attendance cannot be taken now, or '' when it can. */
function closedReason(session: SessionDetail): string {
  if (session.status === 'CANCELLED') return 'Lớp đã hủy nên không điểm danh.';
  if (session.status === 'DRAFT') return 'Lớp còn là bản nháp.';
  if (daysFromToday(session.sessionDate) > 0) {
    return `Điểm danh mở từ ngày học, ${formatDate(session.sessionDate)}.`;
  }
  return '';
}

/** The marks typed but not yet saved. */
function useMarks(session: SessionDetail) {
  const [edits, setEdits] = useState<Record<string, Mark>>({});
  const saved = savedMarks(session);
  const savedOf = (userId: string) => saved[userId] ?? NO_MARK;
  const markOf = (userId: string) => edits[userId] ?? savedOf(userId);
  // Compared when read, not when typed: while a save runs the stored marks are about to change
  const changed = Object.keys(edits).filter(
    (userId) => !isSameMark(edits[userId], savedOf(userId)),
  );
  const change = (userId: string, next: Partial<Mark>) =>
    setEdits((all) => ({
      ...all,
      [userId]: { ...(all[userId] ?? savedOf(userId)), ...next },
    }));
  /** Forgets what a save sent, keeping what was marked while it ran. */
  const drop = (sent: Record<string, Mark>) =>
    setEdits((all) => editedSince(all, sent) as Record<string, Mark>);
  return { edits, changed, markOf, change, drop, reset: () => setEdits({}) };
}

function Toggle({
  group,
  name,
  value,
  onChange,
}: {
  /** names the radio pair; two people can share a full name */
  group: string;
  name: string;
  value: AttendanceStatus | null;
  onChange: (value: AttendanceStatus) => void;
}) {
  return (
    <fieldset className="flex gap-2 max-sm:order-1 max-sm:w-full">
      <legend className="sr-only">Điểm danh {name}</legend>
      {CHOICES.map(({ value: choice, label, Icon, selected }) => (
        <label
          key={choice}
          className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-4 text-[15px] font-medium transition-colors has-focus-visible:ring-2 has-focus-visible:ring-navy has-focus-visible:ring-offset-2 max-sm:flex-1 sm:min-w-28 ${
            value === choice
              ? selected
              : 'border-line-strong text-body hover:bg-wash'
          }`}
        >
          <input
            type="radio"
            name={`attendance-${group}`}
            checked={value === choice}
            onChange={() => onChange(choice)}
            className="sr-only"
          />
          <Icon size={16} aria-hidden="true" />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function Person({ registration }: { registration: Registration }) {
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

function Row({
  registration,
  mark,
  canMark,
  onChange,
}: {
  registration: Registration;
  mark: Mark;
  canMark: boolean;
  onChange: (next: Partial<Mark>) => void;
}) {
  const [noteOpen, setNoteOpen] = useState(false);
  const { fullName } = registration.user;
  const showNote = noteOpen || Boolean(mark.note);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      <Person registration={registration} />
      {canMark && (
        <>
          <Toggle
            group={registration.userId}
            name={fullName}
            value={mark.status}
            onChange={(status) => onChange({ status })}
          />
          <button
            type="button"
            onClick={() => setNoteOpen(true)}
            aria-label={`Thêm ghi chú cho ${fullName}`}
            className={`${linkBtn} ${showNote ? 'max-sm:hidden sm:invisible' : ''}`}
          >
            Ghi chú
          </button>
          {showNote && (
            <input
              aria-label={`Ghi chú cho ${fullName}`}
              placeholder="Ghi chú, ví dụ đến muộn 15 phút"
              autoFocus={noteOpen}
              value={mark.note}
              onChange={(e) => onChange({ note: e.target.value })}
              className={`${inputCls} basis-full max-sm:order-2`}
            />
          )}
        </>
      )}
    </li>
  );
}

function summaryOf(marks: Mark[]): string {
  const count = (status: AttendanceStatus | null) =>
    marks.filter((m) => m.status === status).length;
  return `Có mặt ${count('PRESENT')}, vắng ${count('ABSENT')}, chưa điểm danh ${count(null)}`;
}

/** Confirmed learners, each with two large buttons, saved together. */
export function Attendance({
  session,
  confirmed,
  onSaved,
}: {
  session: SessionDetail;
  confirmed: Registration[];
  onSaved: (session: SessionDetail) => void;
}) {
  const { edits, changed, markOf, change, drop, reset } = useMarks(session);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [justSaved, setJustSaved] = useState(false);
  const dirty = changed.length > 0;
  useLeaveGuard(dirty, LEAVE_MESSAGE);

  const mark = (userId: string, next: Partial<Mark>) => {
    setError('');
    change(userId, next);
  };

  const closed = closedReason(session);
  const marks = confirmed.map((r) => markOf(r.userId));
  const unmarked = confirmed.filter((r) => !markOf(r.userId).status);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !dirty) return;
    const people = confirmed.filter((r) => changed.includes(r.userId));
    if (people.some((r) => !edits[r.userId].status)) {
      setError('Chọn Có mặt hoặc Vắng cho người bạn đã ghi chú.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const records = people.map(({ userId }) => ({
        userId,
        status: edits[userId].status,
        note: edits[userId].note.trim() || undefined,
      }));
      onSaved(
        await apiFetch<SessionDetail>(
          `/training-sessions/${session.id}/attendance`,
          { method: 'POST', body: JSON.stringify({ records }) },
        ),
      );
      drop(edits);
      setJustSaved(true);
    } catch (e) {
      setError(errorMessage(e, 'Chưa lưu được điểm danh. Hãy thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  const status = () => {
    if (busy) return 'Đang lưu';
    if (dirty) return 'Có thay đổi chưa lưu';
    return justSaved ? 'Đã lưu điểm danh' : 'Chưa có thay đổi';
  };

  // No overflow-hidden on the section: the save bar has to stick to the screen
  return (
    <section className="rounded-2xl border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-[16px] font-semibold text-ink">Điểm danh</h2>
          {confirmed.length > 0 && (
            <p className="mt-0.5 text-[14px] tabular-nums text-muted">
              {closed || summaryOf(marks)}
            </p>
          )}
        </div>
        {!closed && unmarked.length > 0 && (
          <button
            type="button"
            onClick={() =>
              unmarked.forEach((r) => mark(r.userId, { status: 'PRESENT' }))
            }
            className={btnSecondarySm}
          >
            {unmarked.length === confirmed.length
              ? 'Tất cả có mặt'
              : `${unmarked.length} người còn lại có mặt`}
          </button>
        )}
      </div>
      {confirmed.length === 0 ? (
        <EmptyState
          icon={<Users size={20} />}
          title="Chưa có ai được xác nhận"
          description="Người đăng ký đã được xác nhận sẽ hiện ở đây để điểm danh."
        />
      ) : (
        <form onSubmit={save}>
          <ul className="divide-y divide-line">
            {confirmed.map((r) => (
              <Row
                key={r.id}
                registration={r}
                mark={markOf(r.userId)}
                canMark={!closed}
                onChange={(next) => mark(r.userId, next)}
              />
            ))}
          </ul>
          {!closed && (
            <StickyBar error={error} inPanel>
              <p role="status" className="text-[14px] text-muted">
                {status()}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {dirty && (
                  <button
                    type="button"
                    onClick={() => {
                      reset();
                      setError('');
                    }}
                    className={btnSecondary}
                  >
                    Hủy thay đổi
                  </button>
                )}
                <button
                  type="submit"
                  aria-disabled={busy || !dirty}
                  className={`${btnPrimary} aria-disabled:cursor-default aria-disabled:opacity-50`}
                >
                  Lưu điểm danh
                </button>
              </div>
            </StickyBar>
          )}
        </form>
      )}
    </section>
  );
}
