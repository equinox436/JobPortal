'use client';

/**
 * Candidate dossier — cover letter, resume, status history, pipeline
 * actions, and interview rounds with feedback forms. This is the ATS
 * workbench: every action moves the pipeline through the API (which
 * enforces the transition matrix and records the audit trail).
 */

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  FileText,
  History,
  Trash2,
} from 'lucide-react';
import {
  APPLICATION_STATUS_TRANSITIONS,
  INTERVIEW_RESULTS,
  INTERVIEW_TYPES,
  type ApplicationDTO,
  type ApplicationStatus,
  type ApplicationStatusHistoryDTO,
  type InterviewDTO,
  type Paginated,
} from '@recruit/shared-types';
import { ApplicationStatusBadge } from '@/components/applications/status-badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatDateTime, formatFileSize } from '@/lib/format';
import { apiFetch, ApiError, apiUrl } from '@/services/api-client';

const selectClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const TYPE_LABELS = { phone: 'Phone', video: 'Video call', onsite: 'On-site' } as const;
const RESULT_LABELS = { passed: 'Passed', failed: 'Not selected', no_show: 'No show' } as const;

export default function CandidateDetailPage() {
  const params = useParams<{ id: string }>();
  const [application, setApplication] = useState<ApplicationDTO | null>(null);
  const [history, setHistory] = useState<ApplicationStatusHistoryDTO[]>([]);
  const [interviews, setInterviews] = useState<InterviewDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Schedule-interview form state.
  const [showSchedule, setShowSchedule] = useState(false);
  const [ivType, setIvType] = useState<(typeof INTERVIEW_TYPES)[number]>('video');
  const [ivWhen, setIvWhen] = useState('');
  const [ivDuration, setIvDuration] = useState(45);
  const [ivLocation, setIvLocation] = useState('');
  const [ivNotes, setIvNotes] = useState('');

  const load = useCallback(async () => {
    try {
      const [detail, audit, rounds] = await Promise.all([
        apiFetch<ApplicationDTO>(`/applications/${params.id}`),
        apiFetch<ApplicationStatusHistoryDTO[]>(`/applications/${params.id}/history`),
        apiFetch<Paginated<InterviewDTO>>(`/interviews?applicationId=${params.id}`),
      ]);
      setApplication(detail);
      setHistory(audit);
      setInterviews(rounds.items);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load candidate');
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function moveTo(status: ApplicationStatus) {
    if (!application) return;
    const label = status.replace(/_/g, ' ');
    if (status === 'rejected' && !window.confirm('Reject this candidate? This cannot be undone.')) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiFetch(`/applications/${application.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setApplication((current) => (current ? { ...current, status } : current));
      const audit = await apiFetch<ApplicationStatusHistoryDTO[]>(
        `/applications/${application.id}/history`,
      );
      setHistory(audit);
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : `Failed to move to ${label}`,
      );
    } finally {
      setBusy(false);
    }
  }

  async function onSchedule(event: FormEvent) {
    event.preventDefault();
    if (!application) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiFetch('/interviews', {
        method: 'POST',
        body: JSON.stringify({
          applicationId: application.id,
          type: ivType,
          scheduledAt: new Date(ivWhen).toISOString(),
          durationMinutes: ivDuration,
          location: ivLocation || undefined,
          notes: ivNotes || undefined,
        }),
      });
      setShowSchedule(false);
      setIvWhen('');
      setIvLocation('');
      setIvNotes('');
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Scheduling failed');
    } finally {
      setBusy(false);
    }
  }

  async function onFeedback(interviewId: string, result: (typeof INTERVIEW_RESULTS)[number]) {
    setBusy(true);
    setActionError(null);
    try {
      await apiFetch(`/interviews/${interviewId}/feedback`, {
        method: 'POST',
        body: JSON.stringify({ result }),
      });
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Feedback failed');
    } finally {
      setBusy(false);
    }
  }

  async function onCancelInterview(interviewId: string) {
    if (!window.confirm('Cancel this interview round? The candidate stays in the pipeline.')) return;
    setBusy(true);
    setActionError(null);
    try {
      await apiFetch(`/interviews/${interviewId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Cancel failed');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="container max-w-5xl py-8">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="h-96 animate-pulse rounded-lg bg-muted" aria-hidden />
          <div className="h-64 animate-pulse rounded-lg bg-muted" aria-hidden />
        </div>
      </main>
    );
  }

  if (error || !application) {
    return (
      <main className="container max-w-5xl py-8">
        <div className="rounded-lg border bg-card p-8 text-center">
          <h1 className="text-xl font-semibold">Candidate not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error ?? 'This application may have been removed.'}</p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/employer/candidates">Back to candidates</Link>
          </Button>
        </div>
      </main>
    );
  }

  const allowedTargets = APPLICATION_STATUS_TRANSITIONS[application.status];
  const canSchedule =
    application.status === 'shortlisted' || application.status === 'interview_scheduled';

  return (
    <main className="container max-w-5xl py-8">
      <Link
        href="/employer/candidates"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Back to candidates
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">
              {application.candidate?.name ?? 'Candidate'}
            </h1>
            <ApplicationStatusBadge status={application.status} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Applied {formatDateTime(application.createdAt)} to{' '}
            <Link href={`/jobs/${application.jobId}`} className="text-primary hover:underline">
              {application.job?.title ?? 'this job'}
            </Link>
            {application.job?.company ? ` at ${application.job.company.name}` : ''}
          </p>
          {application.candidate?.headline && (
            <p className="mt-0.5 text-sm text-muted-foreground">{application.candidate.headline}</p>
          )}
          {application.candidate?.location && (
            <p className="mt-0.5 text-sm text-muted-foreground">{application.candidate.location}</p>
          )}
        </div>
        {application.resume && (
          <Button asChild variant="outline">
            <a href={apiUrl(application.resume.downloadUrl)}>
              <FileText className="mr-1.5 h-4 w-4" aria-hidden />
              {application.resume.originalName} ({formatFileSize(application.resume.size)})
            </a>
          </Button>
        )}
      </header>

      {actionError && (
        <p className="mt-4 rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {actionError}
        </p>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_300px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Cover letter</CardTitle>
            </CardHeader>
            <CardContent>
              {application.coverLetter ? (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {application.coverLetter}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">No cover letter was included.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Interview rounds</CardTitle>
              {canSchedule && !showSchedule && (
                <Button size="sm" onClick={() => setShowSchedule(true)} disabled={busy}>
                  <CalendarPlus className="mr-1.5 h-4 w-4" aria-hidden /> Schedule
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {showSchedule && (
                <form onSubmit={onSchedule} className="space-y-3 rounded-md border p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="iv-type">Type</Label>
                      <select
                        id="iv-type"
                        value={ivType}
                        onChange={(e) => setIvType(e.target.value as typeof ivType)}
                        className={selectClass}
                      >
                        {INTERVIEW_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {TYPE_LABELS[type]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="iv-when">Date &amp; time</Label>
                      <Input
                        id="iv-when"
                        type="datetime-local"
                        required
                        value={ivWhen}
                        onChange={(e) => setIvWhen(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="iv-duration">Duration (minutes)</Label>
                      <Input
                        id="iv-duration"
                        type="number"
                        min={15}
                        max={480}
                        step={5}
                        required
                        value={ivDuration}
                        onChange={(e) => setIvDuration(Number(e.target.value))}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="iv-location">Meeting link / place</Label>
                      <Input
                        id="iv-location"
                        placeholder="https://meet.example.com/…"
                        value={ivLocation}
                        onChange={(e) => setIvLocation(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="iv-notes">Notes for the candidate</Label>
                    <Input
                      id="iv-notes"
                      placeholder="What should they prepare?"
                      value={ivNotes}
                      onChange={(e) => setIvNotes(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="submit" size="sm" disabled={busy}>
                      {busy ? 'Scheduling…' : 'Schedule interview'}
                    </Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => setShowSchedule(false)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              )}

              {interviews.length === 0 && !showSchedule && (
                <p className="text-sm text-muted-foreground">
                  No rounds yet — shortlist the candidate, then schedule one.
                </p>
              )}

              {interviews.map((iv) => (
                <div key={iv.id} className="rounded-md border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{TYPE_LABELS[iv.type]}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          iv.status === 'scheduled'
                            ? 'bg-amber-500/10 text-amber-700'
                            : iv.status === 'completed'
                              ? 'bg-green-500/10 text-green-600'
                              : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {iv.status}
                      </span>
                      {iv.result && (
                        <span className="text-xs font-medium text-muted-foreground">
                          {RESULT_LABELS[iv.result]}
                        </span>
                      )}
                    </div>
                    <span className="text-sm text-muted-foreground">
                      {formatDateTime(iv.scheduledAt)} · {iv.durationMinutes} min
                    </span>
                  </div>
                  {iv.location && (
                    <p className="mt-1 text-sm text-muted-foreground">{iv.location}</p>
                  )}
                  {iv.notes && <p className="mt-1 text-sm text-muted-foreground">{iv.notes}</p>}
                  {iv.feedback && (
                    <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted px-3 py-2 text-sm">
                      {iv.feedback}
                    </p>
                  )}

                  {iv.status === 'scheduled' && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {INTERVIEW_RESULTS.map((result) => (
                        <Button
                          key={result}
                          size="sm"
                          variant={result === 'passed' ? 'default' : 'outline'}
                          disabled={busy}
                          onClick={() => void onFeedback(iv.id, result)}
                        >
                          Mark {RESULT_LABELS[result]}
                        </Button>
                      ))}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void onCancelInterview(iv.id)}
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden /> Cancel round
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Pipeline actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {allowedTargets.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  This application is closed — no further moves.
                </p>
              )}
              {allowedTargets.map((target) => (
                <Button
                  key={target}
                  className="w-full justify-start"
                  variant={target === 'rejected' ? 'destructive' : 'outline'}
                  disabled={busy}
                  onClick={() => void moveTo(target)}
                >
                  {target === 'rejected' ? (
                    <Trash2 className="mr-1.5 h-4 w-4" aria-hidden />
                  ) : (
                    <ArrowRight className="mr-1.5 h-4 w-4" aria-hidden />
                  )}
                  Move to {target.replace(/_/g, ' ')}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <History className="h-4 w-4 text-muted-foreground" aria-hidden />
              <CardTitle>Status history</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-3">
                {history.map((entry) => (
                  <li key={entry.id} className="text-sm">
                    <p className="font-medium">{entry.toStatus.replace(/_/g, ' ')}</p>
                    <p className="text-muted-foreground">
                      {formatDateTime(entry.changedAt)}
                      {entry.changedByName ? ` · ${entry.changedByName}` : ''}
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p className="font-medium">{application.candidate?.name}</p>
              <p className="text-muted-foreground">{application.candidate?.email}</p>
              {application.candidate?.location && (
                <p className="text-muted-foreground">{application.candidate.location}</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
