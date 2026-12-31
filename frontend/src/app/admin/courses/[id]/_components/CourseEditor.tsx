'use client';

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye } from '@phosphor-icons/react';
import { btnPrimary, btnSecondary, Notice } from '@/app/admin/_components/ui';
import type { AdminNotice } from '@/app/admin/_components/use-notice';
import { PageHeader, Panel, Tabs } from '@/components/ui/layout';
import { ListSkeleton, LoadError } from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CourseLearners } from './CourseLearners';
import {
  targetQuery,
  type CourseData,
  type EditorTab,
  type Target,
} from './course-editor';
import { EditorOutline } from './EditorOutline';
import { EditorPart } from './EditorPart';
import { KpiThresholds } from './KpiThresholds';
import { useCourseStatus } from './use-course-status';
import { useCourseEditor, type EditorCtx } from './use-course-editor';

/** Below this width the outline and the open part take turns. Matches Tailwind's `xl`. */
const ONE_COLUMN = '(max-width: 1279px)';
const HEADER_HEIGHT = 80;

/**
 * Moves the focus along with what is on screen: to the part that was opened, or back to its row
 * in the outline when it is closed on a small screen.
 */
function usePartFocus(query: string) {
  const partRef = useRef<HTMLElement>(null);
  const previous = useRef<string | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = query;
    if (before === null || before === query) return;
    const part = partRef.current;
    if (query && part) {
      part.focus({ preventScroll: true });
      if (part.getBoundingClientRect().top < HEADER_HEIGHT) {
        part.scrollIntoView();
      }
    } else if (window.matchMedia(ONE_COLUMN).matches) {
      document.querySelector<HTMLElement>(`[data-target="${before}"]`)?.focus();
    }
  }, [query]);
  return partRef;
}

function statusSentence({ status, isMandatory }: CourseData): string {
  if (status === 'DRAFT') return 'Học viên chưa thấy khóa học này.';
  if (status === 'ARCHIVED') {
    return 'Khóa học đang ẩn khỏi học viên. Kết quả học cũ vẫn được giữ.';
  }
  return isMandatory
    ? 'Nhân viên được giao đang thấy khóa học này.'
    : 'Mọi nhân viên đang thấy khóa học này.';
}

function HeaderActions({
  ctx,
  target,
  isMainAction,
}: {
  ctx: EditorCtx;
  target: Target | null;
  /** false while another button on the page is the thing to press */
  isMainAction: boolean;
}) {
  const status = useCourseStatus(ctx);
  const isItem =
    target?.kind === 'lesson' ||
    target?.kind === 'assignment' ||
    target?.kind === 'quiz';
  const preview = isItem ? `?${targetQuery(target)}` : '';
  return (
    <>
      <Link
        href={`/courses/${ctx.course.id}${preview}`}
        target="_blank"
        className={btnSecondary}
      >
        <Eye size={16} aria-hidden="true" />
        Xem như học viên
      </Link>
      {ctx.course.status === 'DRAFT' && (
        <button
          type="button"
          disabled={status.busy}
          onClick={status.publish}
          className={isMainAction ? btnPrimary : btnSecondary}
        >
          Xuất bản
        </button>
      )}
    </>
  );
}

function Toast({
  notice,
  onDismiss,
}: {
  notice: AdminNotice | null;
  onDismiss: () => void;
}) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed left-1/2 top-20 z-40 w-[min(560px,calc(100vw-2rem))] -translate-x-1/2"
    >
      {notice && (
        <div className="pointer-events-auto rounded-xl shadow-[0_12px_32px_-16px_rgba(13,26,61,0.45)]">
          <Notice tone={notice.tone} onDismiss={onDismiss}>
            {notice.text}
          </Notice>
        </div>
      )}
    </div>
  );
}

function LoadingEditor() {
  return (
    <div aria-busy="true">
      <span className="sr-only">Đang tải khóa học</span>
      <div className="mb-8 h-20 max-w-xl animate-pulse rounded-2xl bg-subtle motion-reduce:animate-none" />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel flush className="xl:col-span-4">
          <ListSkeleton rows={5} />
        </Panel>
        <Panel flush className="max-xl:hidden xl:col-span-8">
          <ListSkeleton rows={4} />
        </Panel>
      </div>
    </div>
  );
}

function ContentTab({
  ctx,
  target,
  onClose,
}: {
  ctx: EditorCtx;
  target: Target | null;
  onClose: () => void;
}) {
  const partRef = usePartFocus(targetQuery(target));
  return (
    <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-12">
      <Panel
        flush
        className={`xl:sticky xl:top-24 xl:col-span-4 xl:flex xl:max-h-[calc(100dvh-8rem)] xl:flex-col ${target ? 'max-xl:hidden' : ''}`}
        bodyClassName="xl:flex xl:min-h-0 xl:flex-col"
      >
        <EditorOutline ctx={ctx} target={target} />
      </Panel>
      <div className={`min-w-0 xl:col-span-8 ${target ? '' : 'max-xl:hidden'}`}>
        <button
          type="button"
          onClick={onClose}
          className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-[14px] font-medium text-muted transition-colors hover:text-ink xl:hidden"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Mục lục
        </button>
        <section
          ref={partRef}
          tabIndex={-1}
          aria-label="Mục đang mở"
          className="scroll-mt-20 rounded-2xl border border-line bg-white outline-none"
        >
          <EditorPart ctx={ctx} target={target} />
        </section>
      </div>
    </div>
  );
}

export function CourseEditor({ id }: { id: string }) {
  const editor = useCourseEditor(id);
  const { ctx, target, show } = editor;

  const tab: EditorTab =
    editor.tab === 'learners' || editor.tab === 'kpi' ? editor.tab : 'content';
  // Coming back from another tab opens the part that was open before
  const contentQuery = useRef('');
  const query = targetQuery(target);
  useEffect(() => {
    if (tab === 'content') contentQuery.current = query;
  }, [tab, query]);

  if (!ctx) {
    return editor.loadError ? (
      <Panel flush>
        <LoadError message={editor.loadError} onRetry={editor.load} />
      </Panel>
    ) : (
      <LoadingEditor />
    );
  }

  const { course } = ctx;
  const tabs = [
    { value: 'content' as const, label: 'Nội dung' },
    {
      value: 'learners' as const,
      label: 'Học viên',
      count: course.assignments.length,
    },
    ...(course.kpiTemplates.length > 0
      ? [{ value: 'kpi' as const, label: 'Ngưỡng KPI' }]
      : []),
  ];
  const openTab = (next: EditorTab) =>
    show(next === 'content' ? contentQuery.current : `tab=${next}`);
  const isPartOpen = tab === 'content' && Boolean(target);

  return (
    <>
      <Toast notice={editor.notice} onDismiss={editor.dismissNotice} />
      {/* On small screens an open part gets the whole screen */}
      <div className={isPartOpen ? 'max-xl:hidden' : ''}>
        <PageHeader
          back={{ href: '/admin/courses', label: 'Khóa học' }}
          title={course.title}
          description={
            <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <StatusBadge status={course.status} />
              <span>{statusSentence(course)}</span>
            </span>
          }
          actions={
            <HeaderActions
              ctx={ctx}
              target={target}
              // An empty course has something to do before being published
              isMainAction={
                tab === 'content' &&
                course.modules.length > 0 &&
                Object.keys(ctx.drafts).length === 0
              }
            />
          }
        >
          <Tabs
            label="Phần của khóa học"
            value={tab}
            onChange={openTab}
            items={tabs}
          />
        </PageHeader>
      </div>

      {tab === 'learners' ? (
        <CourseLearners ctx={ctx} />
      ) : tab === 'kpi' ? (
        <KpiThresholds ctx={ctx} />
      ) : (
        <ContentTab ctx={ctx} target={target} onClose={() => ctx.go(null)} />
      )}
    </>
  );
}
