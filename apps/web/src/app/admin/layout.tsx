import { RoleGuard } from '@/components/auth/role-guard';
import { DashboardShell } from '@/components/layouts/dashboard-shell';

const navItems = [
  { label: 'Dashboard', href: '/admin/dashboard' },
  { label: 'Users', href: '/admin/users' },
  { label: 'Companies', href: '/admin/companies' },
  { label: 'Jobs', href: '/admin/jobs' },
  { label: 'Reports', href: '/admin/reports' },
  { label: 'Analytics', href: '/admin/analytics' },
];

/** Admin area layout — role-guarded (session checked client-side; API enforces authz). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard role="admin">
      <DashboardShell title="Admin Dashboard" navItems={navItems}>
        {children}
      </DashboardShell>
    </RoleGuard>
  );
}
