import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, ValidateNested } from 'class-validator';

export class SettingItemDto {
  @ApiProperty({
    example: 'QUIZ_MAX_ATTEMPTS',
    description: 'Key cài đặt (xem DEFAULT_SYSTEM_SETTINGS)',
  })
  @IsString()
  key: string;

  @ApiProperty({ example: '3', description: 'Giá trị (luôn lưu dạng string)' })
  @IsString()
  value: string;

  @ApiPropertyOptional({
    example: 'Số lần làm quiz tối đa',
    description: 'Mô tả cài đặt',
  })
  @IsOptional()
  @IsString()
  description?: string;
}

export class UpdateSettingsDto {
  @ApiProperty({
    type: [SettingItemDto],
    description: 'Danh sách cài đặt cần cập nhật',
  })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SettingItemDto)
  items: SettingItemDto[];
}
