import { ArgumentsHost, Catch, HttpException, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { databaseProblem } from '../database-problem';

/**
 * The safety net behind the DTOs and the service checks: a row deleted meanwhile, or two
 * requests creating the same thing, is answered in Vietnamese instead of as a server error.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class DatabaseExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger('Database');

  catch(error: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const problem = databaseProblem(error.code);
    if (!problem) return super.catch(error, host);
    // meta names the field or constraint, never the value sent
    this.logger.warn(`${error.code} ${JSON.stringify(error.meta ?? {})}`);
    super.catch(new HttpException(problem.message, problem.status), host);
  }
}
