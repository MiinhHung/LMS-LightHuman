'use client';

import { useCallback } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { useLeaveGuard } from '@/app/admin/_components/use-leave-guard';
import {
  useNotice,
  type AdminNotice,
} from '@/app/admin/_components/use-notice';
import {
  readTarget,
  targetQuery,
  type CourseData,
  type MediaFile,
  type Target,
} from './course-editor';
import { useCourse } from './use-course';
import { useDrafts } from './use-drafts';
import { useUploads } from './use-uploads';

const LEAVE_MESSAGE =
  'Thay đổi chưa lưu và tệp đang tải lên ở khóa học này sẽ mất nếu bạn rời trang.';

/** Everything the parts of the editor share. Passed down as the `ctx` prop. */
export interface EditorCtx
  extends
    Pick<ReturnType<typeof useCourse>, 'reload' | 'reorder'>,
    ReturnType<typeof useDrafts>,
    ReturnType<typeof useUploads> {
  course: CourseData;
  /** Opens a part of the course, or the outline when null. Clears the notice. */
  go: (target: Target | null, replace?: boolean) => void;
  notify: (text: string, tone?: AdminNotice['tone']) => void;
}

/** Loads the course and holds what must survive a change of the open part. */
export function useCourseEditor(id: string) {
  const params = useSearchParams();
  const pathname = usePathname();
  const { notice, notify, clearNotice } = useNotice();
  const notifyError = useCallback(
    (text: string) => notify(text, 'danger'),
    [notify],
  );

  const { course, error, load, reload, reorder } = useCourse(id, notifyError);
  const { drafts, change, discard } = useDrafts();
  const addFile = useCallback(
    (key: string, file: MediaFile) => change(key, { file }, {}),
    [change],
  );
  const { uploads, upload, cancelUpload } = useUploads(addFile);

  /** Next.js reads the address back through `useSearchParams`, without loading anything. */
  const show = useCallback(
    (query: string, replace = false) => {
      clearNotice();
      window.history[replace ? 'replaceState' : 'pushState'](
        null,
        '',
        query ? `?${query}` : pathname,
      );
    },
    [pathname, clearNotice],
  );
  const go = useCallback<EditorCtx['go']>(
    (target, replace) => show(targetQuery(target), replace),
    [show],
  );

  const isUploading = Object.values(uploads).some((u) => !u.error);
  useLeaveGuard(Object.keys(drafts).length > 0 || isUploading, LEAVE_MESSAGE);

  const ctx: EditorCtx | null = course && {
    course,
    reload,
    reorder,
    drafts,
    change,
    discard,
    uploads,
    upload,
    cancelUpload,
    go,
    notify,
  };
  return {
    ctx,
    loadError: error,
    load,
    target: readTarget(params),
    tab: params.get('tab'),
    show,
    notice,
    dismissNotice: clearNotice,
  };
}
