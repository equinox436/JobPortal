import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { config } from './config';
import { errorHandler } from './middlewares/error-handler';
import { notFound } from './middlewares/not-found';
import routes from './routes';

/**
 * Builds the Express application. Kept separate from server.ts so tests
 * can import the app without opening a port or touching the database.
 */
export function createApp(): Express {
  const app = express();

  // Behind a reverse proxy in production (Docker/nginx) — needed for rate limiting.
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin: config.corsOrigins,
      credentials: true, // allows the cookie-based JWT flow
    }),
  );

  // Global rate limit — placed BEFORE body parsing so abusive payloads are
  // throttled before we read them. Per-route limits (e.g. login) live with
  // the auth routes. Tests skip it (suites fire thousands of requests from
  // one IP) unless FORCE_RATE_LIMIT=true opts back in for the security suite.
  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 300,
      standardHeaders: true,
      legacyHeaders: false,
      skip: () => config.isTest && process.env.FORCE_RATE_LIMIT !== 'true',
    }),
  );

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.use('/api/v1', routes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
