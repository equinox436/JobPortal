/**
 * Shared user/profile DTOs.
 */

import type { UserRole, UserStatus } from './roles';

/** Public-facing user summary (safe to return from /users/me etc.). */
export interface UserDTO {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  status: UserStatus;
  avatarUrl?: string | null;
  createdAt: string;
}

/** Jobseeker profile preferences used by recommendation algorithms. */
export interface JobPreferences {
  desiredTitles: string[];
  preferredLocations: string[];
  desiredEmploymentTypes?: string[];
  expectedSalaryMin?: number | null;
  expectedSalaryMax?: number | null;
  remoteOk?: boolean;
}
