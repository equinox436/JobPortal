"""Converters between algorithm dataclasses and API response schemas."""

from app.algorithms.job_matching import JobMatchResult
from app.algorithms.skill_matching import SkillMatchResult
from app.schemas.common import MatchBreakdown, SkillMatch


def to_skill_match(result: SkillMatchResult) -> SkillMatch:
    return SkillMatch(score=result.score, matched_skills=result.matched, missing_skills=result.missing)


def to_match_parts(result: JobMatchResult) -> tuple[SkillMatch, MatchBreakdown]:
    """Split a JobMatchResult into its API-facing parts."""
    breakdown = MatchBreakdown(
        skills=result.breakdown["skills"],
        experience=result.breakdown["experience"],
        education=result.breakdown["education"],
    )
    return to_skill_match(result.skill_match), breakdown
