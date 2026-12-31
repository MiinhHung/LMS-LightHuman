'use client';

import { useState } from 'react';
import { useConfirmDialog } from '@/components/ui/ConfirmDialog';
import { apiFetch, errorMessage } from '@/lib/api';
import type { CourseStatus } from '@/lib/shared';
import { moduleRows } from './course-editor';
import type { EditorCtx } from './use-course-editor';

/** Publishing and taking a course back, each saying first who will see the difference. */
export function useCourseStatus(ctx: EditorCtx) {
  const { confirm } = useConfirmDialog();
  const [busy, setBusy] = useState(false);
  const { course } = ctx;

  const setStatus = async (status: CourseStatus, done: string) => {
    setBusy(true);
    try {
      await apiFetch(`/courses/${course.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await ctx.reload();
      ctx.notify(done);
    } catch (e) {
      ctx.notify(
        errorMessage(e, 'Chưa đổi được trạng thái. Hãy thử lại.'),
        'danger',
      );
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    const empty = course.modules
      .flatMap(moduleRows)
      .filter((row) => row.missing).length;
    const audience = course.isMandatory
      ? 'Nhân viên được giao khóa học sẽ thấy nội dung.'
      : 'Mọi nhân viên sẽ thấy khóa học này.';
    let warning = empty > 0 ? ` Còn ${empty} mục chưa có nội dung.` : '';
    if (course.modules.length === 0) warning = ' Khóa học chưa có module nào.';
    const ok = await confirm({
      title: 'Xuất bản khóa học?',
      message: audience + warning,
      confirmLabel: 'Xuất bản',
    });
    if (ok) await setStatus('PUBLISHED', 'Đã xuất bản khóa học.');
  };

  const unpublish = async () => {
    const ok = await confirm({
      title: 'Chuyển về bản nháp?',
      message:
        'Học viên sẽ không thấy khóa học cho tới khi bạn xuất bản lại. Tiến độ của họ vẫn được giữ.',
      confirmLabel: 'Chuyển về bản nháp',
    });
    if (ok) await setStatus('DRAFT', 'Đã chuyển khóa học về bản nháp.');
  };

  const archive = async () => {
    const ok = await confirm({
      title: 'Lưu trữ khóa học?',
      message:
        'Học viên sẽ không thấy khóa học này trong danh sách nữa. Dữ liệu học tập cũ vẫn được giữ.',
      confirmLabel: 'Lưu trữ khóa học',
      tone: 'danger',
    });
    if (ok) await setStatus('ARCHIVED', 'Đã lưu trữ khóa học.');
  };

  return { busy, publish, unpublish, archive };
}
