'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiFetch, errorMessage } from '@/lib/api';
import { withOrder, type CourseData } from './course-editor';

/**
 * The course as the server has it. A new order shows at once and is saved in the background, one
 * request after another, so quick clicks on "up" and "down" cannot overtake each other.
 */
export function useCourse(id: string, onOrderError: (message: string) => void) {
  const [course, setCourse] = useState<CourseData | null>(null);
  const [error, setError] = useState('');
  const orderQueue = useRef<Promise<void>>(Promise.resolve());
  const loadCount = useRef(0);

  const fetchCourse = useCallback(async () => {
    const turn = ++loadCount.current;
    let fresh: CourseData;
    let queue: Promise<void>;
    do {
      queue = orderQueue.current;
      await queue;
      fresh = await apiFetch<CourseData>(`/courses/${id}`);
      // An order changed while this was loading: the answer may still hold the old one
    } while (queue !== orderQueue.current);
    if (turn === loadCount.current) setCourse(fresh);
  }, [id]);

  const load = useCallback(async () => {
    setError('');
    try {
      await fetchCourse();
    } catch (e) {
      setError(errorMessage(e, 'Kiểm tra kết nối rồi thử lại.'));
    }
  }, [fetchCourse]);

  useEffect(() => {
    load();
  }, [load]);

  /** After a write. The write itself went through, so the message must not say it failed. */
  const reload = useCallback(async () => {
    try {
      await fetchCourse();
    } catch {
      throw new ApiError(
        'Đã lưu, nhưng chưa tải lại được nội dung mới. Hãy tải lại trang.',
        0,
      );
    }
  }, [fetchCourse]);

  /** Order of the modules, or of the lessons of one module. */
  const reorder = useCallback(
    (orderedIds: string[], moduleId?: string) => {
      setCourse(
        (current) => current && withOrder(current, orderedIds, moduleId),
      );
      const path = moduleId
        ? `/modules/${moduleId}/lessons/reorder`
        : `/courses/${id}/modules/reorder`;
      const saved = orderQueue.current
        .then(() =>
          apiFetch(path, {
            method: 'PUT',
            body: JSON.stringify({ orderedIds }),
          }),
        )
        .then(
          () => undefined,
          (e) => {
            onOrderError(
              errorMessage(e, 'Chưa lưu được thứ tự mới. Hãy thử lại.'),
            );
            // Show the order the server still has, unless a newer one is on its way
            if (orderQueue.current === saved) fetchCourse().catch(() => {});
          },
        );
      orderQueue.current = saved;
    },
    [id, fetchCourse, onOrderError],
  );

  return { course, error, load, reload, reorder };
}
