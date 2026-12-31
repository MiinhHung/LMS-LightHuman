'use client';

import { useCallback, useEffect, useState } from 'react';

const NOTICE_MS = 6000;

export interface AdminNotice {
  tone: 'success' | 'danger';
  text: string;
}

/** The message above a page. A success fades away, a failure stays until closed. */
export function useNotice() {
  const [notice, setNotice] = useState<AdminNotice | null>(null);
  const notify = useCallback(
    (text: string, tone: AdminNotice['tone'] = 'success') =>
      setNotice({ text, tone }),
    [],
  );
  const clearNotice = useCallback(() => setNotice(null), []);
  useEffect(() => {
    if (notice?.tone !== 'success') return;
    const timer = setTimeout(clearNotice, NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice, clearNotice]);
  return { notice, notify, clearNotice };
}
