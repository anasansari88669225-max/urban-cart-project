import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError.js';
import { ApiError } from '../utils/api.js';

export function notFoundHandler(req: Request, res: Response): void {
  const body: ApiError = {
    success: false,
    error: { code: 'NOT_FOUND', message: `No route matches ${req.method} ${req.path}` },
  };
  res.status(404).json(body);
}

interface PgLikeError {
  code?: string;
  constraint?: string;
  message?: string;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) return;

  if (err instanceof AppError) {
    const body: ApiError = {
      success: false,
      error: { code: err.code, message: err.message, details: err.details },
    };
    res.status(err.httpStatus).json(body);
    return;
  }

  // Malformed JSON bodies from body-parser.
  const anyErr = err as { type?: string; statusCode?: number; status?: number; expose?: boolean };
  if (anyErr?.type === 'entity.parse.failed' || (anyErr?.statusCode === 400 && anyErr?.expose)) {
    const body: ApiError = {
      success: false,
      error: { code: 'BAD_REQUEST', message: 'The request body could not be parsed as JSON.' },
    };
    res.status(400).json(body);
    return;
  }

  const pgErr = err as PgLikeError;
  if (pgErr?.code === '23505') {
    const body: ApiError = {
      success: false,
      error: { code: 'DUPLICATE', message: 'That record already exists.' },
    };
    res.status(409).json(body);
    return;
  }
  if (pgErr?.code === '23503') {
    const body: ApiError = {
      success: false,
      error: { code: 'INVALID_REFERENCE', message: 'A referenced record does not exist.' },
    };
    res.status(400).json(body);
    return;
  }
  if (pgErr?.code === '22P02' || pgErr?.code === '22003' || pgErr?.code === '23514') {
    const body: ApiError = {
      success: false,
      error: { code: 'BAD_REQUEST', message: 'One of the submitted values is invalid.' },
    };
    res.status(400).json(body);
    return;
  }

  if (typeof anyErr?.status === 'number' && anyErr.status >= 400 && anyErr.status < 500) {
    const body: ApiError = {
      success: false,
      error: { code: 'REQUEST_ERROR', message: 'The request could not be processed.' },
    };
    res.status(anyErr.status).json(body);
    return;
  }

  // Unexpected error: log server-side (no secrets), return a safe message.
  console.error('[error]', err);
  const body: ApiError = {
    success: false,
    error: { code: 'INTERNAL', message: 'Something went wrong on our side. Please try again.' },
  };
  res.status(500).json(body);
}
