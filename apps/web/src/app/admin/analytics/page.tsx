'use client';

/**
 * Admin analytics (Phase 7): platform totals and the application
 * funnel. Numbers come from the same aggregate endpoint as the
 * dashboard (computed relationally — an event pipeline is the
 * upgrade path once volume demands it).
 */

import { useEffect, useState } from 'react';
import { APPLICATION_STATUSES, type AdminStatsDTO } from '@recruit/shared-types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch, ApiError } from '@/services/api-client';

function statusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

export default function AdminAnalyticsPage() {
  const [stats, setStats] = useState<AdminStatsDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ stats: AdminStatsDTO }>('/admin/dashboard')
      .then((data) => setStats(data.stats))
      .catch((err: unknown) => setError(err instanceof ApiError ? err.message : 'Failed to load analytics'));
  }, []);

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!stats) return <p className="text-sm text-muted-foreground">Loading analytics…</p>;

  const funnelEntries = APPLICATION_STATUSES.map((status) => ({
    status,
    count: stats.funnel[status],
  }));
  const maxFunnel = Math.max(1, ...funnelEntries.map((entry) => entry.count));

  const acquisition = [
    { label: 'Jobseekers', value: stats.totals.jobseekers },
    { label: 'Employers', value: stats.totals.employers },
    { label: 'Admins', value: stats.totals.admins },
  ];
  const maxAcquisition = Math.max(1, ...acquisition.map((entry) => entry.value));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { title: 'Total users', value: stats.totals.users },
          { title: 'Total jobs', value: stats.totals.jobs, hint: `${stats.totals.publishedJobs} published` },
          { title: 'Applications', value: stats.totals.applications, hint: `${stats.totals.hires} hires` },
          {
            title: 'Revenue',
            value: `NPR ${stats.totals.revenue.toLocaleString('en-US')}`,
            hint: 'Confirmed payments',
          },
        ].map((card) => (
          <Card key={card.title}>
            <CardHeader className="pb-2">
              <CardDescription>{card.title}</CardDescription>
              <CardTitle className="text-3xl">{card.value}</CardTitle>
              {card.hint && <p className="text-xs text-muted-foreground">{card.hint}</p>}
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Application funnel</CardTitle>
            <CardDescription>Every application by pipeline stage.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {funnelEntries.map((entry) => (
              <div key={entry.status}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="capitalize">{statusLabel(entry.status)}</span>
                  <span className="font-medium tabular-nums">{entry.count}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: `${Math.round((entry.count / maxFunnel) * 100)}%` }}
                    aria-hidden
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>User acquisition</CardTitle>
            <CardDescription>Accounts by role on the platform.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {acquisition.map((entry) => (
              <div key={entry.label}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span>{entry.label}</span>
                  <span className="font-medium tabular-nums">{entry.value}</span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-2 rounded-full bg-primary"
                    style={{ width: `${Math.round((entry.value / maxAcquisition) * 100)}%` }}
                    aria-hidden
                  />
                </div>
              </div>
            ))}
            <div className="grid grid-cols-2 gap-3 border-t border-border pt-3 text-sm">
              <div>
                <p className="text-muted-foreground">Companies</p>
                <p className="text-xl font-semibold">
                  {stats.totals.companies}
                  <span className="ml-1 text-xs font-normal text-amber-600">
                    ({stats.totals.pendingCompanies} pending)
                  </span>
                </p>
              </div>
              <div>
                <p className="text-muted-foreground">Hire rate</p>
                <p className="text-xl font-semibold">
                  {stats.totals.applications > 0
                    ? `${Math.round((stats.totals.hires / stats.totals.applications) * 100)}%`
                    : '—'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
