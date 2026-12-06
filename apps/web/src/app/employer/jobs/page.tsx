'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { BriefcaseBusiness, Plus } from 'lucide-react';
import type { CompanyDTO, JobDTO, Paginated } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate, formatSalary } from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-muted text-muted-foreground',
  published: 'bg-green-500/10 text-green-600',
  closed: 'bg-amber-500/10 text-amber-700',
  expired: 'bg-destructive/10 text-destructive',
};

export default function EmployerJobsPage() {
  const [jobs, setJobs] = useState<JobDTO[]>([]);
  const [hasCompany, setHasCompany] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    try {
      // No company → job posting is impossible; surface setup instead of an
      // empty list (the API returns an empty page in that case).
      const [result, company] = await Promise.all([
        apiFetch<Paginated<JobDTO>>('/jobs/mine'),
        apiFetch<CompanyDTO | null>('/companies/mine').catch(() => null),
      ]);
      setJobs(result.items);
      setHasCompany(company !== null);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load jobs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function runAction(jobId: string, action: 'publish' | 'close') {
    setBusyId(jobId);
    setActionError(null);
    try {
      await apiFetch(`/jobs/${jobId}/${action}`, { method: 'POST' });
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  }

  async function onDelete(job: JobDTO) {
    if (!window.confirm(`Delete "${job.title}"? This cannot be undone.`)) return;
    setBusyId(job.id);
    setActionError(null);
    try {
      await apiFetch(`/jobs/${job.id}`, { method: 'DELETE' });
      setJobs((current) => current.filter((item) => item.id !== job.id));
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Delete failed');
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <main className="container py-8">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-24 animate-pulse rounded-lg bg-muted" aria-hidden />
          ))}
        </div>
      </main>
    );
  }

  return (
    <main className="container py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Jobs</h1>
          <p className="mt-1 text-muted-foreground">Draft, publish, and close your listings.</p>
        </div>
        <Button asChild>
          <Link href="/employer/jobs/new">
            <Plus className="mr-1.5 h-4 w-4" aria-hidden /> Post a job
          </Link>
        </Button>
      </div>

      {error && (
        <div className="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm" role="alert">
          <p className="text-destructive">{error}</p>
          {error.includes('Create your company') && (
            <Button asChild variant="outline" size="sm" className="mt-2">
              <Link href="/employer/company">Set up my company</Link>
            </Button>
          )}
        </div>
      )}

      {actionError && (
        <p className="mt-4 rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      )}

      {!loading && !error && !hasCompany && (
        <Card className="mt-6">
          <CardContent className="py-10 text-center">
            <BriefcaseBusiness className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="mt-3 font-semibold">Set up your company first</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Job listings belong to a company. Create yours — an admin verifies
              it, then you can post.
            </p>
            <Button asChild className="mt-4">
              <Link href="/employer/company">Create my company</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && !error && hasCompany && jobs.length === 0 && (
        <Card className="mt-6">
          <CardContent className="py-10 text-center">
            <BriefcaseBusiness className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="mt-3 font-semibold">No jobs yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Post your first job to start reaching candidates.
            </p>
            <Button asChild className="mt-4">
              <Link href="/employer/jobs/new">Post a job</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && jobs.length > 0 && (
        <div className="mt-6 space-y-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-semibold">{job.title}</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[job.status] ?? ''}`}
                  >
                    {job.status}
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  {job.location} · {formatSalary(job)} · {job.viewCount} views ·{' '}
                  {job.status === 'published'
                    ? `Posted ${formatDate(job.publishedAt)}`
                    : `Edited ${formatDate(job.updatedAt)}`}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <Link href={`/employer/jobs/${job.id}/edit`}>Edit</Link>
                </Button>
                {(job.status === 'draft' || job.status === 'closed') && (
                  <Button
                    size="sm"
                    disabled={busyId === job.id}
                    onClick={() => runAction(job.id, 'publish')}
                  >
                    {job.status === 'closed' ? 'Reopen' : 'Publish'}
                  </Button>
                )}
                {job.status === 'published' && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busyId === job.id}
                    onClick={() => runAction(job.id, 'close')}
                  >
                    Close
                  </Button>
                )}
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={busyId === job.id}
                  onClick={() => onDelete(job)}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
