'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { JobDTO } from '@recruit/shared-types';
import { JobForm, type JobFormValues } from '@/components/jobs/job-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch, ApiError } from '@/services/api-client';

export default function EditJobPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const [job, setJob] = useState<JobDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<JobDTO>(`/jobs/${params.id}`)
      .then((result) => {
        if (!cancelled) setJob(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load job');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  async function onSubmit(values: JobFormValues) {
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch<JobDTO>(`/jobs/${params.id}`, {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      router.push('/employer/jobs');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update job');
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="container max-w-3xl py-8">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 h-96 animate-pulse rounded-lg bg-muted" aria-hidden />
      </main>
    );
  }

  if (!job) {
    return (
      <main className="container max-w-3xl py-8">
        <div className="rounded-lg border bg-card p-8 text-center">
          <h1 className="text-xl font-semibold">Job not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {error ?? 'This listing may have been deleted.'}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/employer/jobs">Back to jobs</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="container max-w-3xl py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Edit Job</h1>
          <p className="mt-1 text-muted-foreground">
            Status: <strong>{job.status}</strong>
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/employer/jobs">Back to jobs</Link>
        </Button>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Job details</CardTitle>
          <CardDescription>Changes apply immediately to the listing.</CardDescription>
        </CardHeader>
        <CardContent>
          <JobForm
            initial={job}
            onSubmit={onSubmit}
            submitting={submitting}
            error={error}
            submitLabel="Save changes"
          />
        </CardContent>
      </Card>
    </main>
  );
}
