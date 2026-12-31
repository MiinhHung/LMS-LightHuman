'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CalendarBlank,
  CheckSquareOffset,
  ClipboardText,
} from '@phosphor-icons/react';
import { CourseRow } from '@/components/course/CourseRow';
import {
  buildTasks,
  itemHref,
  type MyCourse,
  type MyTask,
} from '@/components/course/my-courses';
import { useMyCourses } from '@/components/course/use-my-courses';
import { AppShell } from '@/components/layout/AppShell';
import { EmptyState, PageHeader, Panel } from '@/components/ui/layout';
import {
  DateBlock,
  List,
  ListRow,
  ListSkeleton,
  LoadError,
} from '@/components/ui/list';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { apiFetch } from '@/lib/api';
import { daysFromToday, deadlineLabel } from '@/lib/dates';

const MAX_TASKS = 5;
const MAX_CLASSES = 3;

export default function LearnerDashboardPage() {
  const { courses, error, reload } = useMyCourses();
  const today = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
  });
  const current = courses?.find((c) => c.next) ?? null;
  const tasks = courses ? buildTasks(courses) : [];

  return (
    <AppShell>
      <PageHeader title="Tổng quan" description={today} />

      {/* Reading order: continue, to do, classes, progress. The classes sit beside them on desktop. */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:grid-rows-[auto_auto_1fr]">
        {error ? (
          <Panel className="lg:col-span-8">
            <LoadError message={error} onRetry={reload} />
          </Panel>
        ) : (
          <>
            <div className="lg:col-span-8">
              <ContinueCard
                loading={!courses}
                course={current}
                allDone={Boolean(courses?.length)}
              />
            </div>
            <TaskPanel loading={!courses} tasks={tasks} />
          </>
        )}

        <UpcomingClasses />

        {!error && (
          <Panel
            title="Khóa học của tôi"
            action={{ href: '/courses', label: 'Xem khóa học' }}
            className="self-start lg:col-span-8 lg:col-start-1"
            flush
          >
            {!courses ? (
              <ListSkeleton rows={2} />
            ) : courses.length === 0 ? (
              <EmptyState
                compact
                icon={<BookOpen size={20} />}
                title="Chưa có khóa học nào"
                description="Khóa học hiện ở đây khi HR giao cho bạn."
              />
            ) : (
              <List>
                {courses.map((c) => (
                  <CourseRow key={c.id} course={c} />
                ))}
              </List>
            )}
          </Panel>
        )}
      </div>
    </AppShell>
  );
}

/** The one thing to do next. The bar has one part per module, filled as its lessons are finished. */
function ContinueCard({
  loading,
  course,
  allDone,
}: {
  loading: boolean;
  course: MyCourse | null;
  allDone: boolean;
}) {
  const shell = 'rounded-2xl border border-line bg-white p-6 sm:p-8';
  if (loading) {
    return (
      <div className={shell} aria-busy="true">
        <div className="h-5 w-2/5 animate-pulse rounded bg-subtle" />
        <div className="mt-3 h-8 w-4/5 animate-pulse rounded bg-subtle" />
        <div className="mt-8 h-11 w-36 animate-pulse rounded-full bg-subtle" />
      </div>
    );
  }
  if (!course?.next) {
    return (
      <div className={shell}>
        <h2 className="type-display text-[24px]">
          {allDone ? 'Bạn đã học hết các bài được giao' : 'Chưa có bài học nào'}
        </h2>
        <p className="mt-2 text-[15px] text-muted">
          {allDone
            ? 'Bạn có thể mở lại bài cũ hoặc đăng ký một lớp Training.'
            : 'Bài học hiện ở đây khi HR giao khóa học cho bạn.'}
        </p>
      </div>
    );
  }

  const { next } = course;
  const module = course.modules.find((m) => m.id === next.moduleId);
  const started = course.lessonsDone > 0;
  const heading =
    next.kind === 'quiz' && module
      ? `Bài kiểm tra ${module.title}`
      : next.title;
  const action =
    next.kind === 'quiz'
      ? 'Mở bài kiểm tra'
      : started
        ? 'Học tiếp'
        : 'Bắt đầu học';

  return (
    <section aria-labelledby="continue-title" className={shell}>
      <p className="text-[15px] text-muted">{course.title}</p>
      <h2
        id="continue-title"
        className="type-display mt-2 max-w-[28ch] text-[24px] sm:text-[28px]"
      >
        {heading}
      </h2>
      {next.kind === 'lesson' && module && (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-muted">
          <span>{module.title}</span>
          {next.data.estimatedMinutes > 0 && (
            <span>Khoảng {next.data.estimatedMinutes} phút</span>
          )}
        </p>
      )}

      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <Link
          href={itemHref(course.id, next)}
          className="btn-primary inline-flex h-11 shrink-0 items-center justify-center px-7 text-[15px]"
        >
          {action}
        </Link>
        <div className="w-full sm:max-w-[320px]">
          <p className="flex flex-wrap justify-between gap-x-4 text-[14px] text-muted">
            <span>
              Đã học {course.lessonsDone}/{course.lessonCount} bài
            </span>
            {course.deadline && (
              <span className={course.overdue ? 'text-danger' : undefined}>
                {deadlineLabel(course.deadline)}
              </span>
            )}
          </p>
          <div className="mt-2 flex gap-1" aria-hidden="true">
            {course.modules.map((m) => (
              <span key={m.id} className="progress-rail">
                <span
                  className="progress-fill block"
                  style={{
                    width: `${m.done ? 100 : m.lessonCount ? (m.lessonsDone / m.lessonCount) * 100 : 0}%`,
                  }}
                />
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function TaskPanel({ loading, tasks }: { loading: boolean; tasks: MyTask[] }) {
  const hidden = tasks.length - MAX_TASKS;
  return (
    <Panel
      title="Việc cần làm"
      className="self-start lg:col-span-8 lg:col-start-1"
      flush
    >
      {loading ? (
        <ListSkeleton rows={2} />
      ) : tasks.length === 0 ? (
        <EmptyState
          compact
          title="Không có bài nào đang chờ bạn"
          description="Bài kiểm tra mở ra khi bạn học xong các bài trong module."
        />
      ) : (
        <>
          <List>
            {tasks.slice(0, MAX_TASKS).map((task) => (
              <TaskRow key={task.item.id} task={task} />
            ))}
          </List>
          {hidden > 0 && (
            <p className="border-t border-line px-5 py-4 text-[14px] text-muted">
              Còn {hidden} việc nữa trong{' '}
              <Link href="/quizzes" className="font-medium text-navy underline">
                Kiểm tra
              </Link>{' '}
              và{' '}
              <Link
                href="/assignments"
                className="font-medium text-navy underline"
              >
                Thực hành
              </Link>
              .
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

function TaskRow({ task: { course, module, item } }: { task: MyTask }) {
  const isQuiz = item.kind === 'quiz';
  const needsRevision = item.data.submissions?.[0]?.status === 'NEEDS_REVISION';
  return (
    <ListRow
      href={itemHref(course.id, item)}
      lead={
        <span aria-hidden="true" className="text-muted">
          {isQuiz ? (
            <CheckSquareOffset size={20} />
          ) : (
            <ClipboardText size={20} />
          )}
        </span>
      }
      title={
        isQuiz
          ? `Kiểm tra: ${item.data.title.replace(/^Kiểm tra:\s*/, '')}`
          : item.title
      }
      meta={
        <>
          {!isQuiz && <span>{module.title}</span>}
          {isQuiz && <span>Cần đạt {item.data.passingScore}%</span>}
          {!item.data.isMandatory && <span>Không bắt buộc</span>}
          {course.deadline && (
            <span className={course.overdue ? 'text-danger' : undefined}>
              {deadlineLabel(course.deadline)}
            </span>
          )}
        </>
      }
      aside={
        needsRevision ? (
          <StatusBadge status="NEEDS_REVISION" />
        ) : item.data.attempts?.[0]?.status === 'IN_PROGRESS' ? (
          <StatusBadge
            status="IN_PROGRESS"
            labelOverride="Đang làm dở"
            toneOverride="yellow"
          />
        ) : undefined
      }
    />
  );
}

function UpcomingClasses() {
  const [classes, setClasses] = useState<any[] | null>(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    apiFetch<any[]>('/training-sessions/my')
      .then((list) =>
        setClasses(
          list
            .filter(
              (r) =>
                ['CONFIRMED', 'PENDING', 'WAITLISTED'].includes(r.status) &&
                r.session.status !== 'CANCELLED' &&
                daysFromToday(r.session.sessionDate) >= 0,
            )
            // the API returns the latest class first
            .reverse()
            .slice(0, MAX_CLASSES),
        ),
      )
      .catch((err: any) =>
        setError(err.message || 'Kiểm tra kết nối mạng rồi thử lại.'),
      );
  };

  useEffect(load, []);

  return (
    <Panel
      title="Lớp sắp tới"
      action={{ href: '/training-sessions', label: 'Xem lịch' }}
      className="self-start lg:col-span-4 lg:col-start-9 lg:row-span-3 lg:row-start-1"
      flush
    >
      {error ? (
        <LoadError message={error} onRetry={load} />
      ) : !classes ? (
        <ListSkeleton rows={2} />
      ) : classes.length === 0 ? (
        <EmptyState
          compact
          icon={<CalendarBlank size={20} />}
          title="Bạn chưa đăng ký lớp nào"
          description="Mở lịch để chọn lớp phù hợp."
        />
      ) : (
        <List>
          {classes.map(({ id, status, session }) => (
            <ListRow
              key={id}
              href="/training-sessions"
              lead={<DateBlock date={session.sessionDate} />}
              title={session.title}
              meta={
                <>
                  <span className="tabular-nums">
                    {session.startTime} đến {session.endTime}
                  </span>
                  <span>
                    {session.format === 'ONLINE' ? 'Online' : 'Tại lớp'}
                  </span>
                  {status !== 'CONFIRMED' && <StatusBadge status={status} />}
                </>
              }
            />
          ))}
        </List>
      )}
    </Panel>
  );
}
