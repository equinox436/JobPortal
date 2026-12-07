/** Subscriptions controllers (Phase 7) — thin: validate → service → render. */

import type { Request, Response } from 'express';
import type { UserRole } from '@recruit/shared-types';
import { Company } from '../../database/models';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/async-handler';
import * as paymentService from '../payments/service';
import type { CheckoutInput } from '../payments/schemas';
import * as service from './service';

interface Viewer {
  id: string;
  role: UserRole;
}

function viewerOf(req: Request): Viewer {
  if (!req.user) throw new AppError('Authentication required', 401);
  return { id: req.user.id, role: req.user.role };
}

async function ownCompany(viewer: Viewer): Promise<Company> {
  const company = await Company.findOne({ where: { createdBy: viewer.id } });
  if (!company) throw new AppError('Company not found', 404);
  return company;
}

/** GET /api/v1/subscriptions/plans — static catalogue (public). */
export const plans = asyncHandler(async (_req: Request, res: Response) => {
  res.json({ success: true, data: service.plans() });
});

/** GET /api/v1/subscriptions/me — the caller's effective plan state. */
export const me = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const company = await Company.findOne({ where: { createdBy: viewer.id } });
  const data = await service.stateFor(company?.id ?? null);
  res.json({ success: true, data });
});

/** POST /api/v1/subscriptions — start a plan purchase (→ checkout). */
export const purchase = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.body ?? {}) as CheckoutInput;
  const data = await paymentService.checkout(viewer, input);
  res.json({ success: true, data, message: 'Checkout created' });
});

/** POST /api/v1/subscriptions/cancel — cancels at period end. */
export const cancel = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const company = await ownCompany(viewer);
  const data = await service.cancel(company.id);
  res.json({ success: true, data, message: 'Subscription will cancel at the period end' });
});
