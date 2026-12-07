import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import { checkoutSchema } from '../payments/schemas';
import * as controller from './controller';

const router = Router();

/**
 * Subscriptions module — Phase 7.
 *
 * Endpoints:
 *   GET   /api/v1/subscriptions/plans    plan catalogue (public)
 *   GET   /api/v1/subscriptions/me       effective plan + job-limit state
 *   POST  /api/v1/subscriptions          purchase/upgrade (→ payment checkout)
 *   POST  /api/v1/subscriptions/cancel   cancel at period end
 *
 * Expiry checks gate employer features: the free plan caps published
 * jobs (see jobs publish); an expired/canceled paid plan falls back to
 * free lazily (no cron — the query filters currentPeriodEnd).
 */
router.get('/plans', controller.plans);
router.get('/me', requireAuth, requireRole('employer'), controller.me);
router.post('/', requireAuth, requireRole('employer'), validate(checkoutSchema), controller.purchase);
router.post('/cancel', requireAuth, requireRole('employer'), controller.cancel);

export default router;
