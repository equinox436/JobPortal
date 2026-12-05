import { Router } from 'express';

const router = Router();

/**
 * Resumes module — Phase 5.
 *
 * Planned endpoints:
 *   POST   /api/v1/resumes                 upload (PDF/DOC/DOCX, max 5 MB)
 *   GET    /api/v1/resumes                 list my resumes
 *   GET    /api/v1/resumes/:id/download
 *   DELETE /api/v1/resumes/:id
 *
 * Uploaded files go to local storage in development and Cloudinary in
 * production. Extracted skills are sent to POST /ai/extract-skills.
 */
router.get('/', (_req, res) => {
  res.status(501).json({ success: false, message: 'resumes module not implemented yet (Phase 5)' });
});

export default router;
