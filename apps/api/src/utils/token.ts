import jwt from 'jsonwebtoken';
import type { UserRole } from '@recruit/shared-types';
import { config } from '../config';

export interface AccessTokenPayload {
  /** User id (sub). */
  sub: string;
  role: UserRole;
  type: 'access';
}

export interface RefreshTokenPayload {
  sub: string;
  role: UserRole;
  type: 'refresh';
  /** Unique token id — used for refresh-token revocation (Phase 3). */
  jti: string;
}

function sign(payload: object, secret: string, expiresIn: string): string {
  return jwt.sign(payload, secret, { expiresIn } as jwt.SignOptions);
}

export function signAccessToken(userId: string, role: UserRole): string {
  return sign({ sub: userId, role, type: 'access' }, config.jwt.accessSecret, config.jwt.accessExpiresIn);
}

export function signRefreshToken(userId: string, role: UserRole, jti: string): string {
  return sign({ sub: userId, role, type: 'refresh', jti }, config.jwt.refreshSecret, config.jwt.refreshExpiresIn);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const payload = jwt.verify(token, config.jwt.accessSecret) as AccessTokenPayload;
  if (payload.type !== 'access') throw new Error('Wrong token type');
  return payload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const payload = jwt.verify(token, config.jwt.refreshSecret) as RefreshTokenPayload;
  if (payload.type !== 'refresh') throw new Error('Wrong token type');
  return payload;
}
