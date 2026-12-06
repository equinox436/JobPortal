'use client';

/**
 * Employer interviews — every round across the company's jobs.
 * Upcoming first: reschedule or cancel, then record feedback (which
 * advances the application to interview_completed).
 */

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CalendarClock, MapPin, Video } from 'lucide-react';
import { INTERVIEW_RESULTS, type InterviewDTO, type Paginated } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { formatDateTime } from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

const TYPE_LABELS = { phone: 'Phone', video: 'Video call', onsite: 'On-site' } as const;
const RESULT_LABELS = { passed: 'Passed', failed: 'Not selected', no_show: 'No show' } as const;

function isUpcoming(interview: InterviewDTO): boolean {
  return interview.status === 'scheduled' && new Date(interview.scheduledAt).getTime() >= Date.now();
}

export default function EmployerInterviewsPage() {
  const [interviews, setInterviews] = useState<InterviewDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    try {
      const result = await apiFetch<Paginated<InterviewDTO>>('/interviews');
      setInterviews(result.items);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load interviews');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function runAction(id: string, path: string, init: RequestInit, successMessage: string) {
    setBusyId(id);
    setActionError(null);
    try {
      await apiFetch(path, init);
      await load();
      return successMessage;
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Action failed');
      return null;
    } finally {
      setBusyId(null);
    }
  }

  function onReschedule(interview: InterviewDTO) {
    const next = window.prompt(
      'New date & time (e.g. 2026-12-15T14:30):',
      interview.scheduledAt.slice(0, 16),
    );
    if (!next) return;
    const when = new Date(next);
    if (Number.isNaN(when.getTime())) {
      setActionError('That is not a valid date/time.');
      return;
    }
    void runAction(
      interview.id,
      `/interviews/${interview.id}`,
      { method: 'PATCH', body: JSON.stringify({ scheduledAt: when.toISOString() }) },
      'Interview rescheduled',
    );
  }

  function onCancel(interview: InterviewDTO) {
    if (!window.confirm('Cancel this interview round? The candidate stays in the pipeline.')) return;
    void runAction(
      interview.id,
      `/interviews/${interview.id}`,
      { method: 'PATCH', body: JSON.stringify({ status: 'cancelled' }) },
      'Interview cancelled',
    );
  }

  function onFeedback(interview: InterviewDTO, result: (typeof INTERVIEW_RESULTS)[number]) {
    void runAction(
      interview.id,
      `/interviews/${interview.id}/feedback`,
      { method: 'POST', body: JSON.stringify({ result }) },
      'Feedback recorded',
    );
  }

  if (loading) {
    return (
      <main className="container max-w-4xl py-8">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-28 animate-pulse rounded-lg bg-muted" aria-hidden />
          ))}
        </div>
      </main>
    );
  }

  const upcoming = interviews.filter(isUpcoming);
  const past = interviews.filter((item) => !isUpcoming(item));

  function renderInterview(interview: InterviewDTO) {
    const busy = busyId === interview.id;
    return (
      <div key={interview.id} className="rounded-lg border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-semibold">
              {interview.candidate?.name ?? 'Candidate'}
            </h2>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                interview.status === 'scheduled'
                  ? 'bg-amber-500/10 text-amber-700'
                  : interview.status === 'completed'
                    ? 'bg-green-500/10 text-green-600'
                    : 'bg-muted text-muted-foreground'
              }`}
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

        <p className="mt-1 text-sm text-muted-foreground">
          <Link
            href={`/employer/candidates/${interview.applicationId}`}
            className="text-primary hover:underline"
          >
            {interview.job?.title ?? 'Application'}
          </Link>
          {' · '}
          {formatDateTime(interview.scheduledAt)} · {interview.durationMinutes} min
        </p>
        {interview.location && (
          <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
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
          <p className="mt-1 text-sm text-muted-foreground">Notes: {interview.notes}</p>
        )}
        {interview.feedback && (
          <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted px-3 py-2 text-sm">
            {interview.feedback}
          </p>
        )}

        {interview.status === 'scheduled' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {INTERVIEW_RESULTS.map((result) => (
              <Button
                key={result}
                size="sm"
                variant={result === 'passed' ? 'default' : 'outline'}
                disabled={busy}
                onClick={() => onFeedback(interview, result)}
              >
                Mark {RESULT_LABELS[result]}
              </Button>
            ))}
            <Button size="sm" variant="outline" disabled={busy} onClick={() => onReschedule(interview)}>
              Reschedule
            </Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => onCancel(interview)}>
              Cancel
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <main className="container max-w-4xl py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Interviews</h1>
        <p className="mt-1 text-muted-foreground">
          Every round across your jobs — schedule from the candidate&apos;s dossier, then record feedback here.
        </p>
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

      {!loading && !error && interviews.length === 0 && (
        <Card className="mt-6">
          <CardContent className="py-10 text-center">
            <CalendarClock className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="mt-3 font-semibold">No interviews yet</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Shortlist an applicant, then schedule their first round from the candidate dossier.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/employer/candidates">Review candidates</Link>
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
