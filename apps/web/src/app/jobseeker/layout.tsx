import { RoleGuard } from '@/components/auth/role-guard';
import { DashboardShell } from '@/components/layouts/dashboard-shell';

const navItems = [
  { label: 'Dashboard', href: '/jobseeker/dashboard' },
  { label: 'Profile', href: '/jobseeker/profile' },
  { label: 'Resume', href: '/jobseeker/resume' },
  { label: 'Applications', href: '/jobseeker/applications' },
  { label: 'Interviews', href: '/jobseeker/interviews' },
  { label: 'Saved Jobs', href: '/jobseeker/saved-jobs' },
  { label: 'Recommendations', href: '/jobseeker/recommendations' },
];

/** Jobseeker area layout — role-guarded (session checked client-side; API enforces authz). */
export default function JobseekerLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard role="jobseeker">
      <DashboardShell title="Jobseeker Dashboard" navItems={navItems}>
        {children}
      </DashboardShell>
    </RoleGuard>
  );
}
