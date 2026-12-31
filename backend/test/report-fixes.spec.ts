import {
  gradedAttemptFilter,
  isStillStudying,
  reportedProgressStatus,
} from '../src/modules/reports/reports.rules';
import {
  classDateProblem,
  classExportRows,
} from '../src/modules/training-sessions/training-sessions.rules';
import {
  importEmailProblem,
  readImportRows,
} from '../src/modules/users/users.rules';

const NOW = new Date('2026-06-15T03:00:00.000Z');
const PAST = new Date('2026-06-01T00:00:00.000Z');
const FUTURE = new Date('2026-07-01T00:00:00.000Z');

const assigned = (
  over: {
    status?: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE';
    progressPct?: number;
    deadline?: Date | null;
    isActive?: boolean;
    courseStatus?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  } = {},
) => ({
  status: over.status ?? ('IN_PROGRESS' as const),
  progressPct: over.progressPct ?? 30,
  deadline: over.deadline === undefined ? PAST : over.deadline,
  user: { isActive: over.isActive ?? true },
  course: { status: over.courseStatus ?? ('PUBLISHED' as const) },
});

describe('dashboard quiz figures', () => {
  it('counts every graded attempt when nothing is filtered', () => {
    expect(gradedAttemptFilter({})).toEqual({ status: 'GRADED' });
  });

  it('keeps only the department that was chosen', () => {
    expect(gradedAttemptFilter({ departmentId: 'd1' }).user).toEqual({
      profile: { departmentId: 'd1' },
    });
  });

  it('keeps only quizzes of the chosen course and kind of program', () => {
    expect(
      gradedAttemptFilter({ courseId: 'c1', programType: 'ONBOARDING' }).quiz,
    ).toEqual({
      AND: [
        { module: { courseId: 'c1' } },
        {
          OR: [
            { program: { type: 'ONBOARDING' } },
            { module: { course: { program: { type: 'ONBOARDING' } } } },
          ],
        },
      ],
    });
  });
});

describe('who can still be late', () => {
  it('is an active account on a published course', () => {
    expect(isStillStudying(assigned())).toBe(true);
  });

  it('is not a locked account or a course learners cannot open', () => {
    expect(isStillStudying(assigned({ isActive: false }))).toBe(false);
    expect(isStillStudying(assigned({ courseStatus: 'ARCHIVED' }))).toBe(false);
    expect(isStillStudying(assigned({ courseStatus: 'DRAFT' }))).toBe(false);
  });
});

describe('status written in the progress export', () => {
  it('says overdue once the deadline has passed', () => {
    expect(reportedProgressStatus(assigned(), NOW)).toBe('OVERDUE');
  });

  it('drops a stored overdue after the deadline was extended', () => {
    const extended = { status: 'OVERDUE' as const, deadline: FUTURE };
    expect(reportedProgressStatus(assigned(extended), NOW)).toBe('IN_PROGRESS');
    expect(
      reportedProgressStatus(assigned({ ...extended, progressPct: 0 }), NOW),
    ).toBe('NOT_STARTED');
  });

  it('leaves finished work and locked accounts alone', () => {
    expect(reportedProgressStatus(assigned({ status: 'COMPLETED' }), NOW)).toBe(
      'COMPLETED',
    );
    expect(reportedProgressStatus(assigned({ isActive: false }), NOW)).toBe(
      'IN_PROGRESS',
    );
  });
});

describe('class export', () => {
  it('writes the Vietnamese words the screen shows', () => {
    const [seen, unseen] = classExportRows(
      [
        {
          userId: 'u1',
          status: 'CONFIRMED',
          user: {
            fullName: 'Vy',
            email: 'vy@x.vn',
            profile: { department: { name: 'Nhân sự' } },
          },
        },
        {
          userId: 'u2',
          status: 'WAITLISTED',
          user: { fullName: 'Bảo', email: 'bao@x.vn', profile: null },
        },
      ],
      [{ userId: 'u1', status: 'PRESENT', note: 'đến sớm' }],
    );
    expect(seen).toMatchObject({
      'Trạng thái đăng ký': 'Đã đăng ký',
      'Điểm danh': 'Có mặt',
      'Ghi chú': 'đến sớm',
      'Phòng ban': 'Nhân sự',
    });
    expect(unseen).toMatchObject({
      'Trạng thái đăng ký': 'Danh sách chờ',
      'Điểm danh': 'Chưa điểm danh',
    });
  });
});

describe('employee import', () => {
  it('refuses an address the sign-in form would refuse', () => {
    expect(importEmailProblem('vy nguyen@lighthuman.vn')).toBe(
      'Email không hợp lệ',
    );
    expect(importEmailProblem('vy.nguyen')).toBe('Email không hợp lệ');
    expect(importEmailProblem('vy@lighthuman.vn')).toBeNull();
  });

  it('returns nothing, not a crash, for a damaged workbook', () => {
    const damaged = Buffer.concat([
      Buffer.from('d0cf11e0a1b11ae1', 'hex'),
      Buffer.alloc(600, 7),
    ]);
    expect(readImportRows(damaged)).toBeNull();
  });
});

describe('class date', () => {
  const change = (day: string, over = {}) =>
    classDateProblem({
      day,
      today: '2026-06-15',
      isNewDay: false,
      opens: false,
      ...over,
    });

  it('cannot be set or moved to a day that has passed', () => {
    expect(change('2026-06-14', { isNewDay: true })).toBe(
      'Ngày học đã qua. Hãy chọn từ hôm nay trở đi',
    );
  });

  it('cannot be opened for sign-up once it has passed', () => {
    expect(change('2026-06-14', { opens: true })).not.toBeNull();
  });

  it('still lets a past class be edited, and today be chosen', () => {
    expect(change('2026-06-14')).toBeNull();
    expect(change('2026-06-15', { isNewDay: true, opens: true })).toBeNull();
  });
});
