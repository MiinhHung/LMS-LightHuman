'use client';

import React, { useState } from 'react';
import { Plus, Trash } from '@phosphor-icons/react';
import { apiFetch } from '@/lib/api';
import {
  Check,
  EditorCtx,
  ErrorText,
  Field,
  FormActions,
  dangerLinkBtn,
  emptyToNull,
  inputCls,
  linkBtn,
  smallBtn,
  useAction,
} from './shared';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';

type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'ESSAY';

const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  SINGLE_CHOICE: 'Trắc nghiệm 1 đáp án',
  MULTIPLE_CHOICE: 'Nhiều đáp án đúng',
  TRUE_FALSE: 'Đúng / Sai',
  ESSAY: 'Tự luận',
};

const ANSWER_POLICY_LABEL: Record<string, string> = {
  AFTER_SUBMIT: 'Ngay sau khi nộp bài',
  AFTER_MAX_ATTEMPTS: 'Sau khi hết lượt làm bài',
  NEVER: 'Không hiển thị',
};

interface OptionState {
  id?: string;
  content: string;
  isCorrect: boolean;
}

interface QuestionFormState {
  type: QuestionType;
  content: string;
  explanation: string;
  points: string;
  options: OptionState[];
}

const blankOptions = (): OptionState[] => [
  { content: '', isCorrect: true },
  { content: '', isCorrect: false },
  { content: '', isCorrect: false },
];

/** Same rules as the API, checked before sending so the admin gets instant feedback. */
function checkOptions(form: QuestionFormState): string {
  if (form.type === 'ESSAY') return '';
  if (form.options.length < 2)
    return 'Câu hỏi trắc nghiệm cần ít nhất 2 phương án.';
  if (form.options.some((o) => !o.content.trim()))
    return 'Nội dung phương án không được để trống.';
  const correct = form.options.filter((o) => o.isCorrect).length;
  if (correct < 1) return 'Cần chọn ít nhất 1 đáp án đúng.';
  if (form.type !== 'MULTIPLE_CHOICE' && correct !== 1)
    return 'Câu hỏi này chỉ được có đúng 1 đáp án đúng.';
  return '';
}

function QuestionForm({
  idPrefix,
  initial,
  lockOptions,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  idPrefix: string;
  initial: QuestionFormState;
  /** The question already has learner answers: options can be edited but not removed. */
  lockOptions: boolean;
  submitLabel: string;
  onSubmit: (form: QuestionFormState) => Promise<void>;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<QuestionFormState>(initial);
  const { busy, error, setError, run } = useAction();
  const singleAnswer = form.type !== 'MULTIPLE_CHOICE';

  const setType = (type: QuestionType) => {
    let options = form.options;
    if (
      type === 'TRUE_FALSE' &&
      !lockOptions &&
      options.every((o) => !o.content.trim())
    ) {
      options = [
        { content: 'Đúng', isCorrect: true },
        { content: 'Sai', isCorrect: false },
      ];
    } else if (type !== 'ESSAY' && options.length === 0) {
      options = blankOptions();
    } else if (type !== 'MULTIPLE_CHOICE') {
      // keep only the first correct option for single-answer types
      let seen = false;
      options = options.map((o) => {
        const keep = o.isCorrect && !seen;
        if (o.isCorrect) seen = true;
        return { ...o, isCorrect: keep };
      });
    }
    setForm({ ...form, type, options });
  };

  const setOption = (idx: number, patch: Partial<OptionState>) => {
    const options = form.options.map((o, i) => {
      if (i === idx) return { ...o, ...patch };
      if (patch.isCorrect && singleAnswer) return { ...o, isCorrect: false };
      return o;
    });
    setForm({ ...form, options });
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const problem = checkOptions(form);
    if (problem) {
      setError(problem);
      return;
    }
    run(() => onSubmit(form));
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-line bg-white p-4"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Field
          label="Loại câu hỏi"
          htmlFor={`${idPrefix}-type`}
          className="sm:col-span-2"
        >
          <select
            id={`${idPrefix}-type`}
            value={form.type}
            onChange={(e) => setType(e.target.value as QuestionType)}
            className={inputCls}
          >
            {(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((t) => (
              <option
                key={t}
                value={t}
                disabled={
                  lockOptions && t === 'ESSAY' && form.options.length > 0
                }
              >
                {QUESTION_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Điểm" htmlFor={`${idPrefix}-points`}>
          <input
            id={`${idPrefix}-points`}
            type="number"
            min={0}
            step="0.5"
            value={form.points}
            onChange={(e) => setForm({ ...form, points: e.target.value })}
            className={inputCls}
          />
        </Field>
      </div>
      <Field label="Nội dung câu hỏi" htmlFor={`${idPrefix}-content`}>
        <textarea
          id={`${idPrefix}-content`}
          rows={2}
          required
          value={form.content}
          onChange={(e) => setForm({ ...form, content: e.target.value })}
          className={inputCls}
        />
      </Field>

      {form.type !== 'ESSAY' && (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-xs font-medium text-body">
            Phương án trả lời (
            {singleAnswer ? 'chọn 1 đáp án đúng' : 'đánh dấu mọi đáp án đúng'})
          </legend>
          {lockOptions && (
            <p className="text-[11px] text-muted">
              Câu hỏi đã có học viên trả lời: bạn có thể sửa nội dung, đáp án
              đúng và thêm phương án, nhưng không thể xóa phương án cũ.
            </p>
          )}
          {form.options.map((opt, idx) => {
            const optId = `${idPrefix}-opt-${idx}`;
            return (
              <div
                key={opt.id ?? `new-${idx}`}
                className="flex items-center gap-2"
              >
                <input
                  id={`${optId}-correct`}
                  type={singleAnswer ? 'radio' : 'checkbox'}
                  name={`${idPrefix}-correct`}
                  checked={opt.isCorrect}
                  onChange={(e) =>
                    setOption(idx, { isCorrect: e.target.checked })
                  }
                  className="h-4 w-4 accent-ink"
                />
                <label htmlFor={`${optId}-correct`} className="sr-only">
                  Phương án {idx + 1} là đáp án đúng
                </label>
                <label htmlFor={optId} className="sr-only">
                  Nội dung phương án {idx + 1}
                </label>
                <input
                  id={optId}
                  required
                  value={opt.content}
                  onChange={(e) => setOption(idx, { content: e.target.value })}
                  placeholder={`Phương án ${idx + 1}`}
                  className={`${inputCls} flex-1 py-1.5 text-xs`}
                />
                {form.options.length > 2 && !(lockOptions && opt.id) && (
                  <button
                    type="button"
                    aria-label={`Xóa phương án ${idx + 1}`}
                    onClick={() =>
                      setForm({
                        ...form,
                        options: form.options.filter((_, i) => i !== idx),
                      })
                    }
                    className="rounded p-1 text-danger hover:bg-danger-soft"
                  >
                    <Trash size={14} aria-hidden />
                  </button>
                )}
              </div>
            );
          })}
          <button
            type="button"
            onClick={() =>
              setForm({
                ...form,
                options: [...form.options, { content: '', isCorrect: false }],
              })
            }
            className={linkBtn}
          >
            + Thêm phương án
          </button>
        </fieldset>
      )}

      <Field
        label="Giải thích đáp án (không bắt buộc)"
        htmlFor={`${idPrefix}-explanation`}
      >
        <textarea
          id={`${idPrefix}-explanation`}
          rows={2}
          value={form.explanation}
          onChange={(e) => setForm({ ...form, explanation: e.target.value })}
          className={inputCls}
        />
      </Field>
      <ErrorText message={error} />
      <FormActions busy={busy} submitLabel={submitLabel} onCancel={onCancel} />
    </form>
  );
}

function questionPayload(form: QuestionFormState) {
  return {
    type: form.type,
    content: form.content.trim(),
    explanation: emptyToNull(form.explanation),
    points: Number(form.points) || 0,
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

function QuestionRow({
  question,
  index,
  ctx,
}: {
  question: any;
  index: number;
  ctx: EditorCtx;
}) {
  const [editing, setEditing] = useState(false);
  const del = useAction();
  const answered = (question._count?.answers ?? 0) > 0;

  const { confirm: askConfirm } = useConfirmDialog();
  const remove = async () => {
    const ok = await askConfirm({
      title: `Xóa câu hỏi ${index + 1}?`,
      message: 'Câu hỏi và các lựa chọn của nó sẽ bị xóa khỏi bài kiểm tra.',
      confirmLabel: 'Xóa',
      tone: 'danger',
    });
    if (!ok) return;
    del.run(async () => {
      await apiFetch(`/quizzes/questions/${question.id}`, { method: 'DELETE' });
      ctx.notify('Đã xóa câu hỏi.');
      await ctx.reload();
    });
  };

  if (editing) {
    return (
      <li>
        <QuestionForm
          idPrefix={`q-${question.id}`}
          lockOptions={answered}
          submitLabel="Lưu thay đổi"
          initial={{
            type: question.type,
            content: question.content,
            explanation: question.explanation ?? '',
            points: String(question.points ?? 1),
            options: (question.options ?? []).map((o: any) => ({
              id: o.id,
              content: o.content,
              isCorrect: o.isCorrect,
            })),
          }}
          onCancel={() => setEditing(false)}
          onSubmit={async (form) => {
            await apiFetch(`/quizzes/questions/${question.id}`, {
              method: 'PATCH',
              body: JSON.stringify(questionPayload(form)),
            });
            setEditing(false);
            ctx.notify(`Đã lưu câu hỏi ${index + 1}.`);
            await ctx.reload();
          }}
        />
      </li>
    );
  }

  return (
    <li className="rounded-xl border border-line bg-white px-4 py-3 text-[13px] transition-colors hover:border-line-strong">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-muted">
            Câu {index + 1} ·{' '}
            {QUESTION_TYPE_LABEL[question.type as QuestionType]} ·{' '}
            {question.points} điểm
            {answered ? ` · ${question._count.answers} lượt trả lời` : ''}
          </p>
          <p className="mt-1 whitespace-pre-line text-sm font-medium text-ink">
            {question.content}
          </p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            className={linkBtn}
            onClick={() => setEditing(true)}
          >
            Sửa
          </button>
          <button
            type="button"
            className={dangerLinkBtn}
            disabled={del.busy || answered}
            title={
              answered
                ? 'Câu hỏi đã có học viên trả lời nên không thể xóa; bạn vẫn sửa được nội dung.'
                : undefined
            }
            onClick={remove}
          >
            Xóa
          </button>
        </div>
      </div>
      {question.options?.length > 0 && (
        <ul className="mt-2 space-y-1">
          {question.options.map((o: any) => (
            <li
              key={o.id}
              className={
                o.isCorrect
                  ? 'rounded bg-success-soft px-2 py-1 text-success'
                  : 'px-2 py-1 text-body'
              }
            >
              <span aria-hidden>{o.isCorrect ? '✓ ' : '○ '}</span>
              {o.content}
              {o.isCorrect && <span className="sr-only"> (đáp án đúng)</span>}
            </li>
          ))}
        </ul>
      )}
      {question.explanation && (
        <p className="mt-2 text-muted">Giải thích: {question.explanation}</p>
      )}
      <div className="mt-2">
        <ErrorText message={del.error} />
      </div>
    </li>
  );
}

function QuizSettingsForm({
  quiz,
  ctx,
  onClose,
}: {
  quiz: any;
  ctx: EditorCtx;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    title: quiz.title ?? '',
    description: quiz.description ?? '',
    passingScore: String(quiz.passingScore ?? 80),
    timeLimitMinutes: quiz.timeLimitMinutes
      ? String(quiz.timeLimitMinutes)
      : '',
    maxAttempts: String(quiz.maxAttempts ?? 3),
    shuffleQuestions: Boolean(quiz.shuffleQuestions),
    shuffleOptions: Boolean(quiz.shuffleOptions),
    showAnswerPolicy: quiz.showAnswerPolicy ?? 'AFTER_SUBMIT',
    isMandatory: Boolean(quiz.isMandatory),
    isPublished: Boolean(quiz.isPublished),
  });
  const { busy, error, run } = useAction();
  const p = `quiz-${quiz.id}`;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await apiFetch(`/quizzes/${quiz.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: form.title.trim(),
          description: emptyToNull(form.description),
          passingScore: Number(form.passingScore),
          timeLimitMinutes: form.timeLimitMinutes
            ? Math.round(Number(form.timeLimitMinutes))
            : null,
          maxAttempts: Math.round(Number(form.maxAttempts)),
          shuffleQuestions: form.shuffleQuestions,
          shuffleOptions: form.shuffleOptions,
          showAnswerPolicy: form.showAnswerPolicy,
          isMandatory: form.isMandatory,
          isPublished: form.isPublished,
        }),
      });
      onClose();
      ctx.notify('Đã lưu cài đặt bài kiểm tra.');
      await ctx.reload();
    });
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-line bg-white p-4"
    >
      <h4 className="text-xs font-semibold text-ink">Cài đặt bài kiểm tra</h4>
      <Field label="Tên bài kiểm tra" htmlFor={`${p}-title`}>
        <input
          id={`${p}-title`}
          required
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          className={inputCls}
        />
      </Field>
      <Field label="Mô tả" htmlFor={`${p}-description`}>
        <textarea
          id={`${p}-description`}
          rows={2}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className={inputCls}
        />
      </Field>
      <div className="grid gap-3 sm:grid-cols-4">
        <Field label="Điểm đạt (%)" htmlFor={`${p}-passing`}>
          <input
            id={`${p}-passing`}
            type="number"
            min={0}
            max={100}
            required
            value={form.passingScore}
            onChange={(e) => setForm({ ...form, passingScore: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field
          label="Giới hạn thời gian (phút)"
          htmlFor={`${p}-time`}
          hint="Bỏ trống nếu không giới hạn."
        >
          <input
            id={`${p}-time`}
            type="number"
            min={1}
            value={form.timeLimitMinutes}
            onChange={(e) =>
              setForm({ ...form, timeLimitMinutes: e.target.value })
            }
            className={inputCls}
          />
        </Field>
        <Field label="Số lượt làm tối đa" htmlFor={`${p}-attempts`}>
          <input
            id={`${p}-attempts`}
            type="number"
            min={1}
            required
            value={form.maxAttempts}
            onChange={(e) => setForm({ ...form, maxAttempts: e.target.value })}
            className={inputCls}
          />
        </Field>
        <Field label="Hiển thị đáp án" htmlFor={`${p}-policy`}>
          <select
            id={`${p}-policy`}
            value={form.showAnswerPolicy}
            onChange={(e) =>
              setForm({ ...form, showAnswerPolicy: e.target.value })
            }
            className={inputCls}
          >
            {Object.entries(ANSWER_POLICY_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Check
          id={`${p}-shuffle-q`}
          label="Xáo trộn câu hỏi"
          checked={form.shuffleQuestions}
          onChange={(v) => setForm({ ...form, shuffleQuestions: v })}
        />
        <Check
          id={`${p}-shuffle-o`}
          label="Xáo trộn phương án"
          checked={form.shuffleOptions}
          onChange={(v) => setForm({ ...form, shuffleOptions: v })}
        />
        <Check
          id={`${p}-mandatory`}
          label="Bắt buộc"
          checked={form.isMandatory}
          onChange={(v) => setForm({ ...form, isMandatory: v })}
        />
        <Check
          id={`${p}-published`}
          label="Hiển thị cho học viên"
          checked={form.isPublished}
          onChange={(v) => setForm({ ...form, isPublished: v })}
        />
      </div>
      <ErrorText message={error} />
      <FormActions busy={busy} submitLabel="Lưu thay đổi" onCancel={onClose} />
    </form>
  );
}

export function QuizPanel({ quiz, ctx }: { quiz: any; ctx: EditorCtx }) {
  const [editingSettings, setEditingSettings] = useState(false);
  const [adding, setAdding] = useState(false);
  const [showQuestions, setShowQuestions] = useState(false);
  const questions: any[] = quiz.questions ?? [];

  return (
    <div className="space-y-3 rounded-xl border border-line bg-wash p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-ink">
            {/^(Bài )?kiểm tra/i.test(quiz.title)
              ? quiz.title
              : `Bài kiểm tra: ${quiz.title}`}
          </p>
          <p className="text-[11px] text-muted">
            Điểm đạt {quiz.passingScore}% · Tối đa {quiz.maxAttempts} lượt
            {quiz.timeLimitMinutes
              ? ` · ${quiz.timeLimitMinutes} phút`
              : ''} · {questions.length} câu hỏi
            {!quiz.isPublished ? ' · Đang ẩn' : ''}
            {!quiz.isMandatory ? ' · Tự chọn' : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!editingSettings && (
            <button
              type="button"
              className={linkBtn}
              onClick={() => setEditingSettings(true)}
            >
              Sửa cài đặt
            </button>
          )}
          <button
            type="button"
            className={linkBtn}
            aria-expanded={showQuestions}
            onClick={() => setShowQuestions((v) => !v)}
          >
            {showQuestions ? 'Ẩn câu hỏi' : `Xem câu hỏi (${questions.length})`}
          </button>
          <button
            type="button"
            onClick={() => {
              setAdding(true);
              setShowQuestions(true);
            }}
            className={`btn-secondary inline-flex items-center gap-1 ${smallBtn}`}
          >
            <Plus size={13} weight="regular" aria-hidden /> Thêm câu hỏi
          </button>
        </div>
      </div>

      {editingSettings && (
        <QuizSettingsForm
          quiz={quiz}
          ctx={ctx}
          onClose={() => setEditingSettings(false)}
        />
      )}

      {showQuestions && (
        <ol className="space-y-2">
          {questions.length === 0 && !adding && (
            <li className="text-xs text-muted">Chưa có câu hỏi nào.</li>
          )}
          {questions.map((q, idx) => (
            <QuestionRow key={q.id} question={q} index={idx} ctx={ctx} />
          ))}
        </ol>
      )}

      {adding && (
        <QuestionForm
          idPrefix={`new-q-${quiz.id}`}
          lockOptions={false}
          submitLabel="Thêm câu hỏi"
          initial={{
            type: 'SINGLE_CHOICE',
            content: '',
            explanation: '',
            points: '1',
            options: blankOptions(),
          }}
          onCancel={() => setAdding(false)}
          onSubmit={async (form) => {
            const payload = questionPayload(form);
            await apiFetch(`/quizzes/${quiz.id}/questions`, {
              method: 'POST',
              body: JSON.stringify({
                ...payload,
                explanation: payload.explanation ?? undefined,
              }),
            });
            setAdding(false);
            ctx.notify('Đã thêm câu hỏi vào bài kiểm tra.');
            await ctx.reload();
          }}
        />
      )}
    </div>
  );
}
