import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { checkoutSchema, confirmSchema, listPaymentsSchema, webhookSchema } from './schemas';

const router = Router();

/**
 * Payments module — Phase 7 (mock gateway checkout).
 *
 * Endpoints:
 *   GET   /api/v1/payments               history (payer; admins: all)
 *   POST  /api/v1/payments/checkout      start a plan purchase
 *   POST  /api/v1/payments/webhook       gateway callback (internal key)
 *   POST  /api/v1/payments/:id/confirm   demo confirm button (payer)
 *   GET   /api/v1/payments/:id/invoice   invoice (payer/admin)
 *   POST  /api/v1/payments/:id/refund    (admin)
 */
router.get('/', requireAuth, validate(listPaymentsSchema, 'query'), controller.list);
router.post('/checkout', requireAuth, validate(checkoutSchema), controller.checkout);
router.post('/webhook', validate(webhookSchema), controller.webhook);
router.post('/:id/confirm', requireAuth, validate(confirmSchema), controller.confirm);
router.get('/:id/invoice', requireAuth, controller.invoice);
router.post('/:id/refund', requireAuth, requireRole('admin'), controller.refund);

export default router;
