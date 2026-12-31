import {
  birthDateProblem,
  submissionAction,
} from '../src/modules/account-requests/account-requests.rules';

describe('birthDateProblem', () => {
  const today = '2026-12-31';

  it('accepts a past date', () => {
    expect(birthDateProblem('2004-04-28', today)).toBeNull();
    expect(birthDateProblem(today, today)).toBeNull();
  });

  it('refuses dates that do not exist or are too old', () => {
    expect(birthDateProblem('2001-02-31', today)).not.toBeNull();
    expect(birthDateProblem('2001-13-01', today)).not.toBeNull();
    expect(birthDateProblem('1899-12-31', today)).not.toBeNull();
  });

  it('refuses a future date', () => {
    expect(birthDateProblem('2027-01-01', today)).toBe(
      'Ngày sinh không thể ở tương lai',
    );
  });
});

describe('submissionAction', () => {
  it('creates a request for an unknown email', () => {
    expect(submissionAction(false, undefined)).toBe('create');
  });

  it('never overwrites a waiting request', () => {
    expect(submissionAction(false, 'PENDING')).toBe('ignore');
  });

  it('ignores an email that already has an account', () => {
    expect(submissionAction(true, undefined)).toBe('ignore');
    expect(submissionAction(true, 'REJECTED')).toBe('ignore');
  });

  it('reopens a reviewed request when no account exists', () => {
    expect(submissionAction(false, 'REJECTED')).toBe('reopen');
    expect(submissionAction(false, 'APPROVED')).toBe('reopen');
  });
});
