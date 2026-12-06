'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { CompanyDTO } from '@recruit/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/services/api-client';

export default function EmployerCompanyPage() {
  const [company, setCompany] = useState<CompanyDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    apiFetch<CompanyDTO | null>('/companies/mine')
      .then((result) => {
        if (!cancelled) setCompany(result);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load company');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    const payload = {
      name: String(form.get('name') || ''),
      description: String(form.get('description') || '') || null,
      website: String(form.get('website') || '') || null,
      industry: String(form.get('industry') || '') || null,
      companySize: String(form.get('companySize') || '') || null,
      location: String(form.get('location') || '') || null,
      foundedYear: form.get('foundedYear') ? Number(form.get('foundedYear')) : null,
    };

    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const result = company
        ? await apiFetch<CompanyDTO>(`/companies/${company.id}`, {
            method: 'PATCH',
            body: JSON.stringify(payload),
          })
        : await apiFetch<CompanyDTO>('/companies', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
      setCompany(result);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save company');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="container max-w-3xl py-8">
        <div className="h-8 w-56 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 h-96 animate-pulse rounded-lg bg-muted" aria-hidden />
      </main>
    );
  }

  const isPending = company?.status === 'pending';

  return (
    <main className="container max-w-3xl py-8">
      <h1 className="text-2xl font-bold tracking-tight">My Company</h1>
      <p className="mt-1 text-muted-foreground">
        {company
          ? 'Keep your company profile accurate — it appears on every job listing.'
          : 'Create your company profile to start posting jobs.'}
      </p>

      {isPending && (
        <div
          className="mt-4 rounded-md border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-700"
          role="status"
        >
          Your company is <strong>pending admin verification</strong>. You can edit the
          profile now, but jobs can be posted once an admin verifies it.
        </div>
      )}
      {company?.status === 'rejected' && (
        <div
          className="mt-4 rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          role="alert"
        >
          This company profile was rejected by an admin. Adjust it and contact support
          to re-review.
        </div>
      )}
      {company?.status === 'active' && (
        <div
          className="mt-4 rounded-md border border-green-500/40 bg-green-500/10 px-4 py-3 text-sm text-green-700"
          role="status"
        >
          ✓ Verified — your company is listed publicly and can post jobs.
        </div>
      )}

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>{company ? 'Company profile' : 'Create company'}</CardTitle>
          <CardDescription>
            {company ? `Slug: ${company.slug}` : 'One company per employer account.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            {error && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            {saved && (
              <p className="rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600" role="status">
                Company saved.
              </p>
            )}

            <div className="space-y-2">
              <Label htmlFor="name">Company name *</Label>
              <Input
                id="name"
                name="name"
                required
                minLength={2}
                maxLength={120}
                placeholder="Acme Corp"
                defaultValue={company?.name ?? ''}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">About us</Label>
              <textarea
                id="description"
                name="description"
                rows={4}
                maxLength={5000}
                placeholder="What does your company do?"
                defaultValue={company?.description ?? ''}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="industry">Industry</Label>
                <Input
                  id="industry"
                  name="industry"
                  maxLength={80}
                  placeholder="Software"
                  defaultValue={company?.industry ?? ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  name="location"
                  maxLength={120}
                  placeholder="Kathmandu"
                  defaultValue={company?.location ?? ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="companySize">Company size</Label>
                <Input
                  id="companySize"
                  name="companySize"
                  maxLength={30}
                  placeholder="11-50 employees"
                  defaultValue={company?.companySize ?? ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="foundedYear">Founded year</Label>
                <Input
                  id="foundedYear"
                  name="foundedYear"
                  type="number"
                  min={1800}
                  max={2100}
                  defaultValue={company?.foundedYear ?? ''}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  name="website"
                  type="url"
                  placeholder="https://acme.example.com"
                  defaultValue={company?.website ?? ''}
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : company ? 'Save changes' : 'Create company'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
