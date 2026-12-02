import { QuestionType } from '@prisma/client';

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
