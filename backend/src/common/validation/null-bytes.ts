/**
 * PostgreSQL text cannot hold U+0000, so any save or search carrying it fails. Walks without
 * recursion: a deeply nested body must not overflow the stack.
 */
export function hasNullByte(value: unknown): boolean {
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const item = pending.pop();
    if (typeof item === 'string') {
      if (item.includes('\u0000')) return true;
    } else if (item && typeof item === 'object') {
      for (const [key, child] of Object.entries(item)) pending.push(key, child);
    }
  }
  return false;
}
