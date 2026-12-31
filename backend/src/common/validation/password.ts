// class-validator only: NestJS 12 ships ES modules, which the unit tests cannot load.
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

/**
 * One policy for every place a password is set or checked. The frontend keeps a copy in
 * src/lib/password.ts: change both together.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 12;
export const PASSWORD_REGEX = /^(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;
export const PASSWORD_LENGTH_MSG = 'Mật khẩu phải từ 8 đến 12 ký tự';
export const PASSWORD_PATTERN_MSG =
  'Mật khẩu phải chứa ít nhất 1 chữ số và 1 ký tự đặc biệt';

/** Given to imported accounts whose file has no password column. */
export const DEFAULT_IMPORT_PASSWORD = 'Human@2026';

/** For values that do not pass through a DTO, such as the rows of an import file. */
export function passwordProblem(password: string): string | null {
  if (
    password.length < PASSWORD_MIN_LENGTH ||
    password.length > PASSWORD_MAX_LENGTH
  ) {
    return PASSWORD_LENGTH_MSG;
  }
  return PASSWORD_REGEX.test(password) ? null : PASSWORD_PATTERN_MSG;
}

/** A password being set must be one the login form will accept later. */
export function IsPolicyPassword(): PropertyDecorator {
  const rules = [
    IsString(),
    MinLength(PASSWORD_MIN_LENGTH, { message: PASSWORD_LENGTH_MSG }),
    MaxLength(PASSWORD_MAX_LENGTH, { message: PASSWORD_LENGTH_MSG }),
    Matches(PASSWORD_REGEX, { message: PASSWORD_PATTERN_MSG }),
  ];
  return (target, propertyKey) =>
    rules.forEach((rule) => rule(target, propertyKey));
}
