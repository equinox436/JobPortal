import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@recruit/shared-types';
import { AppError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/token';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by requireAuth after a valid access token is verified. */
    user?: { id: string; role: UserRole };
  }
}

/** Extracts the access token from the httpOnly cookie or Authorization header. */
function extractToken(req: Request): string | null {
  const cookieToken = req.cookies?.accessToken;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) return cookieToken;

  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice('Bearer '.length);

  return null;
}

/** Requires a valid JWT access token (cookie or Bearer). */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (!token) {
    next(new AppError('Authentication required', 401));
    return;
  }

  try {
    const payload = verifyAccessToken(token);
    req.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new AppError('Invalid or expired access token', 401));
  }
}

/** Requires an authenticated user holding one of the given roles. */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError('Forbidden: insufficient permissions', 403));
      return;
    }
    next();
  };
}

/**
 * Attaches req.user when a valid token is present, but never rejects —
 * for endpoints with both public and personalized views (e.g. a job
 * detail page that owners can also see in draft state).
 */
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractToken(req);
  if (token) {
    try {
      const payload = verifyAccessToken(token);
      req.user = { id: payload.sub, role: payload.role };
    } catch {
      // Invalid/expired token → stay anonymous (public access still allowed).
    }
  }
  next();
}
