import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { QuestionType, ShowAnswerPolicy } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  IsFilled,
  MAX_INT,
  isProvided,
} from '../../../common/validation/fields';

export class CreateQuizDto {
  @ApiPropertyOptional({
    example: 'uuid-module-id',
    description: 'ID module (nếu quiz thuộc module)',
  })
  @IsOptional()
  @IsString()
  moduleId?: string;

  @ApiPropertyOptional({
    example: 'uuid-program-id',
    description: 'ID chương trình (nếu quiz cấp chương trình)',
  })
  @IsOptional()
  @IsString()
  programId?: string;

  @ApiProperty({
    example: 'Kiểm tra Hội nhập văn hóa',
    description: 'Tên bài kiểm tra',
  })
  @IsString()
  @Matches(/\S/, { message: 'Tên bài kiểm tra không được để trống' })
  title: string;

  @ApiPropertyOptional({
    example: 'Đánh giá kiến thức văn hóa',
    description: 'Mô tả quiz',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({
    example: 80,
    description: 'Điểm đạt (%)',
    minimum: 0,
    maximum: 100,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  passingScore?: number;

  @ApiPropertyOptional({
    example: 15,
    description: 'Giới hạn thời gian (phút), null = không giới hạn',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  timeLimitMinutes?: number | null;

  @ApiPropertyOptional({
    example: 3,
    description: 'Số lần làm tối đa',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  maxAttempts?: number;

  @ApiPropertyOptional({
    example: true,
    description: 'Xáo trộn thứ tự câu hỏi',
  })
  @IsOptional()
  @IsBoolean()
  shuffleQuestions?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Xáo trộn thứ tự đáp án' })
  @IsOptional()
  @IsBoolean()
  shuffleOptions?: boolean;

  @ApiPropertyOptional({
    enum: ShowAnswerPolicy,
    example: ShowAnswerPolicy.AFTER_SUBMIT,
    description: 'Chính sách hiển thị đáp án',
  })
  @IsOptional()
  @IsEnum(ShowAnswerPolicy)
  showAnswerPolicy?: ShowAnswerPolicy;

  @ApiPropertyOptional({ example: true, description: 'Bắt buộc hoàn thành' })
  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Xuất bản quiz' })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;
}

export class AnswerItemDto {
  @ApiProperty({ example: 'uuid-question-id', description: 'ID câu hỏi' })
  @IsString()
  questionId: string;

  @ApiPropertyOptional({
    type: [String],
    example: ['uuid-option-1'],
    description: 'Danh sách ID đáp án được chọn (trắc nghiệm)',
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  selectedOptionIds?: string[];

  @ApiPropertyOptional({
    example: 'Câu trả lời tự luận...',
    description: 'Nội dung trả lời tự luận',
  })
  @IsOptional()
  @IsString()
  essayText?: string;
}

export class SubmitAttemptDto {
  @ApiProperty({ type: [AnswerItemDto], description: 'Danh sách câu trả lời' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AnswerItemDto)
  answers: AnswerItemDto[];
}

export class OptionDto {
  @ApiProperty({ example: 'Đáp án A', description: 'Nội dung đáp án' })
  @IsString()
  content: string;

  @ApiProperty({ example: true, description: 'Là đáp án đúng' })
  @IsBoolean()
  isCorrect: boolean;
}

export class CreateQuestionDto {
  @ApiProperty({
    enum: QuestionType,
    example: QuestionType.SINGLE_CHOICE,
    description: 'Loại câu hỏi',
  })
  @IsEnum(QuestionType)
  type: QuestionType;

  @ApiProperty({
    example: 'Mục tiêu của chương trình Hội nhập là gì?',
    description: 'Nội dung câu hỏi',
  })
  @IsString()
  @IsFilled('Nội dung câu hỏi')
  content: string;

  @ApiPropertyOptional({
    example: 'Giải thích đáp án',
    description: 'Giải thích (hiển thị sau khi nộp theo chính sách)',
  })
  @IsOptional()
  @IsString()
  explanation?: string;

  @ApiPropertyOptional({
    example: 1,
    description: 'Điểm của câu hỏi',
    minimum: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  points?: number;

  @ApiPropertyOptional({
    example: 'Headhunter 2026',
    description: 'Danh mục/nhóm câu hỏi',
  })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({
    example: false,
    description: 'Thêm vào ngân hàng câu hỏi chung',
  })
  @IsOptional()
  @IsBoolean()
  isBankItem?: boolean;

  @ApiPropertyOptional({
    type: [OptionDto],
    description: 'Danh sách đáp án (bắt buộc cho trắc nghiệm)',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => OptionDto)
  options?: OptionDto[];
}

export class UpdateOptionDto {
  @ApiPropertyOptional({
    example: 'uuid-option-id',
    description: 'ID đáp án (có khi cập nhật, không có khi tạo mới)',
  })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty({ example: 'Đáp án A mới', description: 'Nội dung đáp án' })
  @IsString()
  content: string;

  @ApiProperty({ example: true, description: 'Là đáp án đúng' })
  @IsBoolean()
  isCorrect: boolean;
}

export class UpdateQuestionDto {
  @ApiPropertyOptional({
    enum: QuestionType,
    example: QuestionType.MULTIPLE_CHOICE,
    description: 'Loại câu hỏi',
  })
  @ValidateIf(isProvided('type'))
  @IsEnum(QuestionType)
  type?: QuestionType;

  @ApiPropertyOptional({
    example: 'Nội dung câu hỏi mới',
    description: 'Nội dung câu hỏi',
  })
  @ValidateIf(isProvided('content'))
  @IsString()
  @IsFilled('Nội dung câu hỏi')
  content?: string;

  @ApiPropertyOptional({ example: 'Giải thích mới', description: 'Giải thích' })
  @IsOptional()
  @IsString()
  explanation?: string | null;

  @ApiPropertyOptional({
    example: 2,
    description: 'Điểm của câu hỏi',
    minimum: 0,
  })
  @ValidateIf(isProvided('points'))
  @IsNumber()
  @Min(0)
  points?: number;

  @ApiPropertyOptional({
    type: [UpdateOptionDto],
    description: 'Danh sách đáp án (gửi đầy đủ để thay thế)',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => UpdateOptionDto)
  options?: UpdateOptionDto[];
}

export class UpdateQuizDto {
  @ApiPropertyOptional({
    example: 'Tên quiz mới',
    description: 'Tên bài kiểm tra',
  })
  @ValidateIf(isProvided('title'))
  @IsString()
  @Matches(/\S/, { message: 'Tên bài kiểm tra không được để trống' })
  title?: string;

  @ApiPropertyOptional({ example: 'Mô tả mới', description: 'Mô tả quiz' })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    example: 85,
    description: 'Điểm đạt (%)',
    minimum: 0,
    maximum: 100,
  })
  @ValidateIf(isProvided('passingScore'))
  @IsNumber()
  @Min(0)
  @Max(100)
  passingScore?: number;

  /** null = no time limit */
  @ApiPropertyOptional({
    example: 20,
    description: 'Giới hạn thời gian (phút), null = không giới hạn',
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  timeLimitMinutes?: number | null;

  @ApiPropertyOptional({
    example: 5,
    description: 'Số lần làm tối đa',
    minimum: 1,
  })
  @ValidateIf(isProvided('maxAttempts'))
  @IsInt()
  @Min(1)
  @Max(MAX_INT)
  maxAttempts?: number;

  @ApiPropertyOptional({ example: false, description: 'Xáo trộn câu hỏi' })
  @ValidateIf(isProvided('shuffleQuestions'))
  @IsBoolean()
  shuffleQuestions?: boolean;

  @ApiPropertyOptional({ example: false, description: 'Xáo trộn đáp án' })
  @ValidateIf(isProvided('shuffleOptions'))
  @IsBoolean()
  shuffleOptions?: boolean;

  @ApiPropertyOptional({
    enum: ShowAnswerPolicy,
    example: ShowAnswerPolicy.AFTER_MAX_ATTEMPTS,
    description: 'Chính sách hiển thị đáp án',
  })
  @ValidateIf(isProvided('showAnswerPolicy'))
  @IsEnum(ShowAnswerPolicy)
  showAnswerPolicy?: ShowAnswerPolicy;

  @ApiPropertyOptional({ example: true, description: 'Bắt buộc hoàn thành' })
  @ValidateIf(isProvided('isMandatory'))
  @IsBoolean()
  isMandatory?: boolean;

  @ApiPropertyOptional({ example: true, description: 'Xuất bản' })
  @ValidateIf(isProvided('isPublished'))
  @IsBoolean()
  isPublished?: boolean;
}

export class EssayGradeDto {
  @ApiProperty({ example: 'uuid-question-id', description: 'ID câu tự luận' })
  @IsString()
  questionId: string;

  @ApiProperty({
    example: 8,
    description: 'Điểm chấm, tự giới hạn trong khoảng 0 đến điểm của câu',
  })
  @IsNumber()
  pointsAwarded: number;

  @ApiPropertyOptional({ example: 'Lập luận tốt', description: 'Nhận xét' })
  @IsOptional()
  @IsString()
  graderComment?: string;
}

export class GradeEssayDto {
  @ApiProperty({ type: [EssayGradeDto], description: 'Điểm từng câu tự luận' })
  @ArrayMinSize(1, { message: 'Cần nhập điểm cho ít nhất một câu tự luận' })
  @ValidateNested({ each: true })
  @Type(() => EssayGradeDto)
  grades: EssayGradeDto[];
}

export class GrantExtraAttemptsDto {
  @ApiPropertyOptional({
    example: 1,
    description: 'Số lượt làm thêm (mặc định 1)',
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  extra?: number;
}
