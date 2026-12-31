'use client';

import React from 'react';
import { EmptyState } from '@/components/ui/layout';
import { AddContent } from './AddContent';
import { ArchivedList } from './ArchivedList';
import { AssignmentEditor } from './AssignmentEditor';
import { CourseInfo } from './CourseInfo';
import { moduleOf, type Target } from './course-editor';
import { LessonEditor } from './LessonEditor';
import { ModuleEditor } from './ModuleEditor';
import { QuizEditor } from './QuizEditor';
import type { EditorCtx } from './use-course-editor';

/** The part named by the address. Each gets its own key, so no form state carries over. */
export function EditorPart({
  ctx,
  target,
}: {
  ctx: EditorCtx;
  target: Target | null;
}) {
  if (!target || target.kind === 'course') return <CourseInfo ctx={ctx} />;
  if (target.kind === 'archived') return <ArchivedList ctx={ctx} />;
  if (target.kind === 'new-module') return <ModuleEditor ctx={ctx} />;

  const mod = moduleOf(ctx.course, target);
  const missing = (
    <EmptyState
      title="Không tìm thấy mục này"
      description="Mục này có thể đã được lưu trữ hoặc xóa. Hãy chọn mục khác trong mục lục."
    />
  );
  if (!mod) return missing;

  switch (target.kind) {
    case 'add':
      if (target.what === 'lesson') {
        return <LessonEditor key={mod.id} ctx={ctx} mod={mod} />;
      }
      if (target.what === 'assignment') {
        return <AssignmentEditor key={mod.id} ctx={ctx} mod={mod} />;
      }
      return <AddContent key={mod.id} ctx={ctx} mod={mod} />;
    case 'module':
      return <ModuleEditor key={mod.id} ctx={ctx} mod={mod} />;
    case 'lesson': {
      const lesson = mod.lessons.find((l) => l.id === target.id);
      return (
        <LessonEditor key={target.id} ctx={ctx} mod={mod} lesson={lesson} />
      );
    }
    case 'assignment': {
      const practice = mod.assignments.find((a) => a.id === target.id);
      return (
        <AssignmentEditor
          key={target.id}
          ctx={ctx}
          mod={mod}
          practice={practice}
        />
      );
    }
    case 'quiz': {
      const quiz = mod.quizzes.find((q) => q.id === target.id);
      return quiz ? (
        <QuizEditor key={quiz.id} ctx={ctx} mod={mod} quiz={quiz} />
      ) : (
        missing
      );
    }
  }
}
