'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { btnSecondarySm } from '@/app/admin/_components/ui';
import { EmptyState } from '@/components/ui/layout';
import { ListSkeleton, LoadError } from '@/components/ui/list';
import { apiFetch, errorMessage } from '@/lib/api';
import { formatDate } from '@/lib/dates';
import { PartHeader } from './parts';
import type { EditorCtx } from './use-course-editor';

interface Archived {
  modules: { id: string; title: string; updatedAt: string }[];
  lessons: {
    id: string;
    title: string;
    updatedAt: string;
    module: { title: string };
  }[];
}

interface Row {
  id: string;
  path: 'modules' | 'lessons';
  title: string;
  detail: string;
}

function toRows({ modules, lessons }: Archived): Row[] {
  return [
    ...modules.map((m): Row => ({
      id: m.id,
      path: 'modules',
      title: m.title,
      detail: `Module, lưu trữ ngày ${formatDate(m.updatedAt)}`,
    })),
    ...lessons.map((l): Row => ({
      id: l.id,
      path: 'lessons',
      title: l.title,
      detail: `Bài học trong ${l.module.title}, lưu trữ ngày ${formatDate(l.updatedAt)}`,
    })),
  ];
}

export function ArchivedList({ ctx }: { ctx: EditorCtx }) {
  const courseId = ctx.course.id;
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const data = await apiFetch<Archived>(`/courses/${courseId}/archived`);
      setRows(toRows(data));
    } catch (e) {
      setError(errorMessage(e, 'Kiểm tra kết nối rồi thử lại.'));
    }
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load]);

  const restore = async (row: Row) => {
    setBusyId(row.id);
    try {
      await apiFetch(`/${row.path}/${row.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isArchived: false }),
      });
      ctx.notify(`Đã khôi phục "${row.title}"`);
      await ctx.reload();
      await load();
    } catch (e) {
      ctx.notify(
        errorMessage(e, 'Chưa khôi phục được. Hãy thử lại.'),
        'danger',
      );
    } finally {
      setBusyId('');
    }
  };

  const content = () => {
    if (error) return <LoadError message={error} onRetry={load} />;
    if (!rows) return <ListSkeleton />;
    if (rows.length === 0) {
      return (
        <EmptyState
          title="Chưa lưu trữ mục nào"
          description="Module và bài học đã lưu trữ sẽ nằm ở đây."
        />
      );
    }
    return (
      <ul className="divide-y divide-line">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-4 sm:px-6"
          >
            <div className="min-w-0 flex-1 basis-56">
              <p className="text-[15px] font-medium text-ink">{row.title}</p>
              <p className="text-[14px] text-muted">{row.detail}</p>
            </div>
            <button
              type="button"
              disabled={busyId === row.id}
              onClick={() => restore(row)}
              className={btnSecondarySm}
            >
              Khôi phục
            </button>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <>
      <PartHeader title="Đã lưu trữ" />
      {content()}
    </>
  );
}
