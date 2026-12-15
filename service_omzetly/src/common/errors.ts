import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { logger } from './logger';

export type ErrorCode =
  | 'BAD_REQUEST'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'UNPROCESSABLE'
  | 'RATE_LIMITED'
  | 'DATABASE_ERROR'
  | 'INTERNAL_ERROR';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
    Error.captureStackTrace(this, this.constructor);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(400, 'BAD_REQUEST', message, details);
  }
}

export class ValidationError extends AppError {
  constructor(details: unknown, message = 'Validation failed') {
    super(422, 'VALIDATION_ERROR', message, details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(401, 'UNAUTHORIZED', message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action') {
    super(403, 'FORBIDDEN', message);
  }
}

export class NotFoundError extends AppError {
  constructor(resource = 'Resource') {
    super(404, 'NOT_FOUND', `${resource} not found`);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'Resource already exists', details?: unknown) {
    super(409, 'CONFLICT', message, details);
  }
}

export class UnprocessableError extends AppError {
  constructor(message: string, details?: unknown) {
    super(422, 'UNPROCESSABLE', message, details);
  }
}

interface PgLikeError {
  code?: string;
  message?: string;
  detail?: string;
  constraint?: string;
}

/** Translate common PostgreSQL errors into stable API errors (no internal leakage). */
export function translateDatabaseError(error: unknown): AppError {
  const pgError = error as PgLikeError;
  switch (pgError.code) {
    case '23505':
      return new ConflictError('A record with the same unique value already exists', {
        constraint: pgError.constraint,
      });
    case '23503':
      return new UnprocessableError('Referenced record does not exist', {
        constraint: pgError.constraint,
      });
    case '23514':
      if (pgError.message?.includes('Insufficient stock')) {
        return new UnprocessableError(pgError.message);
      }
      return new UnprocessableError('Value violates a database rule', {
        constraint: pgError.constraint,
      });
    case '23502':
      return new UnprocessableError('Value violates a database rule', {
        constraint: pgError.constraint,
      });
    case '22P02':
      return new BadRequestError('Invalid UUID or numeric value');
    case '25P02':
      return new AppError(500, 'DATABASE_ERROR', 'Database transaction aborted');
    default:
      return new AppError(500, 'DATABASE_ERROR', pgError.message || 'Database operation failed', {
        pgCode: pgError.code,
        constraint: pgError.constraint,
        detail: pgError.detail,
      });
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError;
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  const requestId = (req as typeof req & { id?: string }).id ?? 'unknown';
  if (req.txState === 'open') req.txState = 'rollback';

  if (isAppError(error)) {
    res.status(error.status).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
      requestId,
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(422).json({
      success: false,
      error: { code: 'VALIDATION_ERROR', message: 'Validation failed', details: error.flatten() },
      requestId,
    });
    return;
  }

  const translated = translateDatabaseError(error);
  logger.error({ err: error, requestId }, 'Request failed');

  res.status(translated.status).json({
    success: false,
    error: {
      code: translated.code,
      message: translated.message,
      ...(translated.details ? { details: translated.details } : {}),
    },
    requestId,
  });
};
