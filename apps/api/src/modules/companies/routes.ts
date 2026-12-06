import { Router } from 'express';
import { optionalAuth, requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { createCompanySchema, listCompaniesSchema, updateCompanySchema } from './schemas';

const router = Router();

/**
 * Companies module — Phase 4.
 *
 * Endpoints:
 *   POST  /api/v1/companies              (employer role; starts `pending`)
 *   GET   /api/v1/companies              public directory (active only)
 *   GET   /api/v1/companies/mine         caller's own company or null
 *   GET   /api/v1/companies/:id          (pending visible to owner/admin)
 *   PATCH /api/v1/companies/:id          owner; status changes = admin only
 *   POST  /api/v1/companies/:id/verify   (admin moderation)
 *
 * Planned:
 *   GET   /api/v1/companies/:id/members
 *   POST  /api/v1/companies/:id/members
 */
router.get('/', validate(listCompaniesSchema, 'query'), controller.list);
router.get('/mine', requireAuth, controller.mine);
router.post('/', requireAuth, requireRole('employer'), validate(createCompanySchema), controller.create);
// optionalAuth: public detail, but owners/admins may see pending/rejected rows.
router.get('/:id', optionalAuth, controller.detail);
router.patch('/:id', requireAuth, validate(updateCompanySchema), controller.update);
router.post('/:id/verify', requireAuth, requireRole('admin'), controller.verify);

export default router;
