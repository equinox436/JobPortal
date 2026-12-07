'use client';

/**
 * Admin dashboard (Phase 7): platform totals, the verification queue
 * (approve inline), and the newest accounts.
 */

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Building2, CheckCircle2, Users } from 'lucide-react';
import type { AdminStatsDTO, AdminUserDTO, CompanyDTO } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

interface DashboardData {
  stats: AdminStatsDTO;
  recentUsers: AdminUserDTO[];
  pendingCompanies: CompanyDTO[];
}

function StatCard({
  title,
  value,
  hint,
}: {
  title: string;
  value: number | string;
  hint?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-3xl">{value}</CardTitle>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardHeader>
    </Card>
  );
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function load() {
    try {
      setData(await apiFetch<DashboardData>('/admin/dashboard'));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load dashboard');
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function verify(company: CompanyDTO) {
    setBusyId(company.id);
    setActionError(null);
    try {
      await apiFetch(`/companies/${company.id}/verify`, { method: 'POST' });
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Verification failed');
    } finally {
      setBusyId(null);
    }
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!data) return <p className="text-sm text-muted-foreground">Loading dashboard…</p>;

  const { stats, recentUsers, pendingCompanies } = data;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total users"
          value={stats.totals.users}
          hint={`${stats.totals.jobseekers} jobseekers · ${stats.totals.employers} employers · ${stats.totals.admins} admins`}
        />
        <StatCard
          title="Companies"
          value={stats.totals.companies}
          hint={`${stats.totals.pendingCompanies} awaiting verification`}
        />
        <StatCard
          title="Jobs"
          value={stats.totals.jobs}
          hint={`${stats.totals.publishedJobs} published`}
        />
        <StatCard title="Applications" value={stats.totals.applications} hint={`${stats.totals.hires} hires`} />
        <StatCard title="Platform revenue" value={`NPR ${stats.totals.revenue.toLocaleString('en-US')}`} hint="Confirmed payments" />
        <StatCard title="Pipeline" value={stats.funnel.applied} hint="Applications in “applied” stage" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 className="h-4 w-4" aria-hidden /> Verification queue
            </CardTitle>
            <CardDescription>Approve companies before they can publish jobs.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {actionError && <p className="text-sm text-destructive">{actionError}</p>}
            {pendingCompanies.length === 0 && (
              <p className="text-sm text-muted-foreground">Nothing waiting — all caught up.</p>
            )}
            {pendingCompanies.map((company) => (
              <div
                key={company.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{company.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[company.industry, company.location].filter(Boolean).join(' · ') || 'No details'}
                  </p>
                </div>
                <Button
                  size="sm"
                  disabled={busyId === company.id}
                  onClick={() => void verify(company)}
                >
                  <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" aria-hidden />
                  {busyId === company.id ? 'Verifying…' : 'Verify'}
                </Button>
              </div>
            ))}
            <Link href="/admin/companies" className="inline-block text-sm font-medium text-primary hover:underline">
              Open full queue →
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-4 w-4" aria-hidden /> Recent signups
            </CardTitle>
            <CardDescription>The newest accounts on the platform.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentUsers.map((user) => (
              <div key={user.id} className="flex items-center justify-between gap-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{user.name}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs capitalize">{user.role}</span>
                  <p className="mt-1 text-xs text-muted-foreground">{formatDate(user.createdAt)}</p>
                </div>
              </div>
            ))}
            <Link href="/admin/users" className="inline-block text-sm font-medium text-primary hover:underline">
              Manage users →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
