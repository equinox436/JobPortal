import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { AppError } from '../utils/AppError';

type RequestPart = 'body' | 'query' | 'params';

declare module 'express-serve-static-core' {
  interface Request {
    /** Parsed+validated request data. Note: Express 5 makes req.query read-only,
     *  so validated query/params live here instead of being reassigned. */
    validated?: Partial<Record<RequestPart, unknown>>;
  }
}

/**
 * Zod validation middleware:
 *
 *   router.post('/jobs', validate(JobCreateSchema), handler);
 *   // handler reads req.validated?.body as the parsed, typed value
 */
export function validate(schema: ZodType, part: RequestPart = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[part]);

    if (!result.success) {
      next(
        new AppError(
          'Validation failed',
          400,
          result.error.issues.map((issue) => ({
            field: issue.path.join('.') || undefined,
            message: issue.message,
          })),
        ),
      );
      return;
    }

    req.validated = { ...req.validated, [part]: result.data };
    next();
  };
}
