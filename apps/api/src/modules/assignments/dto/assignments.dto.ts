import {
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateAssignmentDto {
  @IsString()
  @IsNotEmpty({ message: 'Tên bài thực hành không được để trống' })
  title: string;

  @IsString()
  @IsNotEmpty({ message: 'Hướng dẫn bài thực hành không được để trống' })
  instructions: string;

  @IsOptional()
  @IsString()
  evaluationCriteria?: string | null;

  /** ISO date or yyyy-mm-dd; empty or null = no due date */
  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(1)
  maxScore?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedFileTypes?: string[];
}

export class UpdateAssignmentDto {
  @ValidateIf((o) => o.title !== undefined)
  @IsString()
  @IsNotEmpty({ message: 'Tên bài thực hành không được để trống' })
  title?: string;

  @ValidateIf((o) => o.instructions !== undefined)
  @IsString()
  @IsNotEmpty({ message: 'Hướng dẫn bài thực hành không được để trống' })
  instructions?: string;

  @IsOptional()
  @IsString()
  evaluationCriteria?: string | null;

  @IsOptional()
  @IsString()
  dueDate?: string | null;

  @IsOptional()
  @IsNumber()
  @Min(1)
  maxScore?: number;

  @IsOptional()
  @IsBoolean()
  isMandatory?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedFileTypes?: string[];
}
