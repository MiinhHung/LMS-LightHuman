'use client';

import React, { useState } from 'react';
import {
  CaretRight,
  ListChecks,
  PencilSimpleLine,
  PlayCircle,
} from '@phosphor-icons/react';
import { apiFetch, errorMessage } from '@/lib/api';
import { newKey, type ModuleData } from './course-editor';
import { PartHeader } from './parts';
import type { EditorCtx } from './use-course-editor';

function Choice({
  icon,
  title,
  description,
  isDraft = false,
  disabled = false,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  isDraft?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="flex w-full items-center gap-4 px-5 py-4 text-left transition-colors hover:bg-wash focus-visible:-outline-offset-2 disabled:opacity-50 sm:px-6"
      >
        <span aria-hidden="true" className="shrink-0 text-navy">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-ink">
            {title}
          </span>
          <span className="block text-[14px] text-muted">{description}</span>
          {isDraft && (
            <span className="block text-[14px] font-medium text-navy">
              Đang soạn dở
            </span>
          )}
        </span>
        <CaretRight
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted"
        />
      </button>
    </li>
  );
}

/** What can go into a module. A quiz is created at once and starts hidden. */
export function AddContent({ ctx, mod }: { ctx: EditorCtx; mod: ModuleData }) {
  const [busy, setBusy] = useState(false);

  const addQuiz = async () => {
    setBusy(true);
    try {
      const quiz = await apiFetch<{ id: string }>('/quizzes', {
        method: 'POST',
        body: JSON.stringify({
          moduleId: mod.id,
          title: `Kiểm tra: ${mod.title}`,
          isPublished: false,
        }),
      });
      await ctx.reload();
      ctx.go({ kind: 'quiz', id: quiz.id }, true);
      ctx.notify(
        'Đã tạo bài kiểm tra. Thêm câu hỏi rồi hiển thị cho học viên.',
      );
    } catch (e) {
      ctx.notify(
        errorMessage(e, 'Chưa tạo được bài kiểm tra. Hãy thử lại.'),
        'danger',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PartHeader title="Thêm nội dung" context={mod.title} />
      <ul className="divide-y divide-line">
        <Choice
          icon={<PlayCircle size={24} />}
          title="Bài học"
          description="Video hoặc tài liệu PDF, kèm ghi chú."
          isDraft={Boolean(ctx.drafts[newKey('lesson', mod.id)])}
          onClick={() =>
            ctx.go({ kind: 'add', moduleId: mod.id, what: 'lesson' })
          }
        />
        <Choice
          icon={<PencilSimpleLine size={24} />}
          title="Bài thực hành"
          description="Học viên nộp tệp, mentor chấm."
          isDraft={Boolean(ctx.drafts[newKey('assignment', mod.id)])}
          onClick={() =>
            ctx.go({ kind: 'add', moduleId: mod.id, what: 'assignment' })
          }
        />
        {mod.quizzes.length === 0 && (
          <Choice
            icon={<ListChecks size={24} />}
            title="Bài kiểm tra"
            description="Câu hỏi trắc nghiệm hoặc tự luận."
            disabled={busy}
            onClick={addQuiz}
          />
        )}
      </ul>
    </>
  );
}
