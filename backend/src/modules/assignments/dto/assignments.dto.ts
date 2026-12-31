import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateIf,
} from 'class-validator';
import {
  IsDateText,
  IsFilled,
  hasValue,
  isProvided,
} from '../../../common/validation/fields';

export class CreateAssignmentDto {
  @ApiProperty({
    example: 'Thực hành: Phân tích 5 JD',
    description: 'Tên bài thực hành',
  })
  @IsString()
  @IsFilled('Tên bài thực hành')
  title: string;

  @ApiProperty({
    example: 'Phân tích 5 JD khác nhau...',
    description: 'Hướng dẫn chi tiết',
  })
  @IsString()
  @IsFilled('Hướng dẫn bài thực hành')
  instructions: string;

  @ApiPropertyOptional({
    example: 'Đủ các bước cốt lõi, xác định đúng điểm nghẽn',
    description: 'Tiêu chí chấm điểm',
  })
  @IsOptional()
  @IsString()
  evaluationCriteria?: string | null;

  /** ISO date or yyyy-mm-dd; empty or null = no due date */
  @ApiPropertyOptional({
    example: '2026-02-15',
    description: 'Hạn nộp (YYYY-MM-DD)',
  })
  @ValidateIf(hasValue('dueDate'))
  @IsDateText()
  dueDate?: string | null;

  @ApiPropertyOptional({ example: 100, description: 'Điểm tối đa', minimum: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  maxScore?: number;

  @ApiPropertyOptional({ example: false, description: 'Bắt buộc nộp' })
  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({
    type: [String],
    example: ['.pdf', '.doc', '.docx'],
    description: 'Các loại file cho phép',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedFileTypes?: string[];
}

export class UpdateAssignmentDto {
  @ApiPropertyOptional({ example: 'Tên mới', description: 'Tên bài thực hành' })
  @ValidateIf(isProvided('title'))
  @IsString()
  @IsFilled('Tên bài thực hành')
  title?: string;

  @ApiPropertyOptional({
    example: 'Hướng dẫn mới',
    description: 'Hướng dẫn bài thực hành',
  })
  @ValidateIf(isProvided('instructions'))
  @IsString()
  @IsFilled('Hướng dẫn bài thực hành')
  instructions?: string;

  @ApiPropertyOptional({
    example: 'Tiêu chí mới',
    description: 'Tiêu chí chấm điểm',
  })
  @IsOptional()
  @IsString()
  evaluationCriteria?: string | null;

  @ApiPropertyOptional({
    example: '2026-02-20',
    description: 'Hạn nộp mới (YYYY-MM-DD)',
  })
  @ValidateIf(hasValue('dueDate'))
  @IsDateText()
  dueDate?: string | null;

  @ApiPropertyOptional({ example: 100, description: 'Điểm tối đa', minimum: 1 })
  @ValidateIf(isProvided('maxScore'))
  @IsNumber()
  @Min(1)
  maxScore?: number;

  @ApiPropertyOptional({ example: true, description: 'Bắt buộc nộp' })
  @ValidateIf(isProvided('isMandatory'))
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({
    type: [String],
    example: ['.pdf', '.docx', '.xlsx'],
    description: 'Các loại file cho phép',
  })
  @ValidateIf(isProvided('allowedFileTypes'))
  @IsArray()
  @IsString({ each: true })
  allowedFileTypes?: string[];
}

export class SubmitAssignmentDto {
  @ApiPropertyOptional({ example: 'Em đã làm 5 JD', description: 'Ghi chú' })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({
    example: 'https://drive.google.com/...',
    description: 'Đường link bài làm, để trống nếu không có',
  })
  @IsOptional()
  @Matches(/^(https?:\/\/.+)?$/i, {
    message: 'Đường link bài làm phải bắt đầu bằng http:// hoặc https://',
  })
  externalLink?: string;

  @ApiPropertyOptional({
    example: 'uuid-asset-id',
    description: 'ID tệp học viên vừa tải lên',
  })
  @IsOptional()
  @IsString()
  mediaAssetId?: string;
}

export class ReviewSubmissionDto {
  @ApiProperty({ enum: ['PASSED', 'NEEDS_REVISION'], description: 'Kết quả' })
  @IsIn(['PASSED', 'NEEDS_REVISION'], {
    message: 'Hãy chọn Đạt hoặc Cần chỉnh sửa',
  })
  decision: 'PASSED' | 'NEEDS_REVISION';

  @ApiPropertyOptional({
    example: 85,
    description: 'Điểm, từ 0 đến điểm tối đa của bài',
  })
  @IsOptional()
  @IsNumber()
  score?: number;

  @ApiPropertyOptional({ example: 'Làm tốt', description: 'Nhận xét' })
  @IsOptional()
  @IsString()
  comment?: string;
}

export class UpdateKpiTemplateDto {
  /** null = no threshold */
  @ApiPropertyOptional({ example: '>= 30%', description: 'Ngưỡng KPI' })
  @IsOptional()
  @IsString()
  targetValue?: string | null;

  @ApiPropertyOptional({ example: 'Mô tả mới', description: 'Mô tả' })
  @IsOptional()
  @IsString()
  description?: string | null;
}

export class EvaluateKpiDto {
  @ApiPropertyOptional({ example: '35%', description: 'Kết quả thực tế' })
  @IsOptional()
  @IsString()
  actualValue?: string | null;

  @ApiPropertyOptional({ example: true, description: 'Đạt hay chưa đạt' })
  @IsOptional()
  @IsBoolean()
  isAchieved?: boolean | null;

  @ApiPropertyOptional({ example: 'Tiến bộ tốt', description: 'Ghi chú' })
  @IsOptional()
  @IsString()
  note?: string | null;
}
