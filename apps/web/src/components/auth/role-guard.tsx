'use client';

/**
 * Client-side route protection for the role dashboards.
 *
 * NOTE: this is a UX guard (instant feedback, no flash of wrong content).
 * The real enforcement is server-side: the Express API verifies the JWT
 * and role on every request (requireAuth + requireRole middlewares).
 */

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { UserRole } from '@recruit/shared-types';
import { roleHome } from '@/lib/auth';
import { useAuth } from '@/providers/auth-provider';

interface RoleGuardProps {
  role: UserRole;
  children: React.ReactNode;
}

export function RoleGuard({ role, children }: RoleGuardProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace('/login');
    } else if (user.role !== role) {
      // Signed in, but on the wrong dashboard for their role.
      router.replace(roleHome(user.role));
    }
  }, [user, loading, role, router]);

  if (loading || !user || user.role !== role) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted-foreground">
        Checking your session…
      </div>
    );
  }

  return <>{children}</>;
}
