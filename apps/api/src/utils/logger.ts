import pino from 'pino';
import { config } from '../config';

/**
 * Structured logger. In development it pretty-prints via pino-pretty;
 * in production it emits JSON lines (easy to ship to any log platform).
 */
export const logger = pino({
  level: config.isTest ? 'silent' : config.logLevel,
  base: { service: 'recruit-api' },
  ...(config.nodeEnv === 'development'
    ? { transport: { target: 'pino-pretty', options: { colorize: true, translateTime: 'HH:MM:ss' } } }
    : {}),
});
