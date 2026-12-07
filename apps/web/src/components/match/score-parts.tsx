/**
 * Shared presentation for AI scores (Phase 6). Scores are
 * decision-support: always pair the number with the matched/missing
 * criteria so users can inspect *why*.
 */

import type { SkillMatchDTO } from '@recruit/shared-types';

/** Colored "88% match" pill — green strong, amber partial, muted weak. */
export function ScorePill({ score, label = 'match' }: { score: number; label?: string }) {
  const rounded = Math.round(score);
  const tone =
    rounded >= 70
      ? 'bg-green-500/10 text-green-600'
      : rounded >= 40
        ? 'bg-amber-500/10 text-amber-700'
        : 'bg-muted text-muted-foreground';

  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>
      {rounded}% {label}
    </span>
  );
}

/** Matched skills (solid) and missing skills (outlined in red). */
export function SkillChips({ skillMatch }: { skillMatch: SkillMatchDTO }) {
  if (skillMatch.matchedSkills.length === 0 && skillMatch.missingSkills.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        This job lists no required skills — scored on experience and education.
      </p>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {skillMatch.matchedSkills.map((skill) => (
        <span
          key={`matched-${skill}`}
          className="rounded-full bg-green-500/10 px-2 py-0.5 text-xs font-medium text-green-600"
        >
          {skill}
        </span>
      ))}
      {skillMatch.missingSkills.map((skill) => (
        <span
          key={`missing-${skill}`}
          className="rounded-full border border-destructive/40 px-2 py-0.5 text-xs font-medium text-destructive"
        >
          {skill}
        </span>
      ))}
    </div>
  );
}

/** One horizontal criterion bar (skills / experience / education). */
export function BreakdownBar({ label, value }: { label: string; value: number }) {
  const rounded = Math.round(value);
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">{rounded}%</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-1.5 rounded-full bg-primary" style={{ width: `${rounded}%` }} />
      </div>
    </div>
  );
}
