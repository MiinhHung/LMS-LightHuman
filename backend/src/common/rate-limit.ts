// Fixed-window counters kept in memory. No Nest imports: the unit tests cannot load them.
// Replace the Map with Redis before running several backend instances.

export type RateStore = Map<string, { count: number; resetAt: number }>;

/** Seconds until `key` may try again, or null while it still has attempts left. */
export function secondsBlocked(
  store: RateStore,
  key: string,
  now: number,
  limit: number,
): number | null {
  const record = store.get(key);
  return record && now < record.resetAt && record.count >= limit
    ? Math.ceil((record.resetAt - now) / 1000)
    : null;
}

/** Counts one attempt for `key`; once the limit is used up, returns the seconds to wait. */
export function takeRateSlot(
  store: RateStore,
  key: string,
  now: number,
  limit: number,
  windowMs: number,
): number | null {
  const wait = secondsBlocked(store, key, now, limit);
  if (wait !== null) return wait;

  const record = store.get(key);
  if (record && now < record.resetAt) record.count += 1;
  else store.set(key, { count: 1, resetAt: now + windowMs });
  return null;
}
