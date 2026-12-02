'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Clock,
  MagnifyingGlass,
  Stack,
} from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';

export default function CoursesPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = (search?: string) => {
    setLoading(true);
    const params = new URLSearchParams({ programType: 'KNOWLEDGE' });
    if (search) params.set('q', search);
    apiFetch<any[]>(`/courses?${params.toString()}`)
      .then(setCourses)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <AppShell>
      <PageHeader
        title="Khóa học chuyên môn"
        description="Lộ trình đào tạo nghiệp vụ Headhunter và các khóa kỹ năng được giao."
        actions={
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              load(q);
            }}
            className="flex gap-2"
          >
            <label htmlFor="course-search" className="sr-only">
              Tìm khóa học
            </label>
            <div className="relative">
              <MagnifyingGlass
                size={15}
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                id="course-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm khóa học..."
                className="w-56 rounded-full border border-line bg-white py-2 pl-9 pr-3 text-[13px] outline-none focus:border-ink"
              />
            </div>
            <button
              type="submit"
              className="btn-secondary px-4 py-2 text-[13px]"
            >
              Tìm
            </button>
          </form>
        }
      />

      <Panel
        title="Khóa học"
        description={
          loading ? undefined : `${courses.length} khóa trong danh sách`
        }
        flush
      >
        {loading ? (
          <div className="space-y-3 p-5">
            {[0, 1, 2].map((n) => (
              <div
                key={n}
                className="h-16 animate-pulse rounded-xl bg-subtle"
              />
            ))}
          </div>
        ) : courses.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={20} />}
            title="Không tìm thấy khóa học phù hợp"
            description={
              q
                ? 'Thử từ khóa khác hoặc xóa ô tìm kiếm để xem tất cả.'
                : 'Chưa có khóa chuyên môn nào được giao cho bạn.'
            }
            action={
              q ? (
                <button
                  type="button"
                  onClick={() => {
                    setQ('');
                    load();
                  }}
                  className="btn-secondary px-4 py-2 text-sm"
                >
                  Xem tất cả
                </button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-line">
            {courses.map((c) => {
              const myAssign = c.assignments?.[0];
              const pct = Math.round(myAssign?.progressPct || 0);
              return (
                <li key={c.id}>
                  <Link
                    href={`/courses/${c.id}`}
                    className="group grid grid-cols-[1fr_auto] items-center gap-x-5 gap-y-3 px-5 py-4 transition-colors hover:bg-wash md:grid-cols-[1fr_180px_auto]"
                  >
                    <span className="min-w-0">
                      <span className="block font-mono text-[11px] text-gold-deep">
                        {c.category || 'Chuyên môn'} ·{' '}
                        {c.isMandatory ? 'Bắt buộc' : 'Tự chọn'}
                      </span>
                      <span className="mt-0.5 block text-[14px] font-semibold text-ink group-hover:underline">
                        {c.title}
                      </span>
                      {c.description && (
                        <span className="mt-0.5 line-clamp-2 block max-w-2xl text-[13px] text-muted">
                          {c.description}
                        </span>
                      )}
                      <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Stack size={13} />
                          {c.modules?.length || 0} module
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} />~{c.estimatedMinutes} phút
                        </span>
                        {myAssign?.deadline && (
                          <span>
                            Hạn{' '}
                            {new Date(myAssign.deadline).toLocaleDateString(
                              'vi-VN',
                            )}
                          </span>
                        )}
                      </span>
                    </span>
                    {myAssign ? (
                      <span className="col-span-2 flex items-center gap-3 md:col-span-1">
                        <span className="progress-rail flex-1">
                          <span
                            className="progress-fill block"
                            style={{ width: `${myAssign.progressPct}%` }}
                          />
                        </span>
                        <span className="type-figure w-9 text-right text-[12px] font-semibold text-ink">
                          {pct}%
                        </span>
                      </span>
                    ) : (
                      <span aria-hidden="true" className="hidden md:block" />
                    )}
                    <span className="col-start-2 row-start-1 flex items-center gap-2 md:col-auto md:row-auto">
                      <StatusBadge status={myAssign?.status || 'NOT_STARTED'} />
                      <ArrowRight
                        size={14}
                        className="hidden text-muted md:block"
                      />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>
    </AppShell>
  );
}
