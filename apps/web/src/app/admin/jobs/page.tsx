'use client';

/**
 * Admin job moderation (Phase 7): every listing across all companies
 * with status, views, and applicant counts (read-only overview —
 * editing/removal happens through the owner's job screens).
 */

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { AdminJobDTO, Paginated } from '@recruit/shared-types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

const controlClass =
  'h-9 rounded-md border border-input bg-background px-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-gray-100 text-gray-600',
  published: 'bg-emerald-100 text-emerald-800',
  closed: 'bg-amber-100 text-amber-800',
  expired: 'bg-red-100 text-red-800',
};

function JobsContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const status = searchParams.get('status') ?? '';
  const q = searchParams.get('q') ?? '';

  const [search, setSearch] = useState(q);
  const [result, setResult] = useState<Paginated<AdminJobDTO> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const params = new URLSearchParams({ pageSize: '50' });
      if (status) params.set('status', status);
      if (q) params.set('q', q);
      setResult(await apiFetch<Paginated<AdminJobDTO>>(`/admin/jobs?${params.toString()}`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load jobs');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, q]);

  function updateParams(patch: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.replace(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Job moderation</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="flex flex-wrap items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              updateParams({ q: search.trim() || null });
            }}
          >
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title…"
              className={`${controlClass} w-56`}
              aria-label="Search jobs"
            />
            <select
              value={status}
              onChange={(event) => updateParams({ status: event.target.value || null })}
              className={controlClass}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="closed">Closed</option>
              <option value="expired">Expired</option>
            </select>
            <button
              type="submit"
              className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-sm hover:bg-muted"
            >
              Search
            </button>
          </form>

          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          {loading && <p className="mt-3 text-sm text-muted-foreground">Loading…</p>}

          {!loading && result && (
            <div className="mt-4 space-y-2">
              {result.items.length === 0 && (
                <p className="text-sm text-muted-foreground">No jobs match these filters.</p>
              )}
              {result.items.map((job) => (
                <div
                  key={job.jobId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{job.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {job.company?.name ?? 'Unknown company'} · listed {formatDate(job.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>{job.views} views</span>
                    <span>{job.applications} applicants</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLES[job.status] ?? ''}`}
                    >
                      {job.status}
                    </span>
                  </div>
                </div>
              ))}
              <p className="pt-1 text-xs text-muted-foreground">{result.meta.total} jobs total</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Admin jobs page — URL params live in <Suspense> (Next App Router). */
export default function AdminJobsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <JobsContent />
    </Suspense>
  );
}
