import { z } from 'zod';

/** GET /api/v1/recommendations/jobs?topN=10 */
export const recommendJobsQuerySchema = z.object({
  /** How many recommendations to return (the AI service caps at 100). */
  topN: z.coerce.number().int().min(1).max(25).default(10),
});
export type RecommendJobsQuery = z.infer<typeof recommendJobsQuerySchema>;

/** GET /api/v1/recommendations/candidates?jobId=<uuid> */
export const rankCandidatesQuerySchema = z.object({
  jobId: z.string().uuid(),
});
export type RankCandidatesQuery = z.infer<typeof rankCandidatesQuerySchema>;
