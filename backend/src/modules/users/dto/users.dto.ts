import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  ValidateIf,
} from 'class-validator';
import { EmploymentStatus, RoleCode } from '@prisma/client';
import {
  IsDateText,
  IsFilled,
  hasValue,
  isProvided,
} from '../../../common/validation/fields';
import { IsPolicyPassword } from '../../../common/validation/password';

export class CreateUserDto {
  @ApiProperty({
    example: 'nguyenvana@lighthuman.vn',
    description: 'Email đăng nhập (duy nhất)',
  })
  @IsEmail({}, { message: 'Email không hợp lệ' })
  email: string;

  @ApiProperty({
    example: 'Password@123',
    description: 'Mật khẩu (8-12 ký tự, gồm số và ký tự đặc biệt)',
  })
  @IsPolicyPassword()
  password: string;

  @ApiProperty({ example: 'Nguyễn Văn A', description: 'Họ tên đầy đủ' })
  @IsString()
  @IsFilled('Họ và tên')
  fullName: string;

  @ApiProperty({
    type: [String],
    enum: RoleCode,
    example: ['LEARNER'],
    description: 'Danh sách mã vai trò (chỉ ADMIN mới được gán ADMIN)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(RoleCode, { each: true })
  roleCodes: RoleCode[];

  @ApiPropertyOptional({ example: 'NV001', description: 'Mã nhân viên' })
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @ApiPropertyOptional({
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    description: 'ID phòng ban',
  })
  @IsOptional()
  @IsString()
  departmentId?: string;

  @ApiPropertyOptional({
    example: 'Headhunter Fresher',
    description: 'Chức danh công việc',
  })
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiPropertyOptional({
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    description: 'ID quản lý trực tiếp (mentor)',
  })
  @IsOptional()
  @IsString()
  managerId?: string;

  @ApiPropertyOptional({
    example: '2026-01-15',
    description: 'Ngày gia nhập (YYYY-MM-DD)',
  })
  @ValidateIf(hasValue('hireDate'))
  @IsDateText()
  hireDate?: string;

  @ApiPropertyOptional({
    enum: EmploymentStatus,
    example: EmploymentStatus.ACTIVE,
    description: 'Trạng thái việc làm',
  })
  @IsOptional()
  @IsEnum(EmploymentStatus)
  employmentStatus?: EmploymentStatus;

  @ApiPropertyOptional({ example: '0901234567', description: 'Số điện thoại' })
  @IsOptional()
  @IsString()
  phone?: string;
}

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Nguyễn Văn B', description: 'Họ tên mới' })
  @ValidateIf(isProvided('fullName'))
  @IsString()
  @IsFilled('Họ và tên')
  fullName?: string;

  @ApiPropertyOptional({ example: true, description: 'Trạng thái hoạt động' })
  @ValidateIf(isProvided('isActive'))
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({
    type: [String],
    enum: RoleCode,
    example: ['LEARNER', 'MENTOR'],
    description: 'Danh sách mã vai trò mới (chỉ ADMIN mới được gán ADMIN)',
  })
  @ValidateIf(isProvided('roleCodes'))
  @IsArray()
  @ArrayMinSize(1)
  @IsEnum(RoleCode, { each: true })
  roleCodes?: RoleCode[];

  @ApiPropertyOptional({ example: 'NV001', description: 'Mã nhân viên mới' })
  @IsOptional()
  @IsString()
  employeeCode?: string;

  @ApiPropertyOptional({
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    description: 'ID phòng ban mới (null để xóa)',
  })
  @IsOptional()
  @IsString()
  departmentId?: string | null;

  @ApiPropertyOptional({
    example: 'Senior Headhunter',
    description: 'Chức danh mới',
  })
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiPropertyOptional({
    example: 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
    description: 'ID quản lý mới (null để xóa)',
  })
  @IsOptional()
  @IsString()
  managerId?: string | null;

  @ApiPropertyOptional({
    example: '2026-02-01',
    description: 'Ngày gia nhập mới (YYYY-MM-DD)',
  })
  @ValidateIf(hasValue('hireDate'))
  @IsDateText()
  hireDate?: string;

  @ApiPropertyOptional({
    enum: EmploymentStatus,
    example: EmploymentStatus.ACTIVE,
    description: 'Trạng thái việc làm mới',
  })
  @ValidateIf(isProvided('employmentStatus'))
  @IsEnum(EmploymentStatus)
  employmentStatus?: EmploymentStatus;

  @ApiPropertyOptional({
    example: '0901234567',
    description: 'Số điện thoại mới',
  })
  @IsOptional()
  @IsString()
  phone?: string;
}

export class ResetPasswordDto {
  @ApiProperty({
    example: 'NewPass@456',
    description: 'Mật khẩu mới (8-12 ký tự, gồm số và ký tự đặc biệt)',
  })
  @IsPolicyPassword()
  newPassword: string;
}
