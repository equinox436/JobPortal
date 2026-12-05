"""Job recommendation (algorithm #3 of the initial five).

Content-based filtering: score every available job against the candidate's
profile using the weighted matching algorithm, apply a small location-fit
bonus, and return the top N. Upgrade path: hybrid recommendation
(content-based + collaborative signals such as application history).
"""

from dataclasses import dataclass

from app.algorithms.job_matching import JobMatchResult, match_job_to_candidate
from app.schemas.common import CandidateProfile, JobProfile
from app.utils.text import normalize_skill

LOCATION_BONUS = 5.0


@dataclass
class JobRecommendation:
    job: JobProfile
    result: JobMatchResult
    score: float  # final score incl. bonuses (0-100)


def _location_bonus(job: JobProfile, candidate: CandidateProfile) -> float:
    if not job.location or not candidate.preferred_locations:
        return 0.0
    job_location = normalize_skill(job.location)
    preferred = {normalize_skill(loc) for loc in candidate.preferred_locations}
    return LOCATION_BONUS if job_location in preferred else 0.0


def recommend_jobs(
    candidate: CandidateProfile,
    jobs: list[JobProfile],
    top_n: int = 10,
) -> list[JobRecommendation]:
    """Rank jobs for a candidate (best fit first, capped at top_n)."""
    recommendations: list[JobRecommendation] = []

    for job in jobs:
        result = match_job_to_candidate(job, candidate)
        score = min(100.0, result.score + _location_bonus(job, candidate))
        recommendations.append(JobRecommendation(job=job, result=result, score=round(score, 1)))

    recommendations.sort(key=lambda r: r.score, reverse=True)
    return recommendations[:top_n]
