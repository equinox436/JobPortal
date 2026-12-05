import type { Response } from 'express';
import { config } from '../config';

/**
 * Cookie helpers for the JWT flow.
 *
 * - accessToken:  httpOnly cookie, sent with every request (15 min default)
 * - refreshToken: httpOnly cookie, scoped to /api/v1/auth only so it is
 *   never sent to unrelated endpoints (7 days default)
 *
 * SameSite=Lax works locally (localhost:3000 ↔ localhost:4000 are
 * same-site). For cross-site production deployments, switch to
 * SameSite=None + Secure behind HTTPS.
 */

export const ACCESS_COOKIE = 'accessToken';
export const REFRESH_COOKIE = 'refreshToken';
export const REFRESH_COOKIE_PATH = '/api/v1/auth';

const baseOptions = {
  httpOnly: true,
  secure: config.isProduction,
  sameSite: 'lax' as const,
};

/** Converts JWT expiry strings like "15m" / "7d" to milliseconds. */
function maxAgeMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) return 15 * 60 * 1000;
  const units: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };
  return Number(match[1]) * units[match[2]];
}

export function setAuthCookies(res: Response, tokens: { accessToken: string; refreshToken: string }): void {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...baseOptions,
    maxAge: maxAgeMs(config.jwt.accessExpiresIn),
    path: '/',
  });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, {
    ...baseOptions,
    maxAge: maxAgeMs(config.jwt.refreshExpiresIn),
    path: REFRESH_COOKIE_PATH,
  });
}

export function clearAuthCookies(res: Response): void {
  // Options must match setAuthCookies (path especially) to overwrite them.
  res.clearCookie(ACCESS_COOKIE, { ...baseOptions, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...baseOptions, path: REFRESH_COOKIE_PATH });
}
