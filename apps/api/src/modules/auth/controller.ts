/**
 * Auth controllers — HTTP layer only: validated input in, cookies and
 * JSON envelope out. Business logic lives in ./service.
 */

import type { Request, Response } from 'express';
import { User } from '../../database/models';
import { asyncHandler } from '../../utils/async-handler';
import { clearAuthCookies, setAuthCookies } from '../../utils/cookies';
import { AppError } from '../../utils/AppError';
import * as authService from './service';
import type { LoginInput, RegisterInput } from './schemas';

function validatedBody<T>(req: Request): T {
  const body = req.validated?.body;
  if (!body) throw new AppError('Missing validated request body', 500);
  return body as T;
}

/** POST /api/v1/auth/register */
export const register = asyncHandler(async (req: Request, res: Response) => {
  const input = validatedBody<RegisterInput>(req);

  const user = await authService.registerUser(input);
  setAuthCookies(res, authService.issueTokens(user));

  res.status(201).json({
    success: true,
    data: authService.toUserDTO(user),
    message: 'Account created successfully',
  });
});

/** POST /api/v1/auth/login */
export const login = asyncHandler(async (req: Request, res: Response) => {
  const input = validatedBody<LoginInput>(req);

  const user = await authService.authenticateUser(input);
  setAuthCookies(res, authService.issueTokens(user));

  res.json({ success: true, data: authService.toUserDTO(user) });
});

/** POST /api/v1/auth/refresh — rotates the token pair. */
export const refresh = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken as string | undefined;
  if (!token) {
    throw new AppError('Refresh token missing', 401);
  }

  const user = await authService.consumeRefreshToken(token);
  // Rotation: the presented token is marked used and a new pair is issued.
  authService.revokeRefreshToken(token);
  setAuthCookies(res, authService.issueTokens(user));

  res.json({ success: true, data: authService.toUserDTO(user) });
});

/** POST /api/v1/auth/logout */
export const logout = asyncHandler(async (req: Request, res: Response) => {
  const token = req.cookies?.refreshToken as string | undefined;
  if (token) {
    authService.revokeRefreshToken(token); // server-side revocation
  }

  clearAuthCookies(res);
  res.json({ success: true, data: null, message: 'Logged out' });
});

/** GET /api/v1/auth/me */
export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const user = await User.findByPk(req.user.id);
  if (!user) throw new AppError('Account no longer exists', 401);

  res.json({ success: true, data: authService.toUserDTO(user) });
});
