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
