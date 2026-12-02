'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowCounterClockwise } from '@phosphor-icons/react';
import { Panel } from '@/components/ui/layout';
import { apiFetch } from '@/lib/api';
import { EditorCtx, linkBtn } from './shared';

interface ArchivedContent {
  modules: { id: string; title: string; updatedAt: string }[];
  lessons: {
    id: string;
    title: string;
    type: 'VIDEO' | 'PDF';
    updatedAt: string;
    module: { id: string; title: string };
  }[];
}

/**
 * Lists archived modules and lessons of the course with a "Khôi phục" action.
 * `refreshKey` should change whenever the course is reloaded, so items archived
 * elsewhere in the editor show up here straight away.
 */
export function ArchivedPanel({
  courseId,
  ctx,
  refreshKey,
}: {
  courseId: string;
  ctx: EditorCtx;
  refreshKey: unknown;
}) {
  const [data, setData] = useState<ArchivedContent | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await apiFetch<ArchivedContent>(`/courses/${courseId}/archived`));
    } catch {
      setData({ modules: [], lessons: [] });
    }
  }, [courseId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const restore = async (
    kind: 'modules' | 'lessons',
    id: string,
    title: string,
  ) => {
    setBusyId(id);
    setError('');
    try {
      await apiFetch(`/${kind}/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isArchived: false }),
      });
      ctx.notify(
        `Đã khôi phục ${kind === 'modules' ? 'module' : 'bài học'} "${title}".`,
      );
      await ctx.reload();
      await load();
    } catch (e: any) {
      setError(e?.message || 'Không khôi phục được. Thử lại sau.');
    } finally {
      setBusyId(null);
    }
  };

  const total = (data?.modules.length ?? 0) + (data?.lessons.length ?? 0);
  if (!data || total === 0) return null;

  return (
    <Panel
      title="Đã lưu trữ"
      description="Mục đang ẩn khỏi học viên. Khôi phục để hiện lại trong giáo án."
      flush
    >
      {error && (
        <p role="alert" className="px-5 pt-3 text-[12px] text-danger">
          {error}
        </p>
      )}
      <ul className="divide-y divide-line">
        {data.modules.map((m) => (
          <li key={m.id} className="flex items-center gap-3 px-5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block font-mono text-[11px] text-muted">
                Module
              </span>
              <span className="block truncate text-[13px] text-ink">
                {m.title}
              </span>
            </span>
            <button
              type="button"
              disabled={busyId === m.id}
              onClick={() => restore('modules', m.id, m.title)}
              className={`${linkBtn} inline-flex shrink-0 items-center gap-1`}
            >
              <ArrowCounterClockwise size={13} />
              {busyId === m.id ? 'Đang khôi phục…' : 'Khôi phục'}
            </button>
          </li>
        ))}
        {data.lessons.map((l) => (
          <li key={l.id} className="flex items-center gap-3 px-5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-mono text-[11px] text-muted">
                {l.type === 'VIDEO' ? 'Video' : 'PDF'} · {l.module.title}
              </span>
              <span className="block truncate text-[13px] text-ink">
                {l.title}
              </span>
            </span>
            <button
              type="button"
              disabled={busyId === l.id}
              onClick={() => restore('lessons', l.id, l.title)}
              className={`${linkBtn} inline-flex shrink-0 items-center gap-1`}
            >
              <ArrowCounterClockwise size={13} />
              {busyId === l.id ? 'Đang khôi phục…' : 'Khôi phục'}
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
