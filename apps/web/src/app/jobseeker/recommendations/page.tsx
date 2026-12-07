'use client';

/**
 * AI recommendations — explainable job matches for your profile.
 *
 * Scores come from the internal AI service (GET /recommendations/jobs)
 * and are decision-support only: every card shows the matched/missing
 * skills and the explanation behind the number.
 */

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Building2, MapPin, Sparkles, Target, UserRound } from 'lucide-react';
import type { JobRecommendationDTO } from '@recruit/shared-types';
import { ScorePill, SkillChips } from '@/components/match/score-parts';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  EMPLOYMENT_LABELS,
  WORKPLACE_LABELS,
  formatDate,
  formatSalary,
} from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

interface RecommendationsPayload {
  items: JobRecommendationDTO[];
  profileComplete: boolean;
}

export default function JobseekerRecommendationsPage() {
  const [payload, setPayload] = useState<RecommendationsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiFetch<RecommendationsPayload>('/recommendations/jobs?topN=12');
      setPayload(result);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load recommendations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load, attempt]);

  if (loading) {
    return (
      <main className="container max-w-4xl py-8">
        <div className="h-8 w-72 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-40 animate-pulse rounded-lg bg-muted" aria-hidden />
          ))}
        </div>
      </main>
    );
  }

  const items = payload?.items ?? [];
  const profileComplete = payload?.profileComplete ?? false;
  const unavailable = error !== null && error.toLowerCase().includes('unavailable');

  return (
    <main className="container max-w-4xl py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden />
            Recommended for you
          </h1>
          <p className="mt-1 text-muted-foreground">
            Ranked by how well each listing fits your skills and experience — inspect the
            breakdown before you apply.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setAttempt((n) => n + 1)}>
          Refresh
        </Button>
      </div>

      {!profileComplete && !error && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">
          <p className="flex items-center gap-2 text-amber-700">
            <Target className="h-4 w-4 shrink-0" aria-hidden />
            Your profile has no skills yet — matches are based on very little signal.
          </p>
          <Button asChild size="sm" variant="outline">
            <Link href="/jobseeker/profile">Add skills to your profile</Link>
          </Button>
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm" role="alert">
          <p className="text-destructive">
            {unavailable
              ? 'AI matching is temporarily unavailable — the scoring service may be starting up. Try again in a moment.'
              : error}
          </p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => setAttempt((n) => n + 1)}>
            Retry
          </Button>
        </div>
      )}

      {!error && items.length === 0 && (
        <Card className="mt-6">
          <CardContent className="py-10 text-center">
            <Sparkles className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
            <h2 className="mt-3 font-semibold">No recommendations right now</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Either there are no published jobs to score, or you have already applied to all
              of them. Keep your profile fresh and check back.
            </p>
            <Button asChild variant="outline" className="mt-4">
              <Link href="/jobs">Browse all jobs</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!error && items.length > 0 && (
        <div className="mt-6 space-y-4">
          {items.map((item) => (
            <div key={item.job.id} className="rounded-lg border bg-card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">
                      <Link href={`/jobs/${item.job.id}`} className="hover:underline">
                        {item.job.title}
                      </Link>
                    </h2>
                    <ScorePill score={item.score} />
                  </div>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3.5 w-3.5" aria-hidden />
                      {item.job.company?.name}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden />
                      {item.job.location}
                    </span>
                    <span>{WORKPLACE_LABELS[item.job.workplace]}</span>
                    <span>{EMPLOYMENT_LABELS[item.job.employmentType]}</span>
                    <span>{formatSalary(item.job)}</span>
                    <span>Posted {formatDate(item.job.publishedAt)}</span>
                  </p>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link href={`/jobs/${item.job.id}`}>View job</Link>
                </Button>
              </div>

              <div className="mt-3 space-y-2">
                <SkillChips skillMatch={item.skillMatch} />
                <p className="text-xs text-muted-foreground">{item.explanation}</p>
              </div>
            </div>
          ))}

          <p className="flex items-start gap-2 text-xs text-muted-foreground">
            <UserRound className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            Scores are decision-support only — they explain fit against your profile, never a
            hiring decision. Final choices always stay with people.
          </p>
        </div>
      )}
    </main>
  );
}
