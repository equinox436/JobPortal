import type { UserRole } from '@recruit/shared-types';

/** Landing route for each role after login (or when misdirected). */
export function roleHome(role: UserRole): string {
  switch (role) {
    case 'admin':
      return '/admin/dashboard';
    case 'employer':
      return '/employer/dashboard';
    case 'jobseeker':
      return '/jobseeker/dashboard';
    default:
      return '/';
  }
}
