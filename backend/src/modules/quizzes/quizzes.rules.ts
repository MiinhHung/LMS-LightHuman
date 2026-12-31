import { QuestionType } from '@prisma/client';

/** Why a learner may not take a quiz; mirrors what the course page shows them. */
export function quizAccessProblem(
  quiz: {
    isPublished: boolean;
    module: {
      isArchived: boolean;
      course: { status: string; isMandatory: boolean };
    } | null;
    program: { isPublished: boolean; isArchived: boolean } | null;
  },
  assigned: boolean,
): string | null {
  const unpublished = 'Bài kiểm tra chưa được xuất bản';
  if (!quiz.isPublished) return unpublished;
  if (!quiz.module) {
    const { program } = quiz;
    return program?.isPublished && !program.isArchived ? null : unpublished;
  }
  if (quiz.module.isArchived) return 'Bài kiểm tra không còn được sử dụng';
  const { course } = quiz.module;
  if (course.status !== 'PUBLISHED') return 'Khóa học chưa được xuất bản';
  return course.isMandatory && !assigned
    ? 'Bạn chưa được giao khóa học bắt buộc này'
    : null;
}

export function scoreObjectiveQuestion(
  type: QuestionType,
  points: number,
  options: Array<{ id: string; isCorrect: boolean }>,
  selectedOptionIds: string[],
): { isCorrect: boolean; pointsAwarded: number } {
  if (type === QuestionType.ESSAY) {
    return { isCorrect: false, pointsAwarded: 0 };
  }
  const correctIds = options
    .filter((o) => o.isCorrect)
    .map((o) => o.id)
    .sort();
  const chosenIds = Array.from(new Set(selectedOptionIds)).sort();

  const exactMatch =
    correctIds.length > 0 &&
    correctIds.length === chosenIds.length &&
    correctIds.every((id, idx) => id === chosenIds[idx]);

  return {
    isCorrect: exactMatch,
    pointsAwarded: exactMatch ? points : 0,
  };
}

/** Seconds allowed after the time limit for the client's auto-submit to reach the server. */
export const QUIZ_SUBMIT_GRACE_SECONDS = 120;

export function isAttemptExpired(
  startedAt: Date,
  timeLimitMinutes: number | null | undefined,
  now: number = Date.now(),
): boolean {
  if (!timeLimitMinutes || timeLimitMinutes <= 0) return false;
  const deadline =
    startedAt.getTime() +
    (timeLimitMinutes * 60 + QUIZ_SUBMIT_GRACE_SECONDS) * 1000;
  return now > deadline;
}

/**
 * Validates the answer options of a question. Returns a Vietnamese error message,
 * or null when the options are acceptable for the question type.
 */
export function validateQuestionOptions(
  type: QuestionType,
  options: Array<{ content: string; isCorrect: boolean }>,
): string | null {
  if (type === QuestionType.ESSAY) return null;
  if (options.length < 2) {
    return 'Câu hỏi trắc nghiệm cần ít nhất 2 phương án';
  }
  if (options.some((o) => !o.content || !o.content.trim())) {
    return 'Nội dung phương án không được để trống';
  }
  const correct = options.filter((o) => o.isCorrect).length;
  if (correct < 1) {
    return 'Cần chọn ít nhất 1 đáp án đúng';
  }
  if (
    (type === QuestionType.SINGLE_CHOICE || type === QuestionType.TRUE_FALSE) &&
    correct !== 1
  ) {
    return 'Câu hỏi một đáp án hoặc Đúng/Sai chỉ được có đúng 1 đáp án đúng';
  }
  return null;
}

export interface OptionChangePlan<T> {
  toUpdate: Array<T & { id: string; orderIndex: number }>;
  toCreate: Array<T & { orderIndex: number }>;
  toDeleteIds: string[];
  unknownIds: string[];
}

/**
 * Splits the submitted option list into updates (known id), creates (no id) and
 * deletes (existing ids that were left out). Ids that don't belong to the question
 * are reported in unknownIds. orderIndex follows the submitted order (1-based).
 */
export function planOptionChanges<T extends { id?: string | null }>(
  existingIds: string[],
  incoming: T[],
): OptionChangePlan<T> {
  const existing = new Set(existingIds);
  const kept = new Set<string>();
  const plan: OptionChangePlan<T> = {
    toUpdate: [],
    toCreate: [],
    toDeleteIds: [],
    unknownIds: [],
  };
  incoming.forEach((opt, idx) => {
    const orderIndex = idx + 1;
    if (opt.id) {
      if (existing.has(opt.id) && !kept.has(opt.id)) {
        kept.add(opt.id);
        plan.toUpdate.push({ ...opt, id: opt.id, orderIndex });
      } else {
        plan.unknownIds.push(opt.id);
      }
    } else {
      plan.toCreate.push({ ...opt, orderIndex });
    }
  });
  plan.toDeleteIds = existingIds.filter((id) => !kept.has(id));
  return plan;
}

/** Stored on an attempt when it starts: what the learner was shown, in that order. */
export interface AttemptOrderEntry {
  questionId: string;
  optionIds: string[];
  /** Absent on attempts started before points were recorded */
  points?: number;
}

function readAttemptOrder(order: unknown): AttemptOrderEntry[] | null {
  return Array.isArray(order) && order.length > 0
    ? (order as AttemptOrderEntry[])
    : null;
}

/**
 * The questions as this attempt holds them: same order, same points, without questions added
 * later. An option added later goes after the stored ones.
 */
export function attemptQuestions<
  Q extends { id: string; points: number; options: Array<{ id: string }> },
>(questions: Q[], order: unknown): Q[] {
  const entries = readAttemptOrder(order);
  if (!entries) return questions;
  const byId = new Map(questions.map((q) => [q.id, q]));
  return entries.flatMap((entry) => {
    const q = byId.get(entry.questionId);
    if (!q) return [];
    const rank = new Map(entry.optionIds.map((id, idx) => [id, idx]));
    const at = (id: string) => rank.get(id) ?? rank.size;
    return [
      {
        ...q,
        points: entry.points ?? q.points,
        options: [...q.options].sort((a, b) => at(a.id) - at(b.id)),
      },
    ];
  });
}

/** Extra attempts are cumulative; the largest number stored on any attempt is the total. */
export function extraAttemptsTotal(
  attempts: Array<{ extraAttemptsGranted: number }>,
): number {
  return attempts.reduce((max, a) => Math.max(max, a.extraAttemptsGranted), 0);
}

/**
 * Whether a learner may see the right answers of one of their attempts. Under
 * AFTER_MAX_ATTEMPTS an open attempt keeps the earlier ones closed too.
 */
export function canRevealAnswers(
  policy: 'AFTER_SUBMIT' | 'AFTER_MAX_ATTEMPTS' | 'NEVER',
  attemptStatus: string,
  attempts: Array<{ status: string; extraAttemptsGranted: number }>,
  maxAttempts: number,
): boolean {
  if (attemptStatus === 'IN_PROGRESS') return false;
  if (policy === 'AFTER_SUBMIT') return true;
  if (policy !== 'AFTER_MAX_ATTEMPTS') return false;
  return (
    attempts.every((a) => a.status !== 'IN_PROGRESS') &&
    attempts.length >= maxAttempts + extraAttemptsTotal(attempts)
  );
}

/** While answers are hidden, right or wrong stays hidden too. An essay mark gives nothing away. */
export function hideAnswerResults<
  A extends {
    questionId: string;
    isCorrect: boolean | null;
    pointsAwarded: number | null;
  },
>(answers: A[], questions: Array<{ id: string; type: string }>): A[] {
  const essays = new Set(
    questions.filter((q) => q.type === 'ESSAY').map((q) => q.id),
  );
  return answers.map((a) =>
    essays.has(a.questionId)
      ? a
      : { ...a, isCorrect: null, pointsAwarded: null },
  );
}
