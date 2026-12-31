import { ProgressStatus } from '@prisma/client';

/**
 * Pure helper to determine whether a module is completed.
 * Used both in production service and unit tests.
 */
export function evaluateModuleCompletion(
  input: ModuleCompletionInput,
): boolean {
  const allLessonsDone = input.mandatoryLessonStatuses.every(
    (s) => s === ProgressStatus.COMPLETED,
  );
  const allQuizzesPassed = input.mandatoryQuizzesPassed.every(Boolean);
  const allAssignmentsPassed = input.mandatoryAssignmentsPassed.every(Boolean);
  return allLessonsDone && allQuizzesPassed && allAssignmentsPassed;
}

export interface ModuleCompletionInput {
  mandatoryLessonStatuses: ProgressStatus[];
  mandatoryQuizzesPassed: boolean[];
  mandatoryAssignmentsPassed: boolean[];
}

/** The length the server read from the file wins over what the browser reports. */
export function videoDurationSeconds(
  storedSeconds: number | null | undefined,
  reportedSeconds: number | undefined,
  estimatedMinutes: number,
): number {
  if (storedSeconds && storedSeconds > 0) return storedSeconds;
  if (reportedSeconds && reportedSeconds > 0) return reportedSeconds;
  return estimatedMinutes * 60;
}

/**
 * "Mark as done" must not skip a video our own player serves. A pasted link cannot be
 * watched by the server, and a broken one needs the button.
 */
export function confirmProblem(lesson: {
  type: string;
  mediaAssetId: string | null;
}): string | null {
  return lesson.type === 'VIDEO' && lesson.mediaAssetId
    ? 'Video này được tính hoàn thành khi bạn xem, không đánh dấu thủ công được'
    : null;
}
