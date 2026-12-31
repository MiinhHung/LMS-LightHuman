import { RateStore, takeRateSlot } from '../src/common/rate-limit';

describe('takeRateSlot', () => {
  it('lets a key through until its limit, then says how long to wait', () => {
    const store: RateStore = new Map();
    expect(takeRateSlot(store, 'a', 0, 2, 60_000)).toBeNull();
    expect(takeRateSlot(store, 'a', 0, 2, 60_000)).toBeNull();
    expect(takeRateSlot(store, 'a', 15_000, 2, 60_000)).toBe(45);
  });

  it('counts each key on its own', () => {
    const store: RateStore = new Map();
    takeRateSlot(store, 'a', 0, 1, 60_000);

    expect(takeRateSlot(store, 'b', 0, 1, 60_000)).toBeNull();
  });

  it('opens again when the window ends, even if the key kept trying', () => {
    const store: RateStore = new Map();
    takeRateSlot(store, 'a', 0, 1, 60_000);
    takeRateSlot(store, 'a', 59_999, 1, 60_000);

    expect(takeRateSlot(store, 'a', 60_000, 1, 60_000)).toBeNull();
    expect(takeRateSlot(store, 'a', 60_001, 1, 60_000)).toBe(60);
  });
});
