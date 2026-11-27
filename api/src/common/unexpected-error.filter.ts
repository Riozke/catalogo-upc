import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { randomUUID } from 'node:crypto';
import type { Request, Response } from 'express';

// HU-BE-02 Q-5: an unexpected error never reaches the client with its message,
// stack, or SQL. The client gets a generic 500 and an errorId; the full detail
// is logged under the same id so support can find it by id.
@Catch()
export class UnexpectedErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(UnexpectedErrorFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();

    // Deliberate HTTP errors (400, 401, 403, 404, 409...) keep their own shape.
    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      response
        .status(status)
        .json(
          typeof body === 'string'
            ? { statusCode: status, message: body }
            : body,
        );
      return;
    }

    const request = http.getRequest<Request>();
    const errorId = randomUUID();
    this.logger.error(
      `${errorId} ${request.method} ${request.url} - ${describe(exception)}`,
      exception instanceof Error ? exception.stack : undefined,
    );
    response
      .status(500)
      .json({ statusCode: 500, message: 'Unexpected error', errorId });
  }
}

// The text support reads in the log. A database error adds its SQLSTATE code
// and detail; request bodies are never logged (they may hold personal data).
function describe(exception: unknown): string {
  if (!(exception instanceof Error)) {
    return `non-error thrown: ${safeString(exception)}`;
  }
  const driver = (exception as { driverError?: Record<string, unknown> })
    .driverError;
  const extras = ['code', 'detail', 'constraint']
    .filter((key) => typeof driver?.[key] === 'string')
    .map((key) => `${key}=${String(driver?.[key])}`);
  const suffix = extras.length > 0 ? ` [${extras.join(' ')}]` : '';
  return `${exception.name}: ${exception.message}${suffix}`;
}

function safeString(value: unknown): string {
  try {
    return typeof value === 'string' ? value : JSON.stringify(value);
  } catch {
    return Object.prototype.toString.call(value);
  }
}

// One provider for AppModule and for the e2e, so the test exercises the wiring.
export const UNEXPECTED_ERROR_FILTER = {
  provide: APP_FILTER,
  useClass: UnexpectedErrorFilter,
};
