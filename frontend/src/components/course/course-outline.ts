/**
 * Turns the `GET /courses/:id` response into the flat, ordered list the course player walks
 * through. Pure functions only: no React, no fetching.
 */
export type ItemKind = 'lesson' | 'assignment' | 'quiz';

export interface OutlineItem {
  kind: ItemKind;
  id: string;
  /** title without the parts the surrounding list already says */
  title: string;
  /** short facts under the title in the curriculum */
  meta: string;
  done: boolean;
  /** the module is still locked for this learner */
  locked: boolean;
  moduleId: string;
  /** raw lesson / assignment / quiz from the API */
  data: any;
}

export interface OutlineModule {
  id: string;
  title: string;
  locked: boolean;
  done: boolean;
  lessonCount: number;
  lessonsDone: number;
  items: OutlineItem[];
  data: any;
}

/** URL parameter that opens each kind of item, e.g. /courses/:id?quizId=... */
export const ITEM_PARAM: Record<ItemKind, string> = {
  lesson: 'lessonId',
  assignment: 'assignmentId',
  quiz: 'quizId',
};

export function isLessonDone(lesson: any): boolean {
  return lesson.progresses?.[0]?.status === 'COMPLETED';
}

export function isQuizPassed(quiz: any): boolean {
  return (quiz.attempts || []).some((a: any) => a.passed === true);
}

function isAssignmentPassed(assignment: any): boolean {
  return (assignment.submissions || []).some((s: any) => s.status === 'PASSED');
}

/** A module opens once every mandatory quiz of the previous one is passed. */
export function isModuleLocked(modules: any[], index: number): boolean {
  const previous = modules[index - 1];
  if (!previous?.unlockNextOnPass) return false;
  return !(previous.quizzes || [])
    .filter((q: any) => q.isMandatory)
    .every(isQuizPassed);
}

/** Same rule as ProgressService on the backend: every mandatory part is finished. */
function isModuleDone(mod: any): boolean {
  const lessons = (mod.lessons || []).filter((l: any) => l.isMandatory);
  const quizzes = (mod.quizzes || []).filter((q: any) => q.isMandatory);
  const assignments = (mod.assignments || []).filter((a: any) => a.isMandatory);
  if (lessons.length + quizzes.length + assignments.length === 0) return false;
  return (
    lessons.every(isLessonDone) &&
    quizzes.every(isQuizPassed) &&
    assignments.every(isAssignmentPassed)
  );
}

/** "(PDF)" at the end of a title is noise: the page shows whether a file exists. */
export function lessonTitle(lesson: any): string {
  return lesson.title.replace(/\s*\(PDF\)\s*$/i, '');
}

/** "Thực hành Module 1: Phân tích 5 JD" -> "Phân tích 5 JD" */
export function assignmentTitle(assignment: any): string {
  const short = assignment.title.replace(/^Thực hành[^:]*:\s*/i, '');
  return short.charAt(0).toUpperCase() + short.slice(1);
}

/** Quizzes named after their module ("Kiểm tra: Module 1: …") just read "Bài kiểm tra". */
export function quizTitle(quiz: any, mod: any): string {
  return quiz.title.includes(mod.title) ? 'Bài kiểm tra' : quiz.title;
}

function assignmentMeta(assignment: any): string {
  const latest = assignment.submissions?.[0];
  if (isAssignmentPassed(assignment)) return 'Thực hành, đã đạt';
  if (latest?.status === 'NEEDS_REVISION') return 'Thực hành, cần chỉnh sửa';
  if (latest) return 'Thực hành, chờ Mentor chấm';
  return assignment.isMandatory ? 'Thực hành' : 'Thực hành, không bắt buộc';
}

export function buildOutline(course: any): OutlineModule[] {
  const modules: any[] = course?.modules || [];
  return modules.map((mod, index) => {
    const locked = isModuleLocked(modules, index);
    const lessons: any[] = mod.lessons || [];
    const base = { locked, moduleId: mod.id };
    const items: OutlineItem[] = [
      ...lessons.map((l) => ({
        ...base,
        kind: 'lesson' as const,
        id: l.id,
        title: lessonTitle(l),
        meta: l.estimatedMinutes ? `${l.estimatedMinutes} phút` : 'Bài học',
        done: isLessonDone(l),
        data: l,
      })),
      ...(mod.assignments || []).map((a: any) => ({
        ...base,
        kind: 'assignment' as const,
        id: a.id,
        title: assignmentTitle(a),
        meta: assignmentMeta(a),
        done: isAssignmentPassed(a),
        data: a,
      })),
      // Last on purpose: the quiz is what opens the next module.
      ...(mod.quizzes || []).map((q: any) => ({
        ...base,
        kind: 'quiz' as const,
        id: q.id,
        title: quizTitle(q, mod),
        meta: `${q._count?.questions || 0} câu, cần đạt ${q.passingScore}%`,
        done: isQuizPassed(q),
        data: q,
      })),
    ];
    return {
      id: mod.id,
      title: mod.title,
      locked,
      done: isModuleDone(mod),
      lessonCount: lessons.length,
      lessonsDone: lessons.filter(isLessonDone).length,
      items,
      data: mod,
    };
  });
}

/** Item named in the URL, or null when the URL names none (or one that is gone). */
export function findItem(
  items: OutlineItem[],
  params: { get: (name: string) => string | null },
): OutlineItem | null {
  for (const kind of ['quiz', 'assignment', 'lesson'] as const) {
    const id = params.get(ITEM_PARAM[kind]);
    const found = id && items.find((i) => i.kind === kind && i.id === id);
    if (found) return found;
  }
  return null;
}

/** Where to continue: the first open lesson or quiz not finished yet. */
export function resumeItem(items: OutlineItem[]): OutlineItem | null {
  return (
    items.find((i) => !i.locked && !i.done && i.kind !== 'assignment') ||
    items[0] ||
    null
  );
}
