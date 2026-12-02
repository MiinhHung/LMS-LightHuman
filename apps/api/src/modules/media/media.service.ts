import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { AuditService } from '../audit/audit.service';
import { getJwtAccessSecret } from '../../common/config/secrets';
import { PrismaService } from '../../prisma/prisma.service';

const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/ogg',
]);

const ALLOWED_DOC_MIMES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

@Injectable()
export class MediaService {
  private supabase: SupabaseClient | null = null;
  private readonly bucket: string;
  private readonly localRoot: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    this.bucket = process.env.SUPABASE_STORAGE_BUCKET || 'lms-media';
    this.localRoot = path.resolve(process.cwd(), 'storage');
    if (url && key) {
      this.supabase = createClient(url, key);
    }
  }

  validateFile(
    file: Express.Multer.File,
    kind: 'video' | 'pdf' | 'submission',
  ) {
    if (!file) {
      throw new BadRequestException('Không có tệp được tải lên');
    }
    const maxVideoBytes =
      (Number(process.env.MAX_VIDEO_SIZE_MB) || 500) * 1024 * 1024;
    const maxPdfBytes =
      (Number(process.env.MAX_PDF_SIZE_MB) || 50) * 1024 * 1024;
    const maxSubBytes =
      (Number(process.env.MAX_SUBMISSION_SIZE_MB) || 25) * 1024 * 1024;

    if (kind === 'video') {
      if (!ALLOWED_VIDEO_MIMES.has(file.mimetype)) {
        throw new BadRequestException(
          'Định dạng video không hợp lệ. Chỉ chấp nhận MP4, WebM, MOV, OGG.',
        );
      }
      if (file.size > maxVideoBytes) {
        throw new BadRequestException(
          `Dung lượng video vượt giới hạn ${process.env.MAX_VIDEO_SIZE_MB || 500}MB`,
        );
      }
    } else if (kind === 'pdf') {
      if (file.mimetype !== 'application/pdf') {
        throw new BadRequestException(
          'Tài liệu bài giảng phải là định dạng PDF.',
        );
      }
      if (file.size > maxPdfBytes) {
        throw new BadRequestException(
          `Dung lượng PDF vượt giới hạn ${process.env.MAX_PDF_SIZE_MB || 50}MB`,
        );
      }
    } else {
      if (!ALLOWED_DOC_MIMES.has(file.mimetype)) {
        throw new BadRequestException(
          'Loại tệp nộp không được phép. Chỉ chấp nhận PDF, Word, Excel, PNG, JPG.',
        );
      }
      if (file.size > maxSubBytes) {
        throw new BadRequestException(
          `Dung lượng tệp nộp vượt giới hạn ${process.env.MAX_SUBMISSION_SIZE_MB || 25}MB`,
        );
      }
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    kind: 'video' | 'pdf' | 'submission',
    userId: string,
  ) {
    this.validateFile(file, kind);

    const ext = path.extname(file.originalname).toLowerCase() || '';
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    const storagePath = `${kind}/${userId}/${safeName}`;

    if (this.supabase) {
      const { error } = await this.supabase.storage
        .from(this.bucket)
        .upload(storagePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });
      if (error) {
        throw new BadRequestException(
          `Lỗi upload lên Supabase Storage: ${error.message}`,
        );
      }
    } else {
      const fullLocalPath = path.join(this.localRoot, storagePath);
      fs.mkdirSync(path.dirname(fullLocalPath), { recursive: true });
      fs.writeFileSync(fullLocalPath, file.buffer);
    }

    const asset = await this.prisma.mediaAsset.create({
      data: {
        originalName: file.originalname,
        storageBucket: this.supabase ? this.bucket : 'local-storage',
        storagePath,
        mimeType: file.mimetype,
        sizeBytes: file.size,
        uploadedById: userId,
      },
    });

    await this.auditService.log({
      actorId: userId,
      action: 'MEDIA_UPLOADED',
      entityType: 'MediaAsset',
      entityId: asset.id,
      metadata: {
        originalName: asset.originalName,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
        storageBucket: asset.storageBucket,
      },
    });

    return asset;
  }

  async getSignedUrl(
    assetId: string,
    userId: string,
    roles: RoleCode[],
  ): Promise<{ url: string; asset: any; expiresInSeconds: number }> {
    const asset = await this.prisma.mediaAsset.findUnique({
      where: { id: assetId },
      include: {
        lessons: {
          include: {
            module: {
              include: { course: true },
            },
          },
        },
        submissions: true,
      },
    });

    if (!asset) {
      throw new NotFoundException('Không tìm thấy tài nguyên media');
    }

    const isPrivileged =
      roles.includes(RoleCode.ADMIN) ||
      roles.includes(RoleCode.HR_ADMIN) ||
      roles.includes(RoleCode.MENTOR);

    if (!isPrivileged) {
      // Learner must either own the submission or be assigned to a course containing this asset (or it's a public/open course/session asset)
      const ownsSubmission = asset.submissions.some((s) => s.userId === userId);
      let hasCourseAccess = false;
      if (asset.lessons.length > 0) {
        const courseIds = asset.lessons.map((l) => l.module.courseId);
        const assignment = await this.prisma.courseAssignment.findFirst({
          where: { userId, courseId: { in: courseIds } },
        });
        const openCourse = asset.lessons.some(
          (l) =>
            !l.module.course.isMandatory &&
            l.module.course.status === 'PUBLISHED',
        );
        hasCourseAccess = Boolean(assignment) || openCourse;
      }

      // Materials of published sessions are visible to all staff; drafts are not.
      const sessionAsset = await this.prisma.trainingSession.findFirst({
        where: {
          status: { not: 'DRAFT' },
          OR: [
            { preMaterialAssetId: assetId },
            { postMaterialAssetId: assetId },
          ],
        },
      });

      if (!ownsSubmission && !hasCourseAccess && !sessionAsset) {
        throw new ForbiddenException(
          'Bạn không có quyền truy cập tài liệu nội bộ này',
        );
      }
    }

    const expiresInSeconds = 3600;
    if (this.supabase && asset.storageBucket !== 'local-storage') {
      const { data, error } = await this.supabase.storage
        .from(asset.storageBucket)
        .createSignedUrl(asset.storagePath, expiresInSeconds);
      if (error || !data?.signedUrl) {
        throw new BadRequestException(
          `Không thể tạo Signed URL: ${error?.message || 'Unknown'}`,
        );
      }
      return { url: data.signedUrl, asset, expiresInSeconds };
    }

    // Local signed token fallback for development without Supabase keys
    const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
    const sig = this.signLocalToken(asset.id, exp);
    const apiBase =
      process.env.API_PUBLIC_URL ||
      `http://localhost:${process.env.API_PORT || 4000}/api`;
    return {
      url: `${apiBase}/media/${asset.id}/stream?exp=${exp}&sig=${sig}`,
      asset,
      expiresInSeconds,
    };
  }

  signLocalToken(assetId: string, exp: number) {
    const secret = getJwtAccessSecret();
    return crypto
      .createHmac('sha256', secret)
      .update(`${assetId}:${exp}`)
      .digest('hex');
  }

  verifyLocalToken(assetId: string, exp: number, sig: string) {
    if (!exp || !sig || Math.floor(Date.now() / 1000) > exp) {
      return false;
    }
    const expected = Buffer.from(this.signLocalToken(assetId, exp));
    const given = Buffer.from(String(sig));
    // timingSafeEqual throws on length mismatch, which would surface as a 500.
    if (given.length !== expected.length) return false;
    return crypto.timingSafeEqual(expected, given);
  }

  getLocalFilePath(storagePath: string) {
    const resolved = path.resolve(this.localRoot, storagePath);
    if (!resolved.startsWith(this.localRoot + path.sep)) {
      throw new ForbiddenException('Đường dẫn tệp không hợp lệ');
    }
    return resolved;
  }
}
