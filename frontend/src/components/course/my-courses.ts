/**
 * Joins `GET /progress/my` and `GET /assignments/my` into what the learner pages need:
 * progress per course, where to continue, and what is waiting to be done.
 * Pure functions only: no React, no fetching.
 */
import { daysFromToday } from '@/lib/dates';
import {
  buildOutline,
  ITEM_PARAM,
  resumeItem,
  type OutlineItem,
  type OutlineModule,
} from './course-outline';

export interface MyCourse {
  id: string;
  title: string;
  programType: string;
  deadline: string | null;
  completed: boolean;
  overdue: boolean;
  modules: OutlineModule[];
  lessonsDone: number;
  lessonCount: number;
  /** next lesson or quiz, null once everything is finished */
  next: OutlineItem | null;
}

export interface MyTask {
  course: MyCourse;
  module: OutlineModule;
  item: OutlineItem;
}

export function itemHref(courseId: string, item: OutlineItem): string {
  return `/courses/${courseId}?${ITEM_PARAM[item.kind]}=${item.id}`;
}

/**
 * Finished courses last, then the earliest deadline (by day). On a tie, courses already
 * started come first, then onboarding before the professional ones.
 */
function byUrgency(a: MyCourse, b: MyCourse): number {
  const rank = (c: MyCourse) => [
    Number(c.completed),
    c.deadline ? daysFromToday(c.deadline) : Number.MAX_SAFE_INTEGER,
    Number(c.lessonsDone === 0),
    Number(c.programType !== 'ONBOARDING'),
  ];
  const [ra, rb] = [rank(a), rank(b)];
  const i = ra.findIndex((value, index) => value !== rb[index]);
  return i < 0 ? 0 : ra[i] - rb[i];
}

export function buildMyCourses(progress: any[], practices: any[]): MyCourse[] {
  const practicesByModule = new Map<string, any[]>();
  for (const p of practices) {
    const list = practicesByModule.get(p.moduleId) ?? [];
    practicesByModule.set(p.moduleId, [...list, p]);
  }

  return progress
    .map((assigned): MyCourse => {
      const modules = buildOutline({
        modules: (assigned.course?.modules ?? []).map((m: any) => ({
          ...m,
          assignments: practicesByModule.get(m.id) ?? [],
        })),
      });
      const next = resumeItem(modules.flatMap((m) => m.items));
      const completed = assigned.status === 'COMPLETED';
      return {
        id: assigned.courseId,
        title: assigned.course?.title ?? '',
        programType: assigned.course?.program?.type ?? '',
        deadline: assigned.deadline ?? null,
        completed,
        // The stored status only turns OVERDUE when progress is recalculated.
        overdue:
          !completed &&
          Boolean(assigned.deadline) &&
          daysFromToday(assigned.deadline) < 0,
        modules,
        lessonsDone: modules.reduce((n, m) => n + m.lessonsDone, 0),
        lessonCount: modules.reduce((n, m) => n + m.lessonCount, 0),
        // resumeItem falls back to the first item, which is finished by then
        next: next && !next.done && !next.locked ? next : null,
      };
    })
    .sort(byUrgency);
}

/** Can the learner act on this now, or is it waiting for lessons or for the Mentor? */
function isWaitingForLearner(item: OutlineItem, module: OutlineModule) {
  if (item.done || item.locked) return false;
  if (item.kind === 'quiz') {
    const latest = item.data.attempts?.[0];
    if (latest?.status === 'PENDING_REVIEW') return false;
    if (latest?.status === 'IN_PROGRESS') return true;
    const lessonsLeft = module.items.some(
      (i) => i.kind === 'lesson' && i.data.isMandatory && !i.done,
    );
    return !(module.data.requireLessonsBeforeQuiz && lessonsLeft);
  }
  if (item.kind === 'assignment') {
    const latest = item.data.submissions?.[0];
    return !latest || latest.status === 'NEEDS_REVISION';
  }
  return false;
}

/** Quizzes and practice work ready to be done, in the order of the course deadlines. */
export function buildTasks(courses: MyCourse[]): MyTask[] {
  return courses.flatMap((course) =>
    course.modules.flatMap((module) =>
      module.items
        .filter((item) => isWaitingForLearner(item, module))
        .map((item) => ({ course, module, item })),
    ),
  );
}
