import { QuestionType } from '@prisma/client';
import {
  normalizeFileTypes,
  parseDueDate,
} from '../src/modules/assignments/assignments.rules';
import {
  planOptionChanges,
  validateQuestionOptions,
} from '../src/modules/quizzes/quizzes.rules';

describe('validateQuestionOptions', () => {
  const opt = (content: string, isCorrect: boolean) => ({ content, isCorrect });

  it('accepts essays without options', () => {
    expect(validateQuestionOptions(QuestionType.ESSAY, [])).toBeNull();
  });

  it('requires at least two options for objective questions', () => {
    expect(
      validateQuestionOptions(QuestionType.SINGLE_CHOICE, [opt('A', true)]),
    ).toMatch(/ít nhất 2/);
  });

  it('rejects blank option text', () => {
    expect(
      validateQuestionOptions(QuestionType.MULTIPLE_CHOICE, [
        opt('A', true),
        opt('  ', false),
      ]),
    ).toMatch(/không được để trống/);
  });

  it('requires at least one correct option', () => {
    expect(
      validateQuestionOptions(QuestionType.MULTIPLE_CHOICE, [
        opt('A', false),
        opt('B', false),
      ]),
    ).toMatch(/ít nhất 1 đáp án đúng/);
  });

  it('requires exactly one correct option for single choice and true/false', () => {
    const two = [opt('A', true), opt('B', true)];
    expect(validateQuestionOptions(QuestionType.SINGLE_CHOICE, two)).toMatch(
      /đúng 1 đáp án/,
    );
    expect(validateQuestionOptions(QuestionType.TRUE_FALSE, two)).toMatch(
      /đúng 1 đáp án/,
    );
    expect(
      validateQuestionOptions(QuestionType.MULTIPLE_CHOICE, two),
    ).toBeNull();
    expect(
      validateQuestionOptions(QuestionType.TRUE_FALSE, [
        opt('Đúng', true),
        opt('Sai', false),
      ]),
    ).toBeNull();
  });
});

describe('planOptionChanges', () => {
  it('splits into update, create and delete keeping submitted order', () => {
    const plan = planOptionChanges(
      ['a', 'b', 'c'],
      [
        { id: 'c', content: 'C' },
        { content: 'new' },
        { id: 'a', content: 'A' },
      ],
    );
    expect(plan.toUpdate.map((o) => [o.id, o.orderIndex])).toEqual([
      ['c', 1],
      ['a', 3],
    ]);
    expect(plan.toCreate).toEqual([{ content: 'new', orderIndex: 2 }]);
    expect(plan.toDeleteIds).toEqual(['b']);
    expect(plan.unknownIds).toEqual([]);
  });

  it('reports ids that do not belong to the question, and duplicates', () => {
    const plan = planOptionChanges(
      ['a'],
      [{ id: 'a' }, { id: 'a' }, { id: 'zzz' }],
    );
    expect(plan.unknownIds).toEqual(['a', 'zzz']);
    expect(plan.toDeleteIds).toEqual([]);
  });
});

describe('normalizeFileTypes', () => {
  it('lower-cases, adds a leading dot and removes blanks and duplicates', () => {
    expect(normalizeFileTypes(['PDF', '.docx', ' ', '..png', 'pdf'])).toEqual([
      '.pdf',
      '.docx',
      '.png',
    ]);
    expect(normalizeFileTypes(undefined)).toEqual([]);
  });
});

describe('parseDueDate', () => {
  it('clears on empty values and flags invalid dates', () => {
    expect(parseDueDate(null)).toBeNull();
    expect(parseDueDate('')).toBeNull();
    expect(parseDueDate('not-a-date')).toBe('invalid');
    expect(parseDueDate('2026-12-31')).toBeInstanceOf(Date);
  });
});
