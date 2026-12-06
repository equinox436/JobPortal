import fs from 'node:fs';
import path from 'node:path';
import type { ResumeDTO } from '@recruit/shared-types';
import { Resume } from '../../database/models';
import { AppError } from '../../utils/AppError';

/** Local storage root for uploaded resumes (dev). Cloudinary in production. */
export const UPLOAD_DIR = path.join(process.cwd(), 'uploads', 'resumes');

// Ensure the directory exists before multer writes into it (idempotent).
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export function toResumeDTO(resume: Resume): ResumeDTO {
  return {
    id: resume.id,
    originalName: resume.originalName,
    mimeType: resume.mimeType,
    size: resume.size,
    downloadUrl: `/api/v1/resumes/${resume.id}/download`,
    createdAt: resume.createdAt.toISOString(),
  };
}

/** The caller's resumes, newest first. */
export async function listResumes(userId: string): Promise<ResumeDTO[]> {
  const rows = await Resume.findAll({ where: { userId }, order: [['createdAt', 'DESC']] });
  return rows.map(toResumeDTO);
}

export async function saveResume(userId: string, file: Express.Multer.File): Promise<ResumeDTO> {
  // fileFilter/limits already rejected bad types and sizes — re-check defensively.
  if (file.size <= 0) throw new AppError('Uploaded file is empty', 400);

  const resume = await Resume.create({
    userId,
    originalName: file.originalname,
    fileName: file.filename,
    mimeType: file.mimetype,
    size: file.size,
  });
  return toResumeDTO(resume);
}

/** Loads a resume for its owner (admins may access any). */
export async function loadOwnedResume(id: string, userId: string, role: string): Promise<Resume> {
  const resume = await Resume.findByPk(id);
  if (!resume) throw new AppError('Resume not found', 404);
  if (resume.userId !== userId && role !== 'admin') {
    throw new AppError('You do not own this resume', 403);
  }
  return resume;
}

export function resumeFilePath(resume: Resume): string {
  return path.join(UPLOAD_DIR, resume.fileName);
}

/** Soft-deletes the row and best-effort removes the file from disk. */
export async function deleteResume(resume: Resume): Promise<void> {
  await resume.destroy();
  void fs.promises.unlink(resumeFilePath(resume)).catch(() => undefined);
}
