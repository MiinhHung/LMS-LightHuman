// class-validator only: NestJS 12 ships ES modules, which the unit tests cannot load.
import { Matches, ValidateBy, buildMessage } from 'class-validator';

/** The most an Int column holds; PostgreSQL refuses the whole save above it. */
export const MAX_INT = 2_147_483_647;

/** For @ValidateIf: optional on PATCH, but null is refused where the column needs a value. */
export const isProvided = (field: string) => (o: Record<string, unknown>) =>
  o[field] !== undefined;

/** For @ValidateIf: skips the values that mean "none", which the service stores as null. */
export const hasValue = (field: string) => (o: Record<string, unknown>) =>
  o[field] !== undefined && o[field] !== null && o[field] !== '';

/** Refuses '' and spaces only. `name` starts the Vietnamese line, as the form labels it. */
export function IsFilled(name: string): PropertyDecorator {
  return Matches(/\S/, { message: `${name} không được để trống` });
}

/** yyyy-mm-dd, alone or followed by a time. */
export function isDateText(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const day = /^(\d{4}-\d{2}-\d{2})(T.+)?$/.exec(value)?.[1];
  if (!day || Number.isNaN(Date.parse(value))) return false;
  // Date rolls 2026-02-30 over into March; refuse it instead
  return new Date(day).toISOString().startsWith(day);
}

export function IsDateText(): PropertyDecorator {
  return ValidateBy({
    name: 'isDateText',
    validator: {
      validate: isDateText,
      defaultMessage: buildMessage(() => '$property must be a date'),
    },
  });
}

/** HH:mm on a 24-hour clock. */
export function IsTimeText(): PropertyDecorator {
  return Matches(/^([01]\d|2[0-3]):[0-5]\d$/);
}
