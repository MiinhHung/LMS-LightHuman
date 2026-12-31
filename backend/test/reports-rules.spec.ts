import {
  AttendanceStatus,
  ProgressStatus,
  QuizAttemptStatus,
  RegistrationStatus,
} from '@prisma/client';
import {
  ATTEMPT_LABELS,
  ATTENDANCE_LABELS,
  PROGRESS_LABELS,
  REGISTRATION_LABELS,
  isAssignmentOverdue,
  selectAttention,
} from '../src/modules/reports/reports.rules';

const NOW = new Date('2026-12-30T02:00:00Z');
const row = (
  id: string,
  status: ProgressStatus,
  progressPct: number,
  deadline: string | null = null,
) => ({
  id,
  status,
  progressPct,
  deadline: deadline ? new Date(deadline) : null,
});

describe('isAssignmentOverdue', () => {
  it('is overdue once the deadline has passed, whatever the stored status says', () => {
    expect(
      isAssignmentOverdue(
        row('a', ProgressStatus.IN_PROGRESS, 80, '2026-12-20'),
        NOW,
      ),
    ).toBe(true);
  });

  it('is never overdue after completion', () => {
    expect(
      isAssignmentOverdue(
        row('a', ProgressStatus.COMPLETED, 100, '2026-12-20'),
        NOW,
      ),
    ).toBe(false);
  });

  it('stops being overdue when the deadline is extended', () => {
    expect(
      isAssignmentOverdue(
        row('a', ProgressStatus.OVERDUE, 60, '2027-01-15'),
        NOW,
      ),
    ).toBe(false);
  });

  it('is not overdue before the deadline or without one', () => {
    expect(
      isAssignmentOverdue(
        row('a', ProgressStatus.IN_PROGRESS, 10, '2027-01-05'),
        NOW,
      ),
    ).toBe(false);
    expect(
      isAssignmentOverdue(row('a', ProgressStatus.NOT_STARTED, 0), NOW),
    ).toBe(false);
  });
});

describe('selectAttention', () => {
  const ids = (list: ReturnType<typeof row>[]) =>
    selectAttention(list, NOW).map((a) => a.id);

  it('keeps an overdue learner who is already past half of the course', () => {
    expect(
      ids([row('late', ProgressStatus.IN_PROGRESS, 90, '2026-12-01')]),
    ).toEqual(['late']);
  });

  it('leaves out completed learners and those on track', () => {
    expect(
      ids([
        row('done', ProgressStatus.COMPLETED, 100, '2026-12-01'),
        row('onTrack', ProgressStatus.IN_PROGRESS, 50, '2027-02-01'),
      ]),
    ).toEqual([]);
  });

  it('puts the longest overdue first, then the nearest deadline, then the lowest progress', () => {
    expect(
      ids([
        row('noDeadline20', ProgressStatus.IN_PROGRESS, 20),
        row('due20Jan', ProgressStatus.IN_PROGRESS, 10, '2027-01-20'),
        row('late5Dec', ProgressStatus.IN_PROGRESS, 70, '2026-12-05'),
        row('noDeadline0', ProgressStatus.NOT_STARTED, 0),
        row('late1Dec', ProgressStatus.OVERDUE, 10, '2026-12-01'),
        row('due5Jan', ProgressStatus.NOT_STARTED, 0, '2027-01-05'),
      ]),
    ).toEqual([
      'late1Dec',
      'late5Dec',
      'due5Jan',
      'due20Jan',
      'noDeadline0',
      'noDeadline20',
    ]);
  });
});

describe('report labels', () => {
  it('writes every stored status in Vietnamese', () => {
    const labelled = [
      [ProgressStatus, PROGRESS_LABELS],
      [QuizAttemptStatus, ATTEMPT_LABELS],
      [RegistrationStatus, REGISTRATION_LABELS],
      [AttendanceStatus, ATTENDANCE_LABELS],
    ] as const;
    for (const [statuses, labels] of labelled) {
      expect(Object.keys(labels).sort()).toEqual(
        Object.values(statuses).sort(),
      );
    }
  });
});
