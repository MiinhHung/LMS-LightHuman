import {
  BadRequestException,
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
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { RoleCode } from '@prisma/client';
import { Request, Response } from 'express';
import * as fs from 'fs';
import { CurrentUser, Public } from '../../common/decorators/auth.decorators';
import { PrismaService } from '../../prisma/prisma.service';
import { MediaService } from './media.service';

@Controller('media')
export class MediaController {
  constructor(
    private readonly mediaService: MediaService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Query('kind') kind: 'video' | 'pdf' | 'submission' = 'pdf',
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    if (!['video', 'pdf', 'submission'].includes(kind)) {
      throw new BadRequestException('Loại upload không hợp lệ');
    }
    if (
      (kind === 'video' || kind === 'pdf') &&
      !roles.includes(RoleCode.ADMIN) &&
      !roles.includes(RoleCode.HR_ADMIN) &&
      !roles.includes(RoleCode.MENTOR)
    ) {
      throw new ForbiddenException(
        'Chỉ Admin/HR/Mentor mới được tải lên bài giảng Video hoặc PDF',
      );
    }
    return this.mediaService.uploadFile(file, kind, userId);
  }

  @Get(':id/signed-url')
  getSignedUrl(
    @Param('id') id: string,
    @CurrentUser('id') userId: string,
    @CurrentUser('roles') roles: RoleCode[],
  ) {
    return this.mediaService.getSignedUrl(id, userId, roles);
  }

  @Public()
  @Get(':id/stream')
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
