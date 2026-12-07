/** Payments controllers (Phase 7) — thin: validate → service → render. */

import type { Request, Response } from 'express';
import { config } from '../../config';
import { Payment } from '../../database/models';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/async-handler';
import type { UserRole } from '@recruit/shared-types';
import type { ConfirmInput, ListPaymentsInput, WebhookInput } from './schemas';
import * as service from './service';

interface Viewer {
  id: string;
  role: UserRole;
}

function viewerOf(req: Request): Viewer {
  if (!req.user) throw new AppError('Authentication required', 401);
  return { id: req.user.id, role: req.user.role };
}

/** GET /api/v1/payments — history (payer's own; admins see all). */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const query = (req.validated?.query ?? { page: 1, pageSize: 20 }) as ListPaymentsInput;
  const data = await service.listFor(viewerOf(req), query);
  res.json({ success: true, data });
});

/** POST /api/v1/payments/checkout — start a plan purchase. */
export const checkout = asyncHandler(async (req: Request, res: Response) => {
  const input = (req.validated?.body ?? {}) as { planId: 'free' | 'pro'; method: 'esewa' | 'khalti' };
  const data = await service.checkout(viewerOf(req), input);
  res.json({ success: true, data, message: 'Checkout created' });
});

/**
 * POST /api/v1/payments/webhook — gateway callback. Authenticated by
 * the shared internal API key (the demo stand-in for a signature).
 */
export const webhook = asyncHandler(async (req: Request, res: Response) => {
  const key = req.headers['x-internal-api-key'];
  if (typeof key !== 'string' || key !== config.ai.internalApiKey) {
    throw new AppError('Invalid webhook signature', 401);
  }

  const input = (req.validated?.body ?? {}) as WebhookInput;
  const payment = await service.confirm(input.paymentId, input.status, input.reference ?? null);
  res.json({ success: true, data: { payment } });
});

/**
 * POST /api/v1/payments/:id/confirm — demo gateway stand-in for the
 * UI's "Confirm payment" / "Simulate failure" buttons (payer only).
 */
export const confirm = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const paymentId = String(req.params.id);
  const input = (req.validated?.body ?? {}) as ConfirmInput;

  // Existence secret: outsiders get 404, not 403.
  const payment = await Payment.findByPk(paymentId);
  if (!payment || (payment.userId !== viewer.id && viewer.role !== 'admin')) {
    throw new AppError('Payment not found', 404);
  }

  const data = await service.confirm(paymentId, input.outcome, input.reference ?? null);
  res.json({ success: true, data });
});

/** GET /api/v1/payments/:id/invoice — payer or admin. */
export const invoice = asyncHandler(async (req: Request, res: Response) => {
  const data = await service.invoice(viewerOf(req), String(req.params.id));
  res.json({ success: true, data });
});

/** POST /api/v1/payments/:id/refund — admin only. */
export const refund = asyncHandler(async (req: Request, res: Response) => {
  const data = await service.refund(String(req.params.id));
  res.json({ success: true, data, message: 'Payment refunded' });
});
