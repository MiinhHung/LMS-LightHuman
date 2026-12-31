import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { CurrentUser } from '../../common/decorators/auth.decorators';
import { VideoProgressDto } from './dto/progress.dto';
import { ProgressService } from './progress.service';

@ApiTags('Tiến độ học tập')
@ApiBearerAuth()
@Controller('progress')
export class ProgressController {
  constructor(private readonly progressService: ProgressService) {}

  @Get('my')
  @ApiOperation({ summary: 'Tổng quan tiến độ khóa học của học viên hiện tại' })
  @ApiResponse({ status: 200, description: 'Danh sách khóa học kèm tiến độ %' })
  getMyOverview(@CurrentUser('id') userId: string) {
    return this.progressService.getMyProgressOverview(userId);
  }

  @Post('lessons/:lessonId/video')
  @ApiOperation({ summary: 'Ghi nhận tiến độ xem video (heartbeat mỗi 5s)' })
  @ApiParam({ name: 'lessonId', description: 'ID bài học video' })
  @ApiResponse({
    status: 200,
    description: 'Đã ghi nhận (có anti-cheat limit)',
  })
  recordVideo(
    @Param('lessonId') lessonId: string,
    @Body() dto: VideoProgressDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.progressService.recordVideoProgress(userId, lessonId, dto);
  }

  @Post('lessons/:lessonId/pdf-open')
  @ApiOperation({ summary: 'Đánh dấu mở PDF (bắt đầu đọc)' })
  @ApiParam({ name: 'lessonId', description: 'ID bài học PDF' })
  @ApiResponse({ status: 200, description: 'Đã ghi nhận mở PDF' })
  openPdf(
    @Param('lessonId') lessonId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.progressService.markPdfOpened(userId, lessonId);
  }

  @Post('lessons/:lessonId/confirm')
  @ApiOperation({ summary: 'Xác nhận đã đọc xong PDF (hoàn thành bài học)' })
  @ApiParam({ name: 'lessonId', description: 'ID bài học PDF' })
  @ApiResponse({ status: 200, description: 'Đã xác nhận hoàn thành' })
  confirmPdf(
    @Param('lessonId') lessonId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.progressService.confirmPdfCompleted(userId, lessonId);
  }
}
