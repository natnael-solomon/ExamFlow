import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { STATUS_CODES } from 'node:http';

interface HttpResponse {
  headersSent: boolean;
  status(code: number): { json(body: unknown): void };
}

interface ErrorEnvelope {
  statusCode: number;
  message: string;
  error: string;
}

interface PrismaLikeError {
  code?: string;
}

function prismaErrorToEnvelope(exception: unknown): ErrorEnvelope | null {
  const code = (exception as PrismaLikeError | null)?.code;
  switch (code) {
    case 'P2002':
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'A record with the same unique value already exists',
        error: 'Conflict',
      };
    case 'P2003':
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'The record is still referenced by another record',
        error: 'Conflict',
      };
    case 'P2025':
      return {
        statusCode: HttpStatus.NOT_FOUND,
        message: 'Resource not found',
        error: 'Not Found',
      };
    default:
      return null;
  }
}

/** Converts every thrown error into the uniform `{ statusCode, message, error }` body from the contracts. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<HttpResponse>();
    if (response.headersSent) {
      return;
    }

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const raw = exception.getResponse();
      let message: string;
      let error = STATUS_CODES[statusCode] ?? 'Error';
      if (typeof raw === 'string') {
        message = raw;
      } else {
        const body = raw as { message?: string | string[]; error?: string };
        message = Array.isArray(body.message)
          ? body.message.join('; ')
          : (body.message ?? exception.message);
        error = body.error ?? error;
      }
      response.status(statusCode).json({ statusCode, message, error } satisfies ErrorEnvelope);
      return;
    }

    const prismaEnvelope = prismaErrorToEnvelope(exception);
    if (prismaEnvelope) {
      response.status(prismaEnvelope.statusCode).json(prismaEnvelope);
      return;
    }

    const stack = exception instanceof Error ? (exception.stack ?? exception.message) : String(exception);
    this.logger.error(stack);
    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
      error: 'Internal Server Error',
    } satisfies ErrorEnvelope);
  }
}

/** Applies the assignment-wide validation and error conventions to a Nest application. */
export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new AllExceptionsFilter());
}
