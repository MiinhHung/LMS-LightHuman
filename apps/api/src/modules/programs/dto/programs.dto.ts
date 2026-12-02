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
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';

/** Optional on PATCH, but when present it must be a non-empty string (null is rejected). */
const isProvided = (field: string) => (o: Record<string, unknown>) =>
  o[field] !== undefined;

export class CreateProgramDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(ProgramType)
  type: ProgramType;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsNumber()
  sortOrder?: number;
}

export class CreateCourseDto {
  @IsString()
  programId: string;

  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  objectives?: string;

  @IsOptional()
  @IsString()
  targetAudience?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsNumber()
  estimatedMinutes?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;
}

export class AssignCourseDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  userIds?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  departmentIds?: string[];

  @IsOptional()
  @IsString()
  jobTitle?: string;

  @IsOptional()
  @IsEnum(AssignmentType)
  assignmentType?: AssignmentType;

  @IsOptional()
  @IsString()
  startDate?: string;

  @IsOptional()
  @IsString()
  deadline?: string;
}

export class CreateModuleDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  objectives?: string;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsBoolean()
  requireLessonsBeforeQuiz?: boolean;

  @IsOptional()
  @IsBoolean()
  unlockNextOnPass?: boolean;
}

export class CreateLessonDto {
  @IsString()
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsEnum(LessonType)
  type: LessonType;

  @IsOptional()
  @IsString()
  mediaAssetId?: string;

  @IsOptional()
  @IsString()
  attachmentAssetId?: string;

  @IsOptional()
  @IsString()
  externalVideoUrl?: string;

  @IsOptional()
  @IsNumber()
  estimatedMinutes?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsBoolean()
  allowDownload?: boolean;
}

export class UpdateCourseDto {
  @ValidateIf(isProvided('title'))
  @IsString()
  @IsNotEmpty({ message: 'Tên khóa học không được để trống' })
  title?: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsString()
  objectives?: string | null;

  @IsOptional()
  @IsString()
  targetAudience?: string | null;

  @IsOptional()
  @IsString()
  category?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  estimatedMinutes?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;
}

export class UpdateModuleDto {
  @ValidateIf(isProvided('title'))
  @IsString()
  @IsNotEmpty({ message: 'Tên module không được để trống' })
  title?: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsString()
  objectives?: string | null;

  @IsOptional()
  @IsInt()
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsBoolean()
  requireLessonsBeforeQuiz?: boolean;

  @IsOptional()
  @IsBoolean()
  unlockNextOnPass?: boolean;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}

export class UpdateLessonDto {
  @ValidateIf(isProvided('title'))
  @IsString()
  @IsNotEmpty({ message: 'Tên bài học không được để trống' })
  title?: string;

  @IsOptional()
  @IsString()
  description?: string | null;

  @IsOptional()
  @IsEnum(LessonType)
  type?: LessonType;

  @IsOptional()
  @IsString()
  mediaAssetId?: string | null;

  @IsOptional()
  @IsString()
  attachmentAssetId?: string | null;

  @IsOptional()
  @IsString()
  externalVideoUrl?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  estimatedMinutes?: number;

  @IsOptional()
  @IsInt()
  orderIndex?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @IsOptional()
  @IsBoolean()
  allowDownload?: boolean;

  @IsOptional()
  @IsBoolean()
  isArchived?: boolean;
}

export class ReorderDto {
  @IsArray()
  @IsString({ each: true })
  orderedIds: string[];
}
