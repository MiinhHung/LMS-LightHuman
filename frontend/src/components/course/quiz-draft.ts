/**
 * Answers of an unfinished attempt, kept in this browser so that leaving the page, reloading
 * or losing the network does not wipe them. The server only stores answers on submit.
 */
export type Answers = Record<
  string,
  { selectedOptionIds: string[]; essayText: string }
>;

export interface QuizDraft {
  /** start of the attempt on this device's clock, so a wrong clock cannot skew the timer */
  startedAt: number;
  answers: Answers;
}

const keyOf = (attemptId: string) => `lh_quiz_draft_${attemptId}`;

export function loadDraft(attemptId: string): QuizDraft | null {
  try {
    const raw = localStorage.getItem(keyOf(attemptId));
    const draft = raw ? JSON.parse(raw) : null;
    return draft && typeof draft.startedAt === 'number' && draft.answers
      ? draft
      : null;
  } catch {
    return null;
  }
}

export function saveDraft(attemptId: string, draft: QuizDraft) {
  try {
    localStorage.setItem(keyOf(attemptId), JSON.stringify(draft));
  } catch {
    // Storage full or blocked: the quiz still works, only the draft is lost on reload.
  }
}

export function clearDraft(attemptId: string) {
  try {
    localStorage.removeItem(keyOf(attemptId));
  } catch {
    // nothing to clean up
  }
}
