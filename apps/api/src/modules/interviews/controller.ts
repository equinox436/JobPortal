/** Interview controllers — HTTP layer over ./service (scheduling + feedback). */

import type { Request, Response } from 'express';
import type { UserRole } from '@recruit/shared-types';
import { asyncHandler } from '../../utils/async-handler';
import { AppError } from '../../utils/AppError';
import * as interviewService from './service';
import type { InterviewFeedbackInput, ListInterviewsInput, ScheduleInterviewInput, UpdateInterviewInput } from './schemas';

interface Viewer {
  id: string;
  role: UserRole;
}

function viewerOf(req: Request): Viewer {
  if (!req.user) throw new AppError('Authentication required', 401);
  return { id: req.user.id, role: req.user.role };
}

/** GET /api/v1/interviews — role-scoped list (candidate/employer/admin). */
export const list = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.query ?? {}) as ListInterviewsInput;
  res.json({ success: true, data: await interviewService.list(viewer, input) });
});

/** POST /api/v1/interviews — schedule a round (from shortlisted). */
export const schedule = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.body ?? {}) as ScheduleInterviewInput;
  const dto = await interviewService.schedule(viewer, input);
  res.status(201).json({ success: true, data: dto, message: 'Interview scheduled' });
});

/** PATCH /api/v1/interviews/:id — reschedule or cancel (owner employer/admin). */
export const update = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.body ?? {}) as UpdateInterviewInput;
  const dto = await interviewService.update(String(req.params.id), viewer, input);
  res.json({ success: true, data: dto, message: 'Interview updated' });
});

/** POST /api/v1/interviews/:id/feedback — record outcome, complete the round. */
export const feedback = asyncHandler(async (req: Request, res: Response) => {
  const viewer = viewerOf(req);
  const input = (req.validated?.body ?? {}) as InterviewFeedbackInput;
  const dto = await interviewService.feedback(String(req.params.id), viewer, input);
  res.json({ success: true, data: dto, message: 'Interview feedback recorded' });
});
