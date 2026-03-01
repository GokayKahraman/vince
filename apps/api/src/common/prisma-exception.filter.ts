import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  HttpException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';

const DB_UNREACHABLE_CODES = ['ECONNREFUSED', 'P1001', 'P1002', 'P1017'];

@Catch()
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<Response>();

    const code =
      typeof (exception as { code?: string })?.code === 'string'
        ? (exception as { code: string }).code
        : '';
    const isPrismaDbUnreachable =
      exception?.constructor?.name === 'PrismaClientKnownRequestError' &&
      DB_UNREACHABLE_CODES.includes(code);

    if (isPrismaDbUnreachable) {
      this.logger.warn('Database unreachable: ' + (exception as Error)?.message);
      res.status(HttpStatus.SERVICE_UNAVAILABLE).json({
        statusCode: HttpStatus.SERVICE_UNAVAILABLE,
        message:
          'Database unavailable. Start PostgreSQL and set DATABASE_URL in apps/api/.env',
        error: 'Service Unavailable',
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      res.status(status).json(
        typeof body === 'object' ? body : { message: body },
      );
      return;
    }

    const message = (exception as Error)?.message ?? 'Internal server error';
    this.logger.error(message, (exception as Error)?.stack);
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      error: 'Internal Server Error',
    });
  }
}
