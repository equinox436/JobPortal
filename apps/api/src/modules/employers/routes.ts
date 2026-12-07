import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import * as controller from './controller';

const router = Router();

/**
 * Employers module — Phase 4 planned (team invitations, company
 * shortcuts); Phase 7 added analytics:
 *
 *   GET /api/v1/employers/analytics   hiring stats for the own company
 *
 * Planned (not yet implemented):
 *   GET   /api/v1/employers/me
 *   GET   /api/v1/employers/companies
 *   POST  /api/v1/employers/invitations
 *   POST  /api/v1/employers/invitations/accept
 */
router.get('/analytics', requireAuth, requireRole('employer'), controller.analytics);

export default router;
