import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  AssignmentType,
  CourseStatus,
  LessonType,
  ProgramType,
} from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  IsDateText,
  IsFilled,
  MAX_INT,
  hasValue,
  isProvided,
} from '../../../common/validation/fields';

export class CreateProgramDto {
  @ApiProperty({
    example: 'Hội nhập văn hóa doanh nghiệp',
    description: 'Tên chương trình',
  })
  @IsString()
  @Matches(/\S/, { message: 'Tên chương trình không được để trống' })
  title: string;

  @ApiPropertyOptional({
    example: 'Chương trình cho nhân viên mới',
    description: 'Mô tả chương trình',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    enum: ProgramType,
    example: ProgramType.ONBOARDING,
    description: 'Loại chương trình',
  })
  @IsEnum(ProgramType)
  type: ProgramType;

  @ApiPropertyOptional({ example: true, description: 'Xuất bản ngay' })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @ApiPropertyOptional({ example: 1, description: 'Thứ tự sắp xếp' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  sortOrder?: number;
}

export class CreateCourseDto {
  @ApiProperty({ example: 'uuid-program-id', description: 'ID chương trình' })
  @IsString()
  programId: string;

  @ApiProperty({
    example: 'Văn hóa & Quy định nội bộ',
    description: 'Tên khóa học',
  })
  @IsString()
  @IsFilled('Tên khóa học')
  title: string;

  @ApiPropertyOptional({
    example: 'Giới thiệu tổng quan Light Human',
    description: 'Mô tả khóa học',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: 'Nắm vững giá trị cốt lõi',
    description: 'Mục tiêu khóa học',
  })
  @IsOptional()
  @IsString()
  objectives?: string;

  @ApiPropertyOptional({
    example: 'Nhân viên mới & Thực tập sinh',
    description: 'Đối tượng mục tiêu',
  })
  @IsOptional()
  @IsString()
  targetAudience?: string;

  @ApiPropertyOptional({ example: 'Hội nhập văn hóa', description: 'Danh mục' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    example: 60,
    description: 'Thời lượng ước tính (phút)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  estimatedMinutes?: number;

  @ApiPropertyOptional({ example: true, description: 'Bắt buộc hoàn thành' })
  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({
    enum: CourseStatus,
    example: CourseStatus.DRAFT,
    description: 'Trạng thái',
  })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;
}

export class AssignCourseDto {
  @ApiPropertyOptional({
    type: [String],
    example: ['user-uuid-1'],
    description: 'Danh sách ID nhân viên',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  userIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    example: ['dept-uuid-1'],
    description: 'Danh sách ID phòng ban',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  departmentIds?: string[];

  @ApiPropertyOptional({ example: 'Thực tập sinh', description: 'Chức danh' })
  @IsOptional()
  @IsString()
  jobTitle?: string;

  @ApiPropertyOptional({
    enum: AssignmentType,
    example: AssignmentType.MANDATORY,
    description: 'Loại giao khóa học',
  })
  @IsOptional()
  @IsEnum(AssignmentType)
  assignmentType?: AssignmentType;

  @ApiPropertyOptional({
    example: '2026-01-15',
    description: 'Ngày bắt đầu (YYYY-MM-DD)',
  })
  @ValidateIf(hasValue('startDate'))
  @IsDateText()
  startDate?: string;

  @ApiPropertyOptional({
    example: '2026-02-15',
    description: 'Hạn hoàn thành (YYYY-MM-DD)',
  })
  @ValidateIf(hasValue('deadline'))
  @IsDateText()
  deadline?: string;
}

export class CreateModuleDto {
  @ApiProperty({ example: 'Phần 1: Tổng quan', description: 'Tên module' })
  @IsString()
  @IsFilled('Tên module')
  title: string;

  @ApiPropertyOptional({ example: 'Mô tả module', description: 'Mô tả' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: 'Nắm vững giá trị cốt lõi',
    description: 'Mục tiêu module',
  })
  @IsOptional()
  @IsString()
  objectives?: string;

  @ApiPropertyOptional({ example: true, description: 'Bắt buộc hoàn thành' })
  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Yêu cầu hoàn thành bài học trước quiz',
  })
  @IsOptional()
  @IsBoolean()
  requireLessonsBeforeQuiz?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'Mở khóa module tiếp theo khi pass',
  })
  @IsOptional()
  @IsBoolean()
  unlockNextOnPass?: boolean;
}

export class CreateLessonDto {
  @ApiProperty({ example: 'Video chào mừng', description: 'Tên bài học' })
  @IsString()
  @IsFilled('Tên bài học')
  title: string;

  @ApiPropertyOptional({
    example: 'Xem video giới thiệu',
    description: 'Mô tả bài học',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({
    enum: LessonType,
    example: LessonType.VIDEO,
    description: 'Loại bài học',
  })
  @IsEnum(LessonType)
  type: LessonType;

  @ApiPropertyOptional({
    example: 'uuid-media-id',
    description: 'ID media video',
  })
  @IsOptional()
  @IsString()
  mediaAssetId?: string;

  @ApiPropertyOptional({
    example: 'uuid-attachment-id',
    description: 'ID file đính kèm',
  })
  @IsOptional()
  @IsString()
  attachmentAssetId?: string;

  @ApiPropertyOptional({
    example: 'https://youtube.com/watch?v=...',
    description: 'Link video bên ngoài',
  })
  @IsOptional()
  @IsString()
  externalVideoUrl?: string;

  @ApiPropertyOptional({
    example: 15,
    description: 'Thời lượng ước tính (phút)',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  estimatedMinutes?: number;

  @ApiPropertyOptional({ example: true, description: 'Bắt buộc hoàn thành' })
  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Xuất bản' })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Cho phép tải file đính kèm',
  })
  @IsOptional()
  @IsBoolean()
  allowDownload?: boolean;
}

export class UpdateProgramDto {
  @ApiPropertyOptional({
    example: 'Hội nhập văn hóa (đã cập nhật)',
    description: 'Tên chương trình',
  })
  @ValidateIf(isProvided('title'))
  @IsString()
  @Matches(/\S/, { message: 'Tên chương trình không được để trống' })
  title?: string;

  @ApiPropertyOptional({
    example: 'Mô tả mới',
    description: 'Mô tả chương trình',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ example: false, description: 'Ẩn chương trình' })
  @ValidateIf(isProvided('isPublished'))
  @IsBoolean()
  isPublished?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Lưu trữ chương trình' })
  @ValidateIf(isProvided('isArchived'))
  @IsBoolean()
  isArchived?: boolean;

  @ApiPropertyOptional({ example: 2, description: 'Thứ tự sắp xếp' })
  @ValidateIf(isProvided('sortOrder'))
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  sortOrder?: number;
}

export class UpdateCourseDto {
  @ApiPropertyOptional({
    example: 'Tên khóa học mới',
    description: 'Tên khóa học',
  })
  @ValidateIf(isProvided('title'))
  @IsString()
  @IsFilled('Tên khóa học')
  title?: string;

  @ApiPropertyOptional({ example: 'Mô tả mới', description: 'Mô tả khóa học' })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    example: 'Mục tiêu mới',
    description: 'Mục tiêu khóa học',
  })
  @IsOptional()
  @IsString()
  objectives?: string | null;

  @ApiPropertyOptional({
    example: 'Đối tượng mới',
    description: 'Đối tượng mục tiêu',
  })
  @IsOptional()
  @IsString()
  targetAudience?: string | null;

  @ApiPropertyOptional({ example: 'Danh mục mới', description: 'Danh mục' })
  @IsOptional()
  @IsString()
  category?: string | null;

  @ApiPropertyOptional({
    example: 90,
    description: 'Thời lượng ước tính (phút)',
  })
  @ValidateIf(isProvided('estimatedMinutes'))
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  estimatedMinutes?: number;

  @ApiPropertyOptional({ example: false, description: 'Bắt buộc hoàn thành' })
  @ValidateIf(isProvided('isMandatory'))
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({
    enum: CourseStatus,
    example: CourseStatus.PUBLISHED,
    description: 'Trạng thái',
  })
  @ValidateIf(isProvided('status'))
  @IsEnum(CourseStatus)
  status?: CourseStatus;
}

export class UpdateModuleDto {
  @ApiPropertyOptional({ example: 'Tên module mới', description: 'Tên module' })
  @ValidateIf(isProvided('title'))
  @IsString()
  @IsFilled('Tên module')
  title?: string;

  @ApiPropertyOptional({ example: 'Mô tả mới', description: 'Mô tả module' })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    example: 'Mục tiêu mới',
    description: 'Mục tiêu module',
  })
  @IsOptional()
  @IsString()
  objectives?: string | null;

  @ApiPropertyOptional({ example: 2, description: 'Thứ tự' })
  @ValidateIf(isProvided('orderIndex'))
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  orderIndex?: number;

  @ApiPropertyOptional({ example: true, description: 'Bắt buộc' })
  @ValidateIf(isProvided('isMandatory'))
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({
    example: false,
    description: 'Yêu cầu bài học trước quiz',
  })
  @ValidateIf(isProvided('requireLessonsBeforeQuiz'))
  @IsBoolean()
  requireLessonsBeforeQuiz?: boolean;

  @ApiPropertyOptional({
    example: true,
    description: 'Mở khóa module tiếp theo khi pass',
  })
  @ValidateIf(isProvided('unlockNextOnPass'))
  @IsBoolean()
  unlockNextOnPass?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Lưu trữ module' })
  @ValidateIf(isProvided('isArchived'))
  @IsBoolean()
  isArchived?: boolean;
}

export class UpdateLessonDto {
  @ApiPropertyOptional({
    example: 'Tên bài học mới',
    description: 'Tên bài học',
  })
  @ValidateIf(isProvided('title'))
  @IsString()
  @IsFilled('Tên bài học')
  title?: string;

  @ApiPropertyOptional({ example: 'Mô tả mới', description: 'Mô tả bài học' })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    enum: LessonType,
    example: LessonType.PDF,
    description: 'Loại bài học',
  })
  @ValidateIf(isProvided('type'))
  @IsEnum(LessonType)
  type?: LessonType;

  @ApiPropertyOptional({
    example: 'uuid-media-id',
    description: 'ID media video',
  })
  @IsOptional()
  @IsString()
  mediaAssetId?: string | null;

  @ApiPropertyOptional({
    example: 'uuid-attachment-id',
    description: 'ID file đính kèm',
  })
  @IsOptional()
  @IsString()
  attachmentAssetId?: string | null;

  @ApiPropertyOptional({
    example: 'https://youtube.com/watch?v=...',
    description: 'Link video bên ngoài',
  })
  @IsOptional()
  @IsString()
  externalVideoUrl?: string | null;

  @ApiPropertyOptional({
    example: 20,
    description: 'Thời lượng ước tính (phút)',
  })
  @ValidateIf(isProvided('estimatedMinutes'))
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  estimatedMinutes?: number;

  @ApiPropertyOptional({ example: 2, description: 'Thứ tự' })
  @ValidateIf(isProvided('orderIndex'))
  @IsInt()
  @Min(0)
  @Max(MAX_INT)
  orderIndex?: number;

  @ApiPropertyOptional({ example: true, description: 'Bắt buộc' })
  @ValidateIf(isProvided('isMandatory'))
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Xuất bản' })
  @ValidateIf(isProvided('isPublished'))
  @IsBoolean()
  isPublished?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Cho phép tải file' })
  @ValidateIf(isProvided('allowDownload'))
  @IsBoolean()
  allowDownload?: boolean;

  @ApiPropertyOptional({ example: false, description: 'Lưu trữ bài học' })
  @ValidateIf(isProvided('isArchived'))
  @IsBoolean()
  isArchived?: boolean;
}

export class ReorderDto {
  @ApiProperty({
    type: [String],
    example: ['uuid-1', 'uuid-2'],
    description: 'Danh sách ID theo thứ tự mới',
  })
  @IsArray()
  @IsString({ each: true })
  orderedIds: string[];
}
