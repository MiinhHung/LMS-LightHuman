'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch, errorMessage } from '@/lib/api';

/**
 * One GET request. The previous answer stays on screen while the next one loads, so a list
 * does not blink on every filter change, and an older answer never replaces a newer one.
 */
export function useResource<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const latest = useRef(0);

  const reload = useCallback(async () => {
    const call = ++latest.current;
    setLoading(true);
    setError('');
    try {
      const result = await apiFetch<T>(path);
      if (call === latest.current) setData(result);
    } catch (e) {
      if (call === latest.current) {
        setError(errorMessage(e, 'Kiểm tra kết nối rồi thử lại.'));
      }
    } finally {
      if (call === latest.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { data, setData, error, loading, reload };
}
