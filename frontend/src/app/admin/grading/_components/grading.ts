import { daysFromToday, formatDate } from '@/lib/dates';
import { parseNumber } from '@/lib/numbers';

export type GradingTab = 'essays' | 'assignments';
export type GradingView = 'waiting' | 'graded';

/** What the list on the left needs to know about a quiz attempt or a submission. */
export interface QueueItem {
  id: string;
  learner: string;
  title: string;
  course: string;
  /** "Chờ 3 ngày" while waiting, the grading date afterwards */
  when: string;
  /** only once graded */
  passed?: boolean;
  score?: string;
}

/** Points typed for one question; text, so that an empty field is not a zero. */
export interface QuestionDraft {
  points: string;
  comment: string;
}

/** Message for a score field, or '' when the value can be saved. */
export function pointsError(value: string, max: number): string {
  const n = parseNumber(value);
  if (n === null) return 'Nhập điểm bằng số.';
  if (n < 0 || n > max) return `Điểm phải từ 0 đến ${max}.`;
  return '';
}

/** Same rounding and pass rule as `gradeEssayAttempt` in the backend. */
export function quizResult(points: number, max: number, passingScore: number) {
  const percentage = Math.round((points / (max || 1)) * 1000) / 10;
  return { percentage, passed: percentage >= passingScore };
}

export function waitingLabel(submittedAt: string): string {
  const days = -daysFromToday(submittedAt);
  return days <= 0 ? 'Nộp hôm nay' : `Chờ ${days} ngày`;
}

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString('vi-VN', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export const isWaiting = (submission: any) =>
  submission.status === 'SUBMITTED' || submission.status === 'UNDER_REVIEW';

export function attemptItem(attempt: any): QueueItem {
  const graded = attempt.status === 'GRADED';
  return {
    id: attempt.id,
    learner: attempt.user.fullName,
    title: attempt.quiz.title,
    course: attempt.quiz.module?.course?.title ?? '',
    when: graded
      ? `Chấm ngày ${formatDate(attempt.gradedAt)}`
      : waitingLabel(attempt.submittedAt),
    ...(graded
      ? { passed: attempt.passed, score: `${attempt.percentage ?? 0}%` }
      : {}),
  };
}

export function submissionItem(submission: any): QueueItem {
  const { review, assignment } = submission;
  const graded = !isWaiting(submission);
  return {
    id: submission.id,
    learner: submission.user.fullName,
    title: assignment.title,
    course: assignment.module.course.title,
    when:
      graded && review
        ? `Chấm ngày ${formatDate(review.reviewedAt)}`
        : waitingLabel(submission.submittedAt),
    ...(graded
      ? {
          passed: submission.status === 'PASSED',
          score:
            review?.score != null
              ? `${review.score}/${assignment.maxScore} điểm`
              : undefined,
        }
      : {}),
  };
}
