'use client';

import { useCallback, useState } from 'react';

export interface Feedback {
  kind: 'success' | 'error';
  text: string;
}

/**
 * Holds the result message of one action (ported from MKT-LightHuman's hooks/useFeedback).
 * The kind travels with the text, so an error can never be shown in a success-styled banner.
 */
export function useFeedback() {
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const showSuccess = useCallback(
    (text: string) => setFeedback({ kind: 'success', text }),
    [],
  );
  const showError = useCallback(
    (text: string) => setFeedback({ kind: 'error', text }),
    [],
  );
  const showErrorFrom = useCallback((err: unknown, fallback: string) => {
    const text = err instanceof Error && err.message ? err.message : fallback;
    setFeedback({ kind: 'error', text });
  }, []);
  const clear = useCallback(() => setFeedback(null), []);

  return { feedback, showSuccess, showError, showErrorFrom, clear };
}
