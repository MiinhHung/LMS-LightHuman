import {
  AttendanceStatus,
  CourseStatus,
  Prisma,
  ProgramType,
  ProgressStatus,
  QuizAttemptStatus,
  RegistrationStatus,
} from '@prisma/client';

/** Words written into exported files, the same ones StatusBadge shows on screen. */
export const PROGRESS_LABELS: Record<ProgressStatus, string> = {
  NOT_STARTED: 'Chưa bắt đầu',
  IN_PROGRESS: 'Đang học',
  COMPLETED: 'Hoàn thành',
  OVERDUE: 'Quá hạn',
};
export const ATTEMPT_LABELS: Record<QuizAttemptStatus, string> = {
  IN_PROGRESS: 'Đang làm',
  SUBMITTED: 'Đã nộp',
  PENDING_REVIEW: 'Chờ chấm điểm',
  GRADED: 'Đã chấm',
};
export const REGISTRATION_LABELS: Record<RegistrationStatus, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã đăng ký',
  WAITLISTED: 'Danh sách chờ',
  CANCELLED: 'Đã hủy',
  REJECTED: 'Từ chối',
};
export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: 'Có mặt',
  ABSENT: 'Vắng mặt',
};

/** Below this progress an unfinished learner needs follow-up, even before the deadline. */
export const LOW_PROGRESS_PCT = 50;

export interface AssignmentProgress {
  status: ProgressStatus;
  progressPct: number;
  deadline: Date | null;
}

/**
 * Decided by the deadline alone. The stored OVERDUE status is only written when progress is
 * recalculated: it comes late, and it stays after HR extends the deadline.
 */
export function isAssignmentOverdue(a: AssignmentProgress, now: Date): boolean {
  return (
    a.status !== ProgressStatus.COMPLETED &&
    a.deadline !== null &&
    a.deadline.getTime() < now.getTime()
  );
}

/** What an assignment needs to tell whether its learner can still work on it. */
export interface StudyState {
  user: { isActive: boolean };
  course: { status: CourseStatus };
}

/** A locked account or a course learners cannot open is neither late nor to be followed up. */
export function isStillStudying(a: StudyState): boolean {
  return a.user.isActive && a.course.status === CourseStatus.PUBLISHED;
}

/** The status written in a report: overdue follows the deadline, not the stored value. */
export function reportedProgressStatus(
  a: AssignmentProgress & StudyState,
  now: Date,
): ProgressStatus {
  if (isStillStudying(a) && isAssignmentOverdue(a, now)) {
    return ProgressStatus.OVERDUE;
  }
  if (a.status !== ProgressStatus.OVERDUE) return a.status;
  return a.progressPct > 0
    ? ProgressStatus.IN_PROGRESS
    : ProgressStatus.NOT_STARTED;
}

/** The graded attempts the dashboard averages, narrowed like its assignments. */
export function gradedAttemptFilter(query: {
  departmentId?: string;
  courseId?: string;
  programType?: ProgramType;
}): Prisma.QuizAttemptWhereInput {
  const { departmentId, courseId, programType: type } = query;
  const quiz: Prisma.QuizWhereInput[] = [];
  if (courseId) quiz.push({ module: { courseId } });
  // A quiz hangs either from a program or from a module of one of its courses
  if (type) {
    quiz.push({
      OR: [
        { program: { type } },
        { module: { course: { program: { type } } } },
      ],
    });
  }
  return {
    status: QuizAttemptStatus.GRADED,
    ...(departmentId ? { user: { profile: { departmentId } } } : {}),
    ...(quiz.length ? { quiz: { AND: quiz } } : {}),
  };
}

/**
 * Learners to follow up, most urgent first: longest overdue, then nearest deadline, then
 * (no deadline) lowest progress.
 */
export function selectAttention<T extends AssignmentProgress>(
  assignments: T[],
  now: Date,
): T[] {
  const time = (a: T) => a.deadline?.getTime() ?? Number.MAX_SAFE_INTEGER;
  return assignments
    .filter(
      (a) =>
        isAssignmentOverdue(a, now) ||
        (a.status !== ProgressStatus.COMPLETED &&
          a.progressPct < LOW_PROGRESS_PCT),
    )
    .sort(
      (a, b) =>
        Number(isAssignmentOverdue(b, now)) -
          Number(isAssignmentOverdue(a, now)) ||
        time(a) - time(b) ||
        a.progressPct - b.progressPct,
    );
}
