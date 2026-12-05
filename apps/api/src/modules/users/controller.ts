/**
 * Users controllers — thin: the current user is identified by the verified
 * access token (req.user set by requireAuth), so no service layer is needed
 * for these two endpoints yet.
 */

import type { Request, Response } from 'express';
import { User } from '../../database/models';
import { asyncHandler } from '../../utils/async-handler';
import { AppError } from '../../utils/AppError';
import { toUserDTO } from '../auth/service';
import type { UpdateMeInput } from './schemas';

async function loadCurrentUser(req: Request): Promise<User> {
  if (!req.user) throw new AppError('Authentication required', 401);
  const user = await User.findByPk(req.user.id);
  if (!user) throw new AppError('Account no longer exists', 401);
  return user;
}

/** GET /api/v1/users/me */
export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await loadCurrentUser(req);
  res.json({ success: true, data: toUserDTO(user) });
});

/** PATCH /api/v1/users/me */
export const updateMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await loadCurrentUser(req);
  const patch = (req.validated?.body ?? {}) as UpdateMeInput;

  if (patch.name !== undefined) user.name = patch.name;
  if (patch.avatarUrl !== undefined) user.avatarUrl = patch.avatarUrl;
  await user.save();

  res.json({ success: true, data: toUserDTO(user) });
});
