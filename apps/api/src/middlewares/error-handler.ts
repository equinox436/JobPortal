import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

/** Safe, non-leaky messages for framework-generated 4xx errors. */
const GENERIC_CLIENT_MESSAGES: Record<number, string> = {
  400: 'Bad request',
  413: 'Payload too large',
  415: 'Unsupported media type',
};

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
  // Framework errors (body-parser 413/400, etc.) carry their own status —
  // honor it so oversized/malformed payloads don't surface as 500s.
  const rawStatus = (err as { status?: unknown; statusCode?: unknown } | null)?.status
    ?? (err as { statusCode?: unknown } | null)?.statusCode;
  const status = appError?.status ?? (typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500);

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
    // Never leak internal details (stack traces, SQL) to clients:
    // AppErrors carry deliberate messages; framework errors get a safe
    // generic phrase for their status.
    message: appError
      ? appError.message
      : status >= 500
        ? 'Internal server error'
        : GENERIC_CLIENT_MESSAGES[status] ?? 'Bad request',
    ...(appError?.errors ? { errors: appError.errors } : {}),
  });
}
