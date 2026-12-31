import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { AuthenticatedUser } from '../decorators/auth.decorators';
import { RateStore, takeRateSlot } from '../rate-limit';

/** Far above real use: a page loads about 5 requests, a playing video sends 12 a minute. */
const MAX_REQUESTS = 300;
const WINDOW_MS = 60 * 1000;

const requests: RateStore = new Map();

/**
 * Caps how fast one account can call the API. Counted per account rather than per IP because
 * a whole office shares one address. Must run after JwtAuthGuard, which sets `request.user`;
 * public routes have no user, and login and sign-up carry their own limits.
 */
@Injectable()
export class RateLimitGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const http = context.switchToHttp();
    const user = http.getRequest<Request>().user as
      AuthenticatedUser | undefined;
    if (!user) return true;

    const wait = takeRateSlot(
      requests,
      user.id,
      Date.now(),
      MAX_REQUESTS,
      WINDOW_MS,
    );
    if (wait === null) return true;

    http.getResponse<Response>().setHeader('Retry-After', wait);
    throw new HttpException(
      `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${wait} giây.`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
