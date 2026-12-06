/**
 * Integration-test helpers: test database bootstrap + cookie parsing.
 *
 * Requires a running PostgreSQL (docker compose up -d postgres from the
 * repo root). The database `recruitment_platform_test` is created
 * automatically; its schema is rebuilt from the Sequelize models.
 */

import { Client } from 'pg';
import { sequelize } from '../../src/database/connection';

function testDatabaseName(): string {
  return new URL(process.env.DATABASE_URL as string).pathname.replace(/^\//, '');
}

function adminConnectionString(): string {
  const url = new URL(process.env.DATABASE_URL as string);
  url.pathname = '/postgres';
  return url.toString();
}

/** Creates the test database if it does not exist yet. */
async function ensureTestDatabase(): Promise<void> {
  const client = new Client({ connectionString: adminConnectionString() });
  await client.connect();
  try {
    await client.query(`CREATE DATABASE "${testDatabaseName()}"`);
  } catch (err) {
    // 42P04 = duplicate_database — already there, which is fine.
    if ((err as { code?: string }).code !== '42P04') throw err;
  } finally {
    await client.end();
  }
}

/** Connects and rebuilds a clean schema from the models. */
export async function setupTestDatabase(): Promise<void> {
  await ensureTestDatabase();
  try {
    await sequelize.authenticate();
  } catch (err) {
    throw new Error(
      'API integration tests require PostgreSQL.\n' +
        'Start it from the repository root:  docker compose up -d postgres\n' +
        `Original error: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  await sequelize.sync({ force: true });
}

export async function teardownTestDatabase(): Promise<void> {
  await sequelize.close();
}

/**
 * Hard-deletes all users between tests (paranoid soft-delete is bypassed).
 * CASCADE is required: sync() creates FKs from companies/profiles to users,
 * which would otherwise block the TRUNCATE. Skills (reference data) are
 * untouched — nothing referencing them is in the cascade chain.
 */
export async function resetUsers(): Promise<void> {
  await sequelize.query('TRUNCATE TABLE users CASCADE');
}

/** Hard-deletes every Phase 4 table (users → companies → jobs → junctions). */
export async function resetDatabase(): Promise<void> {
  await sequelize.query('TRUNCATE TABLE users CASCADE');
}

/** Reads the Set-Cookie headers of an HTTP response (always an array at runtime). */
export function setCookiesOf(headers: unknown): string[] {
  const raw = (headers as Record<string, unknown>)['set-cookie'];
  if (raw == null) return [];
  return Array.isArray(raw) ? (raw as string[]) : [String(raw)];
}

/** Reads one cookie value out of a response's Set-Cookie headers. */
export function getCookie(setCookies: string[] | undefined, name: string): string | null {
  for (const raw of setCookies ?? []) {
    const match = new RegExp(`(?:^|;\\s*)${name}=([^;]*)`).exec(raw);
    if (match) return match[1];
  }
  return null;
}

/** Builds a Cookie request header containing the named cookies. */
export function cookieHeaderFor(setCookies: string[] | undefined, names: string[]): string {
  const parts: string[] = [];
  for (const name of names) {
    const value = getCookie(setCookies, name);
    if (value !== null) parts.push(`${name}=${value}`);
  }
  return parts.join('; ');
}
