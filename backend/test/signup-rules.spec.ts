import { classSignupProblem } from '../src/modules/training-sessions/training-sessions.rules';

const PASSED = 'Lớp đã diễn ra nên không nhận đăng ký nữa';

describe('classSignupProblem', () => {
  it('refuses a class whose day has passed', () => {
    expect(classSignupProblem('2026-12-30', '2026-12-31')).toBe(PASSED);
  });

  it('still takes sign-ups on the day of the class', () => {
    expect(classSignupProblem('2026-12-31', '2026-12-31')).toBeNull();
  });

  it('takes sign-ups for a class in the next year', () => {
    expect(classSignupProblem('2027-01-01', '2026-12-31')).toBeNull();
  });
});
