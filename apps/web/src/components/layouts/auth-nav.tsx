'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { Button } from '@/components/ui/button';
import { roleHome } from '@/lib/auth';
import { useAuth } from '@/providers/auth-provider';

/**
 * Session-aware header controls: login/register buttons when signed out,
 * bell + name + logout when signed in. Rendered inside the server SiteHeader.
 */
export function AuthNav() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();

  if (loading) {
    return <div className="h-8 w-28 animate-pulse rounded-md bg-muted" aria-hidden />;
  }

  if (!user) {
    return (
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/login">Log in</Link>
        </Button>
        <Button asChild size="sm">
          <Link href="/register">Get started</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <NotificationBell />
      <Link
        href={roleHome(user.role)}
        className="max-w-[10rem] truncate text-sm font-medium hover:text-primary"
        title={`Signed in as ${user.name} (${user.role})`}
      >
        {user.name}
      </Link>
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          await logout();
          router.replace('/');
        }}
      >
        Log out
      </Button>
    </div>
  );
}
