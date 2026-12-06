'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ArrowLeft, Building2, Eye, MapPin } from 'lucide-react';
import type { JobDTO } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  EMPLOYMENT_LABELS,
  EXPERIENCE_LABELS,
  WORKPLACE_LABELS,
  formatDate,
  formatSalary,
} from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const [job, setJob] = useState<JobDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<JobDTO>(`/jobs/${params.id}`)
      .then((result) => {
        if (!cancelled) {
          setJob(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Failed to load job');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [params.id]);

  if (loading) {
    return (
      <main className="container max-w-4xl py-8">
        <div className="h-8 w-2/3 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 h-64 animate-pulse rounded-lg bg-muted" aria-hidden />
      </main>
    );
  }

  if (error || !job) {
    return (
      <main className="container max-w-4xl py-8">
        <div className="rounded-lg border bg-card p-8 text-center">
          <h1 className="text-xl font-semibold">Job not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error ?? 'This listing may have been removed.'}</p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/jobs">Back to job search</Link>
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="container max-w-4xl py-8">
      <Link
        href="/jobs"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to job search
      </Link>

      <header className="mt-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{job.title}</h1>
            <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
              <Building2 className="h-4 w-4" aria-hidden />
              {job.company?.name}
            </p>
          </div>
          <span className="rounded-md bg-primary/10 px-3 py-1.5 text-sm font-semibold text-primary">
            {formatSalary(job)}
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-2 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-4 w-4" aria-hidden /> {job.location}
          </span>
          <span>·</span>
          <span>{WORKPLACE_LABELS[job.workplace]}</span>
          <span>·</span>
          <span>{EMPLOYMENT_LABELS[job.employmentType]}</span>
          <span>·</span>
          <span>{EXPERIENCE_LABELS[job.experienceLevel]} level</span>
          <span>·</span>
          <span className="inline-flex items-center gap-1">
            <Eye className="h-4 w-4" aria-hidden /> {job.viewCount} views
          </span>
          <span>·</span>
          <span>Posted {formatDate(job.publishedAt)}</span>
        </div>

        {job.skills.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {job.skills.map((skill) => (
              <span
                key={skill.id}
                className="rounded-full bg-muted px-3 py-1 text-xs font-medium"
              >
                {skill.name}
              </span>
            ))}
          </div>
        )}
      </header>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_260px]">
        <Card>
          <CardHeader>
            <CardTitle>About the role</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {job.description}
            </p>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Apply</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Applications open in Phase 5 — the ATS flow will collect your
              profile, resume, and a cover note.
            </p>
            <Button className="w-full" disabled>
              Apply now
            </Button>
            {job.company && (
              <Button asChild variant="outline" className="w-full">
                <Link href={`/jobs?company=${job.company.id}`}>More from {job.company.name}</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
