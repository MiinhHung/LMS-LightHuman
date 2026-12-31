// Pure rules for the sign-in limiter. No Nest imports: the unit tests cannot load them.
import {
  RateStore,
  secondsBlocked,
  takeRateSlot,
} from '../../common/rate-limit';

export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
/** One email tried from one address. */
export const MAX_FAILURES_PER_ACCOUNT = 5;
/** All emails tried from one address, higher because an office shares one. */
export const MAX_FAILURES_PER_IP = 30;

export type LoginStore = RateStore;

const accountKey = (ip: string, email: string) => `${ip} ${email}`;

const limitsFor = (ip: string, email: string) => [
  { key: accountKey(ip, email), limit: MAX_FAILURES_PER_ACCOUNT },
  { key: ip, limit: MAX_FAILURES_PER_IP },
];

/** Seconds until this address may try this email again, or null when it may try now. */
export function loginWait(
  store: LoginStore,
  ip: string,
  email: string,
  now: number,
): number | null {
  for (const { key, limit } of limitsFor(ip, email)) {
    const wait = secondsBlocked(store, key, now, limit);
    if (wait !== null) return wait;
  }
  return null;
}

/**
 * Reserves one attempt before the password is checked, so parallel guesses cannot all slip
 * through. Returns the seconds to wait when blocked, otherwise null.
 */
export function takeLoginAttempt(
  store: LoginStore,
  ip: string,
  email: string,
  now: number,
): number | null {
  // Blocked attempts are not counted: hammering one account must not use up the office's budget
  const wait = loginWait(store, ip, email, now);
  if (wait !== null) return wait;
  for (const { key, limit } of limitsFor(ip, email)) {
    takeRateSlot(store, key, now, limit, LOGIN_WINDOW_MS);
  }
  return null;
}

/**
 * A right password gives its own attempt back and clears that email only. What the same
 * address got wrong on other accounts stays, or signing in would reset a guessing run.
 */
export function releaseLoginAttempt(
  store: LoginStore,
  ip: string,
  email: string,
): void {
  store.delete(accountKey(ip, email));
  const shared = store.get(ip);
  if (shared && shared.count > 0) shared.count -= 1;
}
