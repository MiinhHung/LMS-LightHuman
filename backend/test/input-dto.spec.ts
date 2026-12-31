import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

// The Swagger package cannot be loaded here; its decorators do not matter for the rules
jest.mock('@nestjs/swagger', () => ({
  ApiProperty: () => () => undefined,
  ApiPropertyOptional: () => () => undefined,
}));

import { isDateText } from '../src/common/validation/fields';
import { validationMessages } from '../src/common/validation/messages';
import {
  EvaluateKpiDto,
  ReviewSubmissionDto,
  SubmitAssignmentDto,
  UpdateKpiTemplateDto,
} from '../src/modules/assignments/dto/assignments.dto';
import { scoreProblem } from '../src/modules/assignments/assignments.rules';
import { UpdateProgramDto } from '../src/modules/programs/dto/programs.dto';
import {
  CreateQuizDto,
  GradeEssayDto,
  GrantExtraAttemptsDto,
  UpdateQuizDto,
} from '../src/modules/quizzes/dto/quizzes.dto';
import {
  CancelRegistrationDto,
  CreateTrainingSessionDto,
  UpdateTrainingSessionDto,
} from '../src/modules/training-sessions/dto/training-sessions.dto';
import { classHoursProblem } from '../src/modules/training-sessions/training-sessions.rules';

const GENERIC = 'Có dữ liệu không hợp lệ, hãy tải lại trang rồi thử lại';

/** What the person reads, or [] when the input is accepted. */
function problems(dto: new () => object, input: object): string[] {
  const errors = validateSync(plainToInstance(dto, input));
  return errors.length > 0 ? validationMessages(errors) : [];
}

describe('isDateText', () => {
  it('takes what the forms send', () => {
    expect(isDateText('2026-12-31')).toBe(true);
    expect(isDateText('2026-12-31T16:59:59.000Z')).toBe(true);
    expect(isDateText('2026-01-19T23:59:59')).toBe(true);
    expect(isDateText('2028-02-29')).toBe(true);
  });

  it('refuses days that do not exist instead of moving them', () => {
    expect(isDateText('2026-02-30')).toBe(false);
    expect(isDateText('2026-02-30T10:00:00Z')).toBe(false);
    expect(isDateText('2026-13-45')).toBe(false);
  });

  it('refuses everything else', () => {
    for (const value of ['', '   ', 'abc', '5', '2026', '25:99', '31/12/2026'])
      expect(isDateText(value)).toBe(false);
    for (const value of [null, undefined, 5, true, {}, ['2026-12-31']])
      expect(isDateText(value)).toBe(false);
    expect(isDateText('2026-12-31Tabc')).toBe(false);
  });
});

describe('Training class', () => {
  const session = {
    title: 'Call Screen',
    topic: 'Kỹ năng',
    sessionDate: '2027-01-20',
    startTime: '09:00',
    endTime: '11:00',
    capacity: 25,
    trainerId: null,
    registrationDeadline: null,
  };

  it('takes what the form sends', () => {
    expect(problems(CreateTrainingSessionDto, session)).toEqual([]);
    expect(
      problems(UpdateTrainingSessionDto, {
        registrationDeadline: '2027-01-19T16:59:59.000Z',
      }),
    ).toEqual([]);
    expect(problems(UpdateTrainingSessionDto, { status: 'CANCELLED' })).toEqual(
      [],
    );
    expect(problems(UpdateTrainingSessionDto, {})).toEqual([]);
  });

  it('names the wrong date or hour', () => {
    for (const dto of [CreateTrainingSessionDto, UpdateTrainingSessionDto]) {
      expect(problems(dto, { ...session, sessionDate: '2027-02-30' })).toEqual([
        'Ngày học không hợp lệ',
      ]);
      expect(problems(dto, { ...session, startTime: '25:99' })).toEqual([
        'Giờ bắt đầu không hợp lệ',
      ]);
      expect(problems(dto, { ...session, endTime: '9h' })).toEqual([
        'Giờ kết thúc không hợp lệ',
      ]);
      expect(
        problems(dto, { ...session, registrationDeadline: 'mai' }),
      ).toEqual(['Hạn đăng ký không hợp lệ']);
    }
  });

  it('does not let an edit empty a required field', () => {
    expect(problems(UpdateTrainingSessionDto, { sessionDate: null })).toEqual([
      'Thiếu ngày học',
    ]);
    expect(problems(UpdateTrainingSessionDto, { startTime: null })).toEqual([
      'Thiếu giờ bắt đầu',
    ]);
    expect(problems(UpdateTrainingSessionDto, { capacity: null })).toEqual([
      'Thiếu số chỗ',
    ]);
    expect(problems(UpdateTrainingSessionDto, { title: '   ' })).toEqual([
      'Tiêu đề không được để trống',
    ]);
  });

  it('refuses a number the database cannot hold', () => {
    expect(
      problems(CreateTrainingSessionDto, { ...session, capacity: 3e9 }),
    ).toEqual(['Số chỗ không được lớn hơn 2147483647']);
  });

  it('ends after it starts', () => {
    expect(classHoursProblem('09:00', '11:00')).toBeNull();
    expect(classHoursProblem('09:00', '09:00')).toBe(
      'Giờ kết thúc phải sau giờ bắt đầu',
    );
    expect(classHoursProblem('14:00', '09:30')).toBe(
      'Giờ kết thúc phải sau giờ bắt đầu',
    );
  });

  it('takes a cancellation with or without a reason', () => {
    expect(problems(CancelRegistrationDto, {})).toEqual([]);
    expect(problems(CancelRegistrationDto, { reason: 'Bận' })).toEqual([]);
    expect(problems(CancelRegistrationDto, { reason: 5 })).toEqual([
      'Lý do hủy không hợp lệ',
    ]);
  });
});

describe('Programs and quizzes', () => {
  it('does not let an edit empty a required field', () => {
    expect(problems(UpdateProgramDto, { isPublished: null })).toEqual([
      GENERIC,
    ]);
    expect(problems(UpdateProgramDto, { sortOrder: null })).toEqual([GENERIC]);
    // An empty pass mark was saved as 0, which lets everyone pass
    expect(problems(UpdateQuizDto, { passingScore: null })).toEqual([
      'Thiếu điểm đạt',
    ]);
    expect(problems(UpdateQuizDto, { maxAttempts: null })).toEqual([
      'Thiếu số lượt làm bài',
    ]);
  });

  it('still takes "no time limit"', () => {
    expect(problems(UpdateQuizDto, { timeLimitMinutes: null })).toEqual([]);
    expect(
      problems(CreateQuizDto, { title: 'Quiz', timeLimitMinutes: null }),
    ).toEqual([]);
  });

  it('refuses a number the database cannot hold', () => {
    expect(problems(UpdateQuizDto, { timeLimitMinutes: 3e9 })).toEqual([
      'Thời gian làm bài không được lớn hơn 2147483647',
    ]);
  });

  it('gives between 1 and 100 extra attempts', () => {
    expect(problems(GrantExtraAttemptsDto, {})).toEqual([]);
    expect(problems(GrantExtraAttemptsDto, { extra: 2 })).toEqual([]);
    expect(problems(GrantExtraAttemptsDto, { extra: 0 })).toEqual([
      'Số lượt làm thêm không được nhỏ hơn 1',
    ]);
    expect(problems(GrantExtraAttemptsDto, { extra: 101 })).toEqual([
      'Số lượt làm thêm không được lớn hơn 100',
    ]);
    expect(problems(GrantExtraAttemptsDto, { extra: 'abc' })).toEqual([
      'Số lượt làm thêm phải là số nguyên',
    ]);
  });
});

describe('Grading', () => {
  it('never guesses the result of a submission', () => {
    const line = ['Hãy chọn Đạt hoặc Cần chỉnh sửa'];
    expect(problems(ReviewSubmissionDto, {})).toEqual(line);
    expect(problems(ReviewSubmissionDto, { decision: 'abc' })).toEqual(line);
    expect(problems(ReviewSubmissionDto, { decision: 'PASSED' })).toEqual([]);
    expect(
      problems(ReviewSubmissionDto, {
        decision: 'NEEDS_REVISION',
        score: 4.5,
        comment: 'Sửa phần 2',
      }),
    ).toEqual([]);
  });

  it('names a wrong score or comment', () => {
    expect(
      problems(ReviewSubmissionDto, { decision: 'PASSED', score: 'tám' }),
    ).toEqual(['Điểm phải là số']);
    expect(
      problems(ReviewSubmissionDto, { decision: 'PASSED', comment: 5 }),
    ).toEqual(['Nhận xét không hợp lệ']);
  });

  it('keeps the score inside the range of the assignment', () => {
    expect(scoreProblem(undefined, 10)).toBeNull();
    expect(scoreProblem(null, 10)).toBeNull();
    expect(scoreProblem(0, 10)).toBeNull();
    expect(scoreProblem(10, 10)).toBeNull();
    expect(scoreProblem(-1, 10)).toBe('Điểm phải từ 0 đến 10');
    expect(scoreProblem(10.5, 10)).toBe('Điểm phải từ 0 đến 10');
  });

  it('needs points for each essay question that is graded', () => {
    const grade = { questionId: 'q1', pointsAwarded: 5 };
    expect(problems(GradeEssayDto, { grades: [grade] })).toEqual([]);
    expect(
      problems(GradeEssayDto, { grades: [{ ...grade, pointsAwarded: null }] }),
    ).toEqual(['Thiếu điểm chấm']);
    expect(
      problems(GradeEssayDto, { grades: [{ ...grade, graderComment: 5 }] }),
    ).toEqual(['Nhận xét không hợp lệ']);
    for (const input of [{}, { grades: [] }, { grades: 'x' }]) {
      expect(problems(GradeEssayDto, input)).toEqual([
        'Cần nhập điểm cho ít nhất một câu tự luận',
      ]);
    }
    expect(problems(GradeEssayDto, { grades: ['x'] })).toEqual([GENERIC]);
  });
});

describe('KPI', () => {
  it('takes what the threshold form sends', () => {
    expect(problems(UpdateKpiTemplateDto, { targetValue: '>= 30%' })).toEqual(
      [],
    );
    expect(problems(UpdateKpiTemplateDto, { targetValue: null })).toEqual([]);
  });

  it('names what is wrong', () => {
    expect(problems(UpdateKpiTemplateDto, { targetValue: 5 })).toEqual([
      'Ngưỡng KPI không hợp lệ',
    ]);
    expect(problems(EvaluateKpiDto, { actualValue: 5 })).toEqual([
      'Kết quả KPI không hợp lệ',
    ]);
    expect(problems(EvaluateKpiDto, { isAchieved: 'abc' })).toEqual([
      'Đánh giá đạt hay chưa đạt không hợp lệ',
    ]);
    expect(
      problems(EvaluateKpiDto, { actualValue: '6', isAchieved: false }),
    ).toEqual([]);
  });
});

describe('Handing in work', () => {
  it('takes what the form sends', () => {
    expect(
      problems(SubmitAssignmentDto, { notes: 'Xong', externalLink: '' }),
    ).toEqual([]);
    expect(
      problems(SubmitAssignmentDto, {
        notes: '',
        externalLink: 'https://drive.google.com/file/d/1/bài nộp',
      }),
    ).toEqual([]);
  });

  it('only takes links the mentor can open', () => {
    for (const externalLink of ['abc', 'javascript:alert(1)', 5, false, {}]) {
      expect(problems(SubmitAssignmentDto, { externalLink })).toEqual([
        'Đường link bài làm phải bắt đầu bằng http:// hoặc https://',
      ]);
    }
  });
});
