import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { listCompaniesSchema, listJobsSchema, listUsersSchema, setUserStatusSchema } from './schemas';

const router = Router();

/**
 * Admin module — Phase 7 (dashboard, moderation, analytics).
 *
 * Endpoints (all admin-only):
 *   GET   /api/v1/admin/dashboard            totals, funnel, queue feeds
 *   GET   /api/v1/admin/users               paginated user directory
 *   PATCH /api/v1/admin/users/:id/status     suspend / reactivate
 *   GET   /api/v1/admin/companies           verification queue
 *   GET   /api/v1/admin/jobs                job moderation
 *
 * Company verification itself lives in the companies module
 * (POST /api/v1/companies/:id/verify), as does rejection
 * (PATCH /api/v1/companies/:id { status: 'rejected' }).
 */
router.use(requireAuth, requireRole('admin'));

router.get('/dashboard', controller.dashboard);
router.get('/users', validate(listUsersSchema, 'query'), controller.listUsers);
router.patch('/users/:id/status', validate(setUserStatusSchema), controller.setUserStatus);
router.get('/companies', validate(listCompaniesSchema, 'query'), controller.listCompanies);
router.get('/jobs', validate(listJobsSchema, 'query'), controller.listJobs);

export default router;
