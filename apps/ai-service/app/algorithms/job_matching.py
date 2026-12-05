"""Job ↔ candidate matching (algorithm #2 of the initial five).

Weighted scoring over three criteria:

    skills      60%   normalized/fuzzy skill matching
    experience  25%   candidate years vs job minimum
    education   15%   ordered education-level comparison

Weights are redistributed when the job specifies no requirement for a
criterion (e.g. a job with no required skills scores on experience +
education only). Upgrade path: ML-based relevance ranking trained on
human-reviewed matches.
"""

from dataclasses import dataclass

from app.algorithms.skill_matching import SkillMatchResult, match_skills
from app.schemas.common import CandidateProfile, JobProfile

WEIGHTS: dict[str, float] = {"skills": 0.60, "experience": 0.25, "education": 0.15}

# Ordered from lowest to highest qualification.
EDUCATION_LEVELS: list[str] = [
    "none",
    "secondary",
    "certificate",
    "diploma",
    "bachelor",
    "master",
    "doctorate",
]


@dataclass
class JobMatchResult:
    score: float  # 0-100
    skill_match: SkillMatchResult
    breakdown: dict[str, float]  # {skills, experience, education}
    explanation: str


def _education_score(required: str | None, candidate: str | None) -> float:
    """Ordered comparison: meeting or exceeding → 100, one level below → 60."""
    if not required:
        return 100.0  # no requirement
    req = required.strip().lower()
    if req not in EDUCATION_LEVELS:
        return 100.0  # unknown requirement — do not penalize

    if not candidate:
        return 50.0  # unknown candidate education — neutral
    cand = candidate.strip().lower()
    if cand not in EDUCATION_LEVELS:
        return 50.0

    diff = EDUCATION_LEVELS.index(cand) - EDUCATION_LEVELS.index(req)
    if diff >= 0:
        return 100.0
    if diff == -1:
        return 60.0
    return 0.0


def _experience_score(min_years: int, candidate_years: int) -> float:
    if min_years <= 0:
        return 100.0
    return round(min(100.0, candidate_years / min_years * 100.0), 1)


def match_job_to_candidate(job: JobProfile, candidate: CandidateProfile) -> JobMatchResult:
    skill_result = match_skills(job.required_skills, candidate.skills)

    criteria: dict[str, float] = {
        "skills": skill_result.score if job.required_skills else 0.0,
        "experience": _experience_score(job.min_experience_years, candidate.experience_years),
        "education": _education_score(job.required_education, candidate.education),
    }

    # Redistribute weight when a criterion has no requirement.
    active = {name: criteria[name] for name in WEIGHTS if not (name == "skills" and not job.required_skills)}
    active_weights = {name: WEIGHTS[name] for name in active}
    total_weight = sum(active_weights.values())
    overall = round(sum(active[name] * active_weights[name] for name in active) / total_weight, 1)

    if job.required_skills:
        skill_part = f"matched {len(skill_result.matched)}/{len(job.required_skills)} required skills"
    else:
        skill_part = "job lists no required skills"
    explanation = (
        f"{skill_part}; experience {criteria['experience']:.0f}% of the requirement; "
        f"education {criteria['education']:.0f}%."
    )

    return JobMatchResult(
        score=max(0.0, min(100.0, overall)),
        skill_match=skill_result,
        breakdown=criteria,
        explanation=explanation,
    )
