import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { interviewFeedbackSchema, listInterviewsSchema, scheduleInterviewSchema, updateInterviewSchema } from './schemas';

const router = Router();

/**
 * Interviews module — Phase 5 (ATS).
 *
 * Endpoints:
 *   POST   /api/v1/interviews               schedule (from shortlisted stage)
 *   GET    /api/v1/interviews               employer view / jobseeker view
 *   PATCH  /api/v1/interviews/:id           reschedule / cancel
 *   POST   /api/v1/interviews/:id/feedback  interview feedback record
 *
 * Scheduling advances the application to `interview_scheduled`; recording
 * feedback advances it to `interview_completed` — both with audit entries.
 * Results are decision-support only, never automated hiring verdicts.
 */
router.get('/', requireAuth, validate(listInterviewsSchema, 'query'), controller.list);
router.post('/', requireAuth, requireRole('employer', 'admin'), validate(scheduleInterviewSchema), controller.schedule);
router.patch('/:id', requireAuth, requireRole('employer', 'admin'), validate(updateInterviewSchema), controller.update);
router.post('/:id/feedback', requireAuth, requireRole('employer', 'admin'), validate(interviewFeedbackSchema), controller.feedback);

export default router;
