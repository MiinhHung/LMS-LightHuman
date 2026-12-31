'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { TextField } from '@/app/admin/_components/fields';
import { fetchActivePeople, type Person } from '@/app/admin/_components/people';
import {
  btnPrimary,
  btnSecondary,
  Modal,
  Notice,
  SearchInput,
  TableSkeleton,
} from '@/app/admin/_components/ui';
import { LoadError } from '@/components/ui/list';
import { apiFetch, errorMessage } from '@/lib/api';
import { fromDateInput } from '@/lib/dates';
import type { EditorCtx } from './use-course-editor';

function departmentsOf(people: Person[]) {
  const all = people.flatMap((p) => p.profile?.department ?? []);
  return [...new Map(all.map((d) => [d.id, d])).values()];
}

/** Picks who gets the course; people who already have it are left as they are. */
export function AssignDialog({
  ctx,
  onClose,
}: {
  ctx: EditorCtx;
  onClose: () => void;
}) {
  const { course } = ctx;
  const [people, setPeople] = useState<Person[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [deadline, setDeadline] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const assigned = new Set(course.assignments.map((a) => a.userId));

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setPeople(await fetchActivePeople());
    } catch (e) {
      setLoadError(errorMessage(e, 'Kiểm tra kết nối rồi thử lại.'));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const term = query.trim().toLowerCase();
  const shown = (people ?? []).filter(
    (p) =>
      !term ||
      p.fullName.toLowerCase().includes(term) ||
      p.email.toLowerCase().includes(term),
  );

  const toggle = (id: string) =>
    setPicked((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
    );
  const pickDepartment = (departmentId: string) => {
    const members = (people ?? [])
      .filter((p) => p.profile?.department?.id === departmentId)
      .filter((p) => !assigned.has(p.id))
      .map((p) => p.id);
    setPicked((ids) => [...new Set([...ids, ...members])]);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || picked.length === 0) return;
    setBusy(true);
    setError('');
    try {
      const result = await apiFetch<{ assignedCount: number }>(
        `/courses/${course.id}/assign`,
        {
          method: 'POST',
          body: JSON.stringify({
            userIds: picked,
            deadline: fromDateInput(deadline) ?? undefined,
          }),
        },
      );
      await ctx.reload();
      ctx.notify(`Đã giao khóa học cho ${result.assignedCount} nhân viên.`);
      onClose();
    } catch (e) {
      setError(errorMessage(e, 'Chưa giao được khóa học. Hãy thử lại.'));
      setBusy(false);
    }
  };

  const content = () => {
    if (loadError) return <LoadError message={loadError} onRetry={load} />;
    if (!people) return <TableSkeleton />;
    return (
      <div className="space-y-4">
        {course.status !== 'PUBLISHED' && (
          <Notice tone="info">
            Khóa học chưa xuất bản: người được giao chưa thấy cho tới khi bạn
            xuất bản.
          </Notice>
        )}
        <TextField
          label="Hạn hoàn thành"
          type="date"
          optional
          value={deadline}
          onChange={setDeadline}
          className="max-w-60"
        />
        {departmentsOf(people).length > 0 && (
          <div>
            <p className="mb-1.5 text-[14px] font-medium text-ink">
              Chọn cả phòng ban
            </p>
            <div className="flex flex-wrap gap-2">
              {departmentsOf(people).map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => pickDepartment(d.id)}
                  className="h-9 rounded-full border border-line px-4 text-[14px] text-body transition-colors hover:bg-subtle max-md:h-10"
                >
                  {d.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <SearchInput
          label="Tìm nhân viên"
          placeholder="Tìm theo tên hoặc email"
          value={query}
          onChange={setQuery}
          className="w-full"
        />
        {shown.length === 0 ? (
          <p className="text-[14px] text-muted">
            Không tìm thấy nhân viên nào.
          </p>
        ) : (
          <ul className="divide-y divide-line rounded-xl border border-line">
            {shown.map((p) => {
              const has = assigned.has(p.id);
              return (
                <li key={p.id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2 has-disabled:cursor-default">
                    <input
                      type="checkbox"
                      checked={has || picked.includes(p.id)}
                      disabled={has}
                      onChange={() => toggle(p.id)}
                      className="h-5 w-5 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] text-ink">
                        {p.fullName}
                      </span>
                      <span className="block truncate text-[14px] text-muted">
                        {p.email}
                      </span>
                    </span>
                    {has && (
                      <span className="shrink-0 text-[14px] text-muted">
                        Đã giao
                      </span>
                    )}
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {error && (
          <p role="alert" className="text-[14px] font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    );
  };

  return (
    <Modal
      title="Giao khóa học"
      description={course.title}
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <button type="button" onClick={onClose} className={btnSecondary}>
            Hủy
          </button>
          <button
            type="submit"
            disabled={busy || picked.length === 0}
            className={`${btnPrimary} disabled:opacity-50`}
          >
            {picked.length > 0
              ? `Giao cho ${picked.length} người`
              : 'Giao khóa học'}
          </button>
        </>
      }
    >
      {content()}
    </Modal>
  );
}
