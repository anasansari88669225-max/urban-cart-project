import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { AppError } from '../utils/AppError.js';

export type ValidationSource = 'body' | 'query' | 'params';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      validated?: {
        body?: unknown;
        query?: unknown;
        params?: unknown;
      };
    }
  }
}

/**
 * Validate and parse a request source with a zod schema. Parsed (and coerced)
 * values are stored on req.validated[source] so handlers work with clean,
 * typed data instead of raw strings.
 */
export function validate<T extends z.ZodType>(schema: T, source: ValidationSource) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      }));
      return next(AppError.badRequest('Validation failed. Please check the submitted data.', details));
    }
    req.validated = { ...req.validated, [source]: result.data };
    next();
  };
}
