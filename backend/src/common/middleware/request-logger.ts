import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import type { AuthenticatedUser } from '../decorators/auth.decorators';
import { describeRequest } from '../request-log';

const logger = new Logger('HTTP');

/**
 * Writes one line per request once it is over. A middleware rather than an interceptor, so
 * that requests refused by a guard, the body parser or the router are logged too.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
  const startedAt = performance.now();
  res.once('close', () => {
    const line = describeRequest({
      method: req.method,
      url: req.originalUrl,
      status: res.writableFinished ? res.statusCode : null,
      ms: performance.now() - startedAt,
      userId: (req.user as AuthenticatedUser | undefined)?.id,
    });
    if (line) logger[line.level](line.text);
  });
  next();
}
