import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

/**
 * Central error middleware — every thrown/next-ed error ends up here and
 * is rendered as a consistent API error envelope.
 */
export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const appError = err instanceof AppError ? err : null;
  const status = appError?.status ?? 500;

  if (appError && status >= 500) {
    // Deliberate server-side failure with a known cause (e.g. the AI
    // service is down) — visible, but not an "unhandled" crash.
    logger.warn({ err, method: req.method, path: req.originalUrl }, appError.message);
  } else if (status >= 500) {
    logger.error({ err, method: req.method, path: req.originalUrl }, 'Unhandled server error');
  } else {
    logger.debug({ err, method: req.method, path: req.originalUrl }, 'Request failed');
  }

  res.status(status).json({
    success: false,
    // Never leak internal details (stack traces, SQL) to clients.
    message: status >= 500 && appError === null ? 'Internal server error' : (appError?.message ?? 'Internal server error'),
    ...(appError?.errors ? { errors: appError.errors } : {}),
  });
}
