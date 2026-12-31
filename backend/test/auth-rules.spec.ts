import {
  LoginStore,
  loginWait,
  MAX_FAILURES_PER_ACCOUNT,
  MAX_FAILURES_PER_IP,
  releaseLoginAttempt,
  takeLoginAttempt,
} from '../src/modules/auth/auth.rules';

const IP = '10.0.0.1';
const NOW = 1_000_000;

const fail = (store: LoginStore, email: string, times: number) => {
  for (let i = 0; i < times; i++) takeLoginAttempt(store, IP, email, NOW);
};

describe('login limiter', () => {
  it('blocks an account after its failures are used up', () => {
    const store: LoginStore = new Map();
    fail(store, 'admin@x.vn', MAX_FAILURES_PER_ACCOUNT);

    expect(takeLoginAttempt(store, IP, 'admin@x.vn', NOW)).toBe(15 * 60);
    expect(takeLoginAttempt(store, IP, 'other@x.vn', NOW)).toBeNull();
  });

  it('does not forget failed guesses when another account signs in', () => {
    const store: LoginStore = new Map();
    fail(store, 'admin@x.vn', MAX_FAILURES_PER_ACCOUNT - 1);

    takeLoginAttempt(store, IP, 'me@x.vn', NOW);
    releaseLoginAttempt(store, IP, 'me@x.vn');
    fail(store, 'admin@x.vn', 1);

    expect(takeLoginAttempt(store, IP, 'admin@x.vn', NOW)).not.toBeNull();
  });

  it('gives an account a fresh start once it signs in', () => {
    const store: LoginStore = new Map();
    fail(store, 'me@x.vn', MAX_FAILURES_PER_ACCOUNT);
    releaseLoginAttempt(store, IP, 'me@x.vn');

    expect(takeLoginAttempt(store, IP, 'me@x.vn', NOW)).toBeNull();
  });

  it('caps the failures one address can spread across many accounts', () => {
    const store: LoginStore = new Map();
    for (let i = 0; i < MAX_FAILURES_PER_IP; i++) fail(store, `u${i}@x.vn`, 1);

    expect(takeLoginAttempt(store, IP, 'next@x.vn', NOW)).not.toBeNull();
  });

  it('does not count blocked attempts against the whole address', () => {
    const store: LoginStore = new Map();
    fail(store, 'admin@x.vn', MAX_FAILURES_PER_IP * 2);

    expect(takeLoginAttempt(store, IP, 'me@x.vn', NOW)).toBeNull();
  });

  it('does not charge the address for successful sign-ins', () => {
    const store: LoginStore = new Map();
    for (let i = 0; i < MAX_FAILURES_PER_IP * 2; i++) {
      expect(takeLoginAttempt(store, IP, `u${i}@x.vn`, NOW)).toBeNull();
      releaseLoginAttempt(store, IP, `u${i}@x.vn`);
    }
  });

  it('opens again when the window ends', () => {
    const store: LoginStore = new Map();
    fail(store, 'admin@x.vn', MAX_FAILURES_PER_ACCOUNT);

    const later = NOW + 15 * 60 * 1000 + 1;
    expect(takeLoginAttempt(store, IP, 'admin@x.vn', later)).toBeNull();
  });

  it('tells when the attempt just made was the last one allowed', () => {
    const store: LoginStore = new Map();
    fail(store, 'admin@x.vn', MAX_FAILURES_PER_ACCOUNT - 1);
    expect(loginWait(store, IP, 'admin@x.vn', NOW)).toBeNull();

    fail(store, 'admin@x.vn', 1);
    expect(loginWait(store, IP, 'admin@x.vn', NOW)).toBe(15 * 60);
  });
});
