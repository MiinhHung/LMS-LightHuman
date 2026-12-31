'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api';
import { buildMyCourses, type MyCourse } from './my-courses';

/** The viewer's own courses with progress and practice work; `courses` is null while loading. */
export function useMyCourses() {
  const [courses, setCourses] = useState<MyCourse[] | null>(null);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setError('');
    try {
      const [progress, practices] = await Promise.all([
        apiFetch<any[]>('/progress/my'),
        apiFetch<any[]>('/assignments/my'),
      ]);
      setCourses(buildMyCourses(progress, practices));
    } catch (err: any) {
      setError(err.message || 'Kiểm tra kết nối mạng rồi thử lại.');
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { courses, error, reload };
}
