// Pure rules for self sign-up. No Nest imports: the unit tests cannot load them.

export const SUBMIT_LIMIT = 20; // per IP; an office shares one address on onboarding day
export const SUBMIT_WINDOW_MS = 60 * 60 * 1000;

const EARLIEST_BIRTH_DATE = '1900-01-01';

/** Both dates are yyyy-mm-dd, so plain string comparison orders them. */
export function birthDateProblem(
  birthDate: string,
  today: string,
): string | null {
  // new Date() rolls 2001-02-31 over into March; refuse it instead
  const parsed = new Date(`${birthDate}T00:00:00Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== birthDate ||
    birthDate < EARLIEST_BIRTH_DATE
  ) {
    return 'Ngày sinh không hợp lệ';
  }
  return birthDate > today ? 'Ngày sinh không thể ở tương lai' : null;
}

/**
 * What a new submission does. A waiting request is never overwritten, otherwise anyone who
 * knows an email could swap in their own password before HR approves it.
 */
export function submissionAction(
  hasAccount: boolean,
  existingStatus: 'PENDING' | 'APPROVED' | 'REJECTED' | undefined,
): 'create' | 'reopen' | 'ignore' {
  if (hasAccount || existingStatus === 'PENDING') return 'ignore';
  return existingStatus ? 'reopen' : 'create';
}
