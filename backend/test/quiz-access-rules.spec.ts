import { quizAccessProblem } from '../src/modules/quizzes/quizzes.rules';

const moduleQuiz = (
  course: {
    status?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
    isMandatory?: boolean;
  },
  extra: { isPublished?: boolean; isArchived?: boolean } = {},
) => ({
  isPublished: extra.isPublished ?? true,
  program: null,
  module: {
    isArchived: extra.isArchived ?? false,
    course: {
      status: course.status ?? 'PUBLISHED',
      isMandatory: course.isMandatory ?? true,
    },
  },
});

describe('quizAccessProblem', () => {
  it('lets a learner into a published course they were assigned', () => {
    expect(quizAccessProblem(moduleQuiz({}), true)).toBeNull();
  });

  it('lets anyone into a published optional course', () => {
    expect(
      quizAccessProblem(moduleQuiz({ isMandatory: false }), false),
    ).toBeNull();
  });

  it('refuses a mandatory course the learner was not assigned', () => {
    expect(quizAccessProblem(moduleQuiz({}), false)).not.toBeNull();
  });

  it('refuses a draft or archived course, even when assigned', () => {
    expect(
      quizAccessProblem(moduleQuiz({ status: 'DRAFT' }), true),
    ).not.toBeNull();
    expect(
      quizAccessProblem(moduleQuiz({ status: 'ARCHIVED' }), true),
    ).not.toBeNull();
  });

  it('refuses a hidden quiz or a removed module', () => {
    expect(
      quizAccessProblem(moduleQuiz({}, { isPublished: false }), true),
    ).not.toBeNull();
    expect(
      quizAccessProblem(moduleQuiz({}, { isArchived: true }), true),
    ).not.toBeNull();
  });

  it('follows the programme for a quiz that has no module', () => {
    const quiz = (isPublished: boolean, isArchived: boolean) => ({
      isPublished: true,
      module: null,
      program: { isPublished, isArchived },
    });
    expect(quizAccessProblem(quiz(true, false), false)).toBeNull();
    expect(quizAccessProblem(quiz(false, false), false)).not.toBeNull();
    expect(quizAccessProblem(quiz(true, true), false)).not.toBeNull();
  });
});
