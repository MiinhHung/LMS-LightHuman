import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { VideoProgressDto } from './dto/progress.dto';
import { ProgressService } from './progress.service';

@Controller('progress')
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  @Get('my')
  getMyOverview(@CurrentUser('id') userId: string) {
    return this.progressService.getMyProgressOverview(userId);
  }

  @Post('lessons/:lessonId/video')
  recordVideo(
    @Param('lessonId') lessonId: string,
    @Body() dto: VideoProgressDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.progressService.recordVideoProgress(userId, lessonId, dto);
  }

  @Post('lessons/:lessonId/pdf-open')
  openPdf(
    @Param('lessonId') lessonId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.progressService.markPdfOpened(userId, lessonId);
  }

  @Post('lessons/:lessonId/confirm')
  confirmPdf(
    @Param('lessonId') lessonId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.progressService.confirmPdfCompleted(userId, lessonId);
  }
}
