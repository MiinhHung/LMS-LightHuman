'use client';

import React, { useState } from 'react';
import { CheckCircle, ListChecks, Plus } from '@phosphor-icons/react';
import {
  CheckField,
  SelectField,
  TextArea,
  TextField,
} from '@/app/admin/_components/fields';
import {
  btnPrimary,
  btnSecondary,
  btnSecondarySm,
  FieldError,
  formCls,
  linkBtn,
  linkBtnDanger,
} from '@/app/admin/_components/ui';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState, Tabs } from '@/components/ui/layout';
import { apiFetch, errorMessage } from '@/lib/api';
import { numberError, parseNumber } from '@/lib/numbers';
import {
  emptyToNull,
  isUnsaved,
  partKey,
  questionKey,
  quizSettingsKey,
  type AnswerPolicy,
  type ModuleData,
  type QuestionData,
  type QuizData,
} from './course-editor';
import { PartHeader, SaveBar } from './parts';
import { QUESTION_TYPE_LABEL } from './question';
import { QuestionEditor } from './QuestionEditor';
import type { EditorCtx } from './use-course-editor';
import { useEditForm } from './use-edit-form';

const ANSWER_POLICY_LABEL: Record<AnswerPolicy, string> = {
  AFTER_SUBMIT: 'Ngay sau khi nộp bài',
  AFTER_MAX_ATTEMPTS: 'Sau khi hết lượt làm bài',
  NEVER: 'Không hiển thị',
};

function QuestionRow({
  question,
  number,
  isDraft,
  onEdit,
  onDelete,
}: {
  question: QuestionData;
  number: number;
  isDraft: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const answers = question._count?.answers ?? 0;
  const correct = question.options.filter((o) => o.isCorrect);
  return (
    <div className="px-5 py-4 sm:px-6">
      <p className="text-[15px] font-medium text-ink">
        Câu {number}. {question.content}
      </p>
      <p className="mt-1 text-[14px] text-muted">
        {QUESTION_TYPE_LABEL[question.type]}, {question.points} điểm
        {answers > 0 && `, ${answers} lượt trả lời`}
      </p>
      {correct.map((option) => (
        <p key={option.id} className="mt-1 flex gap-2 text-[14px] text-body">
          <CheckCircle
            size={18}
            weight="fill"
            aria-label="Đáp án đúng"
            className="mt-px shrink-0 text-success"
          />
          {option.content}
        </p>
      ))}
      {isDraft && (
        <p className="mt-1 text-[14px] font-medium text-navy">Chưa lưu</p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={onEdit} className={btnSecondarySm}>
          Sửa câu {number}
        </button>
        <button
          type="button"
          disabled={answers > 0}
          onClick={onDelete}
          className={linkBtnDanger}
        >
          Xóa câu {number}
        </button>
      </div>
      {answers > 0 && (
        <p className="mt-1 text-[14px] text-muted">
          Câu hỏi đã có học viên trả lời nên không thể xóa; bạn vẫn sửa được nội
          dung.
        </p>
      )}
    </div>
  );
}

/** The questions of a quiz. One form is open at a time; the others keep their draft. */
function QuestionList({ ctx, quiz }: { ctx: EditorCtx; quiz: QuizData }) {
  const { confirm } = useConfirmDialog();
  const [openId, setOpenId] = useState<string | null>(() => {
    const drafted = quiz.questions.find(
      (q) => ctx.drafts[questionKey(quiz.id, q.id)],
    );
    return drafted?.id ?? (ctx.drafts[questionKey(quiz.id)] ? 'new' : null);
  });
  const close = () => setOpenId(null);

  const remove = async (question: QuestionData, number: number) => {
    const ok = await confirm({
      title: `Xóa câu hỏi ${number}?`,
      message: 'Câu hỏi và các lựa chọn của nó sẽ bị xóa khỏi bài kiểm tra.',
      confirmLabel: 'Xóa câu hỏi',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await apiFetch(`/quizzes/questions/${question.id}`, {
        method: 'DELETE',
      });
      ctx.discard(questionKey(quiz.id, question.id));
      ctx.notify('Đã xóa câu hỏi');
      await ctx.reload();
    } catch (e) {
      ctx.notify(errorMessage(e, 'Chưa xóa được. Hãy thử lại.'), 'danger');
    }
  };

  if (quiz.questions.length === 0 && openId !== 'new') {
    return (
      <EmptyState
        icon={<ListChecks size={20} />}
        title="Chưa có câu hỏi"
        description="Thêm ít nhất một câu rồi hiển thị bài kiểm tra cho học viên."
        action={
          <button
            type="button"
            onClick={() => setOpenId('new')}
            className={btnPrimary}
          >
            Thêm câu hỏi
          </button>
        }
      />
    );
  }

  return (
    <div className="divide-y divide-line border-t border-line">
      {quiz.questions.map((question, i) =>
        openId === question.id ? (
          <QuestionEditor
            key={question.id}
            ctx={ctx}
            quizId={quiz.id}
            question={question}
            number={i + 1}
            onClose={close}
          />
        ) : (
          <QuestionRow
            key={question.id}
            question={question}
            number={i + 1}
            isDraft={Boolean(ctx.drafts[questionKey(quiz.id, question.id)])}
            onEdit={() => setOpenId(question.id)}
            onDelete={() => remove(question, i + 1)}
          />
        ),
      )}
      {openId === 'new' ? (
        <QuestionEditor
          ctx={ctx}
          quizId={quiz.id}
          number={quiz.questions.length + 1}
          onClose={close}
        />
      ) : (
        <div className="px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={() => setOpenId('new')}
            className={btnSecondary}
          >
            <Plus size={16} aria-hidden="true" />
            Thêm câu hỏi
          </button>
          {isUnsaved(ctx.drafts, questionKey(quiz.id)) && (
            <span className="ml-3 text-[14px] font-medium text-navy">
              Chưa lưu
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function toSettingsForm(quiz: QuizData) {
  return {
    title: quiz.title,
    description: quiz.description ?? '',
    passingScore: String(quiz.passingScore),
    timeLimitMinutes: String(quiz.timeLimitMinutes ?? ''),
    maxAttempts: String(quiz.maxAttempts),
    shuffleQuestions: quiz.shuffleQuestions,
    shuffleOptions: quiz.shuffleOptions,
    showAnswerPolicy: quiz.showAnswerPolicy,
    isMandatory: quiz.isMandatory,
    isPublished: quiz.isPublished,
  };
}

function QuizSettings({ ctx, quiz }: { ctx: EditorCtx; quiz: QuizData }) {
  const form = useEditForm({
    ctx,
    draftKey: quizSettingsKey(quiz.id),
    saved: toSettingsForm(quiz),
    check: (values) => ({
      title: values.title.trim() ? '' : 'Nhập tên bài kiểm tra.',
      passingScore: numberError(values.passingScore, { min: 0, max: 100 }),
      timeLimitMinutes: values.timeLimitMinutes.trim()
        ? numberError(values.timeLimitMinutes, { min: 1, whole: true })
        : '',
      maxAttempts: numberError(values.maxAttempts, { min: 1, whole: true }),
      isPublished:
        values.isPublished && !quiz.isPublished && quiz.questions.length === 0
          ? 'Thêm câu hỏi trước khi hiển thị cho học viên.'
          : '',
    }),
    send: async (values) => {
      await apiFetch(`/quizzes/${quiz.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...values,
          title: values.title.trim(),
          description: emptyToNull(values.description),
          passingScore: parseNumber(values.passingScore),
          timeLimitMinutes: parseNumber(values.timeLimitMinutes),
          maxAttempts: parseNumber(values.maxAttempts),
        }),
      });
    },
  });
  const { form: values, set, errors } = form;

  return (
    <form
      ref={form.formRef}
      onSubmit={form.submit}
      noValidate
      className={`${formCls} border-t border-line`}
    >
      <div className="space-y-5 px-5 py-5 sm:px-6">
        <TextField
          label="Tên bài kiểm tra"
          value={values.title}
          onChange={(title) => set({ title })}
          error={errors.title}
        />
        <TextArea
          label="Lời dặn"
          optional
          value={values.description}
          onChange={(description) => set({ description })}
        />
        <div className="flex flex-wrap items-start gap-4">
          <TextField
            label="Điểm đạt (%)"
            inputMode="decimal"
            value={values.passingScore}
            onChange={(passingScore) => set({ passingScore })}
            error={errors.passingScore}
            className="min-w-36 flex-1"
          />
          <TextField
            label="Số lượt làm bài"
            inputMode="numeric"
            value={values.maxAttempts}
            onChange={(maxAttempts) => set({ maxAttempts })}
            error={errors.maxAttempts}
            className="min-w-36 flex-1"
          />
          <TextField
            label="Thời gian (phút)"
            inputMode="numeric"
            hint="Bỏ trống: không giới hạn."
            value={values.timeLimitMinutes}
            onChange={(timeLimitMinutes) => set({ timeLimitMinutes })}
            error={errors.timeLimitMinutes}
            className="min-w-36 flex-1"
          />
        </div>
        <SelectField
          label="Học viên xem đáp án"
          value={values.showAnswerPolicy}
          onChange={(showAnswerPolicy) => set({ showAnswerPolicy })}
          options={Object.entries(ANSWER_POLICY_LABEL).map(
            ([value, label]) => ({ value: value as AnswerPolicy, label }),
          )}
        />
        <div>
          <CheckField
            label="Đảo thứ tự câu hỏi"
            checked={values.shuffleQuestions}
            onChange={(shuffleQuestions) => set({ shuffleQuestions })}
          />
          <CheckField
            label="Đảo thứ tự phương án"
            checked={values.shuffleOptions}
            onChange={(shuffleOptions) => set({ shuffleOptions })}
          />
          <CheckField
            label="Bắt buộc đạt"
            hint="Module chỉ hoàn thành khi học viên đạt bài này."
            checked={values.isMandatory}
            onChange={(isMandatory) => set({ isMandatory })}
          />
          <CheckField
            label="Hiển thị cho học viên"
            checked={values.isPublished}
            onChange={(isPublished) => set({ isPublished })}
            invalid={Boolean(errors.isPublished)}
          />
          {errors.isPublished && (
            <FieldError id="quiz-published-error">
              {errors.isPublished}
            </FieldError>
          )}
        </div>
      </div>
      <SaveBar form={form} submitLabel="Lưu thay đổi" />
    </form>
  );
}

function HiddenNotice({ ctx, quiz }: { ctx: EditorCtx; quiz: QuizData }) {
  const [busy, setBusy] = useState(false);
  const show = async () => {
    setBusy(true);
    try {
      await apiFetch(`/quizzes/${quiz.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublished: true }),
      });
      await ctx.reload();
      ctx.notify('Đã hiển thị bài kiểm tra cho học viên');
    } catch (e) {
      ctx.notify(errorMessage(e, 'Chưa hiển thị được. Hãy thử lại.'), 'danger');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line bg-warn-soft px-5 py-3 sm:px-6">
      <p className="text-[14px] text-ink">
        Học viên chưa thấy bài kiểm tra này.
      </p>
      {quiz.questions.length > 0 && (
        <button
          type="button"
          disabled={busy}
          onClick={show}
          className={linkBtn}
        >
          Hiển thị cho học viên
        </button>
      )}
    </div>
  );
}

export function QuizEditor({
  ctx,
  mod,
  quiz,
}: {
  ctx: EditorCtx;
  mod: ModuleData;
  quiz: QuizData;
}) {
  const [view, setView] = useState<'questions' | 'settings'>(() => {
    const onlySettings =
      ctx.drafts[quizSettingsKey(quiz.id)] &&
      Object.keys(ctx.drafts).filter((k) =>
        k.startsWith(`${partKey('quiz', quiz.id)}/`),
      ).length === 1;
    return onlySettings ? 'settings' : 'questions';
  });

  return (
    <>
      <PartHeader title="Bài kiểm tra" context={mod.title} />
      {!quiz.isPublished && <HiddenNotice ctx={ctx} quiz={quiz} />}
      <div className="px-5 py-3 sm:px-6">
        <Tabs
          label="Phần của bài kiểm tra"
          value={view}
          onChange={setView}
          items={[
            {
              value: 'questions',
              label: 'Câu hỏi',
              count: quiz.questions.length,
            },
            { value: 'settings', label: 'Cài đặt' },
          ]}
        />
      </div>
      {view === 'questions' ? (
        <QuestionList ctx={ctx} quiz={quiz} />
      ) : (
        <QuizSettings ctx={ctx} quiz={quiz} />
      )}
    </>
  );
}
