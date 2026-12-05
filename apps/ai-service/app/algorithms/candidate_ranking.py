"""Candidate ranking (algorithm #4 of the initial five).

Ranks applicants for a job: matching score first, with deterministic
tie-breaks (more experience → higher, then stable original order).
Upgrade path: learning-to-rank trained on human-reviewed shortlists.

IMPORTANT: ranking is decision-support only. Employers must be able to see
the score breakdown, and final hiring decisions stay with humans.
"""

from dataclasses import dataclass

from app.algorithms.job_matching import JobMatchResult, match_job_to_candidate
from app.schemas.common import CandidateProfile, JobProfile


@dataclass
class RankedCandidateResult:
    candidate: CandidateProfile
    rank: int  # 1-based
    result: JobMatchResult


def rank_candidates(
    job: JobProfile,
    candidates: list[CandidateProfile],
) -> list[RankedCandidateResult]:
    """Return candidates ordered best-first with 1-based rank numbers."""
    scored = [(index, candidate, match_job_to_candidate(job, candidate)) for index, candidate in enumerate(candidates)]

    # score desc, experience desc, original order (stable) for determinism
    scored.sort(key=lambda item: (-item[2].score, -item[1].experience_years, item[0]))

    return [
        RankedCandidateResult(candidate=candidate, rank=position, result=result)
        for position, (_, candidate, result) in enumerate(scored, start=1)
    ]
