import { DashboardShell } from '@/components/layouts/dashboard-shell';

const navItems = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Users', href: '/admin/users' },
  { label: 'Companies', href: '/admin/companies' },
  { label: 'Jobs', href: '/admin/jobs' },
  { label: 'Reports', href: '/admin/reports' },
  { label: 'Analytics', href: '/admin/analytics' },
];

/** Admin area layout — Phase 2 scaffold (auth guards arrive in Phase 3). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell title="Admin Dashboard" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
