'use client';

/**
 * Jobseeker's applications — pipeline stage, job/company context, and a
 * link back to each listing. Status history lives on the employer side
 * until Phase 6 adds the candidate-facing timeline.
 */

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import type { ApplicationDTO, Paginated } from '@recruit/shared-types';
import { ApplicationStatusBadge } from '@/components/applications/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

export default function JobseekerApplicationsPage() {
  const [applications, setApplications] = useState<ApplicationDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<Paginated<ApplicationDTO>>('/applications/mine')
      .then((result) => {
        if (!cancelled) {
          setApplications(result.items);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load applications');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (loading) {
    return (
      <main className="container max-w-4xl py-8">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-24 animate-pulse rounded-lg bg-muted" aria-hidden />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="container max-w-4xl py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Applications</h1>
        <p className="mt-1 text-muted-foreground">
          Track every application from submitted to decision.
        </p>
      </div>

      {error && (
        <div className="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm" role="alert">
          <p className="text-destructive">{error}</p>
        </div>
      )}

      {!loading && !error && applications.length === 0 && (
        <Card className="mt-6">
          <CardContent className="py-10 text-center">
            <Send className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="mt-3 font-semibold">No applications yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Find a role that fits and apply — your pipeline progress shows up here.
            </p>
            <Button asChild className="mt-4">
              <Link href="/jobs">Browse jobs</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && applications.length > 0 && (
        <div className="mt-6 space-y-3">
          {applications.map((application) => (
            <div
              key={application.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-semibold">
                    <Link href={`/jobs/${application.jobId}`} className="hover:underline">
                      {application.job?.title ?? 'Job listing'}
                    </Link>
                  </h2>
                  <ApplicationStatusBadge status={application.status} />
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {application.job?.company?.name} · Applied {formatDate(application.createdAt)}
                  {application.resume ? ` · Resume: ${application.resume.originalName}` : ' · No resume attached'}
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href={`/jobs/${application.jobId}`}>View job</Link>
              </Button>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
