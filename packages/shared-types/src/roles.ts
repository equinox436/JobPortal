/**
 * Roles and permission-related types shared across the platform.
 */

/** Top-level account roles. */
export const USER_ROLES = ['jobseeker', 'employer', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Roles inside a company (a company can have multiple employer members). */
export const COMPANY_MEMBER_ROLES = ['owner', 'recruiter', 'hiring_manager'] as const;
export type CompanyMemberRole = (typeof COMPANY_MEMBER_ROLES)[number];

/** Company verification lifecycle (platform moderation). */
export const COMPANY_VERIFICATION_STATUSES = ['unverified', 'pending', 'verified', 'rejected'] as const;
export type CompanyVerificationStatus = (typeof COMPANY_VERIFICATION_STATUSES)[number];

/** Account status (suspension / deletion flows). */
export const USER_STATUSES = ['active', 'suspended', 'deleted'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];
