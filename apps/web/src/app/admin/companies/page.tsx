'use client';

/**
 * Admin company moderation (Phase 7): the verification queue with
 * approve/reject inline. Pending companies cannot publish jobs until
 * verified; rejected ones can be re-approved later.
 */

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { CompanyDTO, Paginated } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { apiFetch, ApiError } from '@/services/api-client';

const controlClass =
  'h-9 rounded-md border border-input bg-background px-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const STATUS_STYLES: Record<string, string> = {
  pending: 'bg-amber-100 text-amber-800',
  active: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
};

function CompaniesContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const status = searchParams.get('status') ?? 'pending';

  const [result, setResult] = useState<Paginated<CompanyDTO> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    try {
      const query = status ? `?status=${encodeURIComponent(status)}&pageSize=50` : '?pageSize=50';
      setResult(await apiFetch<Paginated<CompanyDTO>>(`/admin/companies${query}`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load companies');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  function setStatus(next: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (next) params.set('status', next);
    else params.delete('status');
    router.replace(`${pathname}?${params.toString()}`);
  }

  async function updateStatus(company: CompanyDTO, next: 'active' | 'rejected') {
    setBusyId(company.id);
    setActionError(null);
    try {
      if (next === 'active' && company.status === 'pending') {
        await apiFetch(`/companies/${company.id}/verify`, { method: 'POST' });
      } else {
        await apiFetch(`/companies/${company.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ status: next }),
        });
      }
      await load();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Update failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Company moderation</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value || null)}
              className={controlClass}
              aria-label="Filter by status"
            >
              <option value="pending">Pending queue</option>
              <option value="active">Verified</option>
              <option value="rejected">Rejected</option>
              <option value="">All companies</option>
            </select>
            <span className="text-sm text-muted-foreground">
              {result ? `${result.meta.total} companies` : ''}
            </span>
          </div>

          {actionError && <p className="mt-3 text-sm text-destructive">{actionError}</p>}
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          {loading && <p className="mt-3 text-sm text-muted-foreground">Loading…</p>}

          {!loading && result && (
            <div className="mt-4 space-y-2">
              {result.items.length === 0 && (
                <p className="text-sm text-muted-foreground">No companies with this status.</p>
              )}
              {result.items.map((company) => (
                <div
                  key={company.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{company.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[company.industry, company.location, `joined ${formatDate(company.createdAt)}`]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLES[company.status] ?? ''}`}
                    >
                      {company.status}
                    </span>
                    {company.status === 'pending' && (
                      <>
                        <Button
                          size="sm"
                          disabled={busyId === company.id}
                          onClick={() => void updateStatus(company, 'active')}
                        >
                          {busyId === company.id ? 'Working…' : 'Approve'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === company.id}
                          onClick={() => void updateStatus(company, 'rejected')}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {company.status === 'rejected' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busyId === company.id}
                        onClick={() => void updateStatus(company, 'active')}
                      >
                        {busyId === company.id ? 'Working…' : 'Approve'}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Admin companies page — URL params live in <Suspense> (Next App Router). */
export default function AdminCompaniesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <CompaniesContent />
    </Suspense>
  );
}
