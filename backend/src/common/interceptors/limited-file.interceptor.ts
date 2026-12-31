import {
  CallHandler,
  ExecutionContext,
  NestInterceptor,
  PayloadTooLargeException,
  Type,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';

/**
 * `FileInterceptor('file')` that stops storing a file as soon as it passes `maxMb`. Files are
 * held in memory, so checking the size afterwards would let one huge upload exhaust it.
 */
export function LimitedFileInterceptor(
  maxMb: (req: Request) => number,
): Type<NestInterceptor> {
  const Base = FileInterceptor('file', {
    limits: (req: Request) => ({
      fileSize: maxMb(req) * 1024 * 1024,
      files: 1,
    }),
  });

  return class extends Base {
    async intercept(context: ExecutionContext, next: CallHandler) {
      try {
        return await super.intercept(context, next);
      } catch (error) {
        if (!(error instanceof PayloadTooLargeException)) throw error;
        const req = context.switchToHttp().getRequest<Request>();
        throw new PayloadTooLargeException(`Tệp vượt giới hạn ${maxMb(req)}MB`);
      }
    }
  };
}
