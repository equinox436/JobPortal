/**
 * Recommendation controllers (Phase 6). Thin: validate → delegate to the
 * service → render. The service calls the internal AI service through
 * ai-client (503 when it is unavailable).
 */

import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/async-handler';
import type { RankCandidatesQuery, RecommendJobsQuery } from './schemas';
import * as service from './service';

/** GET /api/v1/recommendations/jobs — AI-ranked jobs for the caller. */
export const recommendJobs = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const { topN } = (req.validated?.query ?? { topN: 10 }) as RecommendJobsQuery;
  const { items, profileComplete } = await service.recommendJobsFor(req.user, topN);

  res.json({ success: true, data: { items, profileComplete } });
});

/** GET /api/v1/recommendations/candidates?jobId= — ranked applicants. */
export const rankCandidates = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const { jobId } = (req.validated?.query ?? {}) as RankCandidatesQuery;
  const items = await service.rankApplicants(req.user, jobId);

  res.json({ success: true, data: items });
});
