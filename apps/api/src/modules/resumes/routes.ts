import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { Router, type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { MAX_RESUME_BYTES, RESUME_MIME_TYPES } from '@recruit/shared-types';
import { requireAuth, requireRole } from '../../middlewares/auth';
import { AppError } from '../../utils/AppError';
import * as controller from './controller';
import { UPLOAD_DIR } from './service';

const router = Router();

const EXT_BY_MIME: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = EXT_BY_MIME[file.mimetype] ?? path.extname(file.originalname).toLowerCase();
    cb(null, `${randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_RESUME_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if ((RESUME_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Only PDF, DOC, or DOCX resumes are allowed', 400));
    }
  },
});

/** Wraps multer so size-limit errors surface as 400, not a generic 500. */
function uploadSingle(req: Request, res: Response, next: NextFunction): void {
  upload.single('file')(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof AppError) {
      next(err);
      return;
    }
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code?: string }).code === 'LIMIT_FILE_SIZE') {
      next(new AppError('Resume must be 5 MB or smaller', 400));
      return;
    }
    next(new AppError('File upload failed', 400));
  });
}

/**
 * Resumes module — Phase 5.
 *
 * Endpoints:
 *   POST   /api/v1/resumes                 upload (PDF/DOC/DOCX, max 5 MB)
 *   GET    /api/v1/resumes                 list my resumes
 *   GET    /api/v1/resumes/:id/download    authenticated download
 *   DELETE /api/v1/resumes/:id             soft delete (owner/admin)
 *
 * Uploaded files go to local storage in development (`uploads/resumes/`)
 * and Cloudinary in production. Extracted skills are sent to
 * POST /ai/extract-skills when the AI integration lands (Phase 6).
 */
router.get('/', requireAuth, requireRole('jobseeker'), controller.mine);
router.post('/', requireAuth, requireRole('jobseeker'), uploadSingle, controller.upload);
router.get('/:id/download', requireAuth, controller.download);
router.delete('/:id', requireAuth, requireRole('jobseeker'), controller.remove);

export default router;
