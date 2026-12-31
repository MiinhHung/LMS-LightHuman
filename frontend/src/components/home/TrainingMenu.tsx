'use client';

import React, { useId, useState } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CalendarBlank,
  CaretDown,
  CaretRight,
  CheckSquareOffset,
  Compass,
} from '@phosphor-icons/react';
import type { MyCourse } from '@/components/course/my-courses';
import { useMyCourses } from '@/components/course/use-my-courses';
import { PROGRAM_TOPICS } from '@/lib/home-content';

const MAX_COURSES = 4;
const rowCls =
  'flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-wash';
const itemCls =
  'flex min-h-10 items-center justify-between gap-3 rounded-lg px-3 py-2 text-[14px] text-ink transition-colors hover:bg-white';

type ProgramType = keyof typeof PROGRAM_TOPICS;

function RowLabel({
  icon,
  title,
  note,
  active = false,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  active?: boolean;
}) {
  return (
    <>
      <span
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-ink transition-colors ${
          active ? 'bg-gold' : 'bg-subtle'
        }`}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-ink">
          {title}
        </span>
        <span className="block text-[14px] text-muted">{note}</span>
      </span>
    </>
  );
}

/** One expandable row; the parent keeps a single row open so the menu height stays steady. */
function Group({
  icon,
  title,
  note,
  open,
  onToggle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  note: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={onToggle}
        className={`${rowCls} ${open ? 'bg-wash' : ''}`}
      >
        <RowLabel icon={icon} title={title} note={note} active={open} />
        <CaretDown
          size={16}
          aria-hidden="true"
          className={`shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
      <div
        id={id}
        className={`grid bg-paper transition-[grid-template-rows,visibility] duration-300 ease-(--ease-out-quint) motion-reduce:transition-none ${
          open ? 'visible grid-rows-[1fr]' : 'invisible grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div className="border-t border-line p-2">{children}</div>
        </div>
      </div>
    </div>
  );
}

/** Visitors cannot read courses from the API, so they see what each program covers. */
function Topics({ type }: { type: ProgramType }) {
  return (
    <ul>
      {PROGRAM_TOPICS[type].map((topic) => (
        <li key={topic} className="px-3 py-1.5 text-[14px] text-body">
          {topic}
        </li>
      ))}
    </ul>
  );
}

function CourseLinks({
  courses,
  failed,
  onRetry,
  allHref,
}: {
  courses: MyCourse[] | null;
  failed: boolean;
  onRetry: () => void;
  allHref: string;
}) {
  if (failed) {
    return (
      <p role="alert" className="px-3 py-2 text-[14px] text-muted">
        Chưa tải được khóa học.{' '}
        <button
          type="button"
          onClick={onRetry}
          className="font-medium text-navy underline underline-offset-4"
        >
          Thử lại
        </button>
      </p>
    );
  }
  if (!courses) {
    return (
      <div aria-hidden="true" className="space-y-2 px-3 py-2">
        <div className="h-5 w-4/5 animate-pulse rounded bg-subtle" />
        <div className="h-5 w-3/5 animate-pulse rounded bg-subtle" />
      </div>
    );
  }
  return (
    <ul>
      {courses.length === 0 && (
        <li className="px-3 py-2 text-[14px] text-muted">
          Chưa có khóa học nào được giao cho bạn.
        </li>
      )}
      {courses.slice(0, MAX_COURSES).map((c) => (
        <li key={c.id}>
          <Link href={`/courses/${c.id}`} className={itemCls}>
            <span className="line-clamp-2 font-medium">{c.title}</span>
            <span className="shrink-0 text-muted tabular-nums">
              {c.lessonsDone}/{c.lessonCount} bài
            </span>
          </Link>
        </li>
      ))}
      <li>
        <Link
          href={allHref}
          className={`${itemCls} font-medium text-navy underline-offset-4 hover:underline`}
        >
          Xem tất cả
        </Link>
      </li>
    </ul>
  );
}

function Menu({
  mine,
}: {
  /** the viewer's courses, or null for visitors */
  mine: Pick<
    ReturnType<typeof useMyCourses>,
    'courses' | 'error' | 'reload'
  > | null;
}) {
  const [open, setOpen] = useState<string | null>('KNOWLEDGE');
  const toggle = (key: string) => setOpen(open === key ? null : key);

  const program = (type: ProgramType, allHref: string) =>
    mine ? (
      <CourseLinks
        courses={mine.courses?.filter((c) => c.programType === type) ?? null}
        failed={Boolean(mine.error)}
        onRetry={mine.reload}
        allHref={allHref}
      />
    ) : (
      <Topics type={type} />
    );

  return (
    <nav
      aria-labelledby="training-menu-title"
      className="overflow-hidden rounded-2xl border border-line bg-white"
    >
      <h2
        id="training-menu-title"
        className="border-b border-line px-5 py-4 text-[17px] font-semibold text-ink"
      >
        Danh mục đào tạo
      </h2>
      <div className="divide-y divide-line">
        <Group
          icon={<Compass size={20} />}
          title="Hội nhập văn hóa"
          note="Định hướng và quy định công ty"
          open={open === 'ONBOARDING'}
          onToggle={() => toggle('ONBOARDING')}
        >
          {program('ONBOARDING', '/onboarding')}
        </Group>
        <Group
          icon={<BookOpen size={20} />}
          title="Đào tạo chuyên môn"
          note="Nghiệp vụ Headhunter theo buổi"
          open={open === 'KNOWLEDGE'}
          onToggle={() => toggle('KNOWLEDGE')}
        >
          {program('KNOWLEDGE', '/courses')}
        </Group>
        <Group
          icon={<CheckSquareOffset size={20} />}
          title="Kiểm tra và thực hành"
          note="Đánh giá sau mỗi buổi học"
          open={open === 'ASSESSMENT'}
          onToggle={() => toggle('ASSESSMENT')}
        >
          <ul>
            <li>
              <Link href="/quizzes" className={itemCls}>
                Bài kiểm tra
              </Link>
            </li>
            <li>
              <Link href="/assignments" className={itemCls}>
                Bài thực hành
              </Link>
            </li>
          </ul>
        </Group>
        <Link href="/training-sessions" className={rowCls}>
          <RowLabel
            icon={<CalendarBlank size={20} />}
            title="Lớp Training trực tiếp"
            note="Đăng ký lịch học cùng Mentor"
          />
          <CaretRight
            size={16}
            aria-hidden="true"
            className="shrink-0 text-muted"
          />
        </Link>
      </div>
    </nav>
  );
}

const PENDING = { courses: null, error: '', reload: async () => {} };

function MyMenu() {
  return <Menu mine={useMyCourses()} />;
}

/** Quick way into every part of the training, with the viewer's own courses once signed in. */
export function TrainingMenu({
  signedIn,
  pending,
}: {
  signedIn: boolean;
  /** the session is still being checked */
  pending: boolean;
}) {
  if (pending) return <Menu mine={PENDING} />;
  return signedIn ? <MyMenu /> : <Menu mine={null} />;
}
