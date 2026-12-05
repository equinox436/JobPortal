import 'dotenv/config';
import { z } from 'zod';

/**
 * Environment schema — validated once at startup so misconfiguration
 * fails fast with a clear message instead of at request time.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z
    .string()
    .default('postgresql://recruit:recruit_dev_password@localhost:5432/recruitment_platform'),
  JWT_ACCESS_SECRET: z.string().min(32).default('dev-access-secret-change-me-min-32-characters'),
  JWT_REFRESH_SECRET: z.string().min(32).default('dev-refresh-secret-change-me-min-32-characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  AI_SERVICE_URL: z.string().default('http://localhost:8000'),
  INTERNAL_API_KEY: z.string().default('change-me-in-production'),
  LOG_LEVEL: z.enum(['silent', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  throw new Error(`Invalid environment configuration:\n${issues}`);
}

export const config = {
  nodeEnv: parsed.data.NODE_ENV,
  isProduction: parsed.data.NODE_ENV === 'production',
  isTest: parsed.data.NODE_ENV === 'test',
  port: parsed.data.PORT,
  databaseUrl: parsed.data.DATABASE_URL,
  jwt: {
    accessSecret: parsed.data.JWT_ACCESS_SECRET,
    refreshSecret: parsed.data.JWT_REFRESH_SECRET,
    accessExpiresIn: parsed.data.JWT_ACCESS_EXPIRES_IN,
    refreshExpiresIn: parsed.data.JWT_REFRESH_EXPIRES_IN,
  },
  corsOrigins: parsed.data.CORS_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean),
  ai: {
    serviceUrl: parsed.data.AI_SERVICE_URL.replace(/\/$/, ''),
    internalApiKey: parsed.data.INTERNAL_API_KEY,
  },
  logLevel: parsed.data.LOG_LEVEL,
} as const;

export type AppConfig = typeof config;
