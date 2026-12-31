'use client';

import React, { useId } from 'react';
import { Plus, X } from '@phosphor-icons/react';
import {
  LABEL_CLS,
  SelectField,
  TextArea,
  TextField,
} from '@/app/admin/_components/fields';
import {
  btnSecondarySm,
  FieldError,
  formCls,
  iconBtn,
  inputCls,
} from '@/app/admin/_components/ui';
import { apiFetch } from '@/lib/api';
import type { QuestionType } from '@/lib/shared';
import { questionKey, type QuestionData } from './course-editor';
import { SaveBar } from './parts';
import {
  hasOneAnswer,
  markCorrect,
  optionsForType,
  QUESTION_TYPE_LABEL,
  questionErrors,
  questionPayload,
  toQuestionForm,
  type OptionForm,
} from './question';
import type { EditorCtx } from './use-course-editor';
import { useEditForm } from './use-edit-form';

function OptionList({
  type,
  options,
  isAnswered,
  error,
  onChange,
  onMark,
}: {
  type: QuestionType;
  options: OptionForm[];
  isAnswered: boolean;
  error?: string;
  onChange: (options: OptionForm[]) => void;
  onMark: (index: number, isCorrect: boolean) => void;
}) {
  const name = useId();
  const edit = (index: number, content: string) =>
    onChange(options.map((o, i) => (i === index ? { ...o, content } : o)));
  return (
    <fieldset aria-describedby={error ? `${name}-error` : undefined}>
      <legend className={LABEL_CLS}>Phương án, đánh dấu đáp án đúng</legend>
      <ul className="space-y-2">
        {options.map((option, i) => (
          <li key={option.id ?? i} className="flex items-center gap-2">
            <label className="flex h-11 w-9 shrink-0 cursor-pointer items-center justify-center">
              <span className="sr-only">Phương án {i + 1} là đáp án đúng</span>
              <input
                type={hasOneAnswer(type) ? 'radio' : 'checkbox'}
                name={name}
                checked={option.isCorrect}
                onChange={(e) => onMark(i, e.target.checked)}
                aria-invalid={Boolean(error)}
                className="h-5 w-5"
              />
            </label>
            <input
              value={option.content}
              onChange={(e) => edit(i, e.target.value)}
              aria-label={`Nội dung phương án ${i + 1}`}
              aria-invalid={Boolean(error) && !option.content.trim()}
              autoComplete="off"
              className={`${inputCls} min-w-0 flex-1`}
            />
            <button
              type="button"
              // Learners have already picked among the old options
              disabled={isAnswered && Boolean(option.id)}
              onClick={() => onChange(options.filter((_, j) => j !== i))}
              aria-label={`Xóa phương án ${i + 1}`}
              className={iconBtn}
            >
              <X size={16} />
            </button>
          </li>
        ))}
      </ul>
      {type !== 'TRUE_FALSE' && (
        <button
          type="button"
          onClick={() =>
            onChange([...options, { content: '', isCorrect: false }])
          }
          className={`${btnSecondarySm} mt-3`}
        >
          <Plus size={14} aria-hidden="true" />
          Thêm phương án
        </button>
      )}
      {error && <FieldError id={`${name}-error`}>{error}</FieldError>}
    </fieldset>
  );
}

/** One question being written; `number` is its place in the quiz. */
export function QuestionEditor({
  ctx,
  quizId,
  question,
  number,
  onClose,
}: {
  ctx: EditorCtx;
  quizId: string;
  question?: QuestionData;
  number: number;
  onClose: () => void;
}) {
  const answers = question?._count?.answers ?? 0;
  const isAnswered = answers > 0;
  const form = useEditForm({
    ctx,
    draftKey: questionKey(quizId, question?.id),
    isNew: !question,
    saved: toQuestionForm(question),
    savedText: 'Đã lưu câu hỏi',
    check: questionErrors,
    send: async (values) => {
      const payload = questionPayload(values);
      if (question) {
        await apiFetch(`/quizzes/questions/${question.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch(`/quizzes/${quizId}/questions`, {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            explanation: payload.explanation ?? undefined,
          }),
        });
      }
      return onClose;
    },
  });
  const { form: values, set, errors } = form;
  const hasOldOptions = (question?.options.length ?? 0) > 0;

  return (
    <form
      ref={form.formRef}
      onSubmit={form.submit}
      noValidate
      aria-label={`Câu ${number}`}
      className={formCls}
    >
      <div className="space-y-5 px-5 py-5 sm:px-6">
        <div>
          <h3 className="text-[16px] font-semibold text-ink">
            {question ? `Sửa câu ${number}` : `Câu ${number}`}
          </h3>
          {isAnswered && (
            <p className="mt-1 text-[14px] text-warn">
              Câu hỏi đã có học viên trả lời: bạn sửa được nội dung và thêm
              phương án, nhưng không xóa được phương án cũ.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-start gap-4">
          <SelectField
            label="Loại câu hỏi"
            value={values.type}
            onChange={(type) =>
              set({
                type,
                options: optionsForType(type, values.options, isAnswered),
              })
            }
            options={Object.entries(QUESTION_TYPE_LABEL).map(
              ([value, label]) => ({
                value: value as QuestionType,
                label,
                disabled: value === 'ESSAY' && isAnswered && hasOldOptions,
              }),
            )}
            className="min-w-56 flex-1"
          />
          <TextField
            label="Điểm"
            inputMode="decimal"
            value={values.points}
            onChange={(points) => set({ points })}
            error={errors.points}
            className="w-28 max-sm:w-full"
          />
        </div>
        <TextArea
          label="Câu hỏi"
          rows={2}
          value={values.content}
          onChange={(content) => set({ content })}
          error={errors.content}
        />
        {values.type !== 'ESSAY' && (
          <OptionList
            type={values.type}
            options={values.options}
            isAnswered={isAnswered}
            error={errors.options}
            onChange={(options) => set({ options })}
            onMark={(index, isCorrect) =>
              set({ options: markCorrect(values, index, isCorrect) })
            }
          />
        )}
        <TextArea
          label="Giải thích"
          optional
          rows={2}
          hint="Hiện cùng đáp án, theo cài đặt của bài kiểm tra."
          value={values.explanation}
          onChange={(explanation) => set({ explanation })}
        />
      </div>
      <SaveBar form={form} submitLabel="Lưu câu hỏi" onCancel={onClose} />
    </form>
  );
}
