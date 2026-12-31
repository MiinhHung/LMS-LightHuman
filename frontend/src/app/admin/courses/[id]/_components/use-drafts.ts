'use client';

import { useCallback, useState } from 'react';

/** Changed fields only, per part of the course (see the key helpers in course-editor.ts). */
export type Drafts = Record<string, Record<string, unknown>>;

const isSame = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

/** Unsaved edits. They outlive the form, so another part can be opened in between. */
export function useDrafts() {
  const [drafts, setDrafts] = useState<Drafts>({});

  /**
   * Adds edits to a draft and drops every field that is back to its saved value.
   * With no edits, it settles the draft against what has just been saved.
   */
  const change = useCallback((key: string, edits: object, saved: object) => {
    setDrafts((all) => {
      const { [key]: current, ...others } = all;
      const savedFields = saved as Record<string, unknown>;
      const left = Object.entries({ ...current, ...edits }).filter(
        ([field, value]) => !isSame(value, savedFields[field]),
      );
      return left.length > 0
        ? { ...others, [key]: Object.fromEntries(left) }
        : others;
    });
  }, []);

  /** Drops whole drafts, with those of the parts below them ("quiz:1" takes "quiz:1/new"). */
  const discard = useCallback((...keys: string[]) => {
    setDrafts((all) =>
      Object.fromEntries(
        Object.entries(all).filter(
          ([k]) => !keys.some((key) => k === key || k.startsWith(`${key}/`)),
        ),
      ),
    );
  }, []);

  return { drafts, change, discard };
}
