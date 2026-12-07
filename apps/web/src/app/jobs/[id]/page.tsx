'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Building2, CheckCircle2, Eye, MapPin, Sparkles } from 'lucide-react';
import type { ApplicationDTO, JobDTO, JobMatchDTO, Paginated, ResumeDTO } from '@recruit/shared-types';
import { ApplicationStatusBadge } from '@/components/applications/status-badge';
import { BreakdownBar, ScorePill, SkillChips } from '@/components/match/score-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  EMPLOYMENT_LABELS,
  EXPERIENCE_LABELS,
  WORKPLACE_LABELS,
  formatDate,
  formatFileSize,
  formatSalary,
} from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';
import { useAuth } from '@/providers/auth-provider';

const selectClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function JobDetailPage() {
  const params = useParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();

  const [job, setJob] = useState<JobDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Apply flow (jobseekers only).
  const [applied, setApplied] = useState<ApplicationDTO | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [coverLetter, setCoverLetter] = useState('');
  const [resumeId, setResumeId] = useState('');
  const [resumes, setResumes] = useState<ResumeDTO[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [applyError, setApplyError] = useState<string | null>(null);

  // AI compatibility score (jobseekers only — silently hidden for
  // drafts/hidden jobs or when the AI service is unavailable).
  const [match, setMatch] = useState<JobMatchDTO | null>(null);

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

  // Has the signed-in jobseeker already applied? (best-effort — the API
  // also guards duplicates with 409 on submit)
  useEffect(() => {
    if (authLoading || !user || user.role !== 'jobseeker') return;
    let cancelled = false;
    apiFetch<Paginated<ApplicationDTO>>(`/applications/mine?jobId=${params.id}`)
      .then((result) => {
        if (!cancelled && result.items.length > 0) setApplied(result.items[0]);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [authLoading, user, params.id]);

  // The "your match" score — jobseekers only, best-effort.
  useEffect(() => {
    if (!user || user.role !== 'jobseeker') return;
    let cancelled = false;
    apiFetch<JobMatchDTO>(`/jobs/${params.id}/match`)
      .then((result) => {
        if (!cancelled) setMatch(result);
      })
      .catch(() => {
        if (!cancelled) setMatch(null);
      });
    return () => {
      cancelled = true;
    };
  }, [user, params.id]);

  async function openApply() {
    setApplyError(null);
    setApplyOpen(true);
    try {
      const list = await apiFetch<ResumeDTO[]>('/resumes');
      setResumes(list);
    } catch {
      setResumes([]); // resume list is optional — applying without one works
    }
  }

  async function onSubmitApply(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setApplyError(null);
    try {
      const dto = await apiFetch<ApplicationDTO>('/applications', {
        method: 'POST',
        body: JSON.stringify({
          jobId: params.id,
          coverLetter: coverLetter.trim() || undefined,
          resumeId: resumeId || undefined,
        }),
      });
      setApplied(dto);
      setApplyOpen(false);
    } catch (err) {
      setApplyError(err instanceof ApiError ? err.message : 'Failed to submit application');
    } finally {
      setSubmitting(false);
    }
  }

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

  const isJobseeker = user?.role === 'jobseeker';

  function renderApplyBody() {
    if (authLoading) {
      return <div className="h-9 w-full animate-pulse rounded-md bg-muted" aria-hidden />;
    }

    if (!user) {
      return (
        <>
          <p className="text-sm text-muted-foreground">
            Sign in as a jobseeker to submit your application.
          </p>
          <Button asChild className="w-full">
            <Link href="/login">Log in to apply</Link>
          </Button>
        </>
      );
    }

    if (!isJobseeker) {
      return (
        <p className="text-sm text-muted-foreground">
          You&apos;re signed in as an {user.role}. Only jobseeker accounts can
          apply to listings — manage your own posts from the{' '}
          <Link href="/employer/jobs" className="text-primary hover:underline">
            employer dashboard
          </Link>
          .
        </p>
      );
    }

    if (applied) {
      return (
        <>
          <div className="flex items-center gap-2 text-sm font-medium text-green-600">
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Application submitted
          </div>
          <ApplicationStatusBadge status={applied.status} />
          <p className="text-sm text-muted-foreground">
            You applied on {formatDate(applied.createdAt)}. Track every stage from
            your applications page.
          </p>
          <Button asChild variant="outline" className="w-full">
            <Link href="/jobseeker/applications">Track my applications</Link>
          </Button>
        </>
      );
    }

    if (!applyOpen) {
      return (
        <>
          <p className="text-sm text-muted-foreground">
            Submit your resume and a short cover note — the employer reviews
            every application in their pipeline.
          </p>
          <Button className="w-full" onClick={() => void openApply()}>
            Apply now
          </Button>
        </>
      );
    }

    return (
      <form onSubmit={(e) => void onSubmitApply(e)} className="space-y-3">
        {applyError && (
          <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
            {applyError}
          </p>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="cover-letter">Cover letter (optional)</Label>
          <textarea
            id="cover-letter"
            className="flex min-h-28 w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            placeholder="Why are you a great fit for this role?"
            maxLength={5000}
            value={coverLetter}
            onChange={(e) => setCoverLetter(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="resume-pick">Resume (optional)</Label>
          <select
            id="resume-pick"
            className={selectClass}
            value={resumeId}
            onChange={(e) => setResumeId(e.target.value)}
          >
            <option value="">No resume attached</option>
            {resumes.map((resume) => (
              <option key={resume.id} value={resume.id}>
                {resume.originalName} ({formatFileSize(resume.size)})
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">
            Need to upload one?{' '}
            <Link href="/jobseeker/resume" className="text-primary hover:underline">
              Manage resumes
            </Link>
            .
          </p>
        </div>
        <div className="flex gap-2">
          <Button type="submit" className="flex-1" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit application'}
          </Button>
          <Button type="button" variant="ghost" onClick={() => setApplyOpen(false)} disabled={submitting}>
            Cancel
          </Button>
        </div>
      </form>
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
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>About the role</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {job.description}
            </p>
          </CardContent>
        </Card>

        <div className="space-y-6">
          {match && (
            <Card className="h-fit">
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="flex items-center gap-1.5 text-base">
                  <Sparkles className="h-4 w-4 text-primary" aria-hidden />
                  Your match
                </CardTitle>
                <ScorePill score={match.score} />
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  <BreakdownBar label="Skills" value={match.breakdown.skills} />
                  <BreakdownBar label="Experience" value={match.breakdown.experience} />
                  <BreakdownBar label="Education" value={match.breakdown.education} />
                </div>
                <SkillChips skillMatch={match.skillMatch} />
                <p className="text-xs text-muted-foreground">{match.explanation}</p>
              </CardContent>
            </Card>
          )}

          <Card className="h-fit">
            <CardHeader>
              <CardTitle>Apply</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">{renderApplyBody()}</CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
