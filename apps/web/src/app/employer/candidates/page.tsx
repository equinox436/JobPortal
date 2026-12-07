'use client';

/**
 * Employer pipeline — applicants across the company's own jobs.
 * Filter by job via ?jobId= (linked from My Jobs); each row can move
 * stages inline, and the detail page holds the full dossier.
 */

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Sparkles, Users } from 'lucide-react';
import {
  APPLICATION_STATUSES,
  type ApplicationDTO,
  type ApplicationStatus,
  type Paginated,
  type RankedCandidateDTO,
} from '@recruit/shared-types';
import { ApplicationStatusBadge } from '@/components/applications/status-badge';
import { ScorePill } from '@/components/match/score-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { apiFetch, ApiError, apiUrl } from '@/services/api-client';

const selectClass =
  'h-9 rounded-md border border-input bg-background px-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function CandidatesContent() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const jobId = searchParams.get('jobId') ?? '';

  const [applications, setApplications] = useState<ApplicationDTO[]>([]);
  const [jobs, setJobs] = useState<Array<{ id: string; title: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  // AI ranking (one job at a time): applicationId → rank entry.
  const [rankings, setRankings] = useState<Map<string, RankedCandidateDTO> | null>(null);
  const [rankLoading, setRankLoading] = useState(false);

  async function load() {
    try {
      const query = jobId ? `?jobId=${encodeURIComponent(jobId)}` : '';
      const [result, ownJobs] = await Promise.all([
        apiFetch<Paginated<ApplicationDTO>>(`/applications${query}`),
        apiFetch<Paginated<{ id: string; title: string; status: string }>>('/jobs/mine').catch(() => ({ items: [] })),
      ]);
      setApplications(result.items);
      setJobs(ownJobs.items.filter((job) => job.status !== 'draft'));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load candidates');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobId]);

  function onFilter(nextJobId: string) {
    setRankings(null); // ranking belongs to one job — reset on filter change
    const params = new URLSearchParams(searchParams.toString());
    if (nextJobId) params.set('jobId', nextJobId);
    else params.delete('jobId');
    router.replace(`${pathname}${params.toString() ? `?${params}` : ''}`);
  }

  async function onStatusChange(application: ApplicationDTO, status: ApplicationStatus) {
    setBusyId(application.id);
    setActionError(null);
    try {
      await apiFetch(`/applications/${application.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setApplications((current) =>
        current.map((item) => (item.id === application.id ? { ...item, status } : item)),
      );
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Status update failed');
    } finally {
      setBusyId(null);
    }
  }

  /** Ask the AI service to rank this job's applicants (best fit first). */
  async function onRank() {
    if (!jobId) return;
    setRankLoading(true);
    setActionError(null);
    try {
      const result = await apiFetch<RankedCandidateDTO[]>(
        `/recommendations/candidates?jobId=${encodeURIComponent(jobId)}`,
      );
      setRankings(new Map(result.map((entry) => [entry.applicationId, entry])));
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'AI ranking failed');
    } finally {
      setRankLoading(false);
    }
  }

  if (loading) {
    return (
      <main className="container py-8">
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
    <main className="container py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Candidates</h1>
          <p className="mt-1 text-muted-foreground">
            Everyone who applied to your jobs — move them through the pipeline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={jobId}
            onChange={(e) => onFilter(e.target.value)}
            className={`${selectClass} min-w-56`}
            aria-label="Filter by job"
          >
            <option value="">All jobs</option>
            {jobs.map((job) => (
              <option key={job.id} value={job.id}>
                {job.title}
              </option>
            ))}
          </select>
          {jobId && !rankings && (
            <Button size="sm" onClick={() => void onRank()} disabled={rankLoading}>
              <Sparkles className="mr-1.5 h-4 w-4" aria-hidden />
              {rankLoading ? 'Ranking…' : 'Rank applicants (AI)'}
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm" role="alert">
          <p className="text-destructive">{error}</p>
        </div>
      )}
      {actionError && (
        <p className="mt-4 rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      )}

      {!loading && !error && applications.length === 0 && (
        <Card className="mt-6">
          <CardContent className="py-10 text-center">
            <Users className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="mt-3 font-semibold">No applicants yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {jobId
                ? 'Nobody has applied to this listing so far.'
                : 'Publish a job and applications will land here.'}
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/employer/jobs">Go to my jobs</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {rankings && applications.length > 0 && (
        <div className="mt-6 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-medium">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden />
              AI ranking — best fit first
            </p>
            <Button variant="outline" size="sm" onClick={() => setRankings(null)}>
              Clear ranking
            </Button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Decision-support only: scores reflect profile fit against this listing, not a
            hiring verdict — review each applicant before deciding.
          </p>
        </div>
      )}

      {!loading && applications.length > 0 && (
        <div className="mt-6 space-y-3">
          {[...applications]
            .sort(
              (a, b) =>
                (rankings?.get(a.id)?.rank ?? Number.MAX_SAFE_INTEGER) -
                (rankings?.get(b.id)?.rank ?? Number.MAX_SAFE_INTEGER),
            )
            .map((application) => {
              const rank = rankings?.get(application.id);
              return (
                <div
                  key={application.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate font-semibold">
                        <Link href={`/employer/candidates/${application.id}`} className="hover:underline">
                          {application.candidate?.name ?? 'Candidate'}
                        </Link>
                      </h2>
                      {rank && (
                        <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                          #{rank.rank}
                        </span>
                      )}
                      <ApplicationStatusBadge status={application.status} />
                      {rank && <ScorePill score={rank.score} label="fit" />}
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {application.job?.title} · Applied {formatDate(application.createdAt)}
                      {application.candidate?.headline ? ` · ${application.candidate.headline}` : ''}
                    </p>
                    {rank && (
                      <p className="mt-1 max-w-2xl text-xs text-muted-foreground" title={rank.explanation}>
                        {rank.explanation}
                      </p>
                    )}
                    {application.resume && (
                      <a
                        href={apiUrl(application.resume.downloadUrl)}
                        className="mt-1 inline-block text-sm text-primary hover:underline"
                      >
                        {application.resume.originalName}
                      </a>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={application.status}
                      disabled={busyId === application.id}
                      onChange={(e) => void onStatusChange(application, e.target.value as ApplicationStatus)}
                      className={selectClass}
                      aria-label={`Status for ${application.candidate?.name ?? 'candidate'}`}
                    >
                      {APPLICATION_STATUSES.map((status) => (
                        <option key={status} value={status}>
                          {status.replace(/_/g, ' ')}
                        </option>
                      ))}
                    </select>
                    <Button asChild variant="outline" size="sm">
                      <Link href={`/employer/candidates/${application.id}`}>Open</Link>
                    </Button>
                  </div>
                </div>
              );
            })}
        </div>
      )}
    </main>
  );
}

export default function EmployerCandidatesPage() {
  return (
    <Suspense
      fallback={
        <main className="container py-8">
          <div className="h-8 w-64 animate-pulse rounded bg-muted" aria-hidden />
        </main>
      }
    >
      <CandidatesContent />
    </Suspense>
  );
}
