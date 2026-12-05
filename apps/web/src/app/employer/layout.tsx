import { RoleGuard } from '@/components/auth/role-guard';
import { DashboardShell } from '@/components/layouts/dashboard-shell';

const navItems = [
  { label: 'Dashboard', href: '/employer/dashboard' },
  { label: 'Company', href: '/employer/company' },
  { label: 'Jobs', href: '/employer/jobs' },
  { label: 'Candidates', href: '/employer/candidates' },
  { label: 'Interviews', href: '/employer/interviews' },
  { label: 'Subscriptions', href: '/employer/subscriptions' },
];

/** Employer area layout — role-guarded (session checked client-side; API enforces authz). */
export default function EmployerLayout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGuard role="employer">
      <DashboardShell title="Employer Dashboard" navItems={navItems}>
        {children}
      </DashboardShell>
    </RoleGuard>
  );
}
