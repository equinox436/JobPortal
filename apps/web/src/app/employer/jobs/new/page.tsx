'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { JobDTO } from '@recruit/shared-types';
import { JobForm, type JobFormValues } from '@/components/jobs/job-form';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch, ApiError } from '@/services/api-client';

export default function NewJobPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(values: JobFormValues) {
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch<JobDTO>('/jobs', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      router.push('/employer/jobs');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to create job');
      setSubmitting(false);
    }
  }

  return (
    <main className="container max-w-3xl py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Post a Job</h1>
          <p className="mt-1 text-muted-foreground">
            Saved as a draft — publish it when you are ready.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href="/employer/jobs">Back to jobs</Link>
        </Button>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Job details</CardTitle>
          <CardDescription>Title, description, requirements, and salary.</CardDescription>
        </CardHeader>
        <CardContent>
          <JobForm
            onSubmit={onSubmit}
            submitting={submitting}
            error={error}
            submitLabel="Save draft"
          />
        </CardContent>
      </Card>
    </main>
  );
}
