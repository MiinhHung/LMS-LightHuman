import { RoleCode } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  DEFAULT_IMPORT_PASSWORD,
  passwordProblem,
} from '../src/common/validation/password';
import { LoginDto } from '../src/modules/auth/dto/auth.dto';
import {
  CreateUserDto,
  ResetPasswordDto,
} from '../src/modules/users/dto/users.dto';
import {
  accountChangeProblem,
  readImportRows,
} from '../src/modules/users/users.rules';
import * as XLSX from 'xlsx';

// Swagger only documents the DTOs; its ES module build cannot be loaded here.
jest.mock('@nestjs/swagger', () => ({
  ApiProperty: () => () => undefined,
  ApiPropertyOptional: () => () => undefined,
}));

const invalidFields = <T extends object>(dto: new () => T, body: object) =>
  validateSync(plainToInstance(dto, body)).map((error) => error.property);

describe('password policy', () => {
  // Accounts were created with passwords that the login form then refused.
  it.each(['LightHuman@2026', 'abc123', 'abcdefgh', 'Abc@1'])(
    'refuses %s everywhere a password is set',
    (password) => {
      expect(passwordProblem(password)).not.toBeNull();
      expect(
        invalidFields(CreateUserDto, {
          email: 'a@example.com',
          fullName: 'A',
          roleCodes: [RoleCode.LEARNER],
          password,
        }),
      ).toEqual(['password']);
      expect(
        invalidFields(ResetPasswordDto, { newPassword: password }),
      ).toEqual(['newPassword']);
    },
  );

  it('gives imported accounts a default password that can log in', () => {
    expect(passwordProblem(DEFAULT_IMPORT_PASSWORD)).toBeNull();
    expect(
      invalidFields(LoginDto, {
        email: 'a@example.com',
        password: DEFAULT_IMPORT_PASSWORD,
      }),
    ).toEqual([]);
  });
});

describe('accountChangeProblem', () => {
  const hr = { actorId: 'hr', actorRoles: [RoleCode.HR_ADMIN] };
  const admin = { actorId: 'admin', actorRoles: [RoleCode.ADMIN] };

  it('keeps ADMIN accounts out of reach of HR', () => {
    expect(
      accountChangeProblem({
        ...hr,
        targetId: 'admin',
        targetRoles: [RoleCode.ADMIN],
      }),
    ).toContain('ADMIN');
  });

  it('lets HR change other accounts and ADMIN change ADMIN accounts', () => {
    expect(
      accountChangeProblem({
        ...hr,
        targetId: 'staff',
        targetRoles: [RoleCode.LEARNER],
        nextIsActive: false,
      }),
    ).toBeNull();
    expect(
      accountChangeProblem({
        ...admin,
        targetId: 'other-admin',
        targetRoles: [RoleCode.ADMIN],
        nextRoles: [RoleCode.LEARNER],
      }),
    ).toBeNull();
  });

  it('stops people from locking themselves', () => {
    expect(
      accountChangeProblem({
        ...admin,
        targetId: 'admin',
        targetRoles: [RoleCode.ADMIN],
        nextIsActive: false,
      }),
    ).toContain('tự khóa');
  });

  it('stops people from removing their own management role', () => {
    expect(
      accountChangeProblem({
        ...hr,
        targetId: 'hr',
        targetRoles: [RoleCode.HR_ADMIN, RoleCode.MENTOR],
        nextRoles: [RoleCode.MENTOR],
      }),
    ).toContain('quyền quản trị');
    expect(
      accountChangeProblem({
        ...hr,
        targetId: 'hr',
        targetRoles: [RoleCode.HR_ADMIN, RoleCode.MENTOR],
        nextRoles: [RoleCode.HR_ADMIN],
      }),
    ).toBeNull();
  });
});

describe('readImportRows', () => {
  const row = { email: 'a@example.com', 'Họ tên': 'Nguyễn Văn Ấn' };
  const csv = `email,Họ tên\n${row.email},${row['Họ tên']}\n`;
  const excel = (bookType: XLSX.BookType) => {
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet([row]), 'S');
    return XLSX.write(book, { type: 'buffer', bookType }) as Buffer;
  };

  it.each([
    ['CSV without a byte-order mark', Buffer.from(csv, 'utf8')],
    ['CSV with a byte-order mark', Buffer.from(`\uFEFF${csv}`, 'utf8')],
    ['.xlsx', excel('xlsx')],
    ['.xls', excel('biff8')],
  ])('keeps the Vietnamese text of a %s', (_, buffer) => {
    expect(readImportRows(buffer)).toEqual([row]);
  });
});
