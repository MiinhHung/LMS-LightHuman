'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiUploadFile, errorMessage } from '@/lib/api';
import type { MediaFile } from './course-editor';

export interface Upload {
  name: string;
  percent: number;
  /** why it stopped; empty while it runs */
  error: string;
}

/**
 * File uploads, one per part of the course. They keep running while another part is open; the
 * finished file goes to `onDone` with the key of the part that asked for it.
 */
export function useUploads(onDone: (key: string, file: MediaFile) => void) {
  const [uploads, setUploads] = useState<Record<string, Upload>>({});
  const running = useRef(new Map<string, AbortController>());

  const clear = useCallback((key: string) => {
    running.current.delete(key);
    setUploads(({ [key]: _done, ...others }) => others);
  }, []);

  const cancelUpload = useCallback(
    (key: string) => {
      running.current.get(key)?.abort();
      clear(key);
    },
    [clear],
  );

  const upload = useCallback(
    async (key: string, file: File, kind: 'video' | 'pdf') => {
      running.current.get(key)?.abort();
      const controller = new AbortController();
      running.current.set(key, controller);
      const show = (percent: number, error = '') => {
        if (controller.signal.aborted) return;
        setUploads((all) => ({
          ...all,
          [key]: { name: file.name, percent, error },
        }));
      };

      show(0);
      try {
        const { id, originalName, mimeType, sizeBytes }: MediaFile =
          await apiUploadFile(file, kind, show, controller.signal);
        if (controller.signal.aborted) return;
        clear(key);
        onDone(key, { id, originalName, mimeType, sizeBytes });
      } catch (e) {
        show(0, errorMessage(e, 'Chưa tải được tệp lên. Hãy thử lại.'));
      }
    },
    [clear, onDone],
  );

  useEffect(() => {
    const started = running.current;
    return () => started.forEach((controller) => controller.abort());
  }, []);

  return { uploads, upload, cancelUpload };
}
