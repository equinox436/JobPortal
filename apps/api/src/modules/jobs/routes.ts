import { Router } from 'express';
import { optionalAuth, requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { createJobSchema, jobSearchSchema, updateJobSchema } from './schemas';

const router = Router();

/**
 * Jobs module — Phase 4.
 *
 * Endpoints:
 *   GET    /api/v1/jobs              search + filters (title, location,
 *                                    salary, skills, type, workplace…)
 *   GET    /api/v1/jobs/mine         employer's own listings (all statuses)
 *   POST   /api/v1/jobs              create draft (verified company only)
 *   GET    /api/v1/jobs/:id          detail (drafts: owner/admin only)
 *   GET    /api/v1/jobs/:id/match    AI compatibility score (jobseeker)
 *   PATCH  /api/v1/jobs/:id          edit fields/skills (owner)
 *   POST   /api/v1/jobs/:id/publish  draft → published (owner)
 *   POST   /api/v1/jobs/:id/close    published → closed (owner)
 *   DELETE /api/v1/jobs/:id          soft delete (owner)
 *
 * Planned:
 *   POST   /api/v1/jobs/:id/save     (jobseeker saved jobs — Phase 5)
 */
router.get('/', validate(jobSearchSchema, 'query'), controller.search);
router.get('/mine', requireAuth, requireRole('employer'), controller.mine);
router.post('/', requireAuth, requireRole('employer'), validate(createJobSchema), controller.create);
// optionalAuth: public detail, but owners/admins may preview drafts.
router.get('/:id', optionalAuth, controller.detail);
// AI compatibility score for signed-in jobseekers ("your match" card).
router.get('/:id/match', requireAuth, requireRole('jobseeker'), controller.match);
// Admins may moderate listings alongside their owners.
router.patch('/:id', requireAuth, requireRole('employer', 'admin'), validate(updateJobSchema), controller.update);
router.post('/:id/publish', requireAuth, requireRole('employer', 'admin'), controller.publish);
router.post('/:id/close', requireAuth, requireRole('employer', 'admin'), controller.close);
router.delete('/:id', requireAuth, requireRole('employer', 'admin'), controller.remove);

export default router;
