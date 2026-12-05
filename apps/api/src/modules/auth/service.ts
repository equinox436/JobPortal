/**
 * Auth business logic. HTTP concerns (cookies, status codes, envelopes)
 * stay in the controller — this layer only talks to models and utils.
 */

import { randomUUID } from 'node:crypto';
import { UniqueConstraintError } from 'sequelize';
import type { UserDTO } from '@recruit/shared-types';
import { hashSync } from 'bcryptjs';
import { User } from '../../database/models';
import { AppError } from '../../utils/AppError';
import { hashPassword, verifyPassword } from '../../utils/password';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/token';
import type { LoginInput, RegisterInput } from './schemas';

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

/**
 * Refresh-token revocation list.
 *
 * NOTE: in-memory — correct for a single dev/production instance, but lost
 * on restart and not shared across replicas. Before horizontal scaling,
 * move this to a `revoked_tokens` table (or a Redis denylist).
 */
const revokedRefreshTokens = new Set<string>();
const REVOCATION_LIST_MAX = 10_000;

function revoke(jti: string): void {
  if (revokedRefreshTokens.size >= REVOCATION_LIST_MAX) {
    // Bounded memory: oldest entries are dropped (they are expired anyway).
    const oldest = revokedRefreshTokens.values().next().value;
    if (oldest) revokedRefreshTokens.delete(oldest);
  }
  revokedRefreshTokens.add(jti);
}

/**
 * Real bcrypt hash used when an email does not exist, so "unknown email"
 * and "wrong password" take the same time (prevents user enumeration).
 * Generated lazily to keep module import cheap.
 */
let dummyHash: string | null = null;
function getDummyHash(): string {
  dummyHash ??= hashSync('placeholder-password-for-timing', 12);
  return dummyHash;
}

export async function registerUser(input: RegisterInput): Promise<User> {
  const existing = await User.findOne({ where: { email: input.email } });
  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await hashPassword(input.password);

  try {
    return await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    });
  } catch (err) {
    // Race: two registrations with the same email.
    if (err instanceof UniqueConstraintError) {
      throw new AppError('An account with this email already exists', 409);
    }
    throw err;
  }
}

export async function authenticateUser(input: LoginInput): Promise<User> {
  const user = await User.findOne({ where: { email: input.email } });

  if (!user) {
    // Constant-work path — prevents user enumeration via response timing.
    await verifyPassword(input.password, getDummyHash());
    throw new AppError('Invalid email or password', 401);
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401);
  }

  if (user.status === 'suspended') {
    throw new AppError('This account has been suspended', 403);
  }

  return user;
}

/** Signs a fresh access + refresh token pair for an authenticated user. */
export function issueTokens(user: User): SessionTokens {
  return {
    accessToken: signAccessToken(user.id, user.role),
    refreshToken: signRefreshToken(user.id, user.role, randomUUID()),
  };
}

/** Verifies a refresh token and returns the live user it belongs to. */
export async function consumeRefreshToken(token: string): Promise<User> {
  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  if (revokedRefreshTokens.has(payload.jti)) {
    throw new AppError('Refresh token has been revoked', 401);
  }

  const user = await User.findByPk(payload.sub);
  if (!user || user.status === 'suspended') {
    throw new AppError('Account no longer active', 401);
  }

  return user;
}

/** Marks a refresh token as used (logout / rotation). */
export function revokeRefreshToken(token: string): void {
  try {
    const payload = verifyRefreshToken(token);
    revoke(payload.jti);
  } catch {
    // Already invalid — nothing to revoke.
  }
}

/** Public-facing user shape (never includes the password hash). */
export function toUserDTO(user: User): UserDTO {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    status: user.status,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
  };
}
