/** Notification controllers (Phase 7) — thin: validate → service → render. */

import type { Request, Response } from 'express';
import { AppError } from '../../utils/AppError';
import { asyncHandler } from '../../utils/async-handler';
import type { ListNotificationsInput } from './schemas';
import * as service from './service';

function viewerId(req: Request): string {
  if (!req.user) throw new AppError('Authentication required', 401);
  return req.user.id;
}

/** GET /api/v1/notifications — the caller's notifications. */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const query = (req.validated?.query ?? {}) as ListNotificationsInput;
  const data = await service.listFor(viewerId(req), query);
  const unread = await service.unreadCount(viewerId(req));
  res.json({ success: true, data: { ...data, unread } });
});

/** PATCH /api/v1/notifications/:id/read */
export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const data = await service.markRead(viewerId(req), String(req.params.id));
  res.json({ success: true, data });
});

/** PATCH /api/v1/notifications/read-all */
export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  const updated = await service.markAllRead(viewerId(req));
  res.json({ success: true, data: { updated } });
});
