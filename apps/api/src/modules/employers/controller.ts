/** Employer controllers (Phase 7) — thin: validate → service → render. */

import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/async-handler';
import * as service from './service';

function viewerId(req: Request): string {
  if (!req.user) throw new AppError('Authentication required', 401);
  return req.user.id;
}

/** GET /api/v1/employers/analytics — the caller company's hiring stats. */
export const analytics = asyncHandler(async (req: Request, res: Response) => {
  const data = await service.analytics(viewerId(req));
  res.json({ success: true, data });
});
