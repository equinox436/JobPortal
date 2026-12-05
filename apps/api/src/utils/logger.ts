import pino from 'pino';
import { config } from '../config';

/**
 * Structured logger. In development it pretty-prints via pino-pretty;
 * in production it emits JSON lines (easy to ship to any log platform).
 */
export const logger = pino({
  // Tests keep errors visible (they surface in failure output) but stay quiet.
  level: config.isTest ? 'error' : config.logLevel,
  base: { service: 'recruit-api' },
  ...(config.nodeEnv === 'development'
    ? { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } } }
    : {}),
});
