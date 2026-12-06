import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { createApplicationSchema, listApplicationsSchema, updateApplicationStatusSchema } from './schemas';

const router = Router();

/**
 * Applications module — Phase 5 (ATS pipeline).
 *
 * Endpoints:
 *   POST   /api/v1/applications               submit application (resume optional)
 *   GET    /api/v1/applications/mine          jobseeker's own applications
 *   GET    /api/v1/applications               employer: applicants (jobId/status filters)
 *   GET    /api/v1/applications/:id           detail (candidate/employer/admin)
 *   GET    /api/v1/applications/:id/history   status audit trail
 *   PATCH  /api/v1/applications/:id/status    transition (validated against
 *                                             APPLICATION_STATUS_TRANSITIONS)
 *
 * Visibility: candidates see their own applications; employers see
 * applicants of their own company's jobs; admins see everything.
 * Non-privileged viewers get 404 (existence is secret).
 */
router.get('/mine', requireAuth, requireRole('jobseeker'), validate(listApplicationsSchema, 'query'), controller.mine);
router.get('/', requireAuth, requireRole('employer', 'admin'), validate(listApplicationsSchema, 'query'), controller.list);
router.post('/', requireAuth, requireRole('jobseeker'), validate(createApplicationSchema), controller.create);
router.get('/:id', requireAuth, controller.detail);
router.get('/:id/history', requireAuth, controller.history);
router.patch('/:id/status', requireAuth, requireRole('employer', 'admin'), validate(updateApplicationStatusSchema), controller.updateStatus);

export default router;
