/**
 * Client-side copy of the password policy, ported from MKT-LightHuman's utils/password.ts.
 *
 * Source of truth: backend/src/common/validation/password.ts:
 * 8–12 characters, at least one digit and one character outside [A-Za-z0-9].
 * The server is what actually rejects a weak password; this copy only lets the user see
 * which rule is still missing while typing. Change both files together.
 */

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 12;

const HAS_DIGIT = /\d/;
// Mirrors the backend regex exactly: any char that is not an ASCII letter or digit.
const HAS_SPECIAL = /[^A-Za-z0-9]/;

export interface PasswordRule {
  id: 'length' | 'digit' | 'special';
  label: string;
  passed: boolean;
}

export function passwordRules(password: string): PasswordRule[] {
  return [
    {
      id: 'length',
      label: `Từ ${PASSWORD_MIN_LENGTH} đến ${PASSWORD_MAX_LENGTH} ký tự`,
      passed:
        password.length >= PASSWORD_MIN_LENGTH &&
        password.length <= PASSWORD_MAX_LENGTH,
    },
    {
      id: 'digit',
      label: 'Có ít nhất 1 chữ số',
      passed: HAS_DIGIT.test(password),
    },
    {
      id: 'special',
      label: 'Có ít nhất 1 ký tự đặc biệt (! @ # $ % & *)',
      passed: HAS_SPECIAL.test(password),
    },
  ];
}

export const isPasswordValid = (password: string) =>
  passwordRules(password).every((r) => r.passed);

/** First unmet rule as a Vietnamese error sentence, or null when valid. */
export function firstPasswordIssue(password: string): string | null {
  const failed = passwordRules(password).find((r) => !r.passed);
  return failed
    ? `Mật khẩu chưa đạt yêu cầu: ${failed.label.toLowerCase()}.`
    : null;
}
