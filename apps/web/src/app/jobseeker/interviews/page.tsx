'use client';

/**
 * Jobseeker's interviews — upcoming rounds first, with the meeting
 * details the employer shared. Rescheduling/cancelling is employer-side.
 */

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CalendarClock, MapPin, Video } from 'lucide-react';
import type { InterviewDTO, Paginated } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime } from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

const TYPE_LABELS = { phone: 'Phone', video: 'Video call', onsite: 'On-site' } as const;

const STATUS_STYLES: Record<string, string> = {
  scheduled: 'bg-amber-500/10 text-amber-700',
  completed: 'bg-green-500/10 text-green-600',
  cancelled: 'bg-muted text-muted-foreground',
};

const RESULT_LABELS = { passed: 'Passed', failed: 'Not selected', no_show: 'No show' } as const;

function isUpcoming(interview: InterviewDTO): boolean {
  return interview.status === 'scheduled' && new Date(interview.scheduledAt).getTime() >= Date.now();
}

export default function JobseekerInterviewsPage() {
  const [interviews, setInterviews] = useState<InterviewDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiFetch<Paginated<InterviewDTO>>('/interviews')
      .then((result) => {
        if (!cancelled) {
          setInterviews(result.items);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load interviews');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const upcoming = interviews.filter(isUpcoming);
  const past = interviews.filter((item) => !isUpcoming(item));

  if (loading) {
    return (
      <main className="container max-w-4xl py-8">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 space-y-3">
          {[0, 1].map((index) => (
            <div key={index} className="h-32 animate-pulse rounded-lg bg-muted" aria-hidden />
          ))}
        </div>
      </main>
    );
  }

  function renderInterview(interview: InterviewDTO) {
    return (
      <div key={interview.id} className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">
              {interview.job ? (
                <Link href={`/jobs/${interview.job.id}`} className="hover:underline">
                  {interview.job.title}
                </Link>
              ) : (
                'Interview'
              )}
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLES[interview.status] ?? ''}`}
            >
              {interview.status}
            </span>
            {interview.result && (
              <span className="text-xs font-medium text-muted-foreground">
                {RESULT_LABELS[interview.result]}
              </span>
            )}
          </div>
          <span className="text-sm font-medium">{TYPE_LABELS[interview.type]}</span>
        </div>

        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <CalendarClock className="h-4 w-4 shrink-0" aria-hidden />
          {formatDateTime(interview.scheduledAt)} · {interview.durationMinutes} min
        </p>
        {interview.location && (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
            {interview.type === 'video' ? (
              <Video className="h-4 w-4 shrink-0" aria-hidden />
            ) : (
              <MapPin className="h-4 w-4 shrink-0" aria-hidden />
            )}
            {interview.location.startsWith('http') ? (
              <a href={interview.location} className="text-primary hover:underline" target="_blank" rel="noreferrer">
                {interview.location}
              </a>
            ) : (
              interview.location
            )}
          </p>
        )}
        {interview.notes && (
          <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted px-3 py-2 text-sm">
            {interview.notes}
          </p>
        )}
      </div>
    );
  }

  return (
    <main className="container max-w-4xl py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Interviews</h1>
        <p className="mt-1 text-muted-foreground">
          Your scheduled rounds — join on time and bring what the employer asked for.
        </p>
      </div>

      {error && (
        <div className="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm" role="alert">
          <p className="text-destructive">{error}</p>
        </div>
      )}

      {!loading && !error && interviews.length === 0 && (
        <Card className="mt-6">
          <CardContent className="py-10 text-center">
            <CalendarClock className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="mt-3 font-semibold">No interviews yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              When an employer shortlists you and schedules a round, it shows up here.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/jobseeker/applications">Track my applications</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && upcoming.length > 0 && (
        <section className="mt-6">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Upcoming</h2>
          <div className="mt-3 space-y-3">{upcoming.map(renderInterview)}</div>
        </section>
      )}

      {!loading && past.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Past &amp; completed
          </h2>
          <div className="mt-3 space-y-3 opacity-90">{past.map(renderInterview)}</div>
        </section>
      )}
    </main>
  );
}
