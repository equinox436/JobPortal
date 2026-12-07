'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { EducationLevel, JobseekerProfileDTO, Skill } from '@recruit/shared-types';
import { EDUCATION_LEVELS } from '@recruit/shared-types';
import { SkillPicker } from '@/components/skills/skill-picker';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch, ApiError } from '@/services/api-client';

const EDUCATION_LABELS: Record<EducationLevel, string> = {
  none: 'No formal degree',
  secondary: 'Secondary school',
  bachelors: "Bachelor's degree",
  masters: "Master's degree",
  doctorate: 'Doctorate',
};

const selectClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export default function JobseekerProfilePage() {
  const [profile, setProfile] = useState<JobseekerProfileDTO | null>(null);
  const [dictionary, setDictionary] = useState<Skill[]>([]);
  const [skillIds, setSkillIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiFetch<JobseekerProfileDTO>('/jobseekers/profile'),
      apiFetch<Skill[]>('/skills'),
    ])
      .then(([nextProfile, skills]) => {
        if (cancelled) return;
        setProfile(nextProfile);
        setSkillIds(nextProfile.skills.map((skill) => skill.id));
        setDictionary(skills);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Failed to load profile');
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
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const updated = await apiFetch<JobseekerProfileDTO>('/jobseekers/profile', {
        method: 'PUT',
        body: JSON.stringify({
          headline: String(form.get('headline') || '') || null,
          summary: String(form.get('summary') || '') || null,
          location: String(form.get('location') || '') || null,
          phone: String(form.get('phone') || '') || null,
          experienceYears: Number(form.get('experienceYears') || 0),
          educationLevel: String(form.get('educationLevel') || '') || null,
          links: {
            linkedin: String(form.get('linkedin') || '') || undefined,
            github: String(form.get('github') || '') || undefined,
            website: String(form.get('website') || '') || undefined,
          },
        }),
      });
      await apiFetch('/jobseekers/profile/skills', {
        method: 'PUT',
        body: JSON.stringify({ skillIds }),
      });
      setProfile({ ...updated, skills: dictionary.filter((skill) => skillIds.includes(skill.id)) });
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="container max-w-3xl py-8">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" aria-hidden />
        <div className="mt-4 h-96 animate-pulse rounded-lg bg-muted" aria-hidden />
      </main>
    );
  }

  return (
    <main className="container max-w-3xl py-8">
      <h1 className="text-2xl font-bold tracking-tight">My Profile</h1>
      <p className="mt-1 text-muted-foreground">
        Structured details power your AI job recommendations (Phase 6).
      </p>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Profile details</CardTitle>
          <CardDescription>Headline, experience, education, and links.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={onSubmit}>
            {error && (
              <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
                {error}
              </p>
            )}
            {saved && (
              <p
                className="rounded-md bg-green-500/10 px-3 py-2 text-sm text-green-600"
                role="status"
              >
                Profile saved.
              </p>
            )}

            <div className="space-y-2">
              <Label htmlFor="headline">Headline</Label>
              <Input
                id="headline"
                name="headline"
                placeholder="Senior Backend Engineer"
                maxLength={160}
                defaultValue={profile?.headline ?? ''}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="summary">Summary</Label>
              <textarea
                id="summary"
                name="summary"
                maxLength={5000}
                rows={4}
                placeholder="A short paragraph about your experience and what you are looking for…"
                defaultValue={profile?.summary ?? ''}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  name="location"
                  placeholder="Kathmandu"
                  maxLength={120}
                  defaultValue={profile?.location ?? ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input
                  id="phone"
                  name="phone"
                  placeholder="+977-98XXXXXXXX"
                  maxLength={30}
                  defaultValue={profile?.phone ?? ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="experienceYears">Years of experience</Label>
                <Input
                  id="experienceYears"
                  name="experienceYears"
                  type="number"
                  min={0}
                  max={60}
                  defaultValue={profile?.experienceYears ?? 0}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="educationLevel">Education</Label>
                <select
                  id="educationLevel"
                  name="educationLevel"
                  className={selectClass}
                  defaultValue={profile?.educationLevel ?? ''}
                >
                  <option value="">Prefer not to say</option>
                  {EDUCATION_LEVELS.map((level) => (
                    <option key={level} value={level}>
                      {EDUCATION_LABELS[level]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="linkedin">LinkedIn</Label>
                <Input
                  id="linkedin"
                  name="linkedin"
                  type="url"
                  placeholder="https://linkedin.com/in/you"
                  defaultValue={profile?.links.linkedin ?? ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="github">GitHub</Label>
                <Input
                  id="github"
                  name="github"
                  type="url"
                  placeholder="https://github.com/you"
                  defaultValue={profile?.links.github ?? ''}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="website">Website</Label>
                <Input
                  id="website"
                  name="website"
                  type="url"
                  placeholder="https://yoursite.dev"
                  defaultValue={profile?.links.website ?? ''}
                />
              </div>
            </div>

            <SkillPicker
              skills={dictionary}
              selected={skillIds}
              onChange={setSkillIds}
              max={30}
            />

            <div className="flex justify-end">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save profile'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
