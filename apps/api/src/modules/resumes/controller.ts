/** Resume controllers — HTTP layer over ./service (storage + ownership). */

import fs from 'node:fs';
import type { Request, Response } from 'express';
import { asyncHandler } from '../../utils/async-handler';
import { AppError } from '../../utils/AppError';
import * as resumeService from './service';

/** POST /api/v1/resumes — multipart upload, field name "file". */
export const upload = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  if (!req.file) throw new AppError('Resume file is required (field "file")', 400);

  const dto = await resumeService.saveResume(req.user.id, req.file);
  res.status(201).json({ success: true, data: dto, message: 'Resume uploaded' });
});

/** GET /api/v1/resumes — the caller's own resumes. */
export const mine = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);
  res.json({ success: true, data: await resumeService.listResumes(req.user.id) });
});

/** GET /api/v1/resumes/:id/download — authenticated file download. */
export const download = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const resume = await resumeService.loadOwnedResume(String(req.params.id), req.user.id, req.user.role);
  const filePath = resumeService.resumeFilePath(resume);

  let buffer: Buffer;
  try {
    buffer = await fs.promises.readFile(filePath);
  } catch {
    throw new AppError('Resume file no longer exists', 404);
  }

  // Keep the original name but strip characters that would break/inject
  // into the header (quotes, backslashes, CR/LF, non-ASCII).
  const safeName = resume.originalName.replace(/["\\\r\n]|[^\x20-\x7E]/g, '_') || 'resume';
  res.setHeader('Content-Type', resume.mimeType);
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.send(buffer);
});

/** DELETE /api/v1/resumes/:id — owner removes a resume (soft delete). */
export const remove = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) throw new AppError('Authentication required', 401);

  const resume = await resumeService.loadOwnedResume(String(req.params.id), req.user.id, req.user.role);
  await resumeService.deleteResume(resume);

  res.json({ success: true, message: 'Resume deleted' });
});
