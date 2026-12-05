import { DashboardShell } from '@/components/layouts/dashboard-shell';

const navItems = [
  { label: 'Dashboard', href: '/jobseeker/dashboard' },
  { label: 'Profile', href: '/jobseeker/profile' },
  { label: 'Resume', href: '/jobseeker/resume' },
  { label: 'Applications', href: '/jobseeker/applications' },
  { label: 'Saved Jobs', href: '/jobseeker/saved-jobs' },
  { label: 'Recommendations', href: '/jobseeker/recommendations' },
];

/** Jobseeker area layout — Phase 2 scaffold (auth guards arrive in Phase 3). */
export default function JobseekerLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell title="Jobseeker Dashboard" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
