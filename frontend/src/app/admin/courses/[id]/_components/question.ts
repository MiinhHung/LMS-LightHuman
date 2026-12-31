import type { QuestionType } from '@/lib/shared';
import { numberError, parseNumber } from '@/lib/numbers';
import { emptyToNull, type QuestionData } from './course-editor';

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Trắc nghiệm, một đáp án',
  MULTIPLE_CHOICE: 'Trắc nghiệm, nhiều đáp án',
  TRUE_FALSE: 'Đúng hoặc sai',
  ESSAY: 'Tự luận',
};

export interface OptionForm {
  /** options learners have already seen keep their id */
  id?: string;
  content: string;
  isCorrect: boolean;
}

export interface QuestionForm {
  type: QuestionType;
  content: string;
  explanation: string;
  points: string;
  options: OptionForm[];
}

const blankOptions = (): OptionForm[] => [
  { content: '', isCorrect: true },
  { content: '', isCorrect: false },
  { content: '', isCorrect: false },
];

export function toQuestionForm(question?: QuestionData): QuestionForm {
  if (!question) {
    return {
      type: 'SINGLE_CHOICE',
      content: '',
      explanation: '',
      points: '1',
      options: blankOptions(),
    };
  }
  return {
    type: question.type,
    content: question.content,
    explanation: question.explanation ?? '',
    points: String(question.points),
    options: question.options.map(({ id, content, isCorrect }) => ({
      id,
      content,
      isCorrect,
    })),
  };
}

export const hasOneAnswer = (type: QuestionType) => type !== 'MULTIPLE_CHOICE';

/** Options that suit the new type; `answered` means their wording must not be swapped. */
export function optionsForType(
  type: QuestionType,
  options: OptionForm[],
  answered: boolean,
): OptionForm[] {
  const isBlank = options.every((o) => !o.content.trim());
  if (type === 'TRUE_FALSE' && isBlank && !answered) {
    return [
      { content: 'Đúng', isCorrect: true },
      { content: 'Sai', isCorrect: false },
    ];
  }
  if (type === 'ESSAY') return options;
  if (options.length === 0) return blankOptions();
  if (!hasOneAnswer(type)) return options;
  const firstCorrect = options.findIndex((o) => o.isCorrect);
  return options.map((o, i) => ({ ...o, isCorrect: i === firstCorrect }));
}

/** Marks one option as correct, or not. Types with one answer move the mark. */
export function markCorrect(
  form: QuestionForm,
  index: number,
  isCorrect: boolean,
): OptionForm[] {
  return form.options.map((o, i) => {
    if (i === index) return { ...o, isCorrect };
    return hasOneAnswer(form.type) ? { ...o, isCorrect: false } : o;
  });
}

/** Same rules as the API, checked first so the reason shows at once and in place. */
function optionsError({ type, options }: QuestionForm): string {
  if (type === 'ESSAY') return '';
  if (options.length < 2) return 'Câu hỏi cần ít nhất 2 phương án.';
  if (options.some((o) => !o.content.trim())) {
    return 'Điền nội dung cho mọi phương án, hoặc xóa phương án còn trống.';
  }
  const correct = options.filter((o) => o.isCorrect).length;
  if (correct === 0) return 'Chọn ít nhất một đáp án đúng.';
  if (hasOneAnswer(type) && correct > 1) {
    return 'Loại câu hỏi này chỉ có một đáp án đúng.';
  }
  return '';
}

export function questionErrors(form: QuestionForm) {
  return {
    content: form.content.trim() ? '' : 'Nhập nội dung câu hỏi.',
    points: numberError(form.points, { min: 0 }),
    options: optionsError(form),
  };
}

export function questionPayload(form: QuestionForm) {
  return {
    type: form.type,
    content: form.content.trim(),
    explanation: emptyToNull(form.explanation),
    points: parseNumber(form.points) ?? 0,
    options:
      form.type === 'ESSAY'
        ? []
        : form.options.map((o) => ({
            ...(o.id ? { id: o.id } : {}),
            content: o.content.trim(),
            isCorrect: o.isCorrect,
          })),
  };
}
