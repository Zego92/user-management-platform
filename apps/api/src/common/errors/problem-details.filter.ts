import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import type { Request, Response } from 'express';
import { DomainError, type DomainErrorKind } from './domain-error.js';
import { ValidationFailedException } from './validation-failed.exception.js';

export interface ProblemDetails {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance: string;
  [extension: string]: unknown;
}

const statusByKind: Record<DomainErrorKind, HttpStatus> = {
  invalid: HttpStatus.BAD_REQUEST,
  unauthorized: HttpStatus.UNAUTHORIZED,
  forbidden: HttpStatus.FORBIDDEN,
  'not-found': HttpStatus.NOT_FOUND,
  conflict: HttpStatus.CONFLICT,
  unprocessable: HttpStatus.UNPROCESSABLE_ENTITY,
};

function statusText(status: number): string {
  return STATUS_CODES[status] ?? 'Error';
}

function httpExceptionDetail(exception: HttpException): string | undefined {
  const response = exception.getResponse();
  if (typeof response === 'string') return response;
  const message = (response as { message?: unknown }).message;
  if (typeof message === 'string') return message;
  if (Array.isArray(message)) return message.join('; ');
  return undefined;
}

export function toProblemDetails(
  exception: unknown,
  instance: string,
): ProblemDetails {
  if (exception instanceof DomainError) {
    return {
      type: `/problems/${exception.code}`,
      title: exception.title,
      status: statusByKind[exception.kind],
      detail: exception.message,
      instance,
    };
  }
  if (exception instanceof ValidationFailedException) {
    return {
      type: '/problems/validation-error',
      title: 'Validation failed',
      status: HttpStatus.BAD_REQUEST,
      detail: exception.message,
      instance,
      errors: exception.fieldErrors,
    };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const detail = httpExceptionDetail(exception);
    return {
      type: 'about:blank',
      title: statusText(status),
      status,
      ...(detail === undefined ? {} : { detail }),
      instance,
    };
  }
  return {
    type: 'about:blank',
    title: statusText(HttpStatus.INTERNAL_SERVER_ERROR),
    status: HttpStatus.INTERNAL_SERVER_ERROR,
    detail: 'An unexpected error occurred.',
    instance,
  };
}

@Catch()
export class ProblemDetailsFilter implements ExceptionFilter {
  private readonly logger = new Logger(ProblemDetailsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();
    const problem = toProblemDetails(exception, request.originalUrl);

    if (problem.status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(exception);
    }

    response
      .status(problem.status)
      .type('application/problem+json')
      .json(problem);
  }
}
