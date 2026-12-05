import { DashboardShell } from '@/components/layouts/dashboard-shell';

const navItems = [
  { label: 'Dashboard', href: '/employer/dashboard' },
  { label: 'Company', href: '/employer/company' },
  { label: 'Jobs', href: '/employer/jobs' },
  { label: 'Candidates', href: '/employer/candidates' },
  { label: 'Interviews', href: '/employer/interviews' },
  { label: 'Subscriptions', href: '/employer/subscriptions' },
];

/** Employer area layout — Phase 2 scaffold (auth guards arrive in Phase 3). */
export default function EmployerLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell title="Employer Dashboard" navItems={navItems}>
      {children}
    </DashboardShell>
  );
}
