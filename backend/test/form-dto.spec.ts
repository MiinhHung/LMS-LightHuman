import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

// The Swagger package cannot be loaded here; its decorators do not matter for the rules
jest.mock('@nestjs/swagger', () => ({
  ApiProperty: () => () => undefined,
  ApiPropertyOptional: () => () => undefined,
}));

import { databaseProblem } from '../src/common/database-problem';
import { hasNullByte } from '../src/common/validation/null-bytes';
import { validationMessages } from '../src/common/validation/messages';
import {
  CreateAssignmentDto,
  UpdateAssignmentDto,
} from '../src/modules/assignments/dto/assignments.dto';
import {
  CreateDepartmentDto,
  UpdateDepartmentDto,
} from '../src/modules/departments/dto/departments.dto';
import {
  AssignCourseDto,
  CreateCourseDto,
  CreateLessonDto,
  CreateModuleDto,
  UpdateCourseDto,
  UpdateLessonDto,
  UpdateModuleDto,
} from '../src/modules/programs/dto/programs.dto';
import { makeSlug } from '../src/modules/programs/programs.rules';
import { VideoProgressDto } from '../src/modules/progress/dto/progress.dto';
import {
  CreateQuestionDto,
  UpdateQuestionDto,
} from '../src/modules/quizzes/dto/quizzes.dto';
import {
  CreateUserDto,
  UpdateUserDto,
} from '../src/modules/users/dto/users.dto';

/** What the person reads, or [] when the input is accepted. */
function problems(dto: new () => object, input: object): string[] {
  const errors = validateSync(plainToInstance(dto, input));
  return errors.length > 0 ? validationMessages(errors) : [];
}

const GENERIC = 'Có dữ liệu không hợp lệ, hãy tải lại trang rồi thử lại';

describe('a title of spaces', () => {
  it.each([
    [CreateCourseDto, { programId: 'p', title: '   ' }, 'Tên khóa học'],
    [UpdateCourseDto, { title: '   ' }, 'Tên khóa học'],
    [CreateModuleDto, { title: '' }, 'Tên module'],
    [UpdateModuleDto, { title: '   ' }, 'Tên module'],
    [CreateLessonDto, { type: 'VIDEO', title: '  ' }, 'Tên bài học'],
    [UpdateLessonDto, { title: '  ' }, 'Tên bài học'],
    [
      CreateAssignmentDto,
      { title: ' ', instructions: 'x' },
      'Tên bài thực hành',
    ],
    [UpdateAssignmentDto, { title: '  ' }, 'Tên bài thực hành'],
  ])('is refused by %p', (dto, input, name) => {
    expect(problems(dto, input)).toEqual([`${name} không được để trống`]);
  });

  it('is refused for departments, questions and people', () => {
    expect(problems(CreateDepartmentDto, { code: ' ', name: ' ' })).toEqual([
      'Mã phòng ban không được để trống',
      'Tên phòng ban không được để trống',
    ]);
    expect(problems(UpdateDepartmentDto, { name: '  ' })).toEqual([
      'Tên phòng ban không được để trống',
    ]);
    expect(
      problems(CreateQuestionDto, { type: 'ESSAY', content: '  ' }),
    ).toEqual(['Nội dung câu hỏi không được để trống']);
    expect(problems(UpdateQuestionDto, { content: '  ' })).toEqual([
      'Nội dung câu hỏi không được để trống',
    ]);
    expect(
      problems(CreateUserDto, {
        email: 'a@b.vn',
        password: 'Abc@12345',
        fullName: '   ',
        roleCodes: ['LEARNER'],
      }),
    ).toEqual(['Họ và tên không được để trống']);
    expect(problems(UpdateUserDto, { fullName: '  ' })).toEqual([
      'Họ và tên không được để trống',
    ]);
  });
});

describe('an edit cannot empty a required value', () => {
  it.each([
    [UpdateCourseDto, 'estimatedMinutes', 'Thiếu thời lượng ước tính'],
    [UpdateCourseDto, 'isMandatory', GENERIC],
    [UpdateCourseDto, 'status', 'Thiếu trạng thái'],
    [UpdateModuleDto, 'orderIndex', GENERIC],
    [UpdateModuleDto, 'isArchived', GENERIC],
    [UpdateLessonDto, 'type', 'Thiếu loại'],
    [UpdateLessonDto, 'estimatedMinutes', 'Thiếu thời lượng ước tính'],
    [UpdateLessonDto, 'allowDownload', GENERIC],
    [UpdateQuestionDto, 'type', 'Thiếu loại'],
    [UpdateQuestionDto, 'points', 'Thiếu điểm'],
    [UpdateAssignmentDto, 'maxScore', 'Thiếu điểm tối đa'],
    [UpdateAssignmentDto, 'isMandatory', GENERIC],
    [UpdateDepartmentDto, 'name', 'Tên phòng ban không được để trống'],
    [UpdateUserDto, 'fullName', 'Họ và tên không được để trống'],
    [UpdateUserDto, 'isActive', GENERIC],
    [UpdateUserDto, 'employmentStatus', 'Thiếu tình trạng làm việc'],
    [UpdateUserDto, 'roleCodes', 'Thiếu vai trò'],
  ])('%p %s', (dto, field, line) => {
    expect(problems(dto, { [field]: null })).toEqual([line]);
  });

  it('still clears what may be cleared', () => {
    expect(
      problems(UpdateUserDto, {
        departmentId: null,
        jobTitle: null,
        employeeCode: null,
        managerId: null,
        hireDate: null,
        phone: null,
      }),
    ).toEqual([]);
    expect(
      problems(UpdateCourseDto, { description: null, objectives: null }),
    ).toEqual([]);
    expect(problems(UpdateAssignmentDto, { dueDate: null })).toEqual([]);
    expect(problems(UpdateAssignmentDto, { dueDate: '' })).toEqual([]);
    expect(problems(UpdateLessonDto, { mediaAssetId: null })).toEqual([]);
  });

  it('keeps at least one role', () => {
    expect(problems(UpdateUserDto, { roleCodes: [] })).toEqual([
      'Hãy chọn ít nhất 1 vai trò',
    ]);
  });
});

describe('numbers', () => {
  it('are whole, not negative and fit the column', () => {
    for (const [dto, base] of [
      [CreateCourseDto, { programId: 'p', title: 'T' }],
      [UpdateCourseDto, {}],
      [CreateLessonDto, { type: 'VIDEO', title: 'T' }],
      [UpdateLessonDto, {}],
    ] as const) {
      for (const wrong of [-1, 1.5, 3e9]) {
        expect(problems(dto, { ...base, estimatedMinutes: wrong })).not.toEqual(
          [],
        );
      }
      expect(problems(dto, { ...base, estimatedMinutes: 0 })).toEqual([]);
    }
    expect(problems(UpdateModuleDto, { orderIndex: 3e9 })).not.toEqual([]);
    expect(problems(UpdateLessonDto, { orderIndex: 3e9 })).not.toEqual([]);
  });

  it('do not give negative question points', () => {
    const question = { type: 'ESSAY', content: 'x' };
    expect(problems(CreateQuestionDto, { ...question, points: -1 })).toEqual([
      'Điểm không được nhỏ hơn 0',
    ]);
    expect(problems(CreateQuestionDto, { ...question, points: 1.5 })).toEqual(
      [],
    );
  });

  it('accept the fractions a video player reports, but not absurd ones', () => {
    const beat = { watchedSeconds: 12.5, lastPositionSeconds: 12.5 };
    expect(problems(VideoProgressDto, beat)).toEqual([]);
    expect(
      problems(VideoProgressDto, { ...beat, lastPositionSeconds: 3e9 }),
    ).not.toEqual([]);
  });
});

describe('dates', () => {
  it('are real days', () => {
    expect(problems(AssignCourseDto, { deadline: '2026-02-30' })).toEqual([
      'Hạn hoàn thành không hợp lệ',
    ]);
    expect(problems(AssignCourseDto, { startDate: 'abc' })).toEqual([
      'Ngày bắt đầu không hợp lệ',
    ]);
    expect(
      problems(AssignCourseDto, {
        startDate: '2026-01-05T00:00:00.000Z',
        deadline: '2027-02-01T16:59:59.000Z',
      }),
    ).toEqual([]);
    for (const dto of [CreateUserDto, UpdateUserDto] as (new () => object)[]) {
      const errors = validateSync(
        plainToInstance(dto, { hireDate: '2026-02-30' }),
      ).map((e) => e.property);
      expect(errors).toContain('hireDate');
    }
    expect(problems(UpdateUserDto, { hireDate: '2026-01-15' })).toEqual([]);
    expect(problems(UpdateAssignmentDto, { dueDate: '2026-02-30' })).toEqual([
      'Hạn nộp không hợp lệ',
    ]);
  });
});

describe('databaseProblem', () => {
  it('explains the refusals the database makes', () => {
    expect(databaseProblem('P2002')?.status).toBe(409);
    expect(databaseProblem('P2003')?.status).toBe(400);
    expect(databaseProblem('P2025')?.status).toBe(404);
    for (const code of ['P2002', 'P2003', 'P2025']) {
      expect(databaseProblem(code)?.message).toMatch(/[^\x00-\x7F]/);
    }
  });

  it('leaves everything else a server error', () => {
    expect(databaseProblem('P1001')).toBeNull();
    expect(databaseProblem(undefined)).toBeNull();
  });
});

describe('hasNullByte', () => {
  const nul = String.fromCharCode(0);

  it('finds it wherever it hides', () => {
    expect(hasNullByte(`a${nul}b`)).toBe(true);
    expect(hasNullByte({ items: [{ value: nul }] })).toBe(true);
    expect(hasNullByte({ [nul]: 'x' })).toBe(true);
  });

  it('lets ordinary input through', () => {
    for (const value of ['Tiếng Việt', '', 0, null, undefined, {}, []])
      expect(hasNullByte(value)).toBe(false);
  });

  it('survives very deep input', () => {
    let deep: unknown = 'x';
    for (let i = 0; i < 100_000; i++) deep = [deep];
    expect(hasNullByte(deep)).toBe(false);
  });
});

describe('makeSlug', () => {
  it('writes Vietnamese without marks', () => {
    expect(makeSlug('Hội nhập Đội ngũ!', 'ab12')).toBe('hoi-nhap-doi-ngu-ab12');
  });

  it('differs for the same title made at the same moment', () => {
    const slugs = new Set(Array.from({ length: 1000 }, () => makeSlug('T')));
    expect(slugs.size).toBe(1000);
  });
});
