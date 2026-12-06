/** Application controllers — HTTP layer over ./service (ATS pipeline rules). */

import type { Request, Response } from 'express';
import type { UserRole } from '@recruit/shared-types';
import { asyncHandler } from '../../utils/async-handler';
import { AppError } from '../../utils/AppError';
import * as applicationService from './service';
import type { CreateApplicationInput, ListApplicationsInput, UpdateApplicationStatusInput } from './schemas';

interface Viewer {
  id: string;
  role: UserRole;
}

function viewerOf(req: Request): Viewer {
  if (!req.user) throw new AppError('Authentication required', 401);
  return { id: req.user.id, role: req.user.role };
}

/** POST /api/v1/applications — jobseeker applies to a published job. */
export const create = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.body ?? {}) as CreateApplicationInput;

  const dto = await applicationService.createApplication(viewer.id, input);
  res.status(201).json({ success: true, data: dto, message: 'Application submitted' });
});

/** GET /api/v1/applications/mine — the candidate's own applications. */
export const mine = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.query ?? {}) as ListApplicationsInput;
  res.json({ success: true, data: await applicationService.listMine(viewer.id, input) });
});

/** GET /api/v1/applications — employer: applicants across own jobs (admin: all). */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.query ?? {}) as ListApplicationsInput;
  res.json({ success: true, data: await applicationService.listForEmployer(viewer, input) });
});

/** GET /api/v1/applications/:id — detail (candidate/employer/admin only). */
export const detail = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  res.json({ success: true, data: await applicationService.getDetail(String(req.params.id), viewer) });
});

/** GET /api/v1/applications/:id/history — status audit trail. */
export const history = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  res.json({ success: true, data: await applicationService.getHistory(String(req.params.id), viewer) });
});

/** PATCH /api/v1/applications/:id/status — move along the pipeline. */
export const updateStatus = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.body ?? {}) as UpdateApplicationStatusInput;

  const dto = await applicationService.updateStatus(String(req.params.id), viewer, input.status);
  res.json({ success: true, data: dto, message: `Application marked "${input.status}"` });
});
