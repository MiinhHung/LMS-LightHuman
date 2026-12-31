import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import type { Request, Response } from 'express';
import * as fs from 'fs';
import { CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { LimitedFileInterceptor } from '../../common/interceptors/limited-file.interceptor';
import { PrismaService } from '../../prisma/prisma.service';
import { parseUploadKind, type UploadKind, uploadLimitMb } from './media.rules';
import { MediaService } from './media.service';
import { UploadGuard } from './upload.guard';

@ApiTags('Tài liệu & Media')
@ApiBearerAuth()
@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('upload')
  @UseGuards(UploadGuard)
  @UseInterceptors(
    LimitedFileInterceptor((req) =>
      uploadLimitMb(parseUploadKind(req.query.kind) ?? 'pdf'),
    ),
  )
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Tải lên video, PDF hoặc file bài nộp' })
  @ApiQuery({
    name: 'kind',
    required: false,
    enum: ['video', 'pdf', 'submission'],
    example: 'pdf',
    description: 'Loại file (video/pdf/submission)',
  })
  @ApiResponse({ status: 201, description: 'File đã tải lên' })
  @ApiResponse({ status: 400, description: 'Loại upload không hợp lệ' })
  @ApiResponse({
    status: 403,
    description: 'Chỉ Admin/HR/Mentor được upload video/PDF',
  })
  @ApiResponse({ status: 413, description: 'Tệp vượt giới hạn dung lượng' })
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Query('kind') kind: UploadKind = 'pdf',
    @CurrentUser('id') userId: string,
  ) {
    return this.mediaService.uploadFile(file, kind, userId);
  }

  @Get(':id/signed-url')
  @ApiOperation({ summary: 'Lấy signed URL để truy cập file (kiểm tra quyền)' })
  @ApiParam({ name: 'id', description: 'ID media asset' })
  @ApiResponse({ status: 200, description: 'Signed URL' })
  @ApiResponse({ status: 403, description: 'Không có quyền truy cập' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy file' })
  getSignedUrl(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    return this.mediaService.getSignedUrl(id, userId, roles);
  }

  @Public()
  @Get(':id/stream')
  @ApiOperation({
    summary: 'Stream file local (dùng HMAC token, không cần JWT)',
  })
  @ApiParam({ name: 'id', description: 'ID media asset' })
  @ApiQuery({ name: 'exp', description: 'Thời gian hết hạn (Unix timestamp)' })
  @ApiQuery({ name: 'sig', description: 'Chữ ký HMAC' })
  @ApiResponse({ status: 200, description: 'File stream' })
  @ApiResponse({ status: 206, description: 'Partial content (range request)' })
  @ApiResponse({ status: 403, description: 'Token hết hạn hoặc không hợp lệ' })
  @ApiResponse({ status: 404, description: 'Không tìm thấy file' })
  @ApiResponse({ status: 416, description: 'Range not satisfiable' })
  async streamLocal(
    @Param('id') id: string,
    @Query('exp') expStr: string,
    @Query('sig') sig: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const exp = Number(expStr);
    if (!this.mediaService.verifyLocalToken(id, exp, sig)) {
      throw new ForbiddenException(
        'Liên kết tải tài liệu đã hết hạn hoặc không hợp lệ',
      );
    }

    const asset = await this.prisma.mediaAsset.findUnique({ where: { id } });
    if (!asset) {
      throw new NotFoundException('Không tìm thấy tệp');
    }

    const filePath = this.mediaService.getLocalFilePath(asset.storagePath);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Tệp không tồn tại trên ổ đĩa');
    }

    const stat = fs.statSync(filePath);
    const range = req.headers.range;

    if (range) {
      // Supports "bytes=start-end", "bytes=start-" and suffix "bytes=-N"; anything else is 416.
      const match = /^bytes=(\d*)-(\d*)$/.exec(range.trim());
      let start = NaN;
      let end = NaN;
      if (match) {
        if (match[1] === '' && match[2] !== '') {
          const suffix = parseInt(match[2], 10);
          start = Math.max(0, stat.size - suffix);
          end = stat.size - 1;
        } else if (match[1] !== '') {
          start = parseInt(match[1], 10);
          end = match[2]
            ? Math.min(parseInt(match[2], 10), stat.size - 1)
            : stat.size - 1;
        }
      }
      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start > end ||
        start >= stat.size
      ) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        res.end();
        return;
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunkSize,
        'Content-Type': asset.mimeType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
    } else {
      res.writeHead(200, {
        'Content-Length': stat.size,
        'Content-Type': asset.mimeType,
        'Content-Disposition': `inline; filename="${encodeURIComponent(asset.originalName)}"`,
      });
      fs.createReadStream(filePath).pipe(res);
    }
  }
}
