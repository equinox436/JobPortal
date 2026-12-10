import fs from 'node:fs';
import path from 'node:path';
import type { ResumeDTO } from '@recruit/shared-types';
import { Resume } from '../../database/models';
import { AppError } from '../../utils/AppError';

/**
 * Content signatures (magic bytes) for the whitelisted formats. The
 * client-declared MIME type is untrusted, so the first bytes on disk
 * must actually match the claimed format (ISO 32000 allows the PDF
 * header anywhere in the first 1 KB; OLE2/ZIP headers sit at offset 0).
 */
const SIGNATURES: Record<string, (head: Buffer) => boolean> = {
  'application/pdf': (head) => head.includes(Buffer.from('%PDF-')),
  'application/msword': (head) =>
    head.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])),
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (head) =>
    head.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
};

/**
 * Scans the uploaded file's leading bytes against the declared MIME type.
 * A mismatch means the client lied about the type — the file is removed
 * from disk and the upload is rejected before any database row exists.
 */
async function assertContentSignature(file: Express.Multer.File): Promise<void> {
  const matches = SIGNATURES[file.mimetype];
  if (!matches) return; // fileFilter already restricted us to the whitelist

  const handle = await fs.promises.open(file.path, 'r');
  try {
    const head = Buffer.alloc(1024);
    const { bytesRead } = await handle.read(head, 0, head.length, 0);
    if (bytesRead > 0 && matches(head.subarray(0, bytesRead))) return;
  } finally {
    await handle.close();
  }

  await fs.promises.unlink(file.path).catch(() => undefined);
  throw new AppError('File content does not match its declared type', 400);
}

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
  if (file.size <= 0) {
    await fs.promises.unlink(file.path).catch(() => undefined);
    throw new AppError('Uploaded file is empty', 400);
  }

  // Belt and braces: the declared type must match the bytes on disk.
  await assertContentSignature(file);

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
