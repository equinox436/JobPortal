import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { updateMeSchema } from './schemas';

const router = Router();

/**
 * Users module — Phase 3.
 *
 * Endpoints:
 *   GET   /api/v1/users/me
 *   PATCH /api/v1/users/me
 *   DELETE /api/v1/users/me          (soft delete — planned)
 */
router.get('/me', requireAuth, controller.me);
router.patch('/me', requireAuth, validate(updateMeSchema), controller.updateMe);

export default router;
