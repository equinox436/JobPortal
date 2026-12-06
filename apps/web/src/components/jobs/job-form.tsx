'use client';

import { useEffect, useState, type FormEvent } from 'react';
import type { EmploymentType, ExperienceLevel, JobDTO, Skill, WorkplaceType } from '@recruit/shared-types';
import { EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, WORKPLACE_TYPES } from '@recruit/shared-types';
import { SkillPicker } from '@/components/skills/skill-picker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { apiFetch } from '@/services/api-client';

const selectClass =
  'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export interface JobFormValues {
  title: string;
  description: string;
  location: string;
  workplace: WorkplaceType;
  employmentType: EmploymentType;
  experienceLevel: ExperienceLevel;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: 'hour' | 'month' | 'year';
  skillIds: string[];
}

interface JobFormProps {
  /** Existing job for edit mode; undefined for create. */
  initial?: JobDTO;
  onSubmit: (values: JobFormValues) => Promise<void>;
  submitting: boolean;
  error: string | null;
  submitLabel: string;
}

/** Shared create/edit form for job listings (skills dictionary included). */
export function JobForm({ initial, onSubmit, submitting, error, submitLabel }: JobFormProps) {
  const [dictionary, setDictionary] = useState<Skill[]>([]);
  const [skillIds, setSkillIds] = useState<string[]>(initial?.skills.map((skill) => skill.id) ?? []);

  useEffect(() => {
    apiFetch<Skill[]>('/skills')
      .then(setDictionary)
      .catch(() => setDictionary([])); // form still works without chips
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);

    await onSubmit({
      title: String(form.get('title') || ''),
      description: String(form.get('description') || ''),
      location: String(form.get('location') || ''),
      workplace: String(form.get('workplace')) as WorkplaceType,
      employmentType: String(form.get('employmentType')) as EmploymentType,
      experienceLevel: String(form.get('experienceLevel')) as ExperienceLevel,
      salaryMin: form.get('salaryMin') ? Number(form.get('salaryMin')) : null,
      salaryMax: form.get('salaryMax') ? Number(form.get('salaryMax')) : null,
      salaryPeriod: String(form.get('salaryPeriod')) as 'hour' | 'month' | 'year',
      skillIds,
    });
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <div className="space-y-2">
        <Label htmlFor="title">Job title *</Label>
        <Input
          id="title"
          name="title"
          required
          minLength={3}
          maxLength={160}
          placeholder="Senior Backend Engineer"
          defaultValue={initial?.title ?? ''}
          disabled={submitting}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">Description *</Label>
        <textarea
          id="description"
          name="description"
          required
          rows={8}
          minLength={20}
          maxLength={20000}
          placeholder="Responsibilities, requirements, benefits…"
          defaultValue={initial?.description ?? ''}
          disabled={submitting}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="location">Location *</Label>
          <Input
            id="location"
            name="location"
            required
            maxLength={120}
            placeholder="Kathmandu"
            defaultValue={initial?.location ?? ''}
            disabled={submitting}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="workplace">Workplace</Label>
          <select
            id="workplace"
            name="workplace"
            className={selectClass}
            defaultValue={initial?.workplace ?? 'onsite'}
            disabled={submitting}
          >
            {WORKPLACE_TYPES.map((value) => (
              <option key={value} value={value}>
                {value === 'onsite' ? 'On-site' : value === 'hybrid' ? 'Hybrid' : 'Remote'}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="employmentType">Employment type</Label>
          <select
            id="employmentType"
            name="employmentType"
            className={selectClass}
            defaultValue={initial?.employmentType ?? 'full_time'}
            disabled={submitting}
          >
            {EMPLOYMENT_TYPES.map((value) => (
              <option key={value} value={value}>
                {value.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="experienceLevel">Experience level</Label>
          <select
            id="experienceLevel"
            name="experienceLevel"
            className={selectClass}
            defaultValue={initial?.experienceLevel ?? 'mid'}
            disabled={submitting}
          >
            {EXPERIENCE_LEVELS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="salaryMin">Salary min</Label>
          <Input
            id="salaryMin"
            name="salaryMin"
            type="number"
            min={0}
            placeholder="80000"
            defaultValue={initial?.salaryMin ?? ''}
            disabled={submitting}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="salaryMax">Salary max</Label>
          <Input
            id="salaryMax"
            name="salaryMax"
            type="number"
            min={0}
            placeholder="140000"
            defaultValue={initial?.salaryMax ?? ''}
            disabled={submitting}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="salaryPeriod">Salary period</Label>
          <select
            id="salaryPeriod"
            name="salaryPeriod"
            className={selectClass}
            defaultValue={initial?.salaryPeriod ?? 'month'}
            disabled={submitting}
          >
            <option value="hour">per hour</option>
            <option value="month">per month</option>
            <option value="year">per year</option>
          </select>
        </div>
      </div>

      <SkillPicker skills={dictionary} selected={skillIds} onChange={setSkillIds} max={20} />

      <div className="flex justify-end">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
