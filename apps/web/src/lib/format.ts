import type {
  EmploymentType,
  ExperienceLevel,
  JobDTO,
  WorkplaceType,
} from '@recruit/shared-types';

/** Human labels for enum values used across pages. */
export const EMPLOYMENT_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full-time',
  part_time: 'Part-time',
  contract: 'Contract',
  internship: 'Internship',
  temporary: 'Temporary',
};

export const WORKPLACE_LABELS: Record<WorkplaceType, string> = {
  onsite: 'On-site',
  hybrid: 'Hybrid',
  remote: 'Remote',
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  entry: 'Entry',
  junior: 'Junior',
  mid: 'Mid',
  senior: 'Senior',
  lead: 'Lead',
  executive: 'Executive',
};

/** "NPR 80,000 – 140,000/mo" or "Negotiable" when no range is set. */
export function formatSalary(job: Pick<JobDTO, 'salaryMin' | 'salaryMax' | 'currency' | 'salaryPeriod'>): string {
  if (job.salaryMin == null && job.salaryMax == null) return 'Negotiable';

  const suffix = job.salaryPeriod === 'year' ? '/yr' : job.salaryPeriod === 'month' ? '/mo' : '/hr';
  const fmt = (n: number) => n.toLocaleString('en-US');

  if (job.salaryMin != null && job.salaryMax != null) {
    return `${job.currency} ${fmt(job.salaryMin)} – ${fmt(job.salaryMax)}${suffix}`;
  }
  const only = (job.salaryMin ?? job.salaryMax) as number;
  return job.salaryMin != null
    ? `${job.currency} ${fmt(only)}+${suffix}`
    : `${job.currency} up to ${fmt(only)}${suffix}`;
}

/** ISO timestamp → "Dec 5, 2026". */
export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
