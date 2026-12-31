import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { SessionFormat, TrainingSessionStatus } from '@prisma/client';
import { Type } from 'class-transformer';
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
  ValidateNested,
} from 'class-validator';
import {
  IsDateText,
  IsTimeText,
  MAX_INT,
  isProvided,
} from '../../../common/validation/fields';

export class AttendanceRecordDto {
  @ApiProperty({ example: 'uuid-user-id', description: 'ID học viên' })
  @IsString()
  userId: string;

  @ApiProperty({
    enum: ['PRESENT', 'ABSENT'],
    example: 'PRESENT',
    description: 'Trạng thái',
  })
  @IsEnum(['PRESENT', 'ABSENT'])
  status: 'PRESENT' | 'ABSENT';

  @ApiPropertyOptional({ example: 'Đi muộn 15 phút', description: 'Ghi chú' })
  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateTrainingSessionDto {
  @ApiProperty({
    example: 'Workshop Kỹ năng Call Screen',
    description: 'Tiêu đề lớp',
  })
  @IsString()
  @Matches(/\S/, { message: 'Tiêu đề không được để trống' })
  title: string;

  @ApiProperty({ example: 'Kỹ năng Call Screen', description: 'Chủ đề' })
  @IsString()
  @Matches(/\S/, { message: 'Chủ đề không được để trống' })
  topic: string;

  @ApiPropertyOptional({
    example: 'Thực hành role-play...',
    description: 'Mô tả chi tiết',
  })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    example: 'Nâng tỷ lệ chốt lịch phỏng vấn',
    description: 'Mục tiêu',
  })
  @IsOptional()
  @IsString()
  objectives?: string | null;

  @ApiPropertyOptional({
    example: 'Nhân viên tuyển dụng & Thực tập sinh',
    description: 'Đối tượng',
  })
  @IsOptional()
  @IsString()
  targetAudience?: string | null;

  @ApiPropertyOptional({
    example: 'uuid-trainer-id',
    description: 'ID giảng viên (mặc định là người tạo)',
  })
  @IsOptional()
  @IsString()
  trainerId?: string | null;

  @ApiProperty({
    example: '2026-01-20',
    description: 'Ngày tổ chức (YYYY-MM-DD)',
  })
  @IsDateText()
  sessionDate: string; // ISO date string (YYYY-MM-DD)

  @ApiProperty({ example: '14:00', description: 'Giờ bắt đầu (HH:mm)' })
  @IsTimeText()
  startTime: string; // HH:mm

  @ApiProperty({ example: '16:00', description: 'Giờ kết thúc (HH:mm)' })
  @IsTimeText()
  endTime: string; // HH:mm

  @ApiPropertyOptional({
    enum: SessionFormat,
    example: SessionFormat.OFFLINE,
    description: 'Hình thức',
  })
  @IsOptional()
  @IsEnum(SessionFormat)
  format?: SessionFormat;

  @ApiPropertyOptional({
    example: 'Phòng họp Tầng 5',
    description: 'Địa điểm hoặc link meeting',
  })
  @IsOptional()
  @IsString()
  locationOrLink?: string | null;

  @ApiPropertyOptional({ example: 20, description: 'Sức chứa', minimum: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  capacity?: number;

  @ApiPropertyOptional({ example: false, description: 'Yêu cầu duyệt đăng ký' })
  @IsOptional()
  @IsBoolean()
  requireApproval?: boolean;

  @ApiPropertyOptional({
    example: '2026-01-19T23:59:59',
    description: 'Hạn đăng ký (ISO datetime)',
  })
  @IsOptional()
  @IsDateText()
  registrationDeadline?: string | null; // ISO datetime string

  @ApiPropertyOptional({
    enum: TrainingSessionStatus,
    example: TrainingSessionStatus.OPEN,
    description: 'Trạng thái',
  })
  @IsOptional()
  @IsEnum(TrainingSessionStatus)
  status?: TrainingSessionStatus;

  @ApiPropertyOptional({
    example: 'uuid-asset-id',
    description: 'ID tài liệu trước lớp',
  })
  @IsOptional()
  @IsString()
  preMaterialAssetId?: string | null;

  @ApiPropertyOptional({
    example: 'uuid-asset-id',
    description: 'ID tài liệu sau lớp',
  })
  @IsOptional()
  @IsString()
  postMaterialAssetId?: string | null;
}

export class UpdateTrainingSessionDto {
  @ApiPropertyOptional({ example: 'Tiêu đề mới', description: 'Tiêu đề lớp' })
  @ValidateIf(isProvided('title'))
  @IsString()
  @Matches(/\S/, { message: 'Tiêu đề không được để trống' })
  title?: string;

  @ApiPropertyOptional({ example: 'Chủ đề mới', description: 'Chủ đề' })
  @ValidateIf(isProvided('topic'))
  @IsString()
  @Matches(/\S/, { message: 'Chủ đề không được để trống' })
  topic?: string;

  @ApiPropertyOptional({ example: 'Mô tả mới', description: 'Mô tả chi tiết' })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ example: 'Mục tiêu mới', description: 'Mục tiêu' })
  @IsOptional()
  @IsString()
  objectives?: string | null;

  @ApiPropertyOptional({ example: 'Đối tượng mới', description: 'Đối tượng' })
  @IsOptional()
  @IsString()
  targetAudience?: string | null;

  @ApiPropertyOptional({
    example: 'uuid-trainer-id',
    description: 'ID giảng viên',
  })
  @IsOptional()
  @IsString()
  trainerId?: string | null;

  @ApiPropertyOptional({
    example: '2026-01-25',
    description: 'Ngày tổ chức (YYYY-MM-DD)',
  })
  @ValidateIf(isProvided('sessionDate'))
  @IsDateText()
  sessionDate?: string;

  @ApiPropertyOptional({ example: '09:30', description: 'Giờ bắt đầu (HH:mm)' })
  @ValidateIf(isProvided('startTime'))
  @IsTimeText()
  startTime?: string;

  @ApiPropertyOptional({
    example: '11:30',
    description: 'Giờ kết thúc (HH:mm)',
  })
  @ValidateIf(isProvided('endTime'))
  @IsTimeText()
  endTime?: string;

  @ApiPropertyOptional({
    enum: SessionFormat,
    example: SessionFormat.ONLINE,
    description: 'Hình thức',
  })
  @ValidateIf(isProvided('format'))
  @IsEnum(SessionFormat)
  format?: SessionFormat;

  @ApiPropertyOptional({
    example: 'https://meet.google.com/...',
    description: 'Địa điểm hoặc link meeting',
  })
  @IsOptional()
  @IsString()
  locationOrLink?: string | null;

  @ApiPropertyOptional({ example: 30, description: 'Sức chứa', minimum: 1 })
  @ValidateIf(isProvided('capacity'))
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  capacity?: number;

  @ApiPropertyOptional({ example: true, description: 'Yêu cầu duyệt đăng ký' })
  @ValidateIf(isProvided('requireApproval'))
  @IsBoolean()
  requireApproval?: boolean;

  @ApiPropertyOptional({
    example: '2026-01-24T23:59:59',
    description: 'Hạn đăng ký (ISO datetime)',
  })
  @IsOptional()
  @IsDateText()
  registrationDeadline?: string | null;

  @ApiPropertyOptional({
    enum: TrainingSessionStatus,
    example: TrainingSessionStatus.COMPLETED,
    description: 'Trạng thái',
  })
  @ValidateIf(isProvided('status'))
  @IsEnum(TrainingSessionStatus)
  status?: TrainingSessionStatus;

  @ApiPropertyOptional({
    example: 'uuid-asset-id',
    description: 'ID tài liệu trước lớp',
  })
  @IsOptional()
  @IsString()
  preMaterialAssetId?: string | null;

  @ApiPropertyOptional({
    example: 'uuid-asset-id',
    description: 'ID tài liệu sau lớp',
  })
  @IsOptional()
  @IsString()
  postMaterialAssetId?: string | null;

  @ApiPropertyOptional({
    example: 'https://youtube.com/...',
    description: 'Link video sau lớp',
  })
  @IsOptional()
  @IsString()
  postVideoUrl?: string | null;
}

export class RegisterAttendanceDto {
  @ApiProperty({
    type: [AttendanceRecordDto],
    description: 'Danh sách điểm danh',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AttendanceRecordDto)
  records: AttendanceRecordDto[];
}

export class CancelRegistrationDto {
  @ApiPropertyOptional({ example: 'Bận lịch', description: 'Lý do hủy' })
  @IsOptional()
  @IsString()
  reason?: string;
}
