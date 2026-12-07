/**
 * Company types shared across the platform (employer organizations).
 */

/** Moderation lifecycle: pending → active (verified) / rejected. */
export const COMPANY_STATUSES = ['pending', 'active', 'rejected'] as const;
export type CompanyStatus = (typeof COMPANY_STATUSES)[number];

/** Public-facing company shape (never includes internal notes). */
export interface CompanyDTO {
  id: string;
  name: string;
  /** URL-friendly unique identifier, e.g. "acme-corp". */
  slug: string;
  description: string | null;
  website: string | null;
  logoUrl: string | null;
  industry: string | null;
  companySize: string | null;
  location: string | null;
  foundedYear: number | null;
  status: CompanyStatus;
  /** User id of the employer who created (owns) the company. */
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
