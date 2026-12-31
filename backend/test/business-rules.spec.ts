import { ProgressStatus, QuestionType } from '@prisma/client';
import { evaluateModuleCompletion } from '../src/modules/progress/progress.rules';
import {
  isAttemptExpired,
  QUIZ_SUBMIT_GRACE_SECONDS,
  scoreObjectiveQuestion,
} from '../src/modules/quizzes/quizzes.rules';
import { isSessionFull } from '../src/modules/training-sessions/training-sessions.rules';

describe('scoreObjectiveQuestion', () => {
  const options = [
    { id: 'a', isCorrect: true },
    { id: 'b', isCorrect: false },
    { id: 'c', isCorrect: true },
  ];

  it('awards full points only for an exact match of correct options', () => {
    expect(
      scoreObjectiveQuestion(QuestionType.MULTIPLE_CHOICE, 2, options, [
        'c',
        'a',
      ]),
    ).toEqual({
      isCorrect: true,
      pointsAwarded: 2,
    });
  });

  it('gives zero for a partial or over-selected answer', () => {
    expect(
      scoreObjectiveQuestion(QuestionType.MULTIPLE_CHOICE, 2, options, ['a'])
        .pointsAwarded,
    ).toBe(0);
    expect(
      scoreObjectiveQuestion(QuestionType.MULTIPLE_CHOICE, 2, options, [
        'a',
        'b',
        'c',
      ]).pointsAwarded,
    ).toBe(0);
  });

  it('ignores duplicate selections', () => {
    expect(
      scoreObjectiveQuestion(QuestionType.MULTIPLE_CHOICE, 1, options, [
        'a',
        'a',
        'c',
      ]).isCorrect,
    ).toBe(true);
  });

  it('never auto-scores essay questions', () => {
    expect(scoreObjectiveQuestion(QuestionType.ESSAY, 5, [], [])).toEqual({
      isCorrect: false,
      pointsAwarded: 0,
    });
  });
});

describe('isAttemptExpired', () => {
  const start = new Date('2026-12-01T09:00:00Z');

  it('never expires when the quiz has no time limit', () => {
    expect(isAttemptExpired(start, null, start.getTime() + 10 * 3600_000)).toBe(
      false,
    );
    expect(isAttemptExpired(start, 0, start.getTime() + 10 * 3600_000)).toBe(
      false,
    );
  });

  it('allows submission within the limit plus the grace period', () => {
    const atLimitPlusGrace =
      start.getTime() + (15 * 60 + QUIZ_SUBMIT_GRACE_SECONDS) * 1000;
    expect(isAttemptExpired(start, 15, atLimitPlusGrace)).toBe(false);
  });

  it('expires after the grace period', () => {
    const late =
      start.getTime() + (15 * 60 + QUIZ_SUBMIT_GRACE_SECONDS + 1) * 1000;
    expect(isAttemptExpired(start, 15, late)).toBe(true);
  });
});

describe('evaluateModuleCompletion', () => {
  it('requires every mandatory lesson, quiz and assignment', () => {
    expect(
      evaluateModuleCompletion({
        mandatoryLessonStatuses: [
          ProgressStatus.COMPLETED,
          ProgressStatus.COMPLETED,
        ],
        mandatoryQuizzesPassed: [true],
        mandatoryAssignmentsPassed: [],
      }),
    ).toBe(true);
    expect(
      evaluateModuleCompletion({
        mandatoryLessonStatuses: [
          ProgressStatus.COMPLETED,
          ProgressStatus.IN_PROGRESS,
        ],
        mandatoryQuizzesPassed: [true],
        mandatoryAssignmentsPassed: [],
      }),
    ).toBe(false);
    expect(
      evaluateModuleCompletion({
        mandatoryLessonStatuses: [ProgressStatus.COMPLETED],
        mandatoryQuizzesPassed: [false],
        mandatoryAssignmentsPassed: [true],
      }),
    ).toBe(false);
  });
});

describe('isSessionFull', () => {
  it('is full once confirmed seats reach capacity', () => {
    expect(isSessionFull(29, 30)).toBe(false);
    expect(isSessionFull(30, 30)).toBe(true);
    expect(isSessionFull(31, 30)).toBe(true);
  });
});
