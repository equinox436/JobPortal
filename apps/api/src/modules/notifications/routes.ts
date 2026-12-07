import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { listNotificationsSchema } from './schemas';

const router = Router();

/**
 * Notifications module — Phase 7 (in-app bell).
 *
 * Endpoints (any signed-in role):
 *   GET   /api/v1/notifications            list + unread badge count
 *   PATCH /api/v1/notifications/:id/read   mark one read
 *   PATCH /api/v1/notifications/read-all   mark everything read
 *
 * Rows are created by the services that cause the events (applications,
 * interviews, company verification, smart job matches, billing).
 */
router.get('/', requireAuth, validate(listNotificationsSchema, 'query'), controller.list);
router.patch('/:id/read', requireAuth, controller.markRead);
router.patch('/read-all', requireAuth, controller.markAllRead);

export default router;
