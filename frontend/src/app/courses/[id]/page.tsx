'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  BookOpen,
  ListBullets,
  WarningCircle,
} from '@phosphor-icons/react';
import { AssignmentView } from '@/components/course/AssignmentView';
import {
  buildOutline,
  findItem,
  ITEM_PARAM,
  resumeItem,
  type OutlineItem,
} from '@/components/course/course-outline';
import { Curriculum } from '@/components/course/Curriculum';
import { CurriculumDrawer } from '@/components/course/CurriculumDrawer';
import type { LearnNav } from '@/components/course/LearnFooter';
import { LessonView } from '@/components/course/LessonView';
import { QuizView } from '@/components/course/QuizView';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { learnerStatus } from '@/lib/learner-status';

const itemKey = (item: OutlineItem | null) =>
  item ? `${item.kind}-${item.id}` : '';

function PlayerSkeleton() {
  return (
    <div role="status" aria-label="Đang tải khóa học">
      <div className="h-14 border-b border-line bg-white" />
      <div className="mx-auto flex max-w-[1320px] lg:px-8">
        <div className="hidden w-[320px] shrink-0 space-y-3 py-5 pr-5 lg:block">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-subtle" />
          ))}
        </div>
        <div className="min-h-[calc(100dvh-121px)] flex-1 bg-white lg:border-x lg:border-line">
          <div className="mx-auto max-w-[760px] space-y-4 px-4 pt-10 sm:px-6">
            <div className="h-9 w-3/4 animate-pulse rounded-lg bg-subtle" />
            <div className="h-5 w-32 animate-pulse rounded bg-subtle" />
            <div className="h-64 animate-pulse rounded-xl bg-subtle" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Course player: contents on the left, one lesson / practice / quiz on the right.
 * The URL (?lessonId= / ?assignmentId= / ?quizId=) decides what is open.
 */
export default function CoursePlayerPage() {
  const { id } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const { user, isMentor } = useAuth();

  const [course, setCourse] = useState<any>(null);
  const [error, setError] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Fixed on first load: marking a lesson done must not jump to the next unfinished one.
  const [defaultKey, setDefaultKey] = useState('');
  const leaveGuard = useRef<(() => Promise<boolean>) | null>(null);

  const loadCourse = useCallback(async () => {
    const data = await apiFetch<any>(`/courses/${id}`);
    setCourse(data);
    return data;
  }, [id]);

  useEffect(() => {
    loadCourse()
      .then((data) =>
        setDefaultKey(
          itemKey(resumeItem(buildOutline(data).flatMap((m) => m.items))),
        ),
      )
      .catch((err: any) => setError(err.message || 'Không thể tải khóa học'));
  }, [loadCourse]);

  const modules = useMemo(() => buildOutline(course), [course]);
  const items = useMemo(() => modules.flatMap((m) => m.items), [modules]);
  const current =
    findItem(items, searchParams) ??
    items.find((i) => itemKey(i) === defaultKey) ??
    null;
  const currentKey = itemKey(current);

  const go = useCallback(async (item: OutlineItem) => {
    if (leaveGuard.current && !(await leaveGuard.current())) return;
    setDrawerOpen(false);
    window.history.pushState(null, '', `?${ITEM_PARAM[item.kind]}=${item.id}`);
  }, []);

  // A new item starts at the top, with focus on its title for keyboard and screen readers.
  const shownKey = useRef('');
  useEffect(() => {
    if (!currentKey) return;
    const isFirst = shownKey.current === '';
    const changed = shownKey.current !== currentKey;
    shownKey.current = currentKey;
    if (isFirst || !changed) return;
    window.scrollTo(0, 0);
    document.getElementById('learn-title')?.focus({ preventScroll: true });
  }, [currentKey]);

  if (error) {
    return (
      <AppShell>
        <PageHeader
          title="Khóa học"
          back={{ href: '/courses', label: 'Khóa học' }}
        />
        <Panel>
          <EmptyState
            icon={<WarningCircle size={20} />}
            title={error}
            description="Khóa học có thể đã bị gỡ hoặc chưa được giao cho bạn."
            action={
              <Link
                href="/courses"
                className="btn-secondary px-5 py-2 text-[15px]"
              >
                Về danh sách khóa học
              </Link>
            }
          />
        </Panel>
      </AppShell>
    );
  }

  if (!course) {
    return (
      <AppShell bleed>
        <PlayerSkeleton />
      </AppShell>
    );
  }

  const isOnboarding = course.program?.type === 'ONBOARDING';
  // Staff receive every learner's assignment here, so pick out the viewer's own.
  const myAssignment = course.assignments?.find(
    (a: any) => a.userId === user?.id,
  );
  // The stored status stays "overdue" after an extension, so the deadline decides
  const myStatus = myAssignment && learnerStatus(myAssignment);
  const lessonCount = modules.reduce((n, m) => n + m.lessonCount, 0);
  const lessonsDone = modules.reduce((n, m) => n + m.lessonsDone, 0);

  const index = items.findIndex((i) => itemKey(i) === currentKey);
  const nav: LearnNav = {
    prev: items[index - 1] ?? null,
    next: index >= 0 ? (items[index + 1] ?? null) : null,
    go,
  };
  const currentModule = modules.find((m) => m.id === current?.moduleId);

  return (
    <AppShell bleed>
      <div className="z-20 border-b border-line bg-white lg:sticky lg:top-16">
        <div className="mx-auto flex h-14 max-w-[1320px] items-center gap-3 px-4 sm:px-6 lg:px-8">
          <Link
            href={isOnboarding ? '/onboarding' : '/courses'}
            aria-label={
              isOnboarding ? 'Về trang Hội nhập' : 'Về trang Khóa học'
            }
            className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-subtle"
          >
            <ArrowLeft size={20} />
          </Link>
          <p className="hidden min-w-0 flex-1 truncate text-[15px] font-semibold text-ink sm:block">
            {course.title}
          </p>

          <div className="flex flex-1 items-center gap-3 sm:flex-none">
            {(myStatus === 'OVERDUE' || myStatus === 'COMPLETED') && (
              <span className="hidden sm:block">
                <StatusBadge status={myStatus} />
              </span>
            )}
            <span className="whitespace-nowrap text-[14px] text-muted">
              Đã học {lessonsDone}/{lessonCount} bài
            </span>
            <span
              className="progress-rail hidden w-32 sm:block"
              aria-hidden="true"
            >
              <span
                className="progress-fill block"
                style={{
                  width: `${lessonCount ? (lessonsDone / lessonCount) * 100 : 0}%`,
                }}
              />
            </span>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="btn-secondary inline-flex h-10 shrink-0 items-center gap-2 px-4 text-[14px] lg:hidden"
          >
            <ListBullets size={18} aria-hidden="true" />
            Nội dung
          </button>
        </div>
      </div>

      <div className="mx-auto flex max-w-[1320px] lg:px-8">
        <aside className="hidden w-[320px] shrink-0 lg:block">
          <nav
            aria-label="Nội dung khóa học"
            data-curriculum-scroll
            className="scroll-thin sticky top-[121px] max-h-[calc(100dvh-121px)] overflow-y-auto overscroll-contain"
          >
            <Curriculum modules={modules} current={current} onSelect={go} />
          </nav>
        </aside>

        <section
          aria-label="Nội dung đang học"
          className="flex min-h-[calc(100dvh-121px)] min-w-0 flex-1 flex-col bg-white lg:border-x lg:border-line"
        >
          {current?.kind === 'lesson' && (
            <LessonView
              key={currentKey}
              lesson={current.data}
              nav={nav}
              reload={loadCourse}
            />
          )}
          {current?.kind === 'assignment' && (
            <AssignmentView
              key={currentKey}
              assignment={current.data}
              nav={nav}
              reload={loadCourse}
            />
          )}
          {current?.kind === 'quiz' && currentModule && (
            <QuizView
              key={currentKey}
              quiz={current.data}
              module={currentModule}
              nav={nav}
              reload={loadCourse}
              mustFinishLessons={!isMentor}
              leaveGuard={leaveGuard}
            />
          )}
          {!current && (
            <EmptyState
              icon={<BookOpen size={20} />}
              title="Khóa học chưa có bài học"
              description="Người phụ trách chưa đăng nội dung cho khóa này."
            />
          )}
        </section>
      </div>

      <CurriculumDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Curriculum modules={modules} current={current} onSelect={go} />
      </CurriculumDrawer>
    </AppShell>
  );
}
