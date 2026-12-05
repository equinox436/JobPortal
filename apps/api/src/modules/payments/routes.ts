import { Router } from 'express';

const router = Router();

/**
 * Payments module — Phase 7 (after core platform is stable).
 *
 * Planned endpoints:
 *   GET  /api/v1/payments                    payment history
 *   POST /api/v1/payments/checkout           create payment (eSewa/Khalti)
 *   POST /api/v1/payments/webhook            gateway callback — verify
 *                                            signature, idempotent, in a
 *                                            database transaction
 *   GET  /api/v1/payments/:id/invoice
 *   POST /api/v1/payments/:id/refund
 *
 * Never store card details; verify every gateway callback server-side.
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'payments module not implemented yet (Phase 7)' });
});

export default router;
