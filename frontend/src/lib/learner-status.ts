import type { ProgressStatus } from './shared';

/**
 * Where a learner stands on a course. The stored status turns OVERDUE only when progress is
 * recalculated and stays that way after the deadline moves, so the deadline decides here.
 * Same rule as `reports.rules.ts` in the backend.
 */
export function learnerStatus(assignment: {
  status: ProgressStatus;
  deadline: string | null;
  progressPct: number;
}): ProgressStatus {
  const { status, deadline, progressPct } = assignment;
  if (status === 'COMPLETED') return status;
  if (deadline && new Date(deadline) < new Date()) return 'OVERDUE';
  if (status !== 'OVERDUE') return status;
  return progressPct > 0 ? 'IN_PROGRESS' : 'NOT_STARTED';
}
