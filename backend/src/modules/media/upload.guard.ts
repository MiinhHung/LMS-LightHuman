import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedUser } from '../../common/decorators/auth.decorators';
import { canUpload, parseUploadKind } from './media.rules';

/** Refuses an upload before its body is read: guards run ahead of the file interceptor. */
@Injectable()
export class UploadGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const kind = parseUploadKind(request.query.kind);
    if (!kind) throw new BadRequestException('Loại upload không hợp lệ');

    const { roles } = request.user as AuthenticatedUser;
    if (!canUpload(kind, roles)) {
      throw new ForbiddenException(
        'Chỉ Admin/HR/Mentor mới được tải lên bài giảng Video hoặc PDF',
      );
    }
    return true;
  }
}
