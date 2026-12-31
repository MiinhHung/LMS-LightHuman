/**
 * The entries of `current` that changed after `sent` was taken. A form that was saved drops
 * what it sent but keeps what was typed while the request was on its way.
 */
export function editedSince<T extends object>(current: T, sent: T): Partial<T> {
  const before = sent as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(current).filter(([key, value]) => value !== before[key]),
  ) as Partial<T>;
}
