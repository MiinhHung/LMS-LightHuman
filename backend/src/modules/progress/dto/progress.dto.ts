import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsOptional, Max } from 'class-validator';
import { MAX_INT } from '../../../common/validation/fields';

export class VideoProgressDto {
  @ApiProperty({
    example: 120,
    description: 'Tổng số giây đã xem (tính lũy kế)',
  })
  @IsNumber()
  @Max(MAX_INT)
  watchedSeconds: number;

  @ApiProperty({ example: 60, description: 'Vị trí cuối cùng đã xem (giây)' })
  @IsNumber()
  @Max(MAX_INT)
  lastPositionSeconds: number;

  @ApiPropertyOptional({
    example: 300,
    description: 'Tổng độ dài video (giây), nếu biết',
  })
  @IsOptional()
  @IsNumber()
  @Max(MAX_INT)
  durationSeconds?: number;
}
