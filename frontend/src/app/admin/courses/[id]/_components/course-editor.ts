/**
 * The course editor without React: the data it edits, what the URL opens, and the outline rows.
 */
import {
  assignmentTitle,
  ITEM_PARAM,
  lessonTitle,
  quizTitle,
  type ItemKind,
} from '@/components/course/course-outline';
import type {
  CourseStatus,
  LessonType,
  ProgramType,
  ProgressStatus,
  QuestionType,
} from '@/lib/shared';

// ---------- GET /courses/:id, as staff receive it ----------

export interface MediaFile {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface LessonData {
  id: string;
  title: string;
  description: string | null;
  type: LessonType;
  mediaAsset: MediaFile | null;
  externalVideoUrl: string | null;
  estimatedMinutes: number;
  isMandatory: boolean;
  isPublished: boolean;
  allowDownload: boolean;
}

export interface AssignmentData {
  id: string;
  title: string;
  instructions: string;
  evaluationCriteria: string | null;
  dueDate: string | null;
  maxScore: number;
  isMandatory: boolean;
  allowedFileTypes: string[];
  submissionCount: number;
}

export interface QuestionData {
  id: string;
  type: QuestionType;
  content: string;
  explanation: string | null;
  points: number;
  options: { id: string; content: string; isCorrect: boolean }[];
  _count?: { answers: number };
}

export type AnswerPolicy = 'AFTER_SUBMIT' | 'AFTER_MAX_ATTEMPTS' | 'NEVER';

export interface QuizData {
  id: string;
  title: string;
  description: string | null;
  passingScore: number;
  timeLimitMinutes: number | null;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  showAnswerPolicy: AnswerPolicy;
  isMandatory: boolean;
  isPublished: boolean;
  questions: QuestionData[];
}

export interface ModuleData {
  id: string;
  title: string;
  description: string | null;
  objectives: string | null;
  isMandatory: boolean;
  requireLessonsBeforeQuiz: boolean;
  unlockNextOnPass: boolean;
  lessons: LessonData[];
  assignments: AssignmentData[];
  quizzes: QuizData[];
}

export interface LearnerData {
  id: string;
  userId: string;
  assignmentType: string;
  startDate: string;
  deadline: string | null;
  status: ProgressStatus;
  progressPct: number;
  user: {
    fullName: string;
    email: string;
    profile: { department: { name: string } | null } | null;
  };
}

export interface KpiData {
  id: string;
  stageName: string;
  metricName: string;
  targetValue: string | null;
  unit: string | null;
}

export interface CourseData {
  id: string;
  title: string;
  description: string | null;
  objectives: string | null;
  estimatedMinutes: number;
  isMandatory: boolean;
  status: CourseStatus;
  version: number;
  program: { type: ProgramType };
  modules: ModuleData[];
  assignments: LearnerData[];
  kpiTemplates: KpiData[];
}

// ---------- what is open ----------

export type EditorTab = 'content' | 'learners' | 'kpi';
export type PartKind = 'module' | ItemKind;
export type NewKind = 'lesson' | 'assignment';

/** What the right column shows. It lives in the URL, so a shared link opens the same part. */
export type Target =
  | { kind: 'course' | 'archived' | 'new-module' }
  | { kind: 'add'; moduleId: string; what?: NewKind }
  | { kind: PartKind; id: string };

/** Lessons, practices and quizzes use the same parameters as the learner's course page. */
const PART_PARAM: Record<PartKind, string> = {
  ...ITEM_PARAM,
  module: 'moduleId',
};

export function targetQuery(target: Target | null): string {
  if (!target) return '';
  switch (target.kind) {
    case 'course':
    case 'archived':
      return `edit=${target.kind}`;
    case 'new-module':
      return 'add=module';
    case 'add':
      return `moduleId=${target.moduleId}&add=${target.what ?? 'content'}`;
    default:
      return `${PART_PARAM[target.kind]}=${target.id}`;
  }
}

export function readTarget(params: {
  get: (name: string) => string | null;
}): Target | null {
  const edit = params.get('edit');
  if (edit === 'course' || edit === 'archived') return { kind: edit };

  const add = params.get('add');
  if (add === 'module') return { kind: 'new-module' };
  const moduleId = params.get(PART_PARAM.module);
  if (add && moduleId) {
    const what = add === 'lesson' || add === 'assignment' ? add : undefined;
    return { kind: 'add', moduleId, what };
  }

  for (const kind of ['lesson', 'assignment', 'quiz', 'module'] as const) {
    const id = params.get(PART_PARAM[kind]);
    if (id) return { kind, id };
  }
  return null;
}

const LIST_OF = {
  lesson: 'lessons',
  assignment: 'assignments',
  quiz: 'quizzes',
} as const;

/** The module a target belongs to; undefined for course-level parts and parts that are gone. */
export function moduleOf(
  course: CourseData,
  target: Target,
): ModuleData | undefined {
  switch (target.kind) {
    case 'add':
      return course.modules.find((m) => m.id === target.moduleId);
    case 'module':
      return course.modules.find((m) => m.id === target.id);
    case 'lesson':
    case 'assignment':
    case 'quiz': {
      const list = LIST_OF[target.kind];
      return course.modules.find((m) =>
        m[list].some((part: { id: string }) => part.id === target.id),
      );
    }
    default:
      return undefined;
  }
}

// ---------- unsaved edits ----------

export const COURSE_KEY = 'course';
export const NEW_MODULE_KEY = 'new-module';
export const partKey = (kind: PartKind, id: string) => `${kind}:${id}`;
export const newKey = (kind: NewKind, moduleId: string) =>
  `new-${kind}:${moduleId}`;
/** Questions sit under their quiz, so the quiz counts as unsaved while one of them is. */
export const questionKey = (quizId: string, questionId = 'new') =>
  `${partKey('quiz', quizId)}/${questionId}`;

export function isUnsaved(drafts: Record<string, unknown>, key: string) {
  return Object.keys(drafts).some((k) => k === key || k.startsWith(`${key}/`));
}

// ---------- outline ----------

export interface OutlineRow {
  kind: ItemKind;
  id: string;
  title: string;
  icon: 'video' | 'document' | 'practice' | 'quiz';
  /** short facts under the title */
  facts: string;
  /** what learners would be missing; empty when the part is ready */
  missing: string;
}

function sentence(parts: (string | false)[]): string {
  const text = parts.filter(Boolean).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function lessonHasContent(lesson: LessonData): boolean {
  return Boolean(
    lesson.mediaAsset || lesson.externalVideoUrl || lesson.description,
  );
}

/** Same order and short titles as learners see. */
export function moduleRows(mod: ModuleData): OutlineRow[] {
  return [
    ...mod.lessons.map((l): OutlineRow => ({
      kind: 'lesson',
      id: l.id,
      title: lessonTitle(l),
      icon: l.type === 'VIDEO' ? 'video' : 'document',
      facts: sentence([
        l.estimatedMinutes > 0 && `${l.estimatedMinutes} phút`,
        !l.isPublished && 'đang ẩn',
        !l.isMandatory && 'không bắt buộc',
      ]),
      missing: lessonHasContent(l) ? '' : 'Chưa có nội dung',
    })),
    ...mod.assignments.map((a): OutlineRow => ({
      kind: 'assignment',
      id: a.id,
      title: assignmentTitle(a),
      icon: 'practice',
      facts: sentence(['thực hành', !a.isMandatory && 'không bắt buộc']),
      missing: '',
    })),
    ...mod.quizzes.map((q): OutlineRow => ({
      kind: 'quiz',
      id: q.id,
      title: quizTitle(q, mod),
      icon: 'quiz',
      facts: sentence([
        q.questions.length > 0 && `${q.questions.length} câu hỏi`,
        !q.isPublished && 'đang ẩn',
        !q.isMandatory && 'không bắt buộc',
      ]),
      missing: q.questions.length > 0 ? '' : 'Chưa có câu hỏi',
    })),
  ];
}

export function moduleFacts(mod: ModuleData, rows: OutlineRow[]) {
  const incomplete = rows.filter((r) => r.missing).length;
  return {
    facts: sentence([
      rows.length > 0 ? `${rows.length} mục` : 'chưa có nội dung',
      !mod.isMandatory && 'không bắt buộc',
    ]),
    missing: incomplete > 0 ? `${incomplete} mục chưa có nội dung` : '',
  };
}

// ---------- order ----------

/** Returns ids with the item at `index` swapped with its neighbour. */
export function moveIds(ids: string[], index: number, direction: -1 | 1) {
  const next = [...ids];
  const target = index + direction;
  if (target < 0 || target >= next.length) return next;
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function sortByIds<T extends { id: string }>(list: T[], ids: string[]): T[] {
  return [...list].sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

/** The course with its modules, or the lessons of one module, in a new order. */
export function withOrder(
  course: CourseData,
  ids: string[],
  moduleId?: string,
): CourseData {
  if (!moduleId) return { ...course, modules: sortByIds(course.modules, ids) };
  return {
    ...course,
    modules: course.modules.map((m) =>
      m.id === moduleId ? { ...m, lessons: sortByIds(m.lessons, ids) } : m,
    ),
  };
}

// ---------- small helpers for the forms ----------

export function emptyToNull(value: string): string | null {
  return value.trim() || null;
}

/** Kept beside the question drafts, so dropping one does not take the others with it. */
export const quizSettingsKey = (quizId: string) =>
  `${partKey('quiz', quizId)}/settings`;

// ---------- lesson files (limits of the backend's media.service.ts) ----------

export const LESSON_FILE = {
  video: {
    mimes: ['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'],
    maxMb: 500,
    wrongType: 'Chỉ nhận video MP4, WebM, MOV hoặc OGG.',
    hint: 'MP4, WebM, MOV hoặc OGG, tối đa 500 MB.',
  },
  pdf: {
    mimes: ['application/pdf'],
    maxMb: 50,
    wrongType: 'Chỉ nhận tệp PDF.',
    hint: 'Một tệp PDF, tối đa 50 MB.',
  },
};

/** Why this file cannot be uploaded, or '' when it can. */
export function lessonFileProblem(
  file: { type: string; size: number },
  kind: keyof typeof LESSON_FILE,
): string {
  const { mimes, maxMb, wrongType } = LESSON_FILE[kind];
  if (!mimes.includes(file.type)) return wrongType;
  return file.size > maxMb * 1024 * 1024 ? `Tệp lớn hơn ${maxMb} MB.` : '';
}

/** "12,4 MB" */
export function fileSize(bytes: number): string {
  const mb = bytes / 1024 / 1024;
  return mb < 1
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${mb.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`;
}
