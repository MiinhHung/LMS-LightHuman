'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, MagnifyingGlass } from '@phosphor-icons/react';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { List, ListRow, ListSkeleton, LoadError } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { CourseRow } from './CourseRow';
import { useMyCourses } from './use-my-courses';

/** Below this many courses a search box is more to look at than the list itself. */
const SEARCH_FROM = 6;

/** Lets "tuyen dung" find "Tuyển dụng". */
function searchable(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase();
}

/** Assigned courses of one program, then the optional ones the viewer may open. */
export function CourseListPage({
  programType,
  title,
  description,
  emptyTitle,
  emptyDescription,
  children,
}: {
  programType: 'ONBOARDING' | 'KNOWLEDGE';
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
  children?: React.ReactNode;
}) {
  const mine = useMyCourses();
  const [catalog, setCatalog] = useState<any[] | null>(null);
  const [catalogError, setCatalogError] = useState('');
  const [q, setQ] = useState('');

  const loadCatalog = useCallback(async () => {
    setCatalogError('');
    try {
      setCatalog(await apiFetch<any[]>(`/courses?programType=${programType}`));
    } catch (err: any) {
      setCatalogError(err.message || 'Kiểm tra kết nối mạng rồi thử lại.');
    }
  }, [programType]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const { assigned, others } = useMemo(() => {
    const own = (mine.courses ?? []).filter(
      (c) => c.programType === programType,
    );
    const ownIds = new Set(own.map((c) => c.id));
    return {
      assigned: own,
      others: (catalog ?? []).filter(
        (c) => !ownIds.has(c.id) && c.status !== 'ARCHIVED',
      ),
    };
  }, [mine.courses, catalog, programType]);

  const matches = (text: string) => searchable(text).includes(searchable(q));
  const shownAssigned = assigned.filter((c) => matches(c.title));
  const shownOthers = others.filter((c) => matches(c.title));
  const total = assigned.length + others.length;

  const error = mine.error || catalogError;
  const loading = !mine.courses || !catalog;

  return (
    <AppShell>
      <PageHeader
        title={title}
        description={description}
        actions={
          total >= SEARCH_FROM && (
            <div className="relative w-full sm:w-64">
              <label htmlFor="course-search" className="sr-only">
                Tìm khóa học
              </label>
              <MagnifyingGlass
                size={16}
                aria-hidden="true"
                className="absolute left-4 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                id="course-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Tìm khóa học"
                className="h-10 w-full rounded-full border border-line-strong bg-white pl-10 pr-4 text-[15px] text-ink"
              />
            </div>
          )
        }
      />

      <div className="space-y-8">
        {error ? (
          <Panel>
            <LoadError
              message={error}
              onRetry={() => {
                mine.reload();
                loadCatalog();
              }}
            />
          </Panel>
        ) : loading ? (
          <Panel flush>
            <ListSkeleton />
          </Panel>
        ) : total === 0 ? (
          <Panel>
            <EmptyState
              icon={<BookOpen size={20} />}
              title={emptyTitle}
              description={emptyDescription}
            />
          </Panel>
        ) : shownAssigned.length + shownOthers.length === 0 ? (
          <Panel>
            <EmptyState
              icon={<MagnifyingGlass size={20} />}
              title={`Không có khóa nào khớp với “${q}”`}
              action={
                <button
                  type="button"
                  onClick={() => setQ('')}
                  className="btn-secondary h-10 px-5 text-[14px]"
                >
                  Xem tất cả
                </button>
              }
            />
          </Panel>
        ) : (
          <>
            {shownAssigned.length > 0 && (
              <Panel title="Được giao cho bạn" flush>
                <List>
                  {shownAssigned.map((c) => (
                    <CourseRow key={c.id} course={c} />
                  ))}
                </List>
              </Panel>
            )}
            {shownOthers.length > 0 && (
              <Panel
                title={
                  shownAssigned.length > 0
                    ? 'Khóa khác bạn có thể xem'
                    : 'Khóa học bạn có thể xem'
                }
                flush
              >
                <List>
                  {shownOthers.map((c) => (
                    <ListRow
                      key={c.id}
                      href={`/courses/${c.id}`}
                      title={c.title}
                      meta={
                        <>
                          <span>{c.modules?.length ?? 0} module</span>
                          {c.estimatedMinutes > 0 && (
                            <span>Khoảng {c.estimatedMinutes} phút</span>
                          )}
                        </>
                      }
                      aside={
                        c.status !== 'PUBLISHED' && (
                          <StatusBadge status={c.status} />
                        )
                      }
                    />
                  ))}
                </List>
              </Panel>
            )}
          </>
        )}
        {children}
      </div>
    </AppShell>
  );
}
