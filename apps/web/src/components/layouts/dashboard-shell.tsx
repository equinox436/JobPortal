import Link from 'next/link';
import { BriefcaseBusiness } from 'lucide-react';
import type { NavItem } from '@/types';
import { cn } from '@/lib/utils';

interface DashboardShellProps {
  /** Display name of the dashboard, e.g. "Jobseeker Dashboard". */
  title: string;
  navItems: NavItem[];
  children: React.ReactNode;
}

/**
 * Shared shell for jobseeker / employer / admin dashboards:
 * responsive sidebar navigation + main content area.
 */
export function DashboardShell({ title, navItems, children }: DashboardShellProps) {
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="w-full border-b bg-muted/40 md:w-64 md:shrink-0 md:border-b-0 md:border-r">
        <div className="flex h-14 items-center border-b px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold">
            <BriefcaseBusiness className="h-5 w-5 text-primary" aria-hidden />
            <span>RecruitHub</span>
          </Link>
        </div>
        <nav className="flex flex-row gap-1 overflow-x-auto p-2 md:flex-col md:overflow-visible" aria-label={title}>
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b px-4 md:px-6">
          <h1 className="text-sm font-semibold md:text-base">{title}</h1>
          {/* Account menu (avatar, logout) arrives with Phase 3 auth. */}
          <span className="text-xs text-muted-foreground">Account</span>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
