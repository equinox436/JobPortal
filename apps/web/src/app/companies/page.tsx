'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState, type FormEvent } from 'react';
import { Building2, Search } from 'lucide-react';
import type { CompanyDTO, Paginated } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { apiFetch, ApiError } from '@/services/api-client';

function CompanyCard({ company }: { company: CompanyDTO }) {
  return (
    <Link
      href={`/jobs?company=${company.id}`}
      className="block rounded-lg border bg-card p-5 transition-colors hover:border-primary/50 hover:shadow-sm"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10">
          {company.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={company.logoUrl} alt="" className="h-10 w-10 rounded-md object-cover" />
          ) : (
            <Building2 className="h-5 w-5 text-primary" aria-hidden />
          )}
        </div>
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{company.name}</h2>
          <p className="text-sm text-muted-foreground">
            {[company.industry, company.location].filter(Boolean).join(' · ') || 'Company'}
          </p>
        </div>
      </div>
      {company.description && (
        <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{company.description}</p>
      )}
      <p className="mt-3 text-xs font-medium text-primary">View open jobs →</p>
    </Link>
  );
}

function CompanyDirectory() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const page = Number(searchParams.get('page') ?? '1');

  const [keyword, setKeyword] = useState(q);
  const [data, setData] = useState<Paginated<CompanyDTO> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => setKeyword(q), [q]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const qs = searchParams.toString();
    apiFetch<Paginated<CompanyDTO>>(`/companies${qs ? `?${qs}` : ''}`)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load companies');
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
    if (!keepPage) params.delete('page');
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateParams({ q: keyword });
  }

  const totalPages = data?.meta.totalPages ?? 1;

  return (
    <main className="container py-8">
      <h1 className="text-2xl font-bold tracking-tight">Companies</h1>
      <p className="mt-1 text-muted-foreground">Browse verified employers on RecruitHub.</p>

      <form onSubmit={onSearch} className="mt-6 flex gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            placeholder="Search by company or industry"
            className="pl-9"
            aria-label="Company search"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
        </div>
        <Button type="submit">Search</Button>
      </form>

      {error && (
        <p className="mt-6 rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      {loading && (
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3" aria-hidden>
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-36 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      )}

      {!loading && data && data.items.length === 0 && (
        <div className="mt-8 rounded-lg border bg-card p-8 text-center">
          <Building2 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <h2 className="mt-3 font-semibold">No companies found</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {q ? 'Try a different search term.' : 'Companies appear here after admin verification.'}
          </p>
        </div>
      )}

      {!loading && data && data.items.length > 0 && (
        <>
          <p className="mt-6 text-sm text-muted-foreground">
            {data.meta.total} compan{data.meta.total === 1 ? 'y' : 'ies'}
          </p>
          <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.items.map((company) => (
              <CompanyCard key={company.id} company={company} />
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

export default function CompaniesPage() {
  return (
    <Suspense
      fallback={
        <main className="container py-8">
          <div className="h-8 w-48 animate-pulse rounded bg-muted" aria-hidden />
        </main>
      }
    >
      <CompanyDirectory />
    </Suspense>
  );
}
