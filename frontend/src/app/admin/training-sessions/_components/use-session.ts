'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorMessage } from '@/lib/api';
import type { SessionDetail } from './session';

/** One class. A reload keeps the old data on screen, so typed attendance is not lost. */
export function useSession(id: string) {
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setSession(await apiFetch<SessionDetail>(`/training-sessions/${id}`));
    } catch (e) {
      setError(errorMessage(e, 'Kiểm tra kết nối rồi thử lại.'));
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  return { session, setSession, error, load };
}
