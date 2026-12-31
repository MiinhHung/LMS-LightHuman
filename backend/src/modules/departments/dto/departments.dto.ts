import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, ValidateIf } from 'class-validator';
import { IsFilled, isProvided } from '../../../common/validation/fields';

export class CreateDepartmentDto {
  @ApiProperty({ example: 'HR', description: 'Mã phòng ban (duy nhất)' })
  @IsString()
  @IsFilled('Mã phòng ban')
  code: string;

  @ApiProperty({ example: 'Nhân sự', description: 'Tên phòng ban' })
  @IsString()
  @IsFilled('Tên phòng ban')
  name: string;

  @ApiPropertyOptional({
    example: 'Phòng quản lý nhân sự và tuyển dụng',
    description: 'Mô tả phòng ban',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateDepartmentDto {
  @ApiPropertyOptional({
    example: 'Phòng Nhân sự',
    description: 'Tên phòng ban mới',
  })
  @ValidateIf(isProvided('name'))
  @IsString()
  @IsFilled('Tên phòng ban')
  name?: string;

  @ApiPropertyOptional({
    example: 'Phòng quản lý nhân sự, tuyển dụng và đào tạo',
    description: 'Mô tả mới',
  })
  @IsOptional()
  @IsString()
  description?: string;
}
