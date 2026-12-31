'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch, errorMessage } from './api';

/**
 * Uploaded files are private: this asks for an address that works for one hour.
 * Mount the component with key={mediaId}; the address belongs to one file.
 */
export function useSignedUrl(mediaId: string) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setError('');
    try {
      const file = await apiFetch<{ url: string }>(
        `/media/${mediaId}/signed-url`,
      );
      setUrl(file.url);
    } catch (e) {
      setError(errorMessage(e, 'Không mở được tệp. Hãy thử lại.'));
    }
  }, [mediaId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { url, error, reload };
}
