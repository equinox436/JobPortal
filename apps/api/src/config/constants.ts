/**
 * Platform-wide constants. Types come from @recruit/shared-types so the
 * frontend and backend always agree on allowed values.
 */

import { APPLICATION_STATUSES, COMPANY_MEMBER_ROLES, USER_ROLES } from '@recruit/shared-types';

export const constants = {
  userRoles: USER_ROLES,
  companyMemberRoles: COMPANY_MEMBER_ROLES,
  applicationStatuses: APPLICATION_STATUSES,
  /** Maximum upload size for resumes (bytes). */
  maxResumeSize: 5 * 1024 * 1024,
  /** Allowed resume file types. */
  resumeMimeTypes: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  /** Password policy. */
  passwordMinLength: 8,
} as const;
