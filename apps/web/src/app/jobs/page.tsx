'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { BriefcaseBusiness, MapPin, Search } from 'lucide-react';
import type { EmploymentType, JobDTO, Paginated, WorkplaceType } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  EMPLOYMENT_LABELS,
  EXPERIENCE_LABELS,
  WORKPLACE_LABELS,
  formatDate,
  formatSalary,
} from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

const selectClass =
  'h-10 rounded-md border border-input bg-background px-3 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

function JobCard({ job }: { job: JobDTO }) {
  return (
    <Link
      href={`/jobs/${job.id}`}
      className="block rounded-lg border bg-card p-5 transition-colors hover:border-primary/50 hover:shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold leading-tight">{job.title}</h2>
          <p className="text-sm text-muted-foreground">{job.company?.name}</p>
        </div>
        <span className="text-sm font-medium text-primary">{formatSalary(job)}</span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" aria-hidden /> {job.location}
        </span>
        <span>·</span>
        <span>{WORKPLACE_LABELS[job.workplace]}</span>
        <span>·</span>
        <span>{EMPLOYMENT_LABELS[job.employmentType]}</span>
        <span>·</span>
        <span>{EXPERIENCE_LABELS[job.experienceLevel]}</span>
        <span>·</span>
        <span>Posted {formatDate(job.publishedAt)}</span>
      </div>

      {job.skills.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.skills.map((skill) => (
            <span
              key={skill.id}
              className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium"
            >
              {skill.name}
            </span>
          ))}
        </div>
      )}
    </Link>
  );
}

function JobSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // The URL is the source of state — results are shareable/bookmarkable.
  const q = searchParams.get('q') ?? '';
  const location = searchParams.get('location') ?? '';
  const employmentType = searchParams.get('employmentType') ?? '';
  const workplace = searchParams.get('workplace') ?? '';
  const experienceLevel = searchParams.get('experienceLevel') ?? '';
  const sort = searchParams.get('sort') ?? 'recent';
  const page = Number(searchParams.get('page') ?? '1');

  const [keyword, setKeyword] = useState(q);
  const [place, setPlace] = useState(location);
  const [data, setData] = useState<Paginated<JobDTO> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Keep the form in sync when the URL changes (back/forward navigation).
  useEffect(() => setKeyword(q), [q]);
  useEffect(() => setPlace(location), [location]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const qs = searchParams.toString();
    apiFetch<Paginated<JobDTO>>(`/jobs${qs ? `?${qs}` : ''}`)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Failed to load jobs');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  function updateParams(patch: Record<string, string>, keepPage = false) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    if (!keepPage) params.delete('page'); // filter change resets pagination
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateParams({ q: keyword, location: place });
  }

  const totalPages = data?.meta.totalPages ?? 1;

  return (
    <main className="container py-8">
      <h1 className="text-2xl font-bold tracking-tight">Find Jobs</h1>
      <p className="mt-1 text-muted-foreground">Search by title, location, salary, and skills.</p>

      <form onSubmit={onSearch} className="mt-6 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            placeholder="Job title or keywords"
            className="pl-9"
            aria-label="Job keywords"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
        </div>
        <div className="relative flex-1">
          <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="text"
            placeholder="Location"
            className="pl-9"
            aria-label="Location"
            value={place}
            onChange={(event) => setPlace(event.target.value)}
          />
        </div>
        <Button type="submit">Search</Button>
      </form>

      <div className="mt-4 flex flex-wrap gap-3">
        <select
          className={selectClass}
          aria-label="Employment type"
          value={employmentType}
          onChange={(event) => updateParams({ employmentType: event.target.value })}
        >
          <option value="">Any employment type</option>
          {(Object.entries(EMPLOYMENT_LABELS) as [EmploymentType, string][]).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          className={selectClass}
          aria-label="Workplace"
          value={workplace}
          onChange={(event) => updateParams({ workplace: event.target.value })}
        >
          <option value="">Any workplace</option>
          {(Object.entries(WORKPLACE_LABELS) as [WorkplaceType, string][]).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          className={selectClass}
          aria-label="Experience level"
          value={experienceLevel}
          onChange={(event) => updateParams({ experienceLevel: event.target.value })}
        >
          <option value="">Any experience level</option>
          {(Object.entries(EXPERIENCE_LABELS) as [string, string][]).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          className={selectClass}
          aria-label="Sort by"
          value={sort}
          onChange={(event) => updateParams({ sort: event.target.value })}
        >
          <option value="recent">Most recent</option>
          <option value="salary">Highest salary</option>
        </select>
      </div>

      {error && (
        <p className="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <div className="mt-8 space-y-3" aria-hidden>
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-28 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}

      {!loading && data && data.items.length === 0 && (
        <div className="mt-8 rounded-lg border bg-card p-8 text-center">
          <BriefcaseBusiness className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <h2 className="mt-3 font-semibold">No jobs match your search</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Try different keywords or clear some filters.
          </p>
          <Button variant="outline" className="mt-4" onClick={() => router.replace(pathname, { scroll: false })}>
            Clear all filters
          </Button>
        </div>
      )}

      {!loading && data && data.items.length > 0 && (
        <>
          <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">
            {data.meta.total} job{data.meta.total === 1 ? '' : 's'} found
          </p>
          <div className="mt-3 space-y-3">
            {data.items.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>

          {totalPages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-4" aria-label="Pagination">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => updateParams({ page: String(page - 1) }, true)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: String(page + 1) }, true)}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}
    </main>
  );
}

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <main className="container py-8">
          <div className="h-8 w-48 animate-pulse rounded bg-muted" aria-hidden />
        </main>
      }
    >
      <JobSearch />
    </Suspense>
  );
}
