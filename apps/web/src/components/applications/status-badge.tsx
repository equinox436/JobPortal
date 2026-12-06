import type { ApplicationStatus } from '@recruit/shared-types';

/** Human labels + color variants for pipeline stages (ATS). */
const STYLES: Record<ApplicationStatus, { label: string; className: string }> = {
  applied: { label: 'Applied', className: 'bg-muted text-muted-foreground' },
  under_review: { label: 'Under review', className: 'bg-sky-500/10 text-sky-600' },
  shortlisted: { label: 'Shortlisted', className: 'bg-violet-500/10 text-violet-600' },
  interview_scheduled: { label: 'Interview scheduled', className: 'bg-amber-500/10 text-amber-700' },
  interview_completed: { label: 'Interview done', className: 'bg-cyan-500/10 text-cyan-700' },
  hired: { label: 'Hired', className: 'bg-green-500/10 text-green-600' },
  rejected: { label: 'Not selected', className: 'bg-destructive/10 text-destructive' },
};

/** Colored pill for an application's pipeline stage. */
export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  const style = STYLES[status];
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${style.className}`}>
      {style.label}
    </span>
  );
}

/** Label for an application stage (used in selects too). */
export const APPLICATION_STATUS_LABELS = Object.fromEntries(
  Object.entries(STYLES).map(([key, value]) => [key, value.label]),
) as Record<ApplicationStatus, string>;
