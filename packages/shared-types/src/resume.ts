/** Resume document types shared across the platform. */

/** Accepted resume MIME types (PDF + Word). */
export const RESUME_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
] as const;

export type ResumeMimeType = (typeof RESUME_MIME_TYPES)[number];

/** Upload cap enforced by the API (5 MB). */
export const MAX_RESUME_BYTES = 5 * 1024 * 1024;

/** A resume document uploaded by a jobseeker. */
export interface ResumeDTO {
  id: string;
  /** Name as uploaded by the candidate, e.g. "John-Doe-CV.pdf". */
  originalName: string;
  mimeType: string;
  /** File size in bytes. */
  size: number;
  /** Authenticated download endpoint. */
  downloadUrl: string;
  createdAt: string;
}
