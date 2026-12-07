'use client';

/**
 * Employer dashboard (Phase 7): real hiring analytics for the own
 * company — totals, the pipeline funnel, and a per-job breakdown.
 * (Replaces the Phase 4 placeholder cards.)
 */

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { APPLICATION_STATUSES, type EmployerAnalyticsDTO } from '@recruit/shared-types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch, ApiError } from '@/services/api-client';

function statusLabel(status: string): string {
  return status.replace(/_/g, ' ');
}

export default function EmployerDashboardPage() {
  const [analytics, setAnalytics] = useState<EmployerAnalyticsDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [missingCompany, setMissingCompany] = useState(false);

  useEffect(() => {
    apiFetch<EmployerAnalyticsDTO>('/employers/analytics')
      .then((data) => setAnalytics(data))
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 404) setMissingCompany(true);
        else setError(err instanceof ApiError ? err.message : 'Failed to load analytics');
      });
  }, []);

  if (missingCompany) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Set up your company first</CardTitle>
          <CardDescription>
            Analytics start once your company exists — create it to publish jobs and track applicants.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/employer/company"
            className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Create company
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>;
  if (!analytics) return <p className="text-sm text-muted-foreground">Loading analytics…</p>;

  const { totals, funnel, perJob } = analytics;
  const funnelEntries = APPLICATION_STATUSES.map((status) => ({ status, count: funnel[status] }));
  const maxFunnel = Math.max(1, ...funnelEntries.map((entry) => entry.count));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            title: 'Published jobs',
            value: `${totals.publishedJobs} / ${totals.jobs}`,
            hint: 'published out of all listings',
          },
          { title: 'Job views', value: totals.views, hint: 'across all listings' },
          { title: 'Applications', value: totals.applications, hint: `${totals.hired} hired` },
          { title: 'Interviews', value: totals.interviews, hint: 'scheduled rounds' },
          { title: 'Hires', value: totals.hired, hint: 'candidates in “hired” stage' },
          {
            title: 'Conversion',
            value:
              totals.applications > 0
                ? `${Math.round((totals.hired / totals.applications) * 100)}%`
                : '—',
            hint: 'applications → hires',
          },
        ].map((card) => (
          <Card key={card.title}>
            <CardHeader className="pb-2">
              <CardDescription>{card.title}</CardDescription>
              <CardTitle className="text-3xl">{card.value}</CardTitle>
              <p className="text-xs text-muted-foreground">{card.hint}</p>
            </CardHeader>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Pipeline funnel</CardTitle>
            <CardDescription>Applicants by stage across your jobs.</CardDescription>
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
            <CardTitle>Jobs at a glance</CardTitle>
            <CardDescription>Views and applicants per listing.</CardDescription>
          </CardHeader>
          <CardContent>
            {perJob.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No jobs yet — <Link href="/employer/jobs/new" className="text-primary hover:underline">post your first role</Link>.
              </p>
            ) : (
              <div className="space-y-2">
                {perJob.slice(0, 8).map((job) => (
                  <div
                    key={job.jobId}
                    className="flex items-center justify-between gap-3 rounded-md border border-border p-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/employer/jobs/${job.jobId}/edit`}
                        className="block truncate font-medium hover:text-primary"
                      >
                        {job.title}
                      </Link>
                      <span className="text-xs capitalize text-muted-foreground">{job.status}</span>
                    </div>
                    <div className="flex shrink-0 gap-3 text-xs text-muted-foreground">
                      <span className="tabular-nums">{job.views} views</span>
                      <span className="tabular-nums">{job.applications} apps</span>
                      <span className="tabular-nums text-emerald-600">{job.hired} hired</span>
                    </div>
                  </div>
                ))}
                {perJob.length > 8 && (
                  <Link href="/employer/jobs" className="inline-block text-sm font-medium text-primary hover:underline">
                    View all {perJob.length} jobs →
                  </Link>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
