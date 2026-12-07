'use client';

/**
 * Admin user directory (Phase 7): search/filter (URL-driven), role and
 * status badges, and suspend/reactivate actions. Suspending blocks the
 * account's next login; you cannot suspend yourself.
 */

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import type { AdminUserDTO, Paginated, UserRole, UserStatus } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate } from '@/lib/format';
import { useAuth } from '@/providers/auth-provider';
import { apiFetch, ApiError } from '@/services/api-client';

const controlClass =
  'h-9 rounded-md border border-input bg-background px-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const ROLE_STYLES: Record<UserRole, string> = {
  jobseeker: 'bg-blue-100 text-blue-800',
  employer: 'bg-violet-100 text-violet-800',
  admin: 'bg-amber-100 text-amber-800',
};

const STATUS_STYLES: Record<UserStatus, string> = {
  active: 'bg-emerald-100 text-emerald-800',
  suspended: 'bg-red-100 text-red-800',
  deleted: 'bg-gray-100 text-gray-600',
};

function UsersContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user: me } = useAuth();

  const q = searchParams.get('q') ?? '';
  const role = searchParams.get('role') ?? '';
  const status = searchParams.get('status') ?? '';
  const page = Number(searchParams.get('page') ?? '1');

  const [search, setSearch] = useState(q);
  const [result, setResult] = useState<Paginated<AdminUserDTO> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (q) params.set('q', q);
      if (role) params.set('role', role);
      if (status) params.set('status', status);
      setResult(await apiFetch<Paginated<AdminUserDTO>>(`/admin/users?${params.toString()}`));
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    setLoading(true);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, role, status, page]);

  function updateParams(patch: Record<string, string | null>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    if (!('page' in patch)) params.delete('page'); // any filter resets paging
    router.replace(`${pathname}?${params.toString()}`);
  }

  async function toggleStatus(target: AdminUserDTO) {
    const next = target.status === 'suspended' ? 'active' : 'suspended';
    setBusyId(target.id);
    setActionError(null);
    try {
      await apiFetch(`/admin/users/${target.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: next }),
      });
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
          <CardTitle>Users</CardTitle>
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
              placeholder="Search name or email…"
              className={`${controlClass} w-56`}
              aria-label="Search users"
            />
            <select
              value={role}
              onChange={(event) => updateParams({ role: event.target.value || null })}
              className={controlClass}
              aria-label="Filter by role"
            >
              <option value="">All roles</option>
              <option value="jobseeker">Jobseekers</option>
              <option value="employer">Employers</option>
              <option value="admin">Admins</option>
            </select>
            <select
              value={status}
              onChange={(event) => updateParams({ status: event.target.value || null })}
              className={controlClass}
              aria-label="Filter by status"
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
            <Button type="submit" variant="outline" size="sm">
              Search
            </Button>
          </form>

          {actionError && <p className="mt-3 text-sm text-destructive">{actionError}</p>}
          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
          {loading && <p className="mt-3 text-sm text-muted-foreground">Loading…</p>}

          {!loading && result && (
            <div className="mt-4 space-y-2">
              {result.items.length === 0 && (
                <p className="text-sm text-muted-foreground">No users match these filters.</p>
              )}
              {result.items.map((row) => (
                <div
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">
                      {row.name}
                      {me?.id === row.id && (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {row.email} · joined {formatDate(row.createdAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs capitalize ${ROLE_STYLES[row.role]}`}>
                      {row.role}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs capitalize ${STATUS_STYLES[row.status]}`}
                    >
                      {row.status}
                    </span>
                    {me?.id !== row.id && row.status !== 'deleted' && (
                      <Button
                        size="sm"
                        variant={row.status === 'suspended' ? 'outline' : 'destructive'}
                        disabled={busyId === row.id}
                        onClick={() => void toggleStatus(row)}
                      >
                        {busyId === row.id
                          ? 'Working…'
                          : row.status === 'suspended'
                            ? 'Reactivate'
                            : 'Suspend'}
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              {result.meta.totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-sm">
                  <span className="text-muted-foreground">
                    Page {result.meta.page} of {result.meta.totalPages} · {result.meta.total} users
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => updateParams({ page: String(page - 1) })}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= result.meta.totalPages}
                      onClick={() => updateParams({ page: String(page + 1) })}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/** Admin users page — URL params live in <Suspense> (Next App Router). */
export default function AdminUsersPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
      <UsersContent />
    </Suspense>
  );
}
