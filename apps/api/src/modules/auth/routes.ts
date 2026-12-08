import { rateLimit } from 'express-rate-limit';
import { Router } from 'express';
import { requireAuth } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import { config } from '../../config';
import * as controller from './controller';
import { loginSchema, registerSchema } from './schemas';

const router = Router();

/** Brute-force protection for credential endpoints (per IP). */
const credentialLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts, please try again later' },
  // Skipped in tests (suites hammer auth constantly) unless the security
  // suite opts in with FORCE_RATE_LIMIT=true.
  skip: () => config.isTest && process.env.FORCE_RATE_LIMIT !== 'true',
});

/**
 * Authentication endpoints:
 *   POST /api/v1/auth/register
 *   POST /api/v1/auth/login
 *   POST /api/v1/auth/refresh
 *   POST /api/v1/auth/logout
 *   GET  /api/v1/auth/me
 *
 * Tokens travel in httpOnly cookies (see utils/cookies.ts).
 */
router.post('/register', credentialLimiter, validate(registerSchema), controller.register);
router.post('/login', credentialLimiter, validate(loginSchema), controller.login);
router.post('/refresh', controller.refresh);
router.post('/logout', controller.logout);
router.get('/me', requireAuth, controller.me);

export default router;
