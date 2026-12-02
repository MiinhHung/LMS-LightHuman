import { IsNumber, IsOptional } from 'class-validator';

export class VideoProgressDto {
  @IsNumber()
  watchedSeconds: number;

  @IsNumber()
  lastPositionSeconds: number;

  @IsOptional()
  @IsNumber()
  durationSeconds?: number;
}
