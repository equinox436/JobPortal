import { Router } from 'express';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import * as controller from './controller';
import { replaceSkillsSchema, updateProfileSchema } from './schemas';

const router = Router();

/**
 * Jobseekers module — Phase 4 (profile) / Phase 5 (history).
 *
 * Endpoints:
 *   GET   /api/v1/jobseekers/profile          (jobseeker role)
 *   PUT   /api/v1/jobseekers/profile
 *   PUT   /api/v1/jobseekers/profile/skills
 *
 * Planned (Phase 5):
 *   GET   /api/v1/jobseekers/applications
 *   GET   /api/v1/jobseekers/saved-jobs
 */
router.get('/profile', requireAuth, requireRole('jobseeker'), controller.getProfile);
router.put('/profile', requireAuth, requireRole('jobseeker'), validate(updateProfileSchema), controller.updateProfile);
router.put(
  '/profile/skills',
  requireAuth,
  requireRole('jobseeker'),
  validate(replaceSkillsSchema),
  controller.replaceSkills,
);

export default router;
